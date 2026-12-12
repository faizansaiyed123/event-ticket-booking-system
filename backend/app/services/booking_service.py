"""Booking service with row-level locking, price snapshots, and idempotency."""

import hashlib
import json
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, NoReturn
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.exceptions import (
    BookingAlreadyCancelledError,
    BookingForbiddenError,
    BookingNotFoundError,
    EventAlreadyStartedError,
    EventNotFoundError,
    IdempotencyConflictError,
    InsufficientSeatsError,
)
from app.models import Booking, Event, IdempotencyRecord, User
from app.schemas.booking import (
    BookingEventSummary,
    BookingResponse,
    BookTicketsRequest,
)

CREATE_BOOKING_OPERATION = "create_booking"


@dataclass(slots=True)
class BookingActionResult:
    """HTTP status and serialized response body for an idempotent booking action."""

    status_code: int
    body: dict[str, Any]


def _sha256_bytes(value: str) -> bytes:
    return hashlib.sha256(value.encode("utf-8")).digest()


def _build_booking_request_hash(event_id: UUID, tickets: int) -> bytes:
    canonical = json.dumps(
        {"event_id": str(event_id), "tickets": tickets},
        sort_keys=True,
        separators=(",", ":"),
    )
    return _sha256_bytes(canonical)


def _serialize_booking(booking: Booking, event: Event) -> dict[str, Any]:
    response = BookingResponse(
        id=booking.id,
        event_id=booking.event_id,
        event=BookingEventSummary.model_validate(event),
        tickets=booking.tickets,
        ticket_price_at_booking=booking.ticket_price_at_booking,
        total_price=booking.total_price,
        status=booking.status,
        booked_at=booking.booked_at,
        cancelled_at=booking.cancelled_at,
    )
    return response.model_dump(mode="json")


async def _abort_transaction(session: AsyncSession, error: Exception) -> NoReturn:
    await session.rollback()
    raise error


async def _claim_or_replay_idempotency(
    session: AsyncSession,
    *,
    user_id: UUID,
    operation: str,
    idempotency_key_hash: bytes,
    request_hash: bytes,
    event_id: UUID,
) -> IdempotencyRecord | BookingActionResult:
    while True:
        insert_stmt = (
            insert(IdempotencyRecord)
            .values(
                user_id=user_id,
                operation=operation,
                idempotency_key_hash=idempotency_key_hash,
                request_hash=request_hash,
                event_id=event_id,
            )
            .on_conflict_do_nothing(
                index_elements=["user_id", "operation", "idempotency_key_hash"]
            )
            .returning(IdempotencyRecord)
        )
        claimed = (await session.execute(insert_stmt)).scalar_one_or_none()
        if claimed is not None:
            return claimed

        existing = (
            await session.execute(
                select(IdempotencyRecord)
                .where(
                    IdempotencyRecord.user_id == user_id,
                    IdempotencyRecord.operation == operation,
                    IdempotencyRecord.idempotency_key_hash == idempotency_key_hash,
                )
                .with_for_update()
            )
        ).scalar_one_or_none()

        if existing is None:
            continue

        if existing.request_hash != request_hash:
            await _abort_transaction(
                session,
                IdempotencyConflictError(
                    "Idempotency key was already used with a different request payload."
                ),
            )

        if (
            existing.completed_at is not None
            and existing.response_status is not None
            and existing.response_body is not None
        ):
            result = BookingActionResult(
                status_code=existing.response_status,
                body=existing.response_body,
            )
            await session.rollback()
            return result


async def _lock_bookable_event(
    session: AsyncSession,
    event_id: UUID,
    *,
    requested_tickets: int,
    now: datetime,
) -> Event:
    event = (
        await session.execute(select(Event).where(Event.id == event_id).with_for_update())
    ).scalar_one_or_none()

    if event is None or event.deleted_at is not None:
        await _abort_transaction(session, EventNotFoundError("Event not found."))
    if event.start_time <= now:
        await _abort_transaction(session, EventAlreadyStartedError("Event has already started."))
    if event.seats_available < requested_tickets:
        await _abort_transaction(session, InsufficientSeatsError("Not enough seats available."))

    return event


