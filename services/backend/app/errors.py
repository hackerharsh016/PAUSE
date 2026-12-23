"""Standard API error envelope, correlation ID, and log redaction filter."""

from __future__ import annotations

import logging
import re
import uuid
from contextvars import ContextVar

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

request_id_ctx: ContextVar[str] = ContextVar("request_id", default="-")

# Redact JWTs, bearer tokens, VPAs, raw UPI URIs, and common secrets from logs
_BEARER_RE = re.compile(r"(Bearer\s+)[A-Za-z0-9._-]+", re.IGNORECASE)
_VPA_RE = re.compile(r"\b[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9.-]{2,}\b")
_UPI_URI_RE = re.compile(r"upi://pay\?[^\s\"']+", re.IGNORECASE)


def redact_text(text: str) -> str:
    out = _BEARER_RE.sub(r"\1[REDACTED_TOKEN]", text)
    out = _UPI_URI_RE.sub("upi://pay?[REDACTED]", out)
    out = _VPA_RE.sub("[REDACTED_VPA]", out)
    return out


class RedactingLogFilter(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        msg = record.getMessage()
        record.msg = redact_text(msg)
        record.args = ()
        record.request_id = request_id_ctx.get()
        return True


def current_request_id() -> str:
    rid = request_id_ctx.get()
    return rid if rid != "-" else str(uuid.uuid4())


def error_response(
    *,
    status_code: int,
    code: str,
    message: str,
    retryable: bool = False,
    request_id: str | None = None,
) -> JSONResponse:
    rid = request_id or current_request_id()
    return JSONResponse(
        status_code=status_code,
        content={
            "code": code,
            "message": redact_text(message),
            "retryable": retryable,
            "request_id": rid,
        },
        headers={"X-Request-ID": rid},
    )


class PauseApiError(Exception):
    def __init__(
        self,
        *,
        status_code: int,
        code: str,
        message: str,
        retryable: bool = False,
    ) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message
        self.retryable = retryable


def register_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(PauseApiError)
    async def _handle_pause_error(_: Request, exc: PauseApiError) -> JSONResponse:
        return error_response(
            status_code=exc.status_code,
            code=exc.code,
            message=exc.message,
            retryable=exc.retryable,
        )

    @app.exception_handler(HTTPException)
    async def _handle_http_error(_: Request, exc: HTTPException) -> JSONResponse:
        code_map = {
            400: "BAD_REQUEST",
            401: "UNAUTHENTICATED",
            403: "FORBIDDEN",
            404: "NOT_FOUND",
            409: "CONFLICT",
            422: "VALIDATION_ERROR",
            429: "RATE_LIMITED",
            501: "NOT_IMPLEMENTED",
            503: "SERVICE_UNAVAILABLE",
        }
        detail = exc.detail if isinstance(exc.detail, str) else "Request failed."
        return error_response(
            status_code=exc.status_code,
            code=code_map.get(exc.status_code, "HTTP_ERROR"),
            message=detail,
            retryable=exc.status_code in (429, 503),
        )

    @app.exception_handler(RequestValidationError)
    async def _handle_validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
        # Never echo raw rejected values (may contain sensitive strings)
        fields = [
            ".".join(str(p) for p in err.get("loc", ()) if p != "body")
            for err in exc.errors()[:8]
        ]
        summary = f"Invalid request payload fields: {', '.join(fields)}" if fields else "Invalid request payload."
        return error_response(
            status_code=422,
            code="VALIDATION_ERROR",
            message=summary,
            retryable=False,
        )

    @app.exception_handler(Exception)
    async def _handle_unexpected_error(_: Request, exc: Exception) -> JSONResponse:
        logging.getLogger("pause.api").error("Unhandled exception type=%s", type(exc).__name__)
        return error_response(
            status_code=500,
            code="INTERNAL_ERROR",
            message="An internal error occurred.",
            retryable=False,
        )
