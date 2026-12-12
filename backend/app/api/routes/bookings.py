"""Booking API routes."""

from typing import NoReturn
from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException, status
from fastapi.responses import JSONResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.exceptions import (
    BookingAlreadyCancelledError,
    BookingForbiddenError,
    BookingNotFoundError,
    EventAlreadyStartedError,
    EventNotFoundError,
    IdempotencyConflictError,
    InsufficientSeatsError,
)
from app.db.session import get_db_session
from app.models import User
from app.schemas.booking import BookingListResponse, BookingResponse, BookTicketsRequest
from app.services.booking_service import book_tickets, cancel_booking, list_my_bookings

router = APIRouter(tags=["bookings"])

MAX_IDEMPOTENCY_KEY_LENGTH = 255


def _validate_idempotency_key(raw_key: str | None) -> str | None:
    if raw_key is None:
        return None
    trimmed = raw_key.strip()
    if not trimmed or len(trimmed) > MAX_IDEMPOTENCY_KEY_LENGTH:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Idempotency-Key header must be between 1 and 255 characters.",
        )
    return trimmed


def _raise_booking_http_error(error: Exception) -> NoReturn:
    if isinstance(error, (EventNotFoundError, BookingNotFoundError)):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(error)) from error
    if isinstance(error, BookingForbiddenError):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(error)) from error
    if isinstance(
        error,
        (
            EventAlreadyStartedError,
            InsufficientSeatsError,
            BookingAlreadyCancelledError,
            IdempotencyConflictError,
        ),
    ):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(error)) from error
    raise error


@router.post(
    "/events/{event_id}/book",
    status_code=status.HTTP_201_CREATED,
    response_model=BookingResponse,
)
async def book_tickets_endpoint(
    event_id: UUID,
    payload: BookTicketsRequest,
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> JSONResponse:
    """Book one or more tickets for an upcoming event."""
    normalized_key = _validate_idempotency_key(idempotency_key)
    try:
        result = await book_tickets(
            session,
            event_id,
            payload,
            current_user=current_user,
            idempotency_key=normalized_key,
        )
    except (
        EventNotFoundError,
        EventAlreadyStartedError,
        InsufficientSeatsError,
        IdempotencyConflictError,
    ) as error:
        _raise_booking_http_error(error)
    return JSONResponse(status_code=result.status_code, content=result.body)


@router.get(
    "/bookings/me",
    status_code=status.HTTP_200_OK,
    response_model=BookingListResponse,
)
async def list_my_bookings_endpoint(
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> BookingListResponse:
    """Return all bookings created by the authenticated user."""
    bookings = await list_my_bookings(session, current_user=current_user)
    return BookingListResponse(
        bookings=[BookingResponse.model_validate(booking) for booking in bookings]
    )


@router.post(
    "/bookings/{booking_id}/cancel",
    status_code=status.HTTP_200_OK,
    response_model=BookingResponse,
)
async def cancel_booking_endpoint(
    booking_id: UUID,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> BookingResponse:
    """Cancel an owned booking before the event starts."""
    try:
        booking = await cancel_booking(session, booking_id, current_user=current_user)
    except (
        BookingNotFoundError,
        BookingForbiddenError,
        BookingAlreadyCancelledError,
        EventNotFoundError,
        EventAlreadyStartedError,
    ) as error:
        _raise_booking_http_error(error)
    return BookingResponse.model_validate(booking)
