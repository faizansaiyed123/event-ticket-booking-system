"""Booking request and response schemas."""

from datetime import datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StrictInt

MAX_POSTGRES_INT = 2_147_483_647


class BookTicketsRequest(BaseModel):
    """Ticket booking request payload."""

    model_config = ConfigDict(extra="forbid")

    tickets: StrictInt = Field(gt=0, le=MAX_POSTGRES_INT)


class BookingEventSummary(BaseModel):
    """Event details included with a booking."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    event_code: str
    name: str
    venue: str
    category: str
    start_time: datetime


class BookingResponse(BaseModel):
    """Public representation of a user's ticket booking."""

    model_config = ConfigDict(from_attributes=True)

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
