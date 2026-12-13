"""PostgreSQL integration tests for Events API endpoints (/api/events)."""

import asyncio
import contextlib
from collections.abc import AsyncIterator
from contextvars import ContextVar
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from uuid import UUID, uuid4

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker

from app.core.config import Settings, get_settings
from app.core.security import create_access_token, hash_password
from app.db.session import get_db_session
from app.main import create_app
from app.models import Booking, Event, User, UserSession

pytestmark = pytest.mark.integration

TEST_JWT_SECRET = "events-integration-test-jwt-secret-32-bytes"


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
    is_active: bool = True,
    token_role_claim: str | None = None,
    revoked: bool = False,
) -> tuple[User, str]:
    now = datetime.now(timezone.utc)
    async with session_factory() as session:
        user = User(
            email=f"{role}-{uuid4().hex[:8]}@example.com",
            password_hash=hash_password("StrongPassword123!"),
            role=role,
            is_active=is_active,
        )
        session.add(user)
        await session.flush()

        user_session = UserSession(
            user_id=user.id,
            created_at=now,
            last_seen_at=now,
            idle_expires_at=now + timedelta(hours=1),
            expires_at=now + timedelta(days=30),
            revoked_at=now if revoked else None,
            revocation_reason="logout" if revoked else None,
        )
        session.add(user_session)
        await session.commit()
        await session.refresh(user)

    token, _ = create_access_token(
        user_id=user.id,
        session_id=user_session.id,
        role=token_role_claim or role,
        settings=settings,
        now=now,
    )
    return user, token


async def _seed_event(
    session_factory: async_sessionmaker[AsyncSession],
    *,
    created_by: UUID,
    event_code: str | None = None,
    name: str = "Summer Music Fest",
    venue: str = "Main Arena",
    category: str = "music",
    start_time: datetime | None = None,
    ticket_price: Decimal = Decimal("50.00"),
    total_seats: int = 100,
    seats_available: int | None = None,
    deleted_by: UUID | None = None,
) -> Event:
    now = datetime.now(timezone.utc)
    async with session_factory() as session:
        event = Event(
            event_code=event_code or f"EVT-{uuid4().hex[:8].upper()}",
            name=name,
            venue=venue,
            category=category,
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


def _valid_event_payload(**overrides) -> dict[str, object]:
    future_time = (datetime.now(timezone.utc) + timedelta(days=14)).isoformat()
    payload: dict[str, object] = {
        "event_code": "evt-2027-01",
        "name": "Tech Summit 2027",
        "venue": "Convention Center",
        "category": "Technology",
        "start_time": future_time,
        "ticket_price": "149.99",
        "total_seats": 250,
    }
    payload.update(overrides)
    return payload


def _auth_header(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


# ---------------------------------------------------------------------------
# Create Event (POST /api/events)
# ---------------------------------------------------------------------------


async def test_create_event_succeeds_for_admin_and_normalizes_fields(
    model_database: AsyncEngine,
    test_database_url: str,
) -> None:
    settings = _make_settings(test_database_url)
    app, session_factory = _build_test_app(model_database, settings)
    admin, admin_token = await _create_user_with_token(session_factory, settings, role="admin")

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://testserver",
    ) as client:
        response = await client.post(
            "/api/events",
            json=_valid_event_payload(
                event_code="  rock-2027  ",
                name="  Rock Concert  ",
                venue="  Grand Hall  ",
                category="  Live Music  ",
            ),
            headers=_auth_header(admin_token),
        )

    assert response.status_code == 201
    data = response.json()
    assert data["event_code"] == "ROCK-2027"
    assert data["name"] == "Rock Concert"
    assert data["venue"] == "Grand Hall"
    assert data["category"] == "live music"
    assert Decimal(data["ticket_price"]) == Decimal("149.99")
    assert data["total_seats"] == 250
    assert data["seats_available"] == 250

    async with session_factory() as session:
        stored = (
            await session.execute(select(Event).where(Event.id == UUID(data["id"])))
        ).scalar_one()
        assert stored.created_by == admin.id
        assert stored.event_code == "ROCK-2027"


async def test_create_event_rejects_unauthenticated_non_admin_and_forged_role_claim(
    model_database: AsyncEngine,
    test_database_url: str,
) -> None:
    settings = _make_settings(test_database_url)
    app, session_factory = _build_test_app(model_database, settings)
    _, user_token = await _create_user_with_token(session_factory, settings, role="user")
    _, forged_admin_token = await _create_user_with_token(
        session_factory,
        settings,
        role="user",
        token_role_claim="admin",
    )
    _, revoked_admin_token = await _create_user_with_token(
        session_factory,
        settings,
        role="admin",
        revoked=True,
    )

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://testserver",
    ) as client:
        unauth = await client.post("/api/events", json=_valid_event_payload())
        non_admin = await client.post(
            "/api/events",
            json=_valid_event_payload(),
            headers=_auth_header(user_token),
        )
        forged = await client.post(
            "/api/events",
            json=_valid_event_payload(),
            headers=_auth_header(forged_admin_token),
        )
        revoked = await client.post(
            "/api/events",
            json=_valid_event_payload(),
            headers=_auth_header(revoked_admin_token),
        )

    assert unauth.status_code == 401
    assert non_admin.status_code == 403
    assert forged.status_code == 403
    assert revoked.status_code == 401


