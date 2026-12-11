"""User account model and database-level account invariants."""

from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING
from uuid import UUID, uuid4

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    String,
    Text,
    UniqueConstraint,
    Uuid,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.models.booking import Booking
    from app.models.idempotency_record import IdempotencyRecord
    from app.models.security_event import SecurityEvent
    from app.models.user_session import UserSession


class User(Base):
    """A registered account that can book events or administer the system."""

    __tablename__ = "users"
    __table_args__ = (
        UniqueConstraint("email", name="uq_users_email"),
        CheckConstraint(
            "email = lower(btrim(email)) AND email <> ''",
            name="email_is_normalized",
        ),
        CheckConstraint("btrim(password_hash) <> ''", name="password_hash_not_blank"),
        CheckConstraint("role IN ('user', 'admin')", name="role_is_valid"),
    )

    id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid4,
        server_default=func.gen_random_uuid(),
    )
    email: Mapped[str] = mapped_column(String(320), nullable=False)
    password_hash: Mapped[str] = mapped_column(Text, nullable=False)
    role: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="user",
        server_default="user",
    )
    is_active: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=True,
        server_default=text("true"),
    )
    password_changed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )
    last_login_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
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
        back_populates="user",
        passive_deletes="all",
    )

    sessions: Mapped[list[UserSession]] = relationship(
        back_populates="user",
        passive_deletes="all",
    )
    idempotency_records: Mapped[list[IdempotencyRecord]] = relationship(
        back_populates="user",
        passive_deletes="all",
    )
    security_events: Mapped[list[SecurityEvent]] = relationship(
        back_populates="user",
        foreign_keys="SecurityEvent.user_id",
        passive_deletes="all",
    )
