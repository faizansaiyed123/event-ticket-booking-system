"""Shared fixtures for database tests."""

import os

import pytest
import pytest_asyncio
from sqlalchemy.engine import make_url
from sqlalchemy.ext.asyncio import AsyncEngine, create_async_engine
from sqlalchemy.sql import text

from app.db.base import Base
from app.models import (
    Booking,
    Event,
    IdempotencyRecord,
    RefreshToken,
    SecurityEvent,
    User,
    UserSession,
)

MODEL_CLASSES = (
    User,
    Event,
    Booking,
    UserSession,
    RefreshToken,
    IdempotencyRecord,
    SecurityEvent,
)


@pytest.fixture(scope="session")
def test_database_url() -> str:
    database_url = os.getenv("TEST_DATABASE_URL")
    if not database_url:
        pytest.fail("TEST_DATABASE_URL must point to the dedicated PostgreSQL test database.")

    parsed_url = make_url(database_url)
    if parsed_url.drivername != "postgresql+asyncpg":
        pytest.fail("Integration tests require the postgresql+asyncpg driver.")
    if parsed_url.database != "event_ticket_booking_test":
        pytest.fail("Integration tests may only use event_ticket_booking_test.")
    if parsed_url.username != "event_ticket_test":
        pytest.fail("Integration tests must use the restricted event_ticket_test role.")

    development_url = os.getenv("DATABASE_URL")
    if development_url:
        parsed_development_url = make_url(development_url)
        if (
            parsed_development_url.database == parsed_url.database
            or parsed_development_url.username == parsed_url.username
        ):
            pytest.fail("Development and test databases must use separate databases and roles.")

    return database_url


@pytest_asyncio.fixture
async def postgres_engine(test_database_url: str) -> AsyncEngine:
    engine = create_async_engine(
        test_database_url,
        pool_size=3,
        max_overflow=0,
        pool_pre_ping=True,
    )

    try:
        async with engine.connect() as connection:
            database_name, database_user = (
                await connection.execute(
                    text("SELECT current_database(), current_user")
                )
            ).one()

        if database_name != "event_ticket_booking_test":
            pytest.fail(f"Connected to unexpected database: {database_name}")
        if database_user != "event_ticket_test":
            pytest.fail(f"Connected with unexpected database role: {database_user}")

        yield engine
    finally:
        await engine.dispose()


@pytest_asyncio.fixture
async def model_database(postgres_engine: AsyncEngine) -> AsyncEngine:
    """Create all seven model tables in the isolated PostgreSQL test database."""
    assert len(MODEL_CLASSES) == 7

    async with postgres_engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)

    try:
        yield postgres_engine
    finally:
        async with postgres_engine.begin() as connection:
            await connection.run_sync(Base.metadata.drop_all)
