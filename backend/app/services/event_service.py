"""Event service placeholders for the RED phase."""

from datetime import datetime
from decimal import Decimal
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Event, User
from app.schemas.event import AddSeatsRequest, EventCreateRequest, EventUpdateRequest


async def create_event(
    session: AsyncSession,
    payload: EventCreateRequest,
    *,
    admin_user: User,
) -> Event:
    """Create a new event."""
    raise NotImplementedError("Event creation has not been implemented yet.")


async def list_upcoming_events(session: AsyncSession) -> list[Event]:
    """List non-deleted upcoming events."""
    raise NotImplementedError("Listing upcoming events has not been implemented yet.")


async def search_events(
    session: AsyncSession,
    *,
    name: str | None = None,
    venue: str | None = None,
    category: str | None = None,
    start_from: datetime | None = None,
    start_to: datetime | None = None,
    min_price: Decimal | None = None,
    max_price: Decimal | None = None,
) -> list[Event]:
    """Search non-deleted upcoming events by filters."""
    raise NotImplementedError("Searching events has not been implemented yet.")


async def update_event(
    session: AsyncSession,
    event_id: UUID,
    payload: EventUpdateRequest,
    *,
    admin_user: User,
) -> Event:
    """Update an existing active event."""
    raise NotImplementedError("Event update has not been implemented yet.")


async def delete_event(
    session: AsyncSession,
    event_id: UUID,
    *,
    admin_user: User,
) -> None:
    """Soft-delete an existing active event."""
    raise NotImplementedError("Event deletion has not been implemented yet.")


async def add_event_seats(
    session: AsyncSession,
    event_id: UUID,
    payload: AddSeatsRequest,
    *,
    admin_user: User,
) -> Event:
    """Atomically add seats to an active event."""
    raise NotImplementedError("Adding event seats has not been implemented yet.")
