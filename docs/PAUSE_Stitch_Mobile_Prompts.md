# PAUSE Safe Pay — Stitch AI Mobile Screen Prompts

**66 mobile design frames** • native Android only • Obsidian Glass • version 1.0

Scope: PAUSE Safe Pay consumer application, including guardian role within the same mobile product. PAUSE Connect is excluded. One labelled external Google Pay demonstration screen is included. P0 = core prototype design; P1 = extended product; P2 = optional roadmap. These priorities are design recommendations, not implementation status.

## How to use in Google Stitch

1. Start a Mobile project at https://stitch.withgoogle.com/. Import the accompanying `design.md` as the project design system (rename to `DESIGN.md` if your workflow expects uppercase).
2. Generate screen 09 Home first and retain it as the visual anchor. Then generate screens one at a time using the prompts below. Keep each new frame in the same project and reference Home or its parent screen. Do not ask Stitch to invent alternate themes.
3. Build the P0 happy path and high-risk demo first, then P1 and P2. Bottom sheets and state variants are independent frames for prototyping, not necessarily separate Android Activities. Stitch can connect the frames; use the route and interaction notes below.
4. The Google Pay frame is illustrative only, not an actual provider integration. Real handoff behavior, P2P support and mobile-number resolution remain feasibility gates. Do not use these designs as evidence that a payment was completed.

## Master project prompt

```text
Design PAUSE Safe Pay, a premium Android-native payment initiation and scam-prevention app for India. Use Obsidian Glass: dark smoked translucent surfaces, subtle petrol light, muted jade, pearl text and Manrope. Users scan UPI QR, enter UPI ID, select saved contact or supported number lookup, enter amount and choose an installed payment provider. When Pay is tapped, PAUSE assesses transaction and available Android signals locally. Low risk hands off without extra interaction; medium asks a contextual question; high shows evidence, cooling-off and opt-in guardian advice. Final payment is always in an existing UPI app. Never collect a UPI PIN, fabricate bank verification or claim to control external payments. Design native mobile only, 393 × 852 dp, consistent Home / Activity / Safety / Profile navigation, Android insets, accessible contrast and 48dp targets. One external Google Pay demo frame only; no web or PAUSE Connect UI. Use imported design.md as source of truth.
```

## Screen inventory

| ID | Screen / state | Priority | Type | Route |
|---|---|---|---|---|
| 01 | Splash | P0 | Screen | /splash |
| 02 | Welcome & product introduction | P0 | Screen | /welcome |
| 03 | Sign in / create PAUSE account | P1 | Screen | /auth/sign-in |
| 04 | PAUSE verification code | P1 | Screen | /auth/verify |
| 05 | Choose language | P0 | Screen | /onboarding/language |
| 06 | Protection permissions onboarding | P0 | Screen | /onboarding/permissions |
| 07 | Limited protection / consent skipped | P1 | Screen | /onboarding/limited |
| 08 | Guardian setup introduction | P1 | Screen | /onboarding/guardian |
| 09 | Home — payment dashboard (anchor) | P0 | Screen | /home |
| 10 | QR scanner | P0 | Screen | /pay/scan |
| 11 | QR invalid / camera unavailable | P0 | State | /pay/scan/error |
| 12 | Enter UPI ID | P0 | Screen | /pay/upi-id |
| 13 | Pay using contacts | P1 | Screen | /pay/contacts |
| 14 | Pay using mobile number | P1 | Screen | /pay/number |
| 15 | UPI ID not found / resolution unavailable | P0 | State | /pay/receiver-unresolved |
| 16 | Review receiver | P0 | Screen | /pay/receiver |
| 17 | Enter payment amount | P0 | Screen | /pay/amount |
| 18 | Fixed amount / signed request | P1 | State | /pay/fixed-amount |
| 19 | Choose payment app | P0 | Bottom sheet | /pay/provider |
| 20 | No compatible payment app | P0 | State | /pay/provider-unavailable |
| 21 | Recent and saved receivers | P1 | Screen | /pay/recent |
| 22 | Assessing payment risk | P0 | State | /pay/assessing |
| 23 | Low observed risk / automatic handoff | P0 | State | /pay/low |
| 24 | Medium risk warning | P0 | Bottom sheet | /risk/medium |
| 25 | Payment-purpose verification | P0 | Screen | /risk/purpose |
| 26 | Purpose result / scam-specific advice | P0 | Screen | /risk/purpose-result |
| 27 | High risk intervention | P0 | Screen | /risk/high |
| 28 | Risk evidence & signal availability | P0 | Screen | /risk/evidence |
| 29 | Cooling-off countdown | P0 | Screen | /risk/cooling |
| 30 | Guardian review pending / alert delivery | P0 | Screen | /risk/guardian-pending |
| 31 | Guardian advises stopping | P0 | State | /risk/guardian-feedback |
| 32 | Continue despite risk / final review | P0 | Screen | /risk/continue |
| 33 | Payment request cancelled | P0 | State | /pay/cancelled |
| 34 | Risk check incomplete / offline | P0 | State | /risk/incomplete |
| 35 | Secure handoff transition | P0 | State | /pay/handoff |
| 36 | Google Pay interaction — external demo | P0 | External demo | /demo/external-google-pay |
| 37 | Handoff rejected / unsupported | P0 | State | /pay/handoff-error |
| 38 | Provider reported success | P1 | State | /pay/outcome-reported |
| 39 | Outcome unknown / failed / returned | P0 | State | /pay/outcome-unknown |
| 40 | Activity — request history | P0 | Screen | /activity |
| 41 | Payment request details | P0 | Screen | /activity/detail |
| 42 | Activity empty / filter no results | P1 | State | /activity/empty |
| 43 | Guardian centre | P0 | Screen | /safety/guardians |
| 44 | Add / invite trusted contact | P0 | Screen | /guardian/invite |
| 45 | Invitation pending / verified relationship | P1 | Screen | /guardian/invitation |
| 46 | Guardian preferences / protection policy | P0 | Screen | /guardian/policy |
| 47 | Guardian incoming alert / review | P0 | Screen | /guardian/incoming |
| 48 | Guardian response recorded | P1 | State | /guardian/response-sent |
| 49 | Safety hub | P0 | Screen | /safety |
| 50 | Background protection status | P1 | Screen | /safety/protection |
| 51 | Device safety & observed signals | P1 | Screen | /safety/device |
| 52 | Scam checker input | P1 | Screen | /safety/check |
| 53 | Scam checker result | P1 | Screen | /safety/check/result |
| 54 | QR / payment-link safety analysis | P1 | Screen | /safety/check/qr |
| 55 | Scam awareness library | P1 | Screen | /safety/learn |
| 56 | Scam awareness article | P1 | Screen | /safety/learn/article |
| 57 | Interactive scam practice | P2 | Screen | /safety/practice |
| 58 | Emergency assistance | P0 | Screen | /safety/emergency |
| 59 | Incident summary & reporting assistance | P1 | Screen | /safety/report |
| 60 | Profile | P0 | Screen | /profile |
| 61 | Payment preferences | P1 | Screen | /profile/payment-preferences |
| 62 | Language, voice & accessibility | P0 | Screen | /profile/accessibility |
| 63 | Permissions management | P0 | Screen | /profile/permissions |
| 64 | Privacy & data centre | P1 | Screen | /profile/privacy |
| 65 | Help, legal & about PAUSE | P1 | Screen | /profile/about |
| 66 | Notifications & alert inbox | P1 | Screen | /notifications |

