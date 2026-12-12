"""Events API routes."""

from typing import Annotated, NoReturn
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


def _raise_event_http_error(error: Exception) -> NoReturn:
    if isinstance(error, EventNotFoundError):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(error),
        ) from error
    if isinstance(error, (DuplicateEventCodeError, SeatCapacityConflictError)):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(error),
        ) from error
    raise error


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
        _raise_event_http_error(error)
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
    return EventListResponse(events=[EventResponse.model_validate(event) for event in events])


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
    return EventListResponse(events=[EventResponse.model_validate(event) for event in events])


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
    except (EventNotFoundError, DuplicateEventCodeError, SeatCapacityConflictError) as error:
        _raise_event_http_error(error)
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
        _raise_event_http_error(error)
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
    except (EventNotFoundError, SeatCapacityConflictError) as error:
        _raise_event_http_error(error)
    return EventResponse.model_validate(event)
