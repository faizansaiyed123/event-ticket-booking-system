"""Environment-based application settings."""

from functools import lru_cache
from typing import Literal

from pydantic import Field, SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import make_url
from sqlalchemy.exc import ArgumentError

DEFAULT_DB_POOL_SIZE = 5
DEFAULT_DB_MAX_OVERFLOW = 10
DEFAULT_ACCESS_TOKEN_TTL_MINUTES = 15
DEFAULT_SESSION_IDLE_TTL_MINUTES = 60
DEFAULT_SESSION_ABSOLUTE_TTL_DAYS = 30
DEFAULT_AUTH_RATE_LIMIT_ATTEMPTS = 5
DEFAULT_AUTH_RATE_LIMIT_WINDOW_SECONDS = 300
MIN_JWT_SECRET_LENGTH = 32


class Settings(BaseSettings):
    """Runtime settings loaded from environment variables or a local .env file."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    database_url: str
    db_pool_size: int = Field(default=DEFAULT_DB_POOL_SIZE, gt=0)
    db_max_overflow: int = Field(default=DEFAULT_DB_MAX_OVERFLOW, ge=0)

    jwt_secret_key: SecretStr | None = None
    jwt_algorithm: Literal["HS256"] = "HS256"
    access_token_ttl_minutes: int = Field(default=DEFAULT_ACCESS_TOKEN_TTL_MINUTES, gt=0, le=60)
    session_idle_ttl_minutes: int = Field(default=DEFAULT_SESSION_IDLE_TTL_MINUTES, gt=0)
    session_absolute_ttl_days: int = Field(default=DEFAULT_SESSION_ABSOLUTE_TTL_DAYS, gt=0)

    refresh_cookie_name: str = "refresh_token"
    refresh_cookie_secure: bool = True
    refresh_cookie_samesite: Literal["lax", "strict", "none"] = "lax"
    refresh_cookie_path: str = "/api/auth"

    auth_register_rate_limit_attempts: int = Field(
        default=DEFAULT_AUTH_RATE_LIMIT_ATTEMPTS,
        gt=0,
    )
    auth_register_rate_limit_window_seconds: int = Field(
        default=DEFAULT_AUTH_RATE_LIMIT_WINDOW_SECONDS,
        gt=0,
    )
    auth_login_rate_limit_attempts: int = Field(
        default=DEFAULT_AUTH_RATE_LIMIT_ATTEMPTS,
        gt=0,
    )
    auth_login_rate_limit_window_seconds: int = Field(
        default=DEFAULT_AUTH_RATE_LIMIT_WINDOW_SECONDS,
        gt=0,
    )
    trust_proxy_headers: bool = False

    @field_validator("database_url")
    @classmethod
    def validate_database_url(cls, value: str) -> str:
        """Accept only complete asynchronous PostgreSQL connection URLs."""
        try:
            parsed_url = make_url(value)
        except ArgumentError as error:
            raise ValueError("DATABASE_URL must be a valid PostgreSQL connection URL.") from error

        if parsed_url.drivername != "postgresql+asyncpg":
            raise ValueError("DATABASE_URL must use the postgresql+asyncpg driver.")
        if not parsed_url.host or not parsed_url.database:
            raise ValueError("DATABASE_URL must include a host and database name.")

        return value

    @field_validator("jwt_secret_key")
    @classmethod
    def validate_jwt_secret_key(cls, value: SecretStr | None) -> SecretStr | None:
        """Ensure any configured JWT secret meets minimum length requirements."""
        if value is None:
            return None

        secret = value.get_secret_value().strip()
        if len(secret) < MIN_JWT_SECRET_LENGTH:
            raise ValueError(
                f"JWT_SECRET_KEY must be at least {MIN_JWT_SECRET_LENGTH} characters long."
            )
        return SecretStr(secret)

    @model_validator(mode="after")
    def validate_session_lifetimes(self) -> "Settings":
        """Ensure idle session expiry does not exceed absolute session expiry."""
        max_idle_minutes = self.session_absolute_ttl_days * 24 * 60
        if self.session_idle_ttl_minutes > max_idle_minutes:
            raise ValueError("SESSION_IDLE_TTL_MINUTES cannot exceed SESSION_ABSOLUTE_TTL_DAYS.")
        return self

    def require_jwt_secret(self) -> str:
        """Return the configured JWT signing secret or fail loudly when missing."""
        if self.jwt_secret_key is None:
            raise ValueError("JWT_SECRET_KEY must be configured for authentication.")
        return self.jwt_secret_key.get_secret_value()


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return the cached application settings instance."""
    return Settings()
