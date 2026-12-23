# Task 03 Evidence — Native Obsidian Glass UI, Onboarding & Payment Entry (01–21)

> **Date:** 2026-12-24 · **Branch:** `task/03-native-ui-payment-entry` · **Integration baseline SHA:** `a148f58` (`main`, PR #2 Task 02 merged)

## 1. Screens Implemented (Native React Native — Zero WebView / Zero DOM / Zero Tailwind)

| Range | Routes | Status | Notes |
|---|---|---|---|
| 01–08 | `/splash`, `/welcome`, `/auth/sign-in`, `/auth/verify`, `/onboarding/language`, `/onboarding/permissions`, `/onboarding/limited`, `/onboarding/guardian` | **Implemented (native)** | Optional consent only; PAUSE code visibly distinct from bank OTP; Supabase Auth OTP execution awaits credentials (local-only mode active); Call/Usage collectors wired in Task 04 |
| 09 | `/home` (`(tabs)/home.tsx`) | **Implemented (native)** | Anchor dashboard matching Obsidian Glass PNG; dynamic protection pill (never fake "Active"); reserved bottom scroll padding so tab bar never overlaps Safety tip card |
| 10–11 | `/pay/scan`, `/pay/scan/error` | **Implemented (native)** | Real `expo-camera` QR scanner with strict `parseUpiUri`, stops camera on blur, preserves signed URI byte-for-byte; denied/invalid recovery |
| 12 | `/pay/upi-id` | **Implemented (native)** | React Hook Form (`useWatch`), strict syntax validation, explicit in-app paste heuristic (`receiverIdPasted`) without reading clipboard, honest "not bank identity confirmation" |
| 13–15 | `/pay/contacts`, `/pay/number`, `/pay/receiver-unresolved` | **Implemented (native)** | OS picker on user action (no bulk upload); honest P2 unavailable resolver fallback (never fabricates handles) |
| 16 | `/pay/receiver` | **Implemented (native)** | Source & PAUSE history badge; zero fake green verified tick |
| 17–18 | `/pay/amount`, `/pay/fixed-amount` | **Implemented (native)** | Integer-paise 3-column keypad, Indian INR grouping, read-only signed fixed amount, single-flight draft freeze (`revision` + `frozenSnapshot`); risk assessment & handoff connect in Task 07 |
| 19–20 | `/pay/provider`, `/pay/provider-unavailable` | **Implemented (native)** | Bottom sheet using `pause-upi-adapter.discoverHandlers()`, labelled demo adapter option (`demo.pause.external.gpay`); changing provider increments revision |
| 21 | `/pay/recent` | **Implemented (native)** | Honest empty state (no hardcoded fake financial receivers in live build) |
| 40, 49, 60 | `/activity`, `/safety`, `/profile` | **Honest placeholders** | Root tabs active; full features owned by Tasks 07, 08, 09 |

## 2. Reusable Native Components & Theme

- Tokens: `apps/mobile/src/theme/tokens.ts` (exact Obsidian Glass colours, radii, spacing, tabular numerals, 48 dp touch targets, 56 dp primary CTAs, 72 dp floating tab bar).
- Components: `AppBackground`, `GlassSurface`, `GlassButton`, `ScreenHeader`, `ReceiverCard`, `AmountKeypad`, `ProviderSelector`, `StateView`, `FloatingTabBar`.
- Icons: `lucide-react-native` (ADR-15, matches SRS §2.2; replaces web Material Symbols CDN).
- State: `usePaymentDraftStore` (immutable `revision`, single-flight freeze, typed `InAppInteractionMetrics` hook for Task 04) + `useOnboardingStore`.

## 3. UI Reference Visual Inspection

Directly viewed PNG/JPG references from `UI/` in this task (supplementing the 10 viewed at initialisation): `02`, `06`, `10`, `12`, `16`, `19` (+ previously `09`, `11.jpg`, `17`). Zero HTML scripts executed; zero WebView used.

## 4. Verification Summary

- `npx expo-doctor`: **20/20 checks passed** (`DOCTOR_EXIT=0`)
- `npm run lint`: **0 errors, 0 warnings** (re-run verified)
- `npm run typecheck`: **0 errors** (re-run verified)
- `npm test`: **5/5 suites, 22/22 tests PASS** (incl. `formatInr`, `applyKeypadKey`, `usePaymentDraftStore` revision & double-tap freeze, locked fixed signed amount)
- Physical Android screenshot parity / TalkBack / 200% font scale / Maestro E2E: **NOT RUN** (no authorised device build attached in this turn; ready for Task 04/10 hardware sweep).

## 5. Handoff Interfaces for Task 04 & Task 07

- **Task 04** consumes `usePaymentDraftStore.getState().metrics` (`sessionStartedAtMs`, `amountEntryStartedAtMs`, `amountEditCount`, `receiverEditCount`, `receiverIdPasted`) and `useOnboardingStore.getState().permissions`.
- **Task 07** wires `handlePay()` in `/pay/amount` and `/pay/fixed-amount` to `FeatureSnapshotService` + hybrid risk API + persisted intervention state machine (screens 22–42).
