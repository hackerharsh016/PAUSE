# Task 02 Evidence — Backend Foundation, Contracts, Auth & Persistence

> **Date:** 2026-12-24 · **Branch:** `task/02-backend-contracts-storage` · **Integration baseline SHA:** `c022842` (`main`, PR #1 Task 01 merged)

## 1. Schema & Contract Versions

- **Contract / OpenAPI schema version:** `1.0` (`packages/contracts/openapi.json`, exported deterministically via `scripts/export_openapi.py`)
- **Pure intelligence package:** `pause-intelligence==0.1.0` (zero HTTP/DB dependencies, `model_ready() == False`)
- **Alembic revision:** `0001_initial_schema_rls` (single coordinated chain; 13 tables, deny-by-default RLS enabled & forced on every table; `supabase/config.toml` local Auth/Realtime only)
- **Mobile SQLite schema version:** `1` (`initial_local_schema`; demo store isolated in `pause_demo.db`)
- **Canonical draft hash:** `sha256(utf8(nfc_canonical_json_sorted_keys_compact))` verified byte-for-byte in Python and TypeScript against `packages/contracts/fixtures/golden_draft_hash.json`
- **Money bound:** `MAX_AMOUNT_PAISE = 9_999_999_999` (engineering ceiling, **not** a claimed bank/NPCI UPI cap)

## 2. Commands Executed & Actual Exit Codes

| Command | CWD | Exit Code | Outcome |
|---|---|---|---|
| `git switch -c task/02-backend-contracts-storage` | repo root | `0` | Branched from merged `main` (`c022842`) |
| `python -m venv .venv` + `pip install -r services/backend/requirements-dev.txt -e packages/intelligence` | repo root | `0` | Installed Python 3.12.8 stack cleanly |
| `npx expo install expo-sqlite expo-secure-store zod` | `apps/mobile` | `0` | Added SDK 58 compatible deps & config plugins |
| `.venv\Scripts\python.exe scripts/export_openapi.py` & `--check` | repo root | `0` | Exported & drift-verified `packages/contracts/openapi.json` |
| `.venv\Scripts\python.exe -m ruff check services/backend packages/intelligence scripts` | repo root | `0` | **All checks passed!** |
| `.venv\Scripts\python.exe -m pytest packages/intelligence/tests services/backend/tests -v` | repo root | `0` | **10 passed, 1 skipped** (RLS skipped when `TEST_DATABASE_URL` unset) |
| Ephemeral Docker `postgres:16-alpine` + `pytest services/backend/tests/test_rls_postgres.py -v` | repo root | `0` | **1 passed in 11.57s** (`downgrade base` → `upgrade head` → `downgrade base` → `upgrade head`, A/B/G RLS isolation, revoked guardian denial, server-only table denial, self-invite CHECK, duplicate alert rejection, idempotency replay & `409` conflict) |
| `npm run lint` | `apps/mobile` | `0` | **0 errors, 0 warnings** |
| `npm run typecheck` | `apps/mobile` | `0` | **0 errors** |
| `npm test` | `apps/mobile` | `0` | **4/4 suites, 18/18 tests PASS** |

## 3. Unimplemented Endpoints (Honest Stubs — Zero Fake Data)

| Route | Status Returned | Target Task |
|---|---|---|
| `GET /health` | `200 ok` | Active (Task 02) |
| `GET /ready` | `503 degraded` (`model_loaded: false`, `RULES_ONLY_PENDING`) | Active (Tasks 05–06 enable) |
| `GET /api/v1/risk/config` | `200` (`rules_ready: false`, `model_ready: false`) | Tasks 05–06 |
| `POST /api/v1/risk/assess`, `/risk/reassess` | `503 ENGINE_NOT_READY` (JWT validated first) | Tasks 05–06 |
| `/api/v1/guardians/*`, `/api/v1/guardian-alerts/*`, `/api/v1/devices/*` | `501 NOT_IMPLEMENTED` (JWT validated first) | Task 08 |
| `GET /api/v1/awareness`, `POST /api/v1/scam/check`, `/api/v1/privacy/*` | `501 NOT_IMPLEMENTED` | Task 09 |

## 4. Acceptance Test Coverage (Task 02 Slice)

| ID | Status | Evidence |
|---|---|---|
| AT-09 (RLS / guardian isolation / uniqueness / revocation) | **PASS (real Postgres 16)** | `test_rls_postgres.py` |
| AT-11 (JWT alg/sig/iss/aud/exp, payload redaction, forbidden fields, idempotency 409) | **PASS (unit + real Postgres 16)** | `test_contracts_and_auth.py`, `test_rls_postgres.py`, `contractsAndClient.test.ts`, `storageAndAuth.test.ts` |

## 5. Honest Remaining Gaps / Next Task Handoff

- **Local SQLite field encryption:** `SensitiveFieldProtector` interface is wired with `devPlaintextLabeledProtector` (explicitly NOT cryptographic encryption at rest). Production builds must inject platform-backed key encryption (Android Keystore / SQLCipher) and set `android:allowBackup="false"` (Tasks 09–10).
- **Supabase Auth live JWKS test:** Unit tests verify RS256/ES256/HS256 logic, expiry, issuer, audience, signature, and `alg: none` via injected test secret; full `supabase start` live Auth/Realtime integration runs once owner supplies local/test keys (Task 08).
- **Docker container cleanup:** Ephemeral `pause-task02-pg` container was removed automatically after the RLS test passed.
- **Next task (Task 03):** `task/03-native-ui-payment-entry` consumes `apps/mobile/src/database/repositories.ts`, `apps/mobile/src/auth/supabaseAuth.ts`, `apps/mobile/src/services/apiClient.ts`, and `packages/contracts/`.
