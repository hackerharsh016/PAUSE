# PAUSE Safe Pay

## Software Requirements Specification

**Version 1.0 | Development baseline | 23 December 2026**

**Primary platform:** Android · **Secondary:** iOS with reduced signal coverage

**Product:** PAUSE Safe Pay · **Future institutional product:** PAUSE Connect

**Status:** Proposed requirements for implementation and validation; not a claim of completed functionality or production approval.

## Document map

1. Purpose, scope and source of truth
2. Architecture and technical decisions
3. Functional requirements and payment state machine
4. UPI handoff and feasibility gate
5. UI implementation and Stitch export workflow
6. PAUSE Intelligence and ML requirements
7. Data architecture
8. API and integration contracts
9. Nonfunctional requirements and safeguards
10. Repository, implementation and verification plan
11. Open decisions and risks
12. Appendix A — all 66 screen interactions, routes and states

## 1. Purpose, scope and source of truth

PAUSE Safe Pay is a standalone payment initiation and scam-prevention application. It captures the intended receiver and amount before a payment is handed to an existing UPI application, assesses contextual risk, explains suspicious indicators and introduces proportionate friction. The user retains the final decision. PAUSE does not hold money, collect banking credentials, execute transfers or block independent payments in other apps.

The core problem is socially engineered UPI payments: a genuine account holder may authorise a payment while being deceived or coached. PAUSE targets both live-coaching and slow-burn scams, including those without an active call.

### 1.1 Baseline sources and precedence

