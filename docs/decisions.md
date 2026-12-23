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
| ADR-11 | Expo SDK 58 (`expo@~58.1.5`, RN `0.89.1`, React `19.3.0`), `npm` single mobile package manager, Android Studio JBR `21.0.10` | Accepted in Task 01 (2026-12-23) |
| ADR-12 | `ML data/` contains 6 already-extracted files (no ZIP archive); `scripts/prepare_ml_data.py` copies & verifies SHA-256 into gitignored `ml/data/v1/` with committed `ml/data/provenance.json` | Owner confirmed (2026-12-23) |
| ADR-13 | `UI/` contains all 66 screen dirs (64 PNG+HTML incl. Screen 25 added 2026-12-23; Screens 11 & 24 JPG+HTML); `docs/ui-manifest.json` is generated offline without JS execution | Accepted in Task 01 (2026-12-23) |
| ADR-14 | Canonical draft hash `sha256(utf8(nfc_canonical_json_sorted_keys_compact))`, `MAX_AMOUNT_PAISE = 9_999_999_999` (engineering bound, not claimed UPI cap), scoped idempotency `(actor, operation, revision, key)` with `409` on differing body, single Alembic chain `0001_initial_schema_rls` incl. RLS, explicit `SensitiveFieldProtector` interface for local SQLite | Accepted in Task 02 (2026-12-24) |
| ADR-15 | Standardise on `lucide-react-native` vector icons (per SRS §2.2) instead of Google Fonts `Material Symbols Rounded` CDN from Stitch HTML exports; tinted Obsidian Glass surfaces over `expo-linear-gradient` static field (no nested live blur stacks) | Accepted in Task 03 (2026-12-24) |

Open blockers: personal UPI handoff and terms unknown (0 devices attached in Task 01); mobile number resolution needs authorised service; native API availability and iOS build untested; dataset synthetic only (label-shift & `history_count=0` caveats logged in `docs/initialisation/ML_DATASET_AUDIT.md`); no trained model yet; Supabase/Expo credentials not supplied; real-world validation, store/privacy/regulatory review and public release not approved. Do not mark resolved without evidence.
