"""PostgreSQL integration tests for the booking model."""

from datetime import datetime, timedelta, timezone
from decimal import Decimal
from uuid import uuid4

import pytest
from sqlalchemy import update
from sqlalchemy.exc import DataError, IntegrityError
from sqlalchemy.ext.asyncio import async_sessionmaker

from app.models import Booking, Event, User

pytestmark = pytest.mark.integration


async def _add_user(session) -> User:
    now = datetime.now(timezone.utc)
    user = User(
        id=uuid4(),
        email=f"{uuid4().hex}@example.com",
        password_hash="argon2id$test-hash",
        role="user",
        is_active=True,
        created_at=now,
        updated_at=now,
    )
    session.add(user)
    await session.flush()
    return user


async def _add_event(session, created_by) -> Event:
    now = datetime.now(timezone.utc)
    event = Event(
        id=uuid4(),
        event_code=f"EVT-{uuid4().hex[:12].upper()}",
        name="Python Community Meetup",
        venue="Community Hall",
        category="technology",
        start_time=now + timedelta(days=10),
        ticket_price=Decimal("125.00"),
        total_seats=100,
        seats_available=100,
        created_by=created_by,
        created_at=now,
        updated_at=now,
    )
    session.add(event)
    await session.flush()
    return event


async def _add_booking(session, user_id, event_id, **overrides) -> Booking:
    values = {
        "id": uuid4(),
        "user_id": user_id,
        "event_id": event_id,
        "tickets": 2,
        "ticket_price_at_booking": Decimal("125.00"),
        "total_price": Decimal("250.00"),
        "status": "confirmed",
        "booked_at": datetime.now(timezone.utc),
    }
    values.update(overrides)
    booking = Booking(**values)
    session.add(booking)
    await session.flush()
    return booking


async def _create_user_and_event(session):
    user = await _add_user(session)
    event = await _add_event(session, user.id)
    return user, event


async def test_booking_generates_uuid_and_booking_timestamp(model_database) -> None:
    session_factory = async_sessionmaker(model_database)

    async with session_factory() as session:
        user, event = await _create_user_and_event(session)
        booking = Booking(
            user_id=user.id,
            event_id=event.id,
            tickets=2,
            ticket_price_at_booking=Decimal("125.00"),
            total_price=Decimal("250.00"),
        )
        session.add(booking)
        await session.flush()

        assert booking.id is not None
        assert booking.booked_at is not None
        assert booking.status == "confirmed"


@pytest.mark.parametrize("tickets", [0, -1])
async def test_booking_ticket_count_must_be_positive(model_database, tickets: int) -> None:
    session_factory = async_sessionmaker(model_database)

    async with session_factory() as session:
        user, event = await _create_user_and_event(session)
        with pytest.raises(IntegrityError):
            await _add_booking(session, user.id, event.id, tickets=tickets)


@pytest.mark.parametrize(
    "ticket_price",
    [Decimal("-0.01"), Decimal("NaN"), Decimal("Infinity"), Decimal("-Infinity")],
)
async def test_booking_price_snapshot_must_be_finite_and_non_negative(
    model_database,
    ticket_price: Decimal,
) -> None:
    session_factory = async_sessionmaker(model_database)

    async with session_factory() as session:
        user, event = await _create_user_and_event(session)
        with pytest.raises((DataError, IntegrityError)):
            await _add_booking(
                session,
                user.id,
                event.id,
                ticket_price_at_booking=ticket_price,
                total_price=Decimal("250.00"),
            )


async def test_booking_total_must_match_price_snapshot_times_tickets(model_database) -> None:
    session_factory = async_sessionmaker(model_database)

    async with session_factory() as session:
        user, event = await _create_user_and_event(session)
        with pytest.raises(IntegrityError):
            await _add_booking(session, user.id, event.id, total_price=Decimal("249.99"))


async def test_booking_total_price_must_be_finite_and_non_negative(model_database) -> None:
    session_factory = async_sessionmaker(model_database)

    async with session_factory() as session:
        user, event = await _create_user_and_event(session)
        with pytest.raises((DataError, IntegrityError)):
            await _add_booking(
                session,
                user.id,
                event.id,
                total_price=Decimal("Infinity"),
            )


async def test_booking_status_and_cancellation_timestamp_must_agree(model_database) -> None:
    session_factory = async_sessionmaker(model_database)

    async with session_factory() as session:
        user, event = await _create_user_and_event(session)
        with pytest.raises(IntegrityError):
            await _add_booking(
                session,
                user.id,
                event.id,
                status="confirmed",
                cancelled_at=datetime.now(timezone.utc),
            )


async def test_cancelled_booking_requires_cancellation_timestamp(model_database) -> None:
    session_factory = async_sessionmaker(model_database)

    async with session_factory() as session:
        user, event = await _create_user_and_event(session)
        with pytest.raises(IntegrityError):
            await _add_booking(session, user.id, event.id, status="cancelled")


async def test_booking_user_and_event_must_exist(model_database) -> None:
    session_factory = async_sessionmaker(model_database)

    async with session_factory() as session:
        with pytest.raises(IntegrityError):
            await _add_booking(session, uuid4(), uuid4())


async def test_booking_history_prevents_physical_user_deletion(model_database) -> None:
    session_factory = async_sessionmaker(model_database)

    async with session_factory() as session:
        user, event = await _create_user_and_event(session)
        await _add_booking(session, user.id, event.id)
        await session.delete(user)

        with pytest.raises(IntegrityError):
            await session.flush()


async def test_booking_history_prevents_physical_event_deletion(model_database) -> None:
    session_factory = async_sessionmaker(model_database)

    async with session_factory() as session:
        user, event = await _create_user_and_event(session)
        await _add_booking(session, user.id, event.id)
        await session.delete(event)

        with pytest.raises(IntegrityError):
            await session.flush()


async def test_multiple_intentional_bookings_for_same_user_and_event_are_allowed(
    model_database,
) -> None:
    session_factory = async_sessionmaker(model_database)

    async with session_factory() as session:
        user, event = await _create_user_and_event(session)
        first = await _add_booking(session, user.id, event.id)
        second = await _add_booking(session, user.id, event.id)

        assert first.id != second.id


async def test_booking_keeps_price_snapshot_when_event_price_changes(model_database) -> None:
    session_factory = async_sessionmaker(model_database)

    async with session_factory() as session:
        user, event = await _create_user_and_event(session)
        booking = await _add_booking(session, user.id, event.id)
        await session.execute(
            update(Event).where(Event.id == event.id).values(ticket_price=Decimal("200.00"))
        )
        await session.refresh(booking)

        assert booking.ticket_price_at_booking == Decimal("125.00")
        assert booking.total_price == Decimal("250.00")
