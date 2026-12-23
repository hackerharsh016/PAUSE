# Task 01 — Repository bootstrap, source intake & native feasibility

## Role and objective
Act as a senior Android-native developer, React Native platform lead and systems architect. Establish a reproducible Android-first workspace and prove or explicitly bound the two critical integrations: permitted device signals and external UPI request handoff. Do not build the entire app, train a model or claim provider approval. Implement actual code and tests, not just a plan.

## Branch and prerequisites
Read `GEMINI.md`, `rules.md`, `docs/git_workflow.md`, `docs/srs.md` §§1–5, 9–11, `docs/environment.md`, `docs/ui_import.md`, `docs/ml_protocol.md`. Verify clean integration baseline, then run `git switch -c task/01-bootstrap-feasibility`. Never overwrite existing source; if branch exists follow workflow. Check `UI/` and `ML data/` paths, inspect current project before scaffolding. No remote pushes/merges.

## Implementation work
1. Inventory Git, OS, Node/npm, Python 3.12, Java, Android SDK, adb, emulator/physical phone, available local Docker and iOS tools. Check official Expo compatibility for selected SDK/RN/native modules and record versions, min/target SDK, JDK, package manager, build constraints. Set up monorepo per architecture.md without overwriting existing code. Add `.gitignore` for secrets, Gradle/Metro/Python caches, virtualenv, build artefacts, local DB, extracted data and generated native output as appropriate; preserve intentional source. Scaffold `apps/mobile` Expo Router TypeScript, install dev client, create minimal screen and `lint/typecheck/test` scripts, pinned lockfile, `.env.example`, EAS profiles only (no build submission). Add minimal docs for local launch. Do not require iOS to pass before Android work begins.
2. Read `UI/` offline; if ZIP, validate path, symlinks, size/count and extract into `UI/extracted/` without modifying source. Inspect PNG dimensions and HTML safely; generate `docs/ui-manifest.json` covering 01–66 including missing/ambiguous/merged states. Never execute HTML scripts, fetch remote assets or use WebView. Record mapping confidence and licences. If actual export not yet present, manifest missing entries and continue functional setup; no false visual acceptance.
3. Verify original `ML data/PAUSE_ML_Training_Data_v1.zip` hash and list files, validate path/size, extract exact six expected files into `ml/data/v1/`, hash working copies, confirm counts and README. Do not edit source CSVs or run generator in place. Add extraction script or documented reproducible safe command and data provenance record; training belongs to Task 05.
4. Create local Expo Kotlin module skeleton and Swift/unsupported stub with typed JS bridge. Minimal `getCapabilities()` and permission/call-state probe (READ_PHONE_STATE optional, Usage Access check only, targeted package visibility) for owned test device. Return explicit unavailable reasons and no call numbers/audio or app inventory. Actual full signal collection Task 04. Native build is necessary, Expo Go not evidence. Add config plugin/declarations reproducible across prebuild; no hand edits to generated directories.
5. Implement **Intent Lab** dev-only screen/module for typed local URI draft (no live credentials), strict `upi://pay` parsing/probe and candidate `ACTION_VIEW` handler discovery, selected package, `canOpen` and redacted return/lifecycle logging. Provide a dry-run default; validate receiver/amount URI generation with dummy values (positive integer paise, exact decimal output, URI escaping). Validate scheme/host, duplicate fields, signature preservation for original signed request, reject unknown unsafe link. Native package visibility `<queries>` scoped to UPI intent/approved package names. Record actual installed packages and version; no broad query permission. Do not imitate GPay PIN screen. Gate any opening of real external app to a consenting owner test, explicitly confirmed at execution; stop before authentication. No automatic/nominal real transfer, no fabricated merchant details or workaround for rejection. Use demo adapter until both technical and permitted-use gates established.
6. Build capability/UPI feasibility report `docs/evidence/task-01/feasibility.md`: per provider and OS, personal VPA, static QR, fixed amount, original signed merchant request if legitimately available, package discovery, prefill receiver and amount, rejection/cancel/response, source of provider terms, status PASS/FAIL/BLOCKED/NOT RUN. Use Google merchant docs only as reference, not P2P guarantee. iOS URL schemes independently gated; reduced/unsupported explicit. If hardware not accessible, log exact adb result and manual test procedure, leave live disabled. No release eligibility claim from prefill alone.

## Commands and tests
Run available checks and log actual versions/cwd/exit codes. Examples after confirming paths and permissions:
```sh
git status --short --branch
git switch -c task/01-bootstrap-feasibility # only once after preflight
node --version && npm --version
python --version
adb devices -l
java -version
# only if scaffold absent, after compatibility review:
npx create-expo-app@latest apps/mobile
cd apps/mobile
npx expo install expo-dev-client
npx expo-doctor
npx expo install --check
npm run lint
npm run typecheck
npm test -- --runInBand
npx expo run:android --device # owner-approved device, only if available
```
Write tests for URI escaping, amount formatting, invalid/duplicate params, signed original preservation, unavailable native signal, no handler, explicit package mismatch and dev-only live gate. Test archive extraction rejects traversal/overwrites with artificial ZIP. Verify no secret or real VPA in logs. Record missing tooling as BLOCKED, not pass. Use `docs/test_matrix.md` AT-01/02/10/11.

## Deliverables and exit
- Buildable mobile shell + dev-client config, module skeletons, isolated dry-run Intent Lab; no business feature implementation yet.
- Source manifest, extracted data provenance, version and compatibility report, redacted feasibility matrix, initial evidence.
- PASS for scaffold/tests only if executed; actual provider gate may remain blocked and must select safe demo path. Physical build untested remains explicit. Update `docs/decisions.md`, `docs/progress.md`; list exact owner actions and next task dependencies. Review diff, stage only intended files and local commit if allowed (`feat(task-01): bootstrap and feasibility`). No merge or push. End with handoff template and final branch SHA.
