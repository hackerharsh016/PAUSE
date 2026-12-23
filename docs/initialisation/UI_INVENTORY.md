# PAUSE Safe Pay — Exported Stitch UI Inventory (01–66)

> **Audit date:** 2026-12-23 · **Source root:** `UI/` (8.18 MB, 66 screen directories, 0 ZIP archives).
> **HTML inspection:** Offline static analysis only — **no HTML scripts executed**, **no remote assets fetched**, **no WebView permitted**.
> **Visual PNG/JPG inspection:** Directly viewed **10** reference images (`09`, `11.jpg`, `17`, `24.jpg`, `25`, `27`, `29`, `36`, `47`, `49`). Remaining 56 image files were verified structurally (IHDR/dimensions/hash) and marked `UNVERIFIED` visually pending per-screen porting in Tasks 03/07/08/09.

## 1. Export Summary

| Metric | Verified Count |
|---|---|
| Expected SRS Appendix A screens | 66 (`01`–`66`) |
| Actual screen directories in `UI/` | 66 (`screen_01`–`screen_66`) |
| Complete (`code.html` + `screen.png`) | **64** |
| Partial (`code.html` + `screen.jpg` instead of `screen.png`) | **2** (`11`, `24`) |
| Completely missing (`code.html` and `screen.png` absent) | **0** *(Screen 25 added 2026-12-23)* |
| Duplicate numbering or duplicate SHA-256 hashes | **0** |
| PNG dimensions | `390×884` (54 screens, incl. `25`); taller scrollable frames: `390×887` (`62`), `390×898` (`55`), `390×906` (`59`), `390×919` (`56`), `390×925` (`09`), `390×927` (`34`), `390×942` (`58`), `390×945` (`28`), `390×967` (`63`), `390×1083` (`53`). JPEGs (`11`, `24`): `487×1105`. |
| Leftover placeholder files | `UI/README.md` (still says no full export is present) |

## 2. Design System, Dependencies & Web-to-Native Technical Findings

- **Colours verified in HTML:** Exact match to `docs/design.md` Obsidian Glass (`#091419` ×190, `#C1E7D8` ×130, `#E8B978` ×128, `#071014`, `#597478`, `#102B27`, `#193C42`, `#14272D`, `#20363B`, `#17292E`, `#F4F5EF`, `#B6C8C8`, `#9BAEB1`, `#F2A19A`, `#40282B`, `#392F24`, `#193A34`, `#43595C`, `#BECDCC`, `#1F1F1F`).
- **Fonts referenced (external Google Fonts CDN):** `Manrope` (65 screens incl. `25`), `Roboto` (1 screen: `36` external demo), `Material Symbols Rounded` (66 screens). **Action:** Bundle Manrope + script-aware `Noto Sans Devanagari` locally in `apps/mobile/assets/` (never load from CDN at runtime).
- **Icons:** Exported HTML uses `Material Symbols Rounded` / `Material Icons` (0 Lucide references). SRS §2.2 lists Lucide (`lucide-react-native`). Map icons consistently to licensed vector icons (Lucide or bundled Material Symbols) — decide in Task 03.
- **External scripts & dependencies in HTML (reference only, DO NOT execute):**
  - `https://cdn.tailwindcss.com?plugins=forms,container-queries` (65 screens)
  - `../../prototype.js` (65 screens — file does **not** exist in repo; absent in `25`)
  - Inline Tailwind config `<script>` blocks (65 screens)
  - Inline interactive `<script>` blocks with `addEventListener` (41 screens — incl. `25` 1.8 KB, `52` 6.6 KB, `57` 6.5 KB, `45` 3.7 KB, `12` 3.7 KB, `66` 2.8 KB, `17` 2.8 KB). Zero `fetch()` calls, zero `localStorage` calls, zero `<img>` tags.
- **Illustrative URL strings in HTML:** `https://bit.ly/claim-499-now` (sample text in `screen_54`), `https://...` (input placeholder in `screen_52`).
- **Visual/copy issues spotted in inspected images (SRS supersedes static copy):**
  1. `screen_09_home`: Floating bottom nav bar overlaps the bottom edge of the "Safety tip" card in the PNG; RN must reserve bottom scroll padding. Also `"PAUSE Intelligence active"` must reflect real runtime mode/permissions.
  2. `screen_24_medium_risk_warning`: Copy says `"UPI ID pasted from clipboard"` — **must be changed** to `"UPI ID pasted into PAUSE"` (explicit in-app paste only; no clipboard surveillance per `rules.md` rule 8).
  3. `screen_27_high_risk_intervention`: Hardcoded `91/100` example must be dynamic; ensure "indicator, not probability" phrasing is surfaced clearly in evidence/review.
  4. `screen_49_safety_hub`: Shows `"Background protection: Active"` — must reflect actual P1 service state (disabled/unavailable until implemented and enabled).

