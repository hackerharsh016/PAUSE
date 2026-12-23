# PAUSE Safe Pay — Project Context Reference

> **Status:** Derived initialisation reference (2026-12-23). **Not a replacement** for `docs/srs.md` v1.0 or `rules.md`. No application code, trained model, or live payment integration exists yet.

## 1. Document Precedence & Authority

1. Latest explicit owner decisions and product/security invariants (`GEMINI.md`, `rules.md`).
2. `docs/srs.md` v1.0 (normative functional, nonfunctional, ML, data, API, and threat-model requirements).
3. `docs/srs.md` Appendix A & `docs/PAUSE_Screen_Interactions_and_Flows.md` (66 screen IDs, routes, state transitions).
4. Approved `UI/` exports (`code.html`, `screen.png`/`.jpg`) + `docs/design.md` (Obsidian Glass appearance; subject to SRS honesty, accessibility, and security rules).
5. Engineering guides: `docs/architecture.md`, `docs/contracts.md`, `docs/ml_protocol.md`, `docs/environment.md`, `docs/git_workflow.md`, `docs/ui_import.md`, `docs/test_matrix.md`, `docs/traceability.md`, `docs/decisions.md`.
6. Task prompts (`tasks/01_*.md` – `tasks/10_*.md`) as bounded sequential work packages.

## 2. Product Definition & Boundaries

- **Problem:** Socially engineered UPI payments where a genuine account holder authorises a transfer while being coached, rushed, or deceived — covering both live-coaching scams (with active calls/remote tools) and slow-burn scams (advance-fee, investment, refund — even without an active call).
- **Solution:** PAUSE captures intended receiver and amount *before* handing off to an existing UPI app, evaluates contextual risk via a hybrid intelligence engine, explains observed/derived/unavailable evidence, and introduces proportionate pre-handoff friction.
- **Two products:**
  - **PAUSE Safe Pay (current scope):** Standalone, Android-first React Native (Expo Dev Build) payment-initiation and scam-prevention app.
  - **PAUSE Connect (future scope):** Institutional SDK/API allowing banks/payment providers to reuse the pure Python intelligence package (`packages/intelligence`). No Connect consumer UI or deployed service in this sprint.
- **Strict boundaries (never violate):**
  - PAUSE does **not** hold funds, bind bank accounts, display bank balances, collect UPI PINs / bank OTPs / banking passwords, execute transfers, scrape third-party apps, use AccessibilityService automation, draw overlays over third-party apps, or claim bank-level blocking / recovery guarantees.
  - PAUSE account verification codes (Supabase Auth) must be visibly distinguished from bank OTPs.
  - The user always retains the final payment decision. Cooling-off delays PAUSE handoff only — it never holds funds.
  - Guardian feedback is opt-in, consent-based, and strictly advisory — it never authorises or blocks funds.
  - Screen 36 (`/demo/external-google-pay`) is demo-only; never imitate real provider credential entry.

## 3. Actors & Priorities

| Actor | Role |
|---|---|
| Sender | Initiates draft, grants optional permissions, reviews evidence, cancels or continues |
| Guardian | Accepts invitation, receives permitted minimal summary, contacts sender, gives advisory feedback |
| PAUSE Backend Operator | Maintains policies, model versions, delivery monitoring; no authority over user funds |
| External UPI Provider | Verifies receiver, selects bank account, authenticates, executes supported payment |
| Future Institutional Partner | Integrates PAUSE Connect via separately authorised contract |

Priority tiers: **P0** core prototype required; **P1** extended after core; **P2** optional or partner-dependent.

## 4. Android-First Strategy & Platform Capability Matrix

| Capability | Android (Primary) | iOS (Reduced Fallback) |
|---|---|---|
| QR, amount, UPI ID, in-app timing | Full | Full |
| Cellular call state | `READ_PHONE_STATE`, `TelephonyCallback` (off-hook ≠ proof of coaching; no number/audio) | CallKit if supported and tested; else `unknown` |
| Cross-app usage | Optional user-enabled `UsageStatsManager` (5m switches, 30m tool use proposals) | `unknown` (no general monitoring) |
| Known remote-tool install/use | Targeted `PackageManager` `<queries>` + permitted usage; **no** `QUERY_ALL_PACKAGES` | `unknown` |
| Active screen sharing in other app | Not reliably observable; excluded from v1 | `unknown` |
| Contacts | Picker or permission; local mapping only (no bulk upload) | Picker or permission; local mapping only |
| Background protection | Optional P1 foreground service (policy-compliant, visible notification); default foreground-only | No persistent monitoring promise |
| Provider handoff | `ACTION_VIEW` validated URI + selected package (feasibility-gated) | Provider-specific URL scheme (separately gated) |

Unavailable, denied, stale, unsupported, and not-applicable signals are explicitly typed and **never** silently coerced to `false` or safe.

