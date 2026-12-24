"""Personal statistical anomaly scorer (returns None when baseline unavailable — never 0)."""

from __future__ import annotations

from typing import Any


def _num(v: Any) -> float | None:
    if v is None or isinstance(v, bool):
        return None
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def compute_anomaly_score(features: dict[str, Any], policy: dict[str, Any]) -> float | None:
    """Bounded 0-100 request-history anomaly indicator (NOT verified bank settlement history).

    Returns None on cold start (missing amount_to_baseline_ratio) so fusion never treats
    missing baseline as zero risk.
    """
    cfg = policy["anomaly"]
    ratio = _num(features.get("amount_to_baseline_ratio"))
    if ratio is None or ratio < 0:
        return None

    ratio_norm = min(1.0, max(0.0, (ratio - 1.0) / max(1e-6, float(cfg["baseline_ratio_cap"]) - 1.0)))
    weight_sum = float(cfg["ratio_weight"])
    weighted = ratio_norm * float(cfg["ratio_weight"])

    velocity = _num(features.get("payment_velocity_24h"))
    if velocity is not None and velocity >= 0:
        vel_norm = min(1.0, velocity / float(cfg["velocity_cap"]))
        weighted += vel_norm * float(cfg["velocity_weight"])
        weight_sum += float(cfg["velocity_weight"])

    switches = _num(features.get("communication_app_switch_count"))
    if switches is not None and switches >= 0:
        sw_norm = min(1.0, switches / float(cfg["switches_cap"]))
        weighted += sw_norm * float(cfg["switches_weight"])
        weight_sum += float(cfg["switches_weight"])

    return round(min(100.0, max(0.0, (weighted / weight_sum) * 100.0)), 2)
