"""Pure Python hybrid PAUSE Intelligence engine (zero FastAPI/DB imports).

Reusable by both `services/backend` (PAUSE Safe Pay) and future PAUSE Connect SDK/API.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Any

from pause_intelligence.anomaly import compute_anomaly_score
from pause_intelligence.contracts import (
    ALLOWLISTED_FEATURES,
    SCHEMA_VERSION,
    CoverageLevel,
    EvidenceType,
    InterventionAction,
    RiskLevel,
    RiskMode,
)
from pause_intelligence.loader import LoadedModelBundle
from pause_intelligence.rules import EvidenceRecord, evaluate_rules

CATEGORICAL_FEATURES = ("payment_purpose", "payment_source")


@dataclass(frozen=True)
class EngineResult:
    mode: RiskMode
    model_version: str | None
    policy_version: str
    risk_score: int | None
    ml_score: float | None
    rule_score: int
    anomaly_score: float | None
    risk_level: RiskLevel
    coverage: CoverageLevel
    applicable_count: int
    available_count: int
    evidence: list[EvidenceRecord]
    unavailable_checks: list[str]
    action: InterventionAction
    duration_seconds: int
    guardian_eligible: bool
    expires_at: datetime


class HybridRiskEngine:
    def __init__(
        self,
        policy: dict[str, Any],
        policy_checksum: str,
        model_bundle: LoadedModelBundle | None = None,
    ) -> None:
        self.policy = policy
        self.policy_checksum = policy_checksum
        self.model_bundle = model_bundle or LoadedModelBundle(
            pipeline=None, model_version=None, sha256=None, error="model_not_configured"
        )

    @property
    def model_ready(self) -> bool:
        return self.model_bundle.ready

    @property
    def policy_version(self) -> str:
        return str(self.policy["policy_version"])

    def _predict_ml_score(self, features: dict[str, Any]) -> float | None:
        if not self.model_bundle.ready:
            return None
        import numpy as np
        import pandas as pd

        row: dict[str, list[Any]] = {}
        for col in ALLOWLISTED_FEATURES:
            val = features.get(col)
            if col in CATEGORICAL_FEATURES:
                row[col] = ["unknown" if val is None or val == "" else str(val)]
            else:
                row[col] = [np.nan if val is None else float(val)]
        df = pd.DataFrame(row)
        prob = float(self.model_bundle.pipeline.predict_proba(df)[0, 1])
        return round(min(100.0, max(0.0, prob * 100.0)), 2)

    def assess(
        self,
        features: dict[str, Any],
        *,
        availability_sources: dict[str, str] | None = None,
        now_utc: datetime | None = None,
        include_ml: bool = True,
    ) -> EngineResult:
        now = now_utc or datetime.now(UTC)
        rule_eval = evaluate_rules(features, self.policy, availability_sources=availability_sources)
        anomaly_score = compute_anomaly_score(features, self.policy)
        ml_score = self._predict_ml_score(features) if include_ml else None

        weights = self.policy["weights"]
        components: list[tuple[float, float]] = [(rule_eval.rule_score, float(weights["rules"]))]
        if anomaly_score is not None:
            components.append((anomaly_score, float(weights["anomaly"])))
        if ml_score is not None:
            components.append((ml_score, float(weights["ml"])))

        # Renormalize strictly over PRESENT components (never coerce missing ML/anomaly to zero)
        w_sum = sum(w for _, w in components)
        fused = sum(score * w for score, w in components) / w_sum
        final_score = int(round(min(100.0, max(float(rule_eval.floor_score), fused))))

        mode = RiskMode.ONLINE_HYBRID if ml_score is not None else RiskMode.RULES_ONLY
        thresholds = self.policy["thresholds"]
        medium_min = int(thresholds["medium_min"])
        high_min = int(thresholds["high_min"])
        int_cfg = self.policy["intervention"]

        evidence = list(rule_eval.evidence)
        if rule_eval.coverage in (CoverageLevel.NONE, CoverageLevel.LIMITED):
            evidence.append(
                EvidenceRecord(
                    code="LIMITED_CONTEXT",
                    type=EvidenceType.UNAVAILABLE,
                    value=rule_eval.coverage.value,
                    source="coverage_check",
                )
            )

        if final_score >= high_min:
            level = RiskLevel.HIGH
            action = InterventionAction.COOLING_OFF
            duration = int(int_cfg["cooling_off_seconds"])
            guardian_eligible = True
        elif final_score >= medium_min:
            level = RiskLevel.MEDIUM
            action = InterventionAction.ASK_PURPOSE
            duration = 0
            guardian_eligible = False
        elif rule_eval.coverage in (CoverageLevel.NONE, CoverageLevel.LIMITED):
            # Conservative: NEVER label silent LOW when context is insufficient
            level = RiskLevel.INCOMPLETE
            action = InterventionAction.LIMITED_REVIEW
            duration = 0
            guardian_eligible = False
        else:
            level = RiskLevel.LOW
            action = InterventionAction.ALLOW_HANDOFF
            duration = 0
            guardian_eligible = False

        expires_at = now + timedelta(seconds=int(int_cfg["assessment_ttl_seconds"]))
        return EngineResult(
            mode=mode,
            model_version=self.model_bundle.model_version if ml_score is not None else None,
            policy_version=self.policy_version,
            risk_score=final_score,
            ml_score=ml_score,
            rule_score=rule_eval.rule_score,
            anomaly_score=anomaly_score,
            risk_level=level,
            coverage=rule_eval.coverage,
            applicable_count=rule_eval.applicable_count,
            available_count=rule_eval.available_count,
            evidence=evidence,
            unavailable_checks=rule_eval.unavailable_checks,
            action=action,
            duration_seconds=duration,
            guardian_eligible=guardian_eligible,
            expires_at=expires_at,
        )

    def config_summary(self) -> dict[str, Any]:
        return {
            "schema_version": SCHEMA_VERSION,
            "policy_version": self.policy_version,
            "config_checksum": self.policy_checksum,
            "rules_ready": True,
            "model_ready": self.model_ready,
        }
