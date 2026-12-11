"""PostgreSQL integration tests for the async SQLAlchemy session lifecycle."""

import asyncio

import pytest
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker
from sqlalchemy.sql import text

from app.db import session as database_session


pytestmark = pytest.mark.integration


async def test_dedicated_postgresql_test_database_is_reachable(
    postgres_engine: AsyncEngine,
) -> None:
    async with postgres_engine.connect() as connection:
        result = await connection.execute(
            text("SELECT current_database(), current_user, 1")
        )
        database_name, database_user, one = result.one()

    assert database_name == "event_ticket_booking_test"
    assert database_user == "event_ticket_test"
    assert one == 1


async def test_database_engine_factory_creates_a_working_async_engine(
    test_database_url: str,
) -> None:
    engine = database_session.create_database_engine(
        test_database_url,
        pool_size=2,
        max_overflow=0,
    )

    try:
        assert isinstance(engine, AsyncEngine)
        async with engine.connect() as connection:
            assert await connection.scalar(text("SELECT 1")) == 1
    finally:
        await engine.dispose()


async def test_session_factory_creates_non_expiring_async_sessions(
    postgres_engine: AsyncEngine,
) -> None:
    factory = database_session.create_session_factory(postgres_engine)

    assert isinstance(factory, async_sessionmaker)
    assert factory.kw["expire_on_commit"] is False


async def test_dependency_closes_session_and_releases_its_connection(
    postgres_engine: AsyncEngine,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    factory = database_session.create_session_factory(postgres_engine)
    monkeypatch.setattr(database_session, "get_session_factory", lambda: factory)

    dependency = database_session.get_db_session()
    session = await anext(dependency)

    assert isinstance(session, AsyncSession)
    await session.execute(text("SELECT 1"))
    assert postgres_engine.pool.checkedout() == 1

    await dependency.aclose()

    assert postgres_engine.pool.checkedout() == 0


async def test_concurrent_dependencies_receive_independent_sessions_and_connections(
    postgres_engine: AsyncEngine,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    factory = database_session.create_session_factory(postgres_engine)
    monkeypatch.setattr(database_session, "get_session_factory", lambda: factory)

    first_dependency = database_session.get_db_session()
    second_dependency = database_session.get_db_session()

    first_session, second_session = await asyncio.gather(
        anext(first_dependency),
        anext(second_dependency),
    )

    try:
        assert first_session is not second_session

        backend_pids = await asyncio.gather(
            first_session.scalar(text("SELECT pg_backend_pid()")),
            second_session.scalar(text("SELECT pg_backend_pid()")),
        )
        assert backend_pids[0] != backend_pids[1]
    finally:
        await asyncio.gather(
            first_dependency.aclose(),
            second_dependency.aclose(),
        )

    assert postgres_engine.pool.checkedout() == 0


async def test_dispose_database_releases_and_resets_the_engine(
    postgres_engine: AsyncEngine,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    factory = database_session.create_session_factory(postgres_engine)
    monkeypatch.setattr(database_session, "_engine", postgres_engine)
    monkeypatch.setattr(database_session, "_session_factory", factory)

    await database_session.dispose_database()

    assert database_session._engine is None
    assert database_session._session_factory is None
    assert postgres_engine.pool.checkedout() == 0

    async with postgres_engine.connect() as connection:
        assert await connection.scalar(text("SELECT 1")) == 1
