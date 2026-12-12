"""Authentication service placeholder for the RED phase."""

from dataclasses import dataclass
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.core.exceptions import EmailAlreadyExistsError, InvalidCredentialsError
from app.models import User
from app.schemas.auth import LoginRequest, RegisterRequest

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


async def register_user(
    session: AsyncSession,
    payload: RegisterRequest,
    *,
    settings: Settings,
    client_ip: str | None,
    user_agent: str | None,
) -> User:
    """Register a new customer user account."""
    raise NotImplementedError("User registration has not been implemented yet.")


async def login_user(
    session: AsyncSession,
    payload: LoginRequest,
    *,
    settings: Settings,
    client_ip: str | None,
    user_agent: str | None,
) -> LoginResult:
    """Authenticate a user and start a session with rotated refresh token."""
    raise NotImplementedError("User login has not been implemented yet.")
