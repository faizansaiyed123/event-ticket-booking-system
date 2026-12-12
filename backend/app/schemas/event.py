"""Event request and response schemas."""

from datetime import datetime, timezone
from decimal import Decimal
from uuid import UUID

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StrictInt,
    field_validator,
    model_validator,
)

MAX_POSTGRES_INT = 2_147_483_647


def _require_non_blank_trimmed(value: str, field_name: str) -> str:
    trimmed = value.strip()
    if not trimmed:
        raise ValueError(f"{field_name} must not be blank.")
    return trimmed


def _require_timezone_aware(value: datetime, field_name: str) -> datetime:
    if value.tzinfo is None or value.utcoffset() is None:
        raise ValueError(f"{field_name} must include a timezone offset.")
    return value


class _EventWriteBase(BaseModel):
    """Shared strict validation for creating and updating events."""

    model_config = ConfigDict(extra="forbid")

    event_code: str = Field(min_length=1, max_length=50)
    name: str = Field(min_length=1, max_length=255)
    venue: str = Field(min_length=1, max_length=255)
    category: str = Field(min_length=1, max_length=100)
    start_time: datetime
    ticket_price: Decimal = Field(ge=0, max_digits=12, decimal_places=2)
    total_seats: StrictInt = Field(gt=0, le=MAX_POSTGRES_INT)

    @field_validator("event_code")
    @classmethod
    def normalize_event_code(cls, value: str) -> str:
        return _require_non_blank_trimmed(value, "event_code").upper()

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        return _require_non_blank_trimmed(value, "name")

    @field_validator("venue")
    @classmethod
    def validate_venue(cls, value: str) -> str:
        return _require_non_blank_trimmed(value, "venue")

    @field_validator("category")
    @classmethod
    def normalize_category(cls, value: str) -> str:
        return _require_non_blank_trimmed(value, "category").lower()

    @field_validator("start_time")
    @classmethod
    def validate_start_time(cls, value: datetime) -> datetime:
        aware = _require_timezone_aware(value, "start_time")
        if aware <= datetime.now(timezone.utc):
            raise ValueError("start_time must be in the future.")
        return aware

    @field_validator("ticket_price")
    @classmethod
    def validate_ticket_price(cls, value: Decimal) -> Decimal:
        if not value.is_finite():
            raise ValueError("ticket_price must be a finite decimal.")
        return value


class EventCreateRequest(_EventWriteBase):
    """Create-event request payload."""


class EventUpdateRequest(_EventWriteBase):
    """Update-event request payload."""


class AddSeatsRequest(BaseModel):
    """Add-seats request payload."""

    model_config = ConfigDict(extra="forbid")

    seats: StrictInt = Field(gt=0, le=MAX_POSTGRES_INT)


class EventSearchParams(BaseModel):
    """Validated query parameters for searching upcoming events."""

    name: str | None = Field(default=None, max_length=255)
    venue: str | None = Field(default=None, max_length=255)
    category: str | None = Field(default=None, max_length=100)
    start_from: datetime | None = None
    start_to: datetime | None = None
    min_price: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    max_price: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)

    @field_validator("name", "venue")
    @classmethod
    def trim_optional_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        trimmed = value.strip()
        return trimmed or None

    @field_validator("category")
    @classmethod
    def normalize_optional_category(cls, value: str | None) -> str | None:
        if value is None:
            return None
        trimmed = value.strip().lower()
        return trimmed or None

    @field_validator("start_from", "start_to")
    @classmethod
    def validate_optional_datetime(cls, value: datetime | None) -> datetime | None:
        if value is None:
            return None
        return _require_timezone_aware(value, "datetime filter")

    @field_validator("min_price", "max_price")
    @classmethod
    def validate_optional_price(cls, value: Decimal | None) -> Decimal | None:
        if value is None:
            return None
        if not value.is_finite():
            raise ValueError("Price filter must be a finite decimal.")
        return value

    @model_validator(mode="after")
    def validate_ranges(self) -> "EventSearchParams":
        if self.start_from is not None and self.start_to is not None:
            if self.start_from > self.start_to:
                raise ValueError("start_from cannot be later than start_to.")
        if self.min_price is not None and self.max_price is not None:
            if self.min_price > self.max_price:
                raise ValueError("min_price cannot exceed max_price.")
        return self


class EventResponse(BaseModel):
    """Public event representation."""

    model_config = ConfigDict(from_attributes=True)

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
