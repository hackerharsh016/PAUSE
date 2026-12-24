"""Authenticated /api/v1/risk endpoints wired to pure HybridRiskEngine (Task 06).

- Loads policy + trusted model once via app.state.risk_engine (never trains on requests).
- Serves honest RULES_ONLY when model artefact is missing or fails SHA-256 verification.
- Enforces JWT auth, strict 20-feature schema, draft binding, and bounded idempotency replay/conflict.
- Never echoes, stores, or logs raw VPAs, URIs, or scenario labels.
"""

from __future__ import annotations

import threading
import uuid
from collections import OrderedDict
from datetime import UTC, datetime
from typing import Any

from fastapi import APIRouter, Depends, Header, Request
from pause_intelligence import SCHEMA_VERSION, HybridRiskEngine

from app.auth import AuthenticatedUser, get_current_user
from app.canonical import idempotency_body_fingerprint
from app.config import Settings, get_settings
from app.db.profile_sync import record_postgres_assessment
from app.errors import PauseApiError
from app.schemas.common import ErrorEnvelope
from app.schemas.risk import (
    EvidenceItem,
    InterventionPolicy,
    RiskAssessRequest,
    RiskAssessResponse,
    RiskConfigResponse,
    RiskReassessRequest,
)

router = APIRouter(prefix="/api/v1", tags=["risk"])

_ERR = {
    400: {"model": ErrorEnvelope},
    401: {"model": ErrorEnvelope},
    403: {"model": ErrorEnvelope},
    409: {"model": ErrorEnvelope},
    422: {"model": ErrorEnvelope},
    503: {"model": ErrorEnvelope},
}


class InMemoryRiskStateStore:
    """Bounded thread-safe store for assessment ownership & idempotency (no DB required in Task 06).

    Stores only fingerprints & binding metadata — never raw VPA, URI, or feature values.
    DB-backed persistence uses services/backend/app/idempotency.py when Postgres is attached (Task 08+).
    """

    def __init__(self, max_entries: int = 2048) -> None:
        self._max_entries = max_entries
        self._lock = threading.Lock()
        self._idempotency: OrderedDict[tuple[str, str, int, str], tuple[str, dict[str, Any]]] = OrderedDict()
        self._assessments: OrderedDict[str, tuple[str, str, int, str]] = OrderedDict()

    def lookup_idempotency(
        self,
        *,
        actor_id: str,
        operation: str,
        revision: int,
        key: str,
        body_hash: str,
    ) -> dict[str, Any] | None:
        slot = (actor_id, operation, revision, key)
        with self._lock:
            existing = self._idempotency.get(slot)
            if existing is None:
                return None
            saved_hash, saved_body = existing
            if saved_hash != body_hash:
                raise PauseApiError(
                    status_code=409,
                    code="IDEMPOTENCY_CONFLICT",
                    message="Idempotency key was already used with a different request payload.",
                )
            self._idempotency.move_to_end(slot)
            return saved_body

    def store_idempotency(
        self,
        *,
        actor_id: str,
        operation: str,
        revision: int,
        key: str,
        body_hash: str,
        response_body: dict[str, Any],
    ) -> None:
        slot = (actor_id, operation, revision, key)
        with self._lock:
            self._idempotency[slot] = (body_hash, response_body)
            self._idempotency.move_to_end(slot)
            while len(self._idempotency) > self._max_entries:
                self._idempotency.popitem(last=False)

    def record_assessment(
        self,
        *,
        assessment_id: str,
        actor_id: str,
        draft_id: str,
        revision: int,
        draft_hash: str,
        risk_level: str = "INCOMPLETE",
        amount_paise: int = 0,
        reason_codes: list[str] | None = None,
        expires_at: datetime | None = None,
    ) -> None:
        with self._lock:
            self._assessments[assessment_id] = (actor_id, draft_id, revision, draft_hash)
            self._assessments.move_to_end(assessment_id)
            if not hasattr(self, "_meta"):
                self._meta: OrderedDict[str, dict[str, Any]] = OrderedDict()
            self._meta[assessment_id] = {
                "actor_id": actor_id,
                "draft_id": draft_id,
                "revision": revision,
                "draft_hash": draft_hash,
                "risk_level": risk_level,
                "amount_paise": amount_paise,
                "reason_codes": list(reason_codes or []),
                "expires_at": expires_at or datetime.now(UTC),
            }
            self._meta.move_to_end(assessment_id)
            while len(self._assessments) > self._max_entries:
                old_id, _ = self._assessments.popitem(last=False)
                self._meta.pop(old_id, None)

    def get_assessment_meta(self, assessment_id: str) -> dict[str, Any] | None:
        with self._lock:
            meta_map = getattr(self, "_meta", None)
            if not meta_map:
                return None
            return meta_map.get(assessment_id)

    def check_prior_ownership(
        self,
        *,
        prior_assessment_id: str,
        actor_id: str,
        draft_id: str,
    ) -> None:
        with self._lock:
            rec = self._assessments.get(prior_assessment_id)
        if rec is None:
            return
        owner_id, prior_draft_id, _, _ = rec
        if owner_id != actor_id:
            raise PauseApiError(
                status_code=403,
                code="FORBIDDEN",
                message="Prior assessment does not belong to the authenticated user.",
            )
        if prior_draft_id != draft_id:
            raise PauseApiError(
                status_code=409,
                code="DRAFT_MISMATCH",
                message="Prior assessment does not belong to the supplied draft_id.",
            )


