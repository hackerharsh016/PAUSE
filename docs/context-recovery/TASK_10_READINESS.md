# PAUSE Safe Pay — Task 10 Readiness Assessment

> **Assessment Date:** 2026-12-24 · **Classification:** **READY FOR TASK 10 WITH KNOWN ISSUES**  
> **Note:** Task 10 has NOT been started or executed in this recovery session.

---

## 1. Git Baseline & Integration Status

- **Current Branch:** `task/10-validation-release-demo` (already created locally at commit `b667de3`, matching `main` and `origin/main`).
- **Merge History:** All 9 preceding task branches (`task/01-bootstrap-feasibility` through `task/09-safety-settings-ios`) are cleanly merged into `main` via PRs `#1`–`#9` (`c022842`..`b667de3`).
- **Working Tree:** Clean (`git diff --stat` and `git diff --cached --stat` empty; `.env` files gitignored).
- **Note for Task 10 Start:** `git switch -c task/10-validation-release-demo` would fail because the branch already exists at `b667de3`; Task 10 can resume directly on `task/10-validation-release-demo` (which is already pointing to `main` `b667de3`) after owner confirmation per `docs/git_workflow.md`.

---

## 2. Development & Build Environment Readiness

| Prerequisite | Observed State | Notes |
|---|---|---|
| `git` / `node` / `npm` | `2.51.1` / `v22.21.0` / `11.7.0` | Ready (`apps/mobile/node_modules` present) |
| `python` / `.venv` | `3.12.8` / `.venv\Scripts\python.exe` present | Use `python` / `.venv\Scripts\python.exe` (avoid WindowsApps `python3` stub) |
| `JAVA_HOME` / JDK | OpenJDK `21.0.10` (Android Studio JBR) | Ready |
| Android SDK / `adb` | `C:\Users\LOQ\AppData\Local\Android\Sdk` / `adb 37.0.0` | Ready; `apps/mobile/android/gradlew.bat` generated |
| Attached Devices / Emulators | **0 attached** (`adb devices` empty) | AVDs (`Pixel_9`, `Medium_Phone_API_36.1`) available locally but not booted |
| Existing APK Artifact | **None currently on disk** (`apps/mobile/android/app/build/outputs/apk` absent) | Task 08 APK was built locally (`102,609,832 B`) before gitignored clean/branch state; Task 10 must rebuild & SHA-256 hash |
| Docker / Supabase CLI | Docker `29.10.2` / Supabase CLI `2.109.1` | Installed; Docker daemon not started/probed in this session |
| iOS Build Tooling | Unavailable (Windows host) | Native iOS build remains `NOT RUN` |

---

## 3. Prioritised Outstanding Issues (P0 / P1 / P2)

### P0 — Release / Demo Blockers & Critical Integration Gaps

1. **Mobile Runtime Disconnected from FastAPI Online Risk & Supabase Auth (`usePaymentOrchestrator.ts`, `auth/verify.tsx`):**
   - `auth/verify.tsx` does not perform real Supabase OTP verification or persist tokens to `SessionStore`.
   - `usePaymentOrchestrator.ts` creates `PauseApiClient` without `getAccessToken` and defaults `signedIn: opts?.signedIn ?? false`, causing every UI Pay tap to fall back to `OFFLINE_RULES` (`signed_out_local_only`) instead of calling `/api/v1/risk/assess` (`ONLINE_HYBRID`).
2. **Backend Runtime Uses In-Memory Stores Instead of Postgres (`services/backend/app/main.py`):**
   - `main.py` instantiates `InMemoryRiskStateStore()` and `GuardianDomainStore()` instead of `PostgresGuardianStore` (`guardian_postgres_store.py`) and DB-backed `Assessment` / `idempotency.py`. Server restart loses all assessments, relationships, and alerts.
   - `safety.py` (`/privacy/export`, `/privacy/delete`) accesses private attributes (`g_store._lock`, `.devices`, `.policies`, `.inbox`) specific to in-memory `GuardianDomainStore`.
