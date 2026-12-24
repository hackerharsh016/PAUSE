"""FastAPI application factory for PAUSE Safe Pay backend."""

from __future__ import annotations

import logging
import uuid
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from pause_intelligence import HybridRiskEngine, load_policy, load_trusted_model

from app.config import Settings, get_settings
from app.errors import RedactingLogFilter, register_error_handlers, request_id_ctx
from app.guardian_store import GuardianDomainStore
from app.routers import guardians, health, risk, safety

REPO_ROOT = Path(__file__).resolve().parents[3]
DEFAULT_POLICY_PATH = REPO_ROOT / "packages" / "risk-config" / "risk_policy_v1.json"
DEFAULT_ARTIFACTS_DIR = REPO_ROOT / "ml" / "artifacts"


def _configure_logging() -> None:
    logger = logging.getLogger("pause.api")
    if not any(isinstance(f, RedactingLogFilter) for f in logger.filters):
        logger.addFilter(RedactingLogFilter())


def build_default_risk_engine(cfg: Settings) -> HybridRiskEngine | None:
    """Load versioned policy + SHA-256 verified local ML artefact once (never trains on requests)."""
    logger = logging.getLogger("pause.api")
    policy_path = Path(cfg.policy_path) if cfg.policy_path else DEFAULT_POLICY_PATH
    artifacts_dir = Path(cfg.model_artifact_path) if cfg.model_artifact_path else DEFAULT_ARTIFACTS_DIR

    if not policy_path.is_file():
        logger.error("Risk policy file missing at %s; engine disabled.", policy_path)
        return None
    try:
        policy, policy_checksum = load_policy(policy_path)
    except Exception as exc:  # pragma: no cover - defensive boot guard
        logger.error("Failed to load risk policy (%s); engine disabled.", type(exc).__name__)
        return None

    bundle = load_trusted_model(artifacts_dir)
    if not bundle.ready:
        logger.warning(
            "ML artefact unavailable (%s); serving honest RULES_ONLY fallback.",
            bundle.error,
        )
    else:
        logger.info(
            "Loaded trusted ML artefact version=%s policy=%s.",
            bundle.model_version,
            policy.get("policy_version"),
        )
    return HybridRiskEngine(policy, policy_checksum, bundle)


def create_app(
    settings: Settings | None = None,
    *,
    risk_engine: HybridRiskEngine | None = None,
    load_default_engine: bool = True,
) -> FastAPI:
    cfg = settings or get_settings()

    @asynccontextmanager
    async def _lifespan(application: FastAPI):
        _configure_logging()
        if application.state.risk_engine is None and load_default_engine:
            application.state.risk_engine = build_default_risk_engine(cfg)
        yield

    app = FastAPI(
        title="PAUSE Safe Pay API",
        version="0.1.0",
        description=(
            "Pre-payment scam-prevention intelligence & guardian API. "
            "Task 06 serves live hybrid risk inference with honest RULES_ONLY fallback; "
            "guardian and safety endpoints remain honest 501 stubs pending Tasks 08–09."
        ),
        lifespan=_lifespan,
    )
    app.state.settings = cfg
    app.state.risk_engine = risk_engine
    app.state.risk_state_store = risk.InMemoryRiskStateStore()
    app.state.guardian_store = GuardianDomainStore()
    app.dependency_overrides[get_settings] = lambda: cfg

    app.add_middleware(
        CORSMiddleware,
        allow_origins=cfg.cors_origins_list,
        allow_credentials=False,
        allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "Idempotency-Key", "X-Request-ID"],
    )

    @app.middleware("http")
    async def attach_request_id(request: Request, call_next) -> Response:
        incoming = request.headers.get("X-Request-ID", "")
        rid = incoming[:64] if incoming and incoming.replace("-", "").isalnum() else str(uuid.uuid4())
        token = request_id_ctx.set(rid)
        try:
            response = await call_next(request)
            response.headers["X-Request-ID"] = rid
            return response
        finally:
            request_id_ctx.reset(token)

    register_error_handlers(app)
    app.include_router(health.router)
    app.include_router(risk.router)
    app.include_router(guardians.router)
    app.include_router(safety.router)
    return app


app = create_app()
