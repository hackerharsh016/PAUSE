"""Unit tests for pure Python rules, anomaly, loader tamper check, and HybridRiskEngine."""

from __future__ import annotations

import json
import shutil
from pathlib import Path

from pause_intelligence import (
    CoverageLevel,
    HybridRiskEngine,
    InterventionAction,
    RiskLevel,
    RiskMode,
    evaluate_rules,
    load_policy,
    load_trusted_model,
)

ROOT = Path(__file__).resolve().parents[3]
POLICY_PATH = ROOT / "packages" / "risk-config" / "risk_policy_v1.json"
GOLDEN_PATH = ROOT / "packages" / "risk-config" / "golden_vectors_v1.json"
ARTIFACTS_DIR = ROOT / "ml" / "artifacts"


def test_rules_match_shared_golden_vectors() -> None:
    policy, _ = load_policy(POLICY_PATH)
    golden = json.loads(GOLDEN_PATH.read_text(encoding="utf-8"))
    for case in golden["cases"]:
        res = evaluate_rules(case["features"], policy)
        assert res.rule_score == case["expected_rule_score"], case["name"]
        assert res.triggered_codes == case["expected_triggered_codes"], case["name"]
        assert res.coverage.value == case["expected_coverage"], case["name"]


def test_tampered_model_rejected_and_falls_back_to_rules_only(tmp_path: Path) -> None:
    for f in ("pause_model_v1.joblib", "sha256_manifest.json", "model_metadata.json"):
        shutil.copy2(ARTIFACTS_DIR / f, tmp_path / f)
    # Tamper 1 byte in copied joblib
    p = tmp_path / "pause_model_v1.joblib"
    data = bytearray(p.read_bytes())
    data[0] ^= 0xFF
    p.write_bytes(bytes(data))

    bundle = load_trusted_model(tmp_path)
    assert bundle.ready is False
    assert bundle.error == "checksum_mismatch"

    policy, checksum = load_policy(POLICY_PATH)
    engine = HybridRiskEngine(policy, checksum, bundle)
    golden = json.loads(GOLDEN_PATH.read_text(encoding="utf-8"))
    res = engine.assess(golden["cases"][2]["features"])
    assert res.mode == RiskMode.RULES_ONLY
    assert res.ml_score is None
    assert res.risk_level == RiskLevel.HIGH
    assert res.action == InterventionAction.COOLING_OFF


def test_hybrid_engine_cold_start_and_single_weak_signal() -> None:
    policy, checksum = load_policy(POLICY_PATH)
    bundle = load_trusted_model(ARTIFACTS_DIR)
    assert bundle.ready is True
    engine = HybridRiskEngine(policy, checksum, bundle)
    golden = json.loads(GOLDEN_PATH.read_text(encoding="utf-8"))

    # Cold start -> NONE coverage, never silent low
    cold = engine.assess(golden["cases"][4]["features"])
    assert cold.coverage == CoverageLevel.NONE
    assert cold.anomaly_score is None
    assert cold.risk_level != RiskLevel.LOW

    # Single observed false -> LIMITED coverage, never silent low
    limited = engine.assess(golden["cases"][5]["features"])
    assert limited.coverage == CoverageLevel.LIMITED
    assert limited.risk_level != RiskLevel.LOW

    # Single weak signal (active call only) -> never HIGH
    call_only = engine.assess(golden["cases"][1]["features"])
    assert call_only.risk_level != RiskLevel.HIGH
    assert call_only.mode == RiskMode.ONLINE_HYBRID
    assert call_only.ml_score is not None

    # Strong live coaching -> HIGH + 300s cooling-off + guardian eligible
    coach = engine.assess(golden["cases"][2]["features"])
    assert coach.risk_level == RiskLevel.HIGH
    assert coach.duration_seconds == 300
    assert coach.guardian_eligible is True
