"""PostgreSQL integration tests for /api/auth/register and /api/auth/login."""

from collections.abc import AsyncIterator
from http.cookies import SimpleCookie

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker

from app.core.config import Settings, get_settings
from app.core.security import decode_access_token, hash_password, hash_refresh_token
from app.db.session import get_db_session
from app.main import create_app
from app.models import AuthRateLimit, RefreshToken, SecurityEvent, User, UserSession

pytestmark = pytest.mark.integration

TEST_JWT_SECRET = "integration-test-jwt-secret-key-at-least-32-bytes"


def _make_auth_settings(database_url: str, **overrides) -> Settings:
    values = {
        "database_url": database_url,
        "jwt_secret_key": TEST_JWT_SECRET,
        "access_token_ttl_minutes": 15,
        "session_idle_ttl_minutes": 60,
        "session_absolute_ttl_days": 30,
        "refresh_cookie_secure": True,
        "refresh_cookie_samesite": "lax",
        "auth_register_rate_limit_attempts": 10,
        "auth_register_rate_limit_window_seconds": 300,
        "auth_login_rate_limit_attempts": 10,
        "auth_login_rate_limit_window_seconds": 300,
    }
    values.update(overrides)
    return Settings(_env_file=None, **values)


def _build_test_app(engine: AsyncEngine, settings: Settings):
    app = create_app()
    session_factory = async_sessionmaker(
        bind=engine,
        class_=AsyncSession,
        expire_on_commit=False,
        autoflush=False,
    )

    async def override_get_db_session() -> AsyncIterator[AsyncSession]:
        async with session_factory() as session:
            yield session

    app.dependency_overrides[get_db_session] = override_get_db_session
    app.dependency_overrides[get_settings] = lambda: settings
    return app, session_factory


def _extract_refresh_cookie(response) -> tuple[str, dict[str, object]]:
    set_cookie_headers = response.headers.get_list("set-cookie")
    assert len(set_cookie_headers) == 1
    cookie = SimpleCookie()
    cookie.load(set_cookie_headers[0])
    assert "refresh_token" in cookie
    morsel = cookie["refresh_token"]
    return morsel.value, {
        "httponly": bool(morsel["httponly"]),
        "secure": bool(morsel["secure"]),
        "samesite": str(morsel["samesite"]).lower(),
        "path": morsel["path"],
        "max_age": int(morsel["max-age"]),
    }


async def test_register_creates_user_with_argon2id_hash_and_security_event(
    model_database: AsyncEngine,
    test_database_url: str,
) -> None:
    settings = _make_auth_settings(test_database_url)
    app, session_factory = _build_test_app(model_database, settings)

    async with AsyncClient(
        transport=ASGITransport(app=app, client=("198.51.100.10", 54321)),
        base_url="https://testserver",
    ) as client:
        response = await client.post(
            "/api/auth/register",
            json={
                "email": "  Alice@Example.COM  ",
                "password": "StrongPassword123!",
                "confirm_password": "StrongPassword123!",
            },
            headers={"User-Agent": "pytest-auth-client/1.0"},
        )

    assert response.status_code == 201
    payload = response.json()
    assert payload["user"]["email"] == "alice@example.com"
    assert payload["user"]["role"] == "user"
    assert payload["user"]["is_active"] is True
    assert "password_hash" not in payload["user"]
    assert "password" not in payload["user"]
    assert "access_token" not in payload
    assert response.headers.get_list("set-cookie") == []

    async with session_factory() as session:
        user = (
            await session.execute(select(User).where(User.email == "alice@example.com"))
        ).scalar_one()
        assert user.password_hash.startswith("$argon2id$")
        assert user.password_hash != "StrongPassword123!"
        assert user.role == "user"
        assert user.is_active is True

        events = (
            await session.execute(
                select(SecurityEvent).where(SecurityEvent.user_id == user.id)
            )
        ).scalars().all()
        assert len(events) == 1
        assert events[0].event_type == "user_registered"
        assert str(events[0].ip) == "198.51.100.10"
        assert events[0].user_agent == "pytest-auth-client/1.0"


