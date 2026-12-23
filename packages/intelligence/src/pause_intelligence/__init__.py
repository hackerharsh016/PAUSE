"""Pure typed PAUSE Intelligence boundary (zero HTTP/FastAPI/DB dependencies).

Task 02 establishes the versioned contract enums and feature allowlist only.
No trained model, rules evaluator, or fake risk score exists here yet (Tasks 05–06).
"""

from pause_intelligence.contracts import (
    ALLOWLISTED_FEATURES,
    EXCLUDED_FEATURES,
    SCHEMA_VERSION,
    CoverageLevel,
    EvidenceType,
    InterventionAction,
    PlatformName,
    RiskLevel,
    RiskMode,
    SignalAvailability,
    model_ready,
)

__all__ = [
    "ALLOWLISTED_FEATURES",
    "EXCLUDED_FEATURES",
    "SCHEMA_VERSION",
    "CoverageLevel",
    "EvidenceType",
    "InterventionAction",
    "PlatformName",
    "RiskLevel",
    "RiskMode",
    "SignalAvailability",
    "model_ready",
]
