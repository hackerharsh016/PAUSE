"""Remaining honest 501 stubs for Task 09 (safety & privacy endpoints)."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from app.auth import AuthenticatedUser, get_current_user
from app.errors import PauseApiError
from app.schemas.common import ErrorEnvelope
from app.schemas.devices import PrivacyActionResponse, ScamCheckRequest

router = APIRouter(prefix="/api/v1")

_ERR = {
    401: {"model": ErrorEnvelope},
    403: {"model": ErrorEnvelope},
    422: {"model": ErrorEnvelope},
    501: {"model": ErrorEnvelope},
}


def _not_implemented(feature: str, task: str) -> None:
    raise PauseApiError(
        status_code=501,
        code="NOT_IMPLEMENTED",
        message=f"{feature} is scheduled for {task} and is not active yet.",
        retryable=False,
    )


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
