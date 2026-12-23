# Implementation architecture

## Monorepo

```
UI/                          # untouched supplied export/archive, canonical input
ML data/                     # untouched original synthetic dataset ZIP
docs/                        # specs, mapping, evidence, ADRs, task ledger
apps/mobile/                 # Expo Router, TS, custom RN UI
  app/                       # route files only, thin wrappers
  components/ theme/ features/ stores/ services/ database/ assets/
  modules/pause-device-intelligence/  # Kotlin/Swift Expo local module
  modules/pause-upi-adapter/          # native payment boundary
services/backend/            # FastAPI routers, auth, services, SQLAlchemy
  migrations/ tests/
packages/intelligence/       # installable Python package, no HTTP dependencies
packages/contracts/          # versioned OpenAPI, JSON schema, generated TS
packages/risk-config/        # policy JSON, golden vectors, versions
ml/data/v1/                  # verified extracted input, read-only by convention
ml/training/ ml/evaluation/ ml/artifacts/
supabase/                    # local config, no parallel duplicate application DDL
.github/workflows/
```

Owner root `UI/` replaces the SRS proposed physical `design-source/stitch/` input location; do not duplicate originals. Manifest under `docs/ui-manifest.json` points to actual relative paths; if zip remains the input, securely extract to `UI/extracted/` and retain archive. `ML data/` is immutable provenance, extracted files are working copies. This is a path clarification, not a change to functionality. Use npm workspaces if compatible with existing setup, otherwise single mobile lockfile and independent Python project; document one package manager and commands. Use Expo Continuous Native Generation/config plugins for native permissions; keep Kotlin/Swift in modules, not generated folders. No manual edits that vanish during prebuild. Select compatible SDK, JDK, min SDK, target SDK at bootstrap and record.

## Boundaries

Mobile owns immutable draft revision, local request history, consent/signal collection, intervention state machine and provider adapter. Backend validates authenticated assessment and guardian policies; no bank authorisation. Python library is pure typed risk logic, independently testable; FastAPI loads validated artefact on startup, never retrains per request. Local TS fallback reads same policy JSON/golden fixtures; mobile UI renders structured evidence. SQLite stores sensitive drafts and mappings locally, cloud stores minimal feature/result/guardian summaries only. Use SecureStore for secrets and secure local encryption/backup plan. Supabase Auth and Realtime with RLS; server mutations via authenticated FastAPI. One migration chain (Alembic for app tables including RLS DDL, Supabase config for local auth/realtime only; do not duplicate tables). Notification outbox persisted with bounded retry; generic push and fetch detail. Guardian response advisory, no direct launch path.

## Interfaces

`PaymentProviderAdapter`: discover, validate, prepare, launch, parseResponse. Platform adapters return typed capability + known launch failure vs ambiguous response. Separate demo adapter and route 36 build guard. `SignalCollector`: capability list, permission state, snapshot with freshness, explicit unavailable reason. `RiskAssessmentClient`: assess/reassess with request/revision/hash binding, online timeout and offline fallback. `RiskPolicy`: version, level thresholds, eligibility, cooldown and review constraints. `GuardianClient`: relationship, policy, alert, response and delivery status. Dependency injection for clocks, native bridges, API and push; fixtures never used silently in live build.

## Sequence

Task 01 verifies critical integrations without payment; Task 02 establishes persistence and contracts; Task 03 ports UI/payment entry; Task 04 provides real feature snapshots; Task 05 trains models using validation only; Task 06 freezes policy and evaluates test once; Task 07 connects lifecycle and real/demonstration handoff; Task 08 finishes guardian; Task 09 completes safety and reduced iOS; Task 10 verifies acceptance. Feature flags isolate incomplete dependencies; a blocker is never disguised as success. PAUSE Connect may import the same Python package later but is not a second deployed service now.