async def test_create_event_rejects_duplicate_event_code_with_409(
    model_database: AsyncEngine,
    test_database_url: str,
) -> None:
    settings = _make_settings(test_database_url)
    app, session_factory = _build_test_app(model_database, settings)
    admin, admin_token = await _create_user_with_token(session_factory, settings, role="admin")
    await _seed_event(session_factory, created_by=admin.id, event_code="CONF-2027")

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://testserver",
    ) as client:
        response = await client.post(
            "/api/events",
            json=_valid_event_payload(event_code="  conf-2027 "),
            headers=_auth_header(admin_token),
        )

    assert response.status_code == 409
    assert "event code" in response.json()["detail"].lower()

    async with session_factory() as session:
        events = (await session.execute(select(Event))).scalars().all()
        assert len(events) == 1


@pytest.mark.parametrize(
    "overrides",
    [
        {"event_code": "   "},
        {"name": "   "},
        {"venue": ""},
        {"category": "   "},
        {"total_seats": 0},
        {"total_seats": -10},
        {"total_seats": 10.5},
        {"total_seats": True},
        {"ticket_price": "-1.00"},
        {"ticket_price": "10.999"},
        {"ticket_price": "NaN"},
        {"start_time": "2020-01-01T12:00:00Z"},
        {"start_time": "2030-01-01T12:00:00"},
        {"start_time": "not-a-date"},
        {"extra_field": "disallowed"},
    ],
)
async def test_create_event_validates_fields_and_does_not_persist_invalid_data(
    model_database: AsyncEngine,
    test_database_url: str,
    overrides: dict[str, object],
) -> None:
    settings = _make_settings(test_database_url)
    app, session_factory = _build_test_app(model_database, settings)
    _, admin_token = await _create_user_with_token(session_factory, settings, role="admin")

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://testserver",
    ) as client:
        response = await client.post(
            "/api/events",
            json=_valid_event_payload(**overrides),
            headers=_auth_header(admin_token),
        )

    assert response.status_code == 422

    async with session_factory() as session:
        assert (await session.execute(select(Event))).scalars().all() == []


# ---------------------------------------------------------------------------
# List Upcoming Events (GET /api/events)
# ---------------------------------------------------------------------------


async def test_list_events_requires_authentication_and_returns_empty_when_none(
    model_database: AsyncEngine,
    test_database_url: str,
) -> None:
    settings = _make_settings(test_database_url)
    app, session_factory = _build_test_app(model_database, settings)
    _, user_token = await _create_user_with_token(session_factory, settings, role="user")

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://testserver",
    ) as client:
        unauth = await client.get("/api/events")
        empty = await client.get("/api/events", headers=_auth_header(user_token))

    assert unauth.status_code == 401
    assert empty.status_code == 200
    assert empty.json() == {"events": []}


