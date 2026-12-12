"""PostgreSQL integration tests for Booking APIs (/api/events/{id}/book, /api/bookings/*)."""

import asyncio
from collections.abc import AsyncIterator
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from uuid import UUID, uuid4

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select
from sqlalchemy.exc import OperationalError
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker

from app.core.config import Settings, get_settings
from app.core.security import create_access_token, hash_password
from app.db.session import get_db_session
from app.main import create_app
from app.models import Booking, Event, IdempotencyRecord, User, UserSession

pytestmark = pytest.mark.integration

TEST_JWT_SECRET = "booking-integration-test-jwt-secret-32-bytes"


def _make_settings(database_url: str) -> Settings:
    return Settings(
        _env_file=None,
        database_url=database_url,
        jwt_secret_key=TEST_JWT_SECRET,
        access_token_ttl_minutes=15,
        session_idle_ttl_minutes=60,
        session_absolute_ttl_days=30,
    )


def _build_test_app(engine: AsyncEngine, settings: Settings):
    app = create_app()
    session_factory = async_sessionmaker(
        bind=engine,
        class_=AsyncSession,
        expire_on_commit=False,
        autoflush=False,
    )

    async def override_get_db_session() -> AsyncIterator[AsyncSession]:
        async with session_factory() as session:
            yield session

    app.dependency_overrides[get_db_session] = override_get_db_session
    app.dependency_overrides[get_settings] = lambda: settings
    return app, session_factory


async def _create_user_with_token(
    session_factory: async_sessionmaker[AsyncSession],
    settings: Settings,
    *,
    role: str = "user",
) -> tuple[User, str]:
    now = datetime.now(timezone.utc)
    async with session_factory() as session:
        user = User(
            email=f"{role}-{uuid4().hex[:8]}@example.com",
            password_hash=hash_password("StrongPassword123!"),
            role=role,
            is_active=True,
        )
        session.add(user)
        await session.flush()

        user_session = UserSession(
            user_id=user.id,
            created_at=now,
            last_seen_at=now,
            idle_expires_at=now + timedelta(hours=1),
            expires_at=now + timedelta(days=30),
        )
        session.add(user_session)
        await session.commit()
        await session.refresh(user)

    token, _ = create_access_token(
        user_id=user.id,
        session_id=user_session.id,
        role=role,
        settings=settings,
        now=now,
    )
    return user, token


async def _seed_event(
    session_factory: async_sessionmaker[AsyncSession],
    *,
    created_by: UUID,
    ticket_price: Decimal = Decimal("45.50"),
    total_seats: int = 10,
    seats_available: int | None = None,
    start_time: datetime | None = None,
    deleted_by: UUID | None = None,
) -> Event:
    now = datetime.now(timezone.utc)
    async with session_factory() as session:
        event = Event(
            event_code=f"EVT-{uuid4().hex[:8].upper()}",
            name="Concert Night",
            venue="Grand Hall",
            category="music",
            start_time=start_time or (now + timedelta(days=7)),
            ticket_price=ticket_price,
            total_seats=total_seats,
            seats_available=total_seats if seats_available is None else seats_available,
            created_by=created_by,
            deleted_at=now if deleted_by is not None else None,
            deleted_by=deleted_by,
        )
        session.add(event)
        await session.commit()
        await session.refresh(event)
        return event


