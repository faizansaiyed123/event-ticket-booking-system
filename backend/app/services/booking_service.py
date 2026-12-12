"""Booking service placeholders for the RED phase."""

from dataclasses import dataclass
from typing import Any
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Booking, User
from app.schemas.booking import BookTicketsRequest


@dataclass(slots=True)
class BookingActionResult:
    """HTTP status and serialized response body for an idempotent booking action."""

    status_code: int
    body: dict[str, Any]


async def book_tickets(
    session: AsyncSession,
    event_id: UUID,
    payload: BookTicketsRequest,
    *,
    current_user: User,
    idempotency_key: str | None = None,
) -> BookingActionResult:
    """Book tickets for an event with concurrency and idempotency protection."""
    raise NotImplementedError("Ticket booking has not been implemented yet.")


async def list_my_bookings(
    session: AsyncSession,
    *,
    current_user: User,
) -> list[Booking]:
    """Return all bookings belonging to the authenticated user."""
    raise NotImplementedError("Listing user bookings has not been implemented yet.")


async def cancel_booking(
    session: AsyncSession,
    booking_id: UUID,
    *,
    current_user: User,
) -> Booking:
    """Cancel an owned booking before the event starts and restore event seats."""
    raise NotImplementedError("Booking cancellation has not been implemented yet.")
