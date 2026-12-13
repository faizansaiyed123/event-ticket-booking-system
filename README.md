# Event Ticket Booking System

A full-stack Event Ticket Booking System built for the **Incubyte TDD Kata** assessment. The application pairs an asynchronous **FastAPI + PostgreSQL** REST API with a responsive **React + TypeScript + Tailwind CSS** single-page application (SPA), developed with a Test-Driven Development (Red-Green-Refactor) workflow.

Normal users can register, sign in, browse and filter upcoming events, book tickets with real-time seat availability, review their booking history, and cancel eligible bookings. Admin users have dedicated controls to create, update, soft-delete, and add seat capacity to events.

---

## Project Overview

### Normal Users
- **Registration & Login:** Create a customer account (`user` role) with email normalization and password strength validation, then sign in to receive a JWT access token.
- **Upcoming Event Browsing:** View all non-deleted upcoming events ordered chronologically by start time, with live availability indicators (`Available`, `Low Stock`, `Sold Out`, `Started`).
- **Search & Filtering:** Filter upcoming events by event name, venue, category, start date/time range, and ticket price range, and reset filters back to the full upcoming list.
- **Ticket Booking:** Select ticket quantities on upcoming events with seats available, preview the calculated total price, and submit bookings. The booking control is disabled when an event is sold out or has already started.
- **My Bookings:** View personal bookings with booking status (`confirmed` or `cancelled`), ticket count, locked ticket price at booking time, total price, and timestamps.
- **Booking Cancellation:** Cancel eligible confirmed bookings before the event starts, automatically restoring the booked tickets to the event's available seats.

### Admin Users
- **Admin Dashboard (`/admin`):** Role-protected management interface accessible only to accounts with the `admin` role.
- **Create Events:** Add new events with unique event codes, names, venues, categories, future start date/times, ticket prices, and total seat capacity.
- **Update Events:** Edit event details while enforcing unique event codes and preventing total seat reductions below the number of already booked seats.
- **Add Seats:** Atomically add extra seat capacity to an active event, increasing both `total_seats` and `seats_available`.
- **Delete Events:** Soft-delete active events so they are removed from upcoming listings and search results while preserving historical booking integrity.

---

## Key Features

- **JWT & Session-Backed Authentication:** Short-lived HS256 JWT access tokens bound to database-backed `user_sessions` records, plus hashed HttpOnly `refresh_token` cookies issued on login.
- **Role-Based Authorization:** Server-side `user` and `admin` role enforcement via FastAPI dependencies (`get_current_user` and `require_admin`), matched by protected frontend routes (`ProtectedRoute` and `AdminRoute`).
- **PostgreSQL Persistence & Constraints:** Relational schema using SQLAlchemy 2.0 async models with database-level `CHECK`, `UNIQUE`, partial index, and `RESTRICT` foreign-key constraints.
- **Event Management & Search:** Full admin event lifecycle (create, update, soft-delete, add seats) and multi-criteria upcoming-event search (`name`, `venue`, `category`, `start_from`, `start_to`, `min_price`, `max_price`).
- **Unique Event Code Enforcement:** Case-normalized uppercase `event_code` uniqueness enforced at both service and PostgreSQL constraint levels (`409 Conflict` on duplicate).
- **Booking-Time Price Snapshot:** Bookings store `ticket_price_at_booking` and `total_price` (`ticket_price_at_booking * tickets`) so later event price updates do not alter past bookings.
- **Concurrency-Safe Booking & Cancellation:** PostgreSQL row-level locking (`SELECT ... FOR UPDATE`) on event and booking rows prevents overselling, lost updates during concurrent admin edits, and double-restoration on concurrent cancellations.
- **Idempotent Booking Retries:** Optional `Idempotency-Key` header persisted in `idempotency_records` safely replays completed booking responses on network retries and rejects payload mismatches with `409 Conflict`.
- **PostgreSQL-Backed Auth Rate Limiting:** Fixed-window attempt tracking in `auth_rate_limits` across application restarts for registration and login endpoints (`429 Too Many Requests` with `Retry-After`).
- **Alembic Migrations:** Versioned async PostgreSQL schema migrations (`0001_initial_schema` and `0002_add_auth_rate_limits`).
- **Responsive React SPA:** Editorial light-theme UI with public landing page, split-screen auth pages, mobile navigation drawer, client-side validation, loading/empty/error states, and inline confirmations.
- **Automated Testing & CI:** Comprehensive backend `pytest` suite against PostgreSQL, `ruff` linting, frontend `vitest` + React Testing Library tests, TypeScript + Vite production build checks, and GitHub Actions CI for the backend.
- **Docker & Nginx Support:** Local PostgreSQL Compose setup (`backend/compose.yaml`) and multi-stage Nginx container build (`frontend/Dockerfile`) for the SPA.

---

## Technology Stack

