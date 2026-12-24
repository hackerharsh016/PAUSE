# Task 08 Evidence — Guardian Network, Notifications & Real-Time Advisory Review

**Date:** 2026-12-24
**Branch:** `task/08-guardian-network` (branched from `main` `709a592`)

## 1. Security & Architecture Summary

- **Invitation & relationship security (`services/backend/app/guardian_store.py`):**
  - Opaque `secrets.token_urlsafe(32)` tokens; **SHA-256 hash stored only**, single-use burned on accept, never logged.
  - Enforces expiry (`410 INVITE_EXPIRED`), self-invite prevention (`409 SELF_INVITE`), duplicate active/pending prevention (`409 DUPLICATE_RELATIONSHIP`), token replay denial (`404`/`409`), rate limit (`429 RATE_LIMITED`), and sender/guardian/third-party A/B/C isolation (`403 FORBIDDEN`).
  - Revocation immediately denies guardian alert access (`403 RELATIONSHIP_REVOKED`) and expires pending queued outbox items.
- **Policy-consented alert minimization & dedup:**
  - Server-side eligibility requires owned valid server assessment (offline `local-offline-` IDs cannot trigger alerts), enabled opt-in policy, threshold match, risk level match, and accepted relationship.
  - Unique constraint on `(sender_id, draft_id, draft_revision, relationship_id, policy_version)` prevents duplicate alerts even when reassessment generates a new `assessment_id`.
  - Respects `share_amount`, `share_masked_receiver`, and `share_reason_codes` strictly. Zero raw VPA, URI, PIN, or bank details stored or shared.
- **Notification outbox worker (`services/backend/app/outbox_worker.py`):**
  - Default transport is `DisabledPushTransport` (honestly refuses to fake real pushes without credentials).
  - `LocalMockPushTransport` is strictly test-only and proves lock-screen push payloads contain **only** generic title/body + opaque `alert_id`.
  - Bounded exponential backoff retry, terminal `FAILED`/`EXPIRED`, automatic invalid-token disable, distinct `QUEUED → SUBMITTED → RECEIPT_ACCEPTED → DEVICE_ACKNOWLEDGED`.
- **Advisory response:**
  - Single atomic response per alert (`RECOMMEND_CANCEL` / `LOOKS_OKAY_AFTER_VERIFICATION`), sanitized note (strips control chars, URLs, VPAs, `<= 200` chars), idempotency replay + `409 IDEMPOTENCY_CONFLICT`, expiry check, never launches or approves funds.

## 2. API Endpoints Implemented (`services/backend/app/routers/guardians.py`)

- `POST /api/v1/guardians/invite`
- `POST /api/v1/guardians/accept`
- `GET /api/v1/guardians`
- `DELETE /api/v1/guardians/{relationship_id}`
- `GET /api/v1/guardians/policy`
- `PUT /api/v1/guardians/policy`
- `POST /api/v1/guardian-alerts`
- `GET /api/v1/guardian-alerts/{alert_id}`
- `POST /api/v1/guardian-alerts/{alert_id}/cancel`
- `POST /api/v1/guardian-alerts/{alert_id}/response`
- `POST /api/v1/devices/register`
- `DELETE /api/v1/devices/{device_id}`
- `GET /api/v1/notifications`

Task 09 endpoints (`awareness`, `scam/check`, `privacy/export`, `privacy/delete`) remain honest `501 NOT_IMPLEMENTED` stubs.

## 3. Native Screens Ported (`43`–`48`, `66` + `30`/`31` updates)

- `43` Trusted contacts centre (`app/guardians/index.tsx`)
- `44` Add/invite trusted contact (`app/guardians/invite.tsx` — native `Share.share()`, zero bulk contact upload)
- `45` Relationship status (`app/guardians/[id].tsx`)
- `46` Protection policy editor (`app/guardians/policy.tsx`)
- `47` Incoming alert (`app/guardians/alert/[alertId].tsx` — explicit confirm-before-dial)
- `48` Response recorded (`app/guardians/response-sent.tsx`)
- `66` Notifications / alert inbox (`app/notifications/index.tsx` — All/Guardian/Safety, dedup, read state, lock-screen privacy note)
- `30` (`app/pay/guardian-pending.tsx`) updated to reflect honest Task 08 cloud-unconfigured state; `profile.tsx` links to `/guardians` and `/notifications`.

## 4. Verification & Honest Limitations

