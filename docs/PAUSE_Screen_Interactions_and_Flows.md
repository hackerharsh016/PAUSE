# PAUSE Safe Pay — Screen Interactions, States & Flows

Scope: all 66 mobile frames from the existing Stitch screen inventory. Screen numbers and routes are preserved. No visual design specifications. Screen 36 is demo-only; PAUSE Connect is excluded. The following defines intended behavior, not implemented functionality.

## Global interaction and state rules

- Navigation: Home (09), Activity (40), Safety (49), Profile (60). Back returns to the originating screen; focused payment flows preserve the draft unless explicitly cancelled.
- Payment lifecycle: draft → assessing → low / medium / high / incomplete → eligible handoff or cancelled → handed off → reported success / failed / unknown. Verified success requires an authorised confirmation source.
- Freeze a draft revision on Pay; edits to amount, receiver or provider invalidate eligibility and require reassessment. Ignore stale callbacks and prevent duplicate launches.
- High risk starts a configurable cooling-off review (default proposal: five minutes). Persist the deadline and review status; expiry never launches payment automatically. Guardian advice is optional, consent-based and not financial authorisation.
- Missing or revoked signals remain unknown. Never infer safety from missing data. Local inference can work offline when sufficient inputs exist; cloud alerts and lookup may be unavailable.
- UPI handoff is conditional on provider support. PAUSE never collects UPI PINs, holds bank funds or blocks independent payments in other apps. Do not retry an uncertain outcome automatically.
- Loading, failure, cancellation and retry must be explicit; preserve safe input across recreation; do not repeat side effects on screen revisit. Demo data and simulated responses must be labelled.

## Main navigation flows

```text
01 → 02 → 05 → 03/06 → 04/06 → 07/08 → 09
09 → 10/12/13/14/21 → 16 → 17/18 → 19 (optional) → 22
22 → 23 → 35 → external provider → 38/39
22 → 24 → 25 → 26 → 23/27/32/34
22 → 27 → 29 → 30/31/32 → 35 or 33
22 → 34 → 22/28/32/33
35 → 37 → 19/17/18 (only if no uncertain payment outcome)
43 → 44 → 45 → 43; 43 → 46; 47 → 48
```

## A. Onboarding and consent

### 01. Splash
Route: `/splash` · Screen

- **Interactions:** Auto-advance to Welcome for new users or Home for returning users; do not show a button.
- **States and transitions:** Initialising; new installation → 02; returning user with completed onboarding → 09; incomplete onboarding resumes at last unfinished step. Restore any pending review without launching a provider.

### 02. Welcome & product introduction
Route: `/welcome` · Screen

- **Interactions:** “Get started” button and “I already have an account” action; lead to language or sign-in.
- **States and transitions:** Get started → 05; existing account → 03; back exits onboarding without creating an account.

### 03. Sign in / create PAUSE account
Route: `/auth/sign-in` · Screen

- **Interactions:** “Send PAUSE code” goes to 04; show inline invalid-number and network failure states. Never request banking credentials.
- **States and transitions:** Idle → validating → sending → code sent; disable duplicate sends; local-only option (if enabled) → 06; errors retain number.

### 04. PAUSE verification code
Route: `/auth/verify` · Screen

- **Interactions:** Verify leads to permissions or Home; invalid/expired code and resend loading shown inline.
- **States and transitions:** Awaiting code → verifying → verified; invalid or expired stays 04; resend rate-limited; change number → 03.

### 05. Choose language
Route: `/onboarding/language` · Screen

- **Interactions:** Continue to the consent overview.
- **States and transitions:** Language selected → persist preference → 03 or 06 according to account choice; back → 02; changing language never resets a draft.

### 06. Protection permissions onboarding
Route: `/onboarding/permissions` · Screen

- **Interactions:** Continue even with optional signals denied; “Manage later” remains visible. Only request permissions in context; show system dialog separately in implementation.
- **States and transitions:** Each optional permission: not requested / granted / denied / revoked / unavailable. Continue → 08 if configured, otherwise 09; limited consent → 07.

### 07. Limited protection / consent skipped
Route: `/onboarding/limited` · Screen

- **Interactions:** Primary “Continue to PAUSE”, secondary “Review permissions”; link to 63. Do not force permission grants.
- **States and transitions:** Continue → 08 or 09; review permissions → 63 with return to 07; unknown signals remain unknown.

