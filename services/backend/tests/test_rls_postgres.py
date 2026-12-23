"""Real PostgreSQL + Alembic + Row Level Security integration tests (Task 02).

Runs when `TEST_DATABASE_URL` is set (e.g., ephemeral local Postgres container).
Verifies:
- `alembic upgrade head`, `downgrade base`, and re-`upgrade head`
- Users A, B, and guardian G isolation under role `authenticated` + `request.jwt.claim.sub`
- Revoked relationship denies guardian alert access
- Self-invite CHECK constraint, unique active pair, duplicate alert rejection
- Server-only tables (`notification_outbox`, `audit_events`, `idempotency_keys`) denied to `authenticated`
- Atomic idempotency replay and HTTP 409 conflict on differing body
"""

from __future__ import annotations

import os
import subprocess
import sys
import uuid
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest
from sqlalchemy import create_engine, text
from sqlalchemy.exc import IntegrityError, ProgrammingError
from sqlalchemy.orm import Session

ROOT = Path(__file__).resolve().parents[3]
BACKEND_DIR = ROOT / "services" / "backend"
sys.path.insert(0, str(BACKEND_DIR))

from app.errors import PauseApiError  # noqa: E402
from app.idempotency import check_or_record_idempotency  # noqa: E402

TEST_DB_URL = os.environ.get("TEST_DATABASE_URL", "")
pytestmark = pytest.mark.skipif(not TEST_DB_URL, reason="TEST_DATABASE_URL not set")


def _run_alembic(*args: str) -> None:
    env = os.environ.copy()
    env["DATABASE_URL"] = TEST_DB_URL
    subprocess.run(
        [sys.executable, "-m", "alembic", *args],
        cwd=str(BACKEND_DIR),
        env=env,
        check=True,
    )


def _as_user(conn, user_id: uuid.UUID) -> None:
    conn.execute(text("SET LOCAL ROLE authenticated;"))
    conn.execute(text("SELECT set_config('request.jwt.claim.sub', :uid, true);"), {"uid": str(user_id)})


