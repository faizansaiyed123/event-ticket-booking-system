"""PostgreSQL-backed rate limiting placeholder for the RED phase."""

from datetime import datetime

from sqlalchemy.ext.asyncio import AsyncSession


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
    """Increment a PostgreSQL rate-limit bucket and return retry-after if exceeded."""
    raise NotImplementedError("PostgreSQL rate limiting has not been implemented yet.")
