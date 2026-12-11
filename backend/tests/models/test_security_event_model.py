"""PostgreSQL integration tests for security audit events."""

from datetime import datetime, timedelta, timezone
from ipaddress import ip_address
from uuid import uuid4

import pytest
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import async_sessionmaker

from app.models import SecurityEvent, User, UserSession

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


async def _add_security_event(session, **overrides) -> SecurityEvent:
    values = {"event_type": "login_succeeded"}
    values.update(overrides)
    security_event = SecurityEvent(**values)
    session.add(security_event)
    await session.flush()
    return security_event


async def test_security_event_generates_uuid_timestamp_and_empty_details(model_database) -> None:
    factory = async_sessionmaker(model_database)
    async with factory() as session:
        event = await _add_security_event(session)

        assert event.id is not None
        assert event.created_at is not None
        assert event.details == {}


async def test_security_event_can_be_recorded_without_a_user_or_session(model_database) -> None:
    factory = async_sessionmaker(model_database)
    async with factory() as session:
        event = await _add_security_event(session, event_type="login_rate_limited")

        assert event.user_id is None
        assert event.session_id is None


async def test_security_event_type_cannot_be_blank(model_database) -> None:
    factory = async_sessionmaker(model_database)
    async with factory() as session:
        with pytest.raises(IntegrityError):
            await _add_security_event(session, event_type="   ")


@pytest.mark.parametrize("details", [["array"], "text", 42, None])
async def test_security_event_details_must_be_a_json_object(model_database, details) -> None:
    factory = async_sessionmaker(model_database)
    async with factory() as session:
        with pytest.raises(IntegrityError):
            await _add_security_event(session, details=details)


async def test_security_event_stores_ip_user_agent_and_structured_details(model_database) -> None:
    factory = async_sessionmaker(model_database)
    async with factory() as session:
        expected_ip = ip_address("192.0.2.10")
        details = {"reason": "invalid_credentials", "attempt": 3}
        event = await _add_security_event(
            session,
            ip=expected_ip,
            user_agent="Test browser",
            details=details,
        )

        assert event.ip == expected_ip
        assert event.user_agent == "Test browser"
        assert event.details == details


async def test_security_event_user_and_session_references_must_exist(model_database) -> None:
    factory = async_sessionmaker(model_database)
    async with factory() as session:
        with pytest.raises(IntegrityError):
            await _add_security_event(session, user_id=uuid4())

    async with factory() as session:
        user = await _add_user(session)
        with pytest.raises(IntegrityError):
            await _add_security_event(session, user_id=user.id, session_id=uuid4())


async def test_security_event_references_are_set_null_when_user_and_session_are_deleted(
    model_database,
) -> None:
    factory = async_sessionmaker(model_database)
    async with factory() as session:
        user = await _add_user(session)
        user_session = await _add_session(session, user.id)
        event = await _add_security_event(
            session,
            user_id=user.id,
            session_id=user_session.id,
        )

        await session.delete(user_session)
        await session.flush()
        await session.refresh(event)
        assert event.session_id is None
        assert event.user_id == user.id

        await session.delete(user)
        await session.flush()
        await session.refresh(event)
        assert event.user_id is None

        stored_event = (
            await session.execute(
                select(SecurityEvent).where(SecurityEvent.id == event.id)
            )
        ).scalar_one()
        assert stored_event.event_type == "login_succeeded"
        assert stored_event.details == {"}