## Prototype linking map

```text
01 → 02 → 05 → 03/06 → 04/06 → 07/08 → 09
09 → 10/12/13/14/21 → 16 → 17/18 → 19 (optional) → 22
10 → 11 → 10/12; 13/14 → 15 → 16; 19 → 20 if no supported app
22 → 23 → 35 → 36 (external demo) → 38/39
22 → 24 → 25 → 26 → 27/32; 24/27 → 28 → previous screen
27 → 29 → 30 → 31/32 → 35 or 33; 22 → 34 if incomplete
35 → 37 on rejection; 38/39 → 40/41
09/49 → 43 → 44 → 45 → 46; guardian receives 47 → 48
49 → 50/51/52/55/58; 52 → 53/54; 55 → 56 → 57; 58 → 59
60 → 61/62/63/64/65; 09/60 → 66
```

## Recommended first prototype sequence

Generate 09 → 10 → 16 → 17 → 19 → 22 → 23 → 35 → 36 → 39 for normal payment, then 24 → 25 → 26 → 27 → 28 → 29 → 30 → 47 → 48 → 31 → 33 or 32. Include 37, 15 and 34 to demonstrate failure handling. All amounts, IDs and scores are illustrative; no live transaction is represented.


## Onboarding and consent (01–08)

### 01. Splash
**Priority:** P0 · **Type:** Screen · **Route:** `/splash`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 01 — Splash. Center the custom two-bar pause symbol and lowercase pause. wordmark on an obsidian background with a single restrained petrol reflection. Place SAFE PAY in small spaced lettering and the tagline “A moment of intelligence before every payment.” below. No illustration, bank logos, fake loading percentage or marketing carousel. The only motion is a brief soft fade; preserve Android system insets.

Interaction and state: Auto-advance to Welcome for new users or Home for returning users; do not show a button.
```

### 02. Welcome & product introduction
**Priority:** P0 · **Type:** Screen · **Route:** `/welcome`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 02 — Welcome & product introduction. Use a large editorial heading “Pay with confidence.” and a shallow smoked-glass visual showing an abstract payment request passing through a tiny pause-bar symbol to an external payment app. Three concise benefit rows: Check before paying, Understand suspicious requests, Keep someone you trust informed. Footer says “PAUSE does not hold money or ask for your UPI PIN.”

Interaction and state: Sticky jade “Get started” button and understated “I already have an account” action; lead to language or sign-in. Avoid a multi-card marketing page.
```

### 03. Sign in / create PAUSE account
**Priority:** P1 · **Type:** Screen · **Route:** `/auth/sign-in`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 03 — Sign in / create PAUSE account. Title “Your PAUSE account”. Single Indian +91 mobile-number field with country code and ten-digit placeholder; explain account is for syncing guardian alerts, not bank registration. Provide an optional “Use locally without an account” path if local-only mode is supported. Display terms/privacy links below the CTA. Use one glass field and Android numeric keyboard.

Interaction and state: “Send PAUSE code” goes to 04; show inline invalid-number and network failure states. Never request banking credentials.
```

### 04. PAUSE verification code
**Priority:** P1 · **Type:** Screen · **Route:** `/auth/verify`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 04 — PAUSE verification code. Show “Verify your PAUSE account” and masked number +91 •••••• 1234, six accessible code slots as one semantic input, resend countdown and Edit number link. Explicit helper “This is a PAUSE sign-in code, not a bank OTP or UPI PIN.” Keep glass field wells restrained and the keyboard visible.

Interaction and state: Verify leads to permissions or Home; invalid/expired code and resend loading shown inline. No bank logos, account linking, or PIN prompt.
```

### 05. Choose language
**Priority:** P0 · **Type:** Screen · **Route:** `/onboarding/language`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 05 — Choose language. Header “Choose your language”. Three large frosted radio rows: English, हिन्दी, मराठी, with native script and a readable example of the same safety message. Selected row uses jade outline and check. Explain language can change later; no flags or decorative illustrations.

Interaction and state: Continue to the consent overview. No forced English; support native scripts and larger text.
```

### 06. Protection permissions onboarding
**Priority:** P0 · **Type:** Screen · **Route:** `/onboarding/permissions`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 06 — Protection permissions onboarding. Title “Protection, on your terms”. Show grouped glass rows for camera (QR only, ask when used), notifications (warnings), call state (optional), app usage access (optional) and contacts (optional, ask when selected). Each has purpose, status and an explicit enable action. Add note “We never read call audio, UPI PINs or private app screens.” Distinguish Android system settings from app UI.

Interaction and state: Continue even with optional signals denied; “Manage later” remains visible. Only request permissions in context; show system dialog separately in implementation.
```

### 07. Limited protection / consent skipped
**Priority:** P1 · **Type:** Screen · **Route:** `/onboarding/limited`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 07 — Limited protection / consent skipped. A quiet amber status strip “Some checks are unavailable.” Show enabled transaction checks and missing call/app usage signals with neutral “Not available” labels. Explain that low observed risk is not a guarantee and QR/UPI ID analysis still works. No intimidating warning or disabled app when optional consent is denied.

