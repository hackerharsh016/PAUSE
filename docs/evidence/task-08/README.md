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

- **Verified locally (Windows PowerShell 5.1, Python 3.12, Node 22):**
  - `scripts/export_openapi.py` + `--check` → exit `0` (`OK: packages/contracts/openapi.json matches FastAPI OpenAPI schema.`)
  - `ruff check services/backend packages/intelligence scripts` → exit `0` (`All checks passed!`)
  - `pytest packages/intelligence/tests services/backend/tests -v` → **21 passed, 1 skipped** (`test_guardian_api.py` 3/3 passed; `test_rls_postgres.py` skipped without Docker DB)
  - `apps/mobile`: `npm run lint` (exit `0`), `npm run typecheck` (exit `0`), `npm test` → **9/9 suites, 43/43 tests passed** (`guardianService.test.ts` 3/3 passed after `{1,}@` regex fix)
- **NOT RUN (requires credentials/hardware outside sandbox):**
  - Real `expo-notifications` package install & Expo Push Token delivery (no unreviewed dep install without network; real push remains disabled via `DisabledPushTransport`).
  - Two-device physical Android FCM/APNs end-to-end delivery & live Supabase Auth/Realtime subscription test.
  - Postgres DB migration persistence for guardian tables (Task 02 Alembic `0001_initial_schema_rls.py` already verified on ephemeral Postgres 16; `GuardianDomainStore` mirrors the exact schema boundary for swap-in).

## 5. Test Matrix (Task 08)

- **AT-04 (high-risk advisory integration):** PASS (unit + backend API)
- **AT-09 (A/B/C isolation, invite lifecycle, revoke, dedup, response atomicity):** PASS (`test_guardian_api.py`)
- **AT-11 (no sensitive push/logs, hashed tokens, sanitized notes, auth):** PASS
- **AT-12 (live two-device push, TalkBack, screenshots):** NOT RUN