def _auth_header(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


# ---------------------------------------------------------------------------
# Book Tickets (POST /api/events/{id}/book)
# ---------------------------------------------------------------------------


@pytest.mark.parametrize("tickets", [1, 3])
async def test_book_tickets_creates_confirmed_booking_and_decrements_seats(
    model_database: AsyncEngine,
    test_database_url: str,
    tickets: int,
) -> None:
    settings = _make_settings(test_database_url)
    app, session_factory = _build_test_app(model_database, settings)
    admin, _ = await _create_user_with_token(session_factory, settings, role="admin")
    user, user_token = await _create_user_with_token(session_factory, settings, role="user")
    event = await _seed_event(
        session_factory,
        created_by=admin.id,
        ticket_price=Decimal("42.50"),
        total_seats=10,
    )

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://testserver",
    ) as client:
        response = await client.post(
            f"/api/events/{event.id}/book",
            json={"tickets": tickets},
            headers=_auth_header(user_token),
        )

    assert response.status_code == 201
    data = response.json()
    expected_total = Decimal("42.50") * tickets
    assert data["event_id"] == str(event.id)
    assert data["event"]["id"] == str(event.id)
    assert data["event"]["event_code"] == event.event_code
    assert data["tickets"] == tickets
    assert Decimal(data["ticket_price_at_booking"]) == Decimal("42.50")
    assert Decimal(data["total_price"]) == expected_total
    assert data["status"] == "confirmed"
    assert data["booked_at"] is not None
    assert data["cancelled_at"] is None

    async with session_factory() as session:
        refreshed_event = (
            await session.execute(select(Event).where(Event.id == event.id))
        ).scalar_one()
        booking = (
            await session.execute(select(Booking).where(Booking.id == UUID(data["id"])))
        ).scalar_one()

        assert refreshed_event.seats_available == 10 - tickets
        assert booking.user_id == user.id
        assert booking.event_id == event.id
        assert booking.tickets == tickets
        assert booking.total_price == expected_total
        assert booking.status == "confirmed"


@pytest.mark.parametrize(
    "body",
    [
        {"tickets": 0},
        {"tickets": -2},
        {"tickets": 1.5},
        {"tickets": 1.0},
        {"tickets": True},
        {"tickets": "2"},
        {},
        {"tickets": 1, "user_id": str(uuid4())},
    ],
)
async def test_book_tickets_rejects_invalid_ticket_values_without_changing_seats(
    model_database: AsyncEngine,
    test_database_url: str,
    body: dict[str, object],
) -> None:
    settings = _make_settings(test_database_url)
    app, session_factory = _build_test_app(model_database, settings)
    admin, _ = await _create_user_with_token(session_factory, settings, role="admin")
    _, user_token = await _create_user_with_token(session_factory, settings, role="user")
    event = await _seed_event(session_factory, created_by=admin.id, total_seats=10)

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://testserver",
    ) as client:
        response = await client.post(
            f"/api/events/{event.id}/book",
            json=body,
            headers=_auth_header(user_token),
        )

    assert response.status_code == 422

    async with session_factory() as session:
        stored_event = (
            await session.execute(select(Event).where(Event.id == event.id))
        ).scalar_one()
        assert stored_event.seats_available == 10
        assert (await session.execute(select(Booking))).scalars().all() == []


async def test_book_tickets_rejects_unauthenticated_and_invalid_event_states(
    model_database: AsyncEngine,
    test_database_url: str,
) -> None:
    settings = _make_settings(test_database_url)
    app, session_factory = _build_test_app(model_database, settings)
    admin, admin_token = await _create_user_with_token(session_factory, settings, role="admin")
    _, user_token = await _create_user_with_token(session_factory, settings, role="user")
    now = datetime.now(timezone.utc)

    limited_event = await _seed_event(
        session_factory,
        created_by=admin.id,
        total_seats=5,
        seats_available=2,
    )
    sold_out_event = await _seed_event(
        session_factory,
        created_by=admin.id,
        total_seats=5,
        seats_available=0,
    )
    past_event = await _seed_event(
        session_factory,
        created_by=admin.id,
        start_time=now - timedelta(hours=2),
        total_seats=10,
    )
    just_started_event = await _seed_event(
        session_factory,
        created_by=admin.id,
        start_time=now - timedelta(seconds=1),
        total_seats=10,
    )
    deleted_event = await _seed_event(
        session_factory,
        created_by=admin.id,
        total_seats=10,
        deleted_by=admin.id,
    )

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://testserver",
    ) as client:
        unauth = await client.post(f"/api/events/{limited_event.id}/book", json={"tickets": 1})
        too_many = await client.post(
            f"/api/events/{limited_event.id}/book",
            json={"tickets": 3},
            headers=_auth_header(user_token),
        )
        sold_out = await client.post(
            f"/api/events/{sold_out_event.id}/book",
            json={"tickets": 1},
            headers=_auth_header(user_token),
        )
        past = await client.post(
            f"/api/events/{past_event.id}/book",
            json={"tickets": 1},
            headers=_auth_header(user_token),
        )
        started = await client.post(
            f"/api/events/{just_started_event.id}/book",
            json={"tickets": 1},
            headers=_auth_header(user_token),
        )
        deleted = await client.post(
            f"/api/events/{deleted_event.id}/book",
            json={"tickets": 1},
            headers=_auth_header(user_token),
        )
        missing = await client.post(
            f"/api/events/{uuid4()}/book",
            json={"tickets": 1},
            headers=_auth_header(user_token),
        )
        invalid_id = await client.post(
            "/api/events/not-a-uuid/book",
            json={"tickets": 1},
            headers=_auth_header(user_token),
        )
        add_seats_resp = await client.post(
            f"/api/events/{sold_out_event.id}/add-seats",
            json={"seats": 4},
            headers=_auth_header(admin_token),
        )
        book_after_add = await client.post(
            f"/api/events/{sold_out_event.id}/book",
            json={"tickets": 2},
            headers=_auth_header(user_token),
        )

    assert unauth.status_code == 401
    assert too_many.status_code == 409
    assert sold_out.status_code == 409
    assert past.status_code == 409
    assert started.status_code == 409
    assert deleted.status_code == 404
    assert missing.status_code == 404
    assert invalid_id.status_code == 422
    assert add_seats_resp.status_code == 200
    assert book_after_add.status_code == 201

    async with session_factory() as session:
        refreshed_limited = (
            await session.execute(select(Event).where(Event.id == limited_event.id))
        ).scalar_one()
        refreshed_sold_out = (
            await session.execute(select(Event).where(Event.id == sold_out_event.id))
        ).scalar_one()
        assert refreshed_limited.seats_available == 2
        assert refreshed_sold_out.seats_available == 2