### Backend
- **Language & Runtime:** Python 3.12+ (verified on Python 3.14.7 locally; CI runs Python 3.12)
- **Web Framework:** FastAPI (`fastapi`) & Uvicorn (`uvicorn[standard]`)
- **Database & ORM:** PostgreSQL 17, SQLAlchemy 2.0 (`sqlalchemy[asyncio]`), `asyncpg`
- **Migrations:** Alembic (`alembic`)
- **Validation & Settings:** Pydantic v2, `pydantic-settings`, `email-validator`
- **Security & Auth:** `argon2-cffi` (Argon2id password hashing), `pyjwt` (HS256 JWTs), Python `hashlib` / `secrets`
- **Testing & Linting:** `pytest`, `pytest-asyncio`, `httpx`, `ruff`

### Frontend
- **UI Framework:** React 19, TypeScript, React Router (`react-router-dom`)
- **Styling:** Tailwind CSS v4 (`@tailwindcss/vite`)
- **Build Tool:** Vite 8 (`vite`, `@vitejs/plugin-react`)
- **Testing:** Vitest (`vitest`), React Testing Library (`@testing-library/react`), `@testing-library/user-event`, `@testing-library/jest-dom`, `jsdom`

### Infrastructure & Tooling
- **Containerization & Reverse Proxy:** Docker, Docker Compose (`backend/compose.yaml`), Nginx 1.27 (`frontend/Dockerfile`, `frontend/nginx.conf.template`)
- **CI/CD:** GitHub Actions (`.github/workflows/backend-tests.yml`)
- **Version Control:** Git

---

## Architecture

### Backend Separation (`backend/app/`)
- **`api/routes/` & `api/deps.py`:** HTTP layer defining FastAPI routers (`/api/auth`, `/api/events`, `/api/bookings`) and authentication/admin dependencies. Translates domain exceptions into HTTP status codes (`401`, `403`, `404`, `409`, `422`, `429`).
- **`schemas/`:** Strict Pydantic v2 request/response models (`extra="forbid"`), email and event-code normalization, timezone-aware datetime enforcement, and range validation.
- **`services/`:** Business logic and transactional boundaries (`auth_service.py`, `event_service.py`, `booking_service.py`, `rate_limit_service.py`), including row locking, idempotency replay, and security event logging.
- **`models/` & `db/`:** SQLAlchemy declarative models (`User`, `Event`, `Booking`, `UserSession`, `RefreshToken`, `IdempotencyRecord`, `SecurityEvent`, `AuthRateLimit`) and async PostgreSQL engine/session lifecycle management.
- **`core/`:** Environment settings (`config.py`), Argon2id/JWT/token utilities (`security.py`), and domain exceptions (`exceptions.py`).
- **`alembic/`:** Asynchronous Alembic migration environment and versioned schema revisions.

### Frontend Separation (`frontend/src/`)
- **`pages/`:** Route-level views (`PublicLandingPage`, `LoginPage`, `RegisterPage`, `HomePage`, `MyBookingsPage`, `AdminDashboardPage`).
- **`components/`:** Reusable user, booking, auth, navigation, and `admin/` modals/dialogs (`EventCard`, `EventFilters`, `BookingModal`, `BookingCard`, `CancelBookingDialog`, `EventFormModal`, `AddSeatsModal`, `DeleteEventDialog`, `Navbar`, route guards, and `ui/` primitives).
- **`api/`:** Typed `fetch` client (`client.ts`) with timeout/abort handling and FastAPI validation error formatting, paired with domain modules (`auth.ts`, `events.ts`, `bookings.ts`).
- **`context/AuthContext.tsx`:** React context managing authenticated user state and JWT access token in `sessionStorage`, plus unauthorized-session notice handling.
- **`types/` & `utils/`:** Shared TypeScript contracts and client-side formatting/validation helpers (`format.ts`).
- **`__tests__/`:** Component and integration test suites covering auth, upcoming events, search, booking, cancellation, and admin flows.

This layered separation keeps HTTP transport, validation, business invariants, and persistence decoupled on the backend—and API transport, auth state, and UI components decoupled on the frontend—making tests faster to isolate and changes safer to refactor under TDD.

---

## Project Structure