- **Verified locally (Windows PowerShell 5.1, Python 3.12, Node 22, Docker `29.10.2`, Supabase CLI `2.109.1`):**
  - `scripts/export_openapi.py` + `--check` → exit `0` (`OK: packages/contracts/openapi.json matches FastAPI OpenAPI schema.`)
  - `ruff check services/backend packages/intelligence scripts` → exit `0` (`All checks passed!`)
  - `pytest packages/intelligence/tests services/backend/tests -v` → **21 passed, 1 skipped** (`test_guardian_api.py` 3/3 passed)
  - Real ephemeral Docker `postgres:16-alpine` integration run (`TEST_DATABASE_URL` set, container removed after test):
    - `services/backend/tests/test_rls_postgres.py` → **PASSED**
    - `services/backend/tests/test_guardian_postgres.py` → **PASSED** (hashed single-use invites, self-invite/replay block, policy-filtered `minimal_summary`, `uq_guardian_alert_rev_rel_policy` dedup across assessment IDs, generic outbox rows, invalid-token auto-revoke, retry exhaustion → `FAILED`, atomic response + idempotency + `409`, RLS isolation for A/B/C & revoked B)
  - `npx expo install expo-notifications` → exit `0` (SDK 58 compatible; real `ExpoPushTransport` added to `outbox_worker.py` + `pushRegistration.ts` wrapper)
  - `apps/mobile`: `npm run lint` (exit `0`), `npm run typecheck` (exit `0`), `npm test` → **9/9 suites, 43/43 tests passed**
  - Gitignored `.env` placeholder files created (`services/backend/.env`, `apps/mobile/.env`); verified via `git check-ignore -v`. Setup guide: `docs/evidence/task-08/supabase_setup.md`.
  - **Live Supabase Cloud verification (authorized by owner, zero secrets logged, self-cleaning):**
    - Added `postgresql://` / `postgres://` → `postgresql+psycopg://` normalization (+ `%` escaping for Alembic) in `config.py`, `db/session.py`, and `migrations/env.py`.
    - Live JWKS (`ES256`, 1 key): HTTP `200`; live Auth health (with publishable key): HTTP `200`.
    - Applied `alembic upgrade head` → `0001_initial_schema_rls (head)` exit `0`.
    - Verified live temporary Auth users A & B: real `ES256` JWT validation (`200` valid, `401` unauth/tampered) on FastAPI `/api/v1/guardians`, `PostgresGuardianStore` invite/self-invite/accept/policy-filtering/alert-dedup/idempotency/conflict/revoke, and real Supabase RLS isolation (`A=1`, `B=1`, `C=0`, revoked `B=0`). Both temporary Auth users & cascaded DB rows deleted in `finally`.
  - **Android Emulator (`Pixel_9`, `emulator-5554`, `sdk_gphone64_x86_64`) native build & launch:**
    - Fixed Kotlin `val` → `var` reassignment error in `PauseDeviceIntelligenceModule.kt`.
    - Added Expo SDK 58 `overrides` in `apps/mobile/package.json` (`react-native-worklets: 0.13.3`, `react-native-reanimated: 4.7.1`) fixing upstream `WORKLETS_STABLE_API_TARGET` mismatch in `expo-modules-core@58.2.4`.
    - Added `withWindowsCmakePathFix` (`CMAKE_OBJECT_PATH_MAX=128`) in `apps/mobile/plugins/withPauseNativeConfig.js` fixing Windows Ninja 260-char path limit on `RNGestureHandlerDetectorShadowNode.cpp.o`.
    - `test_manifest_privacy.py` → **OK** (`0` forbidden permissions after `expo prebuild --platform android --no-install`).
    - `:app:assembleDebug -PreactNativeArchitectures=x86_64` → **`BUILD SUCCESSFUL`** (`app-debug.apk`, 102,609,832 bytes; both Kotlin modules `pause-device-intelligence` & `pause-upi-adapter` + `expo-notifications 58.1.12` compiled and linked).
    - `adb -s emulator-5554 install -r app-debug.apk` → **`Success`**; launched `com.pause.safepay.dev/.MainActivity` (PID alive, `0` `AndroidRuntime:E` crashes). Screenshot: `docs/evidence/task-08/emulator_launch.png`.
- **NOT RUN (still pending):**
  - Live Expo Push sends (`EXPO_ACCESS_TOKEN` in `services/backend/.env` is still a placeholder).
  - Two-device physical Android FCM delivery, cellular call-state, & real personal UPI Intent apps (cannot be simulated fully on a single emulator).
  - Production KMS field encryption for `devices.push_token_encrypted` (currently marked `dev_unencrypted:` inside local/test DB only).
  - Live Realtime WebSocket subscription test across two clients.

## 5. Test Matrix (Task 08)

- **AT-04 (high-risk advisory integration):** PASS (unit + backend API)
- **AT-09 (A/B/C isolation, invite lifecycle, revoke, dedup, response atomicity):** PASS (`test_guardian_api.py`)
- **AT-11 (no sensitive push/logs, hashed tokens, sanitized notes, auth):** PASS
- **AT-12 (live two-device push, TalkBack, screenshots):** NOT RUN
