# Task 10 — Validation, Security Audit, Traceability & Android Demo Evidence

> **Date:** 2026-12-24  
> **Branch:** `task/10-validation-release-demo`  
> **Overall Status:** `PARTIAL` (Android dev-client APK built and live-verified on `Pixel_9` API 36 emulator + FastAPI/ML/Postgres 16 RLS verified; physical Android device, live UPI provider matrix, two-device FCM push, TalkBack walkthrough, and macOS/Xcode native iOS build remain `NOT RUN` without hardware/external infra).

---

## 1. Integration Fixes & Hardening Completed in Task 10

| Area | Change Summary | Key Files |
| --- | --- | --- |
| **Crash Recovery & SQLite Persistence** | Added SQLite runtime bridge wrapping `LocalDatabaseRepositories` + `MOBILE_MIGRATIONS` (`pause_local.db` / `pause_demo.db`) so `orchestrator.recovery.v1` and `orchestrator.history_ui.v1` survive app kill/relaunch (`LAUNCHING` -> `OUTCOME_UNKNOWN`; `COOLING_OFF` timer restoration) + `purgeAllLocalData()`. | `apps/mobile/src/database/localStore.ts`, `apps/mobile/src/orchestrator/{historyStore,usePaymentOrchestrator}.ts`, `apps/mobile/app/_layout.tsx` |
| **Auth Bearer Forwarding** | Exposed `getSharedSessionStore()`, `getActiveAccessToken()`, `isSupabaseConfigured()`, `requestSupabaseOtp()`, and `verifySupabaseOtp()` so `PauseApiClient` forwards authenticated tokens across risk, guardian, alert, notification, scam-check, and privacy routes. | `apps/mobile/src/auth/supabaseAuth.ts`, `apps/mobile/app/auth/{sign-in,verify}.tsx`, `apps/mobile/src/stores/onboardingStore.ts` |
| **Post-Cooldown Preflight TTL Refresh** | Added `PREFLIGHT_REFRESHED` reducer action: after 300 s cooldown completes and 120 s assessment TTL expires before handoff, `final-review.tsx` refreshes assessment without resetting completed cooldown on unchanged evidence, while escalating if risk evidence worsens. | `apps/mobile/src/orchestrator/{paymentTypes,paymentReducer,usePaymentOrchestrator}.ts`, `apps/mobile/app/pay/final-review.tsx` |
| **Guardian, Notifications & Privacy Wiring** | Added Zod schemas & typed client methods for guardians, alerts, responses, devices, inbox, privacy export/delete, and online scam check; fixed privacy erase (`app/settings/privacy.tsx`) to revoke server data before wiping local SQLite; removed stale sprint task references from user-facing UI strings (`permissions.tsx`, `guardian.tsx`, `guardian-advice.tsx`, `home.tsx`, `guardianInterface.ts`). | `apps/mobile/src/contracts/schemas.ts`, `apps/mobile/src/services/{apiClient,guardianService}.ts`, `apps/mobile/src/orchestrator/guardianInterface.ts`, `apps/mobile/app/...` |
| **Backend Hardening & OpenAPI Sync** | Added `masked_receiver` support and `Idempotency-Key` conflict check (`409`) on `/api/v1/guardian-alerts`, outbox dispatch scheduling via `BackgroundTasks` when `expo_access_token` is configured, privacy summary/revoke store methods in `guardian_store.py`, updated FastAPI description in `main.py`, and synced `packages/contracts/openapi.json`. | `services/backend/app/{main,guardian_store}.py`, `services/backend/app/schemas/guardian.py`, `services/backend/app/routers/{guardians,safety}.py`, `packages/contracts/openapi.json` |
| **Android Build & Monorepo Metro Fixes** | Fixed Windows 260-char Ninja CMake path failure in CNG config plugin (`CMAKE_OBJECT_PATH_MAX=220` + short `buildStagingDirectory`), ignored `.cxx/`, and added monorepo `apps/mobile/metro.config.js` watching `packages/`. Added Maestro demo YAML flows. | `apps/mobile/plugins/withPauseNativeConfig.js`, `apps/mobile/metro.config.js`, `.gitignore`, `apps/mobile/e2e/*.yaml` |

