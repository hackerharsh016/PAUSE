# Task 06 Evidence — Hybrid PAUSE Intelligence, Risk APIs & Offline Rules

**Date:** 2026-12-24
**Branch:** `task/06-hybrid-risk-engine` (branched from `main` `a67b26d`)
**Classification:** **SYNTHETIC PROTOTYPE ONLY** — Risk scores are 0–100 indicators derived from synthetic v1 data, **not** calibrated real-world fraud probabilities and **not** release evidence.

## 1. Frozen Policy & Artefact Checksums (Frozen BEFORE Final Test)

Recorded in `ml/evaluation/v1/policy_freeze.json` at `2026-12-24T03:55:36.287260+00:00`, selected strictly on `validation.csv` (n=1,500) and `challenge_validation.json`:

| Artefact | Version | SHA-256 |
|---|---|---|
| `packages/risk-config/risk_policy_v1.json` | `1.0.0` | `1601d7c48d57b563f9f14fd85bfdaec7119b2faff5f93710807941692b517258` |
| `ml/artifacts/pause_model_v1.joblib` | `1.0.0-synthetic-v1` | `977d853873da8f91f57aa5b2da9d14d9f3aa48a1d353fb3becb3b55a6c0e05f7` |
| `ml/artifacts/feature_schema_v1.json` | `1.0` | `3d69bcb71a5255f9b03e0e7c4ca599e2a8d9b73d0fea2b8aab687601af51c306` |

- **Weights:** `ml = 0.55`, `rules = 0.30`, `anomaly = 0.15` (renormalized over present components; missing ML/anomaly are never coerced to zero).
- **Thresholds:** `medium_min = 35` (ASK_PURPOSE), `high_min = 70` (COOLING_OFF, 300 s, guardian eligible), `binary_eval_cutoff = 45`.
- **Rationale:** Highest masked hybrid F1 (`0.7192`) across all 9 tested validation weight/cutoff candidates (`ml45/r40/a15`, `ml55/r30/a15`, `ml35/r50/a15` × cutoffs `35/45/50`). All 5 validation challenge cases passed.

## 2. Validation Comparison (Selection Split Only — `validation.csv`, n=1,500)

Purpose-masked first-pay results from `ml/evaluation/v1/validation_comparison.json`:

| Candidate | Cutoff | Recall | FPR | Precision | F1 |
|---|---:|---:|---:|---:|---:|
| `rules_only` | 35 | 0.7250 | 0.3200 | 0.6017 | 0.6576 |
| `rules_only` | 45 | 0.5800 | 0.1889 | 0.6718 | 0.6225 |
| `rules_only` | 50 | 0.4983 | 0.1333 | 0.7136 | 0.5868 |
| `rf_only` (`pause_model_v1`) | 50 | 0.7867 | 0.2367 | 0.6891 | 0.7346 |
| `lr_only` (comparator) | 50 | 0.7617 | 0.1922 | 0.7254 | 0.7431 |
| `ml45_r40_a15` (SRS initial) | 35 | 0.8650 | 0.3800 | 0.6028 | 0.7105 |
| `ml45_r40_a15` | 45 | 0.7183 | 0.2189 | 0.6863 | 0.7020 |
| `ml45_r40_a15` | 50 | 0.6217 | 0.1489 | 0.7357 | 0.6739 |
| **`ml55_r30_a15` (selected)** | **45** | **0.7600** | **0.2356** | **0.6826** | **0.7192** |
| `ml55_r30_a15` | 35 | 0.8817 | 0.3989 | 0.5957 | 0.7110 |
| `ml55_r30_a15` | 50 | 0.6617 | 0.1667 | 0.7258 | 0.6922 |
| `ml35_r50_a15` | 45 | 0.6917 | 0.1967 | 0.7010 | 0.6963 |

`ml55_r30_a15` post-purpose (`purpose_actual_post_question`) at cutoff 45: recall `0.8083`, FPR `0.2367`, precision `0.6948`, F1 `0.7473`.

## 3. Single Frozen Final Test Evaluation (`test.csv`, n=1,500 — NO Retuning)

Generated once via `.\.venv\Scripts\python.exe -m ml.evaluation.evaluate --split test --data-dir ml/data/v1 --artifacts ml/artifacts --eval-dir ml/evaluation/v1` (exit `0`). Full breakdown in `ml/evaluation/v1/final_test_report.json`.

