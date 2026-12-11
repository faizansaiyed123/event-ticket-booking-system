"""PostgreSQL integration tests for the event model."""

from datetime import datetime, timedelta, timezone
from decimal import Decimal
from uuid import uuid4

import pytest
from sqlalchemy.exc import DataError, IntegrityError
from sqlalchemy.ext.asyncio import async_sessionmaker

from app.models import Event, User

pytestmark = pytest.mark.integration


async def _add_user(session) -> User:
    now = datetime.now(timezone.utc)
    user = User(
        id=uuid4(),
        email=f"{uuid4().hex}@example.com",
        password_hash="argon2id$test-hash",
        role="admin",
        is_active=True,
        created_at=now,
        updated_at=now,
    )
    session.add(user)
    await session.flush()
    return user


async def _add_event(session, created_by, **overrides) -> Event:
    now = datetime.now(timezone.utc)
    values = {
        "id": uuid4(),
        "event_code": f"EVT-{uuid4().hex[:12].upper()}",
        "name": "Python Community Meetup",
        "venue": "Community Hall",
        "category": "technology",
        "start_time": now + timedelta(days=10),
        "ticket_price": Decimal("250.00"),
        "total_seats": 100,
        "seats_available": 100,
        "created_by": created_by,
        "created_at": now,
        "updated_at": now,
    }
    values.update(overrides)
    event = Event(**values)
    session.add(event)
    await session.flush()
    return event


async def test_event_generates_uuid_and_timestamps(model_database) -> None:
    session_factory = async_sessionmaker(model_database)

    async with session_factory() as session:
        user = await _add_user(session)
        event = Event(
            event_code="MEETUP-2030",
            name="Python Community Meetup",
            venue="Community Hall",
            category="technology",
            start_time=datetime.now(timezone.utc) + timedelta(days=10),
            ticket_price=Decimal("250.00"),
            total_seats=100,
            seats_available=100,
            created_by=user.id,
        )
        session.add(event)
        await session.flush()

        assert event.id is not None
        assert event.created_at is not None
        assert event.updated_at is not None


async def test_event_code_must_be_unique(model_database) -> None:
    session_factory = async_sessionmaker(model_database)

    async with session_factory() as session:
        user = await _add_user(session)
        await _add_event(session, user.id, event_code="MEETUP-2030")
        with pytest.raises(IntegrityError):
            await _add_event(session, user.id, event_code="MEETUP-2030")


@pytest.mark.parametrize("event_code", ["meetup-2030", " MEETUP-2030", "MEETUP-2030 "])
async def test_event_code_must_be_uppercase_and_trimmed(model_database, event_code: str) -> None:
    session_factory = async_sessionmaker(model_database)

    async with session_factory() as session:
        user = await _add_user(session)
        with pytest.raises(IntegrityError):
            await _add_event(session, user.id, event_code=event_code)


@pytest.mark.parametrize(
    ("total_seats", "seats_available"),
    [(-1, 0), (10, -1), (10, 11)],
)
async def test_event_seat_counts_must_be_valid(
    model_database,
    total_seats: int,
    seats_available: int,
) -> None:
    session_factory = async_sessionmaker(model_database)

    async with session_factory() as session:
        user = await _add_user(session)
        with pytest.raises(IntegrityError):
            await _add_event(
                session,
                user.id,
                total_seats=total_seats,
                seats_available=seats_available,
            )


@pytest.mark.parametrize(
    "ticket_price",
    [Decimal("-0.01"), Decimal("NaN"), Decimal("Infinity"), Decimal("-Infinity")],
)
async def test_event_ticket_price_must_be_finite_and_non_negative(
    model_database,
    ticket_price: Decimal,
) -> None:
    session_factory = async_sessionmaker(model_database)

    async with session_factory() as session:
        user = await _add_user(session)
        with pytest.raises((DataError, IntegrityError)):
            await _add_event(session, user.id, ticket_price=ticket_price)


@pytest.mark.parametrize("has_timestamp,has_actor", [(True, False), (False, True)])
async def test_event_soft_delete_fields_must_be_set_together(
    model_database,
    has_timestamp: bool,
    has_actor: bool,
) -> None:
    session_factory = async_sessionmaker(model_database)

    async with session_factory() as session:
        user = await _add_user(session)
        deleted_at = datetime.now(timezone.utc) if has_timestamp else None
        deleted_by = user.id if has_actor else None

        with pytest.raises(IntegrityError):
            await _add_event(session, user.id, deleted_at=deleted_at, deleted_by=deleted_by)


async def test_event_creator_must_reference_an_existing_user(model_database) -> None:
    session_factory = async_sessionmaker(model_database)

    async with session_factory() as session:
        with pytest.raises(IntegrityError):
            await _add_event(session, uuid4())


async def test_event_cannot_be_physically_deleted_while_booking_exists(model_database) -> None:
    from app.models import Booking

    session_factory = async_sessionmaker(model_database)

    async with session_factory() as session:
        user = await _add_user(session)
        event = await _add_event(session, user.id)
        now = datetime.now(timezone.utc)
        session.add(
            Booking(
                id=uuid4(),
                user_id=user.id,
                event_id=event.id,
                tickets=1,
                ticket_price_at_booking=event.ticket_price,
                total_price=event.ticket_price,
                status="confirmed",
                booked_at=now,
            )
        )
        await session.flush()
        await session.delete(event)

        with pytest.raises(IntegrityError):
            await session.flush()