async def test_list_events_returns_upcoming_ordered_and_excludes_past_and_deleted(
    model_database: AsyncEngine,
    test_database_url: str,
) -> None:
    settings = _make_settings(test_database_url)
    app, session_factory = _build_test_app(model_database, settings)
    admin, _ = await _create_user_with_token(session_factory, settings, role="admin")
    _, user_token = await _create_user_with_token(session_factory, settings, role="user")

    now = datetime.now(timezone.utc)
    same_time = now + timedelta(days=5)

    later = await _seed_event(
        session_factory,
        created_by=admin.id,
        event_code="EVT-LATER",
        start_time=now + timedelta(days=10),
    )
    tie_a = await _seed_event(
        session_factory,
        created_by=admin.id,
        event_code="EVT-TIE-1",
        start_time=same_time,
    )
    tie_b = await _seed_event(
        session_factory,
        created_by=admin.id,
        event_code="EVT-TIE-2",
        start_time=same_time,
    )
    await _seed_event(
        session_factory,
        created_by=admin.id,
        event_code="EVT-PAST",
        start_time=now - timedelta(hours=1),
    )
    await _seed_event(
        session_factory,
        created_by=admin.id,
        event_code="EVT-DELETED",
        start_time=now + timedelta(days=3),
        deleted_by=admin.id,
    )

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://testserver",
    ) as client:
        response = await client.get("/api/events", headers=_auth_header(user_token))

    assert response.status_code == 200
    expected_ids = [
        str(event.id)
        for event in sorted([tie_a, tie_b, later], key=lambda item: (item.start_time, item.id))
    ]
    returned_ids = [item["id"] for item in response.json()["events"]]
    assert returned_ids == expected_ids


# ---------------------------------------------------------------------------
# Search Events (GET /api/events/search)
# ---------------------------------------------------------------------------


async def test_search_events_supports_individual_combined_and_no_match_filters(
    model_database: AsyncEngine,
    test_database_url: str,
) -> None:
    settings = _make_settings(test_database_url)
    app, session_factory = _build_test_app(model_database, settings)
    admin, _ = await _create_user_with_token(session_factory, settings, role="admin")
    _, user_token = await _create_user_with_token(session_factory, settings, role="user")

    now = datetime.now(timezone.utc)
    jazz = await _seed_event(
        session_factory,
        created_by=admin.id,
        event_code="JAZZ-01",
        name="100% Jazz Night",
        venue="Blue Note Hall",
        category="music",
        start_time=now + timedelta(days=5),
        ticket_price=Decimal("40.00"),
    )
    tech = await _seed_event(
        session_factory,
        created_by=admin.id,
        event_code="TECH-01",
        name="PyCon Conference",
        venue="Metro Expo Center",
        category="technology",
        start_time=now + timedelta(days=20),
        ticket_price=Decimal("120.00"),
    )
    await _seed_event(
        session_factory,
        created_by=admin.id,
        event_code="PAST-JAZZ",
        name="100% Jazz Past",
        venue="Blue Note Hall",
        category="music",
        start_time=now - timedelta(days=1),
        ticket_price=Decimal("40.00"),
    )
    await _seed_event(
        session_factory,
        created_by=admin.id,
        event_code="DEL-JAZZ",
        name="100% Jazz Deleted",
        venue="Blue Note Hall",
        category="music",
        start_time=now + timedelta(days=6),
        ticket_price=Decimal("40.00"),
        deleted_by=admin.id,
    )

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://testserver",
    ) as client:
        unauth = await client.get("/api/events/search")
        by_name = await client.get(
            "/api/events/search",
            params={"name": "100% jazz"},
            headers=_auth_header(user_token),
        )
        by_venue = await client.get(
            "/api/events/search",
            params={"venue": "expo"},
            headers=_auth_header(user_token),
        )
        by_category = await client.get(
            "/api/events/search",
            params={"category": "MUSIC"},
            headers=_auth_header(user_token),
        )
        by_dates = await client.get(
            "/api/events/search",
            params={
                "start_from": (now - timedelta(days=2)).isoformat(),
                "start_to": (now + timedelta(days=10)).isoformat(),
            },
            headers=_auth_header(user_token),
        )
        by_price = await client.get(
            "/api/events/search",
            params={"min_price": "100.00", "max_price": "150.00"},
            headers=_auth_header(user_token),
        )
        combined = await client.get(
            "/api/events/search",
            params={
                "name": "jazz",
                "venue": "blue note",
                "category": "music",
                "min_price": "30.00",
                "max_price": "50.00",
                "start_from": (now + timedelta(days=1)).isoformat(),
                "start_to": (now + timedelta(days=10)).isoformat(),
            },
            headers=_auth_header(user_token),
        )
        no_match = await client.get(
            "/api/events/search",
            params={"name": "Nonexistent Show"},
            headers=_auth_header(user_token),
        )

    assert unauth.status_code == 401
    assert [e["id"] for e in by_name.json()["events"]] == [str(jazz.id)]
    assert [e["id"] for e in by_venue.json()["events"]] == [str(tech.id)]
    assert [e["id"] for e in by_category.json()["events"]] == [str(jazz.id)]
    assert [e["id"] for e in by_dates.json()["events"]] == [str(jazz.id)]
    assert [e["id"] for e in by_price.json()["events"]] == [str(tech.id)]
    assert [e["id"] for e in combined.json()["events"]] == [str(jazz.id)]
    assert no_match.status_code == 200
    assert no_match.json() == {"events": []}


