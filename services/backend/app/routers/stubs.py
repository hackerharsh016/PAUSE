"""Authoritative /api/v1 route contracts (Task 02 returns honest 501/503 — zero fake data)."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, Header
from pause_intelligence import SCHEMA_VERSION

from app.auth import AuthenticatedUser, get_current_user
from app.errors import PauseApiError
from app.schemas.common import ErrorEnvelope
from app.schemas.devices import (
    DeviceRegisterRequest,
    DeviceRegisterResponse,
    PrivacyActionResponse,
    ScamCheckRequest,
)
from app.schemas.guardian import (
    GuardianAcceptRequest,
    GuardianAlertCreateRequest,
    GuardianAlertDetail,
    GuardianInviteRequest,
    GuardianInviteResponse,
    GuardianPolicyUpdate,
    GuardianRelationshipSummary,
    GuardianResponseCreate,
)
from app.schemas.risk import (
    RiskAssessRequest,
    RiskAssessResponse,
    RiskConfigResponse,
    RiskReassessRequest,
)

router = APIRouter(prefix="/api/v1")

_ERR = {
    401: {"model": ErrorEnvelope},
    403: {"model": ErrorEnvelope},
    409: {"model": ErrorEnvelope},
    422: {"model": ErrorEnvelope},
    501: {"model": ErrorEnvelope},
    503: {"model": ErrorEnvelope},
}


def _not_implemented(feature: str, task: str) -> None:
    raise PauseApiError(
        status_code=501,
        code="NOT_IMPLEMENTED",
        message=f"{feature} is scheduled for {task} and is not active yet.",
        retryable=False,
    )


@router.get("/risk/config", response_model=RiskConfigResponse, tags=["risk"])
def get_risk_config() -> RiskConfigResponse:
    return RiskConfigResponse(
        schema_version=SCHEMA_VERSION,
        policy_version=None,
        config_checksum=None,
        rules_ready=False,
        model_ready=False,
    )


@router.post("/risk/assess", response_model=RiskAssessResponse, responses=_ERR, tags=["risk"])
def assess_risk(
    body: RiskAssessRequest,
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
    user: AuthenticatedUser = Depends(get_current_user),
) -> RiskAssessResponse:
    _ = (body, idempotency_key, user)
    raise PauseApiError(
        status_code=503,
        code="ENGINE_NOT_READY",
        message="Risk engine is not yet integrated (Tasks 05–06 pending). Use labelled offline fallback.",
        retryable=False,
    )


@router.post("/risk/reassess", response_model=RiskAssessResponse, responses=_ERR, tags=["risk"])
def reassess_risk(
    body: RiskReassessRequest,
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
    user: AuthenticatedUser = Depends(get_current_user),
) -> RiskAssessResponse:
    _ = (body, idempotency_key, user)
    raise PauseApiError(
        status_code=503,
        code="ENGINE_NOT_READY",
        message="Risk reassessment is not yet integrated (Tasks 05–06 pending).",
        retryable=False,
    )


@router.post("/guardians/invite", response_model=GuardianInviteResponse, responses=_ERR, tags=["guardians"])
def invite_guardian(
    body: GuardianInviteRequest,
    user: AuthenticatedUser = Depends(get_current_user),
) -> GuardianInviteResponse:
    _ = (body, user)
    _not_implemented("Guardian invitation", "Task 08")
    raise AssertionError("unreachable")


@router.post("/guardians/accept", response_model=GuardianRelationshipSummary, responses=_ERR, tags=["guardians"])
def accept_guardian(
    body: GuardianAcceptRequest,
    user: AuthenticatedUser = Depends(get_current_user),
) -> GuardianRelationshipSummary:
    _ = (body, user)
    _not_implemented("Guardian acceptance", "Task 08")
    raise AssertionError("unreachable")


@router.get("/guardians", response_model=list[GuardianRelationshipSummary], responses=_ERR, tags=["guardians"])
def list_guardians(user: AuthenticatedUser = Depends(get_current_user)) -> list[GuardianRelationshipSummary]:
    _ = user
    _not_implemented("Guardian listing", "Task 08")
    raise AssertionError("unreachable")


@router.delete("/guardians/{relationship_id}", responses=_ERR, tags=["guardians"])
def revoke_guardian(
    relationship_id: uuid.UUID,
    user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, str]:
    _ = (relationship_id, user)
    _not_implemented("Guardian revocation", "Task 08")
    raise AssertionError("unreachable")


@router.put("/guardians/policy", responses=_ERR, tags=["guardians"])
def update_guardian_policy(
    body: GuardianPolicyUpdate,
    user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, str]:
    _ = (body, user)
    _not_implemented("Guardian policy", "Task 08")
    raise AssertionError("unreachable")


@router.post("/guardian-alerts", response_model=GuardianAlertDetail, responses=_ERR, tags=["guardian-alerts"])
def create_guardian_alert(
    body: GuardianAlertCreateRequest,
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
    user: AuthenticatedUser = Depends(get_current_user),
) -> GuardianAlertDetail:
    _ = (body, idempotency_key, user)
    _not_implemented("Guardian alert dispatch", "Task 08")
    raise AssertionError("unreachable")


@router.get("/guardian-alerts/{alert_id}", response_model=GuardianAlertDetail, responses=_ERR, tags=["guardian-alerts"])
def get_guardian_alert(
    alert_id: uuid.UUID,
    user: AuthenticatedUser = Depends(get_current_user),
) -> GuardianAlertDetail:
    _ = (alert_id, user)
    _not_implemented("Guardian alert retrieval", "Task 08")
    raise AssertionError("unreachable")


@router.post("/guardian-alerts/{alert_id}/response", responses=_ERR, tags=["guardian-alerts"])
def respond_guardian_alert(
    alert_id: uuid.UUID,
    body: GuardianResponseCreate,
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
    user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, str]:
    _ = (alert_id, body, idempotency_key, user)
    _not_implemented("Guardian response", "Task 08")
    raise AssertionError("unreachable")


@router.post("/devices/register", response_model=DeviceRegisterResponse, responses=_ERR, tags=["devices"])
def register_device(
    body: DeviceRegisterRequest,
    user: AuthenticatedUser = Depends(get_current_user),
) -> DeviceRegisterResponse:
    _ = (body, user)
    _not_implemented("Device registration", "Task 08")
    raise AssertionError("unreachable")


@router.delete("/devices/{device_id}", responses=_ERR, tags=["devices"])
def revoke_device(
    device_id: uuid.UUID,
    user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, str]:
    _ = (device_id, user)
    _not_implemented("Device revocation", "Task 08")
    raise AssertionError("unreachable")


@router.get("/awareness", responses=_ERR, tags=["safety"])
def get_awareness(locale: str = "en-IN", version: str | None = None) -> list[dict[str, str]]:
    _ = (locale, version)
    _not_implemented("Awareness content", "Task 09")
    raise AssertionError("unreachable")


@router.post("/scam/check", responses=_ERR, tags=["safety"])
def check_scam(
    body: ScamCheckRequest,
    user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, str]:
    _ = (body, user)
    _not_implemented("Scam checker", "Task 09")
    raise AssertionError("unreachable")


@router.post("/privacy/export", response_model=PrivacyActionResponse, responses=_ERR, tags=["privacy"])
def export_privacy_data(user: AuthenticatedUser = Depends(get_current_user)) -> PrivacyActionResponse:
    _ = user
    _not_implemented("Privacy data export", "Task 09")
    raise AssertionError("unreachable")


@router.post("/privacy/delete", response_model=PrivacyActionResponse, responses=_ERR, tags=["privacy"])
def delete_privacy_data(user: AuthenticatedUser = Depends(get_current_user)) -> PrivacyActionResponse:
    _ = user
    _not_implemented("Privacy data deletion", "Task 09")
    raise AssertionError("unreachable")
