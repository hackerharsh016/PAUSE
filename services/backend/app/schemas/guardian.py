"""Guardian relationship, policy, alert, and advisory response schemas."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

RelationshipStatus = Literal["pending", "accepted", "revoked", "expired"]
DeliveryStatus = Literal[
    "QUEUED",
    "SUBMITTED",
    "RECEIPT_ACCEPTED",
    "DEVICE_ACKNOWLEDGED",
    "FAILED",
    "EXPIRED",
]
GuardianAdvice = Literal["RECOMMEND_CANCEL", "LOOKS_OKAY_AFTER_VERIFICATION"]


class GuardianInviteRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    intended_contact_hint: str = Field(min_length=3, max_length=120)
    display_label: str = Field(min_length=1, max_length=60)
    expires_in_hours: int = Field(default=48, ge=1, le=168)


class GuardianInviteResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    relationship_id: uuid.UUID
    status: RelationshipStatus
    expires_at: datetime
    # Returned ONCE at creation for explicit user-initiated native share. Never persisted raw or logged.
    invitation_token_once: str | None = None


class GuardianAcceptRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    invitation_token: str = Field(min_length=16, max_length=256)


class GuardianRelationshipSummary(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: uuid.UUID
    sender_id: uuid.UUID
    guardian_id: uuid.UUID | None
    status: RelationshipStatus
    display_label: str
    expires_at: datetime | None
    created_at: datetime


class GuardianPolicyUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    enabled: bool
    threshold_paise: int | None = Field(default=None, gt=0)
    notify_levels: list[Literal["MEDIUM", "HIGH"]] = Field(default_factory=lambda: ["HIGH"])
    timeout_seconds: int = Field(default=300, ge=60, le=900)
    share_amount: bool = True
    share_masked_receiver: bool = True
    share_reason_codes: bool = True


class GuardianAlertCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    assessment_id: uuid.UUID
    draft_revision: int = Field(ge=0)
    masked_receiver: str | None = Field(default=None, max_length=64)


class GuardianAlertDetail(BaseModel):
    model_config = ConfigDict(extra="forbid")

    alert_id: uuid.UUID
    assessment_id: uuid.UUID
    relationship_id: uuid.UUID
    draft_revision: int
    delivery_status: DeliveryStatus
    amount_paise: int | None = None
    masked_receiver: str | None = None
    reason_codes: list[str]
    expires_at: datetime
    advice: GuardianAdvice | None = None


class GuardianResponseCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    advice: GuardianAdvice
    note: str | None = Field(default=None, max_length=200)


class GuardianPolicyResponse(GuardianPolicyUpdate):
    model_config = ConfigDict(extra="forbid")

    version: int = Field(ge=1)
    updated_at: datetime


class NotificationInboxItem(BaseModel):
    model_config = ConfigDict(extra="forbid")

    notification_id: uuid.UUID
    category: Literal["guardian", "safety"]
    title: str
    subtitle: str
    alert_id: uuid.UUID | None = None
    expired: bool = False
    read: bool = False
    created_at: datetime