3. **Mobile Guardian Screens Disconnected from Backend & Push (`guardianService.ts`, `app/guardians/*`):**
   - `useGuardianStore` hardcodes `connectedToBackend: false`; invite/accept/policy/alert/response screens mutate local Zustand state only; `pushRegistration.ts` is unused.
   - `EXPO_ACCESS_TOKEN` is unset (placeholder in `.env`), and `process_outbox_once` is not wired to run on alert creation or worker loop.
4. **Local SQLite Persistence Disconnected from Payment Orchestrator & History (`historyStore.ts`, `usePaymentOrchestrator.ts`, `paymentDraftStore.ts`):**
   - Cooldown deadlines, `LAUNCHING` crash-recovery state (`RECOVER_PERSISTED_LAUNCHING`), and request history live only in in-memory Zustand stores and are lost on app kill, preventing true on-device verification of AT-08 across process death.
5. **Physical Android Hardware & UPI Matrix `NOT RUN` (`docs/evidence/task-01/feasibility.md`):**
   - Zero physical Android tests run for telephony call-state, Usage Access, two-device FCM guardian flow, or personal UPI `ACTION_VIEW` provider compatibility/terms. Live P2P handoff remains strictly gated to dry-run / Screen 36 demo until physical verification.
6. **External Production Release Gates (`docs/srs.md` §10.3):**
   - Synthetic ML metrics only (masked hybrid recall `0.7583` < `0.80` target; post-purpose FPR `0.2100` > `0.20` target; `hold-ch-05` scored `34` vs `35`; `lr_only` outperformed RF/hybrid on test).
   - No real-world fraud dataset, no UPI provider P2P authorisation/terms, no regulatory/Play Store permission review, and no production signing keys.

### P1 — Important Integration, Security & Quality Gaps

1. **Security — Unencrypted Dev Placeholders in Local Storage & Push Token Column:**
   - `apps/mobile/src/database/repositories.ts` uses `devPlaintextLabeledProtector` (`dev_unencrypted:...`) for `receiver_vpa_protected` and `original_uri_protected`.
   - `services/backend/app/guardian_postgres_store.py` uses `_DEV_TOKEN_PREFIX = "dev_unencrypted:"` for `devices.push_token_encrypted`.
   - Note: `AndroidManifest.xml` already has `android:allowBackup="false"`, which mitigates cloud backup leakage of SQLite.
2. **State Machine / UI Edge Bugs Found During Code Review:**
   - `apps/mobile/app/pay/final-review.tsx` navigates to `/pay/handoff` without checking `cooldown` / assessment expiry (`120 s` TTL < `300 s` cooldown, meaning every 300 s cooldown expires the 120 s assessment before `REQUEST_LAUNCH` unless refreshed via reassessment!).
   - `apps/mobile/app/(tabs)/home.tsx` bell button routes to `/safety` instead of `/notifications`, displays stale `"Task 08"` copy, and shows static empty recent receivers instead of `useRequestHistoryStore`.
   - `apps/mobile/app/pay/cooling-off.tsx` line 82 displays stale `"Guardian alerts unavailable until Task 08 (no alert sent)"`.
   - `services/backend/app/routers/guardians.py` hardcodes `masked_receiver="masked-recipient"` in `create_guardian_alert` and ignores `idempotency_key` (`_ = idempotency_key`).
   - `apps/mobile/app/settings/privacy.tsx` shows an informational `Alert` for deletion instead of calling `/api/v1/privacy/delete`.
3. **Testing & Accessibility Gaps (`AT-12`, Maestro, Kotlin JVM Tests):**
   - `apps/mobile/e2e/` does not exist (no Maestro flows created/executed).
   - No Gradle JVM unit test run for `DeviceSignalAggregator.kt`.
   - No on-device TalkBack, 200% font scaling, Hindi/Marathi wrapping, or side-by-side screenshot parity verification; `docs/ui-manifest.json` still lists all 66 screens as `reference`.