```text
.
├── .github/
│   └── workflows/
│       └── backend-tests.yml         # CI workflow for PostgreSQL pytest & ruff checks
├── backend/
│   ├── alembic/
│   │   ├── versions/                 # 0001_initial_schema, 0002_add_auth_rate_limits
│   │   └── env.py                    # Async Alembic migration runner
│   ├── app/
│   │   ├── api/                      # FastAPI router, dependencies, and route handlers
│   │   ├── core/                     # Config, Argon2id/JWT security, domain exceptions
│   │   ├── db/                       # Declarative base and async PostgreSQL session
│   │   ├── models/                   # 8 SQLAlchemy models with DB constraints
│   │   ├── schemas/                  # Pydantic v2 request/response schemas
│   │   ├── services/                 # Auth, event, booking, and rate-limit services
│   │   └── main.py                   # FastAPI app factory & lifespan
│   ├── scripts/
│   │   └── create-databases.sh       # Postgres dev & test role/database bootstrap
│   ├── tests/
│   │   ├── api/                      # Auth, Events, and Bookings endpoint tests
│   │   ├── core/                     # Security helper unit tests
│   │   ├── db/                       # Config, session, base, and migration tests
│   │   └── models/                   # PostgreSQL constraint & invariant tests
│   ├── .env.example
│   ├── alembic.ini
│   ├── compose.yaml                  # PostgreSQL 17 Docker Compose service (port 5433)
│   └── pyproject.toml
├── frontend/
│   ├── public/
│   │   └── favicon.svg
│   ├── src/
│   │   ├── __tests__/                # Vitest + React Testing Library suites
│   │   ├── api/                      # Fetch wrapper and auth/events/bookings clients
│   │   ├── assets/                   # Event & venue photography
│   │   ├── components/               # Shared UI, auth, booking, and admin components
│   │   ├── context/                  # AuthContext state provider
│   │   ├── pages/                    # Public, auth, user, and admin SPA pages
│   │   ├── test/                     # Vitest setup
│   │   ├── types/                    # TypeScript interfaces
│   │   ├── utils/                    # Formatting and client-side validators
│   │   └── App.tsx                   # Router & route guard configuration
│   ├── .env.example
│   ├── Dockerfile                    # Multi-stage Node build + Nginx runtime
│   ├── nginx.conf.template           # SPA fallback & /api/ reverse proxy config
│   ├── package.json
│   ├── vite.config.ts
│   └── vitest.config.ts
├── prompts/                          # Complete unedited AI chat histories for the assessment
├── screenshots/                      # Final user and admin workflow screenshots
└── README.md
```

---

## Backend API

All routes are mounted under `/api` (via `api_router`).

### Authentication
- **`POST /api/auth/register`** *(Public, rate-limited)*
  - **Purpose:** Register a new customer account (`role: "user"`).
  - **Behavior:** Requires `email`, `password` (min 8 chars, at least one letter and one digit), and matching `confirm_password`. Normalizes email to lowercase/trimmed. Returns `201 Created` with the created user summary, `409 Conflict` if the email already exists, `422` on validation error, and `429` if the rate limit is exceeded.
- **`POST /api/auth/login`** *(Public, rate-limited)*
  - **Purpose:** Authenticate an existing account and start a tracked session.
  - **Behavior:** Accepts `email` and `password`. Returns `200 OK` with `access_token`, `token_type: "bearer"`, `expires_in`, `session_id`, and `user`, while setting an `HttpOnly` `refresh_token` cookie scoped to `/api/auth`. Returns a generic `401 Unauthorized` (`"Invalid email or password."`) for unknown emails, wrong passwords, or inactive users, and `429` when rate-limited.

### Events *(Protected)*
- **`POST /api/events`** *(Admin only)*
  - **Purpose:** Create a new event.
  - **Behavior:** Requires `event_code`, `name`, `venue`, `category`, future timezone-aware `start_time`, non-negative `ticket_price`, and positive integer `total_seats`. Normalizes `event_code` to uppercase and `category` to lowercase, and initializes `seats_available = total_seats`. Returns `201 Created`, `403 Forbidden` for non-admins, and `409 Conflict` on duplicate `event_code`.
- **`GET /api/events`** *(Authenticated)*
  - **Purpose:** List all active upcoming events (`deleted_at IS NULL` and `start_time > now()`).
  - **Behavior:** Returns `200 OK` with `{"events": [...]}` ordered by `start_time ASC, id ASC`.
- **`GET /api/events/search`** *(Authenticated)*
  - **Purpose:** Search active upcoming events using optional query parameters: `name`, `venue`, `category`, `start_from`, `start_to`, `min_price`, and `max_price`.
  - **Behavior:** Rejects unknown query parameters and invalid ranges (`start_from > start_to`, `min_price > max_price`, naive datetimes) with `422`. Case-insensitive substring matching (`ILIKE` with escaped wildcards) is applied to `name` and `venue`.
- **`PUT /api/events/:id`** *(Admin only)*
  - **Purpose:** Update an active event's details.
  - **Behavior:** Locks the event row (`FOR UPDATE`), computes `booked_seats = total_seats - seats_available`, rejects `total_seats < booked_seats` with `409 Conflict`, recalculates `seats_available`, and enforces `event_code` uniqueness (`409` on conflict, `404` if missing/soft-deleted).
- **`DELETE /api/events/:id`** *(Admin only)*
  - **Purpose:** Soft-delete an active event (`deleted_at` and `deleted_by` recorded).
  - **Behavior:** Returns `204 No Content` on success or `404 Not Found` if already deleted or missing.

### Bookings *(Protected)*
- **`POST /api/events/:id/book`** *(Authenticated)*
  - **Purpose:** Book tickets for an upcoming event.
  - **Behavior:** Accepts `{ "tickets": <int >= 1> }` and an optional `Idempotency-Key` header (1–255 chars). Locks the event row, verifies the event exists, is not deleted, has not started, and has sufficient `seats_available`, then decrements `seats_available` and creates a `confirmed` booking with `ticket_price_at_booking` and `total_price`. Returns `201 Created` (or replays the stored response on idempotent retry), `404` if missing/deleted, `409` if started, insufficient seats, or idempotency payload conflict.
