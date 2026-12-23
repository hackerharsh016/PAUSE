# PAUSE Safe Pay — Ten-Task Dependency Map

> **Source:** `tasks/01_*.md` – `tasks/10_*.md`, `README.md`, `docs/git_workflow.md`, `docs/traceability.md`.
> **Rule:** Strictly sequential. One Gemini CLI session and one distinct branch per task. Human owner reviews and merges each branch into `main` before the next task starts.

## 1. Master Dependency Graph

```mermaid
flowchart TD
    B["Clean main baseline commit (owner)"] --> T01["Task 01: Bootstrap & Feasibility"]
    T01 --> T02["Task 02: Backend, Contracts & Storage"]
    T02 --> T03["Task 03: Native UI (01–21) & Payment Entry"]
    T01 -.->|module skeleton| T04["Task 04: Android Device Features"]
    T02 -.->|feature schema| T04
    T03 --> T04
    T01 -.->|ml/data/v1 provenance| T05["Task 05: ML Training (Val-Only)"]
    T04 --> T05
    T05 --> T06["Task 06: Hybrid Risk Engine & Final Test"]
    T02 -.->|API/auth/idempotency| T06
    T03 -.->|draft store| T07["Task 07: Interventions (22–42) & Handoff"]
    T04 -.->|feature snapshot| T07
    T06 --> T07
    T02 -.->|RLS/migrations/auth| T08["Task 08: Guardian Network (43–48, 66)"]
    T07 --> T08
    T04 -.->|device signals| T09["Task 09: Safety, Settings (49–65) & iOS"]
    T08 --> T09
    T09 --> T10["Task 10: Validation, Hardening & Demo"]
```

## 2. All Ten Tasks — Branches, Roles, Inputs & Deliverables

| # | Branch Name (Verified Distinct) | Primary Role | Prerequisites | Screens / Scope | Key Deliverables | Key Gates / ATs |
|---|---|---|---|---|---|---|
| **01** | `task/01-bootstrap-feasibility` | Android-native / RN Platform Lead / Architect | Clean committed `main` baseline; JDK fix | Inventory 01–66; Intent Lab (dev-only) | Monorepo scaffold, `.gitignore`, `apps/mobile` Expo dev build, Kotlin/Swift module skeletons, `docs/ui-manifest.json`, `ml/data/v1/` hashes, Intent Lab, `docs/evidence/task-01/feasibility.md` | AT-01, AT-02, AT-10, AT-11; **UPI P2P & API feasibility gate** |
| **02** | `task/02-backend-contracts-storage` | System Architect / FastAPI-Postgres / Security | T01 merged; Docker (for local RLS test) | Infra for 03/04/40/43–48/64/66 | FastAPI shell, `packages/intelligence` empty boundary, OpenAPI `/api/v1` + generated TS/Zod, canonical draft hash, Supabase JWT verification, single Alembic chain + RLS, mobile SQLite repos, CI skeleton | AT-09, AT-11; **Local Postgres RLS test gate** |
| **03** | `task/03-native-ui-payment-entry` | Senior RN Engineer / Android UX | T01 + T02 merged; `ui-manifest.json` | 01–21 (P0/P1/P2 gated) | Obsidian Glass theme/components, Expo Router tabs, onboarding/auth/consent, QR scanner, manual VPA, contacts/number fallbacks, integer-paise keypad, provider picker, frozen draft revision | AT-01, AT-07, AT-12; **Visual parity vs UI exports** |
| **04** | `task/04-android-device-features` | Android Kotlin / Privacy / ML Feature Eng. | T01–T03 merged | Native services for 06/07/22/28/50/51/63 | Kotlin `pause-device-intelligence` (`TelephonyManager`, `UsageStatsManager`, targeted `PackageManager`), Swift/iOS stub, `FeatureSnapshotService` (20 fields), `docs/evidence/task-04/feature_semantics.md` | AT-06, AT-11, AT-13; **Physical Android permission/API gate** |
| **05** | `task/05-ml-training` | Senior Applied ML Engineer | T01 data + T04 `feature_semantics.md` merged | None (model for 22–28) | `audit_dataset.py`, reproducible LR & RF training (train-only fit, purpose masked for first-Pay), challenge cases (val + locked holdout), `pause_model_v1.joblib`, `feature_schema_v1.json`, `model_metadata.json`, val metrics & charts | AT-13; **Test split strictly NOT RUN** |
| **06** | `task/06-hybrid-risk-engine` | Python ML Systems / Risk Policy Architect | T02 + T05 merged (fallback `RULES_ONLY` if artefact absent) | Service for 22–34 | Pure `packages/intelligence`, `packages/risk-config` JSON + golden vectors, `/risk/assess`, `/risk/reassess`, `/risk/config`, Zod `RiskAssessmentClient`, TS offline rules parity, frozen policy **then single final test eval** | AT-03, AT-04, AT-05, AT-06, AT-11, AT-13; **Freeze before final test** |
| **07** | `task/07-payment-interventions-handoff` | RN/Kotlin Payment Flow & State-Machine Eng. | T01, T03, T04, T06 merged | 22–42 (30/31 interface wired in 08; 36 demo) | Pure reducer + persisted lifecycle (`300 s` cooldown, clock trust, atomic `LAUNCHING`), native `pause-upi-adapter` (gated) + labelled demo route 36, outcomes 37–39, Activity 40–42, recovery matrix | AT-02, AT-04–08, AT-10, AT-12; **Live handoff gated on T01 proof** |
| **08** | `task/08-guardian-network` | Supabase/FastAPI Security & Push Specialist | T02 + T07 merged | 43–48; finish 08/30/31/66 | Invite (hashed opaque token), accept, revoke, policy, server alert eligibility & idempotency, `notification_outbox` worker + Expo Push receipts, Realtime RLS, advisory response UI | AT-04, AT-09, AT-11, AT-12; **Two-device push/RLS gate** |
| **09** | `task/09-safety-settings-ios` | Cross-Platform Mobile / Privacy / Accessibility | T04 + T08 merged | 49–65 (66 completed by 08) | Safety hub, device signals, optional P1 bg service (or defer), scam checker 52–54, EN/HI/MR awareness 55–56, optional P2 practice 57, emergency 58 (verify 1930/`cybercrime.gov.in`), report 59, settings/privacy 60–65, iOS reduced build/stub | AT-06, AT-11, AT-12, AT-14; **iOS build `NOT RUN` without Mac/EAS** |
| **10** | `task/10-validation-release-demo` | Principal Release / QA / Security / ML Lead | T01–T09 merged | Verify all 01–66; P0 release gate | Full FR/NFR/AT traceability, E2E Android regression, threat-model security audit, SBOM/dep/secret scan, local APK build + SHA-256 (if tooling allows), `docs/release_readiness.md`, `docs/demo_runbook.md` | All AT-01–14; **No public release without SRS §10.3** |