# ---------------------------------------------------------------------------
# Concurrency & Idempotency
# ---------------------------------------------------------------------------


async def test_concurrent_users_competing_for_last_seats_never_oversell(
    model_database: AsyncEngine,
    test_database_url: str,
) -> None:
    settings = _make_settings(test_database_url)
    app, session_factory = _build_test_app(model_database, settings)
    admin, _ = await _create_user_with_token(session_factory, settings, role="admin")
    _, token_a = await _create_user_with_token(session_factory, settings, role="user")
    _, token_b = await _create_user_with_token(session_factory, settings, role="user")
    _, token_c = await _create_user_with_token(session_factory, settings, role="user")
    event = await _seed_event(session_factory, created_by=admin.id, total_seats=2)

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://testserver",
    ) as client:
        responses = await asyncio.gather(
            client.post(
                f"/api/events/{event.id}/book",
                json={"tickets": 2},
                headers=_auth_header(token_a),
            ),
            client.post(
                f"/api/events/{event.id}/book",
                json={"tickets": 2},
                headers=_auth_header(token_b),
            ),
            client.post(
                f"/api/events/{event.id}/book",
                json={"tickets": 1},
                headers=_auth_header(token_c),
            ),
        )

    statuses = [response.status_code for response in responses]
    assert statuses.count(201) == 1
    assert statuses.count(409) == 2

    async with session_factory() as session:
        refreshed_event = (
            await session.execute(select(Event).where(Event.id == event.id))
        ).scalar_one()
        bookings = (
            await session.execute(select(Booking).where(Booking.event_id == event.id))
        ).scalars().all()
        total_booked = sum(booking.tickets for booking in bookings)

        assert refreshed_event.seats_available >= 0
        assert refreshed_event.seats_available == 2 - total_booked
        assert len(bookings) == 1


