"""Authenticated /api/v1 safety, awareness & privacy endpoints (Task 09)."""

from __future__ import annotations

import uuid
from typing import Any

from fastapi import APIRouter, Depends, Request

from app.auth import AuthenticatedUser, get_current_user
from app.awareness_content import get_articles
from app.safety_checker import analyze_untrusted_content
from app.schemas.common import ErrorEnvelope
from app.schemas.devices import PrivacyActionResponse, ScamCheckRequest

router = APIRouter(prefix="/api/v1")

_ERR = {
    401: {"model": ErrorEnvelope},
    403: {"model": ErrorEnvelope},
    422: {"model": ErrorEnvelope},
}


@router.get("/awareness", tags=["safety"])
def get_awareness(locale: str = "en-IN", version: str | None = None) -> list[dict[str, str]]:
    return get_articles(locale=locale, version=version)


@router.post("/scam/check", responses=_ERR, tags=["safety"])
def check_scam(
    body: ScamCheckRequest,
    user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, Any]:
    _ = user  # Authenticated route; input is NEVER stored or fetched over network
    res = analyze_untrusted_content(body.content_type, body.content)
    return {
        "indicator_level": res.indicator_level,
        "findings": [
            {"code": f.code, "severity": f.severity, "explanation": f.explanation}
            for f in res.findings
        ],
        "redacted_preview": res.redacted_preview,
        "contains_upi_uri": res.contains_upi_uri,
        "contains_unsafe_scheme": res.contains_unsafe_scheme,
        "disclaimer": res.disclaimer,
    }


@router.post("/privacy/export", response_model=PrivacyActionResponse, responses=_ERR, tags=["privacy"])
def export_privacy_data(
    request: Request,
    user: AuthenticatedUser = Depends(get_current_user),
) -> PrivacyActionResponse:
    g_store = getattr(request.app.state, "guardian_store", None)
    rel_count = len(g_store.list_relationships(user.user_id)) if g_store else 0
    inbox_count = len(g_store.list_notifications(user.user_id)) if g_store else 0
    return PrivacyActionResponse(
        request_id=uuid.uuid4(),
        status="COMPLETED",
        note=(
            f"Scoped summary prepared ({rel_count} guardian relationships, {inbox_count} inbox items). "
            "No raw VPAs, URIs, push tokens, or secrets are included. "
            "Bank transactions reside only inside your UPI app/bank."
        ),
    )


@router.post("/privacy/delete", response_model=PrivacyActionResponse, responses=_ERR, tags=["privacy"])
def delete_privacy_data(
    request: Request,
    user: AuthenticatedUser = Depends(get_current_user),
) -> PrivacyActionResponse:
    g_store = getattr(request.app.state, "guardian_store", None)
    revoked_rels = 0
    revoked_devs = 0
    if g_store is not None:
        for rel in list(g_store.list_relationships(user.user_id)):
            if rel.status in ("pending", "accepted"):
                g_store.revoke_relationship(relationship_id=rel.id, actor_id=user.user_id)
                revoked_rels += 1
        with g_store._lock:
            for dev in g_store.devices.values():
                if dev.user_id == user.user_id and dev.active:
                    dev.active = False
                    revoked_devs += 1
            g_store.policies.pop(user.user_id, None)
            g_store.inbox = {k: v for k, v in g_store.inbox.items() if v.user_id != user.user_id}

    # Honest status: external Supabase Auth account deletion / backup retention require manual/admin flow
    return PrivacyActionResponse(
        request_id=uuid.uuid4(),
        status="PENDING_MANUAL_REVIEW",
        note=(
            f"Revoked {revoked_rels} guardian link(s) and {revoked_devs} device token(s), cleared policy/inbox. "
            "External auth account deletion & proposed retention windows (90d assessments/alerts, 180d audit logs) "
            "require admin confirmation before full purge."
        ),
    )
