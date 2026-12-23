# Task 02 — Backend foundation, shared contracts, Auth & persistence

## Role and objective
Act as a senior system architect, FastAPI/PostgreSQL engineer and mobile security engineer. Establish the stable contracts and data boundaries the remaining tasks will consume. No trained model or full guardian service yet. Implement, migrate and test actual foundation; do not merely describe architecture.

## Branch / context
Read `GEMINI.md`, `rules.md`, `docs/git_workflow.md`, `docs/srs.md` §§2–3,6–9, `docs/contracts.md`, `docs/architecture.md`, `docs/environment.md`, prior Task 01 report. Verify Task 01 reviewed/merged on clean integration baseline; create `git switch -c task/02-backend-contracts-storage`. Retain package manager, native config and dataset provenance. If UPI failed, keep demo gate. Do not create duplicate schemas or remotely deploy.

## Implementation work
1. Bootstrap Python 3.12 FastAPI with modular routers, Pydantic v2-compatible pinned stack, SQLAlchemy/Alembic, pytest and linting. Make intelligence package independently installable (empty typed boundary, not fake ML). Provide deterministic dependencies, .env.example, app config validation, lifespan, health/readiness (readiness distinguishes no model yet), error mapping, request correlation with redaction, safe dev CORS and HTTPS release config. Dockerfile for local test, no remote deploy. Use pytest dependency injection for auth and clocks; no bypass available in live config.
2. Define authoritative Pydantic schemas and OpenAPI `/api/v1` for risk assess/reassess/config, guardians/invite/accept/list/revoke/policy, guardian-alerts/details/response, device register/revoke, awareness/scam, privacy export/delete and health/readiness. Implement health/auth/foundation now; later endpoint stubs explicitly return 501/503 or disabled status, not fake data. Generate TS types in `packages/contracts` with pinned generator and Zod validation; check generated drift in CI. Use explicit 20 predictor fields plus metadata (SRS §6); amount_paise canonical, derived INR once; null/unknown reason, typed mode/coverage/evidence; reject stale schema, contradictory value/availability, extra fields where relevant. Do not send receiver VPA or raw URI to server.
3. Implement canonical draft ID/revision/hash specification (encoding, sorted keys, Unicode, amount representation, provider, original URI/source), hash tests; backend stores opaque binding, cannot verify private local fields. Define bounded amount as engineering limit, not claimed bank cap; safe integer handling. Define idempotency key scope (actor, operation, body hash, draft revision), atomic uniqueness and 409 on conflicting reuse. Implement standard error object and server ownership checks.
4. Establish Supabase Auth verification with JWKS/key rotation or configured local signing validation; verify algorithm/signature, issuer, audience, expiry and user identity. Never trust JWT decode alone; no production test bypass, no service role in mobile. Mobile Auth client uses SecureStore session adapter; token refresh/logout/auth restoration, limited local-only mode when signed out. Separate PAUSE verification from bank OTP; never collect bank code. Authenticated cloud risk for MVP; signed-out local rules later.
5. One Alembic chain for profiles, consent_events, devices, guardian_relationships, guardian_policies, assessments, guardian_alerts, guardian_responses, notification_outbox, audit_events, awareness_content, optional incident reports (see SRS §7). Define UUIDs, FK constraints, expiry/status checks, unique active relation and alert deduplication, indexes and retention metadata. RLS enable/default deny for all app tables; policies for owner and accepted scoped guardian, no broad sender history access, revoked relationships denied. Backend check ownership even using privileged DB credentials. Supabase config supports local auth/realtime; no duplicate application DDL. Write reversible migration for fresh local DB and safe forward migration; no reset of remote data. Document how to run with local Supabase and test DB.
6. Mobile SQLite data layer with schema version/migrations and repository interfaces for drafts, request history, saved receivers/mappings, baseline, preferences/consent. Use transactions for revision/status updates, separate verified settlement, enforce integer paise. Protect local VPA/original URI using platform-backed key storage/field encryption where compatible; document exact approach, backup exclusions and remaining gap (not claim Expo SQLite automatically encrypted). Don't store secrets in SQLite. Keep demo store isolated. Add local data purge/revocation hooks. Task 03 consumes repository; Task 07 adds lifecycle transitions.
7. Provide typed API client (token injection, runtime response validation, timeouts, no blind retry for mutations, errors and cancellation), generated mock fixtures test-only and environment config. Validate Android emulator/device dev connectivity documented, no public backend listening by default. Add CI workflows baseline with mobile unit checks, Python lint/tests, schema drift, no credentials. Add docs/backend setup and actual commands.

## Tests and commands
```sh
git switch -c task/02-backend-contracts-storage # after clean predecessor check
python -m venv .venv
.venv/bin/python -m pip install -r services/backend/requirements-dev.txt # create pinned file or document equivalent
.venv/bin/python -m pytest services/backend/tests packages/intelligence/tests
.venv/bin/python -m ruff check services/backend packages/intelligence
# local only, after owner approves Docker:
supabase start
supabase status
# run the exact Alembic upgrade command with LOCAL test DATABASE_URL, never remote
.venv/bin/python -m uvicorn app.main:app --app-dir services/backend --host 127.0.0.1 --port 8000
# separate terminal: curl http://127.0.0.1:8000/health (or documented path)
cd apps/mobile && npm run typecheck && npm test -- --runInBand
```
Use Windows venv equivalent as needed. Test expired/wrong issuer/signature JWT, cross-user DB access via RLS with distinct A/B and guardian identities (real local Postgres, not only mocks), revoked relation, uniqueness/idempotency conflicting body, invalid money/hash/null metadata, generated contract parity, SQLite migrate/rollback/reopen, token logout, redacted logs and env separation. Test readiness no model. If local Supabase unavailable, mark RLS integration BLOCKED and retain unit tests; do not claim security complete. AT-09/11 and future AT-07/10 prerequisites.

## Deliverables and exit
FastAPI shell, pinned dependencies, coordinated migrations, verified auth and schema, local repos, typed contracts/client, test fixtures, CI skeleton and local setup instructions. `docs/evidence/task-02/` reports real commands, schema versions, tests and unimplemented endpoint list. No fake scores or live payments. Update progress/ADRs; review diff, commit `feat(task-02): backend contracts and storage` if permitted. No merge/push. Return handoff and SHA.
