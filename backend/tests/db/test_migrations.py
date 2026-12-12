"""Tests for Alembic configuration and PostgreSQL schema migrations."""

import asyncio
import io
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from pathlib import Path

import pytest
import pytest_asyncio
from alembic import command
from alembic.autogenerate import compare_metadata
from alembic.config import Config
from alembic.runtime.migration import MigrationContext
from alembic.script import ScriptDirectory
from pydantic import ValidationError
from sqlalchemy import MetaData, inspect, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncEngine, async_sessionmaker

from app.core.config import get_settings
from app.db.base import Base
from app.models import Booking, Event, RefreshToken, User, UserSession

BACKEND_DIR = Path(__file__).resolve().parents[2]
ALEMBIC_INI_PATH = BACKEND_DIR / "alembic.ini"
EXPECTED_TABLES = {
    "users",
    "events",
    "bookings",
    "user_sessions",
    "refresh_tokens",
    "idempotency_records",
    "security_events",
}


def _build_alembic_config(
    database_url: str | None = None,
    *,
    stdout: io.StringIO | None = None,
) -> Config:
    config = (
        Config(str(ALEMBIC_INI_PATH), stdout=stdout)
        if stdout is not None
        else Config(str(ALEMBIC_INI_PATH))
    )
    if database_url is not None:
        config.set_main_option("sqlalchemy.url", database_url)
    return config


def _drop_all_tables(sync_connection) -> None:
    reflected = MetaData()
    reflected.reflect(bind=sync_connection)
    reflected.drop_all(bind=sync_connection)


def _inspect_table_names(sync_connection) -> set[str]:
    return set(inspect(sync_connection).get_table_names())


def _inspect_index_names(sync_connection, table_name: str) -> set[str]:
    return {index["name"] for index in inspect(sync_connection).get_indexes(table_name)}


def _compare_schema_to_models(sync_connection) -> list[object]:
    migration_context = MigrationContext.configure(
        sync_connection,
        opts={
            "compare_type": True,
            "compare_server_default": True,
        },
    )
    return compare_metadata(migration_context, Base.metadata)


@pytest_asyncio.fixture
async def clean_migration_db(
    postgres_engine: AsyncEngine,
    test_database_url: str,
) -> Config:
    async with postgres_engine.begin() as connection:
        await connection.run_sync(_drop_all_tables)

    try:
        yield _build_alembic_config(test_database_url)
    finally:
        async with postgres_engine.begin() as connection:
            await connection.run_sync(_drop_all_tables)


def test_alembic_config_uses_script_location_and_avoids_hardcoded_credentials() -> None:
    config = _build_alembic_config()

    script_location = config.get_main_option("script_location")
    configured_url = config.get_main_option("sqlalchemy.url")

    assert script_location is not None
    assert Path(script_location).resolve() == (BACKEND_DIR / "alembic").resolve()
    assert not configured_url


def test_migration_history_has_single_initial_revision() -> None:
    config = _build_alembic_config()
    script_directory = ScriptDirectory.from_config(config)

    heads = script_directory.get_heads()
    bases = script_directory.get_bases()
    revisions = list(script_directory.walk_revisions())

    assert len(heads) == 1
    assert len(bases) == 1
    assert len(revisions) >= 1


