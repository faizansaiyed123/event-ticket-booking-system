"""Booking request and response schema placeholders for the RED phase."""

from datetime import datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel


class BookTicketsRequest(BaseModel):
    """Ticket booking request payload."""

    tickets: int


class BookingEventSummary(BaseModel):
    """Event details included with a booking."""

    id: UUID
    event_code: str
    name: str
    venue: str
    category: str
    start_time: datetime


class BookingResponse(BaseModel):
    """Public representation of a user's ticket booking."""

    id: UUID
    event_id: UUID
    event: BookingEventSummary
    tickets: int
    ticket_price_at_booking: Decimal
    total_price: Decimal
    status: str
    booked_at: datetime
    cancelled_at: datetime | None = None


class BookingListResponse(BaseModel):
    """List response containing the authenticated user's bookings."""

    bookings: list[BookingResponse]