## 5. Approved Technology Stack

| Layer | Locked Choice (verify exact SDK/dep compatibility in Task 01) |
|---|---|
| Mobile | React Native, TypeScript, Expo Development Builds (CNG + config plugins), Expo Router |
| Native Modules | Expo Modules API — Kotlin (`pause-device-intelligence`, `pause-upi-adapter`), Swift/stub fallback |
| UI | Native RN `StyleSheet`, custom Obsidian Glass tokens/components, `expo-blur`, `expo-linear-gradient`, Reanimated, licensed vector icons (no WebView / Tailwind runtime) |
| State & Forms | Zustand (draft/UI), TanStack Query (remote), React Hook Form + Zod |
| Local Storage | `expo-sqlite` (drafts, history, baseline, receiver mappings; sensitive-field protection plan), `expo-secure-store` (session tokens) |
| Device APIs | `expo-camera`, `expo-contacts`, `expo-speech`, `expo-notifications`; native `UsageStatsManager`, `TelephonyManager`, `PackageManager` |
| Backend | Python 3.12, FastAPI, Pydantic v2, SQLAlchemy, Alembic (single app migration chain including RLS), pytest, ruff |
| Cloud / Auth / Push | Supabase Auth (JWT signature/issuer/audience/expiry), PostgreSQL + deny-by-default RLS, Realtime, Expo Push (FCM/APNs) |
| ML / Intelligence | Pure Python `packages/intelligence` (no FastAPI imports), pandas, NumPy, scikit-learn (LR comparator + RF), median/MAD stats, joblib (checksum + pinned deps) |
| Contracts | `packages/contracts` (OpenAPI `/api/v1` → generated TS + Zod); `packages/risk-config` (shared policy JSON + golden vectors) |
| Testing | Jest, RNTL, Maestro, pytest, physical Android device matrix (API 29+ proposed) |
| Build / CI | EAS dev/preview profiles, local Android Studio/Gradle, Docker (local backend/Supabase), GitHub Actions |

## 6. Target Monorepo Architecture

```text
UI/                            # Untouched Stitch reference exports (66 screen dirs)
ML data/                       # Untouched original synthetic dataset v1 files
docs/                          # SRS, design, interactions, prompts, guides, manifests, initialisation/
apps/mobile/                   # Expo Router TypeScript app (app/, components/, theme/, features/, stores/, services/, database/, assets/)
  modules/pause-device-intelligence/
  modules/pause-upi-adapter/
services/backend/              # FastAPI routers, auth, services, SQLAlchemy, Alembic migrations, tests
packages/intelligence/         # Pure Python risk engine (shared with future PAUSE Connect)
packages/contracts/            # Versioned OpenAPI, JSON schema, generated TS types
packages/risk-config/          # Versioned rule/policy JSON + Python/TS golden vectors
ml/data/v1/                    # Verified read-only working copies (from ML data/)
ml/training/ ml/evaluation/ ml/artifacts/
supabase/                      # Local auth/realtime config only (no duplicate app DDL)
.github/workflows/
```

Note: Root `UI/` replaces the SRS's proposed `design-source/stitch/` path per `docs/architecture.md` / ADR-05.

## 7. PAUSE Intelligence (Hybrid ML + Rules + Anomaly)

- **Allowlist:** Exact 20 predictors (`docs/ml_protocol.md`); target `is_suspicious`; excludes `record_id`, `scenario_group`, `scenario`, `split`, `platform` (slice only), and blank `receiver_risk_score`.
- **Preprocessing (train-only fit):** Numeric median + missing indicators; categorical constant `unknown` + `OneHotEncoder(handle_unknown='ignore')`.
- **Models:** Logistic Regression baseline comparator + Random Forest (initial: 150 trees, `max_depth=8`, `min_samples_leaf=5`, `class_weight='balanced'`, seed 42).
- **Purpose handling:** Mask `payment_purpose` to `unknown` for initial Pay assessment; evaluate post-question reassessment with actual user answer only.
- **Fusion hypothesis (validation-tuned before final test):** `0.45 * ML + 0.40 * rules + 0.15 * statistical_anomaly` (0–100 indicator, **not** calibrated fraud probability). Proposed thresholds: Low `0–34`, Medium `35–69`, High `70–100`, plus `INCOMPLETE` / limited context policy.
- **Modes:** `ONLINE_HYBRID`, `RULES_ONLY`, `OFFLINE_RULES` (TS shared JSON + golden vectors; never fakes ML score), `INCOMPLETE`.
- **Baseline:** Robust median/MAD over local trusted request history (`>=10` suitable prior requests proposed; excludes demo/cancelled/flagged; cold start is `unknown`, not zero risk).
- **Evidence:** Deterministic per snapshot (`OBSERVED`, `DERIVED`, `UNAVAILABLE`) with source and timestamp. Global feature importance is never presented as an individual explanation.
- **Proposed synthetic prototype targets (not measured results):** Recall >= 80%, FPR <= 20%, warm inference p95 < 100 ms, end-to-end API p95 < 1.5 s (timeout 3 s → labelled fallback).

