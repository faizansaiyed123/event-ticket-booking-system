"""Event model and database-level ticket inventory invariants."""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import TYPE_CHECKING
from uuid import UUID, uuid4

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Uuid,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.models.booking import Booking
    from app.models.idempotency_record import IdempotencyRecord


class Event(Base):
    """An event with a fixed ticket price and available seat count."""

    __tablename__ = "events"
    __table_args__ = (
        CheckConstraint(
            "event_code = upper(btrim(event_code)) AND event_code <> ''",
            name="event_code_is_normalized",
        ),
        CheckConstraint("btrim(name) <> ''", name="name_not_blank"),
        CheckConstraint("btrim(venue) <> ''", name="venue_not_blank"),
        CheckConstraint(
            "category = lower(btrim(category)) AND category <> ''",
            name="category_is_normalized",
        ),
        CheckConstraint(
            "ticket_price >= 0 AND ticket_price < 'Infinity'::numeric",
            name="ticket_price_is_finite_and_non_negative",
        ),
        CheckConstraint(
            "total_seats >= 0 AND seats_available >= 0 "
            "AND seats_available <= total_seats",
            name="seat_counts_are_valid",
        ),
        CheckConstraint(
            "(deleted_at IS NULL AND deleted_by IS NULL) "
            "OR (deleted_at IS NOT NULL AND deleted_by IS NOT NULL)",
            name="soft_delete_fields_are_paired",
        ),
        Index(
            "ix_events_upcoming_start_time_id",
            "start_time",
            "id",
            postgresql_where=text("deleted_at IS NULL"),
        ),
        Index(
            "ix_events_category_start_time_id",
            "category",
            "start_time",
            "id",
            postgresql_where=text("deleted_at IS NULL"),
        ),
    )

    id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid4,
        server_default=func.gen_random_uuid(),
    )
    event_code: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    venue: Mapped[str] = mapped_column(String(255), nullable=False)
    category: Mapped[str] = mapped_column(String(100), nullable=False)
    start_time: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    ticket_price: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    total_seats: Mapped[int] = mapped_column(Integer, nullable=False)
    seats_available: Mapped[int] = mapped_column(Integer, nullable=False)
    created_by: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )
    updated_by: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    deleted_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )
    deleted_by: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    bookings: Mapped[list[Booking]] = relationship(
        back_populates="event",
        passive_deletes="all",
    )

    idempotency_records: Mapped[list[IdempotencyRecord]] = relationship(
        back_populates="event",
        foreign_keys="IdempotencyRecord.event_id",
        passive_deletes="all",
    )