### 08. Guardian setup introduction
Route: `/onboarding/guardian` · Screen

- **Interactions:** “Add trusted contact” opens 44; “Not now” goes to Home. No pre-enabled sharing.
- **States and transitions:** Invite via 44 with return to 08 or 09; skip → 09; no alert until relationship is accepted and policy enabled.

## B. Payment initiation

### 09. Home — payment dashboard (anchor)
Route: `/home` · Screen

- **Interactions:** Scan & Pay→10; UPI ID→12; Contacts→13; Number→14; Recent→21; guardian→43; notifications→66.
- **States and transitions:** Root tabs Home 09 / Activity 40 / Safety 49 / Profile 60; notification badge → 66; refresh protection status on resume; shared UPI URI → 16 after parsing; resume pending review from Activity.

### 10. QR scanner
Route: `/pay/scan` · Screen

- **Interactions:** On successful parse go to 16; invalid/unsupported QR or camera denied→11. Use gallery photo picker, never request full media library access by default.
- **States and transitions:** Scanning / parsing / valid / invalid / permission denied; stop camera on exit; gallery selection cancellation stays 10; valid draft retains original URI.

### 11. QR invalid / camera unavailable
Route: `/pay/scan/error` · State

- **Interactions:** Primary “Try again” (or “Open settings” for camera denied), secondary “Enter UPI ID”. Keep cancellation visible; no auto-open decoded URLs.
- **States and transitions:** Retry → 10; manual entry → 12; settings return rechecks camera permission; back → 09 or originating safety tool.

### 12. Enter UPI ID
Route: `/pay/upi-id` · Screen

- **Interactions:** “Continue” enabled only for valid format leads to 16. Support paste, edit and clear; explain recipient identity confirmed in payment app.
- **States and transitions:** Empty / malformed / valid format; no existence claim from syntax; continue → 16; back → 09.

### 13. Pay using contacts
Route: `/pay/contacts` · Screen

- **Interactions:** Select mapped contact→16; unmapped→15. Offer “Choose contact” via Android picker, permission-denied fallback to manual UPI ID. No upload of address book.
- **States and transitions:** Loading / mapped / unmapped / permission unavailable / empty; selected mapping may be edited; manual fallback → 12; picker cancellation stays 13.

### 14. Pay using mobile number
Route: `/pay/number` · Screen

- **Interactions:** Lookup locally or via authorised resolver if configured; match→16; no match/feature unavailable→15. Never invent ID by adding a bank suffix.
- **States and transitions:** Empty / invalid / resolving / matched / no match / service unavailable; no authorised resolver means local mappings only; back → 09.

### 15. UPI ID not found / resolution unavailable
Route: `/pay/receiver-unresolved` · State

- **Interactions:** “Use UPI ID” leads to 16 after validation; “Scan QR”→10; Back returns to contact/number. Only save mapping on explicit consent.
- **States and transitions:** Manual entry → 12 then 16; scan → 10; retry lookup → 14 only if resolver configured; distinguish unavailable lookup from confirmed no match.

### 16. Review receiver
Route: `/pay/receiver` · Screen

- **Interactions:** Primary “Enter amount”→17, or 18 for a fixed signed request. Secondary “Change receiver”. No fake green verified tick; only display verified name with authorised source.
- **States and transitions:** Review source and verification status; edit returns to originating entry; continue → 17 or 18; invalid request → 11 or 15 as appropriate.

### 17. Enter payment amount
Route: `/pay/amount` · Screen

- **Interactions:** Tap Pay freezes draft→22. Provider row→19; receiver edit invalidates existing assessment. Invalid/zero amount shows inline error and disabled CTA.
- **States and transitions:** Editing / invalid / valid / no provider; amount uses positive decimal currency validation; Pay → 22 only with eligible provider; preserve draft on provider selection; back → 16.

### 18. Fixed amount / signed request
Route: `/pay/fixed-amount` · State

- **Interactions:** Choose provider→19, Pay→22; change amount unavailable; cancel or scan another request. Preserve original URI and required fields/signatures.
- **States and transitions:** Read-only signed/fixed fields; expired or malformed request cannot proceed; choose provider → 19; cancel → 33; scan another → 10.

### 19. Choose payment app
Route: `/pay/provider` · Bottom sheet