async def test_register_rejects_duplicate_email_with_409_and_logs_security_event(
    model_database: AsyncEngine,
    test_database_url: str,
) -> None:
    settings = _make_auth_settings(test_database_url)
    app, session_factory = _build_test_app(model_database, settings)

    async with AsyncClient(
        transport=ASGITransport(app=app, client=("198.51.100.11", 50000)),
        base_url="https://testserver",
    ) as client:
        first = await client.post(
            "/api/auth/register",
            json={
                "email": "alice@example.com",
                "password": "StrongPassword123!",
                "confirm_password": "StrongPassword123!",
            },
        )
        second = await client.post(
            "/api/auth/register",
            json={
                "email": "  ALICE@example.com ",
                "password": "AnotherPassword123!",
                "confirm_password": "AnotherPassword123!",
            },
        )

    assert first.status_code == 201
    assert second.status_code == 409

    async with session_factory() as session:
        users = (await session.execute(select(User))).scalars().all()
        failed_events = (
            await session.execute(
                select(SecurityEvent).where(SecurityEvent.event_type == "register_failed")
            )
        ).scalars().all()
        assert len(users) == 1
        assert len(failed_events) == 1
        assert failed_events[0].details.get("reason") == "email_already_exists"


@pytest.mark.parametrize(
    "body",
    [
        {
            "email": "not-an-email",
            "password": "StrongPassword123!",
            "confirm_password": "StrongPassword123!",
        },
        {
            "email": "user@example.com",
            "password": "StrongPassword123!",
        },
        {
            "email": "user@example.com",
            "password": "StrongPassword123!",
            "confirm_password": "DifferentPassword123!",
        },
        {
            "email": "user@example.com",
            "password": "short1",
            "confirm_password": "short1",
        },
        {
            "email": "user@example.com",
            "password": "onlyletters",
            "confirm_password": "onlyletters",
        },
        {
            "email": "user@example.com",
            "password": "1234567890",
            "confirm_password": "1234567890",
        },
        {
            "email": "user@example.com",
            "password": "        1",
            "confirm_password": "        1",
        },
        {
            "email": "user@example.com",
            "password": "StrongPassword123!",
            "confirm_password": "StrongPassword123!",
            "role": "admin",
        },
        {
            "email": "user@example.com",
            "password": "StrongPassword123!",
            "confirm_password": "StrongPassword123!",
            "is_active": False,
        },
    ],
)
async def test_register_validates_payload_and_forbids_extra_fields(
    model_database: AsyncEngine,
    test_database_url: str,
    body: dict[str, object],
) -> None:
    settings = _make_auth_settings(test_database_url)
    app, session_factory = _build_test_app(model_database, settings)

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://testserver",
    ) as client:
        response = await client.post("/api/auth/register", json=body)

    assert response.status_code == 422

    async with session_factory() as session:
        users = (await session.execute(select(User))).scalars().all()
        assert users == []


async def test_register_rate_limit_persists_in_postgresql_across_app_instances(
    model_database: AsyncEngine,
    test_database_url: str,
) -> None:
    settings = _make_auth_settings(
        test_database_url,
        auth_register_rate_limit_attempts=2,
        auth_register_rate_limit_window_seconds=300,
    )
    app_one, session_factory = _build_test_app(model_database, settings)
    app_two, _ = _build_test_app(model_database, settings)

    async with AsyncClient(
        transport=ASGITransport(app=app_one, client=("203.0.113.5", 41000)),
        base_url="https://testserver",
    ) as client_one:
        r1 = await client_one.post(
            "/api/auth/register",
            json={
                "email": "u1@example.com",
                "password": "StrongPassword123!",
                "confirm_password": "StrongPassword123!",
            },
        )
        r2 = await client_one.post(
            "/api/auth/register",
            json={
                "email": "u2@example.com",
                "password": "StrongPassword123!",
                "confirm_password": "StrongPassword123!",
            },
        )

    assert r1.status_code == 201
    assert r2.status_code == 201

    async with AsyncClient(
        transport=ASGITransport(app=app_two, client=("203.0.113.5", 41001)),
        base_url="https://testserver",
    ) as client_two:
        r3 = await client_two.post(
            "/api/auth/register",
            json={
                "email": "u3@example.com",
                "password": "StrongPassword123!",
                "confirm_password": "StrongPassword123!",
            },
        )

    assert r3.status_code == 429
    assert int(r3.headers["Retry-After"]) >= 1

    async with session_factory() as session:
        buckets = (await session.execute(select(AuthRateLimit))).scalars().all()
        rate_events = (
            await session.execute(
                select(SecurityEvent).where(SecurityEvent.event_type == "register_rate_limited")
            )
        ).scalars().all()
        assert len(buckets) >= 1
        assert len(rate_events) == 1


