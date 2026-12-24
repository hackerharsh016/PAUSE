"""Authenticated /api/v1 guardian, device & notification inbox endpoints (Task 08)."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, BackgroundTasks, Depends, Header, Request

from app.auth import AuthenticatedUser, get_current_user
from app.canonical import idempotency_body_fingerprint
from app.errors import PauseApiError
from app.guardian_store import GuardianDomainStore
from app.outbox_worker import ExpoPushTransport, process_outbox_once
from app.schemas.common import ErrorEnvelope
from app.schemas.devices import DeviceRegisterRequest, DeviceRegisterResponse
from app.schemas.guardian import (
    GuardianAcceptRequest,
    GuardianAlertCreateRequest,
    GuardianAlertDetail,
    GuardianInviteRequest,
    GuardianInviteResponse,
    GuardianPolicyResponse,
    GuardianPolicyUpdate,
    GuardianRelationshipSummary,
    GuardianResponseCreate,
    NotificationInboxItem,
)

router = APIRouter(prefix="/api/v1")

_ERR = {
    401: {"model": ErrorEnvelope},
    403: {"model": ErrorEnvelope},
    404: {"model": ErrorEnvelope},
    409: {"model": ErrorEnvelope},
    410: {"model": ErrorEnvelope},
    422: {"model": ErrorEnvelope},
    429: {"model": ErrorEnvelope},
}


def _get_guardian_store(request: Request) -> GuardianDomainStore:
    store: GuardianDomainStore | None = getattr(request.app.state, "guardian_store", None)
    if store is None:
        store = GuardianDomainStore()
        request.app.state.guardian_store = store
    return store


def _to_rel_summary(rec) -> GuardianRelationshipSummary:
    return GuardianRelationshipSummary(
        id=rec.id,
        sender_id=rec.sender_id,
        guardian_id=rec.guardian_id,
        status=rec.status,  # type: ignore[arg-type]
        display_label=rec.display_label,
        expires_at=rec.expires_at,
        created_at=rec.created_at,
    )


def _to_alert_detail(rec) -> GuardianAlertDetail:
    return GuardianAlertDetail(
        alert_id=rec.alert_id,
        assessment_id=rec.assessment_id,
        relationship_id=rec.relationship_id,
        draft_revision=rec.draft_revision,
        delivery_status=rec.delivery_status,  # type: ignore[arg-type]
        amount_paise=rec.amount_paise,
        masked_receiver=rec.masked_receiver,
        reason_codes=rec.reason_codes,
        expires_at=rec.expires_at,
        advice=rec.advice,  # type: ignore[arg-type]
    )


@router.post("/guardians/invite", response_model=GuardianInviteResponse, responses=_ERR, tags=["guardians"])
def invite_guardian(
    request: Request,
    body: GuardianInviteRequest,
    user: AuthenticatedUser = Depends(get_current_user),
) -> GuardianInviteResponse:
    rec, raw_token = _get_guardian_store(request).create_invite(
        sender_id=user.user_id,
        intended_contact_hint=body.intended_contact_hint,
        display_label=body.display_label,
        expires_in_hours=body.expires_in_hours,
    )
    return GuardianInviteResponse(
        relationship_id=rec.id,
        status=rec.status,  # type: ignore[arg-type]
        expires_at=rec.expires_at,  # type: ignore[arg-type]
        invitation_token_once=raw_token,
    )


@router.post("/guardians/accept", response_model=GuardianRelationshipSummary, responses=_ERR, tags=["guardians"])
def accept_guardian(
    request: Request,
    body: GuardianAcceptRequest,
    user: AuthenticatedUser = Depends(get_current_user),
) -> GuardianRelationshipSummary:
    rec = _get_guardian_store(request).accept_invite(
        guardian_id=user.user_id,
        invitation_token=body.invitation_token,
    )
    return _to_rel_summary(rec)


@router.get("/guardians", response_model=list[GuardianRelationshipSummary], responses=_ERR, tags=["guardians"])
def list_guardians(
    request: Request,
    user: AuthenticatedUser = Depends(get_current_user),
) -> list[GuardianRelationshipSummary]:
    return [_to_rel_summary(r) for r in _get_guardian_store(request).list_relationships(user.user_id)]


@router.delete("/guardians/{relationship_id}", responses=_ERR, tags=["guardians"])
def revoke_guardian(
    request: Request,
    relationship_id: uuid.UUID,
    user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, str]:
    rec = _get_guardian_store(request).revoke_relationship(
        relationship_id=relationship_id,
        actor_id=user.user_id,
    )
    return {"relationship_id": str(rec.id), "status": rec.status}


@router.get("/guardians/policy", response_model=GuardianPolicyResponse, responses=_ERR, tags=["guardians"])
def get_guardian_policy(
    request: Request,
    user: AuthenticatedUser = Depends(get_current_user),
) -> GuardianPolicyResponse:
    p = _get_guardian_store(request).get_policy(user.user_id)
    return GuardianPolicyResponse(
        enabled=p.enabled,
        threshold_paise=p.threshold_paise,
        notify_levels=p.notify_levels,  # type: ignore[arg-type]
        timeout_seconds=p.timeout_seconds,
        share_amount=p.share_amount,
        share_masked_receiver=p.share_masked_receiver,
        share_reason_codes=p.share_reason_codes,
        version=p.version,
        updated_at=p.updated_at,
    )


@router.put("/guardians/policy", response_model=GuardianPolicyResponse, responses=_ERR, tags=["guardians"])
def update_guardian_policy(
    request: Request,
    body: GuardianPolicyUpdate,
    user: AuthenticatedUser = Depends(get_current_user),
) -> GuardianPolicyResponse:
    p = _get_guardian_store(request).update_policy(
        sender_id=user.user_id,
        enabled=body.enabled,
        threshold_paise=body.threshold_paise,
        notify_levels=list(body.notify_levels),
        timeout_seconds=body.timeout_seconds,
        share_amount=body.share_amount,
        share_masked_receiver=body.share_masked_receiver,
        share_reason_codes=body.share_reason_codes,
    )
    return GuardianPolicyResponse(
        enabled=p.enabled,
        threshold_paise=p.threshold_paise,
        notify_levels=p.notify_levels,  # type: ignore[arg-type]
        timeout_seconds=p.timeout_seconds,
        share_amount=p.share_amount,
        share_masked_receiver=p.share_masked_receiver,
        share_reason_codes=p.share_reason_codes,
        version=p.version,
        updated_at=p.updated_at,
    )


@router.post("/guardian-alerts", response_model=GuardianAlertDetail, responses=_ERR, tags=["guardian-alerts"])
def create_guardian_alert(
    request: Request,
    body: GuardianAlertCreateRequest,
    background_tasks: BackgroundTasks,
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
    user: AuthenticatedUser = Depends(get_current_user),
) -> GuardianAlertDetail:
    risk_store = getattr(request.app.state, "risk_state_store", None)
    if risk_store is None:
        raise PauseApiError(status_code=404, code="ASSESSMENT_NOT_FOUND", message="Assessment not found.")
    meta = risk_store.get_assessment_meta(str(body.assessment_id))
    if meta is None:
        raise PauseApiError(status_code=404, code="ASSESSMENT_NOT_FOUND", message="Server assessment not found (offline IDs cannot trigger alerts).")
    if meta["actor_id"] != str(user.user_id):
        raise PauseApiError(status_code=403, code="FORBIDDEN", message="Assessment does not belong to the authenticated user.")
    if meta["revision"] != body.draft_revision:
        raise PauseApiError(status_code=409, code="REVISION_MISMATCH", message="Draft revision does not match the supplied assessment.")

    masked = (body.masked_receiver or "").strip()
    if not masked or "upi://" in masked.lower():
        masked = "masked-recipient"
    fp = idempotency_body_fingerprint(body.model_dump(mode="json")) if idempotency_key else None

    g_store = _get_guardian_store(request)
    rec = g_store.create_alert_for_assessment(
        sender_id=user.user_id,
        assessment_id=body.assessment_id,
        draft_id=uuid.UUID(meta["draft_id"]),
        draft_revision=body.draft_revision,
        risk_level=meta["risk_level"],
        amount_paise=meta["amount_paise"],
        masked_receiver=masked,
        reason_codes=meta["reason_codes"],
        assessment_expires_at=meta["expires_at"],
        idempotency_key=idempotency_key,
        body_hash=fp,
    )
    settings = getattr(request.app.state, "settings", None)
    token = getattr(settings, "expo_access_token", "") if settings else ""
    if token.strip():
        background_tasks.add_task(process_outbox_once, g_store, ExpoPushTransport(access_token=token))
    return _to_alert_detail(rec)


@router.get("/guardian-alerts/{alert_id}", response_model=GuardianAlertDetail, responses=_ERR, tags=["guardian-alerts"])
def get_guardian_alert(
    request: Request,
    alert_id: uuid.UUID,
    user: AuthenticatedUser = Depends(get_current_user),
) -> GuardianAlertDetail:
    rec = _get_guardian_store(request).get_alert(alert_id=alert_id, actor_id=user.user_id)
    return _to_alert_detail(rec)


@router.post("/guardian-alerts/{alert_id}/cancel", responses=_ERR, tags=["guardian-alerts"])
def cancel_guardian_alert(
    request: Request,
    alert_id: uuid.UUID,
    user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, str]:
    rec = _get_guardian_store(request).cancel_alert(alert_id=alert_id, sender_id=user.user_id)
    return {"alert_id": str(rec.alert_id), "delivery_status": rec.delivery_status}


@router.post("/guardian-alerts/{alert_id}/response", responses=_ERR, tags=["guardian-alerts"])
def respond_guardian_alert(
    request: Request,
    alert_id: uuid.UUID,
    body: GuardianResponseCreate,
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
    user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, str]:
    fp = idempotency_body_fingerprint(body.model_dump(mode="json"))
    return _get_guardian_store(request).record_response(
        alert_id=alert_id,
        guardian_id=user.user_id,
        advice=body.advice,
        note=body.note,
        idempotency_key=idempotency_key,
        body_hash=fp,
    )


@router.post("/devices/register", response_model=DeviceRegisterResponse, responses=_ERR, tags=["devices"])
def register_device(
    request: Request,
    body: DeviceRegisterRequest,
    user: AuthenticatedUser = Depends(get_current_user),
) -> DeviceRegisterResponse:
    dev = _get_guardian_store(request).register_device(
        user_id=user.user_id,
        platform=body.platform,
        push_token=body.push_token,
    )
    return DeviceRegisterResponse(
        device_id=dev.id,
        platform=dev.platform,  # type: ignore[arg-type]
        registered_at=dev.registered_at,
    )


@router.delete("/devices/{device_id}", responses=_ERR, tags=["devices"])
def revoke_device(
    request: Request,
    device_id: uuid.UUID,
    user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, str]:
    _get_guardian_store(request).revoke_device(device_id=device_id, user_id=user.user_id)
    return {"device_id": str(device_id), "status": "revoked"}


@router.get("/notifications", response_model=list[NotificationInboxItem], responses=_ERR, tags=["notifications"])
def list_notifications(
    request: Request,
    user: AuthenticatedUser = Depends(get_current_user),
) -> list[NotificationInboxItem]:
    items = _get_guardian_store(request).list_notifications(user.user_id)
    return [NotificationInboxItem.model_validate(i) for i in items]
