# Task ledger and handoff log

Initial state: planning kit only, no implementation or model training performed. Update after each task; statuses NOT STARTED / IN PROGRESS / PASS / PARTIAL / BLOCKED. PASS requires task exit criteria; explicitly distinguish supported demo paths from real provider gates. Do not edit earlier evidence to hide failures.

| Task | Branch | Status | Evidence / remaining gate |
|---|---|---|---|
| 01 | task/01-bootstrap-feasibility | PARTIAL | Scaffold, scripts (9/9), manifest (66/66), provenance, modules, Intent Lab, lint/typecheck/Jest (11/11), expo-doctor (20/20) PASS; physical Android build & UPI matrix NOT RUN (0 devices attached) |
| 02 | task/02-backend-contracts-storage | PASS | FastAPI shell, pure `pause-intelligence`, OpenAPI+Zod+golden hash parity, JWT verifier, single Alembic+RLS migration verified on real Postgres 16, SQLite repos, SecureStore adapter, API client, CI workflow; ruff/pytest/lint/typecheck/Jest (18/18) PASS |
| 03 | task/03-native-ui-payment-entry | NOT STARTED | — |
| 04 | task/04-android-device-features | NOT STARTED | — |
| 05 | task/05-ml-training | NOT STARTED | — |
| 06 | task/06-hybrid-risk-engine | NOT STARTED | — |
| 07 | task/07-payment-interventions-handoff | NOT STARTED | — |
| 08 | task/08-guardian-network | NOT STARTED | — |
| 09 | task/09-safety-settings-ios | NOT STARTED | — |
| 10 | task/10-validation-release-demo | NOT STARTED | — |

## Handoff template (append per task)

- Task / date / branch / integration baseline SHA:
- Requirements and screens actually implemented:
- Files changed and architecture decisions:
- Commands executed (cwd, version, exit code) and evidence paths:
- Test matrix results PASS / FAIL / BLOCKED / NOT RUN, including device/environment:
- UI references inspected, missing/ambiguous exports, parity results:
- Security/privacy review; actual vs demo capabilities:
- Known blockers, failed tests, deferred requirements and owner actions:
- Next task prerequisites; safe demo continuation if applicable:
- Local commit message (if permitted); final SHA reported in CLI handoff after commit:

No automatic merge/push; owner reviews before next task. Do not paste credentials or raw financial data here.

### Task 01 Handoff (2026-12-23)

- **Task / date / branch / integration baseline SHA:** Task 01 / 2026-12-23 / `task/01-bootstrap-feasibility` / `f65bec9` (`main`)
- **Requirements and screens actually implemented:** Bootstrap shell (`apps/mobile/app/index.tsx`), dev-only Intent Lab & Device Probe (`apps/mobile/app/intent-lab.tsx`), Kotlin/Swift local module skeletons (`pause-device-intelligence`, `pause-upi-adapter`), CNG config plugin, strict integer-paise UPI parser/builder (`src/lib/upiUri.ts`), safe ZIP extractor, ML provenance script, offline UI manifest generator. No Task 03+ business screens implemented.
- **Files changed and architecture decisions:** Added `.gitignore`, monorepo dirs, `apps/mobile/` (Expo SDK 58), `scripts/safe_extract.py`, `scripts/prepare_ml_data.py`, `scripts/build_ui_manifest.py`, `scripts/tests/test_task01_scripts.py`, `docs/ui-manifest.json`, `ml/data/provenance.json`, `docs/mobile_setup.md`, `docs/evidence/task-01/{README,feasibility}.md`. Added ADR-11, ADR-12, ADR-13 in `docs/decisions.md`.
- **Commands executed (cwd, version, exit code) and evidence paths:** Recorded in full in `docs/evidence/task-01/README.md` (`prepare_ml_data.py` 0, `build_ui_manifest.py` 0, Python unittest 9/9 exit 0, `npm install` 0, `npx expo install --check` 0, `npx expo-doctor` 20/20 exit 0, `npm run lint` 0, `npm run typecheck` 0, `npm test` 11/11 exit 0).
- **Test matrix results PASS / FAIL / BLOCKED / NOT RUN, including device/environment:** AT-01 PARTIAL (unit PASS; UI/QR Task 03), AT-02 NOT RUN (dry-run gate PASS), AT-10 PARTIAL (unit PASS; device NOT RUN), AT-11 PASS (static/unit: redaction, scoped `<queries>`, safe extraction). Android hardware build/UPI matrix **NOT RUN** (0 devices attached via `adb devices -l`). iOS build **NOT RUN** (Windows host).
- **UI references inspected, missing/ambiguous exports, parity results:** Offline manifest generated for all 66 screens (`reference`: 66, `missing`: 0; Screens 11 & 24 reference `screen.jpg` `487×1105`, Screen 25 present `390×884` PNG). No WebView, no HTML JS executed. Native visual porting starts in Task 03.
- **Security/privacy review; actual vs demo capabilities:** Zero secrets committed; `.env.example` placeholders only; `READ_PHONE_STATE` optional only; scoped `<queries>` (no `QUERY_ALL_PACKAGES`, `READ_SMS`, `READ_CALL_LOG`, `AccessibilityService`); live UPI launch disabled behind `devMode && ownerConfirmed && !dryRun`; redacted logging verified by tests. All real-world provider handoffs remain disabled until physical-device proof & terms check.
- **Known blockers, failed tests, deferred requirements and owner actions:** (1) Connect consenting physical Android device or start AVD to run `npx expo run:android --device` and populate `docs/evidence/task-01/feasibility.md` with actual provider/Kotlin results. (2) Verify Docker Desktop daemon (`docker info`) before Task 02 local Supabase/RLS tests. (3) Review 25 transitive npm advisories (no blind `--force`) before release gate. (4) No remote push/merge performed by agent.
- **Next task prerequisites; safe demo continuation if applicable:** Owner reviews and merges `task/01-bootstrap-feasibility` into `main`, then starts Task 02 (`task/02-backend-contracts-storage`). Demo/dry-run adapter path stays active safely without blocking Task 02+.
- **Local commit message (if permitted); final SHA reported in CLI handoff after commit:** `feat(task-01): bootstrap and feasibility` (SHA reported in CLI response after commit).

