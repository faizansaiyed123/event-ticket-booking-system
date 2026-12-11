"""PostgreSQL integration tests for idempotency records."""

from datetime import datetime, timedelta, timezone
from decimal import Decimal
from uuid import uuid4

import pytest
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import async_sessionmaker

from app.models import Booking, Event, IdempotencyRecord, User

pytestmark = pytest.mark.integration


async def _add_user(session) -> User:
    now = datetime.now(timezone.utc)
    user = User(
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
        event_code=f"EVT-{uuid4().hex[:12].upper()}",
        name="Test event",
        venue="Community Hall",
        category="technology",
        start_time=now + timedelta(days=10),
        ticket_price=Decimal("100.00"),
        total_seats=100,
        seats_available=100,
        created_by=created_by,
        created_at=now,
        updated_at=now,
    )
    session.add(event)
    await session.flush()
    return event


async def _add_booking(session, user_id, event_id) -> Booking:
    now = datetime.now(timezone.utc)
    booking = Booking(
        user_id=user_id,
        event_id=event_id,
        tickets=2,
        ticket_price_at_booking=Decimal("100.00"),
        total_price=Decimal("200.00"),
        status="confirmed",
        booked_at=now,
    )
    session.add(booking)
    await session.flush()
    return booking


async def _add_record(session, user_id, **overrides) -> IdempotencyRecord:
    values = {
        "user_id": user_id,
        "operation": "create_booking",
        "idempotency_key_hash": uuid4().bytes + uuid4().bytes,
        "request_hash": uuid4().bytes + uuid4().bytes,
    }
    values.update(overrides)
    record = IdempotencyRecord(**values)
    session.add(record)
    await session.flush()
    return record


async def test_idempotency_record_generates_uuid_and_creation_timestamp(model_database) -> None:
    factory = async_sessionmaker(model_database)
    async with factory() as session:
        user = await _add_user(session)
        record = await _add_record(session, user.id)

        assert record.id is not None
        assert record.created_at is not None
        assert record.completed_at is None
        assert record.response_status is None
        assert record.response_body is None


async def test_idempotency_key_is_unique_per_user_and_operation(model_database) -> None:
    factory = async_sessionmaker(model_database)
    async with factory() as session:
        user = await _add_user(session)
        key_hash = uuid4().bytes + uuid4().bytes
        await _add_record(session, user.id, idempotency_key_hash=key_hash)

        with pytest.raises(IntegrityError):
            await _add_record(session, user.id, idempotency_key_hash=key_hash)


async def test_same_key_can_be_used_for_a_different_operation_or_user(model_database) -> None:
    factory = async_sessionmaker(model_database)
    async with factory() as session:
        first_user = await _add_user(session)
        second_user = await _add_user(session)
        key_hash = uuid4().bytes + uuid4().bytes
        await _add_record(session, first_user.id, idempotency_key_hash=key_hash)
        await _add_record(
            session,
            first_user.id,
            idempotency_key_hash=key_hash,
            operation="cancel_booking",
        )
        await _add_record(
            session,
            second_user.id,
            idempotency_key_hash=key_hash,
        )


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("idempotency_key_hash", b"x" * 31),
        ("idempotency_key_hash", b"x" * 33),
        ("request_hash", b"x" * 31),
        ("request_hash", b"x" * 33),
    ],
)
async def test_idempotency_hashes_must_be_32_bytes(
    model_database,
    field: str,
    value: bytes,
) -> None:
    factory = async_sessionmaker(model_database)
    async with factory() as session:
        user = await _add_user(session)
        with pytest.raises(IntegrityError):
            await _add_record(session, user.id, **{field: value})


async def test_idempotency_operation_cannot_be_blank(model_database) -> None:
    factory = async_sessionmaker(model_database)
    async with factory() as session:
        user = await _add_user(session)
        with pytest.raises(IntegrityError):
            await _add_record(session, user.id, operation="   ")