## 3. Web-to-Native Mapping Principles

| HTML / CSS Pattern | React Native Target |
|---|---|
| `div` / `section` / `header` / `footer` | `View` / `SafeAreaView` (`react-native-safe-area-context`) |
| `p`, `span`, `h1`–`h3`, `label` | `Text` (with Manrope / Devanagari fallback, `tabular-nums` for amounts) |
| `button`, `a` | `Pressable` (`>=48×48 dp` hit target, 100 ms press feedback, `accessibilityRole`) |
| `input`, `textarea` | `TextInput` (keyboard-safe, Zod + React Hook Form validation) |
| Scrollable lists / feeds | `ScrollView` / `FlatList` (with reserved bottom tab padding) |
| CSS `backdrop-filter: blur(...)` | `expo-blur` `BlurView` (optional; tinted translucent fallback on low-end Android) |
| CSS `linear-gradient` / `radial-gradient` | `expo-linear-gradient` (static obsidian + subtle petrol field) |
| Material Symbols web font | Licensed vector icons (`lucide-react-native` or bundled vector icons) |
| Tailwind classes / inline JS | RN `StyleSheet` + centralised `theme/` tokens + Zustand / state machine |
| Anchor / `prototype.js` navigation | Expo Router (`apps/mobile/app/...`) |

### Reusable Component Inventory Identified
`AppShell` (root tabs 09/40/49/60), `GlassSurface`, `GlassButton`, `FormField`, `PaymentHeader`, `ReceiverCard`, `AmountKeypad`, `ProviderSelector`, `RiskMeter`, `EvidenceRow`, `ReviewSheet`, `CooldownTimer`, `GuardianStatus`, `GuardianAlertCard`, `PurposeOptionList`, `StateView` (empty/loading/error/offline/permission-denied).

## 4. Complete Screen Inventory Table (01–66)

Statuses: `MATCHED` (both `code.html` + `screen.png` present, folder/title align with SRS Appendix A), `PARTIAL` (missing PNG or JPG substituted), `MISSING` (folder empty). Visual inspection column marks the 9 images actually viewed in this session vs `Not viewed`.

