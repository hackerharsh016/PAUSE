# PAUSE Intelligence | training and evaluation protocol

Immutable input `ML data/PAUSE_ML_Training_Data_v1.zip` (original provided archive). Contains full CSV, train/validation/test, generator and README. Extract verified archive to `ml/data/v1/`; hash archive and each file. Read README and generator before training. Expected 10,000 rows, 27 columns, 6,000 normal/4,000 suspicious; split 7,000/1,500/1,500 with 60/40 labels, group-disjoint (scenario categories recur). Do not overwrite original. Synthetic scenarios reflect assumptions, not empirical fraud prevalence. No real banking data. Receiver reputation is all null.

## Allowlist (exact 20)

```
amount, amount_to_baseline_ratio, is_new_receiver, receiver_request_count,
payment_velocity_24h, payment_purpose, payment_source, active_call,
call_duration_seconds, recent_remote_app_install, recent_remote_app_usage,
communication_app_switch_count, unusual_session_time, amount_entry_duration_ms,
amount_edit_count, receiver_edit_count, receiver_id_pasted, session_duration_seconds,
previous_warning_dismissals, history_count
```

Target `is_suspicious`; exclude `record_id`, `scenario_group`, `scenario`, `split`, `platform` (slice only), target and `receiver_risk_score`. Numeric booleans 0/1 or null, categorical purpose/source unknown; server converts integer paise to INR. No predictor inferred from label or future outcome. Note synthetic generator makes distributions partly label-dependent and simplifies windows/history; audit contradictions (e.g. nonzero previous events when no history, duration/availability, remote tool proxy, source categories). Do not repair test rows or invent real measurements. If material mismatch, document proposed versioned regeneration with independently frozen cohorts and approval; report limitations of original V1. Record runtime windows: 24h velocity, 48h install, 30min use, 5min switches, 30d warning dismissals, >=10 suitable baseline requests; these are proposals not measured. First-pay purpose unknown; use actual self-report only after question. Evaluate both modes explicitly (shared preprocessing pipeline with purpose masking augmentation in train only, or documented separate phase strategy; avoid inference using unobserved answer).

## Task 05 training

Validate schema, null/range/type and IDs, partitions/group separation; test partition may be structurally audited but labels/results not used for model selection. Fit numeric median+missing indicators, categorical unknown+OneHotEncoder(handle_unknown='ignore') inside sklearn ColumnTransformer/Pipeline, train LR comparator and RF (150 trees, depth 8, min leaf 5, balanced, seed 42, bounded CPU). Tune hyperparams using validation only, record candidates and random seeds. Produce reproducible scripts, pinned Python deps, fitted pipeline, schema, model metadata including hashes/versions, validation metrics and charts. Select candidate using declared recall/FPR tradeoff, not test. Add independently authored cases separate from training; separate validation challenge set and held-out challenge set before tuning, record provenance. Mask iOS/unavailable signals and purpose before initial evaluation. Do not claim deployed model until Task 06 integration.

## Task 06 fusion and final evaluation

Rule evidence from snapshot only. Statistical anomaly median/MAD, exclude flagged/demo/cancelled trusted history. Initial candidate weights ML .45, rules .40, anomaly .15; tune validation only, separately document missing component handling and escalation floors. Low 0–34, medium 35–69, high 70–100, limited context policy; score not calibrated probability. Offline local TS rules share versioned JSON + golden vectors; never imitate ML. Validate strong scenarios and ordinary calls/new payees, missingness, cold start, changed revision. Freeze model/policy/config + checksum before final test, evaluate once on held-out CSV and independently authored held-out cases; report LR/RF/rules-only/hybrid precision, recall, F1, FPR, confusion matrices, Android/iOS/permission/cold-start/scenario slices with sample counts and latency p50/p95. Report any failures honestly, don't retune on test. Goals from SRS: synthetic recall >=80%, FPR <=20%, warm inference p95 <100ms, API p95 <1.5s documented network; no real-world claim. If failed, record next version requiring new holdout, retain deterministic safeguards. Load trusted joblib checksum with pinned deps only, model readiness explicit, rollback labelled rules-only. Artefacts: pause_model_v1.joblib, feature_schema_v1.json, model_metadata.json, risk_policy_v1.json, evaluation_report.json, charts, golden vectors and reproducible commands.