async def test_idempotency_key_handles_retries_conflicts_and_intentional_bookings(
    model_database: AsyncEngine,
    test_database_url: str,
) -> None:
    settings = _make_settings(test_database_url)
    app, session_factory = _build_test_app(model_database, settings)
    admin, _ = await _create_user_with_token(session_factory, settings, role="admin")
    user, user_token = await _create_user_with_token(session_factory, settings, role="user")
    event = await _seed_event(session_factory, created_by=admin.id, total_seats=10)
    other_event = await _seed_event(session_factory, created_by=admin.id, total_seats=10)

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://testserver",
    ) as client:
        first = await client.post(
            f"/api/events/{event.id}/book",
            json={"tickets": 2},
            headers={**_auth_header(user_token), "Idempotency-Key": "retry-key-1"},
        )
        retry = await client.post(
            f"/api/events/{event.id}/book",
            json={"tickets": 2},
            headers={**_auth_header(user_token), "Idempotency-Key": "retry-key-1"},
        )
        different_tickets = await client.post(
            f"/api/events/{event.id}/book",
            json={"tickets": 3},
            headers={**_auth_header(user_token), "Idempotency-Key": "retry-key-1"},
        )
        different_event = await client.post(
            f"/api/events/{other_event.id}/book",
            json={"tickets": 2},
            headers={**_auth_header(user_token), "Idempotency-Key": "retry-key-1"},
        )
        second_intentional = await client.post(
            f"/api/events/{event.id}/book",
            json={"tickets": 2},
            headers=_auth_header(user_token),
        )
        blank_key = await client.post(
            f"/api/events/{event.id}/book",
            json={"tickets": 1},
            headers={**_auth_header(user_token), "Idempotency-Key": "   "},
        )

    assert first.status_code == 201
    assert retry.status_code == 201
    assert retry.json() == first.json()
    assert different_tickets.status_code == 409
    assert different_event.status_code == 409
    assert second_intentional.status_code == 201
    assert second_intentional.json()["id"] != first.json()["id"]
    assert blank_key.status_code == 422

    async with session_factory() as session:
        bookings = (
            await session.execute(select(Booking).where(Booking.user_id == user.id))
        ).scalars().all()
        refreshed_event = (
            await session.execute(select(Event).where(Event.id == event.id))
        ).scalar_one()
        assert len(bookings) == 2
        assert refreshed_event.seats_available == 6


async def test_concurrent_requests_with_same_idempotency_key_create_one_booking(
    model_database: AsyncEngine,
    test_database_url: str,
) -> None:
    settings = _make_settings(test_database_url)
    app, session_factory = _build_test_app(model_database, settings)
    admin, _ = await _create_user_with_token(session_factory, settings, role="admin")
    user, user_token = await _create_user_with_token(session_factory, settings, role="user")
    event = await _seed_event(session_factory, created_by=admin.id, total_seats=10)

    headers = {**_auth_header(user_token), "Idempotency-Key": "concurrent-click-1"}
    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://testserver",
    ) as client:
        responses = await asyncio.gather(
            client.post(f"/api/events/{event.id}/book", json={"tickets": 3}, headers=headers),
            client.post(f"/api/events/{event.id}/book", json={"tickets": 3}, headers=headers),
            client.post(f"/api/events/{event.id}/book", json={"tickets": 3}, headers=headers),
        )

    assert all(response.status_code == 201 for response in responses)
    booking_ids = {response.json()["id"] for response in responses}
    assert len(booking_ids) == 1

    async with session_factory() as session:
        bookings = (
            await session.execute(select(Booking).where(Booking.user_id == user.id))
        ).scalars().all()
        refreshed_event = (
            await session.execute(select(Event).where(Event.id == event.id))
        ).scalar_one()
        assert len(bookings) == 1
        assert refreshed_event.seats_available == 7


async def test_concurrent_booking_and_cancellation_keep_seats_consistent(
    model_database: AsyncEngine,
    test_database_url: str,
) -> None:
    settings = _make_settings(test_database_url)
    app, session_factory = _build_test_app(model_database, settings)
    admin, _ = await _create_user_with_token(session_factory, settings, role="admin")
    user_a, token_a = await _create_user_with_token(session_factory, settings, role="user")
    _, token_b = await _create_user_with_token(session_factory, settings, role="user")
    event = await _seed_event(session_factory, created_by=admin.id, total_seats=10)

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://testserver",
    ) as client:
        initial_booking = await client.post(
            f"/api/events/{event.id}/book",
            json={"tickets": 4},
            headers=_auth_header(token_a),
        )
        assert initial_booking.status_code == 201
        booking_id = initial_booking.json()["id"]

        cancel_resp, book_resp = await asyncio.gather(
            client.post(
                f"/api/bookings/{booking_id}/cancel",
                headers=_auth_header(token_a),
            ),
            client.post(
                f"/api/events/{event.id}/book",
                json={"tickets": 3},
                headers=_auth_header(token_b),
            ),
        )

    assert cancel_resp.status_code == 200
    assert book_resp.status_code == 201

    async with session_factory() as session:
        refreshed_event = (
            await session.execute(select(Event).where(Event.id == event.id))
        ).scalar_one()
        confirmed_bookings = (
            await session.execute(
                select(Booking).where(Booking.event_id == event.id, Booking.status == "confirmed")
            )
        ).scalars().all()
        assert refreshed_event.seats_available == 7
        assert sum(booking.tickets for booking in confirmed_bookings) == 3


