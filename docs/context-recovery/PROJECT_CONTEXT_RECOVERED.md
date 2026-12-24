# PAUSE Safe Pay — Recovered Project Context

> **Recovery Date:** 2026-12-24 · **Git Baseline:** `b667de3` (`main` / `origin/main`; `task/10-validation-release-demo` checked out at `b667de3`)  
> **Scope:** Read-only context reconstruction supplementing (never replacing) `docs/srs.md` v1.0, `rules.md`, and `docs/decisions.md`.

---

## 1. Current Product Definition & Boundaries

PAUSE is an intelligent pre-payment scam-prevention system designed to protect genuine UPI users from social engineering, live coaching, coercion, and slow-burn authorised payment scams.

### Product Scope

- **PAUSE Safe Pay (current implementation scope):** Standalone, Android-first React Native (Expo Development Build) application providing UPI-style payment initiation via QR scan, UPI ID entry, contacts, local number fallback, and recent receivers. Before launching an external UPI app, PAUSE freezes the draft revision, collects permitted device/behavioural/historical signals, runs hybrid risk assessment (`ONLINE_HYBRID`, `RULES_ONLY`, or `OFFLINE_RULES`), and applies proportionate pre-handoff friction (low-risk direct handoff, medium-risk purpose verification + reassessment, high-risk evidence + 300 s cooling-off + optional advisory guardian alerts).
- **PAUSE Connect (future scope only):** Institutional SDK/API for banks and UPI providers reusing the pure Python `packages/intelligence` library. No Connect consumer UI or second deployed backend service exists in this sprint.

### Hard Product & Security Boundaries

- PAUSE initiates payment drafts and pre-handoff reviews **only** — it never holds funds, binds bank accounts, displays bank balances, collects UPI PINs / bank OTPs / banking passwords, executes transfers, scrapes third-party apps, uses `AccessibilityService` automation, or draws overlays over third-party apps.
- PAUSE account verification codes (Supabase Auth) are visibly distinct from bank OTPs.
- Cooling-off (`300 s` default) delays PAUSE handoff only — it never holds bank funds.
- Guardian alerts are opt-in, consent-based, and **strictly advisory** — guardians cannot authorise or block bank transfers.
- External UPI app launch (`ACTION_VIEW`) never proves settlement; outcomes remain `UNVERIFIED` without an authorised confirmation feed (not implemented in MVP).
- Screen 36 (`/pay/demo-gpay`) is a clearly labelled illustrative demo preview (`demo.pause.external.gpay`) with zero PIN/OTP/funds movement.

---

## 2. Authoritative Documentation & Precedence

1. **Owner decisions & mandatory invariants:** `GEMINI.md`, `rules.md` (rules 1–13).
2. **Normative functional/NFR/ML/security/API specs:** `docs/srs.md` v1.0 (incl. Appendix A, 66 screens).
3. **Interaction & flow rules:** `docs/PAUSE_Screen_Interactions_and_Flows.md` (438 lines).
4. **Approved visual references:** `UI/` (66 screen directories) + `docs/design.md` (Obsidian Glass) + `docs/PAUSE_Stitch_Mobile_Prompts.md` (subject to SRS honesty, accessibility, and privacy overrides).
5. **Engineering & protocol guides:** `docs/architecture.md`, `docs/contracts.md`, `docs/ml_protocol.md`, `docs/environment.md`, `docs/git_workflow.md`, `docs/ui_import.md`, `docs/test_matrix.md`, `docs/traceability.md`, `docs/decisions.md` (ADR-01–ADR-15), `docs/progress.md`.
6. **Initialisation & task evidence:** `docs/initialisation/*`, `docs/evidence/task-01/` through `docs/evidence/task-09/`, and `tasks/01_*.md`–`tasks/10_*.md`.

### Recorded SRS vs. Later Approved Decision / Implementation Divergences