### Task 02 Handoff (2026-12-24)

- **Task / date / branch / integration baseline SHA:** Task 02 / 2026-12-24 / `task/02-backend-contracts-storage` / `c022842` (`main`, PR #1 merged)
- **Requirements and screens actually implemented:** Infrastructure foundation for 03/04/40/43–48/64/66 (FR-02, FR-10–11, FR-16–17, FR-21–23, FR-31–32 contracts & schema boundaries). No business UI or trained ML model implemented.
- **Files changed and architecture decisions:** Added `packages/intelligence/` (pure typed boundary, zero HTTP/DB imports), `packages/contracts/` (`openapi.json`, `api.ts`, `canonical.ts`, `golden_draft_hash.json`), `services/backend/` (FastAPI, config fail-closed validation, canonical hash, JWT verifier, error/redaction handlers, SQLAlchemy models, atomic idempotency, Alembic `0001_initial_schema_rls`, Dockerfile, `.env.example`), `supabase/config.toml` (Auth/Realtime only), `scripts/export_openapi.py`, `ruff.toml`, `.github/workflows/ci.yml`, `apps/mobile/src/{auth,contracts,database,services}/`, Jest contract/storage/auth tests, `docs/backend_setup.md`, and `docs/evidence/task-02/README.md`. Added ADR-14 in `docs/decisions.md`.
- **Commands executed (cwd, version, exit code) and evidence paths:** Full table in `docs/evidence/task-02/README.md` (OpenAPI export/drift 0, `ruff check` 0, Python unit pytest 10 passed / 1 skipped exit 0, real Docker Postgres 16 Alembic round-trip + RLS pytest 1 passed exit 0, mobile `lint` 0, `typecheck` 0, `jest` 4/4 suites 18/18 exit 0).
- **Test matrix results PASS / FAIL / BLOCKED / NOT RUN, including device/environment:** AT-09 **PASS** (real ephemeral `postgres:16-alpine`: A/B/G isolation, revoked guardian denial, server-only table denial, self-invite CHECK, duplicate alert rejection), AT-11 **PASS** (unit + real Postgres: JWT sig/iss/aud/exp/alg-none, forbidden fields, contradictory availability, redaction, idempotency replay & 409). Live Supabase Auth/Realtime integration deferred to Task 08.
- **UI references inspected, missing/ambiguous exports, parity results:** No UI screens ported in Task 02 (starts in Task 03).
- **Security/privacy review; actual vs demo capabilities:** Zero secrets committed; `ALLOW_LOCAL_HS256_AUTH` blocked in staging/production; HTTPS enforced in staging/production; raw VPA/URI forbidden in server risk payloads; `devPlaintextLabeledProtector` explicitly documented as non-cryptographic placeholder pending platform-backed encryption (`android:allowBackup="false"` flagged for hardening).
- **Known blockers, failed tests, deferred requirements and owner actions:** (1) Review and merge `task/02-backend-contracts-storage` into `main` before Task 03. (2) Production SQLite field encryption & `allowBackup=false` remain open hardening tasks (Tasks 09–10). (3) Task 01 physical Android build remains `NOT RUN` (non-blocking for Task 03 UI porting).
- **Next task prerequisites; safe demo continuation if applicable:** Task 03 consumes `LocalDatabaseRepositories`, `SessionStore`, `PauseApiClient`, and `packages/contracts/`.
- **Local commit message (if permitted); final SHA reported in CLI handoff after commit:** `feat(task-02): backend contracts and storage` (SHA reported in CLI response after commit).