async def test_login_issues_jwt_access_token_httponly_cookie_session_and_audit_event(
    model_database: AsyncEngine,
    test_database_url: str,
) -> None:
    settings = _make_auth_settings(test_database_url)
    app, session_factory = _build_test_app(model_database, settings)

    async with AsyncClient(
        transport=ASGITransport(app=app, client=("198.51.100.25", 51000)),
        base_url="https://testserver",
    ) as client:
        register_response = await client.post(
            "/api/auth/register",
            json={
                "email": "alice@example.com",
                "password": "StrongPassword123!",
                "confirm_password": "StrongPassword123!",
            },
        )
        assert register_response.status_code == 201

        login_response = await client.post(
            "/api/auth/login",
            json={
                "email": "  ALICE@example.com ",
                "password": "StrongPassword123!",
            },
            headers={"User-Agent": "Mozilla/5.0 TestBrowser"},
        )

    assert login_response.status_code == 200
    body = login_response.json()
    assert body["token_type"] == "bearer"
    assert body["expires_in"] == 900
    assert "refresh_token" not in body
    assert body["user"]["email"] == "alice@example.com"
    assert "password_hash" not in body["user"]

    raw_refresh_token, cookie_attrs = _extract_refresh_cookie(login_response)
    assert len(raw_refresh_token) >= 40
    assert cookie_attrs == {
        "httponly": True,
        "secure": True,
        "samesite": "lax",
        "path": "/api/auth",
        "max_age": 30 * 24 * 60 * 60,
    }

    claims = decode_access_token(body["access_token"], settings=settings)
    assert claims["sub"] == body["user"]["id"]
    assert claims["sid"] == body["session_id"]
    assert claims["role"] == "user"
    assert claims["type"] == "access"

    async with session_factory() as session:
        user = (
            await session.execute(select(User).where(User.email == "alice@example.com"))
        ).scalar_one()
        assert user.last_login_at is not None

        user_session = (
            await session.execute(select(UserSession).where(UserSession.user_id == user.id))
        ).scalar_one()
        assert str(user_session.id) == body["session_id"]
        assert user_session.device_name is None
        assert user_session.user_agent == "Mozilla/5.0 TestBrowser"
        assert str(user_session.created_ip) == "198.51.100.25"
        assert str(user_session.last_ip) == "198.51.100.25"
        assert user_session.revoked_at is None
        assert user_session.idle_expires_at <= user_session.expires_at

        stored_token = (
            await session.execute(
                select(RefreshToken).where(RefreshToken.session_id == user_session.id)
            )
        ).scalar_one()
        assert stored_token.token_hash == hash_refresh_token(raw_refresh_token)
        assert stored_token.consumed_at is None

        login_events = (
            await session.execute(
                select(SecurityEvent).where(
                    SecurityEvent.session_id == user_session.id,
                    SecurityEvent.event_type == "login_succeeded",
                )
            )
        ).scalars().all()
        assert len(login_events) == 1
        assert login_events[0].user_id == user.id