- **`POST /api/events/:id/add-seats`** *(Admin only)*
  - **Purpose:** Atomically increase seat capacity for an active event.
  - **Behavior:** Accepts `{ "seats": <int >= 1> }`, increments both `total_seats` and `seats_available` in a single atomic `UPDATE ... RETURNING`, and returns `200 OK` with the updated event (`404` if missing/deleted, `409` on integer capacity overflow).
- **`GET /api/bookings/me`** *(Authenticated)*
  - **Purpose:** Retrieve the authenticated user's bookings.
  - **Behavior:** Returns `200 OK` with `{"bookings": [...]}` ordered by `booked_at DESC, id DESC`, each embedding summary details of the booked event.
- **`POST /api/bookings/:id/cancel`** *(Authenticated, Booking Owner only)*
  - **Purpose:** Cancel an owned booking before the event starts.
  - **Behavior:** Locks the booking row and corresponding event row (`FOR UPDATE`), verifies ownership (`403` if another user), verifies the booking is not already cancelled (`409`), verifies the event has not started (`409`), sets `status = "cancelled"` with `cancelled_at`, and restores `booking.tickets` back to `event.seats_available`.

---

## Business Rules

- **Unique Event Code:** `event_code` is trimmed and normalized to uppercase. Duplicate codes on event creation or update are rejected (`409 Conflict`) via `uq_events_event_code`.
- **Ticket Quantity:** Booking requests enforce `StrictInt` whole numbers `>= 1` (`tickets: 1.5`, `0`, `-1`, booleans, and strings are rejected with `422`). Requests exceeding `seats_available` are rejected with `409 Conflict` without modifying seat counts.
- **No Past or Started Events:** Events with `start_time <= now()` cannot be created (`422`), are excluded from `/api/events` and `/api/events/search`, and cannot be booked (`409 Conflict`).
- **Booking Record & Price Snapshot:** Every successful booking persists `user_id`, `event_id`, `tickets`, `ticket_price_at_booking`, `total_price` (`ticket_price_at_booking * tickets`), `booked_at`, and `status` (`confirmed` or `cancelled`). Database check constraints enforce `total_price = ticket_price_at_booking * tickets` and pairing between `status = 'cancelled'` and `cancelled_at`.
- **Cancellation Rules:** Only the user who created a booking can cancel it (`403 Forbidden` otherwise), and only before `event.start_time`. Cancelling marks the booking `cancelled`, sets `cancelled_at`, restores `tickets` to `event.seats_available`, and rejects repeat cancellation attempts with `409 Conflict`.
- **Concurrency & Idempotent Retries:**
  - Concurrent bookings and concurrent admin updates (`PUT /api/events/:id`) use `SELECT ... FOR UPDATE` row-level locks inside PostgreSQL transactions so seats are never oversold and booked seats are never overwritten.
  - Concurrent cancellations lock both the booking and event rows so tickets can only be restored once.
  - Retrying `POST /api/events/:id/book` with the same `Idempotency-Key` and identical payload returns the original response without double-charging seats; reusing the same key with a different `event_id` or `tickets` payload returns `409 Conflict`.

---

## Security

- **Password Hashing:** Passwords are hashed using **Argon2id** (`argon2-cffi`, `Type.ID`).
- **JWT & Session Validation:** Access tokens are signed with **HS256** (`JWT_SECRET_KEY`, minimum 32 characters enforced by `Settings`). Every protected endpoint (`get_current_user`) verifies the JWT signature and claims (`sub`, `sid`, `role`, `type`, `jti`, `iat`, `exp`) and checks the database `users` + `user_sessions` tables for active user status, non-revoked session, idle/absolute session expiry, and `password_changed_at`.
- **Role-Based Access Control:** Admin endpoints depend on `require_admin`, which validates `current_user.role == "admin"` from the database user record (forged JWT role claims without a matching DB admin account fail).
- **Generic Auth Errors & Constant-Time Dummy Verification:** Failed logins return `"Invalid email or password."` regardless of whether the email exists, the password is wrong, or the account is inactive, and missing-account lookups execute `verify_dummy_password` to mitigate timing differences.
- **PostgreSQL Rate Limiting & Audit Logging:** `auth_rate_limits` tracks fixed-window attempts by client IP (for registration) and by both IP and IP+email (for login). `security_events` records registration, login successes/failures, and rate-limit events.
- **Strict Input Validation & DB Constraints:** Pydantic schemas set `extra="forbid"` to reject unexpected fields/query parameters. Database `CHECK`, `UNIQUE`, and `RESTRICT` foreign-key constraints enforce invariants independently of application code.

---

## Local Setup

### Prerequisites
- **Python 3.12+**
- **Node.js 20+ / 22+** and **npm**
- **Docker & Docker Compose** (for running PostgreSQL via `backend/compose.yaml`, or a local PostgreSQL 17 instance)

### Backend Setup

