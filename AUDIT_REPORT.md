# OpsTrack Repository Audit Report

Audit date: 24 November 2026 (Asia/Kolkata)

## Scope and architecture

OpsTrack is a Vite/React 19 single-page application with a FastAPI/SQLAlchemy backend and SQLite database. Authentication uses Argon2 password hashes through `pwdlib`, stateless HS256 JWT access tokens (30-minute expiry), and a bearer token on protected routes. The backend exposes authentication and a per-user Records API. The frontend's Records, Follow-ups, Emails, Dashboard, Reports, and Settings modules use `localStorage`; Calendar maintains its own in-memory records and is not connected to either shared frontend data or the backend.

The workspace is not a Git repository and contains committed/generated runtime artefacts: `backend/venv`, Python bytecode, `frontend/dist`, and `backend/opstrack.db`.

## Changes made

| ID | Severity | Location | Finding | Fix and result |
| --- | --- | --- | --- | --- |
| AUD-001 | Critical | `backend/app/routes/records.py`, `schemas/record.py` | Routes used nonexistent `created_by`, while the model and database contract use `owner_id`; all record CRUD paths would fail. | Replaced route references with `owner_id` and aligned the response schema. Python compilation passed. CRUD success-path testing is still not performed against the existing user database. |
| AUD-002 | High | `frontend/src/services/authService.js` | Login wrote `opstrack_token`/`opstrack_user`, while API requests and Dashboard read `access_token`/`user`; profile requests were unauthenticated after login. | Unified login storage with the keys consumed by the app. Frontend lint/build passed. |
| AUD-003 | Medium | `frontend/src/App.jsx` | `/dashboard` was reachable without a token. | Added a token-gated route redirect to `/login`. |
| AUD-004 | Medium | `backend/app/schemas/record.py` | The database supports `priority`, but the records API neither accepted nor returned it. | Added `priority` to create, update, and response schemas. |
| AUD-005 | Low | frontend source | Six ESLint errors blocked a clean quality gate (dead placeholder, unused values, and Fast Refresh rule). | Removed unused code/state and scoped the provider-file Fast Refresh exception. `npm run lint` passes. |

## Module status

| Module | Frontend | Backend/database | CRUD/status | Test status |
| --- | --- | --- | --- | --- |
| Authentication | Login/signup/profile/logout UI present | Signup, login, `/me` present | Partial: no password reset, logout is client-side token removal only | Invalid signup and invalid token paths passed; successful signup/login not run to avoid modifying existing DB |
| Dashboard | Navigation, summary, search handoff, notifications/profile UI | No dashboard endpoint | Local-storage data only | Build/lint passed; interactive browser testing not run |
| Records | Full local CRUD/filter/search/sort/view UI | Authenticated backend CRUD present | Frontend and backend are not integrated; API CRUD success path not run | Unauthenticated protection passed; persistence NOT TESTED |
| Follow-ups | Local CRUD/filter/status UI | No endpoint/model | Local-only | Static review; browser flow NOT TESTED |
| Emails | Local CRUD/filter UI | No endpoint/model | Local-only | Static review; browser flow NOT TESTED |
| Calendar | Creates in component-local state only | No endpoint/model | Create only, nonpersistent and isolated from Records | Static review; browser flow NOT TESTED |
| Reports | Local-data filters and CSV export | No endpoint | Read/report local state only | Static review; browser flow NOT TESTED |
| Settings | Theme/notification/local-data reset | No endpoint | Browser-local only | Static review; browser flow NOT TESTED |

## Executed tests

| Test ID | Area | Scenario | Expected / actual | Status |
| --- | --- | --- | --- | --- |
| FE-001 | Frontend | `npm run lint` | No lint errors / passed | PASS |
| FE-002 | Frontend | `npm run build` | Production build / passed | PASS |
| BE-001 | Backend | Python bytecode compilation | No syntax/import compilation failure / passed | PASS |
| BE-002 | Backend | `pip check` | No broken installed requirements / passed | PASS |
| API-001 | Root | `GET /` | 200 health response / 200 | PASS |
| API-002 | API definition | `GET /openapi.json` | 200 / 200 | PASS |
| API-003 | Records auth | `GET /api/records/` without bearer token | Reject / 401 | PASS |
| API-004 | Signup validation | Invalid name/email/password payload | Reject validation / 422 | PASS |
| API-005 | Token validation | `GET /api/auth/me` with malformed bearer token | Reject / 401 | PASS |
| API-006 | CORS | Preflight from `http://localhost:5173` | 200 with matching allow-origin / passed | PASS |

The FastAPI `TestClient` suite could not be used because the installed Starlette test client requires the unavailable `httpx2` package. No repository test suite exists. Successful authentication, record CRUD, authorization ownership, refresh persistence, and UI interaction tests are **NOT TESTED**, rather than inferred as passing, because no isolated database/test environment or browser automation is configured and the existing SQLite data was not modified.

## Security assessment

Password hashing uses Argon2 and protected routes verify bearer JWTs, including malformed/expired-token handling. Per-user record filters provide intended ownership separation once record CRUD is exercised. CORS restricts the configured development origin.

Remaining risks:

- **High:** `OPSTRACK_SECRET_KEY` falls back to a known development value. Production must require an environment-provided strong secret.
- **Medium:** JWT logout is browser-side cleanup only. A copied token remains valid until its 30-minute expiry because there is no revocation/denylist.
- **Medium:** Tokens are stored in `localStorage`, making them accessible to any successful same-origin XSS. Consider short-lived memory tokens plus secure HttpOnly cookies after an intentional architecture review.
- **Medium:** No rate limiting, password-reset flow, audit logging, or account lockout is implemented.
- **Medium:** Record `status` and `priority` values are unrestricted server-side; API clients can submit arbitrary strings.
- **Low:** CORS is development-origin-specific and needs an environment-driven production allowlist.

## Database and integration findings

SQLite schema creation runs via `Base.metadata.create_all` at startup; this does not migrate existing tables. There is no migration system, relationship property, cascade policy, or explicit foreign-key enforcement strategy. `records.owner_id` is a foreign key to users and is indexed; users.email is unique and indexed. The corrected records route now matches this owner column.

The frontend does not call Records API CRUD at all. Only profile retrieval uses the generic API service. Therefore records shown in Dashboard/Records/Reports and their dependent Follow-ups/Emails are browser-local rather than database-persistent. Calendar's data is additionally isolated from the shared context. This is the main functional/integration gap.

## Deployment readiness and recommendations

Current readiness: **development prototype; not production ready**. Frontend compilation is healthy and backend smoke/security-negative-path tests pass, but real CRUD integration, automated tests, migrations, production configuration, logging, and security hardening are missing.

Recommended next steps:

1. Add an isolated test database and automated API tests for signup/login/me and record create/read/update/delete, including cross-user authorization and expired tokens.
2. Decide the authoritative persistence design, then integrate frontend Records with the API before extending the backend to Follow-ups, Emails, Calendar, Settings, and Reports.
3. Add Alembic migrations; do not rely on `create_all` for production schema updates.
4. Require the JWT secret through configuration, move CORS/database settings to environment variables, and add production logging/rate limiting.
5. Remove generated artefacts and `venv` from source control and initialize version control with appropriate ignore rules.
