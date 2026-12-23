"""Health and readiness endpoints (honestly report model_loaded=false in Task 02)."""

from __future__ import annotations

from datetime import UTC, datetime

from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse
from pause_intelligence import model_ready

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
def readiness() -> JSONResponse:
    loaded = model_ready()
    payload = ReadinessResponse(
        status="ready" if loaded else "degraded",
        model_loaded=loaded,
        model_version=None,
        policy_version=None,
        mode="ONLINE_HYBRID" if loaded else "RULES_ONLY_PENDING",
        checked_at=datetime.now(UTC),
        notes=[]
        if loaded
        else ["No trained ML artefact loaded yet (Tasks 05–06 pending)."],
    )
    return JSONResponse(
        status_code=200 if loaded else 503,
        content=payload.model_dump(mode="json"),
    )
