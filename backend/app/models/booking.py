"""Booking model and database-level booking history invariants."""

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
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.models.event import Event
    from app.models.idempotency_record import IdempotencyRecord
    from app.models.user import User


class Booking(Base):
    """A historical record of tickets purchased by one user for one event."""

    __tablename__ = "bookings"
    __table_args__ = (
        CheckConstraint("tickets >= 1", name="ticket_count_is_positive"),
        CheckConstraint(
            "ticket_price_at_booking >= 0 "
            "AND ticket_price_at_booking < 'Infinity'::numeric",
            name="ticket_price_snapshot_is_finite_and_non_negative",
        ),
        CheckConstraint(
            "total_price >= 0 "
            "AND total_price < 'Infinity'::numeric "
            "AND total_price = ticket_price_at_booking * tickets",
            name="total_price_matches_snapshot",
        ),
        CheckConstraint(
            "status IN ('confirmed', 'cancelled')",
            name="status_is_valid",
        ),
        CheckConstraint(
            "(status = 'confirmed' AND cancelled_at IS NULL) "
            "OR (status = 'cancelled' AND cancelled_at IS NOT NULL)",
            name="status_matches_cancellation_time",
        ),
        Index("ix_bookings_user_booked_at_id", "user_id", "booked_at", "id"),
    )

    id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid4,
        server_default=func.gen_random_uuid(),
    )
    user_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )
    event_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("events.id", ondelete="RESTRICT"),
        nullable=False,
    )
    tickets: Mapped[int] = mapped_column(Integer, nullable=False)
    ticket_price_at_booking: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    total_price: Mapped[Decimal] = mapped_column(Numeric(22, 2), nullable=False)
    status: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="confirmed",
        server_default="confirmed",
    )
    booked_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )
    cancelled_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    user: Mapped[User] = relationship(back_populates="bookings")
    event: Mapped[Event] = relationship(back_populates="bookings")

    idempotency_records: Mapped[list[IdempotencyRecord]] = relationship(
        back_populates="booking",
        foreign_keys="IdempotencyRecord.booking_id",
        passive_deletes="all",
    )
