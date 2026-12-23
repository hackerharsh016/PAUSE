"""Canonical feature allowlist and contract enums shared by backend & future PAUSE Connect."""

from __future__ import annotations

from enum import StrEnum

SCHEMA_VERSION = "1.0"

# Exact 20 predictors per docs/ml_protocol.md and SRS §6.1
ALLOWLISTED_FEATURES: tuple[str, ...] = (
    "amount",
    "amount_to_baseline_ratio",
    "is_new_receiver",
    "receiver_request_count",
    "payment_velocity_24h",
    "payment_purpose",
    "payment_source",
    "active_call",
    "call_duration_seconds",
    "recent_remote_app_install",
    "recent_remote_app_usage",
    "communication_app_switch_count",
    "unusual_session_time",
    "amount_entry_duration_ms",
    "amount_edit_count",
    "receiver_edit_count",
    "receiver_id_pasted",
    "session_duration_seconds",
    "previous_warning_dismissals",
    "history_count",
)

# Strictly forbidden from inference payloads/models
EXCLUDED_FEATURES: frozenset[str] = frozenset(
    {
        "record_id",
        "scenario_group",
        "scenario",
        "split",
        "platform",
        "is_suspicious",
        "receiver_risk_score",
        "vpa",
        "raw_uri",
        "original_uri",
        "clipboard",
        "contacts",
        "app_names",
    }
)


class PlatformName(StrEnum):
    ANDROID = "android"
    IOS = "ios"


class SignalAvailability(StrEnum):
    OBSERVED = "observed"
    DERIVED = "derived"
    PERMISSION_DENIED = "permission_denied"
    UNSUPPORTED = "unsupported"
    STALE = "stale"
    NOT_APPLICABLE = "not_applicable"
    NO_HISTORY = "no_history"
    ERROR = "error"


class RiskMode(StrEnum):
    ONLINE_HYBRID = "ONLINE_HYBRID"
    RULES_ONLY = "RULES_ONLY"
    OFFLINE_RULES = "OFFLINE_RULES"
    INCOMPLETE = "INCOMPLETE"


class RiskLevel(StrEnum):
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"
    INCOMPLETE = "INCOMPLETE"


class CoverageLevel(StrEnum):
    FULL = "FULL"
    PARTIAL = "PARTIAL"
    LIMITED = "LIMITED"
    NONE = "NONE"


class EvidenceType(StrEnum):
    OBSERVED = "OBSERVED"
    DERIVED = "DERIVED"
    UNAVAILABLE = "UNAVAILABLE"


class InterventionAction(StrEnum):
    ALLOW_HANDOFF = "ALLOW_HANDOFF"
    ASK_PURPOSE = "ASK_PURPOSE"
    COOLING_OFF = "COOLING_OFF"
    LIMITED_REVIEW = "LIMITED_REVIEW"


def model_ready() -> bool:
    """Task 02 boundary: no trained model artefact is loaded yet (Tasks 05–06)."""
    return False