1. Start PostgreSQL from `backend/` using Docker Compose:
   ```bash
   cd backend
   cp .env.example .env
   ```
   Update `backend/.env` to add a strong `JWT_SECRET_KEY` (at least 32 characters) and review the local database passwords, then start Postgres:
   ```bash
   docker compose up -d postgres
   ```
   *(The Postgres container binds `127.0.0.1:5433` and automatically runs `backend/scripts/create-databases.sh` on first initialization to create the separate `event_ticket_booking_dev` and `event_ticket_booking_test` databases and roles.)*

2. Create and activate a Python virtual environment, then install the backend with dev dependencies:
   ```bash
   python -m venv .venv
   # Windows (PowerShell):
   .venv\Scripts\Activate.ps1
   # macOS / Linux:
   # source .venv/bin/activate

   pip install -e ".[dev]"
   ```

3. Load environment variables from `backend/.env` into your shell (since `uvicorn` and `pytest` read `DATABASE_URL`, `TEST_DATABASE_URL`, and `JWT_SECRET_KEY`; `Settings` also reads `backend/.env` when run from `backend/`), run Alembic migrations, and start the FastAPI server:
   ```bash
   alembic upgrade head
   uvicorn app.main:app --reload --port 8000
   ```
   The API will be available at `http://localhost:8000` (interactive OpenAPI docs at `http://localhost:8000/docs`).

> **Note on Admin Accounts:** Public registration (`POST /api/auth/register`) always creates accounts with `role="user"`. To test admin flows locally, promote a registered user in the development database (for example via SQL `UPDATE users SET role = 'admin' WHERE email = '<email>';`).

### Frontend Setup

1. Install dependencies and configure the optional `.env`:
   ```bash
   cd frontend
   cp .env.example .env
   npm install
   ```

2. Start the Vite development server:
   ```bash
   npm run dev
   ```
   The SPA runs on `http://localhost:5173` and proxies `/api` requests to `http://localhost:8000` (configurable via `VITE_API_PROXY_TARGET`).

3. Build for production:
   ```bash
   npm run build
   ```

### Docker Setup

- **PostgreSQL (via Compose):** Defined in `backend/compose.yaml` (`postgres:17-alpine` on `127.0.0.1:5433`).
- **Frontend SPA Container (Nginx):** Build and run from the repository root using `frontend/Dockerfile`:
  ```bash
  docker build -t event-ticket-frontend ./frontend
  docker run --rm -p 5173:80 --name event-ticket-frontend event-ticket-frontend
  ```
  The Nginx container serves the built Vite assets on port `80`, exposes `/healthz`, and proxies `/api/` to `API_PROXY_TARGET` (default `http://host.docker.internal:8000`). On Linux hosts, pass `--add-host=host.docker.internal:host-gateway` or override `-e API_PROXY_TARGET=...`.

---

## Environment Variables

### Backend (`backend/.env`)

| Variable | Required | Default / Example | Purpose |
|---|---|---|---|
| `POSTGRES_SUPERUSER_PASSWORD` | For Compose | `local_superuser_only` | PostgreSQL `postgres` superuser password used by `backend/compose.yaml` |
| `POSTGRES_DEV_USER` | For Compose | `event_ticket_app` | Development DB role created by `create-databases.sh` |
| `POSTGRES_DEV_PASSWORD` | For Compose | `local_development_only` | Password for the development DB role |
| `POSTGRES_TEST_USER` | For Compose | `event_ticket_test` | Restricted test DB role created by `create-databases.sh` |
| `POSTGRES_TEST_PASSWORD` | For Compose | `local_test_only` | Password for the test DB role |
| `DATABASE_URL` | Yes | `postgresql+asyncpg://event_ticket_app:<pw>@localhost:5433/event_ticket_booking_dev` | Async PostgreSQL connection URL for the FastAPI app and Alembic |
| `TEST_DATABASE_URL` | For tests | `postgresql+asyncpg://event_ticket_test:<pw>@localhost:5433/event_ticket_booking_test` | Dedicated PostgreSQL test database URL required by `pytest` |
| `JWT_SECRET_KEY` | Yes (for auth) | `<32+-char-random-secret>` | Secret key for signing HS256 JWT access tokens (min 32 chars) |
| `JWT_ALGORITHM` | No | `HS256` | JWT signing algorithm |
| `ACCESS_TOKEN_TTL_MINUTES` | No | `15` | Access token lifetime in minutes (1–60) |
| `SESSION_IDLE_TTL_MINUTES` | No | `60` | Idle session expiry window in minutes |
| `SESSION_ABSOLUTE_TTL_DAYS` | No | `30` | Maximum session lifetime in days |
| `REFRESH_COOKIE_SECURE` | No | `True` | Set `False` only for local plain-HTTP cookie testing if needed |
| `AUTH_REGISTER_RATE_LIMIT_ATTEMPTS` | No | `5` | Max registration attempts per rate-limit window |
| `AUTH_REGISTER_RATE_LIMIT_WINDOW_SECONDS` | No | `300` | Registration rate-limit window in seconds |
| `AUTH_LOGIN_RATE_LIMIT_ATTEMPTS` | No | `5` | Max login attempts per rate-limit window |
| `AUTH_LOGIN_RATE_LIMIT_WINDOW_SECONDS` | No | `300` | Login rate-limit window in seconds |
| `TRUST_PROXY_HEADERS` | No | `False` | Whether to read client IP from `X-Forwarded-For` |

