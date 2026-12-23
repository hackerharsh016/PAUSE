# Dataset Audit v1 (Task 05)

- **Classification:** `SYNTHETIC_V1_PROTOTYPE_ONLY`
- **Shape:** full=[10000, 27], train=[7000, 27], val=[1500, 27], test=[1500, 27]
- **Group disjointness:** PASS (140 train / 30 val / 30 test cohorts, 0 overlaps)
- **Test model evaluation:** NOT RUN by design (structural audit only)
- **`receiver_risk_score` all null:** `True` (excluded)
- **Purpose non-`unknown` fraction:** `0.5433` (masked to `unknown` for first-Pay)

## Anomalies & Caveats

- `history0_with_velocity_gt0`: **192**
- `history0_with_prev_dismissals_gt0`: **90**
- `remote_usage1_with_install0`: **593**
- `active_call0_with_duration_gt0`: **0**
- `active_call1_with_duration_eq0`: **0**
- `source_qr_with_pasted1`: **0**
- `negative_amount`: **0**
- `negative_entry_duration`: **0**
- `negative_session_duration`: **0**

> All 10,000 rows are synthetic. Generator shifts several behavioural features by label and repeats scenario types across cohort-disjoint splits. Not real-world fraud data.