## 3. Branch & Sequencing Verification

- **Distinct branches:** All 10 branches verified unique (`task/01-bootstrap-feasibility` through `task/10-validation-release-demo`).
- **Coverage:** Every FR (`FR-01`–`FR-32`), NFR (`NFR-01`–`NFR-12`), AT (`AT-01`–`AT-14`), and screen ID (`01`–`66`) is assigned to a single primary owner with explicit handoffs.
- **No duplicate architecture:** Single Alembic chain (T02), single pure Python intelligence library (T02/T06), single versioned policy JSON shared by Python & TS (T06), single draft state machine (T03/T07), single root `UI/` and `ML data/` source of truth.
- **No impossible assumptions:** T06 explicitly handles missing/untrusted model via `RULES_ONLY`; T07 explicitly keeps guardian unavailable until T08 and live UPI handoff disabled until T01 proves it; T02 marks RLS `BLOCKED` if Docker unavailable; T09 marks native iOS build `NOT RUN` if Mac/EAS unavailable.

## 4. Critical Feasibility Gates & Owners

| # | Feasibility Gate | Owner Task | Current Verified Status |
|---|---|---|---|
| 1 | Personal UPI Intent compatibility (GPay, PhonePe, Paytm, BHIM) | **Task 01** (enforce T07) | **NOT RUN** (no code, no device) |
| 2 | Receiver & amount prepopulation + signed URI preservation | **Task 01** (enforce T03/07) | **NOT RUN** |
| 3 | Android call-state availability (`READ_PHONE_STATE` / `TelephonyCallback`) | **Task 01** probe → **Task 04** | **NOT RUN** |
| 4 | Android Usage Access & cross-app context (`UsageStatsManager`) | **Task 01** probe → **Task 04** | **NOT RUN** |
| 5 | Remote-access app targeted package visibility (`<queries>`) | **Task 01** probe → **Task 04** | **NOT RUN** |
| 6 | Expo Dev Build + local Kotlin/Swift module compatibility | **Task 01** (extend T04/07/09) | **NOT RUN** (JDK mismatch flagged) |
| 7 | Authorised mobile-number-to-VPA resolution | **Task 03** (P2 fallback only) | **BLOCKED / UNAVAILABLE** (no partner API) |
| 8 | Guardian push notification delivery (Expo Push → FCM/APNs) | **Task 08** | **NOT RUN** (no creds / two devices) |
| 9 | Synthetic ML dataset suitability & generator mismatches | **Task 05** (audit started here) | **PARTIAL** (structural audit done; label-shift & `history=0` caveats logged) |
| 10 | Missing-signal / cold-start / offline handling (`null ≠ false`) | **Task 04**, **Task 06** | **NOT RUN** |
| 11 | iOS reduced capabilities & native build | **Task 09** | **BLOCKED on Windows** (no Mac/Xcode/EAS) |

## 5. Mandatory Handoff Protocol

Every task must append its completion entry to `docs/progress.md` using the built-in template (branch, baseline SHA, screens/FRs implemented, changed files, exact commands/cwd/versions/exit codes, `PASS`/`FAIL`/`BLOCKED`/`NOT RUN` test matrix, UI parity notes, security review, blockers/owner actions, next-task prerequisites, commit message & SHA). **No automatic merges, pushes, or deployments.**
