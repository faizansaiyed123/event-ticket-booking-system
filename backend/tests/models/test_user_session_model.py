"""PostgreSQL integration tests for user sessions."""

from datetime import datetime, timedelta, timezone
from uuid import uuid4

import pytest
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import async_sessionmaker

from app.models import User, UserSession

pytestmark = pytest.mark.integration


async def _add_user(session) -> User:
    now = datetime.now(timezone.utc)
    user = User(
        email=f"{uuid4().hex}@example.com",
        password_hash="argon2id$test-hash",
        role="user",
        is_active=True,
        created_at=now,
        updated_at=now,
    )
    session.add(user)
    await session.flush()
    return user


async def _add_session(session, user_id, **overrides) -> UserSession:
    now = datetime.now(timezone.utc)
    values = {
        "user_id": user_id,
        "device_name": "Desktop browser",
        "user_agent": "Mozilla/5.0",
        "idle_expires_at": now + timedelta(hours=1),
        "expires_at": now + timedelta(days=30),
    }
    values.update(overrides)
    user_session = UserSession(**values)
    session.add(user_session)
    await session.flush()
    return user_session


async def test_session_generates_uuid_and_activity_timestamps(model_database) -> None:
    factory = async_sessionmaker(model_database)
    async with factory() as session:
        user = await _add_user(session)
        user_session = await _add_session(session, user.id)

        assert user_session.id is not None
        assert user_session.created_at is not None
        assert user_session.last_seen_at is not None
        assert user_session.last_seen_at >= user_session.created_at
        assert user_session.revoked_at is None
        assert user_session.revocation_reason is None


async def test_user_can_have_multiple_independent_sessions(model_database) -> None:
    factory = async_sessionmaker(model_database)
    async with factory() as session:
        user = await _add_user(session)
        first = await _add_session(session, user.id, device_name="Laptop")
        second = await _add_session(session, user.id, device_name="Phone")

        assert first.id != second.id
        assert first.user_id == second.user_id


async def test_session_must_reference_an_existing_user(model_database) -> None:
    factory = async_sessionmaker(model_database)
    async with factory() as session:
        with pytest.raises(IntegrityError):
            await _add_session(session, uuid4())


@pytest.mark.parametrize(
    "overrides",
    [
        {"expires_at": datetime.now(timezone.utc) - timedelta(minutes=1)},
        {
            "idle_expires_at": datetime.now(timezone.utc) + timedelta(days=2),
            "expires_at": datetime.now(timezone.utc) + timedelta(days=1),
        },
        {"idle_expires_at": datetime.now(timezone.utc) - timedelta(minutes=1)},
        {
            "created_at": datetime.now(timezone.utc),
            "last_seen_at": datetime.now(timezone.utc) - timedelta(minutes=1),
        },
    ],
)
async def test_session_expiry_and_activity_times_must_be_consistent(
    model_database,
    overrides: dict,
) -> None:
    factory = async_sessionmaker(model_database)
    async with factory() as session:
        user = await _add_user(session)
        with pytest.raises(IntegrityError):
            await _add_session(session, user.id, **overrides)


@pytest.mark.parametrize(
    "overrides",
    [
        {"revoked_at": datetime.now(timezone.utc)},
        {"revocation_reason": "user_logout"},
        {
            "revoked_at": datetime.now(timezone.utc),
            "revocation_reason": "   ",
        },
    ],
)
async def test_session_revocation_timestamp_and_reason_must_be_paired(
    model_database,
    overrides: dict,
) -> None:
    factory = async_sessionmaker(model_database)
    async with factory() as session:
        user = await _add_user(session)
        with pytest.raises(IntegrityError):
            await _add_session(session, user.id, **overrides)


async def test_session_can_be_revoked_with_a_reason(model_database) -> None:
    factory = async_sessionmaker(model_database)
    async with factory() as session:
        user = await _add_user(session)
        user_session = await _add_session(
            session,
            user.id,
            revoked_at=datetime.now(timezone.utc),
            revocation_reason="user_logout",
        )

        assert user_session.revoked_at is not None
        assert user_session.revocation_reason == "user_logout"


async def test_session_prevents_physical_user_deletion(model_database) -> None:
    factory = async_sessionmaker(model_database)
    async with factory() as session:
        user = await _add_user(session)
        await _add_session(session, user.id)
        await session.delete(user)

        with pytest.raises(IntegrityError):
            await session.flush()
