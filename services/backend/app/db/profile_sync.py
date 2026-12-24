"""Best-effort PostgreSQL persistence for user profiles & anonymized assessment summaries.

Populates `public.profiles` and `public.assessments` when a reachable PostgreSQL
DATABASE_URL is configured (such as Supabase Postgres on Render), while degrading
safely to a no-op if running stateless unit tests without Postgres.
"""

from __future__ import annotations

import logging
import threading
import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import Engine, create_engine, text

from app.config import Settings

_logger = logging.getLogger("pause.api")
_ENGINES_LOCK = threading.Lock()
_ENGINES: dict[str, Engine] = {}

_ALLOWED_LOCALES = frozenset({"en-IN", "hi-IN", "mr-IN", "en", "hi", "mr"})


def normalize_locale(raw: str | None) -> str:
    val = (raw or "en-IN").strip()
    if val in _ALLOWED_LOCALES:
        return {"en": "en-IN", "hi": "hi-IN", "mr": "mr-IN"}.get(val, val)
    return "en-IN"


def _is_postgres_enabled(cfg: Settings) -> bool:
    if cfg.app_env == "test":
        return False
    url = cfg.sqlalchemy_database_url.strip()
    if not url.startswith("postgresql"):
        return False
    if cfg.app_env == "development" and "127.0.0.1:54322" in url:
        # Avoid blocking local dev startup when Supabase CLI Docker is not running
        return False
    return True


def _get_engine(cfg: Settings) -> Engine | None:
    if not _is_postgres_enabled(cfg):
        return None
    url = cfg.sqlalchemy_database_url
    with _ENGINES_LOCK:
        engine = _ENGINES.get(url)
        if engine is None:
            engine = create_engine(url, pool_pre_ping=True, pool_size=2, max_overflow=2)
            _ENGINES[url] = engine
        return engine


def ensure_postgres_profile(
    cfg: Settings,
    *,
    user_id: uuid.UUID,
    locale: str = "en-IN",
) -> bool:
    """Upsert `public.profiles` row for authenticated user. Returns True if DB updated."""
    engine = _get_engine(cfg)
    if engine is None:
        return False
    clean_locale = normalize_locale(locale)
    try:
        with engine.begin() as conn:
            conn.execute(
                text(
                    """
                    INSERT INTO public.profiles (user_id, locale, status)
                    VALUES (:uid, :locale, 'active')
                    ON CONFLICT (user_id) DO UPDATE
                    SET locale = EXCLUDED.locale,
                        updated_at = timezone('utc', now())
                    """
                ),
                {"uid": user_id, "locale": clean_locale},
            )
        return True
    except Exception as exc:  # pragma: no cover - defensive DB guard
        _logger.warning("Profile Postgres sync skipped (%s).", type(exc).__name__)
        return False


def get_postgres_profile(cfg: Settings, *, user_id: uuid.UUID) -> dict[str, Any] | None:
    engine = _get_engine(cfg)
    if engine is None:
        return None
    try:
        with engine.connect() as conn:
            row = conn.execute(
                text(
                    "SELECT user_id, locale, status FROM public.profiles WHERE user_id = :uid"
                ),
                {"uid": user_id},
            ).mappings().first()
            return dict(row) if row is not None else None
    except Exception as exc:  # pragma: no cover - defensive DB guard
        _logger.warning("Profile Postgres fetch skipped (%s).", type(exc).__name__)
        return None


def record_postgres_assessment(
    cfg: Settings,
    *,
    assessment_id: uuid.UUID,
    owner_id: uuid.UUID,
    request_id: uuid.UUID,
    revision: int,
    draft_hash: str,
    amount_paise: int,
    schema_version: str,
    model_version: str | None,
    policy_version: str,
    mode: str,
    risk_score: int | None,
    risk_level: str,
    coverage: str,
    reason_codes: list[str],
    expires_at: datetime,
) -> bool:
    """Persist anonymized assessment summary metadata (never raw VPA/URI) to Postgres."""
    engine = _get_engine(cfg)
    if engine is None:
        return False
    import json

    try:
        with engine.begin() as conn:
            conn.execute(
                text(
                    """
                    INSERT INTO public.profiles (user_id, locale, status)
                    VALUES (:uid, 'en-IN', 'active')
                    ON CONFLICT (user_id) DO NOTHING
                    """
                ),
                {"uid": owner_id},
            )
            conn.execute(
                text(
                    """
                    INSERT INTO public.assessments (
                        id, owner_id, request_id, revision, draft_hash, amount_paise,
                        schema_version, model_version, policy_version, mode,
                        risk_score, risk_level, coverage, evidence, expires_at
                    )
                    VALUES (
                        :id, :owner_id, :request_id, :revision, :draft_hash, :amount_paise,
                        :schema_version, :model_version, :policy_version, :mode,
                        :risk_score, :risk_level, :coverage, CAST(:evidence AS jsonb), :expires_at
                    )
                    ON CONFLICT (id) DO NOTHING
                    """
                ),
                {
                    "id": assessment_id,
                    "owner_id": owner_id,
                    "request_id": request_id,
                    "revision": revision,
                    "draft_hash": draft_hash,
                    "amount_paise": amount_paise,
                    "schema_version": schema_version,
                    "model_version": model_version,
                    "policy_version": policy_version,
                    "mode": mode,
                    "risk_score": risk_score,
                    "risk_level": risk_level,
                    "coverage": coverage,
                    "evidence": json.dumps([{"code": c} for c in reason_codes]),
                    "expires_at": expires_at,
                },
            )
        return True
    except Exception as exc:  # pragma: no cover - defensive DB guard
        _logger.warning("Assessment Postgres sync skipped (%s).", type(exc).__name__)
        return False