@pytest.mark.parametrize(
    "params",
    [
        {"min_price": "-1.00"},
        {"max_price": "-5.00"},
        {"min_price": "100.00", "max_price": "50.00"},
        {
            "start_from": "2030-05-10T00:00:00Z",
            "start_to": "2030-05-01T00:00:00Z",
        },
        {"start_from": "2030-05-01T00:00:00"},
    ],
)
async def test_search_events_rejects_invalid_filter_ranges(
    model_database: AsyncEngine,
    test_database_url: str,
    params: dict[str, str],
) -> None:
    settings = _make_settings(test_database_url)
    app, session_factory = _build_test_app(model_database, settings)
    _, user_token = await _create_user_with_token(session_factory, settings, role="user")

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://testserver",
    ) as client:
        response = await client.get(
            "/api/events/search",
            params=params,
            headers=_auth_header(user_token),
        )

    assert response.status_code == 422


@pytest.mark.parametrize(
    "params",
    [
        {"foobar": "hello"},
        {"name": "Jazz", "foobar": "hello"},
    ],
)
async def test_search_events_rejects_unknown_query_parameters(
    model_database: AsyncEngine,
    test_database_url: str,
    params: dict[str, str],
) -> None:
    settings = _make_settings(test_database_url)
    app, session_factory = _build_test_app(model_database, settings)
    _, user_token = await _create_user_with_token(session_factory, settings, role="user")

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://testserver",
    ) as client:
        response = await client.get(
            "/api/events/search",
            params=params,
            headers=_auth_header(user_token),
        )

    assert response.status_code == 422


# ---------------------------------------------------------------------------
# Update Event (PUT /api/events/{id})
# ---------------------------------------------------------------------------


