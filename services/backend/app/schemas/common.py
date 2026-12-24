"""Shared contract envelopes and standard error model."""

from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class ErrorEnvelope(BaseModel):
    model_config = ConfigDict(extra="forbid")

    code: str
    message: str
    retryable: bool
    request_id: str


class HealthResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: Literal["ok"] = "ok"
    service: str = "pause-backend"
    version: str = "0.1.0"
    app_env: str


class ReadinessResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: Literal["ready", "degraded"]
    model_loaded: bool
    model_version: str | None = None
    policy_version: str | None = None
    mode: Literal["ONLINE_HYBRID", "RULES_ONLY", "RULES_ONLY_PENDING"]
    checked_at: datetime
    notes: list[str] = Field(default_factory=list)
