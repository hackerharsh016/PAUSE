# Task 10 — End-to-end validation, hardening & hackathon demo build

## Role / objective
Act as a principal Android release engineer, QA/security lead and ML validation engineer. Verify the integrated PAUSE prototype against every SRS requirement and screen state. Fix scoped integration regressions, produce reproducible local Android preview/demo build and evidence, and document release blockers. No new scope, no public release, no fabricated test success or financial transfers.

## Branch / context
Read `GEMINI.md`, `rules.md`, `docs/git_workflow.md`, entire SRS (especially §9–11/Appendix A), `docs/test_matrix.md`, `docs/traceability.md`, `docs/progress.md`, all prior evidence, model metadata/evaluation and provider matrix. Verify prior tasks reviewed and merged, then `git switch -c task/10-validation-release-demo`. Keep final test dataset frozen; do not retune model after final metrics. No remote deploy, Play Store/App Store submission, signing-key generation or real funds without separate explicit approval.

## Implementation and validation
1. Audit actual code against every FR-01–32, NFR-01–12, 66 screen IDs and AT-01–14. Produce traceability table with implementation path, automated/manual evidence and status PASS/FAIL/BLOCKED/DEFERRED/NOT RUN, P0 vs P1/P2. Identify placeholder routes, visual mismatch, mock adapters, optional dependencies. Check actual UI exports vs native screenshots (at least Home, amount, medium/purpose, high/evidence, cooldown, guardian incoming, handoff, error, settings), ensure consistent data in demo flows and no hardcoded live values. Fix bounded bugs only; record material changes/ADRs and rerun affected tests.
2. Full end-to-end Android regression on emulator and authorised physical device if available. Test supported API/OEM matrix, permission grant/deny/revoke, cold start, offline/slow API, kill/reopen, clock rollback, stale edit and double tap, guardian two-device delivery/advice/revoke/no response, unknown/rejected provider and cancellation. Test external handoff only as approved in Task 01 (stop before authentication); mock/demo fallback always labelled. Verify no credential screen, no automatic launch on restoration/timeout/advice, no blind retry, no bank-level hold. Native signal tests report actual observed/unavailable states. Verify reduced iOS shared code, native build only on Mac/EAS if explicitly authorised; record NOT RUN otherwise. Run accessibility TalkBack, font scale 200%, contrast, reduced motion, Hindi/Marathi, small device/keyboard. Measure warm inference/API end-to-end p50/p95 and sample size/network/hardware; do not present planned targets as measured. Review Task 06 frozen test report, run reproducibility/golden checks without reselecting model.
3. Security review: threat model SRS §9.1, malicious URI duplicates/encoding, signed integrity, server JWT/RLS cross-user attacks, replay/idempotency, guardian scope/revocation, secret scan, dependency audit/SBOM, APK manifest permissions, backup/log redaction, demo isolation, trusted joblib hashes, release config fails safely. Use owned local test environment only. Fix critical regressions; if not fixable record explicit blocker. Do not bypass tests or downgrade permissions to get green. Check official provider terms, platform policies and emergency references as outstanding gate; document dates/evidence, no legal certification claim.
4. CI and local build: ensure fresh clone/setup reproducibility with lockfiles, environment examples, one migration sequence, model build/retrieval checksum, tests, lint/typecheck, generated contract drift, local demo mode. Build Android debug/dev/preview APK using existing configured build tools on authorised device; no external EAS job or new signing keys unless specifically approved. If native build tooling missing, record precise blocker and exact owner command, no fake artifact. Keep demo fixtures distinctly isolated from live store/backend, use test users and clearly labelled synthetic history. Live arbitrary P2P disabled if unsupported/unverified. No public release until SRS gates met. Create `docs/release_readiness.md` with prototype vs production gate, artifact path/hash if built, known limitations and rollback/config/version steps.
5. Create `docs/demo_runbook.md`: reproducible Android demonstration, actual vs simulated features table, setup test accounts/device permissions and seeded fictional profile (no real payment), normal request -> low eligible/demo handoff; live coaching scenario using actual permitted call state or labelled fixture -> high evidence -> 300s policy or clearly labelled shorter demo-only timer (never change production timer) -> guardian two-device advice -> cancel; slow-burn no call -> purpose question -> warning; offline/denied -> limited; provider unsupported/unknown -> truthful outcome. Explain model metrics are synthetic. Show PAUSE Connect as future reusable engine contract, no implemented bank partnership. Record exact steps, fallback if network unavailable and what to say to judges. No claim funds saved or real fraud detection accuracy.
6. Update final ledger and documentation with actual build and tests, list all unresolved dependencies (P2P compatibility/terms, authorised phone resolution/reputation, iOS, real data, privacy/store review, actual push/device tests). No mark P0 passed if relevant tests blocked. Provide owner next actions and local artifact only if exists. Never auto merge/push.

## Commands / acceptance
```sh
git switch -c task/10-validation-release-demo
.venv/bin/python -m pytest services/backend/tests packages/intelligence/tests ml/tests
.venv/bin/python -m ruff check services/backend packages/intelligence ml
cd apps/mobile
npm ci
npm run lint
npm run typecheck
npm test -- --runInBand
npx expo-doctor
npx expo install --check
npm audit # inspect results; no automatic --force upgrades
adb devices -l
npx expo run:android --device # owner-authorised local device
# run actual Maestro suite created earlier, e.g. maestro test e2e/
# inspect generated Gradle tasks; use supported local debug APK build if needed
```
Run relevant migration/RLS and native tests, test matrix, contract parity, dependency/SBOM and secret scan tools actually available; log commands, versions and exit codes. Verify output APK exists and hash it before reporting. Use OS-appropriate Gradle wrapper and documented test DB. No real money. Final test outcome remains frozen; no target-driven retuning. Report all missing environment prerequisites explicitly.

## Deliverables / definition of done
`docs/evidence/task-10/` regression, security, performance, accessibility and device results; complete traceability matrix; release_readiness.md, demo_runbook.md, actual local Android build if available and SHA256, unresolved gates. Update progress, review scoped diff, local commit `feat(task-10): validate and prepare Android demo` if allowed. Return final branch SHA and owner review steps. The prototype may be demonstrable with labelled fallback, but public release requires provider authorisation, verified real-world data and model validation, independent security assessment, privacy/store review and monitoring. Do not equate prototype completion with production approval.
