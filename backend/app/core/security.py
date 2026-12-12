"""Security primitives placeholder for the RED test phase."""

from datetime import datetime
from typing import Any
from uuid import UUID

from app.core.config import Settings


class InvalidTokenError(Exception):
    """Raised when an access token cannot be decoded or validated."""


def hash_password(password: str) -> str:
    """Hash a plaintext password using Argon2id."""
    raise NotImplementedError("Password hashing has not been implemented yet.")


def verify_password(password: str, password_hash: str) -> bool:
    """Verify a plaintext password against a stored Argon2id hash."""
    raise NotImplementedError("Password verification has not been implemented yet.")


def verify_dummy_password(password: str) -> bool:
    """Run constant-time dummy password verification for missing accounts."""
    raise NotImplementedError("Dummy password verification has not been implemented yet.")


def create_access_token(
    *,
    user_id: UUID,
    session_id: UUID,
    role: str,
    settings: Settings,
    now: datetime | None = None,
) -> tuple[str, int]:
    """Create a signed short-lived JWT access token and return (token, ttl_seconds)."""
    raise NotImplementedError("Access token creation has not been implemented yet.")


def decode_access_token(token: str, *, settings: Settings) -> dict[str, Any]:
    """Decode and validate a signed JWT access token."""
    raise NotImplementedError("Access token decoding has not been implemented yet.")


def generate_refresh_token() -> str:
    """Generate a cryptographically random opaque refresh token."""
    raise NotImplementedError("Refresh token generation has not been implemented yet.")


def hash_refresh_token(raw_token: str) -> bytes:
    """Compute the 32-byte SHA-256 digest of a raw refresh token."""
    raise NotImplementedError("Refresh token hashing has not been implemented yet.")
