"""Authentication and authorization FastAPI dependencies."""

from datetime import datetime, timezone
from uuid import UUID

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings, get_settings
from app.core.security import InvalidTokenError, decode_access_token
from app.db.session import get_db_session
from app.models import User, UserSession

_bearer_scheme = HTTPBearer(auto_error=False)


def _unauthorized(detail: str = "Could not validate credentials.") -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=detail,
        headers={"WWW-Authenticate": "Bearer"},
    )


async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
    session: AsyncSession = Depends(get_db_session),
    settings: Settings = Depends(get_settings),
) -> User:
    """Resolve and validate the authenticated user from the Bearer access token."""
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise _unauthorized("Authentication credentials were not provided.")

    try:
        claims = decode_access_token(credentials.credentials, settings=settings)
        user_id = UUID(str(claims["sub"]))
        session_id = UUID(str(claims["sid"]))
        issued_at = datetime.fromtimestamp(int(claims["iat"]), tz=timezone.utc)
    except (InvalidTokenError, KeyError, TypeError, ValueError) as error:
        raise _unauthorized() from error

    row = (
        await session.execute(
            select(User, UserSession)
            .join(UserSession, UserSession.user_id == User.id)
            .where(User.id == user_id, UserSession.id == session_id)
        )
    ).one_or_none()

    if row is None:
        raise _unauthorized()

    user, user_session = row
    now = datetime.now(timezone.utc)

    if not user.is_active:
        raise _unauthorized()
    if user_session.revoked_at is not None:
        raise _unauthorized()
    if user_session.expires_at <= now or user_session.idle_expires_at <= now:
        raise _unauthorized()
    if user.password_changed_at is not None and issued_at < user.password_changed_at:
        raise _unauthorized()

    return user


async def require_admin(current_user: User = Depends(get_current_user)) -> User:
    """Ensure the authenticated user has admin privileges."""
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin privileges are required.",
        )
    return current_user