| Source | Role |
|---|---|
| Latest project decisions in discussion | Android-first React Native, two products, backend Python ML, advisory guardian and pre-handoff review |
| [Stitch project](https://stitch.google.com/projects/13215498896574641986) | Approved visual reference; title accessible, individual frames/code not readable from link during preparation |
| `design.md` | Obsidian Glass tokens and component rules |
| `PAUSE_Screen_Interactions_and_Flows.md` | 66 screen IDs, routes, interactions and state transitions; reproduced in Appendix A |
| `PAUSE_Stitch_Mobile_Prompts.md` | Screen composition and prototype reference |
| `PAUSE_PPT_Updated.pptx` | Product pitch and prototype context |
| `PAUSE_ML_Training_Data_v1.zip` | Synthetic dataset, partitions, generator and data dictionary |

The exported Stitch code/images mentioned by the owner have not been supplied as a complete export bundle in this chat; previously uploaded screen images are available. Do not assume generated HTML is React Native or that all 66 frames have been exported. Inventory and review exports in Phase 0. Functional/security requirements here supersede visual prototype behaviour. Visual design changes should be reconciled with `design.md`; preserve screen IDs. Appendix A's optional routes and proposed behaviours are subject to the main SRS's stricter policy and priorities.

### 1.2 Users and responsibilities

| Actor | Responsibilities |
|---|---|
| Sender | Initiate request, grant optional permissions, review evidence, cancel or continue |
| Guardian | Accept invitation, receive permitted summary, contact sender, provide advisory feedback |
| PAUSE backend operator | Maintain policies, model versions, delivery monitoring and incident response; no authority over user funds |
| External UPI provider | Verify receiver, select bank account, authenticate and execute supported payment |
| Future institutional partner | Integrate PAUSE Connect with authorised transaction context and host-controlled interventions |

### 1.3 Priorities and exclusions

P0 = required for core prototype; P1 = extended functionality after core; P2 = optional or partner-dependent. All 66 frames are design scope, not necessarily 66 distinct implemented routes or P0 deliverables. No PAUSE Connect consumer UI; no simulated full UPI bank app; no real balance display, PIN/OTP capture for UPI, arbitrary phone-to-VPA lookup, background screen scraping, accessibility automation, actual transaction hold, recovery guarantee or production fraud accuracy claim. PAUSE account verification codes, if used, must be visibly distinguished from bank OTPs.

## 2. Architecture and technical decisions

### 2.1 Logical architecture

```text
React Native / Expo (Android-first, iOS reduced)
  Payment screens + interaction collector + local request store
  Kotlin / Swift modules -> permitted device signal snapshot
                    |
           Payment orchestrator
                    |
        HTTPS / authenticated FastAPI
                    |
  Feature schema -> rules + RF + statistical anomaly
                    -> fusion -> evidence -> policy
                    |
      Supabase Auth / PostgreSQL / Realtime
      Guardian service -> Expo Push -> FCM / APNs
                    |
        Risk result -> review / cooldown / cancel
                    |
       UPI adapter -> external provider (if supported)
```

The mobile app owns draft lifecycle and pre-handoff UI. Backend owns online assessment, relationship authorisation and versioned policy. Python inference runs in a modular FastAPI process, not a separate microservice. Local TypeScript rules provide degraded offline assessment, never impersonate ML. PAUSE Connect later reuses the Python package through a separately authorised integration contract.

### 2.2 Locked stack for prototype

| Layer | Technology / decision |
|---|---|
| Mobile | React Native, TypeScript, Expo development builds, Expo Router |
| Native modules | Expo Modules API, Kotlin Android, Swift iOS only where supported |
| UI | StyleSheet, custom tokens/components, Expo Blur/Linear Gradient, Reanimated, Lucide |
| State | Zustand for draft/UI; TanStack Query for remote state; React Hook Form + Zod |
| Mobile storage | Expo SQLite for request history; SecureStore for session secrets; no plaintext credentials |
| Device tools | Expo Camera, Contacts, Speech, Notifications; native UsageStatsManager, TelephonyManager, PackageManager |
| Backend | Python 3.12, FastAPI, Pydantic, SQLAlchemy, Alembic, pytest |
| Data/auth | Supabase PostgreSQL, Supabase Auth, row-level security, Supabase Realtime |
| Push | Expo Push Service backed by FCM/APNs; receipt processing |
| ML | pandas, NumPy, scikit-learn Random Forest; Logistic Regression comparator; statistical baseline; joblib |
| Build | EAS development/preview builds, Android Studio/physical device, Xcode/macOS or EAS for iOS |
| Deployment | Docker on Render or Cloud Run; GitHub Actions; separate dev/staging/prod config |
| Tests | Jest, React Native Testing Library, Maestro, pytest, physical-device matrix |

Use a mutually compatible Expo SDK/React Native combination verified against official release documentation at setup, then commit lockfiles and record versions. Do not use Expo Go for native-module verification. No Redis/Kafka/Kubernetes in MVP. Use Alembic for application tables and a single coordinated migration sequence for Supabase RLS; do not maintain duplicate competing schemas.

### 2.3 Platform capability matrix

| Signal / operation | Android-first | iOS fallback |
|---|---|---|
| QR, amount, UPI ID, in-app timing | Full | Full |
| Cellular call state | READ_PHONE_STATE, TelephonyCallback where supported; off-hook not proof of coaching | CallKit observation if supported and tested; otherwise unknown |
| Cross-app usage | User-enabled Usage Access; events may be delayed or unavailable | Unknown, no general app monitoring |
| Known remote-tool install/use | Targeted package visibility; recent usage if allowed | Unknown |
| Active screen sharing in other app | Not reliably observable; exclude from v1 | Unknown |
| Contacts | Picker or permission, local mapping | Picker or permission, local mapping |
| Background protection | Optional P1 foreground service with visible notification and applicable service type/review | No equivalent persistent monitoring promise |
| Provider handoff | ACTION_VIEW with validated URI and selected app | Provider-supported URL scheme; validate separately |

No invasive data collection to compensate for iOS restrictions. Permission denial, unsupported API, stale signal and not-applicable are distinguishable. Never use broad app inventory, call audio, call number, message surveillance or screen capture as a dependency. Android protection works in foreground without a persistent service.

## 3. Functional requirements

Each requirement is normative (shall) for its stated priority, subject to explicit partner/feasibility gates. Acceptance is observable; P0 prototype may use labelled demo adapters only for unsupported external dependencies.

| ID / priority | Requirement | Acceptance criterion |
|---|---|---|
| FR-01 P0 | Onboarding explains PAUSE boundary and allows language selection and optional consent | Denying optional access leads to usable Home with limited protection |
| FR-02 P1 | PAUSE account sign-in uses Supabase Auth; verified account required for guardian network (P0 guardian dependency) | Invalid/expired PAUSE code rejected; session restored securely |
| FR-03 P0 | Home exposes QR, UPI ID, contacts, number and recent receivers | Unsupported lookup clearly routes to fallback; no fake balance |
| FR-04 P0 | Scan QR or share UPI URI; parse without opening arbitrary URLs | Valid supported URI creates draft; invalid QR shows recoverable error |
| FR-05 P0 | Accept manual VPA and positive INR amount, store as integer paise | Reject zero, negative, malformed, overflow and >2 decimals; no floating-point money arithmetic |
| FR-06 P0 | Display receiver and source/verification status | Syntax validity not presented as verified identity; final provider confirmation required |
| FR-07 P1 | Contact picker and saved contact-to-VPA mappings with explicit save | No bulk contact upload; unmapped entry prompts manual VPA |
| FR-08 P2 | Authorised mobile-number/VPA and name resolution | No fabricated handle; unavailable service distinguished from no match |
| FR-09 P0 | Discover/select supported installed provider; preserve fixed/signed URI fields | No compatible provider displays recovery; changed provider invalidates assessment |
| FR-10 P0 | Freeze draft revision at Pay; collect feature snapshot | Double taps cause one assessment; edit/cancel invalidates stale response |
| FR-11 P0 | Execute online hybrid intelligence and validate response | Return score, level, evidence, coverage, model/policy versions and action |
| FR-12 P0 | Low observed risk proceeds without extra review if required context and provider are eligible | Exactly one handoff, no artificial delay or guaranteed safety language |
| FR-13 P0 | Medium risk asks targeted purpose/safety question then reassesses | Actual answer updates risk; back/dismiss never launches provider |
| FR-14 P0 | High risk displays actual observed/derived evidence and unavailable checks | No fabricated proof, receiver complaint or screen-share claim |
| FR-15 P0 | High risk starts persisted pre-handoff cooldown on review | Proposed 300 seconds; expiry never auto-launches; cancellation always available |
| FR-16 P0 | Guardian alert follows opt-in accepted relationship and configured conditions | Once per eligible draft revision/policy; no notification for low unless configured threshold requires review |
| FR-17 P0 | Guardian can advise cancelling/looks okay or call sender | Feedback cannot authorise money or force payment; late response marked expired |
| FR-18 P0 | Final user review enables explicit continuation after policy gates | User may cancel or leave PAUSE; edited/stale draft rechecks before launch |
| FR-19 P0 | API failure runs local rule fallback and shows limited assessment | No fabricated model score or silent low classification; unavailable guardian clearly shown |
| FR-20 P0 | Handoff launches actual provider only if validated; demo otherwise | Never capture PIN; preserve original signed request; unsupported result recoverable |
| FR-21 P0 | Persist request and provider outcome status separately from verified settlement | No automatic retry after ambiguous result; no verified-success claim from app callback alone |
| FR-22 P0 | Activity shows request timeline and evidence snapshot | Cancellation and unknown outcomes differentiated; no claim of money saved |
| FR-23 P0 | Guardian centre supports invite, acceptance, revoke and policy | Unaccepted/revoked relation cannot read or receive new alerts |
| FR-24 P1 | Safety hub offers device signals and optional background protection | Status reflects actual permission/service state, not permanent guarantee |
| FR-25 P1 | Scam checker analyses voluntarily shared text/QR/link | Explain pattern, avoid confirmed-fraud claim; no automatic navigation or background reading |
| FR-26 P1 | Awareness library, local-language warnings and articles | English/Hindi/Marathi copy reviewed; speech optional; readable text always available |
| FR-27 P2 | Practice simulator presents safe fictional scenarios | Explicit demo label; no live transfers |
| FR-28 P0 | Emergency assistance provides bank/cybercrime reporting guidance | Call/link user-initiated; cannot reverse completed transfers |
| FR-29 P1 | Incident summary exports user-selected information | Redact sensitive content; no automatic report submission |
| FR-30 P0 | Settings permit permission review, language and guardian controls | Revocation immediately reduces signal availability; no forced consent |
| FR-31 P1 | Privacy centre provides data export/deletion and account closure | Authenticated, scoped request; revocation stops future sharing; explain retention exceptions |
| FR-32 P1 | Alert inbox maintains read/unread, delivery and expired status | Duplicate pushes deduplicated by event ID; opening expired alert cannot affect new draft |

### 3.1 Critical flow and state machine

```text
DRAFT -> ASSESSING -> LOW_ELIGIBLE -> HANDOFF_READY
                   -> MEDIUM_REVIEW -> REASSESSING
                   -> HIGH_REVIEW -> COOLING -> FINAL_REVIEW
                   -> LIMITED_REVIEW -> RETRY / FINAL_REVIEW
FINAL_REVIEW -> HANDOFF_READY (explicit user confirmation)
Any pre-handoff state -> CANCELLED (terminal)
HANDOFF_READY -> LAUNCHING -> HANDED_OFF -> REPORTED_SUCCESS /
                REPORTED_FAILURE / RETURNED_CANCEL / UNKNOWN
LAUNCHING -> REJECTED only if known launch failure before execution
REPORTED_SUCCESS -> VERIFIED_SUCCESS only with authorised evidence
```

Freeze amount, VPA, original URI, provider, revision and assessment ID. Define a canonical draft hash over these fields; avoid logging sensitive content. Assessment validity proposed 2 minutes for low/medium handoff; high-risk review stores original decision and cooling deadline independently, and performs a fresh preflight/reassessment when ready. A changed context may require additional review; do not restart a completed cooldown solely due to identical evidence. A materially changed draft must start new assessment and any required cooldown. Persist timestamps and use monotonic elapsed time where possible; if clock trust is uncertain, require review, never shorten a cooldown. Background/foreground restoration must not launch automatically. One atomic transition to LAUNCHING per explicit attempt; recover interrupted LAUNCHING as UNKNOWN unless known not launched. No retry of ambiguous outcome until user independently checks provider/bank.

### 3.2 Risk policy (initial, tunable)

| Level | Policy |
|---|---|
| 0–34 low observed | Direct handoff only with valid core data, sufficient coverage and compatible provider |
| 35–69 medium | Contextual question, reassess; final acknowledgement if still medium |
| 70–100 high | Explain evidence, recommend cancellation, 300s cooldown, eligible guardian alert, explicit final review |
| Incomplete | Label limitations; local rules may still escalate; retry or explicitly acknowledge limited check under configured policy |

Guardian amount threshold may trigger additional review independent of model class. Guardian is advisory; configured no-response waiting window must be finite (proposal 300s concurrent with cooling-off); failed/offline alert never falsely reports delivery and cannot indefinitely prevent user choice. High-risk override within PAUSE is available after cooldown and review; independent external payment always outside PAUSE control. Regional warnings are tailored to actual signals, not definitive accusations.

## 4. UPI handoff and feasibility gate

Use an isolated `PaymentProviderAdapter` with `discover`, `validate`, `prepare`, `launch`, `parseResponse` methods. Android generic URI `upi://pay?pa=receiver%40example&pn=Receiver&am=500.00&cu=INR` is illustrative only; supported merchant flows may require verified merchant identifiers, transaction references or signatures. Preserve original valid signed URI unchanged. Never fabricate merchant IDs, modify signatures, scrape provider UI or bypass security rejection. Validate supported scheme/host, duplicate parameters, encoding, amount and required fields; reject malformed or unsafe requests. Keep VPA and original URI on device by default.

| Test | Gate |
|---|---|
| Static QR, personal VPA, fixed amount, original signed merchant URI | Test actual compatible apps individually; record OS/app version, type, prefilled fields, rejection |
| Android provider chooser and explicit package | Confirm installed handlers; validate package identity; no automatic launch from external link |
| iOS URL scheme | Validate supported provider-specific paths; no parity promise |
| Return/cancel/error | Verify lifecycle and response parsing; response unverified until authorised confirmation |
| Provider terms and production eligibility | Verify intended personal-payment use case with provider/partner before public release |

Phase 0 must establish both technical compatibility and permitted usage. If personal handoff fails, ship a clearly labelled prototype demonstrating the handoff boundary and pursue authorised PSP integration; do not claim live arbitrary P2P support. No real money needed for first tests. Use consenting test accounts and stop before authentication unless a permitted nominal end-to-end test is explicitly authorised. Screen 36 is a separate demo-only Google Pay frame, never an actual credential screen or imitation in production.

## 5. UI implementation specification

### 5.1 Using the exported Stitch designs

Stitch project: https://stitch.google.com/projects/13215498896574641986 . Treat the approved visuals as a reference, not as generated application logic. The complete export folder has not been inspected; apply the following import protocol once placed in the repository.

| Step | Engineering requirement / output |
|---|---|
| 1. Inventory | Store untouched exports under `design-source/stitch/`; record filename, screen ID, viewport, revision, asset licence and export type in `manifest.json` |
| 2. Map | Match each frame to Appendix A ID/route; review duplicates, merged conditional states and missing exports; record status `reference/ported/verified` |
| 3. Extract | Derive spacing, font, colours, radii, gradients, icons and content hierarchy from exported code/image; compare against design.md |
| 4. Port | Recreate native React Native components. HTML div -> View, p/span -> Text, button -> Pressable, input -> TextInput, CSS flex -> RN flexbox, fixed navigation -> Expo Router layout; replace DOM APIs and CSS-only effects |
| 5. Assets | Copy licensed icons/images to mobile assets; optimise PNG/WebP, use vector icons; no screenshot as interactive UI; avoid remote placeholder assets |
| 6. Bind | Replace static amounts, receivers, score, timer and guardian status with typed view models from stores/API; implement every interaction/state in Appendix A |
| 7. Validate | Compare screenshots to exported references on 393x852 dp and real small/large devices; check keyboard, safe area, scrolling, text scaling, loading/errors and dark theme |
| 8. Maintain | Keep design tokens central, update mapping and screenshots in PRs; no unreviewed generated code in payment logic |

Do not embed the exported website in a WebView for payment, permissions or risk review. If Stitch exports JSX for web, reuse layout concepts, not React DOM elements, Tailwind classes or browser event handlers. If exports are images only, recreate the native hierarchy manually. Screen 36 may use a demo reference image but never ask for banking credentials. Actual UPI app is externally launched.

### 5.2 Design system and component contract

Obsidian Glass: background #091419; deep petrol #193C42; glass #14272D; raised #20363B; jade #C1E7D8; primary text #F4F5EF; secondary #B6C8C8; muted #9BAEB1; amber #E8B978; coral #F2A19A. Use Manrope with script-appropriate Roboto/Noto Sans fallbacks; amount 48sp, heading 28sp, body 16sp; 20dp side padding, 16dp component spacing, 20–24dp cards, 16dp buttons, 28dp sheets, 56dp primary button, >=48dp touch areas. Reference canvas 393x852 dp; use responsive layout rather than fixed coordinates. Tint and borders approximate glass on low-end devices; live blur optional, never at expense of readability or speed.

| Component | Inputs / responsibility |
|---|---|
| GlassSurface / GlassButton | Token variant, disabled/loading, accessibility label, press feedback |
| PaymentHeader / ReceiverCard | Actual source, VPA, verification status; no fabricated check mark |
| AmountKeypad / ProviderSelector | Integer-paise draft, input validation, compatibility status |
| RiskMeter / EvidenceRow | Assessment score, label, observed/derived/unavailable, timestamp; no probability claim |
| ReviewSheet / CooldownTimer | Persisted state, deadline, allowed actions, no side effects on render |
| GuardianStatus / GuardianAlertCard | Delivery/response enum, authorised summary, advisory controls |
| Empty/Error/OfflineState | Recovery action, clear limited assessment and provider status |
| AppShell | Home 09, Activity 40, Safety 49, Profile 60; hide tabs in focused payment flows |

### 5.3 UI development order and acceptance

Start with Home 09, amount 17, high risk 27/evidence 28, cooling 29, guardian alert 47 and handoff 35/36. Next build QR/receiver/provider and normal/medium/incomplete/outcome states; then onboarding, history, guardian setup and safety/settings. Each frame must display actual state rather than hardcoded prototype data; demo fixtures isolated by build flag. Reuse screen components for conditional frames, not 66 separate Activities. Test TalkBack, VoiceOver, font scaling to 200%, reduced motion, contrast 4.5:1 for normal text, error messages independent of colour, Hindi/Marathi text wrapping, keyboard avoidance and Android back. The exact approved design is the visual target, subject to accessibility and honest status copy.

## 6. PAUSE Intelligence: ML technical requirements

### 6.1 Training data and provenance

Use the supplied V1 dataset: 10,000 artificial payment requests, 6,000 legitimate and 4,000 suspicious; train 7,000, validation 1,500, test 1,500. Scenario cohorts are disjoint but categories recur across partitions. This is synthetic internal testing, not external validation. No model has been trained as of the baseline. Generator seed 42. Do not use real banking credentials or fabricate receiver reputation. Dataset README is the feature contract; use the reserved receiver-risk column only after an authorised feed and retraining.

| Feature group | V1 predictors (explicit allowlist) |
|---|---|
| Transaction | amount, amount_to_baseline_ratio, is_new_receiver, receiver_request_count, payment_velocity_24h, payment_purpose, payment_source |
| Device/context | active_call, call_duration_seconds, recent_remote_app_install, recent_remote_app_usage, communication_app_switch_count, unusual_session_time |
| Behaviour/history | amount_entry_duration_ms, amount_edit_count, receiver_edit_count, receiver_id_pasted, session_duration_seconds, previous_warning_dismissals, history_count |

Exclude record_id, scenario_group, scenario, split, platform, is_suspicious from predictors; platform only for evaluation. Exclude receiver_risk_score (all blank). Use binary target is_suspicious. Never pass scenario labels to inference. Normalize amount from integer paise into INR for model parity. Source categories qr/upi_id/saved_contact/shared_link; unknown categories map safely. No real VPA needed in feature payload. Unknown fields remain null; include missingness indicators and feature availability metadata outside model.

### 6.2 Feature collection contract

| Signal | Source and meaning | Availability / validation |
|---|---|---|
| Amount and receiver familiarity | Current draft and local request records | Amount positive; familiarity unknown if no history, not confirmed new bank payee |
| Median amount and ratio | Rolling local request baseline | At least 10 prior suitable requests (proposal), no division by zero |
| Frequency / receiver count | Prior requests only, exclude current | Rolling 24h frequency, timestamps, no duplicate draft revisions |
| Purpose / source | User input and actual entry method | Unknown before answer; do not infer scam category from label |
| Call / duration | Native observed state / elapsed time | Unknown if unavailable; off-hook may include dialling; no audio |
| Remote-tool install/use | Targeted package checks / permitted recent usage | Proposed 48h install, 30min use windows; verify implementation; not active remote access |
| App switching | Permitted recent events | Proposed 5min window, aggregate counts, no raw app timeline upload |
| Timing / edits / paste | In-app event counters | Monotonic timings; paste only explicit in-app event; no keyboard surveillance |
| Prior warnings | Local recent distinct review events | Proposed 30d window; not proof of malicious intent |

Match collection windows to generator definitions before training; if generator semantics differ, regenerate/version data rather than silently changing runtime meaning. Cap outliers, reject invalid types, log schema errors without raw financial data. Maintain request baseline separately from verified settlement; exclude cancelled, demo and flagged requests from trusted baseline by default; avoid poisoning by limiting update frequency and using robust median/MAD. Baseline cold start is unknown, not zero risk.

### 6.3 Training and evaluation pipeline

1. Inspect provided CSVs, verify schema, label distribution, duplicate IDs, group separation and missingness. Freeze hashes and generator version. Fit preprocessing only on train: numeric median + missing flags; categorical constant unknown + one-hot encoder. Use explicit allowlist, not auto-select every column.
2. Train Logistic Regression baseline and Random Forest (starting 150 trees, max_depth 8, min_samples_leaf 5, balanced class weight, seed 42). Evaluate candidate hyperparameters on validation only. Train/evaluate first-Pay with purpose masked to unknown, then post-question with actual answer; prevent answer availability leakage. Test reduced iOS and denied-permission masks.
3. Create independently authored edge cases, legitimate large payments, normal call/remote support, slow-burn no call, familiar-payee scam, cold start and inconsistent signals. Compare rules-only, ML-only and hybrid. Tune thresholds and weights on validation; reserve final test for one final evaluation. Report recall, precision, F1, FPR, confusion matrix and p50/p95 latency by platform and scenario. Synthetic class prevalence is artificial; do not claim calibrated probability or real-world accuracy.
4. Persist fitted pipeline with joblib plus schema, metadata, evaluation, training hashes and policy. Load only trusted internal artefacts, verify checksum at startup, pin package versions. No arbitrary uploaded model loading. Rollback to last approved model or labelled rules-only degraded mode.

### 6.4 Fusion, evidence and offline fallback

Initial candidate score = 0.45 ML + 0.40 rule + 0.15 personal anomaly, each 0–100. This is a design hypothesis, not measured. Tune via validation; compare against rules-only. If baseline unavailable, use separately validated missing-component policy rather than assigning zero; if ML unavailable use rules-only labelled mode. Strong evidence combinations may impose a minimum escalation floor, specified in versioned policy; absence of signals never guarantees safety. Proposed evidence codes: ACTIVE_CALL, AMOUNT_ABOVE_BASELINE, NEW_RECEIVER, RECENT_REMOTE_TOOL_USE, PURPOSE_ADVANCE_FEE, LIMITED_CONTEXT. Evidence must trace to a real feature and observation time; global model feature importance is not individual explanation. SHAP optional later; deterministic observed evidence is required now.

Local TypeScript fallback shares versioned rule JSON and golden tests with Python. Show assessment mode ONLINE_HYBRID / OFFLINE_RULES / RULES_ONLY / INCOMPLETE; never fake ML output. Required core fields: valid amount, receiver, source, draft revision. Optional coverage is explicit (applicable vs available). Proposed low-risk eligibility requires sufficient context or review under limited mode; tune coverage policy in Phase 2. If policy unavailable, use bundled safe fallback with clear limitations. On-device model export (ONNX or compatible runtime) is future work, not MVP dependency.

### 6.5 Model deliverables and acceptance

`pause_model_v1.joblib`, `feature_schema_v1.json`, `model_metadata.json`, `risk_policy_v1.json`, `evaluation_report.json`, confusion matrix, training script and golden vectors. Acceptance: reproducible training; zero feature leakage; API schema parity; evaluation report with measured synthetic metrics; all critical safety cases reviewed; no fabricated evidence; missingness and offline handling tested. Proposed prototype goals (not results): p95 warm server inference <100ms, end-to-end assessment <1.5s on test network, synthetic recall >=80% and FPR <=20% as initial targets subject to validation. If targets fail, document limitations and keep deterministic safeguards; no production launch based on synthetic metrics. Collect consented controlled observations and partner data later.

## 7. Data architecture

### 7.1 Storage boundaries

Mobile SQLite stores drafts, original URI, receiver mappings, request timeline, signal summaries and preferences; SecureStore stores session secrets. Avoid plaintext backups of sensitive local data; encrypt sensitive fields with platform-backed keys where feasible, disable insecure backup paths and document limitations. Server stores minimised risk features/results, guardian relationships and permitted alerts; VPA stays local unless explicit authorised lookup/sharing requires it. Do not store raw address book, call audio, bank PIN/OTP, screenshots of bank screens or full device usage logs.

| Entity | Key fields / constraints |
|---|---|
| local.payment_drafts | id UUID, revision int, amount_paise int64, currency INR, encrypted receiver/URI, source, provider, state, deadline, hash, updated_at |
| local.request_history | request_id, revision, outcome enum, evidence snapshot, provider response summary, timestamps; distinct from settlement |
| local.receivers | id, local contact mapping, VPA, user label, source, verification status; explicit save/remove |
| local.baseline | history_count, median, MAD, timing stats, version, computed_at; exclude demo/flagged records |
| profiles | auth user_id PK, locale, created_at, status |
| consent_events | user_id, capability, granted/revoked, notice_version, timestamp; append-only |
| devices | id, owner_id, platform, encrypted push token, last_seen, revoked_at |
| guardian_relationships | id, sender_id, guardian_id, status pending/accepted/revoked/expired, invitation expiry; unique active pair |
| guardian_policies | sender_id, enabled, threshold_paise nullable, notify_levels, timeout_seconds, share_fields, version |
| assessments | id, owner_id, request_id, revision, draft_hash, schema/model/policy versions, mode, score nullable, risk_level, coverage, evidence JSON, expires_at |
| guardian_alerts | id, assessment_id, relationship_id, request_revision, minimal summary, status, expires_at; unique assessment/relationship |
| guardian_responses | id, alert_id, responder_id, advice enum, timestamp; unique active response per alert |
| notification_outbox | event_id, recipient, payload reference, delivery state, attempts, next_attempt; idempotent |
| audit_events | actor, action, target opaque ID, timestamp, outcome; no raw payment data |
| awareness_content | id, locale, category, version, reviewed_at, publication status |
| incident_reports | owner_id, user-selected redacted details, status, created_at; optional P1 |

All server IDs UUID; UTC timestamps; foreign keys and unique constraints; owner/time and status indexes. RLS default deny, owner-scoped assessments, accepted-relationship scoped alerts only; guardian sees selected summary not sender history. Backend must verify JWT issuer/audience/expiry and authorisation on every operation; service-role key never shipped to client. Realtime subscriptions restricted by RLS. Proposed retention: assessments/alerts 90 days, security audit 180 days, push tokens until revoked, local history user-controlled; confirm legal/operational retention before production. User deletion cascade or anonymise subject to documented obligations.

## 8. API and integration contracts

HTTPS JSON `/api/v1`; Supabase JWT bearer token for account routes; if local-only use offline engine until approved anonymous/session API designed. Authenticated cloud risk assessment for MVP online flow. Every mutation accepts idempotency key; correlate request ID and revision. Standard error `{code,message,retryable,request_id}`; 400 invalid, 401 unauthenticated, 403 forbidden, 404 unavailable, 409 stale/conflict, 422 schema, 429 rate limited, 503 unavailable. No raw sensitive values in logs.

| Method / path | Request / result |
|---|---|
| POST /risk/assess | draft_id, revision, draft_hash, schema_version, platform, feature snapshot -> assessment |
| POST /risk/reassess | prior assessment ID, same draft binding, actual purpose/answers, refreshed signals -> new assessment |
| GET /risk/config | supported schema, policy version, rule config/checksum; cache with version |
| POST /guardians/invite | intended contact channel or invite token -> expiring invitation |
| POST /guardians/accept | invitation token -> verified relationship |
| GET /guardians | caller's authorised relationships |
| DELETE /guardians/{id} | revoke relation and future alert access |
| PUT /guardians/policy | enabled, threshold, levels, sharing and timeout -> versioned policy |
| POST /guardian-alerts | assessment_id, idempotency key -> eligible authorised alerts; server validates policy |
| GET /guardian-alerts/{id} | authorised minimal alert summary |
| POST /guardian-alerts/{id}/response | advice, revision/idempotency -> response or expired |
| POST /devices/register | platform, push token -> device ID |
| DELETE /devices/{id} | revoke token |
| GET /awareness | locale, version -> reviewed content |
| POST /scam/check | voluntarily supplied text or parsed QR -> indicative evidence (P1) |
| POST /privacy/export / delete | authenticated request -> status (P1) |
| GET /health / ready | service liveness / model readiness; no secrets |

### 8.1 Risk payload example (illustrative)

```json
{
  "draft_id": "uuid", "revision": 2,
  "draft_hash": "canonical-sha256", "schema_version": "1.0",
  "platform": "android", "amount_paise": 8000000,
  "features": {
    "amount_to_baseline_ratio": 12.31,
    "is_new_receiver": true, "history_count": 24,
    "active_call": true, "recent_remote_app_usage": null,
    "payment_purpose": "unknown", "payment_source": "upi_id"
  },
  "availability": {
    "active_call": "observed",
    "recent_remote_app_usage": "permission_denied"
  }
}
```

Full production request uses all allowlisted feature names or explicit nulls; server derives amount INR and validates required fields. Metadata per signal includes source, observed_at and availability reason. Server cannot treat client-supplied device signals as independently verified facts; this is consumer assistance, not trusted bank authorisation.

```json
{
  "assessment_id": "uuid", "draft_id": "uuid", "revision": 2,
  "draft_hash": "canonical-sha256", "mode": "ONLINE_HYBRID",
  "model_version": "1.0.0", "policy_version": "1.0.0",
  "risk_score": 91, "risk_level": "HIGH",
  "coverage": "PARTIAL", "expires_at": "UTC timestamp",
  "evidence": [
    {"code": "ACTIVE_CALL", "type": "OBSERVED"},
    {"code": "AMOUNT_ABOVE_BASELINE", "type": "DERIVED",
     "value": 12.31}
  ],
  "unavailable_checks": ["RECENT_REMOTE_APP_USAGE"],
  "intervention": {"action": "COOLING_OFF",
    "duration_seconds": 300, "guardian_eligible": true}
}
```

Example values are fictional; score is a risk indicator. Client rejects stale/mismatched response, unsupported schema or invalid enum. API never returns bank authorisation or UPI PIN request. Generate TypeScript contract from OpenAPI and use Zod runtime validation. Guardian notification uses opaque alert ID and generic lock-screen message; fetch details after authentication. Push acceptance is not delivery/read; process receipts, retry bounded with backoff, deduplicate responses, revoke invalid tokens. Supabase Realtime updates UI; poll on resume if missed.

## 9. Nonfunctional requirements and safeguards

| ID | Requirement / acceptance target (proposed) |
|---|---|
| NFR-01 | Warm risk API p95 <1.5s end-to-end on documented test network; timeout 3s then labelled fallback; measure not claim |
| NFR-02 | UI remains responsive; no blocking native calls; camera/monitors stopped when not needed; no persistent ML polling |
| NFR-03 | Offline request entry and local review usable; guardian/cloud unavailable explicitly indicated |
| NFR-04 | TLS, secure token storage, least privilege, RLS and server-side ownership checks; no secrets in build or logs |
| NFR-05 | Rate-limit auth, invitations and alerts; idempotency, stale-event handling, bounded retries, no automatic uncertain payment retry |
| NFR-06 | Accessibility: 48dp targets, 4.5:1 text contrast, scalable text, screen-reader labels, reduced motion, no colour-only risk |
| NFR-07 | Device matrix: Android API 29+ proposed, test API 29/31/33/34+ and current supported versions; min target and store rules verified at build; iOS 16+ proposed subject to Expo compatibility |
| NFR-08 | Privacy: explicit capability consent, data minimisation, export/delete, accurate protection state, documented retention |
| NFR-09 | Observability: redacted request IDs, latency, failure category, model/policy version, delivery status; no raw VPA/URI in telemetry |
| NFR-10 | Build reproducibility: pinned dependencies, CI, signed release, SBOM/dependency scan, trusted model checksums |
| NFR-11 | Separation of demo and live environments, distinct labels, synthetic fixtures never mixed with real history |
| NFR-12 | Regulatory/provider review before release: applicable privacy law, Play/App Store sensitive permissions, UPI provider terms; no claim of certification |

### 9.1 Threat model

| Threat | Control / test |
|---|---|
| Malicious QR or URI | Strict parser, allowlisted scheme/host, duplicate-field rejection, no automatic execution |
| Draft tampering / stale response | Immutable revision + hash binding; re-assess changed draft |
| Duplicate launch / uncertain callback | Atomic launch state, explicit action, unknown outcome; no auto retry |
| Guardian abuse / account takeover | Verified acceptance, revoke, scoped data, rate limits, advisory only |
| Sensitive push or logs | Opaque ID, authenticated detail retrieval, redaction and retention |
| Missing signals / poisoned baseline | Explicit missingness, conservative fallback, exclude risky/demo requests, robust stats |
| Model supply-chain compromise | Trusted artefacts/checksum, pinned versions, independent review |
| Provider spoofing | Discover compatible packages, verify expected identity where possible, no generic arbitrary URL |
| Device compromised / clock manipulation | Do not promise tamper-proof enforcement; re-review if integrity/time uncertain |

## 10. Repository, implementation and verification plan

```text
pause/
  apps/mobile/app/               # Expo Router routes
  apps/mobile/components/        # shared native glass UI
  apps/mobile/features/          # payment, risk, guardian, safety
  apps/mobile/modules/           # device intelligence, UPI adapter
  apps/mobile/services/          # API, local db, notifications
  apps/mobile/theme/             # design tokens
  services/backend/app/          # FastAPI routers and services
  packages/intelligence/         # Python features, rules, models, policy
  packages/contracts/            # OpenAPI, generated TS, schema
  packages/risk-config/          # versioned rules and golden vectors
  ml/data/                       # supplied synthetic splits
  ml/training/ ml/evaluation/ ml/artifacts/
  supabase/migrations/           # coordinated RLS/data migrations
  design-source/stitch/          # untouched exports and manifest
  docs/                          # srs.md, design.md, interactions.md
  .github/workflows/
```

### 10.1 Milestones and exit criteria

| Phase | Scope / exit criteria | Planning effort |
|---|---|---|
| 0 feasibility | Expo Dev Client on physical Android, minimal UPI adapter test matrix, native signal inventory, Stitch export mapping; record blockers | 0.5–1 day |
| 1 foundation | Native UI shell, design tokens, navigation, auth/local DB, draft state machine; QR/UPI ID/amount working | 1–2 days |
| 2 intelligence | Rules API first, synthetic RF/LR training, evaluation, fusion, evidence, offline golden vectors; real API returns valid result | 2–4 days parallel |
| 3 interventions | Medium purpose, high review, cooldown persistence, final acknowledgement, outcomes, activity; no duplicate launch | 1–2 days |
| 4 guardian | Accepted relationship, push delivery, real-time advice, revocation and timeout; two-device test | 1–2 days |
| 5 hardening | Safety/permissions, accessibility, iOS reduced flow, regression, demo/video, security review | 1–2 days |

Estimates are developer planning ranges, not commitments. With 3–4 people parallel, target a roughly one-week core prototype conditional on provider feasibility. ML remaining effort approximately 19–29 working hours from earlier planning; dataset exists, model not trained. Prioritise Android; iOS must compile and handle missing signals but not delay core demonstration. Frontend can use typed rules API/mock fixtures in development until trained model is available, with conspicuous demo flag. No need for GPU.

### 10.2 Acceptance and traceability matrix

| Test | Requirements | Expected outcome |
|---|---|---|
| AT-01 QR/manual amount | FR-03–09 | Valid draft; invalid request and unmapped number recoverable |
| AT-02 normal request | FR-10–12,20 | Low eligible -> one supported handoff; no PIN in PAUSE |
| AT-03 genuine large/family call | FR-11–14 | No automatic high solely from amount/call; evidence correct |
| AT-04 live coaching | FR-14–18 | Actual or labelled demo signals, high review, cooldown, guardian advice |
| AT-05 slow-burn | FR-13–14 | Purpose question changes assessment even with no call |
| AT-06 offline/denied/iOS | FR-19,30 | Explicit missing signals, fallback or review, no silent safe result |
| AT-07 edit / double tap | FR-10,18,20 | Stale result ignored, revision changed, no duplicate launch |
| AT-08 kill/reopen/clock | FR-15,18 | Persisted review; no automatic launch or shortened timer |
| AT-09 guardian pending/revoke | FR-16–17,23 | Correct access, one alert, finite timeout, revoked access denied |
| AT-10 provider rejected/unknown | FR-20–22 | Correct outcome distinction, no blind retry or false settlement |
| AT-11 privacy/security | NFR-04–05,08–11 | RLS isolation, token redaction, no banking credentials, demo separation |
| AT-12 UI parity/accessibility | NFR-06, section 5 | Reference comparison, all key states, readable and keyboard-safe |
| AT-13 ML evaluation | section 6 | Measured synthetic report, leakage checks, platform slices, no real-world claims |
| AT-14 emergency | FR-28–29 | User-initiated official help, no automatic reversal or reporting |

### 10.3 Definition of done and release gates

P0 is complete only when functional core is demonstrable, actual and simulated capabilities clearly separated, critical tests pass, model version and evaluation documented, guardian access tested, no credential handling, and design mapping reviewed. Public release additionally requires validated provider authorisation/terms, security assessment, applicable privacy/legal review, store permission approval, real-world model validation and operational monitoring. The official cybercrime assistance details must be checked before release (India 1930 and https://cybercrime.gov.in/ are intended references). PAUSE Connect remains future scope: bank/UPI host passes sanitised features, retains payment authority and validates policy in shadow mode before enforcement.

## 11. Open decisions and risks

| Item | Owner / resolution |
|---|---|
| Arbitrary personal UPI Intent acceptance | Native lead: Phase 0 matrix and provider terms; no claim until validated |
| Mobile-number resolution | Product/backend: authorised provider or local mapping only |
| Exported Stitch bundle mapping | UI lead: import actual code/images, verify all frames; current link content not inspectable |
| Runtime feature windows vs synthetic generator | ML lead: audit and version schema before training |
| Thresholds, cooldown, coverage and guardian policy | Product/ML: proposed values validated before release |
| Real fraud data and accuracy | ML lead: synthetic-only prototype; partner/consented validation later |
| iOS limitations and provider schemes | Native lead: reduced coverage tests, no forced parity |
| Privacy/retention and permissions | Security/product: jurisdiction and store review before public deployment |

### Engineering reference links

- [Expo native modules](https://docs.expo.dev/modules/overview/) and [development builds](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android UsageStatsManager](https://developer.android.com/reference/android/app/usage/UsageStatsManager) and [package visibility](https://developer.android.com/training/package-visibility)
- [Google Pay India Android integration](https://developers.google.com/pay/india/api/android/in-app-payments) (merchant-oriented, not proof of arbitrary P2P support)
- [Supabase row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security) and [Expo push notifications](https://docs.expo.dev/push-notifications/overview/)
- [scikit-learn model persistence](https://scikit-learn.org/stable/model_persistence.html)

These links are implementation references, not certification or evidence of completed testing.

# Appendix A. Complete screen-level interaction specification

The following source specification is retained for developer traceability. Screen IDs and routes are preserved; main SRS priorities and policy take precedence. In particular, local inference here means the local rule fallback in MVP, not an embedded Python model; online hybrid inference runs on FastAPI. Screen 36 stays demo-only. Guardian advice never constitutes bank authorisation.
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
