"""Events API routes."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, require_admin
from app.core.exceptions import (
    DuplicateEventCodeError,
    EventNotFoundError,
    SeatCapacityConflictError,
)
from app.db.session import get_db_session
from app.models import User
from app.schemas.event import (
    AddSeatsRequest,
    EventCreateRequest,
    EventListResponse,
    EventResponse,
    EventSearchParams,
    EventUpdateRequest,
)
from app.services.event_service import (
    add_event_seats,
    create_event,
    delete_event,
    list_upcoming_events,
    search_events,
    update_event,
)

router = APIRouter(prefix="/events", tags=["events"])


@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    response_model=EventResponse,
)
async def create_event_endpoint(
    payload: EventCreateRequest,
    admin_user: User = Depends(require_admin),
    session: AsyncSession = Depends(get_db_session),
) -> EventResponse:
    """Create a new event (admin only)."""
    try:
        event = await create_event(session, payload, admin_user=admin_user)
    except DuplicateEventCodeError as error:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An event with this event code already exists.",
        ) from error
    return EventResponse.model_validate(event)


@router.get(
    "",
    status_code=status.HTTP_200_OK,
    response_model=EventListResponse,
)
async def list_events_endpoint(
    _current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> EventListResponse:
    """List all non-deleted upcoming events."""
    events = await list_upcoming_events(session)
    return EventListResponse(events=events)


@router.get(
    "/search",
    status_code=status.HTTP_200_OK,
    response_model=EventListResponse,
)
async def search_events_endpoint(
    filters: Annotated[EventSearchParams, Query()],
    _current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> EventListResponse:
    """Search non-deleted upcoming events by optional filters."""
    events = await search_events(session, filters)
    return EventListResponse(events=events)


@router.put(
    "/{event_id}",
    status_code=status.HTTP_200_OK,
    response_model=EventResponse,
)
async def update_event_endpoint(
    event_id: UUID,
    payload: EventUpdateRequest,
    admin_user: User = Depends(require_admin),
    session: AsyncSession = Depends(get_db_session),
) -> EventResponse:
    """Update an active event (admin only)."""
    try:
        event = await update_event(session, event_id, payload, admin_user=admin_user)
    except EventNotFoundError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Event not found.",
        ) from error
    except DuplicateEventCodeError as error:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An event with this event code already exists.",
        ) from error
    except SeatCapacityConflictError as error:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Total seats cannot be reduced below already booked seats.",
        ) from error
    return EventResponse.model_validate(event)


@router.delete(
    "/{event_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    response_class=Response,
)
async def delete_event_endpoint(
    event_id: UUID,
    admin_user: User = Depends(require_admin),
    session: AsyncSession = Depends(get_db_session),
) -> Response:
    """Soft-delete an active event (admin only)."""
    try:
        await delete_event(session, event_id, admin_user=admin_user)
    except EventNotFoundError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Event not found.",
        ) from error
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/{event_id}/add-seats",
    status_code=status.HTTP_200_OK,
    response_model=EventResponse,
)
async def add_seats_endpoint(
    event_id: UUID,
    payload: AddSeatsRequest,
    admin_user: User = Depends(require_admin),
    session: AsyncSession = Depends(get_db_session),
) -> EventResponse:
    """Atomically add seats to an active event (admin only)."""
    try:
        event = await add_event_seats(session, event_id, payload, admin_user=admin_user)
    except EventNotFoundError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Event not found.",
        ) from error
    except SeatCapacityConflictError as error:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Resulting seat capacity exceeds supported limit.",
        ) from error
    return EventResponse.model_validate(event)