Interaction and state: Primary “Continue to PAUSE”, secondary “Review permissions”; link to 63. Do not force permission grants.
```

### 08. Guardian setup introduction
**Priority:** P1 · **Type:** Screen · **Route:** `/onboarding/guardian`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 08 — Guardian setup introduction. Headline “A second opinion when it matters.” Minimal abstract pair of contact initials with a fine connection line inside one glass panel. Explain opt-in high-risk alerts, advisory family feedback and revocable consent. State family cannot access the bank account or authorise the transfer. Show a short preview of the alert fields.

Interaction and state: “Add trusted contact” opens 44; “Not now” goes to Home. No pre-enabled sharing.
```


## Payment initiation and provider selection (09–21)

### 09. Home — payment dashboard (anchor)
**Priority:** P0 · **Type:** Screen · **Route:** `/home`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 09 — Home — payment dashboard (anchor). Design the flagship screen: top left pause. wordmark, top right notification icon with subtle unread dot and profile initial. Compact protection status, a large asymmetric smoked-glass Scan & Pay tile with jade QR icon, then four equal touch targets UPI ID, Contacts, Number, Recent. Recent receivers show initials and names (Amit, Aai, Rahul) with horizontal scroll. One guardian status row and one contextual safety tip, no balance or fake statistics. Floating four-tab glass nav Home/Activity/Safety/Profile, Home active.

Interaction and state: Scan & Pay→10; UPI ID→12; Contacts→13; Number→14; Recent→21; guardian→43; notifications→66. Main action must fit above fold on compact phones.
```

### 10. QR scanner
**Priority:** P0 · **Type:** Screen · **Route:** `/pay/scan`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 10 — QR scanner. Full-screen native camera experience with dim scrim, centered square 240–260dp scan frame, four precise jade corner brackets, small instruction “Place a UPI QR inside the frame”. Top back and torch icon; bottom glass controls “Choose from gallery” and “Enter UPI ID instead”. No simulated live personal data, no distracting animations.

Interaction and state: On successful parse go to 16; invalid/unsupported QR or camera denied→11. Use gallery photo picker, never request full media library access by default.
```

### 11. QR invalid / camera unavailable
**Priority:** P0 · **Type:** State · **Route:** `/pay/scan/error`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 11 — QR invalid / camera unavailable. Retain scanner context with an anchored glass sheet. Use example state “This QR isn't a supported UPI payment request.” Show a simple icon, safe explanation, and that no payment has started. Secondary variant camera access denied uses distinct copy, “Allow camera access to scan, or enter a UPI ID.” Distinguish unsupported QR from verified fraud.

Interaction and state: Primary “Try again” (or “Open settings” for camera denied), secondary “Enter UPI ID”. Keep cancellation visible; no auto-open decoded URLs.
```

### 12. Enter UPI ID
**Priority:** P0 · **Type:** Screen · **Route:** `/pay/upi-id`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 12 — Enter UPI ID. Title “Pay to UPI ID”. Prominent single frosted input `rahul@example` with @ prefix icon, paste action only on explicit tap and short format guidance. Below show saved receivers in a compact list, no fabricated bank verification. Inline label “Format looks valid” is not identity confirmation. Example invalid format has neutral inline error.

Interaction and state: “Continue” enabled only for valid format leads to 16. Support paste, edit and clear; explain recipient identity confirmed in payment app.
```

### 13. Pay using contacts
**Priority:** P1 · **Type:** Screen · **Route:** `/pay/contacts`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 13 — Pay using contacts. Header and search field, top “Saved UPI contacts” with mapped name/ID rows and “Device contacts” section from user-approved selection. Alphabetical initial avatars and phone numbers masked where appropriate. Mapped contacts show a small “Saved by you” label; unmapped contacts show “UPI ID needed”. Keep list flat with subtle separators rather than card grid.

Interaction and state: Select mapped contact→16; unmapped→15. Offer “Choose contact” via Android picker, permission-denied fallback to manual UPI ID. No upload of address book.
```

### 14. Pay using mobile number
**Priority:** P1 · **Type:** Screen · **Route:** `/pay/number`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 14 — Pay using mobile number. Native-style number entry screen with +91 code, large grouped digits, accessible three-column dial pad, optional “Choose from contacts” action and short description of available lookup. If authorised resolver not connected, CTA reads “Find saved UPI ID”, not “Verify bank account”. Keep the input and keyboard on one calm glass plane.

Interaction and state: Lookup locally or via authorised resolver if configured; match→16; no match/feature unavailable→15. Never invent ID by adding a bank suffix.
```

### 15. UPI ID not found / resolution unavailable
**Priority:** P0 · **Type:** State · **Route:** `/pay/receiver-unresolved`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 15 — UPI ID not found / resolution unavailable. Show chosen contact initial, masked mobile number, a clear “UPI ID needed” headline and “We couldn't find a saved UPI ID for this contact.” Provide a glass field to enter the exact ID, small help text to ask recipient or scan their QR. Distinguish temporary resolver failure from no saved mapping.

Interaction and state: “Use UPI ID” leads to 16 after validation; “Scan QR”→10; Back returns to contact/number. Only save mapping on explicit consent.
```

### 16. Review receiver
**Priority:** P0 · **Type:** Screen · **Route:** `/pay/receiver`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 16 — Review receiver. Center initial avatar, supplied name “Rahul” and full `rahul@example` ID. A neutral source label “Entered by you” or “From scanned QR”, and clear “Confirm the actual recipient name in your UPI app.” A low-emphasis row shows whether receiver is new or saved in PAUSE request history. Optional “Save receiver” unchecked control.

Interaction and state: Primary “Enter amount”→17, or 18 for a fixed signed request. Secondary “Change receiver”. No fake green verified tick; only display verified name with authorised source.
```

### 17. Enter payment amount
**Priority:** P0 · **Type:** Screen · **Route:** `/pay/amount`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 17 — Enter payment amount. Hero amount ₹25,000 in tabular 48sp, receiver initial/name and exact UPI ID visible above. Optional note field, selected payment provider row (Google Pay example) with change affordance. Custom 3×4 glass amount keypad with digits, decimal and delete, not a PIN keypad. Sticky jade “Pay ₹25,000” CTA and subtle “Risk check runs before handoff.”

