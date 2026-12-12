"""Password hashing, JWT access tokens, and opaque refresh token helpers."""

import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import UUID, uuid4

import jwt
from argon2 import PasswordHasher, Type
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError
from jwt import PyJWTError

from app.core.config import Settings

_password_hasher = PasswordHasher(type=Type.ID)
_DUMMY_PASSWORD_HASH = _password_hasher.hash("dummy-password-for-constant-time-verification")


class InvalidTokenError(Exception):
    """Raised when an access token cannot be decoded or validated."""


def hash_password(password: str) -> str:
    """Hash a plaintext password using Argon2id."""
    return _password_hasher.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    """Verify a plaintext password against a stored Argon2id hash."""
    try:
        return _password_hasher.verify(password_hash, password)
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False


def verify_dummy_password(password: str) -> bool:
    """Run constant-time dummy password verification for missing accounts."""
    verify_password(password, _DUMMY_PASSWORD_HASH)
    return False


def create_access_token(
    *,
    user_id: UUID,
    session_id: UUID,
    role: str,
    settings: Settings,
    now: datetime | None = None,
) -> tuple[str, int]:
    """Create a signed short-lived JWT access token and return (token, ttl_seconds)."""
    secret = settings.require_jwt_secret()
    issued_at = now or datetime.now(timezone.utc)
    ttl_seconds = settings.access_token_ttl_minutes * 60
    expires_at = issued_at + timedelta(seconds=ttl_seconds)

    payload = {
        "sub": str(user_id),
        "sid": str(session_id),
        "role": role,
        "type": "access",
        "jti": str(uuid4()),
        "iat": int(issued_at.timestamp()),
        "exp": int(expires_at.timestamp()),
    }
    token = jwt.encode(payload, secret, algorithm=settings.jwt_algorithm)
    return token, ttl_seconds


def decode_access_token(token: str, *, settings: Settings) -> dict[str, Any]:
    """Decode and validate a signed JWT access token."""
    secret = settings.require_jwt_secret()
    try:
        claims = jwt.decode(
            token,
            secret,
            algorithms=[settings.jwt_algorithm],
            options={"require": ["sub", "sid", "role", "type", "jti", "iat", "exp"]},
        )
    except PyJWTError as error:
        raise InvalidTokenError("Invalid or expired access token.") from error

    if claims.get("type") != "access":
        raise InvalidTokenError("Unexpected token type.")

    return claims


def generate_refresh_token() -> str:
    """Generate a cryptographically random opaque refresh token."""
    return secrets.token_urlsafe(48)


def hash_refresh_token(raw_token: str) -> bytes:
    """Compute the 32-byte SHA-256 digest of a raw refresh token."""
    return hashlib.sha256(raw_token.encode("utf-8")).digest()