async def test_booking_aborts_when_event_is_deleted_or_starts_before_transaction(
    model_database: AsyncEngine,
    test_database_url: str,
) -> None:
    settings = _make_settings(test_database_url)
    app, session_factory = _build_test_app(model_database, settings)
    admin, admin_token = await _create_user_with_token(session_factory, settings, role="admin")
    _, user_token = await _create_user_with_token(session_factory, settings, role="user")

    event_to_delete = await _seed_event(session_factory, created_by=admin.id, total_seats=10)
    event_starting = await _seed_event(
        session_factory,
        created_by=admin.id,
        total_seats=10,
        start_time=datetime.now(timezone.utc) + timedelta(milliseconds=150),
    )

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://testserver",
    ) as client:
        delete_resp = await client.delete(
            f"/api/events/{event_to_delete.id}",
            headers=_auth_header(admin_token),
        )
        assert delete_resp.status_code == 204
        book_deleted = await client.post(
            f"/api/events/{event_to_delete.id}/book",
            json={"tickets": 1},
            headers=_auth_header(user_token),
        )

        await asyncio.sleep(0.25)
        book_started = await client.post(
            f"/api/events/{event_starting.id}/book",
            json={"tickets": 1},
            headers=_auth_header(user_token),
        )

    assert book_deleted.status_code == 404
    assert book_started.status_code == 409

    async with session_factory() as session:
        assert (await session.execute(select(Booking))).scalars().all() == []


# ---------------------------------------------------------------------------
# My Bookings (GET /api/bookings/me)
# ---------------------------------------------------------------------------


async def test_my_bookings_returns_only_authenticated_users_bookings_ordered(
    model_database: AsyncEngine,
    test_database_url: str,
) -> None:
    settings = _make_settings(test_database_url)
    app, session_factory = _build_test_app(model_database, settings)
    admin, _ = await _create_user_with_token(session_factory, settings, role="admin")
    user_a, token_a = await _create_user_with_token(session_factory, settings, role="user")
    user_b, token_b = await _create_user_with_token(session_factory, settings, role="user")
    event = await _seed_event(session_factory, created_by=admin.id, total_seats=20)

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://testserver",
    ) as client:
        unauth = await client.get("/api/bookings/me")
        empty_a = await client.get("/api/bookings/me", headers=_auth_header(token_a))

        b1 = await client.post(
            f"/api/events/{event.id}/book",
            json={"tickets": 1},
            headers=_auth_header(token_a),
        )
        b2 = await client.post(
            f"/api/events/{event.id}/book",
            json={"tickets": 2},
            headers=_auth_header(token_a),
        )
        await client.post(
            f"/api/events/{event.id}/book",
            json={"tickets": 3},
            headers=_auth_header(token_b),
        )

        list_a = await client.get("/api/bookings/me", headers=_auth_header(token_a))
        list_b = await client.get("/api/bookings/me", headers=_auth_header(token_b))

    assert unauth.status_code == 401
    assert empty_a.status_code == 200
    assert empty_a.json() == {"bookings": []}

    a_items = list_a.json()["bookings"]
    b_items = list_b.json()["bookings"]
    assert [item["id"] for item in a_items] == [b2.json()["id"], b1.json()["id"]]
    assert len(b_items) == 1
    assert b_items[0]["tickets"] == 3
    assert user_a.id != user_b.id


# ---------------------------------------------------------------------------
# Cancellation & Price Snapshot
# ---------------------------------------------------------------------------


