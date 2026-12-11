"""Asynchronous PostgreSQL engine and session management."""

from collections.abc import AsyncIterator

from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker

_engine: AsyncEngine | None = None
_session_factory: async_sessionmaker[AsyncSession] | None = None


def create_database_engine(
    database_url: str,
    *,
    pool_size: int = 5,
    max_overflow: int = 10,
) -> AsyncEngine:
    raise NotImplementedError("Database engine creation has not been implemented yet.")


def create_session_factory(
    engine: AsyncEngine,
) -> async_sessionmaker[AsyncSession]:
    raise NotImplementedError("Session factory creation has not been implemented yet.")


def get_database_engine() -> AsyncEngine:
    raise NotImplementedError("Database engine lifecycle has not been implemented yet.")


def get_session_factory() -> async_sessionmaker[AsyncSession]:
    raise NotImplementedError("Session factory lifecycle has not been implemented yet.")


async def get_db_session() -> AsyncIterator[AsyncSession]:
    raise NotImplementedError("Database session dependency has not been implemented yet.")
    yield


async def dispose_database() -> None:
    raise NotImplementedError("Database engine disposal has not been implemented yet.")
