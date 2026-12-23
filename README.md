# PAUSE Safe Pay | Implementation kit

**Android-first · React Native / Expo · Python intelligence · 10 tasks / 10 branches**  
Development baseline: SRS v1.0, 23 December 2026. This kit contains instructions and original reference inputs, not an implemented application, trained model or validated UPI integration.

## 1. Prepare the repository

Extract this ZIP **into the root** of your PAUSE Git repository (not an extra nested directory). Review conflicts rather than overwriting existing project files. Put your Stitch export into `UI/` as a ZIP or extracted screen folders; each screen folder contains PNG and HTML. The actual full export was not available when this kit was prepared. The original training ZIP is already included at `ML data/PAUSE_ML_Training_Data_v1.zip`; do not rename the folder or remove the archive. Task 01 inventories the UI and securely extracts the dataset to `ml/data/v1/`. Do not upload sensitive or licensed assets to a public repository.

```
PAUSE/
  GEMINI.md
  rules.md
  README.md
  tasks/01_...md through 10_...md
  docs/                      # original SRS/design/flows + engineering guides
  UI/                        # your actual Stitch export
  ML data/                   # original supplied dataset ZIP
```

Install Git, Node LTS, Python 3.12, Android Studio + SDK/JDK compatible with selected Expo SDK, adb and Gemini CLI. Docker is needed for local Supabase; macOS/Xcode or EAS for iOS, not required to start Android. Verify official compatibility at Task 01; do not blindly upgrade existing dependencies. See `docs/environment.md`.

If there is no Git repository, run `git init -b main`. Commit the reviewed kit/source inputs on your integration branch before Task 01. Inspect `git status` and `git diff --cached` before committing; never stage `.env`, signing keys, tokens or private exports. If a project already has an integration branch (e.g. main), use it; no history rewrites or new integration branches required. A clean baseline commit is mandatory. See `docs/git_workflow.md` for exact safe branch procedure.

## 2. Run the tasks in order

| # | Prompt | Branch | Gate |
|---|---|---|---|
| 01 | `tasks/01_bootstrap_feasibility.md` | `task/01-bootstrap-feasibility` | Expo development build, input inventory, UPI feasibility matrix |
| 02 | `tasks/02_backend_contracts_storage.md` | `task/02-backend-contracts-storage` | Auth, schema, RLS, API contracts and local persistence |
| 03 | `tasks/03_native_ui_payment_entry.md` | `task/03-native-ui-payment-entry` | Native UI shell, onboarding, payment drafts, QR and provider selection |
| 04 | `tasks/04_android_device_features.md` | `task/04-android-device-features` | Kotlin modules, permission handling, shared feature snapshot |
| 05 | `tasks/05_ml_training.md` | `task/05-ml-training` | Audited data, LR/RF training and validation-only model selection |
| 06 | `tasks/06_hybrid_risk_engine.md` | `task/06-hybrid-risk-engine` | Python hybrid inference, API, offline parity, final synthetic evaluation |
| 07 | `tasks/07_payment_interventions_handoff.md` | `task/07-payment-interventions-handoff` | Risk UX, persisted state machine, safe provider handoff, history |
| 08 | `tasks/08_guardian_network.md` | `task/08-guardian-network` | Accepted relationships, push, real-time advisory feedback |
| 09 | `tasks/09_safety_settings_ios.md` | `task/09-safety-settings-ios` | Safety features, permissions, privacy, reduced iOS |
| 10 | `tasks/10_validation_release_demo.md` | `task/10-validation-release-demo` | Regression, security, Android build, demo and release report |

Every task is a separate Gemini CLI session and a separate branch from the integration branch after the previous task is reviewed and merged. Do not run all ten in parallel against the same working tree. Task 01 may find the arbitrary personal UPI use case unsupported: this does NOT prevent later prototype work, but it requires a visibly labelled demo adapter and a documented release blocker.

## 3. Gemini CLI usage

From the repo root:

```sh
gemini --version
gemini
```

Paste this instruction into the interactive session (or paste the full task Markdown):

```text
Read GEMINI.md, rules.md, docs/git_workflow.md and tasks/01_bootstrap_feasibility.md in full. Execute Task 01 exactly, including creating its designated branch from the reviewed integration baseline. Inspect the actual repository, implement and test; do not just describe the work. Stop at the task handoff report. Do not merge or push.
```

For later tasks replace filename/number. The `GEMINI.md` context automatically informs Gemini CLI; explicitly read the named task and supporting files anyway. Use default interactive approvals; do not use unattended/yolo mode for financial functionality, secrets, infrastructure or device actions. `gemini --help` and `/memory show` (if available in your installed version) can verify context. See https://github.com/google-gemini/gemini-cli/blob/main/docs/cli/gemini-md.md. Do not assume flags from a different installed version.

Review the branch diff and test evidence after each task. The human owner merges; only then start the next task. No actual money transfer, deployment or signing-key creation is authorised by these prompts.

## 4. Read these engineering files

- `rules.md`: mandatory security, engineering, Git and product constraints.
- `GEMINI.md`: compact CLI context entry point.
- `docs/architecture.md`, `docs/contracts.md`, `docs/environment.md`: implementation conventions, boundaries and commands.
- `docs/ui_import.md`, `docs/ml_protocol.md`: input workflows and data semantics.
- `docs/test_matrix.md`, `docs/traceability.md`, `docs/decisions.md`: quality gates, coverage and assumptions.
- `docs/progress.md`: task ledger and handoff template; agents must update, never pre-mark completed.
- `docs/srs.md`, `docs/design.md`, `docs/PAUSE_Screen_Interactions_and_Flows.md`, `docs/PAUSE_Stitch_Mobile_Prompts.md`: original reference documents, unchanged.

No external service credentials, actual Stitch ZIP or trained artefact is included. The dataset archive is original and synthetic. iOS is best effort, Android is the acceptance target; public release is not part of this prototype sprint.