Interaction and state: Tap Pay freezes draft→22. Provider row→19; receiver edit invalidates existing assessment. Invalid/zero amount shows inline error and disabled CTA.
```

### 18. Fixed amount / signed request
**Priority:** P1 · **Type:** State · **Route:** `/pay/fixed-amount`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 18 — Fixed amount / signed request. Use same amount screen layout with read-only ₹1,499.00, payee ID and source “Amount supplied by payment request”. Show small lock icon meaning amount fixed, not recipient verified. Display optional transaction note only if safe to surface. No numeric keypad; one glass explanatory panel says signed request cannot be modified in PAUSE.

Interaction and state: Choose provider→19, Pay→22; change amount unavailable; cancel or scan another request. Preserve original URI and required fields/signatures.
```

### 19. Choose payment app
**Priority:** P0 · **Type:** Bottom sheet · **Route:** `/pay/provider`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 19 — Choose payment app. Create a 28dp-top-radius smoked glass sheet over dimmed amount page. Title “Choose how to pay”. Radio list of installed compatible apps: Google Pay, PhonePe, Paytm, BHIM (example). Show only supported/available options, clear selected row, optional unchecked “Remember my choice”. Native app names, no implied partnership; use authorised app icons or neutral placeholders.

Interaction and state: “Use selected app” returns to 17/18; generic Android chooser option only if available. Unavailable row has reason; no preselected unsupported provider.
```

### 20. No compatible payment app
**Priority:** P0 · **Type:** State · **Route:** `/pay/provider-unavailable`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 20 — No compatible payment app. Small glass status card “No compatible UPI app found”. Explain payment cannot be handed off on this device and no money has moved. Show retry and choose another installed app if one exists; optionally link to official app store listings rather than unverified APKs. Receiver and amount remain in a compact summary.

Interaction and state: “Check again” refreshes discovery; “Save draft” returns to Activity or Home. No fake provider launch.
```

### 21. Recent and saved receivers
**Priority:** P1 · **Type:** Screen · **Route:** `/pay/recent`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 21 — Recent and saved receivers. Title “Receivers”; search, two understated segmented tabs Recent and Saved. Compact rows with initial, alias, full UPI ID, last PAUSE request date, and source label. Long-press or overflow opens rename/remove options; no verified-payment claim from request history. Empty state explains how to save a receiver.

Interaction and state: Tap row→16, “Add UPI ID”→12. Saved receiver edits require new risk assessment. No bank-contact syncing unless authorised.
```


## Risk assessment and intervention (22–34)

### 22. Assessing payment risk
**Priority:** P0 · **Type:** State · **Route:** `/pay/assessing`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 22 — Assessing payment risk. A clean brief transition with frozen receiver ID and ₹25,000 at top and a small indeterminate progress ring around the pause mark. Copy “Checking payment context…” and “Assessing available signals”. One calm glass panel, no fake percentages, fake checkmark sequence, animated charts or unnecessary wait. Include accessible status announcement.

Interaction and state: Auto-advance based on real result: low→23, medium→24, high→27, incomplete→34. Cancel returns to draft before launch; do not invent a score.
```

### 23. Low observed risk / automatic handoff
**Priority:** P0 · **Type:** State · **Route:** `/pay/low`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 23 — Low observed risk / automatic handoff. A minimal transient screen “Low observed risk” with jade outlined check, score 08/100 labelled indicator (illustrative), amount ₹250 and receiver summary. Copy “Opening Google Pay…” and subtle “Verify recipient before confirming.” Do not require an extra tap solely to confirm low risk; keep low-confidence and missing signals separate.

Interaction and state: Automatically hand off when eligible→35; back cancels if launch has not happened. If required context missing→34 instead. No “100% safe” claim.
```

### 24. Medium risk warning
**Priority:** P0 · **Type:** Bottom sheet · **Route:** `/risk/medium`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 24 — Medium risk warning. Glass sheet over dimmed payment draft, amber thin left accent. Header “Let's check this payment” with “Medium risk · 52/100”. Show ₹15,000, full new UPI ID, two or three concrete reasons: unfamiliar receiver in PAUSE, unusual amount relative to available history, copied ID. Distinguish an observation from fraud proof. Short independent verification advice.

Interaction and state: Primary “Answer safety question”→25; secondary “Cancel request”→33. Expand “Why flagged?”→28. Reassess after answer, do not automatically escalate from colour alone.
```

### 25. Payment-purpose verification
**Priority:** P0 · **Type:** Screen · **Route:** `/risk/purpose`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 25 — Payment-purpose verification. Title “What is this payment for?” one question at a time, context line with amount and receiver. Large selectable rows Personal transfer, Goods or services, Job or loan fee, Prize or refund, Investment, Other / Not sure. Show neutral unselected state and focused radio. Copy “Your answer helps us identify common scam patterns.” No judgemental wording.

Interaction and state: “Review my payment” triggers reassessment→26. Back/cancel allowed; answer options may adapt to detected risk. If “Not sure”, retain uncertainty rather than mark safe.
```

### 26. Purpose result / scam-specific advice
**Priority:** P0 · **Type:** Screen · **Route:** `/risk/purpose-result`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 26 — Purpose result / scam-specific advice. Example: “Paying a fee to claim a prize?” Header with amber/coral according to reassessed score; explain advance-fee pattern in two short factual lines. Show answer “Prize or refund” and observed payment context as evidence. Include “Verify the offer through an official channel.” Present revised risk label and illustrative 82/100 meter.

Interaction and state: If high, “Review high-risk request”→27; medium path returns to review or 32 as permitted. “Cancel request”→33. Never assert the recipient is a confirmed criminal.
```

### 27. High risk intervention
**Priority:** P0 · **Type:** Screen · **Route:** `/risk/high`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 27 — High risk intervention. Flagship high-risk screen: headline “Pause before you pay”, explicit High risk · 91/100, large ₹80,000 and exact receiver ID, slim coral meter. Three evidence rows with source labels: active cellular call, unusual amount against available baseline, new receiver; additional available signals in 28. State “No payment has been sent.” One strong recommended Cancel action and a clear review/continue path, no alarmist full-red styling.