| Topic | Original `docs/srs.md` / Kit Wording | Subsequent Decision / Actual State | Authority |
|---|---|---|---|
| UI export directory | `design-source/stitch/` (SRS §10) | Root `UI/` (`66` screen dirs: `64` PNG+HTML, `2` JPG+HTML for Screens 11 & 24) | ADR-05, ADR-13 |
| ML dataset input | `ML data/PAUSE_ML_Training_Data_v1.zip` | 6 already-extracted files in `ML data/` copied & SHA-256 verified to gitignored `ml/data/v1/` | ADR-12 |
| Vector icon set | `Lucide` (SRS §2.2) vs `Material Symbols Rounded` (HTML exports) | Standardised on `lucide-react-native` (`^1.96.0`) | ADR-15 |
| Glass rendering | `BlurView` / `backdrop-filter` | Tinted translucent Obsidian Glass surfaces over `expo-linear-gradient` (no nested live blur stacks) | ADR-15 |
| RN version note | ADR-11 text cites `RN 0.89.1` | Actual `apps/mobile/package.json` pins `react-native: 0.88.2`, `expo: ~58.1.5`, `react: 19.3.0` | Verified in `package.json` & Task 01 evidence |
| Hybrid weights & eval cutoff | Initial candidate `0.45 / 0.40 / 0.15` (SRS §6.4) | Frozen `risk_policy_v1.json`: `ml=0.55`, `rules=0.30`, `anomaly=0.15`, `medium_min=35`, `high_min=70`, `binary_eval_cutoff=45` | Task 06 validation selection (`policy_freeze.json`) |
| P1 Background service & TTS | Optional P1 `expo-speech` / Android foreground service | Explicitly deferred (foreground-only checks default; honest status UI in Screens 49/50/62) | Task 09 evidence |
| Export copy overrides | HTML exports had static `"clipboard"` (`24`), `"Active"` (`09`/`49`), nav overlap (`09`) | Overridden per `rules.md` rule 8 & SRS honesty: explicit in-app paste only, dynamic protection state, reserved bottom padding | `OPEN_ISSUES.md` OI-11, Tasks 03/07/09 |

---

## 3. Approved & Actual Technology Stack

| Layer | Implemented Stack & Observed Versions |
|---|---|
| **Mobile** | Expo SDK 58 (`expo@~58.1.5`), `expo-router@~58.1.2`, `react-native@0.88.2`, `react@19.3.0`, TypeScript `~6.0.3`, `expo-dev-client@~58.0.23`, CNG config plugin (`apps/mobile/plugins/withPauseNativeConfig.js`), `npm` (`11.7.0`) single mobile PM |
| **Native Modules** | Expo Modules API — Kotlin (`pause-device-intelligence`, `pause-upi-adapter`) + Swift iOS reduced stubs (`PauseDeviceIntelligenceModule.swift`, `PauseUpiAdapterModule.swift`) |
| **UI & State** | Native RN `StyleSheet` + Obsidian Glass tokens (`apps/mobile/src/theme/tokens.ts`), `expo-linear-gradient`, `lucide-react-native`, `zustand@^5.1.1`, `@tanstack/react-query@^5.108.9`, `react-hook-form@^7.94.0`, `zod@^4.6.7` (`overrides`: `react-native-worklets: 0.13.3`, `react-native-reanimated: 4.7.1`) |
| **Local Storage / Device** | `expo-sqlite@~58.0.20`, `expo-secure-store@~58.0.4`, `expo-camera@~58.0.15`, `expo-contacts@~58.0.12`, `expo-notifications@~58.1.12`, `expo-linking@~58.0.18` |
| **Backend** | Python `3.12.8` (`.venv`), FastAPI, Pydantic v2, SQLAlchemy, Alembic (`0001_initial_schema_rls`), `uvicorn`, `httpx`, `pyjwt`, `pytest`, `ruff` |
| **Cloud / Auth / Push** | Supabase Auth (JWKS `ES256`/`RS256`, local `HS256` blocked in staging/production), PostgreSQL + deny-by-default RLS (`services/backend/migrations/`), Supabase Realtime config (`supabase/config.toml`), Expo Push (`ExpoPushTransport`) |
| **ML & Intelligence** | Pure Python `packages/intelligence` (`pause-intelligence==0.1.0`, zero FastAPI/DB imports), `scikit-learn==1.10.0` (RF + LR comparator), `numpy==2.5.5`, `pandas==2.3.3`, `joblib==1.6.0`, SHA-256 verified loading |
| **Contracts & Policy** | `packages/contracts/` (`openapi.json`, `src/api.ts`, `src/canonical.ts`, `fixtures/golden_draft_hash.json`), `packages/risk-config/` (`risk_policy_v1.json`, `golden_vectors_v1.json`) |

---

## 4. Actual Implemented Architecture & Integration State

### Monorepo Layout

