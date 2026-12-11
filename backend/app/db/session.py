"""Asynchronous PostgreSQL engine and session management."""

from collections.abc import AsyncIterator

from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

from app.core.config import (
    DEFAULT_DB_MAX_OVERFLOW,
    DEFAULT_DB_POOL_SIZE,
    get_settings,
)

_engine: AsyncEngine | None = None
_session_factory: async_sessionmaker[AsyncSession] | None = None


def create_database_engine(
    database_url: str,
    *,
    pool_size: int = DEFAULT_DB_POOL_SIZE,
    max_overflow: int = DEFAULT_DB_MAX_OVERFLOW,
) -> AsyncEngine:
    """Create an async SQLAlchemy engine with connection health checks."""
    return create_async_engine(
        database_url,
        pool_size=pool_size,
        max_overflow=max_overflow,
        pool_pre_ping=True,
    )


def create_session_factory(
    engine: AsyncEngine,
) -> async_sessionmaker[AsyncSession]:
    """Create independent, non-expiring async sessions for requests and tasks."""
    return async_sessionmaker(
        bind=engine,
        class_=AsyncSession,
        expire_on_commit=False,
        autoflush=False,
    )


def get_database_engine() -> AsyncEngine:
    """Return the process-wide engine, creating it on first use."""
    global _engine

    if _engine is None:
        settings = get_settings()
        _engine = create_database_engine(
            settings.database_url,
            pool_size=settings.db_pool_size,
            max_overflow=settings.db_max_overflow,
        )

    return _engine


def get_session_factory() -> async_sessionmaker[AsyncSession]:
    """Return the cached async session factory."""
    global _session_factory

    if _session_factory is None:
        _session_factory = create_session_factory(get_database_engine())

    return _session_factory


async def get_db_session() -> AsyncIterator[AsyncSession]:
    """Yield one request-scoped session and always close it after use."""
    async with get_session_factory()() as session:
        yield session


async def dispose_database() -> None:
    """Dispose the connection pool and reset cached database resources."""
    global _engine, _session_factory

    engine = _engine
    _engine = None
    _session_factory = None

    if engine is not None:
        await engine.dispose()
