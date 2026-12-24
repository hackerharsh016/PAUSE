# PAUSE Safe Pay — Release Readiness & Demo Validation Report

**Date:** 2026-12-24  
**Branch:** `task/10-validation-release-demo`  
**Classification:** **READY FOR HACKATHON / ANDROID EMULATOR DEMO** (with explicit physical-device & production production-hardening gates listed below; **NOT** approved for real-money distribution or Play Store production release).

---

## 1. Android Demo Build Artifact

| Property | Value |
| --- | --- |
| Build command | `.\gradlew.bat assembleDebug "-PreactNativeArchitectures=arm64-v8a,x86_64" --no-daemon` |
| Artifact path | `apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk` |
| File size | `175,603,075` bytes |
| SHA-256 | `0CFFF88F00FC4686ABB8565E8D8FA1DC42E0248DEB69871B443DC2CA4D4519B1` |
| Package ID | `com.pause.safepay.dev` (`dev-client` debug build) |
| ABIs included | `arm64-v8a`, `x86_64` |
| Config plugin updates | `apps/mobile/plugins/withPauseNativeConfig.js` (Android CMake `CMAKE_OBJECT_PATH_MAX=220` and short `buildStagingDirectory` to avoid Windows 260-char Ninja path limits) |
| Expo checks | `npx expo install --check` (exit `0`), `npx expo-doctor` (`20/20` checks passed) |

> [!NOTE]
> `app-debug.apk` is an **Expo Development Client** debug APK intended for controlled hackathon demonstrations with Metro (`--host localhost --port 8081`) or a locally bundled dev setup, per `tasks/10_validation_release_demo.md` and `docs/demo_runbook.md`. No release signing keystore (`release.keystore`), EAS cloud build, or Play Store artifact was generated or committed.

---

## 2. Live Emulator & Backend Verification Summary

- **Android Emulator (`Pixel_9`, `emulator-5554`, API 36, `sdk_gphone64_x86_64`):**
  - Clean installation (`Performing Streamed Install: Success`).
  - Launched cleanly against local Metro (`--host localhost --port 8081` over `adb reverse tcp:8081 tcp:8081`) and local FastAPI (`127.0.0.1:8000` over `adb reverse tcp:8000 tcp:8000`).
  - Verified live UI flows across Welcome (`screen_02_welcome.png`), Permissions (`screen_06_permissions.png`), Guardian Onboarding, and Home Dashboard (`screen_09_home.png`) with zero `AndroidRuntime:E` exceptions (`PID=6503`).
- **FastAPI Backend & ML Engine:**
  - `/health` returned HTTP `200` (`pause-backend`, `0.1.0`).
  - `/ready` returned HTTP `200` (`model_loaded: true`, `model_version: "1.0.0-synthetic-v1"`, `policy_version: "1.0.0"`, `mode: "ONLINE_HYBRID"`).
  - Warm `TestClient` `/api/v1/risk/assess` latency (`n=50`): `min=79.02ms`, `p50=94.11ms`, `p95=117.14ms`, `max=226.87ms` (well below NFR-01 <= 300ms warm local budget; cross-device cellular RTT remains external).
  - All 4 artifacts in `ml/artifacts/sha256_manifest.json` match (`pause_model_v1.joblib`: `977d853873da8f91f57aa5b2da9d14d9f3aa48a1d353fb3becb3b55a6c0e05f7`). `packages/risk-config/risk_policy_v1.json` LF-normalized SHA-256 (`1601d7c48d57b563f9f14fd85bfdaec7119b2faff5f93710807941692b517258`) matches `ml/evaluation/v1/policy_freeze.json` (Windows CRLF working-tree bytes hash to `b4741946509f253204845572c8c4e698fdceb973a41a25d23d58ef35f1d7abde`).

> [!WARNING]
> The ML model `1.0.0-synthetic-v1` is trained and evaluated exclusively on **synthetic** transaction and contextual data (`ML data/`). Evaluation metrics must **not** be represented as validated real-world fraud detection efficacy.

---

## 3. Prototype vs. Production Gates (Honest Distinction)

