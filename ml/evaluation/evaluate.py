"""Validation comparison & frozen single-run final test evaluation (Task 06).

STRICT RULES:
- `--split validation`: compares rules-only, LR-only, RF-only, and hybrid weight candidates.
- `--split test`: REFUSES to run unless `ml/evaluation/v1/policy_freeze.json` exists AND matches
  the exact current SHA-256 checksums of `risk_policy_v1.json`, `pause_model_v1.joblib`, and
  `feature_schema_v1.json`. Evaluates held-out `test.csv` + locked `challenge_holdout.json` once.
  NEVER retune after viewing final test results.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
import time
from copy import deepcopy
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from pause_intelligence import (
    ALLOWLISTED_FEATURES,
    HybridRiskEngine,
    evaluate_rules,
    load_policy,
    load_trusted_model,
)
from sklearn.metrics import confusion_matrix, f1_score, precision_score, recall_score

ROOT = Path(__file__).resolve().parents[2]
POLICY_PATH = ROOT / "packages" / "risk-config" / "risk_policy_v1.json"
FREEZE_PATH = ROOT / "ml" / "evaluation" / "v1" / "policy_freeze.json"


def _sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def _metrics(y_true: np.ndarray, y_pred: np.ndarray) -> dict[str, Any]:
    cm = confusion_matrix(y_true, y_pred, labels=[0, 1])
    tn, fp, fn, tp = (int(x) for x in cm.ravel())
    fpr = fp / (fp + tn) if (fp + tn) > 0 else 0.0
    return {
        "n": int(len(y_true)),
        "recall": round(float(recall_score(y_true, y_pred, zero_division=0)), 4),
        "precision": round(float(precision_score(y_true, y_pred, zero_division=0)), 4),
        "f1": round(float(f1_score(y_true, y_pred, zero_division=0)), 4),
        "fpr": round(float(fpr), 4),
        "confusion_matrix": {"tn": tn, "fp": fp, "fn": fn, "tp": tp},
    }


def _row_to_features(row: pd.Series, *, mask_purpose: bool) -> dict[str, Any]:
    feats: dict[str, Any] = {}
    for col in ALLOWLISTED_FEATURES:
        val = row[col]
        if col == "payment_purpose" and mask_purpose:
            feats[col] = "unknown"
        elif pd.isna(val):
            feats[col] = None
        elif isinstance(val, (np.integer, int)):
            feats[col] = int(val)
        elif isinstance(val, (np.floating, float)):
            feats[col] = float(val)
        else:
            feats[col] = str(val)
    return feats


def _score_dataframe(
    df: pd.DataFrame,
    engine: HybridRiskEngine,
    *,
    lr_model: Any | None,
    mask_purpose: bool,
    binary_cutoff: int,
) -> dict[str, Any]:
    y_true = df["is_suspicious"].astype(int).to_numpy()
    rules_scores = []
    rf_scores = []
    hybrid_scores = []
    lr_scores = []
    times_ms = []

    # Vectorised ML predictions for speed; per-row timing sampled separately on engine.assess()
    X_eval = df.loc[:, list(ALLOWLISTED_FEATURES)].copy()
    if mask_purpose:
        X_eval["payment_purpose"] = "unknown"
    for col in ("payment_purpose", "payment_source"):
        X_eval[col] = X_eval[col].where(X_eval[col].notna(), "unknown").astype(str)
    for col in ALLOWLISTED_FEATURES:
        if col not in ("payment_purpose", "payment_source"):
            X_eval[col] = pd.to_numeric(X_eval[col], errors="coerce")

    rf_probs = engine.model_bundle.pipeline.predict_proba(X_eval)[:, 1] * 100.0
    lr_probs = (lr_model.predict_proba(X_eval)[:, 1] * 100.0) if lr_model is not None else None

    w = engine.policy["weights"]
    from pause_intelligence.anomaly import compute_anomaly_score

    for idx in range(len(df)):
        feats = _row_to_features(df.iloc[idx], mask_purpose=mask_purpose)
        r_eval = evaluate_rules(feats, engine.policy)
        anom = compute_anomaly_score(feats, engine.policy)
        ml_s = float(rf_probs[idx])

        comps = [(r_eval.rule_score, float(w["rules"])), (ml_s, float(w["ml"]))]
        if anom is not None:
            comps.append((anom, float(w["anomaly"])))
        w_sum = sum(cw for _, cw in comps)
        fused = sum(cs * cw for cs, cw in comps) / w_sum
        final_s = int(round(min(100.0, max(float(r_eval.floor_score), fused))))

        rules_scores.append(r_eval.rule_score)
        rf_scores.append(ml_s)
        hybrid_scores.append(final_s)
        if lr_probs is not None:
            lr_scores.append(float(lr_probs[idx]))

    # Sample warm single-row engine.assess() latency honestly (n=100)
    sample_n = min(100, len(df))
    for i in range(5):
        engine.assess(_row_to_features(df.iloc[i], mask_purpose=mask_purpose))
    for i in range(sample_n):
        f = _row_to_features(df.iloc[i], mask_purpose=mask_purpose)
        t0 = time.perf_counter()
        engine.assess(f)
        times_ms.append((time.perf_counter() - t0) * 1000.0)

    def _slice_bundle(scores_arr: np.ndarray, cutoff: float) -> dict[str, Any]:
        preds = (scores_arr >= cutoff).astype(int)
        out: dict[str, Any] = {"overall": _metrics(y_true, preds)}
        for plat in ("android", "ios"):
            m = (df["platform"] == plat).to_numpy()
            if m.any():
                out[f"platform_{plat}"] = _metrics(y_true[m], preds[m])
        cold = (df["history_count"] < 10).to_numpy()
        if cold.any():
            out["cold_start_history_lt_10"] = _metrics(y_true[cold], preds[cold])
        no_call = df["active_call"].isna().to_numpy()
        if no_call.any():
            out["missing_call_signal"] = _metrics(y_true[no_call], preds[no_call])
        scen_metrics = {}
        for scen in sorted(df["scenario"].unique()):
            sm = (df["scenario"] == scen).to_numpy()
            scen_metrics[scen] = {
                "n": int(sm.sum()),
                "flagged_rate": round(float(preds[sm].mean()), 4),
            }
        out["by_scenario_flagged_rate"] = scen_metrics
        return out

    result: dict[str, Any] = {
        "rules_only": _slice_bundle(np.array(rules_scores), float(binary_cutoff)),
        "rf_only": _slice_bundle(np.array(rf_scores), 50.0),
        "hybrid": _slice_bundle(np.array(hybrid_scores), float(binary_cutoff)),
        "engine_single_row_latency_ms": {
            "sample_size": sample_n,
            "p50": round(float(np.percentile(times_ms, 50)), 3),
            "p95": round(float(np.percentile(times_ms, 95)), 3),
        },
    }
    if lr_probs is not None:
        result["lr_only"] = _slice_bundle(np.array(lr_scores), 50.0)
    return result


def _eval_challenge_cases(engine: HybridRiskEngine, path: Path) -> list[dict[str, Any]]:
    data = json.loads(path.read_text(encoding="utf-8"))
    out = []
    for case in data["cases"]:
        res = engine.assess(case["features"])
        out.append(
            {
                "id": case["id"],
                "expected_risk_note": case["expected_risk_note"],
                "risk_score": res.risk_score,
                "ml_score": res.ml_score,
                "rule_score": res.rule_score,
                "anomaly_score": res.anomaly_score,
                "risk_level": res.risk_level.value,
                "coverage": res.coverage.value,
                "action": res.action.value,
                "triggered_codes": [e.code for e in res.evidence],
            }
        )
    return out


def run_validation(data_dir: Path, artifacts_dir: Path, eval_dir: Path) -> dict[str, Any]:
    val_df = pd.read_csv(data_dir / "validation.csv")
    base_policy, checksum = load_policy(POLICY_PATH)
    bundle = load_trusted_model(artifacts_dir)
    if not bundle.ready:
        raise RuntimeError(f"Model artefact not ready: {bundle.error}")
    lr_model = joblib.load(artifacts_dir / "lr_comparator_v1.joblib")

    weight_grid = [
        {"ml": 0.45, "rules": 0.40, "anomaly": 0.15},
        {"ml": 0.55, "rules": 0.30, "anomaly": 0.15},
        {"ml": 0.35, "rules": 0.50, "anomaly": 0.15},
    ]
    cutoff_grid = [35, 45, 50]

    comparisons = {}
    for wg in weight_grid:
        pol = deepcopy(base_policy)
        pol["weights"] = wg
        eng = HybridRiskEngine(pol, checksum, bundle)
        key = f"ml{int(wg['ml']*100)}_r{int(wg['rules']*100)}_a{int(wg['anomaly']*100)}"
        by_cutoff = {}
        for c in cutoff_grid:
            masked = _score_dataframe(val_df, eng, lr_model=lr_model, mask_purpose=True, binary_cutoff=c)
            actual = _score_dataframe(val_df, eng, lr_model=lr_model, mask_purpose=False, binary_cutoff=c)
            by_cutoff[f"cutoff_{c}"] = {
                "purpose_masked_first_pay": {
                    "hybrid": masked["hybrid"]["overall"],
                    "rules_only": masked["rules_only"]["overall"],
                    "rf_only": masked["rf_only"]["overall"],
                    "lr_only": masked["lr_only"]["overall"],
                },
                "purpose_actual_post_question": {
                    "hybrid": actual["hybrid"]["overall"],
                },
            }
        comparisons[key] = by_cutoff

    base_engine = HybridRiskEngine(base_policy, checksum, bundle)
    challenge_val = _eval_challenge_cases(base_engine, ROOT / "ml" / "evaluation" / "challenge_validation.json")

    report = {
        "schema_version": base_policy["schema_version"],
        "policy_version": base_policy["policy_version"],
        "policy_sha256": checksum,
        "dataset_classification": "SYNTHETIC_V1_PROTOTYPE_ONLY",
        "weight_cutoff_grid_validation": comparisons,
        "challenge_validation_cases": challenge_val,
    }
    eval_dir.mkdir(parents=True, exist_ok=True)
    (eval_dir / "validation_comparison.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    return report


def run_frozen_final_test(data_dir: Path, artifacts_dir: Path, eval_dir: Path) -> dict[str, Any]:
    if not FREEZE_PATH.is_file():
        raise RuntimeError("Missing policy_freeze.json! Freeze policy before running final test evaluation.")
    freeze = json.loads(FREEZE_PATH.read_text(encoding="utf-8"))
    policy, policy_sha = load_policy(POLICY_PATH)
    bundle = load_trusted_model(artifacts_dir)
    if not bundle.ready:
        raise RuntimeError(f"Model artefact not ready: {bundle.error}")
    if policy_sha != freeze["policy_sha256"]:
        raise RuntimeError("Policy SHA-256 changed after freeze! Refusing final test evaluation.")
    if bundle.sha256 != freeze["model_sha256"]:
        raise RuntimeError("Model SHA-256 changed after freeze! Refusing final test evaluation.")
    schema_sha = _sha256(artifacts_dir / "feature_schema_v1.json")
    if schema_sha != freeze["feature_schema_sha256"]:
        raise RuntimeError("Feature schema SHA-256 changed after freeze! Refusing final test evaluation.")

    test_df = pd.read_csv(data_dir / "test.csv")
    lr_model = joblib.load(artifacts_dir / "lr_comparator_v1.joblib")
    engine = HybridRiskEngine(policy, policy_sha, bundle)
    cutoff = int(policy["thresholds"]["binary_eval_cutoff"])

    report = {
        "schema_version": policy["schema_version"],
        "policy_version": policy["policy_version"],
        "model_version": bundle.model_version,
        "frozen_hashes": freeze,
        "dataset_classification": "SYNTHETIC_V1_PROTOTYPE_ONLY",
        "binary_eval_cutoff": cutoff,
        "caveat": (
            "Single frozen evaluation on synthetic held-out test.csv (n=1,500) and locked "
            "challenge_holdout.json. NOT real-world fraud accuracy or calibrated probabilities. "
            "Do NOT retune on these results."
        ),
        "purpose_masked_first_pay": _score_dataframe(test_df, engine, lr_model=lr_model, mask_purpose=True, binary_cutoff=cutoff),
        "purpose_actual_post_question": _score_dataframe(test_df, engine, lr_model=lr_model, mask_purpose=False, binary_cutoff=cutoff),
        "challenge_holdout_cases": _eval_challenge_cases(engine, ROOT / "ml" / "evaluation" / "challenge_holdout.json"),
    }
    eval_dir.mkdir(parents=True, exist_ok=True)
    (eval_dir / "final_test_report.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    return report


def main() -> int:
    parser = argparse.ArgumentParser(description="Evaluate PAUSE hybrid risk engine.")
    parser.add_argument("--split", choices=("validation", "test"), required=True)
    parser.add_argument("--data-dir", type=Path, default=Path("ml/data/v1"))
    parser.add_argument("--artifacts", type=Path, default=Path("ml/artifacts"))
    parser.add_argument("--eval-dir", type=Path, default=Path("ml/evaluation/v1"))
    args = parser.parse_args()

    try:
        if args.split == "validation":
            rep = run_validation(args.data_dir, args.artifacts, args.eval_dir)
            print(f"Validation comparison saved -> {args.eval_dir / 'validation_comparison.json'}")
            for wkey, cutoffs in rep["weight_cutoff_grid_validation"].items():
                for ckey, vals in cutoffs.items():
                    h = vals["purpose_masked_first_pay"]["hybrid"]
                    print(f"  {wkey} {ckey}: recall={h['recall']} fpr={h['fpr']} f1={h['f1']} prec={h['precision']}")
        else:
            rep = run_frozen_final_test(args.data_dir, args.artifacts, args.eval_dir)
            pm = rep["purpose_masked_first_pay"]
            pa = rep["purpose_actual_post_question"]
            print(f"Final frozen test report saved -> {args.eval_dir / 'final_test_report.json'}")
            print(f"  Masked hybrid:  {pm['hybrid']['overall']}")
            print(f"  Masked rules:   {pm['rules_only']['overall']}")
            print(f"  Masked rf:      {pm['rf_only']['overall']}")
            print(f"  Masked lr:      {pm['lr_only']['overall']}")
            print(f"  Actual hybrid:  {pa['hybrid']['overall']}")
            print(f"  Latency ms:     {pm['engine_single_row_latency_ms']}")
        return 0
    except Exception as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
