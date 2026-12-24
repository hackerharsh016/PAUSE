"""Deterministic rules & coverage evaluator shared across Python and TypeScript offline rules."""

from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from pause_intelligence.contracts import CoverageLevel, EvidenceType


def load_policy(policy_path: Path) -> tuple[dict[str, Any], str]:
    raw_bytes = policy_path.read_bytes()
    checksum = hashlib.sha256(raw_bytes).hexdigest()
    policy = json.loads(raw_bytes.decode("utf-8"))
    return policy, checksum


def _is_true(v: Any) -> bool:
    return v is True or v == 1


def _num(v: Any) -> float | None:
    if v is None or isinstance(v, bool):
        return None
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


@dataclass(frozen=True)
class EvidenceRecord:
    code: str
    type: EvidenceType
    value: Any
    source: str


@dataclass(frozen=True)
class RuleEvaluation:
    rule_score: int
    floor_score: int
    triggered_codes: list[str]
    evidence: list[EvidenceRecord]
    unavailable_checks: list[str]
    applicable_count: int
    available_count: int
    coverage: CoverageLevel


def evaluate_rules(
    features: dict[str, Any],
    policy: dict[str, Any],
    *,
    availability_sources: dict[str, str] | None = None,
) -> RuleEvaluation:
    """Pure deterministic rule scoring matching apps/mobile/src/services/offlineRules.ts."""
    cfg = policy["rules"]
    cov_cfg = policy["coverage"]
    sources = availability_sources or {}

    points = 0
    triggered: list[str] = []
    evidence: list[EvidenceRecord] = []

    def add_ev(code: str, ev_type: EvidenceType, value: Any, feat: str) -> None:
        triggered.append(code)
        evidence.append(EvidenceRecord(code=code, type=ev_type, value=value, source=sources.get(feat, "snapshot")))

    active_call = _is_true(features.get("active_call"))
    is_new = _is_true(features.get("is_new_receiver"))
    ratio = _num(features.get("amount_to_baseline_ratio"))
    remote_use = _is_true(features.get("recent_remote_app_usage"))
    remote_install = _is_true(features.get("recent_remote_app_install"))
    switches = _num(features.get("communication_app_switch_count"))
    pasted = _is_true(features.get("receiver_id_pasted"))
    unusual_time = _is_true(features.get("unusual_session_time"))
    velocity = _num(features.get("payment_velocity_24h"))
    dismissals = _num(features.get("previous_warning_dismissals"))
    purpose = str(features.get("payment_purpose") or "unknown")
    source = str(features.get("payment_source") or "unknown")

    if active_call:
        points += int(cfg["active_call_points"])
        add_ev("ACTIVE_CALL", EvidenceType.OBSERVED, True, "active_call")

    if is_new:
        points += int(cfg["new_receiver_points"])
        add_ev("NEW_RECEIVER", EvidenceType.DERIVED, True, "is_new_receiver")

    high_ratio = False
    if ratio is not None:
        if ratio >= float(cfg["ratio_high_threshold"]):
            points += int(cfg["ratio_high_points"])
            high_ratio = True
            add_ev("AMOUNT_ABOVE_BASELINE", EvidenceType.DERIVED, round(ratio, 2), "amount_to_baseline_ratio")
        elif ratio >= float(cfg["ratio_medium_threshold"]):
            points += int(cfg["ratio_medium_points"])
            add_ev("AMOUNT_ABOVE_BASELINE", EvidenceType.DERIVED, round(ratio, 2), "amount_to_baseline_ratio")

    if remote_use:
        points += int(cfg["recent_remote_usage_points"])
        add_ev("RECENT_REMOTE_TOOL_USE", EvidenceType.OBSERVED, True, "recent_remote_app_usage")

    if remote_install:
        points += int(cfg["recent_remote_install_points"])
        add_ev("RECENT_REMOTE_TOOL_INSTALL", EvidenceType.OBSERVED, True, "recent_remote_app_install")

    if switches is not None and switches >= float(cfg["high_comm_switch_threshold"]):
        points += int(cfg["high_comm_switch_points"])
        add_ev("FREQUENT_COMM_SWITCHES", EvidenceType.OBSERVED, int(switches), "communication_app_switch_count")

    if pasted:
        points += int(cfg["pasted_vpa_points"])
        add_ev("RECEIVER_ID_PASTED", EvidenceType.OBSERVED, True, "receiver_id_pasted")

    if unusual_time:
        points += int(cfg["unusual_time_points"])
        add_ev("UNUSUAL_SESSION_TIME", EvidenceType.DERIVED, True, "unusual_session_time")

    if velocity is not None and velocity >= float(cfg["high_velocity_threshold"]):
        points += int(cfg["high_velocity_points"])
        add_ev("HIGH_VELOCITY_24H", EvidenceType.DERIVED, int(velocity), "payment_velocity_24h")

    if dismissals is not None and dismissals > 0:
        points += int(cfg["prior_dismissals_points"])
        add_ev("PRIOR_WARNING_DISMISSALS", EvidenceType.DERIVED, int(dismissals), "previous_warning_dismissals")

    is_advance_fee = purpose in set(cfg["advance_fee_purposes"])
    if is_advance_fee:
        points += int(cfg["advance_fee_purpose_points"])
        add_ev("PURPOSE_ADVANCE_FEE", EvidenceType.OBSERVED, purpose, "payment_purpose")
    elif purpose == "investment":
        points += int(cfg["investment_purpose_points"])
        add_ev("PURPOSE_INVESTMENT", EvidenceType.OBSERVED, purpose, "payment_purpose")

    if source == "shared_link":
        points += int(cfg["shared_link_points"])
        add_ev("SOURCE_SHARED_LINK", EvidenceType.OBSERVED, source, "payment_source")

    # Strong multi-signal escalation floors (single weak signal alone NEVER sets a high floor)
    floor = 0
    if active_call and is_new and high_ratio:
        floor = max(floor, int(cfg["combo_live_coaching_floor"]))
    if active_call and remote_use and (is_new or high_ratio):
        floor = max(floor, int(cfg["combo_remote_call_floor"]))
    if is_advance_fee and is_new:
        floor = max(floor, int(cfg["combo_advance_fee_new_floor"]))

    rule_score = min(100, max(points, floor))

    # Coverage calculation over optional signals (not_applicable receiver_id_pasted excluded from denominator)
    optional = list(cov_cfg["optional_signals"])
    applicable = [
        f for f in optional if not (f == "receiver_id_pasted" and source != "upi_id")
    ]
    unavailable = [f for f in applicable if features.get(f) is None]
    available_count = len(applicable) - len(unavailable)
    cov_ratio = available_count / len(applicable) if applicable else 0.0

    if available_count == 0:
        coverage = CoverageLevel.NONE
    elif cov_ratio >= float(cov_cfg["full_min_ratio"]):
        coverage = CoverageLevel.FULL
    elif cov_ratio >= float(cov_cfg["partial_min_ratio"]):
        coverage = CoverageLevel.PARTIAL
    else:
        coverage = CoverageLevel.LIMITED

    return RuleEvaluation(
        rule_score=rule_score,
        floor_score=floor,
        triggered_codes=triggered,
        evidence=evidence,
        unavailable_checks=[f.upper() for f in unavailable],
        applicable_count=len(applicable),
        available_count=available_count,
        coverage=coverage,
    )
