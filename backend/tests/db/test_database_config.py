"""Tests for environment-based database configuration."""

import pytest
from pydantic import ValidationError

from app.core.config import Settings


def test_settings_reads_database_url_from_environment(monkeypatch: pytest.MonkeyPatch) -> None:
    expected_url = (
        "postgresql+asyncpg://event_ticket_app:dev_password@localhost:5433/"
        "event_ticket_booking_dev"
    )
    monkeypatch.setenv("DATABASE_URL", expected_url)
    monkeypatch.delenv("DB_POOL_SIZE", raising=False)
    monkeypatch.delenv("DB_MAX_OVERFLOW", raising=False)

    settings = Settings(_env_file=None)

    assert settings.database_url == expected_url
    assert settings.db_pool_size == 5
    assert settings.db_max_overflow == 10


def test_settings_require_a_database_url(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("DATABASE_URL", raising=False)

    with pytest.raises(ValidationError):
        Settings(_env_file=None)


@pytest.mark.parametrize(
    "database_url",
    [
        "sqlite+aiosqlite:///./database.db",
        "postgresql://user:password@localhost/database",
        "postgresql+psycopg://user:password@localhost/database",
    ],
)
def test_settings_reject_non_async_postgresql_drivers(database_url: str) -> None:
    with pytest.raises(ValidationError):
        Settings(database_url=database_url, _env_file=None)


@pytest.mark.parametrize(
    ("pool_size", "max_overflow"),
    [(0, 10), (-1, 10), (5, -1)],
)
def test_settings_reject_invalid_pool_limits(pool_size: int, max_overflow: int) -> None:
    with pytest.raises(ValidationError):
        Settings(
            database_url=(
                "postgresql+asyncpg://user:password@localhost/event_ticket_booking_dev"
            ),
            db_pool_size=pool_size,
            db_max_overflow=max_overflow,
            _env_file=None,
        )
