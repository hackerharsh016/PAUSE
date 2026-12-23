# Architecture decisions and open gates

These are implementation planning decisions, not claims of tested functionality. Preserve SRS v1.0; owner approves material changes. Add ADR entry with date, context, decision, alternatives, impact, tests, owner approval and status.

| ID | Decision | Status |
|---|---|---|
| ADR-01 | Android-first React Native/Expo Dev Builds, Kotlin bridges, reduced iOS | Owner direction |
| ADR-02 | Safe Pay standalone, Connect future authorised SDK/API sharing Python package | Baseline |
| ADR-03 | FastAPI modular backend, Supabase Auth/Postgres/Realtime, SQLite local, Expo Push | Baseline |
| ADR-04 | Python RF/LR + rules + robust statistics; synthetic V1, server inference and labelled TS offline fallback | Baseline, training pending |
| ADR-05 | Root UI/ and ML data/ immutable inputs; docs manifest, extracted ML working copy | Owner path clarification |
| ADR-06 | Ten sequential task branches, owner merges | Owner direction / workflow proposal |
| ADR-07 | Single Alembic app migration chain including RLS, Supabase local config only | Engineering proposal aligned with SRS |
| ADR-08 | Default proposed cooldown 300s, guardian finite wait concurrent, low/medium assessment TTL 120s, risk thresholds 35/70 | Validation required |
| ADR-09 | Real provider handoff disabled until tested and permitted; separate demo adapter | Release gate, not proven |
| ADR-10 | Runtime windows, coverage policy, history minima, amount bounds, storage protection, retention | Resolve in 02/04/06/09; document assumptions |

Open blockers: actual full UI export not yet supplied; personal UPI handoff and terms unknown; mobile number resolution needs authorised service; native API availability and iOS build untested; dataset synthetic only; no trained model yet; Supabase/Expo credentials not supplied; real-world validation, store/privacy/regulatory review and public release not approved. Do not mark resolved without evidence.
