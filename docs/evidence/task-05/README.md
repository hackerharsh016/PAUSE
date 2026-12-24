# Task 05 Evidence — Synthetic Dataset Audit & ML Training (Validation-Only)

> **Date:** 2026-12-24 · **Branch:** `task/05-ml-training` · **Integration baseline SHA:** `5ec13f6` (`main`, PR #4 Task 04 merged)
> **MANDATORY CAVEAT:** All metrics below are **synthetic V1 validation metrics only** — NOT real-world fraud accuracy, NOT empirical prevalence, and NOT calibrated fraud probabilities. **Final held-out `test.csv` model evaluation is intentionally `NOT RUN BY DESIGN` in Task 05** (deferred to Task 06 after policy freeze).

## 1. Structural Dataset Audit (`ml/evaluation/v1/dataset_audit.json`)

- **Shape:** full `(10000, 27)`, train `(7000, 27)`, validation `(1500, 27)`, test `(1500, 27)` (structural check only on test).
- **Group disjointness:** PASS (`140` train / `30` val / `30` test cohorts, `0` overlaps).
- **`receiver_risk_score`:** 100% null (excluded).
- **Purpose non-`unknown` fraction:** `0.5433` (masked to `unknown` via train-only augmentation & separate validation evaluation).
- **Known V1 anomalies preserved (not silently altered):**
  - `history0_with_velocity_gt0`: **192**
  - `history0_with_prev_dismissals_gt0`: **90**
  - `remote_usage1_with_install0`: **593**
  - All other consistency checks (`active_call` vs duration, `qr` vs `pasted`, negative amounts/durations): **0**.

## 2. Candidate Comparison — Validation Only (`n = 1,500`, `threshold = 0.50`)

Shared `ColumnTransformer` (numeric median + missingness indicators, categorical `'unknown'` + `OneHotEncoder(handle_unknown='ignore')`) fitted on `train.csv` **only** with purpose-masking augmentation.

| Candidate | Fit (s) | Warm Latency p50 / p95 (n=200) | Val Masked (First-Pay) Recall / FPR / F1 / Prec | Val Actual (Post-Q) Recall / FPR / F1 / Prec |
|---|---|---|---|---|
| `lr_balanced_c1` (comparator) | `0.509` | `9.0 / 15.4 ms` | `0.7617 / 0.1922 / 0.7431 / 0.7254` | `0.7883 / 0.1689 / 0.7722 / 0.7568` |
| **`rf_d8_l5_t150` (selected)** | `1.776` | **`53.7 / 59.4 ms`** | **`0.7867 / 0.2367 / 0.7346 / 0.6891`** | **`0.7933 / 0.2278 / 0.7432 / 0.6990`** |
| `rf_d10_l5_t200` | `2.505` | `55.6 / 69.0 ms` | `0.7833 / 0.2278 / 0.7373 / 0.6963` | `0.7917 / 0.2178 / 0.7474 / 0.7079` |

### Selected Model (`rf_d8_l5_t150`) Key Validation Slices (Purpose Masked)
- **Android (`n=1,343`):** recall `0.7838`, FPR `0.2367`, F1 `0.7309`
- **iOS (`n=157`):** recall `0.8088`, FPR `0.2360`, F1 `0.7639`
- **Cold start `history_count < 10` (`n=357`):** recall `0.8000`, FPR `0.2972`, F1 `0.7160`
- **Missing call signal (`n=240`):** recall `0.7708`, FPR `0.2153`, F1 `0.7363`

> **Honest limitation:** At raw threshold `0.50`, standalone `rf_d8_l5_t150` does **not** yet meet both SRS goals simultaneously (`recall >= 0.80`, `FPR <= 0.20`) on masked-purpose validation (`0.7867` / `0.2367`). `lr_balanced_c1` achieved lower FPR (`0.1922`) with lower recall (`0.7617`). Both models are preserved for **Task 06** hybrid fusion & validation-only threshold tuning. Warm single-row inference (`p95 = 59.4 ms`) meets `< 100 ms`.

## 3. Artefacts & Integrity

- `ml/artifacts/pause_model_v1.joblib` (selected RF pipeline)
- `ml/artifacts/lr_comparator_v1.joblib` (LR comparator pipeline)
- `ml/artifacts/feature_schema_v1.json` (exact 20-feature allowlist & missingness policy)
- `ml/artifacts/model_metadata.json` (dataset/artefact SHA-256, library versions, seed `42`, limitations)
- `ml/artifacts/sha256_manifest.json` (verified by `ml/tests/test_ml_pipeline.py`)
- `ml/evaluation/v1/{dataset_audit.json, dataset_audit.md, validation_report.json, confusion_matrix_val_masked.png, confusion_matrix_val_actual.png, feature_importance_global_val.png}`
- Independent challenge fixtures: `ml/evaluation/challenge_validation.json` (validation inspection) and `ml/evaluation/challenge_holdout.json` (locked untouched for Task 06).

> Note: Global feature importance chart is **not** a per-prediction explanation.