@pytest.mark.parametrize("response_status", [99, 600])
async def test_response_status_must_be_an_http_status_code(
    model_database,
    response_status: int,
) -> None:
    factory = async_sessionmaker(model_database)
    async with factory() as session:
        user = await _add_user(session)
        with pytest.raises(IntegrityError):
            await _add_record(
                session,
                user.id,
                response_status=response_status,
                response_body={"detail": "business error"},
                completed_at=datetime.now(timezone.utc),
            )


@pytest.mark.parametrize(
    "overrides",
    [
        {"response_status": 201},
        {"response_body": {"booking_id": str(uuid4())}},
        {"completed_at": datetime.now(timezone.utc)},
    ],
)
async def test_idempotency_completion_fields_must_be_set_together(
    model_database,
    overrides: dict,
) -> None:
    factory = async_sessionmaker(model_database)
    async with factory() as session:
        user = await _add_user(session)
        with pytest.raises(IntegrityError):
            await _add_record(session, user.id, **overrides)


@pytest.mark.parametrize("response_body", [["not", "an", "object"], "not-an-object", 42])
async def test_idempotency_response_body_must_be_a_json_object(
    model_database,
    response_body,
) -> None:
    factory = async_sessionmaker(model_database)
    async with factory() as session:
        user = await _add_user(session)
        with pytest.raises(IntegrityError):
            await _add_record(
                session,
                user.id,
                response_status=201,
                response_body=response_body,
                completed_at=datetime.now(timezone.utc),
            )


async def test_completed_idempotency_record_stores_response(model_database) -> None:
    factory = async_sessionmaker(model_database)
    async with factory() as session:
        user = await _add_user(session)
        response_body = {"booking_id": str(uuid4()), "status": "confirmed"}
        record = await _add_record(
            session,
            user.id,
            response_status=201,
            response_body=response_body,
            completed_at=datetime.now(timezone.utc),
        )

        assert record.response_status == 201
        assert record.response_body == response_body
        assert record.completed_at is not None


async def test_idempotency_record_must_reference_an_existing_user(model_database) -> None:
    factory = async_sessionmaker(model_database)
    async with factory() as session:
        with pytest.raises(IntegrityError):
            await _add_record(session, uuid4())


async def test_idempotency_record_event_reference_must_exist(model_database) -> None:
    factory = async_sessionmaker(model_database)
    async with factory() as session:
        user = await _add_user(session)
        with pytest.raises(IntegrityError):
            await _add_record(session, user.id, event_id=uuid4())


async def test_idempotency_record_booking_reference_must_exist(model_database) -> None:
    factory = async_sessionmaker(model_database)
    async with factory() as session:
        user = await _add_user(session)
        with pytest.raises(IntegrityError):
            await _add_record(session, user.id, booking_id=uuid4())


async def test_idempotency_record_prevents_physical_user_deletion(model_database) -> None:
    factory = async_sessionmaker(model_database)
    async with factory() as session:
        record_owner = await _add_user(session)
        event_creator = await _add_user(session)
        await _add_event(session, event_creator.id)
        await _add_record(session, record_owner.id)
        await session.delete(record_owner)

        with pytest.raises(IntegrityError):
            await session.flush()


async def test_idempotency_record_prevents_physical_event_deletion(model_database) -> None:
    factory = async_sessionmaker(model_database)
    async with factory() as session:
        user = await _add_user(session)
        event = await _add_event(session, user.id)
        await _add_record(session, user.id, event_id=event.id)
        await session.delete(event)

        with pytest.raises(IntegrityError):
            await session.flush()


async def test_idempotency_record_prevents_physical_booking_deletion(model_database) -> None:
    factory = async_sessionmaker(model_database)
    async with factory() as session:
        user = await _add_user(session)
        event = await _add_event(session, user.id)
        booking = await _add_booking(session, user.id, event.id)
        await _add_record(session, user.id, booking_id=booking.id)
        await session.delete(booking)

        with pytest.raises(IntegrityError):
            await session.flush()
