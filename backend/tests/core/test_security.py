"""Unit tests for Argon2id password hashing, JWT access tokens, and refresh token digests."""

from datetime import datetime, timedelta, timezone
from uuid import uuid4

import jwt
import pytest

from app.core.config import Settings
from app.core.security import (
    InvalidTokenError,
    create_access_token,
    decode_access_token,
    generate_refresh_token,
    hash_password,
    hash_refresh_token,
    verify_dummy_password,
    verify_password,
)

TEST_DATABASE_URL = "postgresql+asyncpg://user:password@localhost:5433/event_ticket_booking_dev"
TEST_JWT_SECRET = "test-jwt-secret-key-at-least-32-bytes-long"


def _make_settings(**overrides) -> Settings:
    values = {
        "database_url": TEST_DATABASE_URL,
        "jwt_secret_key": TEST_JWT_SECRET,
        "access_token_ttl_minutes": 15,
    }
    values.update(overrides)
    return Settings(_env_file=None, **values)


def test_hash_password_uses_argon2id_with_unique_salts() -> None:
    first_hash = hash_password("StrongPassword123!")
    second_hash = hash_password("StrongPassword123!")

    assert first_hash.startswith("$argon2id$")
    assert second_hash.startswith("$argon2id$")
    assert first_hash != second_hash
    assert "StrongPassword123!" not in first_hash


def test_verify_password_accepts_valid_and_rejects_invalid_or_malformed_hashes() -> None:
    password_hash = hash_password("StrongPassword123!")

    assert verify_password("StrongPassword123!", password_hash) is True
    assert verify_password("WrongPassword123!", password_hash) is False
    assert verify_password("StrongPassword123!", "not-an-argon2-hash") is False


def test_verify_dummy_password_returns_false() -> None:
    assert verify_dummy_password("AnyPassword123!") is False


def test_create_and_decode_access_token_round_trip() -> None:
    settings = _make_settings(access_token_ttl_minutes=10)
    user_id = uuid4()
    session_id = uuid4()
    now = datetime.now(timezone.utc).replace(microsecond=0)

    token, expires_in = create_access_token(
        user_id=user_id,
        session_id=session_id,
        role="user",
        settings=settings,
        now=now,
    )
    claims = decode_access_token(token, settings=settings)

    assert expires_in == 600
    assert claims["sub"] == str(user_id)
    assert claims["sid"] == str(session_id)
    assert claims["role"] == "user"
    assert claims["type"] == "access"
    assert claims["jti"]
    assert claims["exp"] - claims["iat"] == 600


def test_decode_access_token_rejects_expired_tampered_or_wrong_secret() -> None:
    settings = _make_settings()
    other_settings = _make_settings(jwt_secret_key="different-jwt-secret-key-32-bytes-min")
    user_id = uuid4()
    session_id = uuid4()

    token, _ = create_access_token(
        user_id=user_id,
        session_id=session_id,
        role="user",
        settings=settings,
    )
    expired_token, _ = create_access_token(
        user_id=user_id,
        session_id=session_id,
        role="user",
        settings=settings,
        now=datetime.now(timezone.utc) - timedelta(minutes=30),
    )

    with pytest.raises(InvalidTokenError):
        decode_access_token(expired_token, settings=settings)

    with pytest.raises(InvalidTokenError):
        decode_access_token(token, settings=other_settings)

    with pytest.raises(InvalidTokenError):
        decode_access_token(f"{token}tampered", settings=settings)

    wrong_type_token = jwt.encode(
        {
            "sub": str(user_id),
            "sid": str(session_id),
            "role": "user",
            "type": "refresh",
            "iat": int(datetime.now(timezone.utc).timestamp()),
            "exp": int((datetime.now(timezone.utc) + timedelta(minutes=10)).timestamp()),
        },
        TEST_JWT_SECRET,
        algorithm="HS256",
    )
    with pytest.raises(InvalidTokenError):
        decode_access_token(wrong_type_token, settings=settings)


@pytest.mark.parametrize("secret", [None, "", "   ", "too-short-secret"])
def test_access_token_requires_strong_configured_jwt_secret(
    monkeypatch: pytest.MonkeyPatch,
    secret: str | None,
) -> None:
    if secret is None:
        monkeypatch.delenv("JWT_SECRET_KEY", raising=False)
        settings = Settings(_env_file=None, database_url=TEST_DATABASE_URL)
        with pytest.raises(ValueError):
            create_access_token(
                user_id=uuid4(),
                session_id=uuid4(),
                role="user",
                settings=settings,
            )
    else:
        with pytest.raises(ValueError):
            _make_settings(jwt_secret_key=secret)


def test_generate_and_hash_refresh_token_produces_32_byte_sha256_digest() -> None:
    first = generate_refresh_token()
    second = generate_refresh_token()
    digest = hash_refresh_token(first)

    assert len(first) >= 40
    assert first != second
    assert isinstance(digest, bytes)
    assert len(digest) == 32
    assert digest != first.encode("utf-8")