| ID | Screen Name | Exported Folder (`UI/...`) | HTML Path | Image Path | SRS ID | Expected Route | Task Owner | Priority | Status | Visual / Notes |
|---|---|---|---|---|---|---|---|---|---|---|
| 01 | Splash | `screen_01_splash` | `code.html` | `screen.png` | 01 | `/splash` | 03 | P0 | MATCHED | 390×884; not visually viewed yet |
| 02 | Welcome & product intro | `screen_02_welcome` | `code.html` | `screen.png` | 02 | `/welcome` | 03 | P0 | MATCHED | 390×884 |
| 03 | Sign in / create PAUSE account | `screen_03_sign_in` | `code.html` | `screen.png` | 03 | `/auth/sign-in` | 03 (infra 02) | P1* | MATCHED | 390×884; inline JS ref; P0 guardian dep |
| 04 | PAUSE verification code | `screen_04_verification_code` | `code.html` | `screen.png` | 04 | `/auth/verify` | 03 (infra 02) | P1* | MATCHED | 390×884; distinguish PAUSE code ≠ bank OTP |
| 05 | Choose language | `screen_05_choose_language` | `code.html` | `screen.png` | 05 | `/onboarding/language` | 03 | P0 | MATCHED | 390×884; EN/HI/MR |
| 06 | Protection permissions onboarding | `screen_06_protection_permissions` | `code.html` | `screen.png` | 06 | `/onboarding/permissions` | 03 / 04 | P0 | MATCHED | 390×884; optional consent only |
| 07 | Limited protection / consent skipped | `screen_07_limited_protection` | `code.html` | `screen.png` | 07 | `/onboarding/limited` | 03 / 04 | P0 | MATCHED | 390×884 |
| 08 | Guardian setup introduction | `screen_08_guardian_setup_intro` | `code.html` | `screen.png` | 08 | `/onboarding/guardian` | 03 / 08 | P0 | MATCHED | 390×884; link later in 08 |
| 09 | Home — payment dashboard (anchor) | `screen_09_home` | `code.html` | `screen.png` | 09 | `/home` | 03 | P0 | MATCHED | **Viewed** (390×925); nav overlaps Safety tip card; dynamic status |
| 10 | QR scanner | `screen_10_qr_scanner` | `code.html` | `screen.png` | 10 | `/pay/scan` | 03 | P0 | MATCHED | 390×884; stop camera on blur |
| 11 | QR invalid / camera unavailable | `screen_11_qr_invalid_camera_unavailable` | `code.html` | `screen.jpg` | 11 | `/pay/scan/error` | 03 | P0 | PARTIAL | **Viewed** (`screen.jpg`, 487×1105); PNG missing |
| 12 | Enter UPI ID | `screen_12_enter_upi_id` | `code.html` | `screen.png` | 12 | `/pay/upi-id` | 03 | P0 | MATCHED | 390×884; inline JS (3.7 KB) ref |
| 13 | Pay using contacts | `screen_13_pay_using_contacts` | `code.html` | `screen.png` | 13 | `/pay/contacts` | 03 | P1 | MATCHED | 390×884; local mapping only |
| 14 | Pay using mobile number | `screen_14_pay_using_mobile_number` | `code.html` | `screen.png` | 14 | `/pay/number` | 03 | P2 | MATCHED | 390×884; unavailable fallback |
| 15 | UPI ID not found / unresolved | `screen_15_upi_id_not_found` | `code.html` | `screen.png` | 15 | `/pay/receiver-unresolved` | 03 | P0 | MATCHED | 390×884 |
| 16 | Review receiver | `screen_16_review_receiver` | `code.html` | `screen.png` | 16 | `/pay/receiver` | 03 | P0 | MATCHED | 390×884; no fake verified tick |
| 17 | Enter payment amount | `screen_17_enter_payment_amount` | `code.html` | `screen.png` | 17 | `/pay/amount` | 03 | P0 | MATCHED | **Viewed** (390×884); inline JS (2.8 KB) ref |
| 18 | Fixed amount / signed request | `screen_18_fixed_amount_request` | `code.html` | `screen.png` | 18 | `/pay/fixed-amount` | 03 | P0 | MATCHED | 390×884; read-only signed URI |
| 19 | Choose payment app | `screen_19_choose_payment_app` | `code.html` | `screen.png` | 19 | `/pay/provider` | 03 | P0 | MATCHED | 390×884; bottom sheet |
| 20 | No compatible payment app | `screen_20_no_compatible_payment_app` | `code.html` | `screen.png` | 20 | `/pay/provider-unavailable` | 03 | P0 | MATCHED | 390×884 |
| 21 | Recent and saved receivers | `screen_21_recent_saved_receivers` | `code.html` | `screen.png` | 21 | `/pay/recent` | 03 | P0 | MATCHED | 390×884 |
| 22 | Assessing payment risk | `screen_22_assessing_payment_risk` | `code.html` | `screen.png` | 22 | `/pay/assessing` | 07 | P0 | MATCHED | 390×884 |
| 23 | Low observed risk / auto handoff | `screen_23_low_risk_handoff` | `code.html` | `screen.png` | 23 | `/pay/low` | 07 | P0 | MATCHED | 390×884; transient single launch |
| 24 | Medium risk warning | `screen_24_medium_risk_warning` | `code.html` | `screen.jpg` | 24 | `/risk/medium` | 07 | P0 | PARTIAL | **Viewed** (`screen.jpg`, 487×1105); PNG missing; fix clipboard copy |
| 25 | Payment-purpose verification | `screen_25_payment_purpose_verification` | `code.html` | `screen.png` | 25 | `/risk/purpose` | 07 | P0 | MATCHED | **Viewed** (390×884, 15,750 B HTML `fcb99ca9678a`, 134,688 B PNG `e8f2261ceed6`); inline JS (1.8 KB) ref; disable CTA until option selected |
| 26 | Purpose result / scam advice | `screen_26_purpose_result` | `code.html` | `screen.png` | 26 | `/risk/purpose-result` | 07 | P0 | MATCHED | 390×884 |
| 27 | High risk intervention | `screen_27_high_risk_intervention` | `code.html` | `screen.png` | 27 | `/risk/high` | 07 | P0 | MATCHED | **Viewed** (390×884); dynamic score/signals |
| 28 | Risk evidence & signal availability | `screen_28_risk_evidence` | `code.html` | `screen.png` | 28 | `/risk/evidence` | 07 / 04 | P0 | MATCHED | 390×945 |
| 29 | Cooling-off countdown | `screen_29_cooling_off_countdown` | `code.html` | `screen.png` | 29 | `/risk/cooling` | 07 | P0 | MATCHED | **Viewed** (390×884); clear "not a hold on bank funds" |
| 30 | Guardian review pending / delivery | `screen_30_guardian_review_pending` | `code.html` | `screen.png` | 30 | `/risk/guardian-pending` | 07 / 08 | P0 | MATCHED | 390×884; real delivery state in 08 |
| 31 | Guardian advises stopping | `screen_31_guardian_advises_stopping` | `code.html` | `screen.png` | 31 | `/risk/guardian-feedback` | 07 / 08 | P0 | MATCHED | 390×884; advisory only |
| 32 | Continue despite risk / final review | `screen_32_continue_despite_risk` | `code.html` | `screen.png` | 32 | `/risk/continue` | 07 | P0 | MATCHED | 390×884 |
| 33 | Payment request cancelled | `screen_33_payment_request_cancelled` | `code.html` | `screen.png` | 33 | `/pay/cancelled` | 07 | P0 | MATCHED | 390×884; terminal pre-handoff |
| 34 | Risk check incomplete / offline | `screen_34_risk_check_incomplete_offline` | `code.html` | `screen.png` | 34 | `/risk/incomplete` | 07 | P0 | MATCHED | 390×927 |
| 35 | Secure handoff transition | `screen_35_secure_handoff_transition` | `code.html` | `screen.png` | 35 | `/pay/handoff` | 07 | P0 | MATCHED | 390×884 |
| 36 | Google Pay external demo | `screen_36_google_pay_external_demo` | `code.html` | `screen.png` | 36 | `/demo/external-google-pay` | 07 | Demo | MATCHED | **Viewed** (390×884); Roboto; labelled illustrative; NO PIN/OTP |
| 37 | Handoff rejected / unsupported | `screen_37_handoff_rejected_unsupported` | `code.html` | `screen.png` | 37 | `/pay/handoff-error` | 07 | P0 | MATCHED | 390×884 |
| 38 | Provider reported success | `screen_38_provider_reported_success` | `code.html` | `screen.png` | 38 | `/pay/outcome-reported` | 07 | P0 | MATCHED | 390×884; unverified label |
| 39 | Outcome unknown / failed / returned | `screen_39_outcome_unknown_failed_returned` | `code.html` | `screen.png` | 39 | `/pay/outcome-unknown` | 07 | P0 | MATCHED | 390×884; no auto-retry |
| 40 | Activity — request history | `screen_40_activity_request_history` | `code.html` | `screen.png` | 40 | `/activity` | 07 | P0 | MATCHED | 390×884; root tab |
| 41 | Payment request details | `screen_41_payment_request_details` | `code.html` | `screen.png` | 41 | `/activity/detail` | 07 | P0 | MATCHED | 390×884 |
| 42 | Activity empty / filter no results | `screen_42_activity_empty_filter_no_results` | `code.html` | `screen.png` | 42 | `/activity/empty` | 07 | P0 | MATCHED | 390×884 |
| 43 | Guardian centre | `screen_43_guardian_centre` | `code.html` | `screen.png` | 43 | `/safety/guardians` | 08 | P0 | MATCHED | 390×884 |
| 44 | Add / invite trusted contact | `screen_44_add_invite_trusted_contact` | `code.html` | `screen.png` | 44 | `/guardian/invite` | 08 | P0 | MATCHED | 390×884 |
| 45 | Invitation pending / verified relation | `screen_45_invitation_pending_verified_relationship` | `code.html` | `screen.png` | 45 | `/guardian/invitation` | 08 | P0 | MATCHED | 390×884; inline JS (3.8 KB) ref |
| 46 | Guardian preferences / policy | `screen_46_guardian_preferences_protection_policy` | `code.html` | `screen.png` | 46 | `/guardian/policy` | 08 | P0 | MATCHED | 390×884 |
| 47 | Guardian incoming alert / review | `screen_47_guardian_incoming_alert` | `code.html` | `screen.png` | 47 | `/guardian/incoming` | 08 | P0 | MATCHED | **Viewed** (390×884); masked VPA; advisory only |
| 48 | Guardian response recorded | `screen_48_guardian_response_recorded` | `code.html` | `screen.png` | 48 | `/guardian/response-sent` | 08 | P0 | MATCHED | 390×884; inline JS (2.8 KB) ref |
| 49 | Safety hub | `screen_49_safety_hub` | `code.html` | `screen.png` | 49 | `/safety` | 09 | P1 | MATCHED | **Viewed** (390×884); root tab; dynamic bg status |
| 50 | Background protection status | `screen_50_background_protection_status` | `code.html` | `screen.png` | 50 | `/safety/protection` | 09 / 04 | P1 | MATCHED | 390×884; optional foreground svc |
| 51 | Device safety & observed signals | `screen_51_device_safety_observed_signals` | `code.html` | `screen.png` | 51 | `/safety/device` | 09 / 04 | P1 | MATCHED | 390×884 |
| 52 | Scam checker input | `screen_52_scam_checker_input` | `code.html` | `screen.png` | 52 | `/safety/check` | 09 | P1 | MATCHED | 390×884; inline JS (6.7 KB) ref |
| 53 | Scam checker result | `screen_53_scam_checker_result` | `code.html` | `screen.png` | 53 | `/safety/check/result` | 09 | P1 | MATCHED | 390×1083 (tall scrollable) |
| 54 | QR / payment-link safety analysis | `screen_54_qr_payment_link_safety_analysis` | `code.html` | `screen.png` | 54 | `/safety/check/qr` | 09 | P1 | MATCHED | 390×884; sample `bit.ly` text only |
| 55 | Scam awareness library | `screen_55_scam_awareness_library` | `code.html` | `screen.png` | 55 | `/safety/learn` | 09 | P1 | MATCHED | 390×898 |
| 56 | Scam awareness article | `screen_56_scam_awareness_article` | `code.html` | `screen.png` | 56 | `/safety/learn/article` | 09 | P1 | MATCHED | 390×919 |
| 57 | Interactive scam practice | `screen_57_interactive_scam_practice` | `code.html` | `screen.png` | 57 | `/safety/practice` | 09 | P2 | MATCHED | 390×884; inline JS (6.5 KB); optional P2 |
| 58 | Emergency assistance | `screen_58_emergency_assistance` | `code.html` | `screen.png` | 58 | `/safety/emergency` | 09 | P0 | MATCHED | 390×942; verify 1930 / cybercrime.gov.in |
| 59 | Incident summary & reporting | `screen_59_incident_summary_reporting_assistance` | `code.html` | `screen.png` | 59 | `/safety/report` | 09 | P1 | MATCHED | 390×906 |
| 60 | Profile | `screen_60_profile` | `code.html` | `screen.png` | 60 | `/profile` | 09 | P0 | MATCHED | 390×884; root tab |
| 61 | Payment preferences | `screen_61_payment_preferences` | `code.html` | `screen.png` | 61 | `/profile/payment-preferences` | 09 | P0 | MATCHED | 390×884 |
| 62 | Language, voice & accessibility | `screen_62_language_voice_accessibility` | `code.html` | `screen.png` | 62 | `/profile/accessibility` | 09 | P0 | MATCHED | 390×887 |
| 63 | Permissions management | `screen_63_permissions_management` | `code.html` | `screen.png` | 63 | `/profile/permissions` | 09 / 04 | P0 | MATCHED | 390×967 |
| 64 | Privacy & data centre | `screen_64_privacy_data_centre` | `code.html` | `screen.png` | 64 | `/profile/privacy` | 09 (infra 02) | P1 | MATCHED | 390×884 |
| 65 | Help, legal & about PAUSE | `screen_65_help_legal_about_pause` | `code.html` | `screen.png` | 65 | `/profile/about` | 09 | P0 | MATCHED | 390×884 |
| 66 | Notifications & alert inbox | `screen_66_notifications_alert_inbox` | `code.html` | `screen.png` | 66 | `/notifications` | 08 / 09 | P1 | MATCHED | 390×884; inline JS (2.8 KB) ref |

\* Note: FR-02 marks PAUSE account sign-in P1 standalone, but it is a **P0 dependency** for the Guardian network.

## 5. Missing / Incomplete Export Actions

- **Screen 25 (`screen_25_payment_purpose_verification`):** **Resolved (2026-12-23).** Owner added `code.html` and `screen.png` (both verified and PNG visually inspected). Commit these new files on `main` (or review before Task 01 branch). In RN (Task 07), ensure `"Review my payment"` stays disabled until an option (including `"Other / Not sure"`) is selected.
- **Screens 11 & 24:** `screen.jpg` exists and renders cleanly (`487×1105`), alongside `code.html`. Safe to use as reference; optionally supply PNGs for uniformity.
- Task 01 will generate the machine-readable `docs/ui-manifest.json` with full SHA-256 hashes and exact dimensions.
