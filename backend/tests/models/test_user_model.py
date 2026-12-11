"""PostgreSQL integration tests for the user model."""

from datetime import datetime, timezone
from uuid import uuid4

import pytest
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import async_sessionmaker

from app.models import User

pytestmark = pytest.mark.integration


async def _add_user(session, **overrides) -> User:
    now = datetime.now(timezone.utc)
    values = {
        "id": uuid4(),
        "email": f"{uuid4().hex}@example.com",
        "password_hash": "argon2id$test-hash",
        "role": "user",
        "is_active": True,
        "created_at": now,
        "updated_at": now,
    }
    values.update(overrides)
    user = User(**values)
    session.add(user)
    await session.flush()
    return user


async def test_user_generates_uuid_role_active_flag_and_timestamps(model_database) -> None:
    session_factory = async_sessionmaker(model_database, expire_on_commit=False)

    async with session_factory() as session:
        user = User(email="new-user@example.com", password_hash="argon2id$test-hash")
        session.add(user)
        await session.flush()

        assert user.id is not None
        assert user.role == "user"
        assert user.is_active is True
        assert user.created_at is not None
        assert user.updated_at is not None


async def test_user_email_must_be_unique(model_database) -> None:
    session_factory = async_sessionmaker(model_database)

    async with session_factory() as session:
        email = "duplicate@example.com"
        await _add_user(session, email=email)
        session.add(
            User(
                id=uuid4(),
                email=email,
                password_hash="argon2id$another-hash",
                role="user",
                is_active=True,
                created_at=datetime.now(timezone.utc),
                updated_at=datetime.now(timezone.utc),
            )
        )

        with pytest.raises(IntegrityError):
            await session.flush()


@pytest.mark.parametrize("email", ["Faizan@example.com", " user@example.com", "user@example.com "])
async def test_user_email_must_be_lowercase_and_trimmed(model_database, email: str) -> None:
    session_factory = async_sessionmaker(model_database)

    async with session_factory() as session:
        session.add(
            User(
                id=uuid4(),
                email=email,
                password_hash="argon2id$test-hash",
                role="user",
                is_active=True,
                created_at=datetime.now(timezone.utc),
                updated_at=datetime.now(timezone.utc),
            )
        )

        with pytest.raises(IntegrityError):
            await session.flush()


async def test_user_role_must_be_user_or_admin(model_database) -> None:
    session_factory = async_sessionmaker(model_database)

    async with session_factory() as session:
        session.add(
            User(
                id=uuid4(),
                email="invalid-role@example.com",
                password_hash="argon2id$test-hash",
                role="superuser",
                is_active=True,
                created_at=datetime.now(timezone.utc),
                updated_at=datetime.now(timezone.utc),
            )
        )

        with pytest.raises(IntegrityError):
            await session.flush()


async def test_user_password_hash_cannot_be_blank(model_database) -> None:
    session_factory = async_sessionmaker(model_database)

    async with session_factory() as session:
        session.add(
            User(
                id=uuid4(),
                email="blank-password@example.com",
                password_hash="   ",
                role="user",
                is_active=True,
                created_at=datetime.now(timezone.utc),
                updated_at=datetime.now(timezone.utc),
            )
        )

        with pytest.raises(IntegrityError):
            await session.flush()


async def test_user_can_be_loaded_by_normalized_email(model_database) -> None:
    session_factory = async_sessionmaker(model_database)

    async with session_factory() as session:
        user = await _add_user(session, email="lookup@example.com")
        result = await session.execute(select(User).where(User.email == "lookup@example.com"))

        assert result.scalar_one().id == user.id
