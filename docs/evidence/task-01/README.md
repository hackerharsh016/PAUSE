# Task 01 Evidence — Repository Bootstrap, Intake & Feasibility

> **Date:** 2026-12-23 · **Branch:** `task/01-bootstrap-feasibility` · **Integration baseline SHA:** `f65bec9` (`main`)

## 1. Environment & Compatibility Versions Verified

| Tool / Package | Verified Version | Notes |
|---|---|---|
| OS | Windows `NT 10.0.26300.0` (PowerShell `5.1`) | Primary dev host |
| `git` | `2.51.1.windows.1` | Clean baseline `f65bec9` |
| `node` / `npm` | `v22.21.0` / `11.7.0` | Single mobile package manager: `npm` |
| `python` | `3.12.8` | Use `python` (not WindowsApps `python3`) |
| `JAVA_HOME` / `java` | OpenJDK `21.0.10` (Android Studio JBR) | `C:\Program Files\Android\Android Studio\jbr` |
| `adb` / Android SDK | `37.0.0` / platforms `34–37.0` | **0 devices / emulators attached** (`adb devices -l` empty) |
| `docker` | `29.10.2, build 57d3ebd` | Daemon check deferred to Task 02 |
| `expo` / `react-native` / `react` | `~58.1.5` / `0.88.2` / `19.3.0` | Verified via `npx expo install --check` & `expo-doctor` |
| `expo-router` / `expo-dev-client` | `~58.1.2` / `~58.0.23` | CNG config plugin `./plugins/withPauseNativeConfig.js` |
| `typescript` / `jest` / `eslint` | `~6.0.3` / `~30.5.2` / `^9.25.0` | Strict TS, `jest-expo@~58.0.18` |

## 2. Commands Executed & Actual Exit Codes

| Command | CWD | Exit Code | Outcome |
|---|---|---|---|
| `git switch -c task/01-bootstrap-feasibility` | repo root | `0` | Branch created from `main` (`f65bec9`) |
| `python scripts/prepare_ml_data.py` | repo root | `0` | Copied & SHA-256 verified 6 files `ML data/` → `ml/data/v1/`; wrote `ml/data/provenance.json` |
| `python scripts/build_ui_manifest.py` | repo root | `0` | Generated `docs/ui-manifest.json` (`66` entries, all `reference`) |
| `python -m unittest discover -s scripts/tests -v` | repo root | `0` | **9/9 PASS** (traversal, abs path, drive/backslash, symlink, overwrite, entry limit, manifest, provenance) |
| `npm install` | `apps/mobile` | `0` | Lockfile pinned cleanly (0 `--legacy-peer-deps`) |
| `npx expo install --check` | `apps/mobile` | `0` | `Dependencies are up to date` |
| `npx expo-doctor` | `apps/mobile` | `0` | **20/20 checks passed** |
| `npm run lint` | `apps/mobile` | `0` | **0 errors, 0 warnings** |
| `npm run typecheck` | `apps/mobile` | `0` | **0 errors** (`tsc --noEmit`) |
| `npm test` | `apps/mobile` | `0` | **2/2 suites, 11/11 tests PASS** |
| `adb devices -l` | repo root | `0` | Empty list (0 devices attached) |
| `npx expo run:android --device` | `apps/mobile` | NOT RUN | **BLOCKED:** no physical Android device or running AVD |
| `npx expo run:ios` | `apps/mobile` | NOT RUN | **BLOCKED:** Windows host (no macOS/Xcode/EAS) |

## 3. Acceptance Test Coverage (Task 01 Slice)

| ID | Status | Evidence |
|---|---|---|
| AT-01 (URI parsing / money bounds) | **PARTIAL (unit PASS; UI/QR in Task 03)** | `apps/mobile/__tests__/upiUri.test.ts` (strict decimal→paise, duplicate params, unsafe scheme/fragment/userinfo, signed preservation, escaping) |
| AT-02 (low-risk handoff / demo gate) | **NOT RUN (dry-run gate unit PASS)** | `evaluateLaunchGate` unit tests; physical provider test pending in `feasibility.md` |
| AT-10 (no handler / package mismatch) | **PARTIAL (unit PASS; device NOT RUN)** | `evaluateLaunchGate` + `createUpiAdapterFallback` tests; Kotlin module skeleton ready |
| AT-11 (redaction / no forbidden perms / safe extract) | **PASS (static/unit)** | `redactUpiUri`/`redactVpa` tests, scoped `<queries>` manifests & plugin, `safe_extract.py` adversarial ZIP tests |

## 4. Known Blockers & Owner Actions

- **No physical Android device attached:** Native Android build, Kotlin compilation, `PauseDeviceIntelligence` probes, and `PauseUpiAdapter` UPI provider matrix remain **NOT RUN** (documented in [feasibility.md](feasibility.md)).
- **Live P2P UPI handoff:** Remains **DISABLED** pending physical-device verification and provider terms review.
- **iOS native build:** **NOT RUN** on Windows (Swift stubs created for Task 09/Mac/EAS).
- **npm audit:** Install reported 25 transitive advisories (20 moderate, 5 high) in dev/CLI tree — do **not** run `npm audit fix --force` blindly; review properly in Task 10 security gate.
- **Next task (Task 02):** Owner reviews/merges `task/01-bootstrap-feasibility` into `main`, verifies Docker Desktop daemon (`docker info`) is running for local Supabase + RLS tests.
