"""Device registration, scam check, awareness, and privacy schemas."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class DeviceRegisterRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    platform: Literal["android", "ios"]
    push_token: str = Field(min_length=10, max_length=512)


class DeviceRegisterResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    device_id: uuid.UUID
    platform: Literal["android", "ios"]
    registered_at: datetime


class ScamCheckRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    content_type: Literal["text", "qr", "link"]
    content: str = Field(min_length=1, max_length=4000)


class PrivacyActionResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    request_id: uuid.UUID
    status: Literal["QUEUED", "PENDING_MANUAL_REVIEW", "COMPLETED"]
    note: str