---

## 2. Exact Command Execution & Verification Results

| Check | Command | Environment | Result |
| --- | --- | --- | --- |
| **OpenAPI schema parity** | `.\.venv\Scripts\python.exe scripts/export_openapi.py --check` | Windows / Python 3.12.8 | **PASS** (exit `0`, schema matches) |
| **Python linter** | `.\.venv\Scripts\ruff.exe check packages/intelligence services/backend ml scripts` | Windows / `.venv` | **PASS** (exit `0`, `All checks passed!`) |
| **Repo & privacy manifest scripts** | `.\.venv\Scripts\python.exe -m unittest discover -s scripts/tests -p "test_*.py" -v` | Windows / Python 3.12.8 | **PASS** (`Ran 10 tests in 1.032s`, `OK`) |
| **Python unit & API suites** | `.\.venv\Scripts\python.exe -m pytest packages/intelligence/tests services/backend/tests ml/tests -v` | Windows / Python 3.12.8 | **PASS (with 2 env-gated skips)** (`30 passed, 2 skipped` when `TEST_DATABASE_URL` unset) |
| **PostgreSQL 16 + Alembic RLS & Guardian Store** | `docker run ... postgres:16-alpine` + `pytest services/backend/tests/test_rls_postgres.py services/backend/tests/test_guardian_postgres.py -v` | Docker 29.10.2 (`postgres:16-alpine`) | **PASS** (`2 passed in 14.98s`) |
| **Mobile ESLint** | `npm run lint` (cwd `apps/mobile`) | Node.js / Windows | **PASS** (exit `0`) |
| **Mobile TypeScript** | `npm run typecheck` (cwd `apps/mobile`) | `tsc --noEmit` | **PASS** (exit `0`) |
| **Mobile Jest suites** | `npm test -- --runInBand` (cwd `apps/mobile`) | Jest / Windows | **PASS** (`11/11` suites, `49/49` tests in `15.232s`) |
| **Expo compatibility & doctor** | `npx expo install --check` & `npx expo-doctor` | Windows / Node | **PASS** (`0` issues, `20/20` Doctor checks) |
| **npm dependency audit** | `npm audit --json` (cwd `apps/mobile`) | npm registry | **REPORTED** (`30` transitive advisories: `23` moderate, `7` high, `0` critical) |
| **ML artifact & policy checksums** | Verified `ml/artifacts/sha256_manifest.json` + `packages/risk-config/risk_policy_v1.json` vs `ml/evaluation/v1/policy_freeze.json` | Python SHA-256 check | **PASS** (`4/4` artifacts match; `pause_model_v1.joblib` = `977d853873da8f91f57aa5b2da9d14d9f3aa48a1d353fb3becb3b55a6c0e05f7`; LF policy hash `1601d7c48d57b563f9f14fd85bfdaec7119b2faff5f93710807941692b517258` matches freeze; CRLF checkout bytes `b4741946509f253204845572c8c4e698fdceb973a41a25d23d58ef35f1d7abde`) |
| **Warm API latency (`n=50`)** | `test_warm_risk_assess_p50_p95_benchmark_under_1500ms` (FastAPI `TestClient`) | Windows / Python 3.12.8 | **PASS** (`min=79.02ms`, `p50=94.11ms`, `p95=117.14ms`, `max=226.87ms`) |
| **Android prebuild & debug APK** | `npx expo prebuild --platform android --no-install` + `.\gradlew.bat assembleDebug "-PreactNativeArchitectures=arm64-v8a,x86_64" --no-daemon` | Gradle / Android SDK | **PASS** (`BUILD SUCCESSFUL in 15m 38s`, `175,603,075` bytes, SHA-256 `0CFFF88F00FC4686ABB8565E8D8FA1DC42E0248DEB69871B443DC2CA4D4519B1`) |
| **Android emulator launch & UI** | `adb install`, Metro (`--host localhost --port 8081`), `uvicorn app.main:app` (`adb reverse`), `Pixel_9` API 36 (`emulator-5554`) | Android API 36 (`sdk_gphone64_x86_64`) | **PASS** (`Performing Streamed Install: Success`, `/ready` `200`, `PID=6503`, `AndroidRuntime:E` empty, captured `screen_02_welcome.png`, `screen_06_permissions.png`, `screen_09_home.png`) |
| **Secret scan (tracked files)** | `git grep` / PowerShell regex scan across tracked repo | Git working tree | **PASS** (`0` hardcoded secrets; `.env` files gitignored) |
| **Physical Android device / iOS build** | Real device (`TelephonyCallback`, `UsageStatsManager`, UPI P2P matrix, 2-device FCM push, TalkBack), Xcode iOS build | Unavailable (`adb devices` had emulator only; Windows host) | **NOT RUN** (honestly documented as release gate) |