async def test_cancel_booking_enforces_ownership_timing_and_single_restoration(
    model_database: AsyncEngine,
    test_database_url: str,
) -> None:
    settings = _make_settings(test_database_url)
    app, session_factory = _build_test_app(model_database, settings)
    admin, admin_token = await _create_user_with_token(session_factory, settings, role="admin")
    owner, owner_token = await _create_user_with_token(session_factory, settings, role="user")
    _, other_token = await _create_user_with_token(session_factory, settings, role="user")

    event = await _seed_event(session_factory, created_by=admin.id, total_seats=10)
    past_event = await _seed_event(
        session_factory,
        created_by=admin.id,
        total_seats=10,
        seats_available=8,
        start_time=datetime.now(timezone.utc) - timedelta(minutes=5),
    )

    async with session_factory() as session:
        past_booking = Booking(
            user_id=owner.id,
            event_id=past_event.id,
            tickets=2,
            ticket_price_at_booking=past_event.ticket_price,
            total_price=past_event.ticket_price * 2,
            status="confirmed",
        )
        session.add(past_booking)
        await session.commit()
        await session.refresh(past_booking)

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://testserver",
    ) as client:
        create_resp = await client.post(
            f"/api/events/{event.id}/book",
            json={"tickets": 3},
            headers=_auth_header(owner_token),
        )
        assert create_resp.status_code == 201
        booking_id = create_resp.json()["id"]

        unauth = await client.post(f"/api/bookings/{booking_id}/cancel")
        other_user = await client.post(
            f"/api/bookings/{booking_id}/cancel",
            headers=_auth_header(other_token),
        )
        admin_other = await client.post(
            f"/api/bookings/{booking_id}/cancel",
            headers=_auth_header(admin_token),
        )
        missing = await client.post(
            f"/api/bookings/{uuid4()}/cancel",
            headers=_auth_header(owner_token),
        )
        invalid_id = await client.post(
            "/api/bookings/not-a-uuid/cancel",
            headers=_auth_header(owner_token),
        )
        cancel_past = await client.post(
            f"/api/bookings/{past_booking.id}/cancel",
            headers=_auth_header(owner_token),
        )
        cancel_results = await asyncio.gather(
            client.post(f"/api/bookings/{booking_id}/cancel", headers=_auth_header(owner_token)),
            client.post(f"/api/bookings/{booking_id}/cancel", headers=_auth_header(owner_token)),
        )
        repeat_cancel = await client.post(
            f"/api/bookings/{booking_id}/cancel",
            headers=_auth_header(owner_token),
        )

    assert unauth.status_code == 401
    assert other_user.status_code == 403
    assert admin_other.status_code == 403
    assert missing.status_code == 404
    assert invalid_id.status_code == 422
    assert cancel_past.status_code == 409
    assert sorted(result.status_code for result in cancel_results) == [200, 409]
    assert repeat_cancel.status_code == 409

    async with session_factory() as session:
        stored_booking = (
            await session.execute(select(Booking).where(Booking.id == UUID(booking_id)))
        ).scalar_one()
        stored_event = (
            await session.execute(select(Event).where(Event.id == event.id))
        ).scalar_one()
        stored_past_booking = (
            await session.execute(select(Booking).where(Booking.id == past_booking.id))
        ).scalar_one()
        stored_past_event = (
            await session.execute(select(Event).where(Event.id == past_event.id))
        ).scalar_one()

        assert stored_booking.status == "cancelled"
        assert stored_booking.cancelled_at is not None
        assert stored_event.seats_available == 10
        assert stored_past_booking.status == "confirmed"
        assert stored_past_event.seats_available == 8


async def test_price_snapshot_is_preserved_after_event_price_change_and_cancellation(
    model_database: AsyncEngine,
    test_database_url: str,
) -> None:
    settings = _make_settings(test_database_url)
    app, session_factory = _build_test_app(model_database, settings)
    admin, admin_token = await _create_user_with_token(session_factory, settings, role="admin")
    _, user_token = await _create_user_with_token(session_factory, settings, role="user")
    event = await _seed_event(
        session_factory,
        created_by=admin.id,
        ticket_price=Decimal("50.00"),
        total_seats=10,
    )

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://testserver",
    ) as client:
        booked = await client.post(
            f"/api/events/{event.id}/book",
            json={"tickets": 2},
            headers=_auth_header(user_token),
        )
        assert booked.status_code == 201
        booking_id = booked.json()["id"]

        updated_event = await client.put(
            f"/api/events/{event.id}",
            json={
                "event_code": event.event_code,
                "name": event.name,
                "venue": event.venue,
                "category": event.category,
                "start_time": (datetime.now(timezone.utc) + timedelta(days=10)).isoformat(),
                "ticket_price": "120.00",
                "total_seats": 10,
            },
            headers=_auth_header(admin_token),
        )
        assert updated_event.status_code == 200

        my_bookings = await client.get("/api/bookings/me", headers=_auth_header(user_token))
        cancelled = await client.post(
            f"/api/bookings/{booking_id}/cancel",
            headers=_auth_header(user_token),
        )

    assert Decimal(my_bookings.json()["bookings"][0]["ticket_price_at_booking"]) == Decimal("50.00")
    assert Decimal(my_bookings.json()["bookings"][0]["total_price"]) == Decimal("100.00")
    assert cancelled.status_code == 200
    assert Decimal(cancelled.json()["ticket_price_at_booking"]) == Decimal("50.00")
    assert Decimal(cancelled.json()["total_price"]) == Decimal("100.00")