Interaction and state: “Cancel payment request”→33; “Start safety review”→29; evidence→28. Alert family according to configured policy, not on every screen revisit.
```

### 28. Risk evidence & signal availability
**Priority:** P0 · **Type:** Screen · **Route:** `/risk/evidence`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 28 — Risk evidence & signal availability. Title “Why PAUSE flagged this”. Group observed evidence, derived indicators and unavailable checks. Example rows: Cellular call active (Android, just now); amount 12× available baseline (derived); first request to this UPI ID (local history); screen-sharing state unavailable. Show score, model/rule version and explanatory footer “Score is not fraud probability.” Use expandable rows and source/freshness chips only where meaningful.

Interaction and state: Back to originating medium/high review. No invented receiver reports, exact call numbers, real message contents or claims that installed remote app is active.
```

### 29. Cooling-off countdown
**Priority:** P0 · **Type:** Screen · **Route:** `/risk/cooling`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 29 — Cooling-off countdown. Center large 04:59 timer and “A moment to verify”. State explicitly “PAUSE has not opened the UPI app.” Show eligible time, ₹80,000 and recipient, one advice card “End the call and verify independently”, guardian alert status if enabled. Primary “Cancel request”; Continue visibly disabled until configured review conditions met, with reason. Calm glass, no pulsing or urgency animation.

Interaction and state: Timer persists across recreation. When eligible→30 or 32 as policy dictates; guardian status updated in place. Always allow cancellation. Not a hold on funds.
```

### 30. Guardian review pending / alert delivery
**Priority:** P0 · **Type:** Screen · **Route:** `/risk/guardian-pending`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 30 — Guardian review pending / alert delivery. Show contact initial “Aai”, relationship and alert timeline “Queued / Sent / Replied” with actual current state, current cooldown and message “Ask someone you trust before proceeding.” Show call trusted contact and optional resend only when permitted. Display failed delivery variant separately from no response, and no assumption of approval.

Interaction and state: Guardian response→31 or 32; no response follows configured timeout/advisory policy; cancel→33. Never allow contact to execute transfer.
```

### 31. Guardian advises stopping
**Priority:** P0 · **Type:** State · **Route:** `/risk/guardian-feedback`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 31 — Guardian advises stopping. Use focused coral-tinted glass review with guardian avatar, “Aai recommends cancelling” and optional short note “Please call me before paying.” Keep amount, receiver, risk reasons and timer visible. Explain feedback is advice, not bank rejection. Show “Call Aai” secondary action.

Interaction and state: Primary “Cancel request”→33, visible “Review options”→32 subject to cooldown/policy. Variant guardian recommends proceeding still requires user's independent decision and does not mark transaction safe.
```

### 32. Continue despite risk / final review
**Priority:** P0 · **Type:** Screen · **Route:** `/risk/continue`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 32 — Continue despite risk / final review. After eligible cooling-off, show exact amount and UPI ID in high contrast, warning “Risk remains elevated”, top reasons and guardian response if available. Explicit “PAUSE cannot verify this recipient or control the payment after handoff.” Clearly labelled recommended cancellation plus secondary “I understand — continue to Google Pay”. No prechecked consent, hidden button or manipulative dark pattern.

Interaction and state: Continue launches→35 only when policy permits; edit receiver/amount returns to draft and re-assesses; Cancel→33. User may independently leave PAUSE without app blocking.
```

### 33. Payment request cancelled
**Priority:** P0 · **Type:** State · **Route:** `/pay/cancelled`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 33 — Payment request cancelled. Quiet confirmation “Payment request cancelled” with simple jade check/pause mark. State “PAUSE did not hand this request to a UPI app” for pre-handoff cancellation only; distinguish from provider cancellation later. Show amount, recipient and optional reason “Possible scam” as a request record, not money saved. Optional report action.

Interaction and state: Primary “Back to home”; secondary “Report suspicious request”→59 or Safety. No confetti or claimed financial loss avoided.
```

### 34. Risk check incomplete / offline
**Priority:** P0 · **Type:** State · **Route:** `/risk/incomplete`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 34 — Risk check incomplete / offline. Neutral amber card “Some checks couldn't run” with list of unavailable network reputation or denied call state, and locally available amount/recipient checks. Explain offline assessment can still run, missing signals do not mean safe. If engine unavailable, clearly say no assessment completed and do not show a numerical score.

Interaction and state: “Retry check”→22; “Review available checks”→28; allow clearly labelled unassessed continuation only if chosen policy permits; cancellation always available. Show offline banner without false success.
```


## External handoff and outcomes (35–39)

### 35. Secure handoff transition
**Priority:** P0 · **Type:** State · **Route:** `/pay/handoff`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 35 — Secure handoff transition. Minimal PAUSE screen with pause mark, arrow to Google Pay name, exact recipient ID and amount. Copy “Opening your payment app” and “Confirm receiver and amount there before paying. PAUSE never asks for your UPI PIN.” Use a compact glass transition with progress only during actual launch.

Interaction and state: Launch external provider; if it fails→37. Return to outcome state→38/39; no auto-relaunch or duplicate transfer.
```

### 36. Google Pay interaction — external demo
**Priority:** P0 · **Type:** External demo · **Route:** `/demo/external-google-pay`

Copy this prompt into Stitch:

```text
Design exactly one portrait Android mobile UI demonstration frame (393 × 852 dp). This is the sole external-provider exception to the PAUSE Obsidian Glass design. It is a clearly labelled conceptual external Google Pay review, not a live screenshot or an impersonation of PAUSE. Use readable native Android spacing, accessible contrast, no device mockup and no web layout. Do not render a PIN or OTP entry field.

Screen 36 — Google Pay interaction — external demo. Generate ONE portrait mobile demonstration frame of a conceptual Google Pay confirmation interface, visually separate from PAUSE. Use a clean light Android-style provider surface, heading “Google Pay”, illustrative recipient Rahul (`rahul@example`), ₹25,000, bank account selection row with masked fictional account, and a “Review payment” action. A conspicuous small frame label “Illustrative external Google Pay handoff — not a live screen” must remain visible. Show no PIN input, OTP, real account, authentic screenshot claim or PAUSE overlay.

