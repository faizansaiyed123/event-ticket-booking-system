"""Authentication service for user registration and session login."""

from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from ipaddress import IPv4Address, IPv6Address, ip_address
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.core.exceptions import EmailAlreadyExistsError, InvalidCredentialsError
from app.core.security import (
    create_access_token,
    generate_refresh_token,
    hash_password,
    hash_refresh_token,
    verify_dummy_password,
    verify_password,
)
from app.models import RefreshToken, SecurityEvent, User, UserSession
from app.schemas.auth import LoginRequest, RegisterRequest
from app.services.rate_limit_service import RateLimitExceededError, consume_rate_limit

__all__ = [
    "EmailAlreadyExistsError",
    "InvalidCredentialsError",
    "LoginResult",
    "login_user",
    "register_user",
]


@dataclass(slots=True)
class LoginResult:
    """Authenticated user, session, and issued tokens."""

    user: User
    session_id: UUID
    access_token: str
    expires_in: int
    refresh_token: str


def _parse_ip_address(client_ip: str | None) -> IPv4Address | IPv6Address | None:
    if not client_ip:
        return None
    try:
        return ip_address(client_ip.strip())
    except ValueError:
        return None


async def _record_rate_limited_event(
    session: AsyncSession,
    *,
    event_type: str,
    scope: str,
    parsed_ip: IPv4Address | IPv6Address | None,
    user_agent: str | None,
) -> None:
    session.add(
        SecurityEvent(
            event_type=event_type,
            ip=parsed_ip,
            user_agent=user_agent,
            details={"scope": scope},
        )
    )
    await session.commit()


async def register_user(
    session: AsyncSession,
    payload: RegisterRequest,
    *,
    settings: Settings,
    client_ip: str | None,
    user_agent: str | None,
) -> User:
    """Register a new customer user account."""
    now = datetime.now(timezone.utc)
    parsed_ip = _parse_ip_address(client_ip)
    ip_bucket = str(parsed_ip) if parsed_ip is not None else "unknown"

    try:
        await consume_rate_limit(
            session,
            key=f"register:ip:{ip_bucket}",
            limit=settings.auth_register_rate_limit_attempts,
            window_seconds=settings.auth_register_rate_limit_window_seconds,
            now=now,
        )
    except RateLimitExceededError:
        await _record_rate_limited_event(
            session,
            event_type="register_rate_limited",
            scope="ip",
            parsed_ip=parsed_ip,
            user_agent=user_agent,
        )
        raise

    try:
        async with session.begin_nested():
            user = User(
                email=payload.email,
                password_hash=hash_password(payload.password),
                role="user",
                is_active=True,
            )
            session.add(user)
            await session.flush()
    except IntegrityError as error:
        session.add(
            SecurityEvent(
                event_type="register_failed",
                ip=parsed_ip,
                user_agent=user_agent,
                details={"reason": "email_already_exists"},
            )
        )
        await session.commit()
        raise EmailAlreadyExistsError("An account with this email already exists.") from error

    session.add(
        SecurityEvent(
            event_type="user_registered",
            user_id=user.id,
            ip=parsed_ip,
            user_agent=user_agent,
        )
    )
    await session.commit()
    await session.refresh(user)
    return user


async def login_user(
    session: AsyncSession,
    payload: LoginRequest,
    *,
    settings: Settings,
    client_ip: str | None,
    user_agent: str | None,
) -> LoginResult:
    """Authenticate a user and start a session with a hashed refresh token."""
    now = datetime.now(timezone.utc)
    parsed_ip = _parse_ip_address(client_ip)
    ip_bucket = str(parsed_ip) if parsed_ip is not None else "unknown"

    rate_limit_checks = (
        ("ip", f"login:ip:{ip_bucket}"),
        ("ip_email", f"login:ip_email:{ip_bucket}:{payload.email}"),
    )
    for scope, key in rate_limit_checks:
        try:
            await consume_rate_limit(
                session,
                key=key,
                limit=settings.auth_login_rate_limit_attempts,
                window_seconds=settings.auth_login_rate_limit_window_seconds,
                now=now,
            )
        except RateLimitExceededError:
            await _record_rate_limited_event(
                session,
                event_type="login_rate_limited",
                scope=scope,
                parsed_ip=parsed_ip,
                user_agent=user_agent,
            )
            raise

    user = (
        await session.execute(select(User).where(User.email == payload.email))
    ).scalar_one_or_none()

    if user is None:
        verify_dummy_password(payload.password)
        session.add(
            SecurityEvent(
                event_type="login_failed",
                ip=parsed_ip,
                user_agent=user_agent,
                details={"reason": "user_not_found"},
            )
        )
        await session.commit()
        raise InvalidCredentialsError("Invalid email or password.")

    if not verify_password(payload.password, user.password_hash):
        session.add(
            SecurityEvent(
                event_type="login_failed",
                user_id=user.id,
                ip=parsed_ip,
                user_agent=user_agent,
                details={"reason": "invalid_password"},
            )
        )
        await session.commit()
        raise InvalidCredentialsError("Invalid email or password.")

    if not user.is_active:
        session.add(
            SecurityEvent(
                event_type="login_failed",
                user_id=user.id,
                ip=parsed_ip,
                user_agent=user_agent,
                details={"reason": "inactive_user"},
            )
        )
        await session.commit()
        raise InvalidCredentialsError("Invalid email or password.")

    idle_expires_at = now + timedelta(minutes=settings.session_idle_ttl_minutes)
    expires_at = now + timedelta(days=settings.session_absolute_ttl_days)

    user.last_login_at = now
    user_session = UserSession(
        user_id=user.id,
        user_agent=user_agent,
        created_ip=parsed_ip,
        last_ip=parsed_ip,
        created_at=now,
        last_seen_at=now,
        idle_expires_at=idle_expires_at,
        expires_at=expires_at,
    )
    session.add(user_session)
    await session.flush()

    raw_refresh_token = generate_refresh_token()
    session.add(
        RefreshToken(
            session_id=user_session.id,
            token_hash=hash_refresh_token(raw_refresh_token),
            issued_at=now,
            expires_at=expires_at,
        )
    )
    session.add(
        SecurityEvent(
            event_type="login_succeeded",
            user_id=user.id,
            session_id=user_session.id,
            ip=parsed_ip,
            user_agent=user_agent,
        )
    )

    access_token, expires_in = create_access_token(
        user_id=user.id,
        session_id=user_session.id,
        role=user.role,
        settings=settings,
        now=now,
    )
    await session.commit()

    return LoginResult(
        user=user,
        session_id=user_session.id,
        access_token=access_token,
        expires_in=expires_in,
        refresh_token=raw_refresh_token,
    )