4. **Transitive `npm audit` Advisories & Docs Drift:**
   - 29 transitive npm advisories flagged in Task 03 (`npm audit` needs inspection without blind `--force`).
   - `services/backend/app/main.py` OpenAPI description still says `"guardian and safety endpoints remain honest 501 stubs"`.

### P2 — Deferrable / Non-Blocking for Hackathon Demo

1. **Bundled Typography (`apps/mobile/assets/`):** `Manrope` and `Noto Sans Devanagari` font files are not bundled locally (system Roboto/Noto fallback renders cleanly on Android).
2. **Optional Features Explicitly Deferred:** Continuous Android background foreground service (Screen 50), `expo-speech` TTS playback (Screen 62), mobile-number-to-VPA lookup (`FR-08`, Screen 14), iOS native Xcode build, and Screen 36/57 demo polish.

---

## 4. Verification Commands to Execute in Task 10

> Do not run state-changing or network/build commands during this recovery session; execute these inside Task 10:

```powershell
# 1. Python lint, contract drift & full backend/ML/scripts test suites (repo root)
.venv\Scripts\python.exe scripts/export_openapi.py --check
.venv\Scripts\python.exe -m ruff check services/backend packages/intelligence ml scripts
.venv\Scripts\python.exe -m unittest discover -s scripts/tests -v
.venv\Scripts\python.exe -m pytest packages/intelligence/tests services/backend/tests ml/tests -v

# 2. Real PostgreSQL RLS & Guardian integration tests (local throwaway DB ONLY)
# $env:TEST_DATABASE_URL="postgresql+psycopg://postgres:postgres@127.0.0.1:54322/postgres"
# .venv\Scripts\python.exe -m pytest services/backend/tests/test_rls_postgres.py services/backend/tests/test_guardian_postgres.py -v

# 3. Mobile lint, types, unit tests, doctor & dependency audit (apps/mobile)
Set-Location apps/mobile
npm run lint
npm run typecheck
npm test -- --runInBand
npx expo-doctor
npx expo install --check
npm audit

# 4. Local Android emulator/device build & verification (when device/AVD attached)
adb devices -l
npx expo prebuild --platform android --no-install
# Build debug APK via Gradle or npx expo run:android --device and compute SHA-256 of output APK
```

---

## 5. Recommended Task 10 Execution Priorities

1. **Fix critical P0/P1 wiring regressions (scoped only, no rewrites):**
   - Wire `LocalDatabaseRepositories` hydration/persistence into `usePaymentOrchestrator` and `useRequestHistoryStore` so cooldowns, `LAUNCHING` recovery, and Activity history survive app kill.
   - Fix `final-review.tsx` / `cooling-off.tsx` post-cooldown assessment refresh (`120 s` TTL vs `300 s` cooldown) and remove stale `"Task 08"` strings (`home.tsx` bell → `/notifications`, `cooling-off.tsx`).
   - Wire `SessionStore` + `PauseApiClient` (`getAccessToken`) + Supabase OTP auth flow (or explicit local test-JWT dev toggle if remote Auth keys absent) so `ONLINE_HYBRID` inference runs end-to-end against local FastAPI.
   - Wire `PostgresGuardianStore` conditionally in `services/backend/app/main.py` when `DATABASE_URL` is active, fix `safety.py` store abstraction, and expose `masked_receiver` / idempotency cleanly.
2. **Execute full regression, security & performance sweeps:** Run all Python/Mobile/Postgres RLS/contract checks, secret & dependency scans, warm API p50/p95 timing against local FastAPI, and verify `test.csv` reproducibility without retuning.
3. **Android build, emulator/physical device & demo validation:** Rebuild local Android debug/preview APK (`Pixel_9` / physical phone if connected), record SHA-256, capture redacted key-screen screenshots (`09`, `17`, `24`/`25`, `27`/`28`, `29`, `36`, `47`, `58`, `60`), test TalkBack/font scale/Hindi-Marathi, and author `docs/release_readiness.md`, `docs/demo_runbook.md`, `docs/evidence/task-10/` traceability, and final `docs/progress.md` handoff.
