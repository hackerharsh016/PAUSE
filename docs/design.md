---
version: alpha
name: PAUSE Safe Pay — Obsidian Glass
description: Premium Android payment-initiation and scam-prevention design system. Mobile only.
colors:
  primary: "#C1E7D8"
  on-primary: "#102B27"
  secondary: "#193C42"
  tertiary: "#E8B978"
  neutral: "#091419"
  background: "#091419"
  background-deep: "#071014"
  surface: "#14272D"
  surface-raised: "#20363B"
  surface-sheet: "#17292E"
  on-surface: "#F4F5EF"
  text-secondary: "#B6C8C8"
  text-muted: "#9BAEB1"
  outline: "#597478"
  glass: "rgba(255,255,255,0.07)"
  glass-border: "rgba(216,242,233,0.16)"
  low: "#C1E7D8"
  medium: "#E8B978"
  high: "#F2A19A"
  high-surface: "#40282B"
  medium-surface: "#392F24"
  low-surface: "#193A34"
  disabled: "#43595C"
  on-disabled: "#BBCAC9"
typography:
  display:
    fontFamily: Manrope
    fontSize: 40px
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: -1.2px
  amount:
    fontFamily: Manrope
    fontSize: 48px
    fontWeight: 600
    lineHeight: 1.12
    letterSpacing: -1.5px
    fontFeature: "tnum"
  h1:
    fontFamily: Manrope
    fontSize: 28px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: -0.6px
  h2:
    fontFamily: Manrope
    fontSize: 20px
    fontWeight: 650
    lineHeight: 1.35
  body:
    fontFamily: Manrope
    fontSize: 16px
    fontWeight: 500
    lineHeight: 1.5
  body-small:
    fontFamily: Manrope
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.5
  label:
    fontFamily: Manrope
    fontSize: 13px
    fontWeight: 650
    lineHeight: 1.4
  caption:
    fontFamily: Manrope
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.5
rounded:
  xs: 8px
  sm: 12px
  md: 16px
  lg: 20px
  xl: 24px
  sheet: 28px
  pill: 999px
spacing:
  xxs: 4px
  xs: 8px
  sm: 12px
  md: 16px
  lg: 20px
  xl: 24px
  xxl: 32px
  section: 40px
motion:
  press:
    duration: 100ms
    timingFunction: ease-out
  standard:
    duration: 220ms
    timingFunction: ease-out
  sheet:
    duration: 280ms
    timingFunction: ease-out
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.md}"
    typography: "{typography.body}"
    height: 56px
    padding: 16px
  button-secondary:
    backgroundColor: "{colors.surface-raised}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    height: 52px
    padding: 16px
  button-disabled:
    backgroundColor: "{colors.disabled}"
    textColor: "{colors.on-disabled}"
    rounded: "{rounded.md}"
    height: 56px
  glass-card:
    backgroundColor: "{colors.glass}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.xl}"
    padding: 20px
  input-field:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    height: 56px
    padding: 16px
  risk-low:
    backgroundColor: "{colors.low-surface}"
    textColor: "{colors.low}"
    rounded: "{rounded.lg}"
    padding: 16px
  risk-medium:
    backgroundColor: "{colors.medium-surface}"
    textColor: "{colors.medium}"
    rounded: "{rounded.lg}"
    padding: 16px
  risk-high:
    backgroundColor: "{colors.high-surface}"
    textColor: "{colors.high}"
    rounded: "{rounded.lg}"
    padding: 16px
  bottom-sheet:
    backgroundColor: "{colors.surface-sheet}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.sheet}"
    padding: 20px
  bottom-nav:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.xl}"
    height: 72px
---

## Overview

**Product:** PAUSE Safe Pay. Android-native consumer payment initiation and scam prevention. PAUSE Connect is the institutional SDK/API and is out of scope for this mobile design system.