### Frontend (`frontend/.env` / Docker)

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `VITE_API_BASE_URL` | No | `/api` | Base URL prefix used by `frontend/src/api/client.ts` |
| `VITE_API_PROXY_TARGET` | No | `http://localhost:8000` | Backend origin used by Vite's `/api` dev proxy |
| `API_PROXY_TARGET` | Docker runtime | `http://host.docker.internal:8000` | Backend origin used by Nginx's `/api/` proxy in `frontend/Dockerfile` |

---

## Database and Migrations

The backend uses **PostgreSQL 17** with `asyncpg` and **Alembic** (`backend/alembic/env.py`).

- **Initial database bootstrap (`backend/scripts/create-databases.sh`):** Automatically creates separate least-privilege roles and databases for development (`event_ticket_booking_dev` owned by `event_ticket_app`) and integration testing (`event_ticket_booking_test` owned by `event_ticket_test`).
- **Migrations:**
  - `0001_initial_schema_create_initial_schema.py`: Creates `users`, `events`, `bookings`, `user_sessions`, `refresh_tokens`, `idempotency_records`, and `security_events` along with all constraints and indexes.
  - `0002_add_auth_rate_limits_add_auth_rate_limits.py`: Adds the `auth_rate_limits` table.

Common Alembic commands (run from `backend/`):
```bash
# Apply all migrations to the database configured in DATABASE_URL
alembic upgrade head

# Check current migration revision
alembic current
```

---

## Testing & Test Report

### Backend Testing
Backend tests run against the dedicated `event_ticket_booking_test` PostgreSQL database (enforced by `backend/tests/conftest.py` so development data is never touched). Coverage includes:
- **API & Business Logic (`tests/api/`):** Registration/login validation, Argon2id hashing, HttpOnly cookie issuance, generic login error messages, PostgreSQL rate limiting, admin-only authorization, forged JWT role rejection, duplicate `event_code` rejection, multi-filter search and unknown parameter rejection, booking validation, price snapshots, ownership/time-bound cancellation, row-locking concurrency tests (competing bookings, concurrent booking + update, concurrent booking + cancellation), and `Idempotency-Key` replay/conflict handling.
- **Security (`tests/core/`):** Argon2id hashing/verification, dummy password verification, JWT claims and tamper/expiry rejection, refresh token generation/hashing.
- **Database & Migrations (`tests/db/`):** Settings URL validation, async session isolation, Alembic upgrade/downgrade cycle verification.
- **Model Constraints (`tests/models/`):** PostgreSQL-enforced `CHECK`, `UNIQUE`, and `RESTRICT` constraints across all models.

### Frontend Testing
Frontend tests use **Vitest**, **React Testing Library**, **@testing-library/user-event**, and **jsdom** with mocked API/fetch layers to verify:
- **Public & Auth Flows (`auth-and-events.test.tsx`):** Public landing page, password visibility toggle, client-side validation, registration & conflict error display, login & logout, Home upcoming events loading/empty/error/retry, 401 session redirect, and mobile navigation menu.
- **Search, Booking & My Bookings (`search-booking-and-my-bookings.test.tsx`):** Search query building and reset, invalid date/price range validation, backend 422 mapping, disabled booking buttons for sold-out/started events, live total calculation, 409 handling, idempotency key reuse on network retry, `/bookings` route protection, and booking cancellation with error/stale-state handling.
- **Admin Dashboard (`admin-dashboard.test.tsx`):** `/admin` route protection for unauthenticated and non-admin users, create/update/add-seats/delete flows, duplicate-submit prevention, 409 seat-capacity conflict handling, and 404 stale event list refresh.

### Test & Verification Commands

Backend (from `backend/`, with `TEST_DATABASE_URL` and `DATABASE_URL` set and PostgreSQL running):
```bash
ruff check app tests
pytest
```

Frontend (from `frontend/`):
```bash
npm test
npm run build
```

### Verified Final Test Results

All checks below were executed directly against the current repository state:

| Check | Command | Scope | Result |
|---|---|---|---|
| Backend Linter | `ruff check app tests` | `backend/app` and `backend/tests` | **Passed** (`All checks passed!`, exit code `0`) |
| Backend Test Suite | `pytest` | 15 test files against PostgreSQL (`event_ticket_booking_test`) | **212 passed** in `491.43s` (`0` failed, `0` skipped, exit code `0`) |
| Frontend Test Suite | `npm test` (`vitest run`) | 3 test files (`jsdom`, mocked network layer) | **32 passed** across 3 files in `8.42s` (exit code `0`) |
| Frontend Typecheck & Build | `npm run build` (`tsc && vite build`) | TypeScript compilation & Vite bundle (`60` modules) | **Passed** in `599ms` (exit code `0`) |

<details>
<summary>Backend pytest breakdown by module (212 passed)</summary>