### 3.1 Overall Metrics (binary cutoff `45` for rules/hybrid, `50` for standalone ML)

| Mode | Model | n | Recall | FPR | Precision | F1 | TN / FP / FN / TP |
|---|---|---:|---:|---:|---:|---:|---|
| Purpose-masked (first pay) | `rules_only` | 1500 | 0.5917 | 0.1411 | 0.7365 | 0.6562 | 773 / 127 / 245 / 355 |
| Purpose-masked (first pay) | `rf_only` | 1500 | 0.7933 | 0.2167 | 0.7094 | 0.7490 | 705 / 195 / 124 / 476 |
| Purpose-masked (first pay) | `lr_only` | 1500 | 0.7883 | 0.1811 | 0.7437 | 0.7654 | 737 / 163 / 127 / 473 |
| **Purpose-masked (first pay)** | **`hybrid` (frozen)** | **1500** | **0.7583** | **0.2000** | **0.7165** | **0.7368** | **720 / 180 / 145 / 455** |
| Post-purpose (actual) | `rules_only` | 1500 | 0.7283 | 0.1767 | 0.7332 | 0.7308 | 741 / 159 / 163 / 437 |
| Post-purpose (actual) | `rf_only` | 1500 | 0.8000 | 0.2122 | 0.7154 | 0.7553 | 709 / 191 / 120 / 480 |
| Post-purpose (actual) | `lr_only` | 1500 | 0.8050 | 0.1744 | 0.7547 | 0.7790 | 743 / 157 / 117 / 483 |
| **Post-purpose (actual)** | **`hybrid` (frozen)** | **1500** | **0.8183** | **0.2100** | **0.7221** | **0.7672** | **711 / 189 / 109 / 491** |

### 3.2 Hybrid Slices (`test.csv`)

| Slice | Masked n | Masked Recall | Masked FPR | Actual Recall | Actual FPR |
|---|---:|---:|---:|---:|---:|
| Android | 1327 | 0.7769 | 0.2080 | 0.8318 | 0.2193 |
| iOS | 173 | 0.6197 | 0.1373 | 0.7183 | 0.1373 |
| Cold start (`history_count < 10`) | 334 | 0.7537 | 0.2050 | 0.8358 | 0.2150 |
| Missing call signal | 251 | 0.6250 | 0.1701 | 0.7404 | 0.1769 |

### 3.3 Scenario Flagged Rates (Hybrid, `test.csv`)

| Scenario | n | Masked Flagged | Actual Flagged |
|---|---:|---:|---:|
| `live_coaching` | 180 | 0.8889 | 0.9278 |
| `remote_access` | 120 | 0.8333 | 0.8500 |
| `investment_scam` | 90 | 0.7000 | 0.7667 |
| `advance_fee` | 150 | 0.6800 | 0.7800 |
| `refund_scam` | 60 | 0.5000 | 0.6000 |
| `large_purchase` | 180 | 0.4389 | 0.4389 |
| `legitimate_technical_support` | 90 | 0.3556 | 0.3444 |
| `legitimate_job_or_service` | 90 | 0.2667 | 0.3556 |
| `family_transfer` | 180 | 0.1333 | 0.1389 |
| `routine_payment` | 360 | 0.0583 | 0.0611 |

### 3.4 Locked Challenge Holdout (`ml/evaluation/challenge_holdout.json`)

| Case | Expected Note | Score | Level | Coverage | Action | Result |
|---|---|---:|---|---|---|---|
| `hold-ch-01-legit-tech-support` | avoid false high | 29 | `LOW` | `FULL` | `ALLOW_HANDOFF` | PASS |
| `hold-ch-02-familiar-payee-scam` | high intervention | 91 | `HIGH` | `FULL` | `COOLING_OFF` | PASS |
| `hold-ch-03-new-receiver-ordinary` | low observed risk | 15 | `LOW` | `FULL` | `ALLOW_HANDOFF` | PASS |
| `hold-ch-04-denied-permissions-high-amt` | elevated w/ limited caveat | 79 | `HIGH` | `PARTIAL` | `COOLING_OFF` | PASS |
| `hold-ch-05-inconsistent-cold-start` | uncertain review | 34 | `LOW` | `PARTIAL` | `ALLOW_HANDOFF` | **MISS** (1 pt below `medium_min=35`) |

## 4. SRS Target Check & Honest Limitations