**Visual concept:** Obsidian Glass — quiet confidence, precision and warm human reassurance. Smoked glass, restrained jade and brushed-metal-like edge highlights; premium private-banking craftsmanship without luxury clichés. The UI is a tool for everyday Indian digital payments, not a promotional landing page or a cybersecurity dashboard. Wordmark `pause.` in lower case; simple pause-bar symbol with no imitation of a bank/provider logo. Tagline: “A moment of intelligence before every payment.”

**Product truth:** PAUSE owns the payment draft and pre-handoff risk review, not the bank account, PIN or settlement. It hands eligible requests to an external UPI app through supported mechanisms. Handoff acceptance for arbitrary personal transfers and live number-to-UPI lookup are not guaranteed. Treat those as capability-gated UI states. Users can decline the advice and continue after the configured review; an external direct payment is outside PAUSE's control. Cooling-off delays handoff, not funds. All example names, amounts, IDs and risk scores are fictional. Do not render a real UPI PIN field anywhere.

**Design deliverables:** native Android mobile frames only, portrait 393 × 852 dp reference, scalable 360–430 dp widths. No desktop/web dashboards, browser chrome, marketing pages, device mockup bezels, presentation canvas or screenshots inside decorative phone frames. Use Android Material 3 semantics with a custom theme. The one external-provider demo frame is explicitly marked as illustrative.

## Colors

- Background is #091419 with a very subtle top-right petrol light field (#193C42 fading into #071014). Single controlled light source, no multicolour mesh or neon.
- Pearl #F4F5EF for high-priority content, #B6C8C8 for secondary, #9BAEB1 for readable metadata. Jade #C1E7D8 is the action and low-risk accent, not wallpaper.
- Semantic colours: low #C1E7D8, medium #E8B978, high #F2A19A, paired with an icon and explicit text. Risk is never communicated by colour alone. Use the high/medium surfaces for critical content, not an all-red screen.
- Glass fill rgba(255,255,255,0.07), border rgba(216,242,233,0.16), stronger solid #597478 for control boundaries where needed. Primary actions use a nearly opaque jade material with a small top highlight; deep ink labels stay clear.
- Verify text contrast over the actual composite background: 4.5:1 for normal text, 3:1 for large text and meaningful UI boundaries. Fall back to opaque surfaces when required. Provide a high-contrast/reduced-transparency preference.

## Typography

Manrope as primary Latin typeface; Roboto fallback on Android. Noto Sans Devanagari for Hindi and Marathi. Use the token scale above; map px to dp/sp by role in native implementation, respect user font scaling. Financial amounts use tabular lining numerals and Indian digit grouping (₹25,000; ₹1,00,000). Use 48sp amount hero, 28sp page title, 20sp section title, 16sp body, 14sp supportive text, 12sp only for non-critical metadata. Do not use tiny labels for warnings or permissions. Sentence case, restrained weight, no wide tracking except short wordmark descriptor. Allow at least 30% expansion for translations; avoid truncating IDs or safety reasons.

## Layout

- 4dp baseline grid, 20dp main gutters (16dp on compact screens), 16dp between related cards, 24–32dp between sections. Minimum 48×48dp touch targets and 8dp separation. Account for system status and gesture navigation insets.
- Four top-level destinations: Home, Activity, Safety, Profile. Floating 72dp glass navigation only on root screens. Hide it during onboarding, recipient selection, payment, QR scanning, emergency, guardian response and external handoff. Never cover content with the floating bar; reserve scroll padding.
- Root home leads with Scan & Pay and send options, not risk analytics. Keep a single primary action per screen; sticky bottom CTA on forms and payment/review steps. Large amounts and exact receiver ID visible above the fold.
- Header: back arrow on child screens, single title and optional one contextual action. Root uses restrained brand/heading and at most one utility icon. Use short content sections, grouped rows rather than cards inside cards, with generous negative space.
- Keyboard and amount keypad respect Android IME and window insets. Numeric amount pad: 3 columns, 56dp minimum row, decimal and delete, large readable digits. No custom PIN keypad. Use native contact picker and system permission panels when applicable; the mockup should distinguish them from PAUSE UI.
- Bottom sheets: 28dp top corners, visible handle, dismiss behavior, scrim, 20dp content padding; use full-screen review for high risk or long explanations. Large text uses scroll, not clipping.