---

## 3. Emulator Visual Captures (`docs/evidence/task-10/`)

- `screen_02_welcome.png` (`564,022` bytes) — Welcome screen (`02`) rendered cleanly in Obsidian Glass on `Pixel_9` API 36.
- `screen_06_permissions.png` (`723,503` bytes) — Onboarding Permissions (`06`) rendered cleanly with non-coercive optional Android disclosures and zero internal sprint copy.
- `screen_09_home.png` (`651,777` bytes) — Home Dashboard (`09`) rendered cleanly in `Limited mode · Optional signals off`, empty `Recent receivers`, `Guardian: Local-only mode`, `Safety tip`, and floating Obsidian Glass tab bar.

---

## 4. Traceability Reconciliation (FR / NFR / AT / 66 Screens)

### 66-Screen UI Manifest Coverage (`docs/ui-manifest.json`)
- **Verified live on `Pixel_9` emulator:** `3` screens (`02`, `06`, `09`).
- **Ported native Obsidian Glass routes verified statically (`tsc` / `eslint` / `test_ui_manifest_covers_all_66_screens`):** `63` screens (total `66/66` routes resolved; zero WebView screens).
- **Screens 14 / 36 / 57 honesty:** Screen `14` (`/pay/receiver-unresolved` / number lookup) honestly marks unintegrated mobile-to-VPA resolution unavailable; Screen `36` (`/pay/demo-gpay`) is explicitly labelled **Demo handoff preview** with zero PIN capture; Screen `57` (`/safety/practice`) is an explicit offline simulator.

### Functional Requirements (`FR-01` – `FR-32`)
| IDs | Status | Evidence & Notes |
| --- | --- | --- |
| `FR-01`, `FR-03`, `FR-04`, `FR-05`, `FR-06` | **PASS (unit/emulator); QR camera & TalkBack device NOT RUN** | Tested in `upiUri.test.ts`, `draftStore.test.ts`, `task10Integration.test.ts`, and `Pixel_9` emulator onboarding->Home. |
| `FR-02`, `FR-31` | **PARTIAL** | Supabase Auth OTP UI + `SessionStore` + `/api/v1/privacy/{export,delete}` revocation & local SQLite purge verified in unit/API tests (`test_safety_privacy_api.py`, `task10Integration.test.ts`); live cloud OTP roundtrip pending configured Supabase project credentials during demo. |
| `FR-07`, `FR-08` | **PARTIAL / DEFERRED (`FR-08`)** | Contacts local picker (`FR-07`) supported without bulk upload; authorised mobile-number resolution (`FR-08`, P2) intentionally routes to honest fallback (`/pay/receiver-unresolved`). |
| `FR-09`, `FR-20`, `FR-21`, `FR-22` | **PARTIAL** | Strict draft freeze, single-flight Kotlin `launchInFlight` CAS, SQLite crash recovery (`LAUNCHING` -> `OUTCOME_UNKNOWN`), Demo handoff preview (`36`), and unverified settlement tracking tested in `paymentOrchestrator.test.ts` + `task10Integration.test.ts`. Live provider `ACTION_VIEW` P2P UPI matrix remains `NOT RUN` (no physical device/UPI apps). |
| `FR-10`, `FR-11`, `FR-12`, `FR-13`, `FR-14`, `FR-15`, `FR-18`, `FR-19` | **PASS (synthetic ML + unit/API); physical Telephony/Usage NOT RUN** | Real `ONLINE_HYBRID` FastAPI inference (`pause_model_v1.joblib` + `risk_policy_v1.json` + median/MAD anomaly), golden-parity `OFFLINE_RULES`, 300 s cooldown persistence, and `PREFLIGHT_REFRESHED` TTL handling tested via `pytest` + `jest`. Model trained on **synthetic V1 dataset only**. |
| `FR-16`, `FR-17`, `FR-23`, `FR-32` | **PARTIAL** | Backend A/B/C isolation, Postgres 16 RLS (`test_guardian_postgres.py`), hashed single-use invites, deduped alerts, inbox, and mobile client verified; live two-device Expo/FCM push requires `EXPO_ACCESS_TOKEN` + two physical devices (`NOT RUN`). |
| `FR-24`, `FR-25`, `FR-26`, `FR-27`, `FR-28`, `FR-29`, `FR-30` | **PASS (offline/API/unit); TTS & background foreground service DEFERRED/NOT RUN** | Multilingual copy (`en`/`hi`/`mr`), verified `1930`/`cybercrime.gov.in` guidance (`safetyAndPrivacy.test.ts`), scam checker (`test_safety_privacy_api.py`), and reduced iOS honesty matrix verified. `expo-speech` TTS and continuous Android foreground monitoring remain optional/deferred. |

