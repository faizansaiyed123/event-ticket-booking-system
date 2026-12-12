"""PostgreSQL-backed rate limiting service."""

import math
from datetime import datetime, timedelta, timezone

from sqlalchemy import case
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import AuthRateLimit


class RateLimitExceededError(Exception):
    """Raised when a rate-limited operation exceeds its threshold."""

    def __init__(self, retry_after_seconds: int, scope: str) -> None:
        self.retry_after_seconds = retry_after_seconds
        self.scope = scope
        super().__init__("Too many attempts. Please try again later.")


async def consume_rate_limit(
    session: AsyncSession,
    *,
    key: str,
    limit: int,
    window_seconds: int,
    now: datetime | None = None,
) -> int:
    """Increment a PostgreSQL rate-limit bucket and return remaining attempts."""
    current_time = now or datetime.now(timezone.utc)
    window_cutoff = current_time - timedelta(seconds=window_seconds)

    statement = insert(AuthRateLimit).values(
        key=key,
        attempt_count=1,
        window_started_at=current_time,
        updated_at=current_time,
    )
    statement = statement.on_conflict_do_update(
        index_elements=[AuthRateLimit.key],
        set_={
            "attempt_count": case(
                (AuthRateLimit.window_started_at <= window_cutoff, 1),
                else_=AuthRateLimit.attempt_count + 1,
            ),
            "window_started_at": case(
                (AuthRateLimit.window_started_at <= window_cutoff, current_time),
                else_=AuthRateLimit.window_started_at,
            ),
            "updated_at": current_time,
        },
    ).returning(AuthRateLimit.attempt_count, AuthRateLimit.window_started_at)

    attempt_count, window_started_at = (await session.execute(statement)).one()
    if attempt_count > limit:
        window_end = window_started_at + timedelta(seconds=window_seconds)
        retry_after = max(1, math.ceil((window_end - current_time).total_seconds()))
        raise RateLimitExceededError(retry_after_seconds=retry_after, scope=key)

    return limit - attempt_count