## Elevation & Depth

The glass material is consistent across cards, field wells, navigation, sheets and secondary buttons. It is not a license to make every item transparent. Base blur equivalent 16–24dp for glass over a shared static background, sheet 24–32dp when hardware permits; top edge has a restrained 1dp pale reflection, soft shadow approximately y=8dp blur=24dp opacity=0.18. Max two visible elevation planes plus an active sheet. No nested blur stacks, heavy glow, chromatic aberration, floating glass orbs, noisy texture or decorative shadows on text. On lower-end Android, render precomposited gradients and tinted opaque surfaces rather than expensive live backdrop blur; maintain the same appearance and contrast. Camera scanner background uses an opaque scrim around the viewfinder for safety and legibility.

## Shapes

20–24dp major glass cards, 16dp inputs and buttons, 28dp sheet top corners, 12dp utility controls, circular contact initials and icon buttons. Consistent 1dp outline and 1.75–2dp rounded-line icon stroke (Material Symbols Rounded or equivalent). Keep important action buttons rectangular with soft corners rather than excessive pills. Use a thin linear risk meter with a labelled numeric score; no speedometers, 3D gauges or graphs on the home screen. Scores are risk indicators, not probabilities.

## Motion & Micro-interaction

- 100ms press feedback, 220ms content transitions, 280ms sheet transitions; no looping effects except subtle assessment progress and optional QR scan line. Respect Android reduced-motion settings. No fake progress stages or percentages.
- Payment draft confirmation: show assessment status with no fabricated check result; auto-advance on low risk when permitted, accessible announcement of destination. For medium/high risk, the user must actively review; no auto-advance after warning.
- Cooling-off: timer persists across process recreation; display absolute eligible time plus readable remaining time. Use calm minute/second updates; no urgency animation. Enable continuation when policy permits; user may cancel at any time. Changes to recipient or amount invalidate assessment.
- Alerts deduplicated per draft; show actual delivery/response status, distinguish queued, sent, failed and replied. Guardian response is advisory unless explicitly enabled pre-handoff review policy says otherwise, and cannot release funds itself.

## Voice & Content Strategy

Tone is calm, factual and respectful. Never blame the user or declare fraud without evidence. Use “Possible scam risk,” “Why PAUSE flagged this,” “This receiver is new in your PAUSE history,” “We couldn't check call state,” and “Verify independently before paying.” Never use “100% safe,” “Scammer confirmed,” “Payment protected by bank,” or a guarantee that payment was stopped. Use “Low observed risk” rather than “Safe” for an assessed transaction. Clearly distinguish user-supplied, derived, unverified and authorised evidence, with missing signal states. Family contact receives only consented necessary data and no private messages, full account number, OTP or PIN. App access verification is explicitly a PAUSE code, not a bank OTP; PAUSE never asks for UPI PIN.

Indian English default with Hindi and Marathi support. Voice warnings user-controlled; keep critical content available as text. For the external-provider demo, label the frame “Illustrative external Google Pay handoff — not a live screen” and do not simulate credential collection or imply partnership. Genuine UPI provider confirmation is authoritative only when independently verified through an authorised source; otherwise use “Provider reported success” or “Outcome not verified.”

## Components

