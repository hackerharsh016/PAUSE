"""Authenticated /api/v1 safety, awareness & privacy endpoints (Task 09)."""

from __future__ import annotations

import uuid
from typing import Any

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, ConfigDict, Field

from app.auth import AuthenticatedUser, get_current_user
from app.awareness_content import get_articles
from app.config import Settings, get_settings
from app.db.profile_sync import ensure_postgres_profile, get_postgres_profile, normalize_locale
from app.safety_checker import analyze_untrusted_content
from app.schemas.common import ErrorEnvelope
from app.schemas.devices import PrivacyActionResponse, ScamCheckRequest

router = APIRouter(prefix="/api/v1")

_ERR = {
    401: {"model": ErrorEnvelope},
    403: {"model": ErrorEnvelope},
    422: {"model": ErrorEnvelope},
}


class ProfileSyncRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    locale: str = Field(default="en-IN", max_length=10)


class ProfileSyncResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    user_id: uuid.UUID
    locale: str
    status: str
    synced_to_postgres: bool


@router.get("/profile", response_model=ProfileSyncResponse, responses=_ERR, tags=["profile"])
def get_profile(
    user: AuthenticatedUser = Depends(get_current_user),
    cfg: Settings = Depends(get_settings),
) -> ProfileSyncResponse:
    row = get_postgres_profile(cfg, user_id=user.user_id)
    if row is None:
        synced = ensure_postgres_profile(cfg, user_id=user.user_id, locale="en-IN")
        return ProfileSyncResponse(
            user_id=user.user_id,
            locale="en-IN",
            status="active",
            synced_to_postgres=synced,
        )
    return ProfileSyncResponse(
        user_id=user.user_id,
        locale=str(row.get("locale", "en-IN")),
        status=str(row.get("status", "active")),
        synced_to_postgres=True,
    )


@router.post("/profile/sync", response_model=ProfileSyncResponse, responses=_ERR, tags=["profile"])
def sync_profile(
    body: ProfileSyncRequest,
    user: AuthenticatedUser = Depends(get_current_user),
    cfg: Settings = Depends(get_settings),
) -> ProfileSyncResponse:
    clean_locale = normalize_locale(body.locale)
    synced = ensure_postgres_profile(cfg, user_id=user.user_id, locale=clean_locale)
    return ProfileSyncResponse(
        user_id=user.user_id,
        locale=clean_locale,
        status="active",
        synced_to_postgres=synced,
    )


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
    rel_count, inbox_count = g_store.privacy_summary(user.user_id) if g_store else (0, 0)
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
    revoked_rels, revoked_devs = g_store.privacy_revoke_all(user.user_id) if g_store else (0, 0)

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