- `tests/api/test_auth_api.py` — 20 passed
- `tests/api/test_bookings_api.py` — 21 passed
- `tests/api/test_events_api.py` — 41 passed
- `tests/core/test_security.py` — 10 passed
- `tests/db/test_base.py` — 2 passed
- `tests/db/test_database_config.py` — 8 passed
- `tests/db/test_migrations.py` — 7 passed
- `tests/db/test_session.py` — 6 passed
- `tests/models/test_booking_model.py` — 16 passed
- `tests/models/test_event_model.py` — 16 passed
- `tests/models/test_idempotency_record_model.py` — 23 passed
- `tests/models/test_refresh_token_model.py` — 12 passed
- `tests/models/test_security_event_model.py` — 10 passed
- `tests/models/test_user_model.py` — 8 passed
- `tests/models/test_user_session_model.py` — 12 passed

</details>

<details>
<summary>Frontend Vitest breakdown by file (32 passed)</summary>

- `src/__tests__/auth-and-events.test.tsx` — 10 passed
- `src/__tests__/admin-dashboard.test.tsx` — 10 passed
- `src/__tests__/search-booking-and-my-bookings.test.tsx` — 12 passed

</details>

---

## TDD and Git Workflow

- **Red-Green-Refactor Cadence:** Git history demonstrates explicit test-first commits (`test(...): add failing ...`) followed by feature implementation (`feat(...): ...` / `fix(...): ...`) and cleanup (`refactor(...): ...`) across database setup, models, migrations, API endpoints, concurrency regression fixes, and frontend flows.
- **Frequent Descriptive Commits:** The repository contains 45 commits on `main` using conventional commit prefixes (`test`, `feat`, `fix`, `refactor`, `style`, `chore`, `docs`).
- **AI Co-Authorship:** All 41 AI-assisted commits include explicit `Co-authored-by:` trailers (referencing `ChatGPT`, `Antigravity`, and `Gemini`), while the initial repository commit and the 3 manual `docs:` commits do not carry AI co-author trailers.

---

## Screenshots

All final user-side and admin-side screenshots from the running application (`http://localhost:5173/`) are stored in [`screenshots/`](./screenshots) and shown below.

### Normal User Flow

1. **Public Landing Page (`/`)** — Landing page with hero showcase and capability overview for unauthenticated visitors.

   ![Public Landing Page](./screenshots/01-public-landing.png)

2. **User Registration (`/register`)** — Registration form with email, password, and confirm-password validation.

   ![User Registration](./screenshots/02-user-register.png)

3. **User Login (`/login`)** — Sign-in form displaying the account creation confirmation banner.

   ![User Login](./screenshots/03-user-login.png)

4. **Upcoming Events (`/`)** — Authenticated event catalog displaying upcoming events, prices, and remaining seats.

   ![Upcoming Events](./screenshots/04-user-upcoming-events.png)

5. **Search & Filter Events (`/`)** — Filtering upcoming events by category (`Technology`) with active filter status.

   ![Search and Filter Events](./screenshots/05-user-search-filter.png)

6. **Ticket Booking Modal (`/`)** — Selecting ticket quantity (`2` tickets) with live expected total price (`$200.00`).

   ![Ticket Booking Modal](./screenshots/06-user-booking-modal.png)

7. **Booking Confirmation (`/`)** — Confirmed booking feedback and updated remaining seat availability (`48 / 50`).

   ![Booking Confirmation](./screenshots/07-user-booking-success.png)

8. **My Bookings (`/bookings`)** — Personal bookings list showing confirmed booking details, locked unit price, total price, and the Cancel Booking action.

   ![My Bookings](./screenshots/08-user-my-bookings.png)

9. **Booking Cancellation (`/bookings`)** — Booking marked `Cancelled` with confirmation banner and cancellation timestamp.

   ![Booking Cancellation](./screenshots/09-user-cancel-booking.png)

10. **Responsive Mobile UI (`/`)** — Mobile viewport (`390x844`) showing the responsive layout without horizontal overflow.

    ![Responsive Mobile UI](./screenshots/10-user-responsive-mobile.png)

### Admin Flow

1. **Admin Login (`/login`)** — Signing in with administrator credentials.

   ![Admin Login](./screenshots/11-admin-login.png)

2. **Admin Navigation View (`/`)** — Authenticated view showing the `Admin Dashboard` navigation link for an admin user.

   ![Admin Navigation View](./screenshots/13-admin_dashboard.png)

3. **Admin Event Management Dashboard (`/admin`)** — Admin dashboard with summary metrics and `Edit`, `Add Seats`, and `Delete` actions.

   ![Admin Dashboard](./screenshots/12-admin-dashboard.png)

4. **Admin Dashboard Overview (`/admin`)** — Full admin event list and capacity summary cards (`110` upcoming events, `10940` available seats, `11121` total capacity).

   ![Admin Dashboard Overview](./screenshots/14-admin_dashboard.png)

5. **Create Event Modal (`/admin` — Blank Form)** — `Create Event` dialog opened from the Admin Dashboard.

   ![Create Event Modal](./screenshots/15-admin_create_event.png)

6. **Add Event Form (`/admin` — Populated)** — `Create Event` dialog filled with event code, category, name, venue, price, total seats, and start date/time.

   ![Populated Create Event Form](./screenshots/13-admin-add-event.png)

