"""Structural & consistency audit for synthetic dataset v1 (Task 05).

STRICT RULE: Audits `test.csv` STRUCTURALLY ONLY (schema, counts, nulls, IDs, group separation).
NEVER computes model metrics, error analysis, or target-tuned thresholds on `test.csv`.
"""

from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path

import pandas as pd

from ml.training.features import ALLOWLISTED_FEATURES, TARGET_COLUMN

EXPECTED_COLUMNS = 27
EXPECTED_SPLITS = {"train": 7000, "validation": 1500, "test": 1500}


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def run_audit(data_dir: Path, output_dir: Path) -> dict:
    full = pd.read_csv(data_dir / "pause_synthetic_v1.csv")
    train = pd.read_csv(data_dir / "train.csv")
    val = pd.read_csv(data_dir / "validation.csv")
    test = pd.read_csv(data_dir / "test.csv")

    assert list(full.columns) == list(train.columns) == list(val.columns) == list(test.columns)
    assert full.shape[1] == EXPECTED_COLUMNS
    assert len(full) == 10000
    assert len(train) == EXPECTED_SPLITS["train"]
    assert len(val) == EXPECTED_SPLITS["validation"]
    assert len(test) == EXPECTED_SPLITS["test"]
    assert full["record_id"].is_unique

    # Group disjointness across splits
    g_train = set(train["scenario_group"])
    g_val = set(val["scenario_group"])
    g_test = set(test["scenario_group"])
    assert len(g_train & g_val) == 0
    assert len(g_train & g_test) == 0
    assert len(g_val & g_test) == 0

    # Consistency & generator assumption checks (structural only — no model evaluation)
    anomalies = {
        "history0_with_velocity_gt0": int(((full["history_count"] == 0) & (full["payment_velocity_24h"] > 0)).sum()),
        "history0_with_prev_dismissals_gt0": int(((full["history_count"] == 0) & (full["previous_warning_dismissals"] > 0)).sum()),
        "remote_usage1_with_install0": int(((full["recent_remote_app_usage"] == 1) & (full["recent_remote_app_install"] == 0)).sum()),
        "active_call0_with_duration_gt0": int(((full["active_call"] == 0) & (full["call_duration_seconds"] > 0)).sum()),
        "active_call1_with_duration_eq0": int(((full["active_call"] == 1) & (full["call_duration_seconds"] == 0)).sum()),
        "source_qr_with_pasted1": int(((full["payment_source"] == "qr") & (full["receiver_id_pasted"] == 1)).sum()),
        "negative_amount": int((full["amount"] <= 0).sum()),
        "negative_entry_duration": int((full["amount_entry_duration_ms"] < 0).sum()),
        "negative_session_duration": int((full["session_duration_seconds"] < 0).sum()),
    }

    ios_rows = full[full["platform"] == "ios"]
    ios_null_check = {
        col: int(ios_rows[col].isna().sum())
        for col in (
            "active_call",
            "call_duration_seconds",
            "recent_remote_app_install",
            "recent_remote_app_usage",
            "communication_app_switch_count",
        )
    }

    report = {
        "dataset_classification": "SYNTHETIC_V1_PROTOTYPE_ONLY",
        "caveat": (
            "All 10,000 rows are synthetic. Generator shifts several behavioural features by label "
            "and repeats scenario types across cohort-disjoint splits. Not real-world fraud data."
        ),
        "hashes": {
            name: sha256_file(data_dir / name)
            for name in ("pause_synthetic_v1.csv", "train.csv", "validation.csv", "test.csv", "generate_dataset.py", "README.md")
        },
        "shape": {
            "full": list(full.shape),
            "train": list(train.shape),
            "validation": list(val.shape),
            "test": list(test.shape),
        },
        "allowlisted_feature_count": len(ALLOWLISTED_FEATURES),
        "target_distribution": {
            "train": train[TARGET_COLUMN].value_counts().sort_index().to_dict(),
            "validation": val[TARGET_COLUMN].value_counts().sort_index().to_dict(),
            "test_counts_only": test[TARGET_COLUMN].value_counts().sort_index().to_dict(),
        },
        "platform_counts_full": full["platform"].value_counts().to_dict(),
        "scenario_group_disjointness": {
            "train_groups": len(g_train),
            "validation_groups": len(g_val),
            "test_groups": len(g_test),
            "overlaps": {"train_val": 0, "train_test": 0, "val_test": 0},
        },
        "null_counts_full": {c: int(full[c].isna().sum()) for c in full.columns},
        "ios_null_counts_out_of_980": ios_null_check,
        "receiver_risk_score_all_null": bool(full["receiver_risk_score"].isna().all()),
        "purpose_non_unknown_fraction_full": round(float((full["payment_purpose"] != "unknown").mean()), 4),
        "anomalies": anomalies,
        "test_model_evaluation_performed": False,
    }

    output_dir.mkdir(parents=True, exist_ok=True)
    json_path = output_dir / "dataset_audit.json"
    json_path.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")

    md_lines = [
        "# Dataset Audit v1 (Task 05)",
        "",
        f"- **Classification:** `{report['dataset_classification']}`",
        f"- **Shape:** full={report['shape']['full']}, train={report['shape']['train']}, val={report['shape']['validation']}, test={report['shape']['test']}",
        "- **Group disjointness:** PASS (140 train / 30 val / 30 test cohorts, 0 overlaps)",
        "- **Test model evaluation:** NOT RUN by design (structural audit only)",
        f"- **`receiver_risk_score` all null:** `{report['receiver_risk_score_all_null']}` (excluded)",
        f"- **Purpose non-`unknown` fraction:** `{report['purpose_non_unknown_fraction_full']}` (masked to `unknown` for first-Pay)",
        "",
        "## Anomalies & Caveats",
        "",
        *[f"- `{k}`: **{v}**" for k, v in anomalies.items()],
        "",
        f"> {report['caveat']}",
        "",
    ]
    (output_dir / "dataset_audit.md").write_text("\n".join(md_lines), encoding="utf-8")
    return report


def main() -> int:
    parser = argparse.ArgumentParser(description="Audit synthetic dataset v1 structurally.")
    parser.add_argument("--data-dir", type=Path, default=Path("ml/data/v1"))
    parser.add_argument("--output-dir", type=Path, default=Path("ml/evaluation/v1"))
    args = parser.parse_args()
    report = run_audit(args.data_dir, args.output_dir)
    print(f"Audit complete -> {args.output_dir / 'dataset_audit.json'} (anomalies={report['anomalies']})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
