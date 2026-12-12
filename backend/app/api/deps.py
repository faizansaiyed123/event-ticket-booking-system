"""Authentication and authorization FastAPI dependencies (RED placeholder)."""

from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings, get_settings
from app.db.session import get_db_session
from app.models import User


async def get_current_user(
    session: AsyncSession = Depends(get_db_session),
    settings: Settings = Depends(get_settings),
) -> User:
    """Resolve and validate the authenticated user from the Bearer access token."""
    raise NotImplementedError("Current-user dependency has not been implemented yet.")


async def require_admin(current_user: User = Depends(get_current_user)) -> User:
    """Ensure the authenticated user has admin privileges."""
    raise NotImplementedError("Admin authorization dependency has not been implemented yet.")