## 8. Payment Draft Lifecycle & State Machine

```text
DRAFT -> ASSESSING -> LOW_ELIGIBLE -> HANDOFF_READY
                   -> MEDIUM_REVIEW -> REASSESSING
                   -> HIGH_REVIEW -> COOLING -> FINAL_REVIEW
                   -> LIMITED_REVIEW -> RETRY / FINAL_REVIEW
FINAL_REVIEW -> HANDOFF_READY (explicit user confirmation after policy)
Any pre-handoff state -> CANCELLED (terminal)
HANDOFF_READY -> LAUNCHING (atomic) -> HANDED_OFF -> REPORTED_SUCCESS / REPORTED_FAILURE / RETURNED_CANCEL / UNKNOWN
LAUNCHING -> REJECTED (only known pre-launch failure)
REPORTED_SUCCESS -> VERIFIED_SUCCESS (only with authorised evidence; not implemented in MVP)
```

Key invariants:
- Amounts strictly **integer paise** (INR); decimal strings parsed without floating-point arithmetic; bounded safe integer limits.
- Immutable `revision` + canonical SHA-256 `draft_hash` bind receiver, amount, currency, source/original URI, provider, and assessment. Meaningful edits invalidate eligibility.
- Preserve valid signed/fixed URIs byte-for-byte.
- Assessment TTL proposed `120 s` (low/medium); high-risk cooling-off default proposed `300 s`, persisted with monotonic elapsed + UTC deadline; uncertain clock never shortens cooldown; expiry **never** auto-launches.
- One assessment in flight per revision; one atomic `LAUNCHING` per explicit attempt; interrupted/ambiguous handoff → `UNKNOWN` with **no** automatic retry.

## 9. Guardian Network

- Opt-in accepted relationship required (`pending` / `accepted` / `revoked` / `expired`); hashed opaque expiring one-time invitation token; no self-invite or duplicate active pair.
- Alerts unique per eligible revision / relationship / policy (transactional idempotency); cancelled/stale reviews cannot trigger late alerts; offline assessments cannot create server alerts.
- Generic push notification with opaque event ID → authenticated detail fetch (no raw VPA, URI, PIN, or history on lock screen).
- Delivery states kept honest: `QUEUED`, `SUBMITTED`, `RECEIPT_ACCEPTED`, `DEVICE_ACKNOWLEDGED`, `FAILED`, `EXPIRED`.
- Finite concurrent wait window (proposed `300 s`); no response is never approval; advice is advisory only.

## 10. Security, Privacy & Design System

- **Security:** Supabase JWT verification (signature, issuer, audience, expiry); deny-by-default RLS on all app tables + backend ownership checks; SecureStore for tokens; platform-backed local sensitive-field protection + backup review; strict URI parser; rate limits & idempotency (`409` on conflicting body); redacted logs; trusted joblib checksums; zero secrets in Git/mobile config.
- **Privacy:** Separate contextual consent; immediate revocation → `unknown`; no bulk contact upload, SMS/call-log/audio/number, clipboard surveillance, screen capture, or raw app timelines. Proposed retention: 90 d assessments/alerts, 180 d audit, tokens until revoked.
- **Design System (Obsidian Glass):** `#091419` obsidian, `#193C42` petrol, `#14272D` glass, `#20363B` raised, `#17292E` sheet, `#C1E7D8` jade (action/low), `#F4F5EF` pearl, `#B6C8C8` secondary, `#9BAEB1` muted, `#E8B978` amber (medium), `#F2A19A` coral (high). Manrope + Roboto + Noto Sans Devanagari (English, Hindi, Marathi). 48 dp touch targets, 4.5:1 contrast, no colour-only risk, 200% font scale, reduced motion. Tabs: Home `09` / Activity `40` / Safety `49` / Profile `60` (hidden in focused flows).

## 11. Authoritative Source References

- `GEMINI.md`, `rules.md`, `README.md`
- `docs/srs.md` (v1.0, incl. Appendix A)
- `docs/design.md`, `docs/PAUSE_Screen_Interactions_and_Flows.md`, `docs/PAUSE_Stitch_Mobile_Prompts.md`
- `docs/architecture.md`, `docs/contracts.md`, `docs/ml_protocol.md`, `docs/decisions.md`
- `docs/environment.md`, `docs/git_workflow.md`, `docs/ui_import.md`, `docs/test_matrix.md`, `docs/traceability.md`, `docs/progress.md`
- `ML data/README.md`, `ML data/generate_dataset.py`