| SRS Synthetic Target | Measured Result | Status |
|---|---|---|
| Recall >= 80% | Masked hybrid `75.83%` (**MISS** by 4.17 pp); Post-purpose hybrid `81.83%` (**PASS**) | PARTIAL |
| FPR <= 20% | Masked hybrid `20.00%` (**PASS**, exact edge); Post-purpose hybrid `21.00%` (**MISS** by 1.00 pp) | PARTIAL |
| Warm single-row inference `< 100 ms` p95 | Masked `p50=54.343 ms`, `p95=61.362 ms`; Actual `p50=44.357 ms`, `p95=57.290 ms` (n=100, Windows Python 3.12 local CPU) | PASS |
| End-to-end API latency `< 1.5 s` p95 | Local `TestClient` smoke test `n=30` `< 1500 ms` (physical mobile→backend network latency NOT RUN) | PARTIAL |

**Key findings for future v2 (NOT changed now — zero retuning on test):**
1. The simpler `lr_only` linear comparator beat both `rf_only` and `hybrid` on held-out masked F1 (`0.7654` vs `0.7368`) and post-purpose F1 (`0.7790` vs `0.7672`), consistent with linear additive shifts in the synthetic v1 dataset generator.
2. `hold-ch-05-inconsistent-cold-start` scored `34` (`LOW` with `PARTIAL` coverage); a future v2 policy should consider treating `history_count == 0` with elevated anomaly/velocity cues as `LIMITED_REVIEW` or `MEDIUM` (`ASK_PURPOSE`).
3. Existing Task 05 charts (`confusion_matrix_val_*.png`, `feature_importance_global_val.png`) remain in `ml/evaluation/v1/`.
4. Synthetic v1 anomalies documented in Task 04/05 (`receiver_risk_score` 100% null, `history_count=0` inconsistencies, label-shifted features) mean these metrics must never be presented as real-world banking fraud accuracy.

## 5. Verification Commands & Exit Codes

All commands executed on Windows PowerShell 5.1 inside `C:\Projects\PAUSE`:

| Command | Exit | Outcome |
|---|---:|---|
| `.\.venv\Scripts\python.exe -m pytest packages/intelligence/tests services/backend/tests/test_risk_api.py services/backend/tests/test_contracts_and_auth.py -v` | `0` | **18 passed**, 1 Starlette deprecation warning |
| `.\.venv\Scripts\python.exe -m pytest ml/tests -v` | `0` | Included in initial 23-item suite (`4/4` ML tests passed) |
| `.\.venv\Scripts\python.exe -m ruff check packages/intelligence services/backend ml scripts` | `0` | `All checks passed!` |
| `.\.venv\Scripts\python.exe scripts/export_openapi.py --check` | `0` | Matches FastAPI OpenAPI schema |
| `apps/mobile`: `npm run lint` | `0` | Clean |
| `apps/mobile`: `npm run typecheck` | `0` | Clean |
| `apps/mobile`: `npm test -- __tests__/offlineRulesAndClient.test.ts` | `0` | **4/4 passed** (all 8 shared Python/TS golden vectors match) |
| `.\.venv\Scripts\python.exe -m ml.evaluation.evaluate --split test --data-dir ml/data/v1 --artifacts ml/artifacts --eval-dir ml/evaluation/v1` | `0` | Single frozen final test saved |
| Real Postgres DB persistence & physical Android→local API test | — | **NOT RUN** (in-memory bounded idempotency/ownership store active; DB adapter remains in `app/idempotency.py` for Task 08+) |

## 6. Test Matrix Status (Task 06)

- **AT-03 (challenge cases):** PARTIAL (validation 5/5 pass; holdout 4/5 pass, `hold-ch-05` documented honestly).
- **AT-04 (hybrid fusion / purpose reassessment / rules floor):** PASS (unit + FastAPI integration tests).
- **AT-05 (offline fallback / tamper rejection / no fake ML):** PASS (`RULES_ONLY` on tampered joblib; `OFFLINE_RULES` with `local-offline-` ID prefix & `guardian_eligible=false`).
- **AT-06 (missing signals `null ≠ false`, coverage NONE/LIMITED/PARTIAL/FULL):** PASS (8 shared Python/TS golden vectors).
- **AT-11 (auth / schema / forbidden extras / idempotency / redaction):** PASS (`401`/`403`/`409`/`422`/`400`).
- **AT-13 (frozen policy hash check / single-run test / honest metrics):** PASS.