Interaction and state: Demonstration only; represents external provider review after PAUSE handoff. Real destination screen and supported personal transfers depend on provider. No payment execution in design prototype.
```

### 37. Handoff rejected / unsupported
**Priority:** P0 · **Type:** State · **Route:** `/pay/handoff-error`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 37 — Handoff rejected / unsupported. Glass error sheet with heading “Payment app couldn't accept this request”. Show selected provider, receiver and amount, neutral reason “This type of payment request may not be supported.” Avoid presenting it as fraud. Keep risk review status and note no confirmation has been received. Offer other supported app or manually verify details outside PAUSE with clear boundary.

Interaction and state: “Choose another app”→19 and revalidate draft; “Back to request”→17. Do not bypass provider security or invent merchant credentials. No automatic retry.
```

### 38. Provider reported success
**Priority:** P1 · **Type:** State · **Route:** `/pay/outcome-reported`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 38 — Provider reported success. Use neutral jade status icon and title “Provider reported success”, not “Payment successful”. Show requested amount, receiver ID, provider name and time, with a visible “Not independently verified by PAUSE” note. Avoid receipt styling or proof of settlement. Add explanatory link to check official provider history.

Interaction and state: Primary “Done”→09; “View request details”→41. Only show verified success when an authorised confirmation source exists (separate state label in 41).
```

### 39. Outcome unknown / failed / returned
**Priority:** P0 · **Type:** State · **Route:** `/pay/outcome-unknown`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 39 — Outcome unknown / failed / returned. Design unknown outcome primary state “Check your payment app” with request summary, provider and timestamp. Copy “PAUSE has not received a reliable payment confirmation. Check your UPI app before attempting another payment.” Distinct inline variants for provider-reported failed and provider-reported cancelled; no assumption of settlement or immediate retry.

Interaction and state: “Open provider history” when supported, else instruct user to check; “Back to home”→09; Activity detail→41. Avoid duplicate payment.
```


## Activity and history (40–42)

### 40. Activity — request history
**Priority:** P0 · **Type:** Screen · **Route:** `/activity`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 40 — Activity — request history. Root tab Activity active, title “Activity”, search and subtle filters All / Flagged / Cancelled. Group chronological glass rows by date; each shows recipient initial, exact requested amount, risk label and request status such as Handed off, Cancelled, Outcome unknown. Header copy “PAUSE payment requests, not your bank statement.” No total spending or available balance.

Interaction and state: Tap row→41. Filter empty→42. Maintain same bottom nav as Home.
```

### 41. Payment request details
**Priority:** P0 · **Type:** Screen · **Route:** `/activity/detail`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 41 — Payment request details. Show request amount, UPI ID, provider, timestamp, explicit outcome status and “Requested amount” label. A compact timeline: Draft created, Risk assessed, Warning reviewed, Handed off, Provider response (if available). Evidence summary with “View risk reasons”, optional guardian advice, report action. Verified status only from authorised data, not app-return string.

Interaction and state: Evidence→28, Report→59, Back→40. Never display official receipt or “money saved” unless independently supported.
```

### 42. Activity empty / filter no results
**Priority:** P1 · **Type:** State · **Route:** `/activity/empty`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 42 — Activity empty / filter no results. Keep Activity root header and nav, centered small abstract pause-list icon in one glass inset. Title “No payment requests yet” and “Payments you start in PAUSE will appear here.” Filtered variant “No flagged requests match this filter” with clear filter button. No invented history, stock illustration or unnecessary cards.

Interaction and state: Primary “Start a payment”→09/10; clear filters returns 40.
```


## Guardian network (43–48)

### 43. Guardian centre
**Priority:** P0 · **Type:** Screen · **Route:** `/safety/guardians`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 43 — Guardian centre. Header “Trusted contacts”. Show protection enabled/disabled, verified guardian “Aai” with masked contact detail and consent status, then optional second contact row. One policy summary panel “High-risk alerts / Payment limit ₹20,000 (example)”. Actions Add contact, Manage alerts, View received alerts. Explain advisory role and revocation.

Interaction and state: Add→44; policies→46; pending invite→45; received alerts→47. Empty state offers add; no auto-sharing.
```

### 44. Add / invite trusted contact
**Priority:** P0 · **Type:** Screen · **Route:** `/guardian/invite`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 44 — Add / invite trusted contact. Form with name, relationship optional, Indian mobile number or supported invite identifier, “Choose from contacts” action, consent explanation and preview of shared fields (amount, masked receiver, risk reasons). Invite requires sender consent and recipient acceptance. Use two or three glass fields, no contact permission unless needed.

Interaction and state: “Send invitation”→45; invalid contact inline; no active guardian status until accepted. Cancel returns 43.
```

### 45. Invitation pending / verified relationship
**Priority:** P1 · **Type:** Screen · **Route:** `/guardian/invitation`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 45 — Invitation pending / verified relationship. Show invited contact avatar, masked number, status “Waiting for acceptance”, invitation expiry if supported, share invitation action and resend with rate limit. Accepted variant “Trusted contact connected” only after verified acceptance; expired/revoked variants clear. Explain no alerts until accepted.

Interaction and state: Resend/share when valid; cancel invite or remove relationship; accepted→43. Recipient-side acceptance is a role-specific state with “Accept / Decline” and data-sharing scope.
```

### 46. Guardian preferences / protection policy
**Priority:** P0 · **Type:** Screen · **Route:** `/guardian/policy`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 46 — Guardian preferences / protection policy. Grouped settings with verified contact at top, switches High-risk alerts (on only after consent), Medium risk alerts (optional), self-set amount limit field, fallback contact, cooling-off duration (example 5 minutes) and advisory review behavior. Clear note “These settings apply to PAUSE requests, not payments made directly in other apps.”

Interaction and state: “Save preferences” updates 43; show disabled/invalid controls and revoke action. No silently imposed guardian control; explain timeout handling.
```

### 47. Guardian incoming alert / review
**Priority:** P0 · **Type:** Screen · **Route:** `/guardian/incoming`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 47 — Guardian incoming alert / review. Same PAUSE mobile design for guardian role. Header “Safety alert from Rahul”, timestamp, consented requested amount ₹80,000, masked receiver ID if sharing permits, three plain-language risk reasons and “No payment has been handed off yet” only when current state supports it. Call sender is prominent; response options Recommend cancelling and Looks okay after verification, with optional short message.

Interaction and state: Submit signed-in verified response→48; expired alert read-only. Never ask for bank PIN or allow guardian to transfer funds.
```