- **Interactions:** “Use selected app” returns to 17/18; generic Android chooser option only if available. Unavailable row has reason; no preselected unsupported provider.
- **States and transitions:** Discovering / available / unavailable / none → 20; selection returns to caller (17, 18 or 61); changed provider requires compatibility validation and fresh assessment before handoff.

### 20. No compatible payment app
Route: `/pay/provider-unavailable` · State

- **Interactions:** “Check again” refreshes discovery; “Save draft” returns to Activity or Home. No fake provider launch.
- **States and transitions:** Retry discovery → 19 if available; save draft → 40 or 09; no automatic install or launch.

### 21. Recent and saved receivers
Route: `/pay/recent` · Screen

- **Interactions:** Tap row→16, “Add UPI ID”→12. Saved receiver edits require new risk assessment. No bank-contact syncing unless authorised.
- **States and transitions:** Search / empty / recent / saved; select → 16; explicit save or remove mapping; removal does not delete historical records.

## C. Risk assessment and intervention

### 22. Assessing payment risk
Route: `/pay/assessing` · State

- **Interactions:** Auto-advance based on real result: low→23, medium→24, high→27, incomplete→34. Cancel returns to draft before launch; do not invent a score.
- **States and transitions:** Snapshot immutable draft revision and available signals; assessing / success / timeout / error; ignore stale results; cancel returns to 17/18 and invalidates pending inference.

### 23. Low observed risk / automatic handoff
Route: `/pay/low` · State

- **Interactions:** Automatically hand off when eligible→35; back cancels if launch has not happened. If required context missing→34 instead. No “100% safe” claim.
- **States and transitions:** Transient only; eligible → 35 automatically once; missing required context → 34; provider no longer available → 20; no artificial wait.

### 24. Medium risk warning
Route: `/risk/medium` · Bottom sheet

- **Interactions:** Primary “Answer safety question”→25; secondary “Cancel request”→33. Expand “Why flagged?”→28. Reassess after answer, do not automatically escalate from colour alone.
- **States and transitions:** Warning open / expanded / dismissed; dismiss or back returns to draft review, never launches; answer → 25; cancel → 33.

### 25. Payment-purpose verification
Route: `/risk/purpose` · Screen

- **Interactions:** “Review my payment” triggers reassessment→26. Back/cancel allowed; answer options may adapt to detected risk. If “Not sure”, retain uncertainty rather than mark safe.
- **States and transitions:** Unanswered / selected / submitting / error; require answer including Not sure; reassess → 26; do not treat uncertainty as negative signal.

### 26. Purpose result / scam-specific advice
Route: `/risk/purpose-result` · Screen

- **Interactions:** If high, “Review high-risk request”→27; medium path returns to review or 32 as permitted. “Cancel request”→33. Never assert the recipient is a confirmed criminal.
- **States and transitions:** Show updated score and purpose-specific advice; low → 23 if eligible; medium → 32 after required review; high → 27; incomplete → 34; cancel → 33.

### 27. High risk intervention
Route: `/risk/high` · Screen

- **Interactions:** “Cancel payment request”→33; “Start safety review”→29; evidence→28. Alert family according to configured policy, not on every screen revisit.
- **States and transitions:** Start review → 29; notify once per qualifying draft/policy; evidence → 28; cancel → 33; leaving does not release handoff.

### 28. Risk evidence & signal availability
Route: `/risk/evidence` · Screen

- **Interactions:** Back to originating medium/high review. No invented receiver reports, exact call numbers, real message contents or claims that installed remote app is active.
- **States and transitions:** Observed / derived / unavailable evidence groups; expand rows; back to origin 24/27/34/41; historical evidence remains snapshot, not live device state.

### 29. Cooling-off countdown
Route: `/risk/cooling` · Screen

- **Interactions:** Timer persists across recreation. When eligible→30 or 32 as policy dictates; guardian status updated in place. Always allow cancellation. Not a hold on funds.
- **States and transitions:** Persist deadline and draft revision; running / elapsed / review pending; guardian feedback can arrive while timer runs; no auto-launch at expiry; eligible → 30 or 32; cancel → 33.

### 30. Guardian review pending / alert delivery
Route: `/risk/guardian-pending` · Screen

- **Interactions:** Guardian response→31 or 32; no response follows configured timeout/advisory policy; cancel→33. Never allow contact to execute transfer.
- **States and transitions:** Queued / sent / delivered if confirmed / failed / replied / timed out; retry is explicit and rate-limited; call opens dialler; stop advice → 31; other feedback → 32 only when cooldown satisfied.