@pytest.mark.integration
def test_alembic_offline_upgrade_uses_settings_database_url(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv(
        "DATABASE_URL",
        "postgresql+asyncpg://event_ticket_app:dev_password@localhost:5433/event_ticket_booking_dev",
    )
    get_settings.cache_clear()
    output = io.StringIO()
    config = _build_alembic_config(stdout=output)

    try:
        command.upgrade(config, "head", sql=True)
    finally:
        get_settings.cache_clear()

    rendered_sql = output.getvalue()
    for table_name in EXPECTED_TABLES:
        assert f"CREATE TABLE {table_name}" in rendered_sql
    assert "alembic_version" in rendered_sql


@pytest.mark.integration
def test_alembic_offline_upgrade_rejects_invalid_settings_database_url(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv(
        "DATABASE_URL",
        "postgresql://event_ticket_app:dev_password@localhost:5433/event_ticket_booking_dev",
    )
    get_settings.cache_clear()
    output = io.StringIO()
    config = _build_alembic_config(stdout=output)

    try:
        with pytest.raises(ValidationError):
            command.upgrade(config, "head", sql=True)
    finally:
        get_settings.cache_clear()


@pytest.mark.integration
async def test_alembic_upgrade_head_creates_schema_with_zero_metadata_drift(
    clean_migration_db: Config,
    postgres_engine: AsyncEngine,
) -> None:
    await asyncio.to_thread(command.upgrade, clean_migration_db, "head")

    expected_head = ScriptDirectory.from_config(clean_migration_db).get_current_head()
    async with postgres_engine.connect() as connection:
        table_names = await connection.run_sync(_inspect_table_names)
        current_revision = await connection.scalar(
            text("SELECT version_num FROM alembic_version")
        )
        schema_diff = await connection.run_sync(_compare_schema_to_models)

    assert EXPECTED_TABLES.issubset(table_names)
    assert "alembic_version" in table_names
    assert current_revision == expected_head
    assert schema_diff == []

    await asyncio.to_thread(command.check, clean_migration_db)


@pytest.mark.integration
async def test_alembic_downgrade_base_removes_all_tables_and_reupgrades_cleanly(
    clean_migration_db: Config,
    postgres_engine: AsyncEngine,
) -> None:
    await asyncio.to_thread(command.upgrade, clean_migration_db, "head")
    await asyncio.to_thread(command.downgrade, clean_migration_db, "base")

    async with postgres_engine.connect() as connection:
        table_names = await connection.run_sync(_inspect_table_names)
        applied_versions = (
            await connection.execute(text("SELECT version_num FROM alembic_version"))
        ).scalars().all()

    assert EXPECTED_TABLES.isdisjoint(table_names)
    assert applied_versions == []

    await asyncio.to_thread(command.upgrade, clean_migration_db, "head")
    async with postgres_engine.connect() as connection:
        reupgraded_tables = await connection.run_sync(_inspect_table_names)

    assert EXPECTED_TABLES.issubset(reupgraded_tables)


@pytest.mark.integration
async def test_migrated_schema_enforces_database_invariants(
    clean_migration_db: Config,
    postgres_engine: AsyncEngine,
) -> None:
    await asyncio.to_thread(command.upgrade, clean_migration_db, "head")

    async with postgres_engine.connect() as connection:
        event_indexes = await connection.run_sync(_inspect_index_names, "events")
        refresh_indexes = await connection.run_sync(_inspect_index_names, "refresh_tokens")

    assert "ix_events_upcoming_start_time_id" in event_indexes
    assert "ix_events_category_start_time_id" in event_indexes
    assert "uq_refresh_tokens_one_active_per_session" in refresh_indexes

    session_factory = async_sessionmaker(postgres_engine, expire_on_commit=False)
    now = datetime.now(timezone.utc)

    async with session_factory() as session:
        user = User(email="alice@example.com", password_hash="argon2id$test-hash")
        session.add(user)
        await session.flush()

        assert user.id is not None
        assert user.role == "user"
        assert user.is_active is True

        event = Event(
            event_code="EVT-001",
            name="Concert",
            venue="Main Hall",
            category="music",
            start_time=now + timedelta(days=7),
            ticket_price=Decimal("49.50"),
            total_seats=100,
            seats_available=100,
            created_by=user.id,
        )
        session.add(event)
        await session.flush()

        booking = Booking(
            user_id=user.id,
            event_id=event.id,
            tickets=2,
            ticket_price_at_booking=Decimal("49.50"),
            total_price=Decimal("99.00"),
        )
        session.add(booking)
        await session.flush()

        user_session = UserSession(
            user_id=user.id,
            idle_expires_at=now + timedelta(hours=1),
            expires_at=now + timedelta(days=1),
        )
        session.add(user_session)
        await session.flush()

        first_token = RefreshToken(
            session_id=user_session.id,
            token_hash=b"a" * 32,
            expires_at=now + timedelta(days=1),
        )
        session.add(first_token)
        await session.flush()

        with pytest.raises(IntegrityError):
            async with session.begin_nested():
                session.add(User(email="Alice@example.com", password_hash="argon2id$test-hash"))
                await session.flush()

        with pytest.raises(IntegrityError):
            async with session.begin_nested():
                session.add(
                    Booking(
                        user_id=user.id,
                        event_id=event.id,
                        tickets=2,
                        ticket_price_at_booking=Decimal("49.50"),
                        total_price=Decimal("50.00"),
                    )
                )
                await session.flush()

        with pytest.raises(IntegrityError):
            async with session.begin_nested():
                session.add(
                    RefreshToken(
                        session_id=user_session.id,
                        token_hash=b"b" * 32,
                        expires_at=now + timedelta(days=1),
                    )
                )
                await session.flush()