### 48. Guardian response recorded
**Priority:** P1 · **Type:** State · **Route:** `/guardian/response-sent`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 48 — Guardian response recorded. Show “Response sent” only on confirmed delivery, response “Recommend cancelling”, contact name, time and note “The sender makes the final payment decision.” Pending or failed response variants indicate actual status and retry without duplicate messages. Include call sender link.

Interaction and state: Done returns to guardian alerts or 43. No “payment blocked” claim.
```


## Safety and scam awareness (49–59)

### 49. Safety hub
**Priority:** P0 · **Type:** Screen · **Route:** `/safety`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 49 — Safety hub. Root tab Safety active. Lead with compact protection status and plain heading “Stay a step ahead”. Two main actions Check suspicious message and Trusted contacts. Below grouped rows Device safety, Scam awareness, Protection settings, plus a persistent emergency assistance entry. Avoid dashboard graphs or excessive bento cards; feature access stays simple.

Interaction and state: Checker→52; Guardian→43; Device→51; Awareness→55; background→50; emergency→58. Root nav consistent.
```

### 50. Background protection status
**Priority:** P1 · **Type:** Screen · **Route:** `/safety/protection`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 50 — Background protection status. Header “Background protection”. Large but calm service state Active / Off / Interrupted with actual service indicator and short scope “Optional context warnings while supported financial apps are open.” Rows for app usage access, call state and notifications, each with available/missing status. Explain cannot see amount or control external payments. Visible persistent service notification preview.

Interaction and state: Toggle via explicit consent; permissions→63; manage supported apps with local checklist. No guaranteed 24/7 claim, handle service stopped and battery limitations.
```

### 51. Device safety & observed signals
**Priority:** P1 · **Type:** Screen · **Route:** `/safety/device`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 51 — Device safety & observed signals. A factual device review: “Device context” status, call state (active/idle/unknown), known remote-support app installed vs recently observed usage, app usage access status, integrity indicator only if supported. Example amber card explains installed remote-support app alone isn't fraud. Source timestamps and actions to review app settings.

Interaction and state: “Refresh checks” runs available APIs; settings→63. Never claim active screen sharing from installation or inaccessible system data.
```

### 52. Scam checker input
**Priority:** P1 · **Type:** Screen · **Route:** `/safety/check`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 52 — Scam checker input. Title “Check a suspicious request”. Segmented options Message / Link / QR; message input area with explicit paste or Android share, link field when selected, scan/gallery when QR. Short consent notice “Only the content you choose to share is analysed.” Provide example placeholder, clear input and no automatic link opening.

Interaction and state: “Analyse”→53 or 54 for QR; empty/unsupported content validation, local/offline availability explained. No ambient WhatsApp/SMS reading.
```

### 53. Scam checker result
**Priority:** P1 · **Type:** Screen · **Route:** `/safety/check/result`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 53 — Scam checker result. Show “Possible advance-fee scam” with risk label and text excerpt highlighting observed red flags such as unexpected reward, fee before payout and urgency. Provide three independent verification actions, optional “Report” and “Check another”. Distinguish heuristic result from confirmed scam. If no indicators found, show “No obvious indicators found” with uncertainty.

Interaction and state: Report→59; back→52. Loading, network error and unsupported content state reuse neutral feedback. No public shaming or auto-block.
```

### 54. QR / payment-link safety analysis
**Priority:** P1 · **Type:** Screen · **Route:** `/safety/check/qr`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 54 — QR / payment-link safety analysis. Show decoded request type, exact UPI ID, supplied name, amount if encoded, source and whether identity verified. Warn if request asks user to pay to receive money when user-provided context suggests it. If QR is non-UPI or link unknown, show unsupported label and do not launch it. One glass evidence card and safe verification guidance.

Interaction and state: For eligible UPI request “Review payment”→16, otherwise “Check another”→52; report→59. Preserve signed request fields.
```

### 55. Scam awareness library
**Priority:** P1 · **Type:** Screen · **Route:** `/safety/learn`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 55 — Scam awareness library. Editorial list of compact article cards: Digital arrest, Fake job fees, Refund/QR scams, Remote-access scams, Investment promises. Featured small “Scam pattern of the week” article with an abstract line motif (not stock image). Search or simple category filters, estimated reading time and Hindi/Marathi support. No invented live statistics.

Interaction and state: Tap article→56; practice entry→57. Keep lessons readable, no autoplay.
```

### 56. Scam awareness article
**Priority:** P1 · **Type:** Screen · **Route:** `/safety/learn/article`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 56 — Scam awareness article. Title “Digital arrest scams”, short lead, numbered section labels “How it appears”, “Warning signs”, “What to do”. Use one callout with independent verification advice, concise paragraphs, optional read-aloud icon and bookmark. No fake official document images or sensational stories. Include source/last-reviewed metadata if available, not invented.

Interaction and state: “Try a practice scenario”→57; emergency support→58. Back to library.
```

### 57. Interactive scam practice
**Priority:** P2 · **Type:** Screen · **Route:** `/safety/practice`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 57 — Interactive scam practice. Clearly label “Practice only — no real payment”. Present an educational scenario about a fake recruitment fee in a glass message panel, one question and three response options; no realistic credential collection. Progress “1 of 3” only for actual lesson steps. Answer feedback explains why independent verification matters.

Interaction and state: Submit answer reveals correct reasoning, next question, Finish→55. No real call, real recipient or fake transaction execution.
```

### 58. Emergency assistance
**Priority:** P0 · **Type:** Screen · **Route:** `/safety/emergency`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 58 — Emergency assistance. High-clarity full-screen design, heading “Think you're being scammed?” and immediate steps: stop communication if safe, don't authorise payment, contact bank via official channel, report suspected financial cybercrime. For India show 1930 and cybercrime.gov.in as support routes, with verified details checked before production. Buttons Call 1930, Open reporting portal, Alert trusted contact, Review pending PAUSE draft. No claim to freeze bank account.

