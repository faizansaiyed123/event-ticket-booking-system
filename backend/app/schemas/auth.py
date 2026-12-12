"""Authentication request and response schema placeholders for the RED phase."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel


class RegisterRequest(BaseModel):
    """Registration payload."""

    email: str
    password: str


class LoginRequest(BaseModel):
    """Login payload."""

    email: str
    password: str
    device_name: str | None = None


class UserResponse(BaseModel):
    """Public user summary returned in auth responses."""

    id: UUID
    email: str
    role: str
    is_active: bool
    created_at: datetime


class RegisterResponse(BaseModel):
    """Response payload for user registration."""

    user: UserResponse


class LoginResponse(BaseModel):
    """Response payload for user login."""

    access_token: str
    token_type: str = "bearer"
    expires_in: int
    session_id: UUID
    user: UserResponse
