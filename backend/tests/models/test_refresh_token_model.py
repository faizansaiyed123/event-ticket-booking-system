"""PostgreSQL integration tests for refresh-token history and rotation constraints."""

from datetime import datetime, timedelta, timezone
from uuid import uuid4

import pytest
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import async_sessionmaker

from app.models import RefreshToken, User, UserSession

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


async def _add_session(session, user_id) -> UserSession:
    now = datetime.now(timezone.utc)
    user_session = UserSession(
        user_id=user_id,
        idle_expires_at=now + timedelta(hours=1),
        expires_at=now + timedelta(days=30),
    )
    session.add(user_session)
    await session.flush()
    return user_session


async def _add_token(session, session_id, **overrides) -> RefreshToken:
    now = datetime.now(timezone.utc)
    values = {
        "session_id": session_id,
        "token_hash": uuid4().bytes + uuid4().bytes,
        "issued_at": now - timedelta(minutes=1),
        "expires_at": now + timedelta(days=7),
    }
    values.update(overrides)
    token = RefreshToken(**values)
    session.add(token)
    await session.flush()
    return token


async def test_refresh_token_generates_uuid_and_issue_timestamp(model_database) -> None:
    factory = async_sessionmaker(model_database)
    async with factory() as session:
        user = await _add_user(session)
        user_session = await _add_session(session, user.id)
        token = RefreshToken(
            session_id=user_session.id,
            token_hash=uuid4().bytes + uuid4().bytes,
            expires_at=datetime.now(timezone.utc) + timedelta(days=7),
        )
        session.add(token)
        await session.flush()

        assert token.id is not None
        assert token.issued_at is not None


@pytest.mark.parametrize("token_hash", [b"x" * 31, b"x" * 33])
async def test_refresh_token_hash_must_be_32_bytes(model_database, token_hash: bytes) -> None:
    factory = async_sessionmaker(model_database)
    async with factory() as session:
        user = await _add_user(session)
        user_session = await _add_session(session, user.id)
        with pytest.raises(IntegrityError):
            await _add_token(session, user_session.id, token_hash=token_hash)


async def test_refresh_token_hash_must_be_unique(model_database) -> None:
    factory = async_sessionmaker(model_database)
    async with factory() as session:
        user = await _add_user(session)
        user_session = await _add_session(session, user.id)
        token_hash = uuid4().bytes + uuid4().bytes
        await _add_token(session, user_session.id, token_hash=token_hash)

        with pytest.raises(IntegrityError):
            await _add_token(session, user_session.id, token_hash=token_hash)


async def test_refresh_token_must_reference_an_existing_session(model_database) -> None:
    factory = async_sessionmaker(model_database)
    async with factory() as session:
        with pytest.raises(IntegrityError):
            await _add_token(session, uuid4())


async def test_only_one_unconsumed_refresh_token_is_allowed_per_session(model_database) -> None:
    factory = async_sessionmaker(model_database)
    async with factory() as session:
        user = await _add_user(session)
        user_session = await _add_session(session, user.id)
        await _add_token(session, user_session.id)

        with pytest.raises(IntegrityError):
            await _add_token(session, user_session.id)


async def test_session_can_keep_consumed_tokens_and_one_active_token(model_database) -> None:
    factory = async_sessionmaker(model_database)
    async with factory() as session:
        user = await _add_user(session)
        user_session = await _add_session(session, user.id)
        await _add_token(
            session,
            user_session.id,
            consumed_at=datetime.now(timezone.utc),
        )
        active = await _add_token(session, user_session.id)

        assert active.consumed_at is None


async def test_refresh_token_expiry_must_be_after_issue_time(model_database) -> None:
    factory = async_sessionmaker(model_database)
    async with factory() as session:
        user = await _add_user(session)
        user_session = await _add_session(session, user.id)
        now = datetime.now(timezone.utc)

        with pytest.raises(IntegrityError):
            await _add_token(
                session,
                user_session.id,
                issued_at=now,
                expires_at=now,
            )


async def test_consumption_timestamp_cannot_precede_issue_time(model_database) -> None:
    factory = async_sessionmaker(model_database)
    async with factory() as session:
        user = await _add_user(session)
        user_session = await _add_session(session, user.id)
        now = datetime.now(timezone.utc)

        with pytest.raises(IntegrityError):
            await _add_token(
                session,
                user_session.id,
                issued_at=now,
                consumed_at=now - timedelta(seconds=1),
            )


async def test_refresh_token_parent_must_belong_to_the_same_session(model_database) -> None:
    factory = async_sessionmaker(model_database)
    async with factory() as session:
        user = await _add_user(session)
        first_session = await _add_session(session, user.id)
        second_session = await _add_session(session, user.id)
        parent = await _add_token(
            session,
            first_session.id,
            consumed_at=datetime.now(timezone.utc),
        )

        with pytest.raises(IntegrityError):
            await _add_token(
                session,
                second_session.id,
                parent_token_id=parent.id,
            )


async def test_refresh_token_can_have_one_successor(model_database) -> None:
    factory = async_sessionmaker(model_database)
    async with factory() as session:
        user = await _add_user(session)
        user_session = await _add_session(session, user.id)
        now = datetime.now(timezone.utc)
        parent = await _add_token(
            session,
            user_session.id,
            consumed_at=now,
        )
        await _add_token(
            session,
            user_session.id,
            parent_token_id=parent.id,
            consumed_at=now + timedelta(seconds=1),
        )

        with pytest.raises(IntegrityError):
            await _add_token(
                session,
                user_session.id,
                parent_token_id=parent.id,
            )


async def test_refresh_token_prevents_physical_session_deletion(model_database) -> None:
    factory = async_sessionmaker(model_database)
    async with factory() as session:
        user = await _add_user(session)
        user_session = await _add_session(session, user.id)
        await _add_token(session, user_session.id)
        await session.delete(user_session)

        with pytest.raises(IntegrityError):
            await session.flush()
