"""Risk assessment contracts enforcing exact 20-feature allowlist & metadata invariants."""

from __future__ import annotations

import math
import uuid
from datetime import datetime
from decimal import Decimal
from typing import Literal

from pause_intelligence import (
    ALLOWLISTED_FEATURES,
    SCHEMA_VERSION,
    CoverageLevel,
    EvidenceType,
    InterventionAction,
    PlatformName,
    RiskLevel,
    RiskMode,
    SignalAvailability,
)
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.canonical import MAX_AMOUNT_PAISE, paise_to_inr_decimal

PaymentSource = Literal["qr", "upi_id", "saved_contact", "shared_link", "unknown"]
PaymentPurpose = Literal[
    "unknown",
    "personal",
    "shopping",
    "services",
    "investment",
    "prize_refund",
    "job_fee",
    "loan_fee",
    "official_fee",
    "other",
]

UNAVAILABLE_STATES: frozenset[SignalAvailability] = frozenset(
    {
        SignalAvailability.PERMISSION_DENIED,
        SignalAvailability.UNSUPPORTED,
        SignalAvailability.STALE,
        SignalAvailability.NOT_APPLICABLE,
        SignalAvailability.NO_HISTORY,
        SignalAvailability.ERROR,
    }
)


class SignalMeta(BaseModel):
    model_config = ConfigDict(extra="forbid")

    availability: SignalAvailability
    source: str = Field(min_length=1, max_length=64)
    observed_at: datetime | None = None


class RiskFeatures(BaseModel):
    """Exact 20 allowlisted features. Forbidden extras (vpa, raw_uri, scenario, etc.) rejected."""

    model_config = ConfigDict(extra="forbid")

    amount: float = Field(gt=0)  # Derived server-side from amount_paise; validated consistent
    amount_to_baseline_ratio: float | None = Field(default=None, ge=0)
    is_new_receiver: bool | None = None
    receiver_request_count: int | None = Field(default=None, ge=0)
    payment_velocity_24h: int | None = Field(default=None, ge=0)
    payment_purpose: PaymentPurpose | None = "unknown"
    payment_source: PaymentSource | None = "unknown"
    active_call: bool | None = None
    call_duration_seconds: int | None = Field(default=None, ge=0)
    recent_remote_app_install: bool | None = None
    recent_remote_app_usage: bool | None = None
    communication_app_switch_count: int | None = Field(default=None, ge=0)
    unusual_session_time: bool | None = None
    amount_entry_duration_ms: int | None = Field(default=None, ge=0)
    amount_edit_count: int | None = Field(default=None, ge=0)
    receiver_edit_count: int | None = Field(default=None, ge=0)
    receiver_id_pasted: bool | None = None
    session_duration_seconds: int | None = Field(default=None, ge=0)
    previous_warning_dismissals: int | None = Field(default=None, ge=0)
    history_count: int | None = Field(default=None, ge=0)

    @field_validator("amount", "amount_to_baseline_ratio")
    @classmethod
    def reject_non_finite(cls, v: float | None) -> float | None:
        if v is not None and not math.isfinite(v):
            raise ValueError("Numeric feature must be finite.")
        return v


class RiskAssessRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    draft_id: uuid.UUID
    revision: int = Field(ge=0)
    draft_hash: str = Field(pattern=r"^[0-9a-f]{64}$")
    schema_version: Literal["1.0"] = SCHEMA_VERSION
    platform: PlatformName
    amount_paise: int = Field(gt=0, le=MAX_AMOUNT_PAISE)
    features: RiskFeatures
    availability: dict[str, SignalMeta]

    @model_validator(mode="after")
    def validate_feature_contract(self) -> RiskAssessRequest:
        # Reject unknown keys in availability metadata
        extra_meta = set(self.availability.keys()) - set(ALLOWLISTED_FEATURES)
        if extra_meta:
            raise ValueError(f"Unknown availability keys: {sorted(extra_meta)}")

        # Validate server-derived INR amount matches integer paise within exact Decimal representation
        derived_inr = paise_to_inr_decimal(self.amount_paise)
        supplied_inr = Decimal(str(self.features.amount))
        if derived_inr != supplied_inr:
            raise ValueError("features.amount must match amount_paise / 100 exactly.")

        # Validate no contradiction between feature value and availability metadata
        for feat_name, meta in self.availability.items():
            val = getattr(self.features, feat_name)
            if meta.availability in UNAVAILABLE_STATES:
                if (
                    feat_name == "payment_purpose"
                    and meta.availability == SignalAvailability.NOT_APPLICABLE
                    and val in (None, "unknown")
                ):
                    continue
                if val is not None:
                    raise ValueError(
                        f"Feature '{feat_name}' must be null when availability='{meta.availability}'."
                    )
            else:
                # observed or derived
                if val is None:
                    raise ValueError(
                        f"Feature '{feat_name}' cannot be null when availability='{meta.availability}'."
                    )
        return self


class RiskReassessRequest(RiskAssessRequest):
    prior_assessment_id: uuid.UUID
    purpose_answer: PaymentPurpose | None = None


class EvidenceItem(BaseModel):
    model_config = ConfigDict(extra="forbid")

    code: str
    type: EvidenceType
    value: str | int | float | bool | None = None
    source: str
    observed_at: datetime | None = None


class InterventionPolicy(BaseModel):
    model_config = ConfigDict(extra="forbid")

    action: InterventionAction
    duration_seconds: int = Field(ge=0)
    guardian_eligible: bool


class RiskAssessResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    assessment_id: uuid.UUID
    draft_id: uuid.UUID
    revision: int = Field(ge=0)
    draft_hash: str = Field(pattern=r"^[0-9a-f]{64}$")
    schema_version: str
    model_version: str | None = None
    policy_version: str
    mode: RiskMode
    risk_score: int | None = Field(default=None, ge=0, le=100)
    risk_level: RiskLevel
    coverage: CoverageLevel
    applicable_count: int = Field(ge=0)
    available_count: int = Field(ge=0)
    evidence: list[EvidenceItem]
    unavailable_checks: list[str]
    expires_at: datetime
    intervention: InterventionPolicy


class RiskConfigResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    schema_version: str
    policy_version: str | None = None
    config_checksum: str | None = None
    rules_ready: bool
    model_ready: bool