async def book_tickets(
    session: AsyncSession,
    event_id: UUID,
    payload: BookTicketsRequest,
    *,
    current_user: User,
    idempotency_key: str | None = None,
) -> BookingActionResult:
    """Book tickets for an event with row locking, price snapshot, and idempotency."""
    idempotency_record: IdempotencyRecord | None = None
    if idempotency_key is not None:
        outcome = await _claim_or_replay_idempotency(
            session,
            user_id=current_user.id,
            operation=CREATE_BOOKING_OPERATION,
            idempotency_key_hash=_sha256_bytes(idempotency_key),
            request_hash=_build_booking_request_hash(event_id, payload.tickets),
            event_id=event_id,
        )
        if isinstance(outcome, BookingActionResult):
            return outcome
        idempotency_record = outcome

    now = datetime.now(timezone.utc)
    event = await _lock_bookable_event(
        session,
        event_id,
        requested_tickets=payload.tickets,
        now=now,
    )

    event.seats_available = event.seats_available - payload.tickets
    event.updated_at = now

    booking = Booking(
        user_id=current_user.id,
        event_id=event.id,
        tickets=payload.tickets,
        ticket_price_at_booking=event.ticket_price,
        total_price=event.ticket_price * payload.tickets,
        status="confirmed",
        booked_at=now,
    )
    session.add(booking)

    try:
        await session.flush()
        response_body = _serialize_booking(booking, event)
        if idempotency_record is not None:
            idempotency_record.booking_id = booking.id
            idempotency_record.response_status = 201
            idempotency_record.response_body = response_body
            idempotency_record.completed_at = now

        await session.commit()
    except Exception:
        await session.rollback()
        raise

    return BookingActionResult(status_code=201, body=response_body)


async def list_my_bookings(
    session: AsyncSession,
    *,
    current_user: User,
) -> list[Booking]:
    """Return all bookings belonging to the authenticated user in deterministic order."""
    statement = (
        select(Booking)
        .options(selectinload(Booking.event))
        .where(Booking.user_id == current_user.id)
        .order_by(Booking.booked_at.desc(), Booking.id.desc())
    )
    return list((await session.execute(statement)).scalars().all())


async def cancel_booking(
    session: AsyncSession,
    booking_id: UUID,
    *,
    current_user: User,
) -> Booking:
    """Cancel an owned booking before the event starts and restore event seats."""
    now = datetime.now(timezone.utc)
    booking = (
        await session.execute(
            select(Booking).where(Booking.id == booking_id).with_for_update()
        )
    ).scalar_one_or_none()

    if booking is None:
        await _abort_transaction(session, BookingNotFoundError("Booking not found."))
    if booking.user_id != current_user.id:
        await _abort_transaction(
            session,
            BookingForbiddenError("You do not have permission to cancel this booking."),
        )
    if booking.status == "cancelled":
        await _abort_transaction(
            session,
            BookingAlreadyCancelledError("Booking has already been cancelled."),
        )

    event = (
        await session.execute(select(Event).where(Event.id == booking.event_id).with_for_update())
    ).scalar_one_or_none()
    if event is None:
        await _abort_transaction(session, EventNotFoundError("Event not found."))
    if event.start_time <= now:
        await _abort_transaction(
            session,
            EventAlreadyStartedError("Cannot cancel a booking after the event has started."),
        )

    booking.status = "cancelled"
    booking.cancelled_at = now
    event.seats_available = event.seats_available + booking.tickets
    event.updated_at = now

    try:
        await session.commit()
    except Exception:
        await session.rollback()
        raise

    booking.event = event
    return booking