7. **Update Event Modal (`/admin`)** — `Update Tech Conference 2026` dialog displaying editable event details and seat total.

   ![Update Event Modal](./screenshots/17-admin_edit_seats.png)

8. **Add Seats Modal (`/admin`)** — `Add Seats` dialog showing current availability (`50 / 50`) and projected availability (`60 / 60`) after adding `10` seats.

   ![Add Seats Modal](./screenshots/16-admin_add_seats.png)

9. **Delete Event Confirmation (`/admin`)** — `Confirm Deletion` dialog displaying event details with `Keep Event` and `Confirm Delete` actions.

   ![Delete Event Confirmation](./screenshots/18-admin_delete_seats.png)

---

## My AI Usage

### ChatGPT
ChatGPT was used during the assessment for:
- Analyzing the Incubyte kata requirements and translating business rules into concrete edge cases (e.g., ticket integer validation, event-code normalization, cancellation constraints, and past-event checks).
- Discussing backend architecture, PostgreSQL schema design, row-level locking, and idempotency strategies before writing code.
- Reviewing implementation decisions and testing strategies across backend integration tests and frontend SPA behavior.

### Antigravity
Antigravity was used during the active development workflow for:
- Scaffolding and implementing backend modules (FastAPI routes, SQLAlchemy models, Alembic migrations, services) and React/TypeScript/Tailwind frontend components.
- Writing and updating tests following the Red-Green-Refactor workflow (`pytest` backend tests and `vitest` frontend tests).
- Debugging issues (such as PostgreSQL locking during concurrent event updates and query parameter validation), refactoring code, and verifying test/build outputs and documentation.

### Gemini
Gemini was used for frontend UI design and implementation refinement, including:
- Crafting the light-theme visual polish across user and admin pages, public landing layout, split-screen authentication (`AuthLayout` and `AuthVisualPanel`), and responsive mobile navigation (`Navbar` drawer).
- Adding interactive UI details such as the `PasswordField` visibility toggle animation, `PublicHeroCarousel` timing, and layout responsiveness fixes.
- Supporting related frontend test coverage and Docker/Nginx frontend build adjustments.

### Reflection
AI tools significantly accelerated exploration, test authoring, UI iteration, and boilerplate generation, allowing more time to focus on concurrency edge cases, database constraints, and end-to-end verification. Throughout the project, I treated AI as an engineering assistant rather than an autonomous replacement: I reviewed generated code and tests, made the architectural and requirement-driven decisions (such as choosing PostgreSQL with row-level locking and strict schema validation), and verified behavior directly with automated tests and manual browser checks. I remain fully responsible for the final codebase, architecture, and design choices.

---

## AI Chat History

Complete, unedited AI conversation histories for both AI sessions used on this assessment are included in the root-level [`prompts/`](./prompts) directory:
- [`prompts/01_Review Assessment Requirements.md`](./prompts/01_Review%20Assessment%20Requirements.md)
- [`prompts/02_starts from step 4 alembic.md`](./prompts/02_starts%20from%20step%204%20alembic.md)

---

## Optional Deployment

Live deployment is **optional** ("brownie points") in the assessment criteria. This application is **not currently deployed** to a public cloud host; it is configured to run locally and via Docker/Nginx (`backend/compose.yaml` and `frontend/Dockerfile`).

---

## Submission

- **Primary Submission Approach:** Public GitHub repository.
- **Alternative Approach:** A Git bundle (`git bundle create <your-full-name>.bundle --all`, verified with `git bundle verify <your-full-name>.bundle`) can also be generated if needed.
- **Submission Readiness:** All source code, tests, screenshots, prompt histories, and documentation are maintained on `main` and committed cleanly for submission.

---

## Assessment Alignment

| Assessment Requirement | Status | Notes |
|---|---|---|
| RESTful Backend API | Implemented | FastAPI under `/api` |
| Persistent Database (non-in-memory) | Implemented | PostgreSQL 17 with Alembic migrations |
| Token-based Authentication | Implemented | Argon2id + HS256 JWT + DB sessions |
| Event Management (Admin + Search) | Implemented | Create, list, multi-filter search, update, soft-delete, add seats |
| Booking & Cancellation Rules | Implemented | Row-locked booking/cancellation, price snapshot, idempotency |
| React + Tailwind SPA | Implemented | React 19, TypeScript, Tailwind CSS v4, Vite |
| Search & Filtering UI | Implemented | Multi-field filtering and validation |
| Admin UI | Implemented | Role-guarded `/admin` dashboard |
| TDD (Red-Green-Refactor) | Implemented | Verified across Git commit history |
| AI Usage Documentation | Documented | Included in `## My AI Usage` above (`ChatGPT`, `Antigravity`, `Gemini`) |
| Test Report | Documented | Verified final results: 212 backend + 32 frontend tests passing |
| Screenshots | Implemented | 19 screenshots captured in `screenshots/` and linked above |
| AI Chat History | Completed / Included | Two complete unedited session files in `prompts/` |