# ---------------------------------------------------------------------------
# Database Failure / Rollback Consistency
# ---------------------------------------------------------------------------


async def test_booking_and_idempotency_failures_roll_back_cleanly(
    model_database: AsyncEngine,
    test_database_url: str,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    settings = _make_settings(test_database_url)
    app, session_factory = _build_test_app(model_database, settings)
    admin, _ = await _create_user_with_token(session_factory, settings, role="admin")
    _, user_token = await _create_user_with_token(session_factory, settings, role="user")
    event = await _seed_event(session_factory, created_by=admin.id, total_seats=10)

    original_commit = AsyncSession.commit

    async def fail_commit(self: AsyncSession) -> None:
        raise OperationalError("simulated commit failure", {}, Exception("boom"))

    monkeypatch.setattr(AsyncSession, "commit", fail_commit)

    async with AsyncClient(
        transport=ASGITransport(app=app, raise_app_exceptions=False),
        base_url="https://testserver",
    ) as client:
        failed_book = await client.post(
            f"/api/events/{event.id}/book",
            json={"tickets": 3},
            headers={**_auth_header(user_token), "Idempotency-Key": "rollback-key"},
        )

    assert failed_book.status_code == 500
    monkeypatch.setattr(AsyncSession, "commit", original_commit)

    async with session_factory() as session:
        refreshed_event = (
            await session.execute(select(Event).where(Event.id == event.id))
        ).scalar_one()
        assert refreshed_event.seats_available == 10
        assert (await session.execute(select(Booking))).scalars().all() == []
        assert (await session.execute(select(IdempotencyRecord))).scalars().all() == []


async def test_cancellation_failure_rolls_back_leaving_booking_and_seats_consistent(
    model_database: AsyncEngine,
    test_database_url: str,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    settings = _make_settings(test_database_url)
    app, session_factory = _build_test_app(model_database, settings)
    admin, _ = await _create_user_with_token(session_factory, settings, role="admin")
    _, user_token = await _create_user_with_token(session_factory, settings, role="user")
    event = await _seed_event(session_factory, created_by=admin.id, total_seats=10)

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://testserver",
    ) as client:
        booked = await client.post(
            f"/api/events/{event.id}/book",
            json={"tickets": 2},
            headers=_auth_header(user_token),
        )
        assert booked.status_code == 201
        booking_id = booked.json()["id"]

    original_commit = AsyncSession.commit

    async def fail_commit(self: AsyncSession) -> None:
        raise OperationalError("simulated cancel commit failure", {}, Exception("boom"))

    monkeypatch.setattr(AsyncSession, "commit", fail_commit)

    async with AsyncClient(
        transport=ASGITransport(app=app, raise_app_exceptions=False),
        base_url="https://testserver",
    ) as client:
        failed_cancel = await client.post(
            f"/api/bookings/{booking_id}/cancel",
            headers=_auth_header(user_token),
        )

    assert failed_cancel.status_code == 500
    monkeypatch.setattr(AsyncSession, "commit", original_commit)

    async with session_factory() as session:
        stored_booking = (
            await session.execute(select(Booking).where(Booking.id == UUID(booking_id)))
        ).scalar_one()
        stored_event = (
            await session.execute(select(Event).where(Event.id == event.id))
        ).scalar_one()
        assert stored_booking.status == "confirmed"
        assert stored_booking.cancelled_at is None
        assert stored_event.seats_available == 8
