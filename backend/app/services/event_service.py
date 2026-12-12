"""Event management, search, soft deletion, and capacity services."""

from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import select, update
from sqlalchemy.exc import DataError, IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import (
    DuplicateEventCodeError,
    EventNotFoundError,
    SeatCapacityConflictError,
)
from app.models import Event, User
from app.schemas.event import (
    AddSeatsRequest,
    EventCreateRequest,
    EventSearchParams,
    EventUpdateRequest,
)


def _escape_like_pattern(value: str) -> str:
    return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def _is_duplicate_event_code_error(error: IntegrityError) -> bool:
    return "uq_events_event_code" in str(error.orig)


async def create_event(
    session: AsyncSession,
    payload: EventCreateRequest,
    *,
    admin_user: User,
) -> Event:
    """Create a new event with unique normalized event code."""
    event = Event(
        event_code=payload.event_code,
        name=payload.name,
        venue=payload.venue,
        category=payload.category,
        start_time=payload.start_time,
        ticket_price=payload.ticket_price,
        total_seats=payload.total_seats,
        seats_available=payload.total_seats,
        created_by=admin_user.id,
    )
    session.add(event)

    try:
        await session.commit()
    except IntegrityError as error:
        await session.rollback()
        if _is_duplicate_event_code_error(error):
            raise DuplicateEventCodeError(
                "An event with this event code already exists."
            ) from error
        raise

    await session.refresh(event)
    return event


async def list_upcoming_events(session: AsyncSession) -> list[Event]:
    """Return non-deleted upcoming events in deterministic chronological order."""
    now = datetime.now(timezone.utc)
    statement = (
        select(Event)
        .where(Event.deleted_at.is_(None), Event.start_time > now)
        .order_by(Event.start_time.asc(), Event.id.asc())
    )
    return list((await session.execute(statement)).scalars().all())


async def search_events(
    session: AsyncSession,
    filters: EventSearchParams,
) -> list[Event]:
    """Search non-deleted upcoming events matching the provided filters."""
    now = datetime.now(timezone.utc)
    statement = select(Event).where(Event.deleted_at.is_(None), Event.start_time > now)

    if filters.name is not None:
        statement = statement.where(
            Event.name.ilike(f"%{_escape_like_pattern(filters.name)}%", escape="\\")
        )
    if filters.venue is not None:
        statement = statement.where(
            Event.venue.ilike(f"%{_escape_like_pattern(filters.venue)}%", escape="\\")
        )
    if filters.category is not None:
        statement = statement.where(Event.category == filters.category)
    if filters.start_from is not None:
        statement = statement.where(Event.start_time >= filters.start_from)
    if filters.start_to is not None:
        statement = statement.where(Event.start_time <= filters.start_to)
    if filters.min_price is not None:
        statement = statement.where(Event.ticket_price >= filters.min_price)
    if filters.max_price is not None:
        statement = statement.where(Event.ticket_price <= filters.max_price)

    statement = statement.order_by(Event.start_time.asc(), Event.id.asc())
    return list((await session.execute(statement)).scalars().all())


async def update_event(
    session: AsyncSession,
    event_id: UUID,
    payload: EventUpdateRequest,
    *,
    admin_user: User,
) -> Event:
    """Update an active event while preserving booked seat counts and unique codes."""
    event = (
        await session.execute(
            select(Event).where(Event.id == event_id, Event.deleted_at.is_(None))
        )
    ).scalar_one_or_none()
    if event is None:
        raise EventNotFoundError("Event not found.")

    booked_seats = event.total_seats - event.seats_available
    if payload.total_seats < booked_seats:
        raise SeatCapacityConflictError(
            "Total seats cannot be reduced below already booked seats."
        )

    event.event_code = payload.event_code
    event.name = payload.name
    event.venue = payload.venue
    event.category = payload.category
    event.start_time = payload.start_time
    event.ticket_price = payload.ticket_price
    event.total_seats = payload.total_seats
    event.seats_available = payload.total_seats - booked_seats
    event.updated_by = admin_user.id
    event.updated_at = datetime.now(timezone.utc)

    try:
        await session.commit()
    except IntegrityError as error:
        await session.rollback()
        if _is_duplicate_event_code_error(error):
            raise DuplicateEventCodeError(
                "An event with this event code already exists."
            ) from error
        raise

    await session.refresh(event)
    return event


async def delete_event(
    session: AsyncSession,
    event_id: UUID,
    *,
    admin_user: User,
) -> None:
    """Soft-delete an active event."""
    now = datetime.now(timezone.utc)
    statement = (
        update(Event)
        .where(Event.id == event_id, Event.deleted_at.is_(None))
        .values(
            deleted_at=now,
            deleted_by=admin_user.id,
            updated_by=admin_user.id,
            updated_at=now,
        )
        .returning(Event.id)
    )
    deleted_id = (await session.execute(statement)).scalar_one_or_none()
    if deleted_id is None:
        await session.rollback()
        raise EventNotFoundError("Event not found.")

    await session.commit()


async def add_event_seats(
    session: AsyncSession,
    event_id: UUID,
    payload: AddSeatsRequest,
    *,
    admin_user: User,
) -> Event:
    """Atomically increase total and available seat capacity on an active event."""
    now = datetime.now(timezone.utc)
    statement = (
        update(Event)
        .where(Event.id == event_id, Event.deleted_at.is_(None))
        .values(
            total_seats=Event.total_seats + payload.seats,
            seats_available=Event.seats_available + payload.seats,
            updated_by=admin_user.id,
            updated_at=now,
        )
        .returning(Event)
    )

    try:
        event = (await session.execute(statement)).scalar_one_or_none()
    except DataError as error:
        await session.rollback()
        raise SeatCapacityConflictError(
            "Resulting seat capacity exceeds supported limit."
        ) from error

    if event is None:
        await session.rollback()
        raise EventNotFoundError("Event not found.")

    await session.commit()
    return event
