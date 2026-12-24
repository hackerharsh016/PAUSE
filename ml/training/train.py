"""Reproducible LR & RF training with validation-only selection (Task 05).

STRICT RULES:
- Preprocessing fitted exclusively on `train.csv` (with purpose-masking augmentation on train only).
- NEVER touches `test.csv` for metrics, plots, threshold selection, or error inspection.
- Scores are risk indicators, NOT calibrated real-world fraud probabilities.
- Global feature importance is NOT per-prediction explanation.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import platform
import time
from pathlib import Path
from typing import Any

import joblib
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import sklearn
from pause_intelligence import ALLOWLISTED_FEATURES, EXCLUDED_FEATURES, SCHEMA_VERSION
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import confusion_matrix, f1_score, precision_score, recall_score
from sklearn.pipeline import Pipeline

from ml.training.features import (
    CATEGORICAL_FEATURES,
    NUMERIC_FEATURES,
    TARGET_COLUMN,
    build_preprocessor,
    extract_allowlisted_frame,
    mask_purpose_unknown,
)


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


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


def _evaluate_slices(
    model: Pipeline,
    X_val: pd.DataFrame,
    y_val: np.ndarray,
    val_df: pd.DataFrame,
    threshold: float = 0.5,
) -> dict[str, Any]:
    probs = model.predict_proba(X_val)[:, 1]
    preds = (probs >= threshold).astype(int)

    slices: dict[str, Any] = {
        "overall": _metrics(y_val, preds),
    }
    for plat in ("android", "ios"):
        mask = (val_df["platform"] == plat).to_numpy()
        if mask.any():
            slices[f"platform_{plat}"] = _metrics(y_val[mask], preds[mask])

    cold_mask = (val_df["history_count"] < 10).to_numpy()
    if cold_mask.any():
        slices["cold_start_history_lt_10"] = _metrics(y_val[cold_mask], preds[cold_mask])

    denied_mask = val_df["active_call"].isna().to_numpy()
    if denied_mask.any():
        slices["missing_call_signal"] = _metrics(y_val[denied_mask], preds[denied_mask])

    return slices


def _measure_warm_latency_ms(model: Pipeline, X_sample: pd.DataFrame) -> dict[str, float]:
    # Warm up
    for _ in range(5):
        model.predict_proba(X_sample.iloc[:1])
    times_ms = []
    n_runs = min(200, len(X_sample))
    for i in range(n_runs):
        row = X_sample.iloc[i : i + 1]
        t0 = time.perf_counter()
        model.predict_proba(row)
        times_ms.append((time.perf_counter() - t0) * 1000.0)
    return {
        "sample_size": float(n_runs),
        "p50_ms": round(float(np.percentile(times_ms, 50)), 3),
        "p95_ms": round(float(np.percentile(times_ms, 95)), 3),
    }


def _save_confusion_plot(cm_dict: dict[str, int], title: str, out_path: Path) -> None:
    arr = np.array([[cm_dict["tn"], cm_dict["fp"]], [cm_dict["fn"], cm_dict["tp"]]])
    fig, ax = plt.subplots(figsize=(5, 4))
    ax.imshow(arr, cmap="Blues")
    ax.set_xticks([0, 1], labels=["Pred Legit", "Pred Suspicious"])
    ax.set_yticks([0, 1], labels=["True Legit", "True Suspicious"])
    ax.set_title(title)
    for i in range(2):
        for j in range(2):
            ax.text(j, i, str(arr[i, j]), ha="center", va="center", color="black", fontsize=12)
    fig.tight_layout()
    fig.savefig(out_path, dpi=120)
    plt.close(fig)


def _save_importance_plot(model: Pipeline, out_path: Path) -> None:
    clf = model.named_steps["clf"]
    if not hasattr(clf, "feature_importances_"):
        return
    prep = model.named_steps["prep"]
    try:
        names = list(prep.get_feature_names_out())
    except Exception:
        names = [f"f{i}" for i in range(len(clf.feature_importances_))]
    importances = clf.feature_importances_
    order = np.argsort(importances)[-15:]
    fig, ax = plt.subplots(figsize=(7, 5))
    ax.barh([names[i] for i in order], importances[order], color="#193C42")
    ax.set_title("Global Feature Importance (NOT per-prediction explanation)\nSynthetic V1 Validation Model")
    ax.set_xlabel("Mean Decrease Impurity")
    fig.tight_layout()
    fig.savefig(out_path, dpi=120)
    plt.close(fig)


def train_and_select(data_dir: Path, output_dir: Path, eval_dir: Path, seed: int = 42) -> dict[str, Any]:
    train_df = pd.read_csv(data_dir / "train.csv")
    val_df = pd.read_csv(data_dir / "validation.csv")

    # Enforce disjoint cohorts explicitly
    overlap = set(train_df["scenario_group"]) & set(val_df["scenario_group"])
    if overlap:
        raise ValueError(f"Scenario group leakage between train and validation: {len(overlap)}")

    X_train_raw = extract_allowlisted_frame(train_df)
    y_train_raw = train_df[TARGET_COLUMN].astype(int).to_numpy()

    # Train-only purpose masking augmentation: teaches the shared pipeline both
    # initial Pay (purpose='unknown') and post-question reassessment without test leakage.
    X_train_aug = pd.concat([X_train_raw, mask_purpose_unknown(X_train_raw)], ignore_index=True)
    y_train_aug = np.concatenate([y_train_raw, y_train_raw])

    X_val_actual = extract_allowlisted_frame(val_df)
    X_val_masked = mask_purpose_unknown(X_val_actual)
    y_val = val_df[TARGET_COLUMN].astype(int).to_numpy()

    candidates: list[tuple[str, Pipeline]] = [
        (
            "lr_balanced_c1",
            Pipeline(
                steps=[
                    ("prep", build_preprocessor(scale_numeric=True)),
                    ("clf", LogisticRegression(C=1.0, class_weight="balanced", max_iter=1000, random_state=seed)),
                ]
            ),
        ),
        (
            "rf_d8_l5_t150",
            Pipeline(
                steps=[
                    ("prep", build_preprocessor(scale_numeric=False)),
                    (
                        "clf",
                        RandomForestClassifier(
                            n_estimators=150,
                            max_depth=8,
                            min_samples_leaf=5,
                            class_weight="balanced",
                            random_state=seed,
                            n_jobs=2,
                        ),
                    ),
                ]
            ),
        ),
        (
            "rf_d10_l5_t200",
            Pipeline(
                steps=[
                    ("prep", build_preprocessor(scale_numeric=False)),
                    (
                        "clf",
                        RandomForestClassifier(
                            n_estimators=200,
                            max_depth=10,
                            min_samples_leaf=5,
                            class_weight="balanced",
                            random_state=seed,
                            n_jobs=2,
                        ),
                    ),
                ]
            ),
        ),
    ]

    candidate_results: dict[str, Any] = {}
    fitted_models: dict[str, Pipeline] = {}

    for name, pipe in candidates:
        t0 = time.perf_counter()
        pipe.fit(X_train_aug, y_train_aug)
        fit_s = round(time.perf_counter() - t0, 3)

        masked_eval = _evaluate_slices(pipe, X_val_masked, y_val, val_df)
        actual_eval = _evaluate_slices(pipe, X_val_actual, y_val, val_df)
        latency = _measure_warm_latency_ms(pipe, X_val_masked)

        candidate_results[name] = {
            "fit_seconds": fit_s,
            "latency_single_row": latency,
            "validation_purpose_masked_first_pay": masked_eval,
            "validation_purpose_actual_post_question": actual_eval,
        }
        fitted_models[name] = pipe

    # Selection criterion (validation ONLY, declared before inspecting any test split):
    # Among candidates with masked first-Pay FPR <= 0.20, pick highest masked recall (tiebreak: lower FPR, RF preferred for non-linear combos).
    rf_names = [n for n in candidate_results if n.startswith("rf_")]
    eligible = [
        n
        for n in rf_names
        if candidate_results[n]["validation_purpose_masked_first_pay"]["overall"]["fpr"] <= 0.20
    ]
    pool = eligible if eligible else rf_names
    selected_name = max(
        pool,
        key=lambda n: (
            candidate_results[n]["validation_purpose_masked_first_pay"]["overall"]["recall"],
            -candidate_results[n]["validation_purpose_masked_first_pay"]["overall"]["fpr"],
        ),
    )

    selected_model = fitted_models[selected_name]
    lr_model = fitted_models["lr_balanced_c1"]

    output_dir.mkdir(parents=True, exist_ok=True)
    eval_dir.mkdir(parents=True, exist_ok=True)

    model_path = output_dir / "pause_model_v1.joblib"
    lr_path = output_dir / "lr_comparator_v1.joblib"
    joblib.dump(selected_model, model_path)
    joblib.dump(lr_model, lr_path)

    feature_schema = {
        "schema_version": SCHEMA_VERSION,
        "allowlisted_features": list(ALLOWLISTED_FEATURES),
        "numeric_features": list(NUMERIC_FEATURES),
        "categorical_features": list(CATEGORICAL_FEATURES),
        "excluded_columns": sorted(EXCLUDED_FEATURES | {TARGET_COLUMN}),
        "target_column": TARGET_COLUMN,
        "amount_unit": "INR (derived once from integer amount_paise)",
        "missing_policy": "numeric median + missingness indicator; categorical constant 'unknown' + OneHotEncoder(handle_unknown='ignore')",
    }
    schema_path = output_dir / "feature_schema_v1.json"
    schema_path.write_text(json.dumps(feature_schema, indent=2) + "\n", encoding="utf-8")

    # Charts (validation only)
    _save_confusion_plot(
        candidate_results[selected_name]["validation_purpose_masked_first_pay"]["overall"]["confusion_matrix"],
        f"{selected_name} — Validation (Purpose Masked, Synthetic V1)",
        eval_dir / "confusion_matrix_val_masked.png",
    )
    _save_confusion_plot(
        candidate_results[selected_name]["validation_purpose_actual_post_question"]["overall"]["confusion_matrix"],
        f"{selected_name} — Validation (Purpose Actual, Synthetic V1)",
        eval_dir / "confusion_matrix_val_actual.png",
    )
    _save_importance_plot(selected_model, eval_dir / "feature_importance_global_val.png")

    val_report = {
        "schema_version": SCHEMA_VERSION,
        "dataset_classification": "SYNTHETIC_V1_PROTOTYPE_ONLY",
        "caveat": (
            "Synthetic validation metrics only — NOT real-world fraud accuracy or calibrated probabilities. "
            "Final held-out test.csv evaluation is intentionally NOT RUN in Task 05 (deferred to Task 06 after policy freeze)."
        ),
        "final_test_evaluation_status": "NOT_RUN_BY_DESIGN_TASK_05",
        "selected_candidate": selected_name,
        "selection_criterion": "RF candidate with masked-purpose val FPR <= 0.20 maximizing masked-purpose recall (tiebreak: lower FPR).",
        "candidates": candidate_results,
    }
    val_report_path = eval_dir / "validation_report.json"
    val_report_path.write_text(json.dumps(val_report, indent=2) + "\n", encoding="utf-8")

    metadata = {
        "model_version": "1.0.0-synthetic-v1",
        "selected_candidate": selected_name,
        "schema_version": SCHEMA_VERSION,
        "seed": seed,
        "feature_order": list(ALLOWLISTED_FEATURES),
        "training_strategy": "shared_pipeline_with_train_only_purpose_masking_augmentation",
        "dataset_hashes": {
            "train.csv": sha256_file(data_dir / "train.csv"),
            "validation.csv": sha256_file(data_dir / "validation.csv"),
            "generate_dataset.py": sha256_file(data_dir / "generate_dataset.py"),
        },
        "artifact_sha256": {
            "pause_model_v1.joblib": sha256_file(model_path),
            "lr_comparator_v1.joblib": sha256_file(lr_path),
            "feature_schema_v1.json": sha256_file(schema_path),
        },
        "environment": {
            "python": platform.python_version(),
            "scikit_learn": sklearn.__version__,
            "numpy": np.__version__,
            "pandas": pd.__version__,
            "joblib": joblib.__version__,
            "os": platform.platform(),
        },
        "intended_use": "Synthetic prototype research & Task 06 hybrid integration ONLY.",
        "limitations": [
            "Trained purely on synthetic V1 data with label-shifted generator assumptions.",
            "Classifier probability output is NOT a calibrated real-world fraud probability.",
            "Global feature importance is NOT an individual transaction explanation.",
            "No real-time receiver reputation feed available.",
        ],
    }
    meta_path = output_dir / "model_metadata.json"
    meta_path.write_text(json.dumps(metadata, indent=2) + "\n", encoding="utf-8")

    manifest_path = output_dir / "sha256_manifest.json"
    manifest_path.write_text(
        json.dumps(
            {
                f.name: sha256_file(f)
                for f in sorted(output_dir.iterdir())
                if f.is_file() and f.name != "sha256_manifest.json"
            },
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )
    return val_report


def main() -> int:
    parser = argparse.ArgumentParser(description="Train PAUSE LR/RF candidates (validation-only selection).")
    parser.add_argument("--data-dir", type=Path, default=Path("ml/data/v1"))
    parser.add_argument("--output-dir", type=Path, default=Path("ml/artifacts"))
    parser.add_argument("--eval-dir", type=Path, default=Path("ml/evaluation/v1"))
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    report = train_and_select(args.data_dir, args.output_dir, args.eval_dir, args.seed)
    sel = report["selected_candidate"]
    m = report["candidates"][sel]["validation_purpose_masked_first_pay"]["overall"]
    a = report["candidates"][sel]["validation_purpose_actual_post_question"]["overall"]
    print(f"Selected: {sel}")
    print(f"  Val (purpose masked):  recall={m['recall']} fpr={m['fpr']} f1={m['f1']} prec={m['precision']}")
    print(f"  Val (purpose actual):  recall={a['recall']} fpr={a['fpr']} f1={a['f1']} prec={a['precision']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