def _get_engine(request: Request) -> HybridRiskEngine:
    engine: HybridRiskEngine | None = getattr(request.app.state, "risk_engine", None)
    if engine is None:
        raise PauseApiError(
            status_code=503,
            code="ENGINE_NOT_READY",
            message="Risk engine policy is not loaded. Use labelled offline fallback.",
            retryable=False,
        )
    return engine


def _get_state_store(request: Request) -> InMemoryRiskStateStore:
    store: InMemoryRiskStateStore | None = getattr(request.app.state, "risk_state_store", None)
    if store is None:
        store = InMemoryRiskStateStore()
        request.app.state.risk_state_store = store
    return store


def _validate_idempotency_key(key: str | None) -> str | None:
    if key is None:
        return None
    if not key or len(key) > 128:
        raise PauseApiError(
            status_code=400,
            code="INVALID_IDEMPOTENCY_KEY",
            message="Idempotency-Key header must be 1–128 characters.",
        )
    return key


def _run_assessment(
    *,
    engine: HybridRiskEngine,
    store: InMemoryRiskStateStore,
    settings: Settings,
    user: AuthenticatedUser,
    body: RiskAssessRequest,
    operation: str,
    idempotency_key: str | None,
    purpose_override: str | None = None,
) -> RiskAssessResponse:
    idem_key = _validate_idempotency_key(idempotency_key)
    raw_body = body.model_dump(mode="json")
    body_hash = idempotency_body_fingerprint(raw_body)
    actor_str = str(user.user_id)

    if idem_key is not None:
        replayed = store.lookup_idempotency(
            actor_id=actor_str,
            operation=operation,
            revision=body.revision,
            key=idem_key,
            body_hash=body_hash,
        )
        if replayed is not None:
            return RiskAssessResponse.model_validate(replayed)

    now = datetime.now(UTC)
    features = body.features.model_dump()
    availability_sources = {k: meta.source for k, meta in body.availability.items()}
    observed_at_map = {k: meta.observed_at for k, meta in body.availability.items()}

    if purpose_override is not None:
        features["payment_purpose"] = purpose_override
        availability_sources["payment_purpose"] = "user_answer"
        observed_at_map["payment_purpose"] = now

    result = engine.assess(
        features,
        availability_sources=availability_sources,
        now_utc=now,
        include_ml=True,
    )

    assessment_id = uuid.uuid4()
    evidence_items: list[EvidenceItem] = []
    for ev in result.evidence:
        obs_at = now if ev.code in ("PURPOSE_ADVANCE_FEE", "PURPOSE_INVESTMENT") and purpose_override else None
        if ev.code == "ACTIVE_CALL":
            obs_at = observed_at_map.get("active_call")
        elif ev.code == "RECENT_REMOTE_TOOL_USE":
            obs_at = observed_at_map.get("recent_remote_app_usage")
        elif ev.code == "RECENT_REMOTE_TOOL_INSTALL":
            obs_at = observed_at_map.get("recent_remote_app_install")
        elif ev.code == "FREQUENT_COMM_SWITCHES":
            obs_at = observed_at_map.get("communication_app_switch_count")
        evidence_items.append(
            EvidenceItem(
                code=ev.code,
                type=ev.type,
                value=ev.value,
                source=ev.source,
                observed_at=obs_at,
            )
        )

    response = RiskAssessResponse(
        assessment_id=assessment_id,
        draft_id=body.draft_id,
        revision=body.revision,
        draft_hash=body.draft_hash,
        schema_version=SCHEMA_VERSION,
        model_version=result.model_version,
        policy_version=result.policy_version,
        mode=result.mode,
        risk_score=result.risk_score,
        risk_level=result.risk_level,
        coverage=result.coverage,
        applicable_count=result.applicable_count,
        available_count=result.available_count,
        evidence=evidence_items,
        unavailable_checks=result.unavailable_checks,
        expires_at=result.expires_at,
        intervention=InterventionPolicy(
            action=result.action,
            duration_seconds=result.duration_seconds,
            guardian_eligible=result.guardian_eligible,
        ),
    )

    store.record_assessment(
        assessment_id=str(assessment_id),
        actor_id=actor_str,
        draft_id=str(body.draft_id),
        revision=body.revision,
        draft_hash=body.draft_hash,
        risk_level=result.risk_level.value,
        amount_paise=body.amount_paise,
        reason_codes=[ev.code for ev in evidence_items if ev.type.value != "UNAVAILABLE"],
        expires_at=result.expires_at,
    )
    record_postgres_assessment(
        settings,
        assessment_id=assessment_id,
        owner_id=user.user_id,
        request_id=body.draft_id,
        revision=body.revision,
        draft_hash=body.draft_hash,
        amount_paise=body.amount_paise,
        schema_version=SCHEMA_VERSION,
        model_version=result.model_version,
        policy_version=result.policy_version,
        mode=result.mode.value,
        risk_score=result.risk_score,
        risk_level=result.risk_level.value,
        coverage=result.coverage.value,
        reason_codes=[ev.code for ev in evidence_items if ev.type.value != "UNAVAILABLE"],
        expires_at=result.expires_at,
    )
    if idem_key is not None:
        store.store_idempotency(
            actor_id=actor_str,
            operation=operation,
            revision=body.revision,
            key=idem_key,
            body_hash=body_hash,
            response_body=response.model_dump(mode="json"),
        )
    return response