### 31. Guardian advises stopping
Route: `/risk/guardian-feedback` · State

- **Interactions:** Primary “Cancel request”→33, visible “Review options”→32 subject to cooldown/policy. Variant guardian recommends proceeding still requires user's independent decision and does not mark transaction safe.
- **States and transitions:** Advice recorded / late / expired; show message; cancel → 33; review options → 32 only when eligible, otherwise 29/30; guardian cannot approve funds.

### 32. Continue despite risk / final review
Route: `/risk/continue` · Screen

- **Interactions:** Continue launches→35 only when policy permits; edit receiver/amount returns to draft and re-assesses; Cancel→33. User may independently leave PAUSE without app blocking.
- **States and transitions:** Review required / acknowledgement missing / eligible / stale assessment; explicit continue → 35; changed amount or receiver → 17/16 then 22; cancel → 33; no automatic launch.

### 33. Payment request cancelled
Route: `/pay/cancelled` · State

- **Interactions:** Primary “Back to home”; secondary “Report suspicious request”→59 or Safety. No confetti or claimed financial loss avoided.
- **States and transitions:** Terminal pre-handoff cancellation; cancel outstanding review and expire alert; Home → 09; report → 59; new payment requires a new draft.

### 34. Risk check incomplete / offline
Route: `/risk/incomplete` · State

- **Interactions:** “Retry check”→22; “Review available checks”→28; allow clearly labelled unassessed continuation only if chosen policy permits; cancellation always available. Show offline banner without false success.
- **States and transitions:** Distinguish offline local assessment from missing required data; retry → 22; evidence → 28; optional unassessed continuation → 32 only if policy allows; no low-risk label.

## D. UPI handoff and outcomes

### 35. Secure handoff transition
Route: `/pay/handoff` · State

- **Interactions:** Launch external provider; if it fails→37. Return to outcome state→38/39; no auto-relaunch or duplicate transfer.
- **States and transitions:** Validate frozen request, policy, expiry and target immediately before single launch; failure → 37; return → 38/39; never automatically replay on recreation.

### 36. Google Pay interaction — external demo
Route: `/demo/external-google-pay` · External demo

- **Interactions:** Demonstration only; represents external provider review after PAUSE handoff. Real destination screen and supported personal transfers depend on provider. No payment execution in design prototype.
- **States and transitions:** Prototype-only interaction: review recipient and amount; simulated return → 38 or 39; no PIN or actual payment; production opens real provider rather than this route.

### 37. Handoff rejected / unsupported
Route: `/pay/handoff-error` · State

- **Interactions:** “Choose another app”→19 and revalidate draft; “Back to request”→17. Do not bypass provider security or invent merchant credentials. No automatic retry.
- **States and transitions:** Unsupported / app missing / launch failure / rejection; alternate app → 19 then 22; edit → 17/18; if outcome uncertain → 39, not retry.

### 38. Provider reported success
Route: `/pay/outcome-reported` · State

- **Interactions:** Primary “Done”→09; “View request details”→41. Only show verified success when an authorised confirmation source exists (separate state label in 41).
- **States and transitions:** Provider-reported success is unverified; Done → 09; details → 41; authorised verification may update record later, not inferred from activity result.

### 39. Outcome unknown / failed / returned
Route: `/pay/outcome-unknown` · State

- **Interactions:** “Open provider history” when supported, else instruct user to check; “Back to home”→09; Activity detail→41. Avoid duplicate payment.
- **States and transitions:** Unknown / reported failed / returned / provider cancelled; inspect provider history manually; no auto-retry; Home → 09; details → 41.

## E. Activity and history

### 40. Activity — request history
Route: `/activity` · Screen

- **Interactions:** Tap row→41. Filter empty→42.
- **States and transitions:** Loading / populated / empty / error; filter by request status and risk; preserve filters on detail return; root tabs available.

### 41. Payment request details
Route: `/activity/detail` · Screen

- **Interactions:** Evidence→28, Report→59, Back→40. Never display official receipt or “money saved” unless independently supported.
- **States and transitions:** Show immutable draft, assessment, intervention and outcome timeline; resume eligible pending draft via 29/30/32 or reassess via 22 if stale; evidence → 28; report → 59.