- `apps/mobile/` — Expo Router app (`app/` routes `01`–`66` + `intent-lab.tsx`), reusable components (`src/components/`), orchestrator (`src/orchestrator/`), services (`src/services/`), Zustand stores (`src/stores/`), SQLite repos (`src/database/`), auth (`src/auth/`), safety/i18n (`src/safety/`), local modules (`modules/pause-device-intelligence/`, `modules/pause-upi-adapter/`).
- `services/backend/` — FastAPI app (`app/main.py`), strict config (`app/config.py`), JWT verifier (`app/auth.py`), canonical/idempotency (`app/canonical.py`, `app/idempotency.py`), stores (`app/guardian_store.py`, `app/guardian_postgres_store.py`), worker (`app/outbox_worker.py`), routers (`health.py`, `risk.py`, `guardians.py`, `safety.py`).
- `packages/intelligence/` — Pure risk engine (`engine.py`, `rules.py`, `anomaly.py`, `loader.py`, `contracts.py`).
- `packages/contracts/` & `packages/risk-config/` — Shared OpenAPI/TS schemas, canonical SHA-256 fixtures, and versioned risk policy JSON.
- `ml/` — Dataset working copy (`ml/data/v1/`, gitignored + `provenance.json`), training/audit scripts (`ml/training/`), evaluation (`ml/evaluation/`), artefacts (`ml/artifacts/`).

### Critical Integration Wiring State (Verified from Source)

While individual layers are cleanly implemented and unit-tested, **four runtime integration seams are currently disconnected or in-memory only**:

1. **Mobile Auth (`app/auth/verify.tsx`) & Orchestrator Online Call (`src/orchestrator/usePaymentOrchestrator.ts`):**
   - `SessionStore` (`src/auth/supabaseAuth.ts`) and `PauseApiClient` (`src/services/apiClient.ts`) are implemented and unit-tested, **but** `app/auth/verify.tsx` is a static shell that does not call Supabase Auth OTP or save a token to `SessionStore`.
   - `usePaymentOrchestrator.ts` instantiates `PauseApiClient` without `getAccessToken`, and calls `getRiskClient().assess(..., { signedIn: opts?.signedIn ?? false })`. Since `amount.tsx` and `fixed-amount.tsx` do not pass `signedIn: true`, normal Pay flows always take the `signed_out_local_only` branch in `RiskAssessmentClient` and run `OFFLINE_RULES` locally instead of hitting FastAPI `/api/v1/risk/assess`.
2. **Mobile Persistence (`src/database/repositories.ts` vs Zustand Stores):**
   - `LocalDatabaseRepositories` (`expo-sqlite`) and `PaymentReducer` (`RESTORE_COOLDOWN`, `RECOVER_PERSISTED_LAUNCHING`) exist and pass unit tests, **but** `usePaymentDraftStore`, `useRequestHistoryStore`, `usePaymentOrchestrator`, and `useOnboardingStore` are purely in-memory Zustand stores not hydrated from or persisted to `LocalDatabaseRepositories`. Process kill loses active cooldowns and local request history.
3. **Backend Runtime Persistence (`services/backend/app/main.py`):**
   - `main.py` attaches in-memory `InMemoryRiskStateStore()` and in-memory `GuardianDomainStore()`, **not** `PostgresGuardianStore` (`guardian_postgres_store.py`) or SQLAlchemy `Assessment`/`idempotency.py` persistence (even though `PostgresGuardianStore` was implemented and verified against real Postgres/Supabase in Task 08).
   - `process_outbox_once` (`outbox_worker.py`) is not triggered automatically when alerts are queued or by a running worker loop.
4. **Mobile Guardian Screens (`app/guardians/*`, `src/services/guardianService.ts`):**
   - `useGuardianStore` hardcodes `connectedToBackend: false`. Screens `43`–`48` and `66` mutate local Zustand state and do not execute HTTP calls against `/api/v1/guardians/*` or subscribe to Supabase Realtime; `pushRegistration.ts` (`requestPushTokenAfterConsent`) is not wired into any screen/store flow yet.

---

## 5. Native Android Capabilities & Platform Matrix

