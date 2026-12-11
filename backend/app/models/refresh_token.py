"""Refresh-token model with database-enforced rotation history."""

from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING
from uuid import UUID, uuid4

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    LargeBinary,
    UniqueConstraint,
    Uuid,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.models.user_session import UserSession


class RefreshToken(Base):
    """A hashed refresh token issued to one user session."""

    __tablename__ = "refresh_tokens"
    __table_args__ = (
        UniqueConstraint("token_hash", name="uq_refresh_tokens_token_hash"),
        UniqueConstraint("parent_token_id", name="uq_refresh_tokens_parent_token_id"),
        UniqueConstraint(
            "session_id",
            "id",
            name="uq_refresh_tokens_session_id_id",
        ),
        ForeignKeyConstraint(
            ["session_id", "parent_token_id"],
            ["refresh_tokens.session_id", "refresh_tokens.id"],
            ondelete="RESTRICT",
            name="fk_refresh_tokens_parent_same_session",
        ),
        CheckConstraint(
            "octet_length(token_hash) = 32",
            name="token_hash_is_sha256_length",
        ),
        CheckConstraint(
            "expires_at > issued_at",
            name="expiry_after_issue",
        ),
        CheckConstraint(
            "consumed_at IS NULL "
            "OR (consumed_at >= issued_at AND consumed_at <= expires_at)",
            name="consumption_within_token_lifetime",
        ),
        CheckConstraint(
            "parent_token_id IS NULL OR parent_token_id <> id",
            name="token_cannot_be_its_own_parent",
        ),
        Index(
            "uq_refresh_tokens_one_active_per_session",
            "session_id",
            unique=True,
            postgresql_where=text("consumed_at IS NULL"),
        ),
    )

    id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid4,
        server_default=func.gen_random_uuid(),
    )
    session_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("user_sessions.id", ondelete="RESTRICT"),
        nullable=False,
    )
    token_hash: Mapped[bytes] = mapped_column(LargeBinary(32), nullable=False)
    parent_token_id: Mapped[UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        nullable=True,
    )
    issued_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )
    expires_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
    )
    consumed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    session: Mapped[UserSession] = relationship(back_populates="refresh_tokens")
