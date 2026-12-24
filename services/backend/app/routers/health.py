"""Health and readiness endpoints reflecting real loaded HybridRiskEngine state."""

from __future__ import annotations

from datetime import UTC, datetime

from fastapi import APIRouter, Depends, Request
from fastapi.responses import JSONResponse
from pause_intelligence import HybridRiskEngine

from app.config import Settings, get_settings
from app.schemas.common import HealthResponse, ReadinessResponse

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthResponse)
def health(settings: Settings = Depends(get_settings)) -> HealthResponse:
    return HealthResponse(app_env=settings.app_env)


@router.get(
    "/ready",
    response_model=ReadinessResponse,
    responses={503: {"model": ReadinessResponse}},
)
def readiness(request: Request) -> JSONResponse:
    engine: HybridRiskEngine | None = getattr(request.app.state, "risk_engine", None)
    if engine is None:
        payload = ReadinessResponse(
            status="degraded",
            model_loaded=False,
            model_version=None,
            policy_version=None,
            mode="RULES_ONLY_PENDING",
            checked_at=datetime.now(UTC),
            notes=["Risk engine policy is not loaded."],
        )
        return JSONResponse(status_code=503, content=payload.model_dump(mode="json"))

    loaded = engine.model_ready
    notes: list[str] = []
    if not loaded:
        reason = engine.model_bundle.error or "unknown"
        notes.append(f"Model artefact unavailable ({reason}); serving RULES_ONLY fallback.")
    payload = ReadinessResponse(
        status="ready" if loaded else "degraded",
        model_loaded=loaded,
        model_version=engine.model_bundle.model_version if loaded else None,
        policy_version=engine.policy_version,
        mode="ONLINE_HYBRID" if loaded else "RULES_ONLY",
        checked_at=datetime.now(UTC),
        notes=notes,
    )
    return JSONResponse(
        status_code=200 if loaded else 503,
        content=payload.model_dump(mode="json"),
    )