async def test_update_event_succeeds_for_admin_and_allows_keeping_own_code(
    model_database: AsyncEngine,
    test_database_url: str,
) -> None:
    settings = _make_settings(test_database_url)
    app, session_factory = _build_test_app(model_database, settings)
    admin, admin_token = await _create_user_with_token(session_factory, settings, role="admin")
    event = await _seed_event(
        session_factory,
        created_by=admin.id,
        event_code="KEEP-ME",
        total_seats=100,
        seats_available=80,
    )

    new_time = datetime.now(timezone.utc) + timedelta(days=30)
    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://testserver",
    ) as client:
        response = await client.put(
            f"/api/events/{event.id}",
            json=_valid_event_payload(
                event_code="  keep-me  ",
                name="Updated Concert",
                venue="Updated Arena",
                category="Arts",
                start_time=new_time.isoformat(),
                ticket_price="89.50",
                total_seats=120,
            ),
            headers=_auth_header(admin_token),
        )

    assert response.status_code == 200
    body = response.json()
    assert body["event_code"] == "KEEP-ME"
    assert body["name"] == "Updated Concert"
    assert body["category"] == "arts"
    assert body["total_seats"] == 120
    assert body["seats_available"] == 100

    async with session_factory() as session:
        stored = (await session.execute(select(Event).where(Event.id == event.id))).scalar_one()
        assert stored.updated_by == admin.id
        assert stored.seats_available == 100


async def test_concurrent_update_and_booking_preserve_booked_seats(
    model_database: AsyncEngine,
    test_database_url: str,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    settings = _make_settings(test_database_url)
    app, session_factory = _build_test_app(model_database, settings)
    admin, admin_token = await _create_user_with_token(session_factory, settings, role="admin")
    user, user_token = await _create_user_with_token(session_factory, settings, role="user")
    event = await _seed_event(
        session_factory,
        created_by=admin.id,
        total_seats=100,
        seats_available=100,
    )

    is_admin_update_task: ContextVar[bool] = ContextVar("is_admin_update_task", default=False)
    admin_read_done = asyncio.Event()
    user_done = asyncio.Event()
    admin_paused = False
    original_execute = AsyncSession.execute

    # Warm two pooled connections so connection dial latency does not mask the race.
    async with model_database.connect() as conn_one, model_database.connect() as conn_two:
        await conn_one.execute(select(1))
        await conn_two.execute(select(1))

    async def synchronized_execute(self: AsyncSession, statement, *args, **kwargs):
        nonlocal admin_paused
        result = await original_execute(self, statement, *args, **kwargs)
        if (
            is_admin_update_task.get()
            and not admin_paused
            and getattr(statement, "is_select", False)
            and any(
                desc.get("entity") is Event
                for desc in getattr(statement, "column_descriptions", ())
            )
        ):
            admin_paused = True
            admin_read_done.set()
            with contextlib.suppress(TimeoutError):
                await asyncio.wait_for(user_done.wait(), timeout=0.5)
        return result

    monkeypatch.setattr(AsyncSession, "execute", synchronized_execute)

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://testserver",
    ) as client:
        async def admin_update():
            context_token = is_admin_update_task.set(True)
            try:
                return await client.put(
                    f"/api/events/{event.id}",
                    json=_valid_event_payload(
                        event_code=event.event_code,
                        name="Updated Concert",
                        total_seats=120,
                    ),
                    headers=_auth_header(admin_token),
                )
            finally:
                is_admin_update_task.reset(context_token)

        async def user_book():
            await admin_read_done.wait()
            try:
                return await client.post(
                    f"/api/events/{event.id}/book",
                    json={"tickets": 2},
                    headers=_auth_header(user_token),
                )
            finally:
                user_done.set()

        update_resp, book_resp = await asyncio.gather(admin_update(), user_book())

    assert update_resp.status_code == 200
    assert book_resp.status_code == 201

    async with session_factory() as session:
        stored_event = (
            await session.execute(select(Event).where(Event.id == event.id))
        ).scalar_one()
        bookings = (
            await session.execute(
                select(Booking).where(
                    Booking.event_id == event.id,
                    Booking.user_id == user.id,
                    Booking.status == "confirmed",
                )
            )
        ).scalars().all()
        assert len(bookings) == 1
        assert bookings[0].tickets == 2
        assert stored_event.total_seats == 120
        assert stored_event.seats_available == 118


