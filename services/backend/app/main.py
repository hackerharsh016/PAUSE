"""FastAPI application factory for PAUSE Safe Pay backend (Task 02 foundation)."""

from __future__ import annotations

import logging
import uuid
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware

from app.config import Settings, get_settings
from app.errors import RedactingLogFilter, register_error_handlers, request_id_ctx
from app.routers import health, stubs


def _configure_logging() -> None:
    logger = logging.getLogger("pause.api")
    if not any(isinstance(f, RedactingLogFilter) for f in logger.filters):
        logger.addFilter(RedactingLogFilter())


@asynccontextmanager
async def _lifespan(_: FastAPI):
    _configure_logging()
    yield


def create_app(settings: Settings | None = None) -> FastAPI:
    cfg = settings or get_settings()
    app = FastAPI(
        title="PAUSE Safe Pay API",
        version="0.1.0",
        description=(
            "Pre-payment scam-prevention intelligence & guardian API. "
            "Task 02 provides authoritative contracts, auth, and schema boundaries "
            "with honest 501/503 stubs for pending ML/guardian/safety tasks."
        ),
        lifespan=_lifespan,
    )
    app.state.settings = cfg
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
    app.include_router(stubs.router)
    return app


app = create_app()