### Non-Functional & Acceptance Criteria (`NFR-01` – `NFR-12`, `AT-01` – `AT-14`)
- **Automated `PASS`:** `NFR-01` (warm local p95 `117.14ms`), `NFR-03`, `NFR-04` (RLS verified on Postgres 16, JWT/redaction tests), `NFR-05` (idempotency & retry exhaustion), `NFR-08`, `NFR-09`, `NFR-11`, and unit/API portions of `AT-01`–`AT-14`.
- **`PARTIAL` / `NOT RUN` Hardware Gates:** `NFR-02` (foreground UI responsiveness checked on `Pixel_9` API 36; multi-device thermal/battery profiling `NOT RUN`), `NFR-06` / `AT-12` (contrast/48dp tokens enforced; physical TalkBack & 200% font-scale device walkthrough `NOT RUN`), `NFR-07` (`API 36` emulator `PASS`; physical `API 29/31/33/34+` and iOS Xcode build `NOT RUN`), `NFR-10` (artifact checksums & `npm audit` recorded; release keystore signing & 30 transitive npm advisories unresolved), `NFR-12` (UPI provider terms & Play Store sensitive-permission compliance review required prior to distribution).

---

## 5. Security & Threat-Model Review

1. **Secrets & Credentials:** Zero API keys, service-role tokens, or signing keystores committed; `.env` files ignored. No UPI PIN, bank OTP, card CVV, or raw contact directory ever collected or stored.
2. **Android Least Privilege:** `scripts/tests/test_manifest_privacy.py` verifies `AndroidManifest.xml` does **not** declare `SYSTEM_ALERT_WINDOW`, `BIND_ACCESSIBILITY_SERVICE`, `READ_SMS`, `READ_CALL_LOG`, `QUERY_ALL_PACKAGES`, or `MANAGE_EXTERNAL_STORAGE`. Package visibility uses scoped `<queries>` in `app.json`.
3. **Database Isolation & PII Redaction:** `0001_initial_schema_rls.py` enforces RLS across users/guardians/alerts on PostgreSQL 16; `log_redaction` strips VPAs, `upi://` strings, and JWTs; `masked_receiver` sanitizes guardian payloads; generic push bodies omit amounts/VPAs/reasons.
4. **Known Security Gaps Before Production:**
   - Wire `PostgresGuardianStore` & persistent risk-state repository into `services/backend/app/main.py` lifespan (currently defaults to `GuardianDomainStore` / `InMemoryRiskStateStore` in dev runtime).
   - Enable SQLite encryption (SQLCipher) if local drafts require at-rest hardware-backed database encryption beyond Android app sandbox + SecureStore auth tokens.
   - Resolve `30` transitive `npm audit` advisories (`23` moderate, `7` high) via vetted Expo SDK / React Native minor patch upgrades before release.
   - Enforce signed release builds with ProGuard/R8, certificate pinning review, and Play Integrity attestation prior to public Play Store release.