### 42. Activity empty / filter no results
Route: `/activity/empty` · State

- **Interactions:** Primary “Start a payment”→09/10; clear filters returns 40.
- **States and transitions:** Distinguish no history from no filter matches; clear filters → 40; start → 09/10.

## F. Guardian protection

### 43. Guardian centre
Route: `/safety/guardians` · Screen

- **Interactions:** Add→44; policies→46; pending invite→45; received alerts→47. Empty state offers add; no auto-sharing.
- **States and transitions:** Empty / invited / active / revoked; add → 44; policy → 46; invitations → 45; incoming alert → 47; removal confirms and revokes future sharing.

### 44. Add / invite trusted contact
Route: `/guardian/invite` · Screen

- **Interactions:** “Send invitation”→45; invalid contact inline; no active guardian status until accepted. Cancel returns 43.
- **States and transitions:** Editing / invalid / sending / failed / sent; require verified contact channel and sharing consent; success → 45; back → 43 or onboarding origin.

### 45. Invitation pending / verified relationship
Route: `/guardian/invitation` · Screen

- **Interactions:** Resend/share when valid; cancel invite or remove relationship; accepted→43. Recipient-side acceptance is a role-specific state with “Accept / Decline” and data-sharing scope.
- **States and transitions:** Pending / accepted / declined / expired / revoked; recipient explicitly accepts scope; resend or cancel only while valid; accepted → 43.

### 46. Guardian preferences / protection policy
Route: `/guardian/policy` · Screen

- **Interactions:** “Save preferences” updates 43; show disabled/invalid controls and revoke action. No silently imposed guardian control; explain timeout handling.
- **States and transitions:** Editing / valid / invalid / saved / save failed; configure risk triggers, threshold, timeout, fallback and shared fields; changes apply prospectively; revoke → 43.

### 47. Guardian incoming alert / review
Route: `/guardian/incoming` · Screen

- **Interactions:** Submit signed-in verified response→48; expired alert read-only. Never ask for bank PIN or allow guardian to transfer funds.
- **States and transitions:** Authorised guardian only; loading / actionable / submitting / responded / expired; call opens dialler; advice selected before submit; optional note; submit → 48; stale alert read-only.

### 48. Guardian response recorded
Route: `/guardian/response-sent` · State

- **Interactions:** Done returns to guardian alerts or 43. No “payment blocked” claim.
- **States and transitions:** Confirmed / failed / duplicate / expired; display recorded advice only after acknowledgement; retry same response safely on failure; Done → 43 or inbox.

## G. Safety and scam awareness

### 49. Safety hub
Route: `/safety` · Screen

- **Interactions:** Checker→52; Guardian→43; Device→51; Awareness→55; background→50; emergency→58. Root nav consistent.
- **States and transitions:** Routes to 43/50/51/52/55/58; root tabs available; show actual protection availability, not guaranteed coverage.

### 50. Background protection status
Route: `/safety/protection` · Screen

- **Interactions:** Toggle via explicit consent; permissions→63; manage supported apps with local checklist. No guaranteed 24/7 claim, handle service stopped and battery limitations.
- **States and transitions:** Disabled / permission required / starting / active / interrupted / stopped; toggle user-enabled service; return from settings refreshes; stop immediately on user request.

### 51. Device safety & observed signals
Route: `/safety/device` · Screen

- **Interactions:** “Refresh checks” runs available APIs; settings→63. Never claim active screen sharing from installation or inaccessible system data.
- **States and transitions:** Checking / available / unavailable / stale / error; show provenance and timestamps; refresh on demand; optional permission management → 63.

### 52. Scam checker input
Route: `/safety/check` · Screen

- **Interactions:** “Analyse”→53 or 54 for QR; empty/unsupported content validation, local/offline availability explained. No ambient WhatsApp/SMS reading.
- **States and transitions:** Input empty / valid / unsupported / analysing / failed; paste or share only with consent; QR → 54; text/link → 53; clear cancels pending analysis.

### 53. Scam checker result
Route: `/safety/check/result` · Screen

- **Interactions:** Report→59; back→52. Loading, network error and unsupported content state reuse neutral feedback. No public shaming or auto-block.
- **States and transitions:** Result / uncertain / unavailable / failure; show indicators and limitations; check another → 52; report → 59; no automated external action.

