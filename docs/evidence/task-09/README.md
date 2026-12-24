# Task 09 Evidence — Safety Hub, Privacy, Settings & Reduced iOS Support

**Date:** 2026-12-24
**Branch:** `task/09-safety-settings-ios` (branched from `main` `f02c714`)

## 1. Official India Emergency Reporting Verification (Checked 2026-12-24)

- **National Cybercrime Helpline:** **`1930`** (24/7 toll-free financial cybercrime helpline, Ministry of Home Affairs / Indian Cyber Crime Coordination Centre — I4C; previously `155260`).
- **Official Reporting Portal:** **`https://cybercrime.gov.in/`** (National Cyber Crime Reporting Portal, MHA/I4C).
- **Sources checked:** MHA / I4C documentation, PIB India (`pib.gov.in`), verified via web search on `2026-12-24`.
- **Behaviour:** User-initiated `Alert.alert` confirmation required before opening `tel:1930` or `https://cybercrime.gov.in/`. Zero automatic dialling or submission; never promises automatic fund freeze or reversal.

## 2. Backend Endpoints Implemented (Zero `501` Stubs Remaining)

Implemented in `services/backend/app/routers/safety.py`:
- `GET /api/v1/awareness?locale=en-IN|hi-IN|mr-IN` — versioned educational articles (`1.0.0`), falls back honestly to `en-IN`.
- `POST /api/v1/scam/check` — authenticated deterministic pattern analysis (`safety_checker.py`), size-bounded (`<= 4000`), zero URL fetches / SSRF, zero persistence, redacts VPAs/URLs/long digits.
- `POST /api/v1/privacy/export` — authenticated user-scoped JSON summary (no raw VPAs, URIs, push tokens, or secrets).
- `POST /api/v1/privacy/delete` — immediately revokes guardian relationships, disables active device tokens, clears policy & inbox; returns honest **`PENDING_MANUAL_REVIEW`** noting external Supabase Auth user deletion & proposed retention windows (`90d` assessments/alerts, `180d` audit logs) require admin review.

## 3. Native Screens Delivered (`49`–`65`) — Full `01`–`66` App Route Coverage

- `49` Safety Hub (`app/(tabs)/safety.tsx` — honest foreground-only badge, iOS reduced-signal banner)
- `50` Background protection status & platform matrix (`app/safety/background.tsx`)
- `51` Device safety observed signals (`app/safety/device.tsx` — refreshes on resume, zero fake Play Integrity)
- `52` Scam checker input (`app/safety/checker.tsx` — Message / Link / QR URI, zero auto fetch)
- `53` Scam checker result (`app/safety/checker-result.tsx`)
- `54` QR / payment-link safety analysis (`app/safety/qr-analysis.tsx`)
- `55` Awareness library (`app/safety/awareness/index.tsx` — `en`/`hi`/`mr`)
- `56` Awareness article reader (`app/safety/awareness/[id].tsx`)
- `57` Optional P2 fictional scam practice (`app/safety/practice.tsx` — never launches UPI)
- `58` Emergency assistance (`app/safety/emergency.tsx` — 1930 & `cybercrime.gov.in`)
- `59` Redacted incident summary (`app/safety/incident.tsx` — preview + native `Share.share()`)
- `60` Profile hub (`app/(tabs)/profile.tsx`)
- `61` Payment preferences (`app/settings/payment.tsx`)
- `62` Language & accessibility (`app/settings/language.tsx` — `en`/`hi`/`mr` + voice warning preference)
- `63` Permissions management (`app/settings/permissions.tsx` — live resume refresh, OS settings links)
- `64` Privacy & data centre (`app/settings/privacy.tsx` — export, clear local data, honest closure notice)
- `65` Help & about (`app/settings/help.tsx` — synthetic ML caveat, zero certification claims)
- `66` Notifications / alert inbox (`app/notifications/index.tsx`, delivered in Task 08)

## 4. Reduced iOS Support & Deferred Optional Items

| Capability | Android (Primary) | iOS (Reduced) | Status |
|---|---|---|---|
| Active call state proxy | Optional (`READ_PHONE_STATE`) | Reduced CallKit stub only | `NOT RUN` native iOS build (Windows host) |
| Remote-tool install / usage | Scoped `<queries>` + Usage Access | **Unsupported by iOS sandbox** | Honest unavailable UI |
| Continuous background service | **Deferred** (foreground-only default) | Unsupported | Labelled honestly on `49`/`50` |
| Screen-sharing / call audio | Unsupported / Never collected | Unsupported / Never collected | Never claimed |
| Voice TTS (`expo-speech`) | Preference toggle wired | Preference toggle wired | Optional module install deferred |
| Real calls / cybercrime reports | User-initiated only | User-initiated only | Not triggered in tests |

## 5. Verification & Honest Limitations

- **Verified locally (Windows PowerShell 5.1, Python 3.12, Node 22):**
  - `scripts/export_openapi.py` + `--check` → exit `0` (`OK: packages/contracts/openapi.json matches FastAPI OpenAPI schema.`)
  - `ruff check services/backend packages/intelligence scripts` → exit `0` (`All checks passed!`)
  - `pytest packages/intelligence/tests services/backend/tests -v` → **24 passed, 2 skipped** (`test_safety_privacy_api.py` 3/3 passed; Postgres integration tests skipped without `TEST_DATABASE_URL`)
  - `apps/mobile`: `npm run lint` (exit `0`, 0 errors/warnings), `npm run typecheck` (exit `0`), `npm test` → **10/10 suites, 46/46 tests passed** (`safetyAndPrivacy.test.ts` included)
- **NOT RUN:** Native iOS Xcode/macOS build, `expo-speech` TTS native install, automated real calls/reports, TalkBack / 200% font scale / Hindi–Marathi device screenshots.

## 6. Test Matrix (Task 09)

- **AT-06 (unknown vs false, capability matrix, resume refresh):** PASS (unit + UI)
- **AT-11 (untrusted text/URL, zero SSRF, redaction, privacy export/delete revocation, auth):** PASS (`test_safety_privacy_api.py` + `safetyAndPrivacy.test.ts`)
- **AT-12 (accessibility / font scaling / device screenshots):** NOT RUN
- **AT-14 (official 1930 / `cybercrime.gov.in` verification & user-initiated actions):** PASS