| Signal / Capability | Native Mechanism (`PauseDeviceIntelligenceModule.kt` / `PauseUpiAdapterModule.kt`) | Permission / Config | Unavailable / Denied Behaviour | Verification Status |
|---|---|---|---|---|
| **Cellular call state proxy** | `TelephonyCallback.CallStateListener` (API 31+) / `PhoneStateListener` (API 29–30, ignores number) | Optional `READ_PHONE_STATE` | Returns `null` with `permission_denied` / `unsupported` (`no_telephony_feature`); never coerces to `false` | Kotlin compiled in emulator APK (Task 08); **live telephony state transitions NOT RUN on physical device** |
| **Call duration** | Monotonic `SystemClock.elapsedRealtime()` delta from observed transition | Same as above | Pre-existing off-hook calls return `null` with `availability='stale'`, `reason='preexisting_call_unknown_start'` | JVM logic in `DeviceSignalAggregator.kt`; physical test **NOT RUN** |
| **Recent remote-tool install (48 h)** | Scoped `PackageManager.getPackageInfo` (`firstInstallTime`) across 5 targeted packages | `<queries>` in `withPauseNativeConfig.js` (no `QUERY_ALL_PACKAGES`) | `false` if not installed/visible, `unsupported` on iOS | Compiled in APK; physical test **NOT RUN** |
| **Recent remote-tool usage (30 m) & Comm switches (5 m)** | `UsageStatsManager.queryEvents` aggregated locally across 5 remote + 8 comms packages | Special `OPSTR_GET_USAGE_STATS` (`openUsageAccessSettings`) | Returns `null` with `permission_denied` / `unsupported`; zero raw timeline leaves device | Compiled in APK; physical Usage Access test **NOT RUN** |
| **Active screen sharing / call audio / SMS / contacts upload** | **Excluded from v1 / Never collected** | Forbidden perms verified absent (`test_manifest_privacy.py`) | Explicit `activeScreenSharingSupported=false`, `callAudioSupported=false` | Static manifest test **PASS** |
| **UPI Handler Discovery & Launch** | `PackageManager.queryIntentActivities` (`upi://pay`), `ACTION_VIEW` with `AtomicBoolean` `launchInFlight` CAS | Scoped `<queries>` (chooser + GPay/PhonePe/Paytm/BHIM) | Dry-run by default (`dryRun=true` unless `ownerConfirmed=true`); `canOpenUri` validates scheme/host/package | Compiled in APK; **physical UPI app matrix NOT RUN** |
| **iOS Fallback** | `PauseDeviceIntelligenceModule.swift` & `PauseUpiAdapterModule.swift` stubs | Reduced iOS matrix (`platformCapabilities.ts`) | Returns `unsupported` / `null` for all device/usage/UPI probes | **iOS native build NOT RUN** (Windows host) |

---

## 6. Payment Lifecycle & Guardian Architecture

- **Payment Lifecycle (`paymentReducer.ts`):** Deterministic pure reducer enforces `IDLE → ASSESSING → LOW_READY | MEDIUM_WARNING → PURPOSE_QUESTION → REASSESSING → PURPOSE_RESULT | HIGH_INTERVENTION → COOLING_OFF → FINAL_REVIEW | OFFLINE_LIMITED | CANCELLED`. Meaningful edits increment `revision` and abort in-flight requests. Stale `(attemptId, draftId, revision, draftHash)` or expired (`expires_at <= nowUtcMs`) responses are discarded or routed to `OFFLINE_LIMITED`. `REQUEST_LAUNCH` checks foreground state, atomic `launchedAttemptIds`, expiry, and explicit acknowledgements; demo packages route exclusively to `HANDOFF_DEMO` (Screen 36). `clock.ts` detects wall-clock rollback and boot ID changes (`CLOCK_UNCERTAIN`), never shortening the 300 s cooldown.
- **Guardian Architecture:** Server enforces SHA-256 hashed single-use invite tokens, self-invite (`409`) and duplicate relationship (`409`) checks, hourly invite rate limiting (`429`), strict A/B/C isolation, alert dedup `(sender_id, draft_id, draft_revision, relationship_id, policy_version)`, generic lock-screen outbox payloads (`alert_id` only), bounded exponential backoff, and single atomic sanitized advisory responses (`RECOMMEND_CANCEL` / `LOOKS_OKAY_AFTER_VERIFICATION`).

---

## 7. Product Limitations & Authoritative References

- **Synthetic ML Only:** Model (`rf_d8_l5_t150`) was trained on 10,000 synthetic V1 rows with label-shifted generator assumptions and `history_count=0` anomalies; `receiver_risk_score` is 100% null. Cannot be cited as real-world fraud detection accuracy.
- **Personal UPI P2P & Number Lookup:** Real arbitrary personal UPI Intent acceptance/terms and live mobile-number-to-VPA resolution remain unverified/unavailable; demo adapter (Screen 36) and manual VPA fallback are required.
- **No Production Secrets / Approvals:** `EXPO_ACCESS_TOKEN`, real FCM credentials, production KMS field encryption (SQLite `devPlaintextLabeledProtector` and Postgres `dev_unencrypted:` push token prefix), and Play/regulatory/privacy sign-off are absent.
- **Authoritative Sources:** `GEMINI.md`, `rules.md`, `docs/srs.md`, `docs/design.md`, `docs/architecture.md`, `docs/contracts.md`, `docs/ml_protocol.md`, `docs/decisions.md`, `docs/test_matrix.md`, `docs/traceability.md`, `docs/progress.md`, `docs/PAUSE_Screen_Interactions_and_Flows.md`, `docs/ui-manifest.json`, and `docs/evidence/task-01/`–`task-09/`.