### 54. QR / payment-link safety analysis
Route: `/safety/check/qr` · Screen

- **Interactions:** For eligible UPI request “Review payment”→16, otherwise “Check another”→52; report→59. Preserve signed request fields.
- **States and transitions:** Parsed / invalid / unsupported / signed / suspicious; eligible payment → 16 preserving URI; cancel or check another → 52; report → 59.

### 55. Scam awareness library
Route: `/safety/learn` · Screen

- **Interactions:** Tap article→56; practice entry→57.
- **States and transitions:** Loading / cached / empty / search no results; article → 56; practice → 57; back → 49.

### 56. Scam awareness article
Route: `/safety/learn/article` · Screen

- **Interactions:** “Try a practice scenario”→57; emergency support→58. Back to library.
- **States and transitions:** Read article; practice → 57; emergency → 58; back → 55; optional read progress saved locally.

### 57. Interactive scam practice
Route: `/safety/practice` · Screen

- **Interactions:** Submit answer reveals correct reasoning, next question, Finish→55. No real call, real recipient or fake transaction execution.
- **States and transitions:** Question / answer selected / feedback / completed; next or restart; finish → 55; exit without financial action.

### 58. Emergency assistance
Route: `/safety/emergency` · Screen

- **Interactions:** Use Android dialler/external official portal after user action; draft cancellation only if pre-handoff; incident summary→59. No automatic phone call or official filing.
- **States and transitions:** Pre-handoff draft can cancel → 33; otherwise direct user to provider/bank and official reporting; dialler/portal only on tap; incident summary → 59.

### 59. Incident summary & reporting assistance
Route: `/safety/report` · Screen

- **Interactions:** “Export / share summary” uses native share, “Open official portal” user-initiated; report stored locally unless user chooses otherwise. No automatic public blacklisting.
- **States and transitions:** Editing / preview / exporting / export failed; redact sensitive details; share only on explicit action; official portal opened separately; no claim complaint filed.

## H. Profile and settings

### 60. Profile
Route: `/profile` · Screen

- **Interactions:** Settings→61–65; notifications preferences via 66; consistent root navigation. Sign out confirms local data behavior.
- **States and transitions:** Root tabs; account or local-only state; settings → 61–65; sign-out confirmation explains local data and guardian access.

### 61. Payment preferences
Route: `/profile/payment-preferences` · Screen

- **Interactions:** Change app→19; saved receivers→21; save or auto-save with clear feedback. If default uninstalled, return to chooser.
- **States and transitions:** Default provider available / missing / changed; chooser → 19; saved receivers → 21; persist preference only after valid selection.

### 62. Language, voice & accessibility
Route: `/profile/accessibility` · Screen

- **Interactions:** Apply settings with visible preview. Do not play audio without tap; critical alerts always in text. Support screen readers and large font layouts.
- **States and transitions:** Language / voice / text-size preferences; preview on tap; save applies immediately; preserve navigation and drafts; back → 60.

### 63. Permissions management
Route: `/profile/permissions` · Screen

- **Interactions:** Return from settings refreshes states; revoke or disable optional signals without breaking payment draft. No deceptive replicas of Android permission dialogs.
- **States and transitions:** Per-signal granted / denied / revoked / unavailable; open native settings on tap; refresh on resume; revoked signals become unknown; back to caller.

### 64. Privacy & data centre
Route: `/profile/privacy` · Screen

- **Interactions:** Export uses native share; deletion confirmation sheet states scope and irreversible effect; cancel available. No silent consent or unspecified data collection.
- **States and transitions:** Export / confirm deletion / deleting / completed / failed; explain local vs cloud scope; cancel confirmation; revoke sharing where applicable; no silent deletion.

### 65. Help, legal & about PAUSE
Route: `/profile/about` · Screen

- **Interactions:** Open help articles, feedback or external official links through user action. No partnership marks or compliance badges without verification.
- **States and transitions:** Help article or external link selected; feedback input / sending / sent / failed if supported; back → 60.

### 66. Notifications & alert inbox
Route: `/notifications` · Screen

- **Interactions:** Tap relevant item→41, 45, 47 or 50; Mark all read; preferences allow consented categories and privacy. Stale alerts show expired, not actionable.
- **States and transitions:** Loading / unread / read / empty / expired; filter categories; mark read; deep link checks authentication and relationship; expired alerts open read-only details.