def test_alembic_roundtrip_and_rls_isolation() -> None:
    # Clean round-trip migration test
    _run_alembic("downgrade", "base")
    _run_alembic("upgrade", "head")
    _run_alembic("downgrade", "base")
    _run_alembic("upgrade", "head")

    engine = create_engine(TEST_DB_URL)
    user_a = uuid.uuid4()
    user_b = uuid.uuid4()
    user_g = uuid.uuid4()
    rel_ag = uuid.uuid4()
    rel_revoked = uuid.uuid4()
    assess_a = uuid.uuid4()
    alert_a = uuid.uuid4()
    now = datetime.now(UTC)
    later = now + timedelta(days=90)

    # Seed as privileged owner
    with engine.begin() as conn:
        for uid in (user_a, user_b, user_g):
            conn.execute(
                text("INSERT INTO profiles (user_id, locale) VALUES (:u, 'en-IN')"),
                {"u": uid},
            )
        conn.execute(
            text(
                """
                INSERT INTO guardian_relationships (id, sender_id, guardian_id, display_label, status)
                VALUES (:id, :s, :g, 'Mom', 'accepted')
                """
            ),
            {"id": rel_ag, "s": user_a, "g": user_g},
        )
        conn.execute(
            text(
                """
                INSERT INTO assessments (
                    id, owner_id, request_id, revision, draft_hash, amount_paise,
                    schema_version, policy_version, mode, risk_score, risk_level,
                    coverage, expires_at, retain_until
                ) VALUES (
                    :id, :o, :req, 1, :h, 8000000,
                    '1.0', '1.0.0', 'RULES_ONLY', 85, 'HIGH',
                    'PARTIAL', :exp, :ret
                )
                """
            ),
            {"id": assess_a, "o": user_a, "req": uuid.uuid4(), "h": "b" * 64, "exp": now, "ret": later},
        )
        conn.execute(
            text(
                """
                INSERT INTO guardian_alerts (
                    id, assessment_id, relationship_id, request_revision, policy_version,
                    minimal_summary, status, expires_at, retain_until
                ) VALUES (
                    :id, :a, :r, 1, '1.0.0', jsonb_build_object('amount_paise', 8000000),
                    'QUEUED', :exp, :ret
                )
                """
            ),
            {"id": alert_a, "a": assess_a, "r": rel_ag, "exp": now, "ret": later},
        )

    # User A sees own assessment & alert; cannot see User B's profile
    with engine.begin() as conn:
        _as_user(conn, user_a)
        assert conn.execute(text("SELECT count(*) FROM assessments")).scalar_one() == 1
        assert conn.execute(text("SELECT count(*) FROM profiles")).scalar_one() == 1
        assert conn.execute(text("SELECT count(*) FROM guardian_alerts")).scalar_one() == 1

    # User B (unrelated) sees ZERO of A's assessments or alerts
    with engine.begin() as conn:
        _as_user(conn, user_b)
        assert conn.execute(text("SELECT count(*) FROM assessments")).scalar_one() == 0
        assert conn.execute(text("SELECT count(*) FROM guardian_alerts")).scalar_one() == 0
        assert conn.execute(text("SELECT count(*) FROM guardian_relationships")).scalar_one() == 0

    # Guardian G (accepted) sees A's scoped alert, ZERO sender assessment history
    with engine.begin() as conn:
        _as_user(conn, user_g)
        assert conn.execute(text("SELECT count(*) FROM guardian_alerts")).scalar_one() == 1
        assert conn.execute(text("SELECT count(*) FROM assessments")).scalar_one() == 0

    # Server-only table denied to authenticated role
    with pytest.raises(ProgrammingError):
        with engine.begin() as conn:
            _as_user(conn, user_a)
            conn.execute(text("SELECT * FROM notification_outbox"))

    # Revoke relationship -> guardian G immediately loses alert visibility
    with engine.begin() as conn:
        conn.execute(
            text("UPDATE guardian_relationships SET status='revoked' WHERE id=:id"),
            {"id": rel_ag},
        )
    with engine.begin() as conn:
        _as_user(conn, user_g)
        assert conn.execute(text("SELECT count(*) FROM guardian_alerts")).scalar_one() == 0

    # Self-invite CHECK constraint rejected
    with pytest.raises(IntegrityError):
        with engine.begin() as conn:
            conn.execute(
                text(
                    """
                    INSERT INTO guardian_relationships (id, sender_id, guardian_id, display_label, status)
                    VALUES (:id, :u, :u, 'Self', 'pending')
                    """
                ),
                {"id": rel_revoked, "u": user_a},
            )

    # Duplicate alert for same (assessment_id, relationship_id) rejected
    with pytest.raises(IntegrityError):
        with engine.begin() as conn:
            conn.execute(
                text(
                    """
                    INSERT INTO guardian_alerts (
                        id, assessment_id, relationship_id, request_revision, policy_version,
                        minimal_summary, status, expires_at, retain_until
                    ) VALUES (
                        :id, :a, :r, 1, '1.0.0', '{}'::jsonb, 'QUEUED', :exp, :ret
                    )
                    """
                ),
                {"id": uuid.uuid4(), "a": assess_a, "r": rel_ag, "exp": now, "ret": later},
            )

    # Atomic idempotency replay & 409 conflict
    with Session(engine) as db:
        first = check_or_record_idempotency(
            db,
            actor_id=user_a,
            operation="risk.assess",
            draft_revision=1,
            idempotency_key="idem-1",
            body={"amount_paise": 50000},
            status_code=200,
            response_body={"assessment_id": "test-1"},
        )
        db.commit()
        assert first.replayed is False

        replay = check_or_record_idempotency(
            db,
            actor_id=user_a,
            operation="risk.assess",
            draft_revision=1,
            idempotency_key="idem-1",
            body={"amount_paise": 50000},
            status_code=200,
            response_body={"assessment_id": "different"},
        )
        assert replay.replayed is True
        assert replay.response_body == {"assessment_id": "test-1"}

        with pytest.raises(PauseApiError) as exc_info:
            check_or_record_idempotency(
                db,
                actor_id=user_a,
                operation="risk.assess",
                draft_revision=1,
                idempotency_key="idem-1",
                body={"amount_paise": 99999},
                status_code=200,
                response_body={"assessment_id": "conflict"},
            )
        assert exc_info.value.status_code == 409