async def test_update_event_rejects_conflicts_missing_deleted_and_unauthorized(
    model_database: AsyncEngine,
    test_database_url: str,
) -> None:
    settings = _make_settings(test_database_url)
    app, session_factory = _build_test_app(model_database, settings)
    admin, admin_token = await _create_user_with_token(session_factory, settings, role="admin")
    user, user_token = await _create_user_with_token(session_factory, settings, role="user")

    first = await _seed_event(
        session_factory,
        created_by=admin.id,
        event_code="FIRST-01",
        total_seats=50,
        seats_available=30,
    )
    await _seed_event(session_factory, created_by=admin.id, event_code="TAKEN-02")
    deleted = await _seed_event(
        session_factory,
        created_by=admin.id,
        event_code="DEL-03",
        deleted_by=admin.id,
    )

    async with session_factory() as session:
        session.add(
            Booking(
                user_id=user.id,
                event_id=first.id,
                tickets=20,
                ticket_price_at_booking=first.ticket_price,
                total_price=first.ticket_price * 20,
            )
        )
        await session.commit()

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://testserver",
    ) as client:
        unauth = await client.put(f"/api/events/{first.id}", json=_valid_event_payload())
        non_admin = await client.put(
            f"/api/events/{first.id}",
            json=_valid_event_payload(),
            headers=_auth_header(user_token),
        )
        duplicate_code = await client.put(
            f"/api/events/{first.id}",
            json=_valid_event_payload(event_code="taken-02"),
            headers=_auth_header(admin_token),
        )
        below_booked = await client.put(
            f"/api/events/{first.id}",
            json=_valid_event_payload(event_code="FIRST-01", total_seats=10),
            headers=_auth_header(admin_token),
        )
        missing = await client.put(
            f"/api/events/{uuid4()}",
            json=_valid_event_payload(),
            headers=_auth_header(admin_token),
        )
        deleted_resp = await client.put(
            f"/api/events/{deleted.id}",
            json=_valid_event_payload(),
            headers=_auth_header(admin_token),
        )
        invalid_id = await client.put(
            "/api/events/not-a-uuid",
            json=_valid_event_payload(),
            headers=_auth_header(admin_token),
        )
        invalid_payload = await client.put(
            f"/api/events/{first.id}",
            json=_valid_event_payload(name="   "),
            headers=_auth_header(admin_token),
        )

    assert unauth.status_code == 401
    assert non_admin.status_code == 403
    assert duplicate_code.status_code == 409
    assert below_booked.status_code == 409
    assert missing.status_code == 404
    assert deleted_resp.status_code == 404
    assert invalid_id.status_code == 422
    assert invalid_payload.status_code == 422


# ---------------------------------------------------------------------------
# Delete Event (DELETE /api/events/{id})
# ---------------------------------------------------------------------------


async def test_delete_event_soft_deletes_and_hides_from_list_and_search(
    model_database: AsyncEngine,
    test_database_url: str,
) -> None:
    settings = _make_settings(test_database_url)
    app, session_factory = _build_test_app(model_database, settings)
    admin, admin_token = await _create_user_with_token(session_factory, settings, role="admin")
    _, user_token = await _create_user_with_token(session_factory, settings, role="user")
    event = await _seed_event(session_factory, created_by=admin.id, event_code="SOFT-DEL-1")

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://testserver",
    ) as client:
        unauth = await client.delete(f"/api/events/{event.id}")
        non_admin = await client.delete(
            f"/api/events/{event.id}",
            headers=_auth_header(user_token),
        )
        deleted = await client.delete(
            f"/api/events/{event.id}",
            headers=_auth_header(admin_token),
        )
        already_deleted = await client.delete(
            f"/api/events/{event.id}",
            headers=_auth_header(admin_token),
        )
        missing = await client.delete(
            f"/api/events/{uuid4()}",
            headers=_auth_header(admin_token),
        )
        invalid_id = await client.delete(
            "/api/events/not-a-uuid",
            headers=_auth_header(admin_token),
        )
        listed = await client.get("/api/events", headers=_auth_header(user_token))
        searched = await client.get(
            "/api/events/search",
            params={"name": event.name},
            headers=_auth_header(user_token),
        )

    assert unauth.status_code == 401
    assert non_admin.status_code == 403
    assert deleted.status_code == 204
    assert already_deleted.status_code == 404
    assert missing.status_code == 404
    assert invalid_id.status_code == 422
    assert listed.json() == {"events": []}
    assert searched.json() == {"events": []}

    async with session_factory() as session:
        stored = (await session.execute(select(Event).where(Event.id == event.id))).scalar_one()
        assert stored.deleted_at is not None
        assert stored.deleted_by == admin.id