async def test_login_returns_identical_generic_error_for_unknown_wrong_password_and_inactive_user(
    model_database: AsyncEngine,
    test_database_url: str,
) -> None:
    settings = _make_auth_settings(test_database_url)
    app, session_factory = _build_test_app(model_database, settings)

    async with session_factory() as session:
        session.add(
            User(
                email="active@example.com",
                password_hash=hash_password("CorrectPassword123!"),
                role="user",
                is_active=True,
            )
        )
        session.add(
            User(
                email="inactive@example.com",
                password_hash=hash_password("CorrectPassword123!"),
                role="user",
                is_active=False,
            )
        )
        await session.commit()

    async with AsyncClient(
        transport=ASGITransport(app=app, client=("198.51.100.30", 52000)),
        base_url="https://testserver",
    ) as client:
        unknown_resp = await client.post(
            "/api/auth/login",
            json={"email": "missing@example.com", "password": "CorrectPassword123!"},
        )
        wrong_pw_resp = await client.post(
            "/api/auth/login",
            json={"email": "active@example.com", "password": "WrongPassword123!"},
        )
        inactive_resp = await client.post(
            "/api/auth/login",
            json={"email": "inactive@example.com", "password": "CorrectPassword123!"},
        )

    for resp in (unknown_resp, wrong_pw_resp, inactive_resp):
        assert resp.status_code == 401
        assert resp.json() == {"detail": "Invalid email or password."}
        assert resp.headers.get_list("set-cookie") == []

    async with session_factory() as session:
        assert (await session.execute(select(UserSession))).scalars().all() == []
        assert (await session.execute(select(RefreshToken))).scalars().all() == []
        failed_events = (
            await session.execute(
                select(SecurityEvent).where(SecurityEvent.event_type == "login_failed")
            )
        ).scalars().all()
        assert len(failed_events) == 3
        reasons = {event.details.get("reason") for event in failed_events}
        assert reasons == {"user_not_found", "invalid_password", "inactive_user"}


async def test_login_rate_limit_persists_in_postgresql_across_app_instances(
    model_database: AsyncEngine,
    test_database_url: str,
) -> None:
    settings = _make_auth_settings(
        test_database_url,
        auth_login_rate_limit_attempts=3,
        auth_login_rate_limit_window_seconds=300,
    )
    app_one, session_factory = _build_test_app(model_database, settings)
    app_two, _ = _build_test_app(model_database, settings)

    async with session_factory() as session:
        session.add(
            User(
                email="target@example.com",
                password_hash=hash_password("CorrectPassword123!"),
                role="user",
                is_active=True,
            )
        )
        await session.commit()

    async with AsyncClient(
        transport=ASGITransport(app=app_one, client=("203.0.113.9", 53000)),
        base_url="https://testserver",
    ) as client_one:
        for _ in range(3):
            failed = await client_one.post(
                "/api/auth/login",
                json={"email": "target@example.com", "password": "WrongPassword123!"},
            )
            assert failed.status_code == 401

    async with AsyncClient(
        transport=ASGITransport(app=app_two, client=("203.0.113.9", 53001)),
        base_url="https://testserver",
    ) as client_two:
        blocked = await client_two.post(
            "/api/auth/login",
            json={"email": "target@example.com", "password": "CorrectPassword123!"},
        )

    assert blocked.status_code == 429
    assert int(blocked.headers["Retry-After"]) >= 1
    assert blocked.headers.get_list("set-cookie") == []

    async with session_factory() as session:
        assert (await session.execute(select(UserSession))).scalars().all() == []
        rate_events = (
            await session.execute(
                select(SecurityEvent).where(SecurityEvent.event_type == "login_rate_limited")
            )
        ).scalars().all()
        assert len(rate_events) == 1


@pytest.mark.parametrize(
    "body",
    [
        {"email": "not-an-email", "password": "StrongPassword123!"},
        {"email": "user@example.com", "password": ""},
        {"email": "user@example.com", "password": "   "},
        {
            "email": "user@example.com",
            "password": "StrongPassword123!",
            "device_name": "Chrome on Windows",
        },
        {
            "email": "user@example.com",
            "password": "StrongPassword123!",
            "unexpected": "value",
        },
    ],
)
async def test_login_validates_payload_and_forbids_extra_fields(
    model_database: AsyncEngine,
    test_database_url: str,
    body: dict[str, object],
) -> None:
    settings = _make_auth_settings(test_database_url)
    app, _ = _build_test_app(model_database, settings)

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="https://testserver",
    ) as client:
        response = await client.post("/api/auth/login", json=body)

    assert response.status_code == 422
