# PAUSE Intelligence — synthetic training dataset v1

For Android-first React Native Safe Pay, with reduced iOS signal coverage. All 10,000 rows are artificial payment requests, not actual transactions or observed fraud. Labels are assigned by synthetic scenario membership, not by a weighted risk formula. Scenario distributions overlap intentionally; their parameters are assumptions, not empirical estimates. This dataset is suitable for pipeline and prototype experiments only, not real-world fraud accuracy, calibrated probabilities, or production deployment.

## Files
- pause_synthetic_v1.csv: all 10,000 records.
- train.csv: 7,000; validation.csv: 1,500; test.csv: 1,500.
- generate_dataset.py: reproducible generator (seed 42; install numpy and pandas).

Each split contains 60% legitimate and 40% simulated suspicious requests. Scenario cohorts are disjoint between splits; scenario types recur across splits, so this is not an external or unseen-scam validation set. Generate independently authored scenarios and collect consented real-world observations before stronger claims.

## Data dictionary
Blank cells represent unavailable/not applicable information, not false or zero. `payment_purpose=unknown` means no answer available. All boolean fields use 0/1 when present.

| Column | Meaning |
|---|---|
| record_id | Synthetic row identifier; exclude from features |
| scenario_group | Synthetic cohort; grouping metadata only |
| scenario | Generator scenario; exclude from features to prevent leakage |
| split | Preassigned partition; exclude from features |
| is_suspicious | Synthetic binary target: 0 legitimate, 1 suspicious |
| platform | Android/iOS; evaluation slice, exclude from initial predictors |
| amount | Requested INR amount, not completed transfer |
| amount_to_baseline_ratio | Amount divided by synthetic median request amount; blank with fewer than 10 historical requests |
| is_new_receiver | First request to receiver in available local history |
| receiver_request_count | Previous requests to receiver |
| payment_velocity_24h | Recent request count, not verified transfers |
| payment_purpose | Self-reported purpose or unknown |
| payment_source | qr, upi_id, saved_contact or shared_link |
| receiver_risk_score | Entirely blank; no authorised reputation feed assumed; exclude from v1 model |
| active_call | Observed call-state proxy; not call content or proof of coaching |
| call_duration_seconds | Observed approximate duration; 0 when known idle |
| recent_remote_app_install | Known remote-tool installation indicator, not proof of abuse |
| recent_remote_app_usage | Recent tool usage, not active screen-sharing evidence |
| communication_app_switch_count | Recent permitted usage-event count |
| unusual_session_time | Deviation from available personal timing baseline |
| amount_entry_duration_ms | Time spent entering amount |
| amount_edit_count | Amount corrections |
| receiver_edit_count | Receiver corrections |
| receiver_id_pasted | In-app paste indicator; blank outside manual UPI-ID flow |
| session_duration_seconds | Total payment initiation session duration |
| previous_warning_dismissals | Recent warning dismissal count |
| history_count | Available historical request count |

## Training contract
Use explicit feature allowlist: all fields after platform except receiver_risk_score. Keep labels and metadata out of X. Fit preprocessing on train only; use median imputation with missingness flags for numeric features, unknown category and one-hot encoding for categoricals. Fit logistic regression and random forest, tune on validation only, evaluate on test only. For initial Pay assessment, evaluate separately with purpose unknown; after verification, use the actual answer. Report false-positive rate, recall and precision separately for Android, iOS, missing permissions and cold start. The generator uses simplified availability assumptions; actual native APIs need device testing. Never interpret synthetic scores as fraud probabilities.

No real UPI IDs, names, phone numbers, PINs, bank credentials, messages or call audio are included. Receiver reputation is deliberately not fabricated. No model has been trained in this delivery.