# ---------------------------------------------------------------------------
# Add Seats (POST /api/events/{id}/add-seats)
# ---------------------------------------------------------------------------


async def test_add_seats_atomically_increases_capacity_and_validates_authorization(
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
        total_seats=100,
        seats_available=75,
    )
    deleted = await _seed_event(
        session_factory,
        created_by=admin.id,
        deleted_by=admin.id,
    )

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://testserver",
    ) as client:
        unauth = await client.post(f"/api/events/{event.id}/add-seats", json={"seats": 50})
        non_admin = await client.post(
            f"/api/events/{event.id}/add-seats",
            json={"seats": 50},
            headers=_auth_header(user_token),
        )
        missing = await client.post(
            f"/api/events/{uuid4()}/add-seats",
            json={"seats": 50},
            headers=_auth_header(admin_token),
        )
        deleted_resp = await client.post(
            f"/api/events/{deleted.id}/add-seats",
            json={"seats": 50},
            headers=_auth_header(admin_token),
        )
        invalid_id = await client.post(
            "/api/events/not-a-uuid/add-seats",
            json={"seats": 50},
            headers=_auth_header(admin_token),
        )
        r1, r2 = await asyncio.gather(
            client.post(
                f"/api/events/{event.id}/add-seats",
                json={"seats": 20},
                headers=_auth_header(admin_token),
            ),
            client.post(
                f"/api/events/{event.id}/add-seats",
                json={"seats": 30},
                headers=_auth_header(admin_token),
            ),
        )

    assert unauth.status_code == 401
    assert non_admin.status_code == 403
    assert missing.status_code == 404
    assert deleted_resp.status_code == 404
    assert invalid_id.status_code == 422
    assert r1.status_code == 200
    assert r2.status_code == 200

    async with session_factory() as session:
        stored = (await session.execute(select(Event).where(Event.id == event.id))).scalar_one()
        assert stored.total_seats == 150
        assert stored.seats_available == 125
        assert stored.updated_by == admin.id


@pytest.mark.parametrize(
    "body",
    [
        {"seats": 0},
        {"seats": -5},
        {"seats": 10.5},
        {"seats": 10.0},
        {"seats": True},
        {"seats": "50"},
        {},
        {"seats": 10, "extra": 1},
    ],
)
async def test_add_seats_rejects_non_positive_decimal_or_malformed_input(
    model_database: AsyncEngine,
    test_database_url: str,
    body: dict[str, object],
) -> None:
    settings = _make_settings(test_database_url)
    app, session_factory = _build_test_app(model_database, settings)
    admin, admin_token = await _create_user_with_token(session_factory, settings, role="admin")
    event = await _seed_event(
        session_factory,
        created_by=admin.id,
        total_seats=40,
        seats_available=40,
    )

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://testserver",
    ) as client:
        response = await client.post(
            f"/api/events/{event.id}/add-seats",
            json=body,
            headers=_auth_header(admin_token),
        )

    assert response.status_code == 422

    async with session_factory() as session:
        stored = (await session.execute(select(Event).where(Event.id == event.id))).scalar_one()
        assert stored.total_seats == 40
        assert stored.seats_available == 40