@router.get("/risk/config", response_model=RiskConfigResponse)
def get_risk_config(request: Request) -> RiskConfigResponse:
    engine: HybridRiskEngine | None = getattr(request.app.state, "risk_engine", None)
    if engine is None:
        return RiskConfigResponse(
            schema_version=SCHEMA_VERSION,
            policy_version=None,
            config_checksum=None,
            rules_ready=False,
            model_ready=False,
        )
    return RiskConfigResponse.model_validate(engine.config_summary())


@router.post("/risk/assess", response_model=RiskAssessResponse, responses=_ERR)
def assess_risk(
    request: Request,
    body: RiskAssessRequest,
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
    user: AuthenticatedUser = Depends(get_current_user),
) -> RiskAssessResponse:
    return _run_assessment(
        engine=_get_engine(request),
        store=_get_state_store(request),
        settings=getattr(request.app.state, "settings", None) or get_settings(),
        user=user,
        body=body,
        operation="risk_assess",
        idempotency_key=idempotency_key,
    )


@router.post("/risk/reassess", response_model=RiskAssessResponse, responses=_ERR)
def reassess_risk(
    request: Request,
    body: RiskReassessRequest,
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
    user: AuthenticatedUser = Depends(get_current_user),
) -> RiskAssessResponse:
    store = _get_state_store(request)
    store.check_prior_ownership(
        prior_assessment_id=str(body.prior_assessment_id),
        actor_id=str(user.user_id),
        draft_id=str(body.draft_id),
    )
    return _run_assessment(
        engine=_get_engine(request),
        store=store,
        settings=getattr(request.app.state, "settings", None) or get_settings(),
        user=user,
        body=body,
        operation="risk_reassess",
        idempotency_key=idempotency_key,
        purpose_override=body.purpose_answer,
    )
