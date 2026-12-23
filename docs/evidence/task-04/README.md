# Task 04 Evidence — Android Native Intelligence & Feature Snapshot

> **Date:** 2026-12-24 · **Branch:** `task/04-android-device-features` · **Integration baseline SHA:** `04292dd` (`main`, PR #3 Task 03 merged)

## 1. Deliverables Implemented

- **Kotlin native module (`apps/mobile/modules/pause-device-intelligence/`):**
  - `DeviceSignalAggregator.kt`: pure JVM aggregation helpers (5 min comm switches, 30 min remote-tool use, 48 h install, monotonic call duration with `null` for preexisting calls, staleness check, versioned tool list `2026-12-v1`).
  - `PauseDeviceIntelligenceModule.kt`: `TelephonyCallback.CallStateListener` (API 31+) + legacy `PhoneStateListener` fallback (API 29–30, ignores phone number!), `UsageStatsManager.queryEvents` bounded aggregation, targeted `PackageManager` checks, `openUsageAccessSettings()`, `startSessionObservation()` / `stopSessionObservation()`, lifecycle cleanup in `OnDestroy`, and `collectSnapshot()`.
  - `PauseDeviceIntelligenceModule.swift`: iOS reduced stub returning explicit `unsupported` / `null` for all methods.
  - `src/index.ts` & `src/PauseDeviceIntelligence.types.ts`: typed `DeviceSignalSnapshot` + safe fallback.
- **`FeatureSnapshotService` (`apps/mobile/src/services/featureSnapshotService.ts`):** exact 20-feature allowlist, robust median/MAD baseline (`>=10` trusted prior requests, excludes demo/cancelled/flagged/duplicates), cold-start `no_history`, clock-rollback non-negative clamping, `purpose` masking, `receiver_id_pasted` applicability, `number_local → saved_contact`, and revision-race discard.
- **Test-only fixtures:** `apps/mobile/src/services/featureFixtures.ts` (never used silently in live builds).
- **UI integration:** `app/onboarding/permissions.tsx` refreshes real `getPermissionStates()` on mount and `AppState` resume, and links Usage Access settings safely.
- **Semantics audit:** [feature_semantics.md](feature_semantics.md) (complete 20-field SRS vs dataset V1 vs Android runtime gap table for Task 05).

## 2. Test Coverage

| Check | Status | Notes |
|---|---|---|
| `npm run lint` (`apps/mobile`) | **PASS** (`0`) | 0 errors, 0 warnings |
| `npm run typecheck` (`apps/mobile`) | **PASS** (`0`) | 0 errors |
| `npm test` (`apps/mobile`) | **PASS** (`0`) | **6/6 suites, 29/29 tests PASS** (exact 20-field allowlist, cold start, denied/iOS `null ≠ false`, stale snapshot, clock rollback, paste applicability, purpose masking, revision race, baseline exclusions) |
| `python -m unittest discover -s scripts/tests -v` | **PASS** (`0`) | **10/10 tests PASS** (incl. comment-stripped forbidden-permission manifest scan) |
| `ruff check scripts/tests/test_manifest_privacy.py` | **PASS** (`0`) | `All checks passed!` |
| Android Gradle / Kotlin compile & physical-device permission test | **NOT RUN** | No authorised USB debugging device run in this turn; Gradle unit test + hardware permission grant/deny/revoke matrix deferred to device session |
| iOS Swift native build | **NOT RUN** | Windows host (no macOS/Xcode/EAS) |

## 3. Privacy & Security Verification

- Automated test verifies zero occurrences of `QUERY_ALL_PACKAGES`, `READ_SMS`, `RECEIVE_SMS`, `READ_CALL_LOG`, `RECORD_AUDIO`, `BIND_ACCESSIBILITY_SERVICE`, or `SYSTEM_ALERT_WINDOW` in both module manifests and `withPauseNativeConfig.js`.
- No raw VPA, URI, contact name, call number, call audio, or cross-app timeline leaves the device.