- **App bar and bottom nav:** consistent icon style; active tab jade label and indicator, not colour alone; inactive labels muted. Home / Activity / Safety / Profile.
- **Scan action:** premium large glass tile with one QR icon and clear “Scan & Pay” label; secondary routes UPI ID, Contacts, Number, recent receivers. Camera permission requested in context.
- **Receiver row:** initial avatar, name with verification/source label, full UPI ID or masked secondary details; recent receiver status means PAUSE request history, not verified bank history.
- **Payment amount:** large ₹ amount, exact ID and supplied name, optional note, selected provider, accessible keypad, single Pay button. If amount fixed by signed request, read-only amount with reason. Never silently modify a signed URI.
- **Provider picker:** radio rows with installed supported provider labels and availability; no suggestion of partnership. Unavailable provider disabled with explanation; generic chooser where eligible. Remember choice only with user consent.
- **Risk summary:** explicit low/medium/high/incomplete state, score out of 100 (not probability), compact meter, top reasons with observed data provenance, unknown checks separately, primary recommended action and clear secondary alternative.
- **Risk evidence row:** icon, plain-language observation, source/freshness, expandable detail. Do not fabricate network-level receiver evidence or infer active screen sharing from app installation.
- **Purpose verification:** one question at a time, large selectable options, “Not sure” available, no preselected risky answer, reassess on submission.
- **High-risk sheet/full-screen:** opaque-enough smoked material; coral used in alert title/meter only; cancellation is the primary action, continuation clearly visible but subject to cooling-off policy; no cross-app overlay requirement.
- **Cooling-off:** countdown plus eligible time, guardian status, independent verification advice, persistent cancellation, continuation when eligible. No claim of bank transaction hold.
- **Guardian relationship:** verified invited contact, explicit scope, revocation, advisory feedback, consented alert fields, retry and fallback. Recipient can recommend stopping or proceeding after independent verification; never enter another user's credentials.
- **Activity:** timeline of drafts, handoffs, cancellations and reported outcomes; no balance, bank ledger or transfer receipt without authorised verification. Distinguish incomplete vs failure vs cancelled.
- **Awareness and scam checker:** share/paste suspicious content explicitly, show reasons and recommendations rather than absolute verdict; no background surveillance, no automatic link opening. Report flow gives guidance, not official filing unless confirmed.
- **Permissions and degraded states:** explain per signal, optional vs required, revocation, missing signals, offline/local checks, service stopped. No coercive permission screen. Include system settings route only for relevant permissions.
- **System states:** skeleton or calm progress, empty with action, inline validation, retry, offline, provider not supported, outcome unknown, camera denied, contact unresolved and permission unavailable. Buttons pressed, focused, disabled, loading. Never show success before the corresponding operation completes.

## Do's and Don'ts

- DO design one portrait mobile frame per prompt, retaining this visual system and the anchor Home screen. Screen ID, route and component variants should remain consistent.
- DO make Scan & Pay easy, amount/receiver prominent, and security mostly invisible for ordinary low-risk payments. Use short evidence-based warnings, no unnecessary steps.
- DO make all actions and real-world constraints explicit; final payment happens only in supported UPI app. Display fallback paths when handoff or number lookup is not supported.
- DO use high-contrast glass, readable Indian-language typography, TalkBack labels, 48dp targets, keyboard-safe layout, scalable text and reduced-motion options.
- DON'T use generic AI gradients, sci-fi dashboards, stock illustrations, floating 3D coins, excessive cards, fake statistics, decorative risk gauges, fake verified labels, bank account balances, or dark patterns.
- DON'T generate a web/desktop UI, real provider credential UI, payment success claims without verification, or fabricated merchant/payment credentials. No system-wide block claim. No PAUSE Connect screens.
- DON'T make a screenshot of a third-party app look like a PAUSE-owned screen. The single external Google Pay demonstration frame must be labelled as illustrative and have no PIN input.

Design specification reference: https://github.com/google-labs-code/design.md ; prompt workflow: https://discuss.ai.google.dev/t/stitch-prompt-guide/83844 . This file is authored against the published format; import and visual rendering have not been tested in Stitch.
