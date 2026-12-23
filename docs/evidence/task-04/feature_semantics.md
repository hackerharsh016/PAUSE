# Task 04 — Feature Semantics Audit (20-Field Allowlist)

> **Purpose:** Authoritative alignment table handed off from Task 04 (native Android/TS collection) to **Task 05** (ML training on synthetic V1 data).
> **Never silently reinterpret** synthetic generator assumptions as empirical mobile behaviour.

| # | Feature Name | Source | Unit | Proposed Runtime Window | Missing / Unavailable Reason | Dataset V1 Generator Gap / Actual Android Behavior |
|---|---|---|---|---|---|---|
| 1 | `amount` | Draft (`amountPaise`) | INR decimal (derived once from integer paise) | Current draft | Never null (required core) | CSV uses float INR clipped `[10, 100000]`; API sends integer `amount_paise` and derives exact INR once. |
| 2 | `amount_to_baseline_ratio` | Local trusted history (`computeRobustBaseline`) | Ratio | Rolling prior trusted requests (`>=10` min) | `no_history` when count `< 10` or median `<= 0` | Excludes demo, cancelled, high-flagged & duplicate revisions. CSV uses synthetic lognormal median unrelated to `history_count`. |
| 3 | `is_new_receiver` | Local history | bool (`0`/`1`/null) | All prior distinct local requests | `no_history` when `history_count == 0` | Means "new in PAUSE local history" — **never** "new bank payee". |
| 4 | `receiver_request_count` | Local history | int | All prior distinct local requests | `no_history` when `history_count == 0` | Uses opaque local `receiverKeyHash`; raw VPA never leaves device. |
| 5 | `payment_velocity_24h` | Local history | int | Rolling **24 h** (proposal) | Derived (`0` when empty) | **Gap:** CSV generator emitted `payment_velocity_24h > 0` on `192` rows where `history_count == 0` (`ML_DATASET_AUDIT.md`). Runtime correctly returns `0` when `history_count == 0`. |
| 6 | `payment_purpose` | User self-report | enum (`unknown` + 9) | Post-question only | `not_applicable` before question | **Leakage caveat:** CSV contains non-`unknown` values on 54.3% of rows; Task 05 **must mask to `unknown`** for first-Pay training/evaluation. |
| 7 | `payment_source` | Draft entry path | enum (`qr`, `upi_id`, `saved_contact`, `shared_link`, `unknown`) | Current draft | Never null | Mobile `number_local` maps explicitly to `saved_contact`. |
| 8 | `active_call` | Android `TelephonyManager` / `TelephonyCallback` (API 31+) | bool (`0`/`1`/null) | Point-in-time foreground | `permission_denied`, `unsupported`, `stale`, `error` | Off-hook may include dialling; **never** reads numbers/audio or VoIP calls. iOS stub returns `unsupported` (`null`). |
| 9 | `call_duration_seconds` | Monotonic `SystemClock.elapsedRealtime()` | int seconds (`0` if idle) | Since observed transition to `OFFHOOK` | `stale` (`preexisting_call_unknown_start`) if already off-hook | Never guesses duration of pre-existing calls. CSV directly shifted duration by `label`. |
| 10 | `recent_remote_app_install` | Android targeted `PackageManager` (`<queries>`, 5 tools) | bool (`0`/`1`/null) | **48 h** proposal (`firstInstallTime`) | `unsupported` (iOS), `error` | Tool list version `2026-12-v1` (AnyDesk, TeamViewer QS/Remote, RustDesk, Chrome Remote Desktop). Installed ≠ abuse. NO `QUERY_ALL_PACKAGES`. |
| 11 | `recent_remote_app_usage` | Android `UsageStatsManager` | bool (`0`/`1`/null) | **30 min** proposal | `permission_denied`, `unsupported` (iOS), `stale` | Special Usage Access required. Does **not** prove active screen sharing. `593` CSV rows have `usage=1, install=0` (plausible for older install). |
| 12 | `communication_app_switch_count` | Android `UsageStatsManager` | int | **5 min** proposal | `permission_denied`, `unsupported` (iOS), `stale` | Aggregate count across 8 curated comms packages only; **no raw app timeline leaves device**. |
| 13 | `unusual_session_time` | Local trusted history | bool (`0`/`1`/null) | Hour-of-day vs `>=10` trusted requests | `no_history` when trusted count `< 10` | Runtime checks UTC hour proximity (`<10%` within `±2h`); CSV uses synthetic label-shifted Bernoulli. |
| 14 | `amount_entry_duration_ms` | In-app metrics | int ms | Monotonic draft session | Observed (`>=0`, clock-rollback clamped) | Clamped to `>=0` if clock jumps backwards. |
| 15 | `amount_edit_count` | In-app metrics | int | Current draft | Observed | Counts actual keypad/text mutations. |
| 16 | `receiver_edit_count` | In-app metrics | int | Current draft | Observed | Increments only when receiver changes. |
| 17 | `receiver_id_pasted` | In-app heuristic (no clipboard read!) | bool (`0`/`1`/null) | Current draft | `not_applicable` (`null`) when source `!= 'upi_id'` | Heuristic detects multi-char paste jump in TextInput without reading clipboard. Exact nullness matches CSV (`qr`/`saved_contact` null). |
| 18 | `session_duration_seconds` | In-app metrics | int seconds | Session start → draft freeze | Observed (`>=0`, clock-rollback clamped) | Clamped to `>=0` on rollback. |
| 19 | `previous_warning_dismissals` | Local history | int | Rolling **30 d** proposal | Derived (`0` when empty) | **Gap:** CSV emitted `>0` on `90` rows where `history_count == 0`. Runtime returns `0` when `history_count == 0`. |
| 20 | `history_count` | Local history | int | All prior distinct non-demo requests | Derived (`0` on cold start) | Excludes current draft and duplicate revisions. |

## Excluded Fields (Never Sent or Passed to Model)

`record_id`, `scenario_group`, `scenario`, `split`, `platform` (evaluation slice only), `is_suspicious` (target), `receiver_risk_score` (100% null reserved), `vpa`, `raw_uri`, `original_uri`, `clipboard`, `contacts`, `app_names`.

## Known Mismatches Handed to Task 05

1. Generator's bare counts lack explicit timestamps (runtime windows `24h`, `48h`, `30m`, `5m`, `30d`, `>=10` baseline are proposed values).
2. `history_count == 0` inconsistencies (`192` velocity, `90` dismissals) in synthetic V1 CSV — do **not** silently alter V1 raw files; document caveat and propose V2 regeneration ADR if needed.
3. Active screen sharing in third-party apps is excluded from v1.