### Verified & Working in This Workspace
1. Local SQLite persistence bridge (`apps/mobile/src/database/localStore.ts`) persisting crash-recoverable payment orchestrator state (`LAUNCHING` -> `OUTCOME_UNKNOWN` on restart; active `COOLING_OFF` timer restoration) and local history + full privacy wipe (`purgeAllLocalData()`).
2. Supabase Auth `SessionStore` token forwarding into `PauseApiClient` (`Authorization: Bearer ...`) across risk assessment, guardian management, alerts, notifications, privacy export/delete, and online scam check (`usePaymentOrchestrator.ts`, `guardianService.ts`, `app/settings/privacy.tsx`).
3. Post-cooldown assessment preflight TTL refresh (`PREFLIGHT_REFRESHED` action in `paymentReducer.ts`) preserving cooldown completion when risk evidence is unchanged and escalating if evidence worsens.
4. Privacy manifest audit (`scripts/tests/test_manifest_privacy.py`: `10/10` pass — no `SYSTEM_ALERT_WINDOW`, `BIND_ACCESSIBILITY_SERVICE`, `READ_SMS`, `READ_CALL_LOG`, `QUERY_ALL_PACKAGES`, or `MANAGE_EXTERNAL_STORAGE`).
5. Static/unit/contract suites across mobile (`eslint`, `tsc`, `jest`), Python (`ruff`, `pytest`, OpenAPI export sync), and security secret scan (`0` committed secrets).

### Dependency & Security Advisories
- `npm audit --json` reported `30` transitive advisories (`23` moderate, `7` high, `0` critical) inside development/framework dependencies without upgrading Expo SDK 55 mid-sprint; see [docs/evidence/task-10/README.md](file:///C:/Projects/PAUSE/docs/evidence/task-10/README.md) for details and production remediation plan.
- Tracked git files contain zero committed secrets (`.env` files remain gitignored).

### External / Unverified Gates (`NOT RUN` Without Physical Hardware or External Infra)
| Gate | Status | Reason / What Is Required Before Production |
| --- | --- | --- |
| Physical Android UPI P2P Intent (`upi://pay`) matrix | **NOT RUN** | No physical Android device with Indian bank-linked GPay/PhonePe/Paytm/BHIM attached (`adb devices` only had `emulator-5554`). Demo handoff adapter (`demoAdapter.ts`) validates state machine safely without moving money. |
| Physical Android live `TelephonyManager` off-hook call & `UsageStatsManager` Usage Access transitions | **NOT RUN** | Emulator lacks live SIM cellular call handoff + interactive third-party app switching; permission-denied / unavailable degradation tested on emulator and unit suites. |
| Two-device live FCM / Expo push notification delivery | **NOT RUN** | Requires `EXPO_ACCESS_TOKEN` / FCM credentials, Firebase project setup, and two physical devices. In-app notification inbox & outbox queuing tested in backend suites. |
| Production Postgres store wiring in FastAPI lifespan | **PARTIAL** | `PostgresGuardianStore` and RLS migrations (`0001_initial_schema_rls.py`) are verified against PostgreSQL 16; however `services/backend/app/main.py` initializes `InMemoryRiskStateStore` & `GuardianDomainStore` unless Supabase/Postgres store wiring is enabled in deployment configuration. |
| Physical TalkBack / Switch Access accessibility walkthrough | **NOT RUN** | Screen elements carry accessibility labels/roles where implemented; physical TalkBack screen-reader audit pending device testing. |
| Native iOS Xcode build & TestFlight validation | **NOT RUN** | Windows host lacks macOS/Xcode toolchain. Reduced iOS capability honesty matrix & Swift stubs (`PauseDeviceIntelligenceModule.swift`, `PauseUpiAdapterModule.swift`) verified statically and via Jest. |
| Signed Release AAB / ProGuard / Play Integrity & Keystore | **DEFERRED** | Out of Task 10 prototype demo scope; required before Play Store distribution. |

---

## 4. Demonstration & Operator Guidance

Follow [docs/demo_runbook.md](file:///C:/Projects/PAUSE/docs/demo_runbook.md) verbatim for repeatable hackathon demonstrations using synthetic test receivers (`demo.merchant@example`) and the explicitly labelled **Demo handoff preview** adapter (`ENABLE_DEMO_UPI_ADAPTER=1` in dev builds).
