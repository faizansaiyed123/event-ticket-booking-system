"""Event request and response schema placeholders for the RED phase."""

from datetime import datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel


class EventCreateRequest(BaseModel):
    """Create-event request payload."""

    event_code: str
    name: str
    venue: str
    category: str
    start_time: datetime
    ticket_price: Decimal
    total_seats: int


class EventUpdateRequest(BaseModel):
    """Update-event request payload."""

    event_code: str
    name: str
    venue: str
    category: str
    start_time: datetime
    ticket_price: Decimal
    total_seats: int


class AddSeatsRequest(BaseModel):
    """Add-seats request payload."""

    seats: int


class EventResponse(BaseModel):
    """Public event representation."""

    id: UUID
    event_code: str
    name: str
    venue: str
    category: str
    start_time: datetime
    ticket_price: Decimal
    total_seats: int
    seats_available: int
    created_at: datetime
    updated_at: datetime


class EventListResponse(BaseModel):
    """List response containing matching upcoming events."""

    events: list[EventResponse]
