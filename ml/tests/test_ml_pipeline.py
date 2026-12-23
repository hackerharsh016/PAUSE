"""Unit tests for Task 05 ML pipeline, allowlist, leakage guards & artefact integrity."""

from __future__ import annotations

import hashlib
import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import pytest
from pause_intelligence import ALLOWLISTED_FEATURES

from ml.training.features import (
    extract_allowlisted_frame,
    mask_purpose_unknown,
    validate_inference_features,
)

ROOT = Path(__file__).resolve().parents[2]
ARTIFACTS_DIR = ROOT / "ml" / "artifacts"


def _sample_features(**overrides) -> dict:
    base = {
        "amount": 500.0,
        "amount_to_baseline_ratio": None,
        "is_new_receiver": None,
        "receiver_request_count": None,
        "payment_velocity_24h": 0,
        "payment_purpose": "unknown",
        "payment_source": "qr",
        "active_call": None,
        "call_duration_seconds": None,
        "recent_remote_app_install": None,
        "recent_remote_app_usage": None,
        "communication_app_switch_count": None,
        "unusual_session_time": None,
        "amount_entry_duration_ms": 4000,
        "amount_edit_count": 0,
        "receiver_edit_count": 0,
        "receiver_id_pasted": None,
        "session_duration_seconds": 15,
        "previous_warning_dismissals": 0,
        "history_count": 0,
    }
    base.update(overrides)
    return base


def test_allowlist_order_and_forbidden_rejection() -> None:
    assert len(ALLOWLISTED_FEATURES) == 20
    df = validate_inference_features(_sample_features())
    assert tuple(df.columns) == ALLOWLISTED_FEATURES

    for bad_key in ("scenario", "scenario_group", "record_id", "split", "platform", "is_suspicious", "receiver_risk_score", "vpa"):
        with pytest.raises(ValueError, match="Forbidden"):
            validate_inference_features(_sample_features(**{bad_key: "leak"}))

    with pytest.raises(ValueError, match="Unknown"):
        validate_inference_features(_sample_features(extra_col=1))


def test_nullable_and_unseen_categories_and_purpose_masking() -> None:
    X = validate_inference_features(
        _sample_features(payment_purpose="brand_new_category", payment_source="future_method")
    )
    masked = mask_purpose_unknown(X)
    assert masked["payment_purpose"].iloc[0] == "unknown"

    model = joblib.load(ARTIFACTS_DIR / "pause_model_v1.joblib")
    prob = float(model.predict_proba(X)[0, 1])
    assert 0.0 <= prob <= 1.0
    assert np.isfinite(prob)


def test_group_disjointness_across_splits() -> None:
    data_dir = ROOT / "ml" / "data" / "v1"
    tr = set(pd.read_csv(data_dir / "train.csv")["scenario_group"])
    va = set(pd.read_csv(data_dir / "validation.csv")["scenario_group"])
    te = set(pd.read_csv(data_dir / "test.csv")["scenario_group"])
    assert tr.isdisjoint(va)
    assert tr.isdisjoint(te)
    assert va.isdisjoint(te)


def test_artifact_manifest_checksums_and_determinism() -> None:
    manifest = json.loads((ARTIFACTS_DIR / "sha256_manifest.json").read_text(encoding="utf-8"))
    for fname, expected in manifest.items():
        fpath = ARTIFACTS_DIR / fname
        actual = hashlib.sha256(fpath.read_bytes()).hexdigest()
        assert actual == expected, f"Checksum mismatch for {fname}"

    model = joblib.load(ARTIFACTS_DIR / "pause_model_v1.joblib")
    X = extract_allowlisted_frame(pd.read_csv(ROOT / "ml" / "data" / "v1" / "validation.csv").iloc[:5])
    p1 = model.predict_proba(X)
    p2 = model.predict_proba(X)
    # Parallel tree summation (n_jobs=2) can differ by 1 ULP (~5.5e-17)
    np.testing.assert_allclose(p1, p2, rtol=1e-12, atol=1e-12)
