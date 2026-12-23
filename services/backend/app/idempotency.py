"""Atomic idempotency enforcement scoped to (actor, operation, revision, key).

- Same key + identical body_hash -> replay stored response (status + body).
- Same key + different body_hash -> HTTP 409 CONFLICT.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from typing import Any

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.canonical import idempotency_body_fingerprint
from app.db.models import IdempotencyKey
from app.errors import PauseApiError


@dataclass(frozen=True)
class IdempotencyResult:
    replayed: bool
    status_code: int
    response_body: dict[str, Any]


def check_or_record_idempotency(
    db: Session,
    *,
    actor_id: uuid.UUID,
    operation: str,
    draft_revision: int,
    idempotency_key: str,
    body: dict[str, Any],
    status_code: int,
    response_body: dict[str, Any],
) -> IdempotencyResult:
    if not idempotency_key or len(idempotency_key) > 128:
        raise PauseApiError(
            status_code=400,
            code="INVALID_IDEMPOTENCY_KEY",
            message="Idempotency-Key header must be 1–128 characters.",
        )
    fingerprint = idempotency_body_fingerprint(body)

    existing = db.execute(
        select(IdempotencyKey).where(
            IdempotencyKey.actor_id == actor_id,
            IdempotencyKey.operation == operation,
            IdempotencyKey.draft_revision == draft_revision,
            IdempotencyKey.idempotency_key == idempotency_key,
        )
    ).scalar_one_or_none()

    if existing is not None:
        if existing.body_hash != fingerprint:
            raise PauseApiError(
                status_code=409,
                code="IDEMPOTENCY_CONFLICT",
                message="Idempotency key was already used with a different request payload.",
            )
        return IdempotencyResult(
            replayed=True,
            status_code=existing.status_code,
            response_body=existing.response_body,
        )

    record = IdempotencyKey(
        actor_id=actor_id,
        operation=operation,
        draft_revision=draft_revision,
        idempotency_key=idempotency_key,
        body_hash=fingerprint,
        status_code=status_code,
        response_body=response_body,
    )
    db.add(record)
    try:
        db.flush()
    except IntegrityError as exc:
        db.rollback()
        existing = db.execute(
            select(IdempotencyKey).where(
                IdempotencyKey.actor_id == actor_id,
                IdempotencyKey.operation == operation,
                IdempotencyKey.draft_revision == draft_revision,
                IdempotencyKey.idempotency_key == idempotency_key,
            )
        ).scalar_one_or_none()
        if existing is not None and existing.body_hash == fingerprint:
            return IdempotencyResult(
                replayed=True,
                status_code=existing.status_code,
                response_body=existing.response_body,
            )
        raise PauseApiError(
            status_code=409,
            code="IDEMPOTENCY_CONFLICT",
            message="Concurrent idempotency conflict detected.",
        ) from exc

    return IdempotencyResult(replayed=False, status_code=status_code, response_body=response_body)
