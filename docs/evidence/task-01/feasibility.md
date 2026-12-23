# Task 01 — UPI Handoff & Native Capability Feasibility Matrix

> **Date:** 2026-12-23 · **Branch:** `task/01-bootstrap-feasibility`
> **Device state verified (`adb devices -l`):** **0 devices / emulators attached.**
> **Policy:** No physical-device capability or provider acceptance is marked `PASS` without physical-device evidence. Live arbitrary personal UPI handoff remains **DISABLED** (safe dry-run / demo adapter active).

## 1. UPI Provider & Flow Compatibility Matrix

Reference: [Google Pay India Android integration](https://developers.google.com/pay/india/api/android/in-app-payments) (merchant-oriented documentation — **not** proof of arbitrary P2P personal-transfer support or permitted third-party terms).

| Provider / Path | Package (Android `<queries>`) | OS | Discovery (`ACTION_VIEW`) | Personal VPA | Static QR | Fixed Amount | Signed Merchant URI | Prefill Receiver & Amount | Rejection / Return Handling | Provider Terms Verified | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Generic Android Chooser | `upi://pay` chooser | Android | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NO | **NOT RUN** (no device) |
| Google Pay | `com.google.android.apps.nbu.paisa.user` | Android | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NO (merchant docs only) | **NOT RUN** (no device) |
| PhonePe | `com.phonepe.app` | Android | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NO | **NOT RUN** (no device) |
| Paytm | `net.one97.paytm` | Android | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NO | **NOT RUN** (no device) |
| BHIM | `in.org.npci.upiapp` | Android | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NO | **NOT RUN** (no device) |
| iOS URL Schemes | Provider-specific schemes | iOS | BLOCKED | BLOCKED | BLOCKED | BLOCKED | BLOCKED | BLOCKED | BLOCKED | NO | **BLOCKED** (Windows host; no Mac/Xcode) |

## 2. Native Device Signal Feasibility Matrix

| Signal / Capability | Platform | Mechanism | Privacy Constraint | Code Skeleton | Physical Device Verification | Status |
|---|---|---|---|---|---|---|
| Cellular call state proxy | Android | `READ_PHONE_STATE` + `TelephonyManager` (Task 04 upgrades to `TelephonyCallback`) | Off-hook may include dialling; **no** phone number, call log, or audio | Ready (`pause-device-intelligence`) | NOT RUN (0 devices) | **NOT RUN** |
| Usage Access (cross-app) | Android | `AppOpsManager.OPSTR_GET_USAGE_STATS` check (Task 04 adds bounded `UsageStatsManager` windows) | Special user-enabled permission; aggregate counts only; **no** raw timeline | Ready (`pause-device-intelligence`) | NOT RUN (0 devices) | **NOT RUN** |
| Targeted remote-tool visibility | Android | Scoped `<queries>` (5 packages: AnyDesk, TeamViewer QuickSupport/Remote, RustDesk, Chrome Remote Desktop) | **NO** `QUERY_ALL_PACKAGES`; installed ≠ active abuse | Ready (`pause-device-intelligence`) | NOT RUN (0 devices) | **NOT RUN** |
| Active screen sharing in other app | Android / iOS | None reliable | Excluded from v1 by SRS §2.3 | Explicitly `false` | N/A | **EXCLUDED (v1)** |
| Cross-app usage / remote tools | iOS | Unsupported by OS sandbox | No invasive workarounds | Stub returns `unsupported` / `null` | BLOCKED (Windows host) | **BLOCKED / UNSUPPORTED** |
| Call state (CallKit) | iOS | Deferred to Task 09 | Unknown if untested | Stub returns `unsupported` / `null` | BLOCKED (Windows host) | **NOT RUN (Task 09)** |

## 3. Manual Physical-Device Test Procedure (Owner-Authorised Only)

When a consenting physical Android device (API 29+) with UPI apps is connected via USB debugging:

1. Verify device: `adb devices -l` (record model, OS/API level, OEM).
2. Build dev client: `cd apps/mobile && npx expo run:android --device`.
3. Open **Intent Lab (Dev Only)** from the bootstrap home screen.
4. Tap **Probe Device Signals** — record platform, API level, permission states, explicit `unavailableReason` for denied `READ_PHONE_STATE` and Usage Access, and targeted remote-tool count (`checked=5`).
5. Tap **Discover UPI Apps** — record actual installed packages and version names (do **not** record personal VPAs or screenshots containing personal accounts).
6. Tap **Validate & Dry-Run URI** with fictional `demo.receiver@example` and `1.00` — confirm redacted log (`pa=[REDACTED]`, `pn=[REDACTED]`, `tn=[REDACTED]`, `am=1.00`, `cu=INR`).
7. *Optional owner-authorised live handoff test (stop before authentication/PIN):* Test one consenting test account per installed provider for personal VPA, static QR, fixed amount, and legitimately obtained signed merchant URI. Record prefill accuracy, rejection behaviour, and cancel/return result. **Never execute a real money transfer.**
8. Update this table with redacted actual results, app versions, and API level before enabling any non-demo adapter in Task 07.

## 4. Current Decision

- **Live arbitrary P2P handoff:** **DISABLED** (`ownerConfirmed` + `devMode` gate in both TS and Kotlin; demo adapter path remains required until physical-device testing and provider terms review pass).
- **Safe fallback:** Task 02–07 proceed cleanly using the typed `PaymentProviderAdapter` boundary, dry-run validation, and isolated labelled demo route (Screen 36).