Interaction and state: Use Android dialler/external official portal after user action; draft cancellation only if pre-handoff; incident summary→59. No automatic phone call or official filing.
```

### 59. Incident summary & reporting assistance
**Priority:** P1 · **Type:** Screen · **Route:** `/safety/report`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 59 — Incident summary & reporting assistance. Show “Prepare an incident summary” with optional user-provided details, associated PAUSE draft amount/ID, time, observed risk reasons, and editable description. Mask sensitive data in export preview; selectable sharing scope. State “This summary is not an official complaint until submitted to the relevant authority.”

Interaction and state: “Export / share summary” uses native share, “Open official portal” user-initiated; report stored locally unless user chooses otherwise. No automatic public blacklisting.
```


## Profile, preferences and notifications (60–66)

### 60. Profile
**Priority:** P0 · **Type:** Screen · **Route:** `/profile`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 60 — Profile. Root Profile active, top user initial and optional PAUSE account status (local mode or signed in), small profile edit action. Flat grouped glass settings: Preferred payment app, Language & accessibility, Permissions, Privacy & data, Notifications, Help & about. Separate sign-out action for authenticated users. No bank account linking or balances.

Interaction and state: Settings→61–65; notifications preferences via 66; consistent root navigation. Sign out confirms local data behavior.
```

### 61. Payment preferences
**Priority:** P1 · **Type:** Screen · **Route:** `/profile/payment-preferences`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 61 — Payment preferences. Title “Payment preferences”. Default provider row with selected installed app, toggle “Ask every time”, saved recipients shortcut, optional remembered payment note behavior and clear explanation that external apps control account selection. No bank account or PIN fields. Unsupported default shown as unavailable.

Interaction and state: Change app→19; saved receivers→21; save or auto-save with clear feedback. If default uninstalled, return to chooser.
```

### 62. Language, voice & accessibility
**Priority:** P0 · **Type:** Screen · **Route:** `/profile/accessibility`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 62 — Language, voice & accessibility. Group language radios English, हिन्दी, मराठी; optional voice warning switch and “Play sample” button; text size follows Android system setting; toggles for reduced transparency/high contrast and reduced motion (respect OS). Show a preview of a risk reason with readable text and no decorative gradients.

Interaction and state: Apply settings with visible preview. Do not play audio without tap; critical alerts always in text. Support screen readers and large font layouts.
```

### 63. Permissions management
**Priority:** P0 · **Type:** Screen · **Route:** `/profile/permissions`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 63 — Permissions management. Display rows for Camera, Notifications, Call state, Usage access, Contacts, each with actual status Granted / Denied / Not available and concise purpose. Optional permissions clearly marked. Explain call state is not audio and usage access is not screen content. Separate “Open Android settings” controls only where relevant.

Interaction and state: Return from settings refreshes states; revoke or disable optional signals without breaking payment draft. No deceptive replicas of Android permission dialogs.
```

### 64. Privacy & data centre
**Priority:** P1 · **Type:** Screen · **Route:** `/profile/privacy`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 64 — Privacy & data centre. Show what stays on device (drafts, derived features) and what may be shared with guardian/cloud if enabled. Rows Data export, Clear local request history, Delete PAUSE account if applicable, Manage guardian consent. Explain data retention in plain language and that deleting PAUSE data does not delete bank transactions. Destructive actions require explicit confirmation.

Interaction and state: Export uses native share; deletion confirmation sheet states scope and irreversible effect; cancel available. No silent consent or unspecified data collection.
```

### 65. Help, legal & about PAUSE
**Priority:** P1 · **Type:** Screen · **Route:** `/profile/about`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 65 — Help, legal & about PAUSE. Minimal brand header with app version, “How PAUSE works”, FAQ rows on UPI handoff, cooling-off, supported providers, phone lookup, privacy, safety limitations and contact support. Explain PAUSE is not a bank, wallet, PSP or guarantee against fraud. Link to policy documents and official reporting resources only when configured.

Interaction and state: Open help articles, feedback or external official links through user action. No partnership marks or compliance badges without verification.
```

### 66. Notifications & alert inbox
**Priority:** P1 · **Type:** Screen · **Route:** `/notifications`

Copy this prompt into Stitch:

```text
Design exactly one high-fidelity native Android mobile portrait UI frame (393 × 852 dp reference, responsive to 360–430 dp). Apply the imported PAUSE Safe Pay DESIGN.md / design.md and reuse the Home anchor components. Obsidian #091419 with a subtle petrol #193C42 light field; smoked glass rgba(255,255,255,0.07), restrained 1dp pale edges, 20–24dp radii; pearl #F4F5EF text, muted jade #C1E7D8 CTA, Manrope typography. Use 20dp gutters, minimum 48dp targets, Android system insets, accessible contrast and no web layout, generic AI gradients, decorative 3D objects, fake data claims or excessive cards. Render actual mobile UI only; no phone frame or annotations.

Screen 66 — Notifications & alert inbox. Header “Notifications” and segmented All / Guardian / Safety. Compact dated rows for high-risk review, guardian response, invite status, protection interrupted. Each row indicates unread status with small jade dot and explicit label. No lock-screen sensitive details by default; settings link for notification preferences. Empty state “You're all caught up.”

Interaction and state: Tap relevant item→41, 45, 47 or 50; Mark all read; preferences allow consented categories and privacy. Stale alerts show expired, not actionable.
```


## Final review checklist

- Match colours, typography, card shapes and nav exactly to screen 09; the external provider screen is the only theme exception.
- Ensure every payment state preserves receiver and amount context, and any edit invalidates prior assessment.
- Keep warning text readable, cancellation obvious, continuation truthful and guardian response advisory.
- Ensure all phone-number lookup, provider handoff and verified outcome states are capability-gated; no fake verification.
- Verify mobile-only layout with keyboard, 360dp width, large text, TalkBack, reduced transparency and Hindi/Marathi. Check all transition and error routes.
- Before release, validate provider support, official reporting details, privacy and permissions on actual Android devices. Generated designs are not tested implementations.

Reference: https://discuss.ai.google.dev/t/stitch-prompt-guide/83844 ; https://github.com/google-labs-code/design.md .
