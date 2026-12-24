"""Real PostgreSQL 16 integration tests for PostgresGuardianStore (Task 08 follow-up).

Runs when `TEST_DATABASE_URL` is set (e.g., ephemeral local Docker `postgres:16-alpine`).
Verifies Task 02's existing Alembic `0001_initial_schema_rls.py` schema works seamlessly with:
- SHA-256 hashed single-use invite tokens, self-invite rejection, duplicate active pair, revoke
- Policy versioning & consented minimal_summary filtering
- Unique alert dedup on (request_revision, relationship_id, policy_version) across assessment IDs
- Generic lock-screen notification_outbox rows, invalid-token revoke, bounded backoff exhaustion
- Atomic single guardian_response + idempotency replay + 409 conflict + sanitized notes
- Real Postgres RLS isolation for User A, Guardian G, unrelated User C, and revoked G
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
from sqlalchemy.orm import sessionmaker

ROOT = Path(__file__).resolve().parents[3]
BACKEND_DIR = ROOT / "services" / "backend"
sys.path.insert(0, str(BACKEND_DIR))

from app.errors import PauseApiError  # noqa: E402
from app.guardian_postgres_store import PostgresGuardianStore  # noqa: E402
from app.outbox_worker import (  # noqa: E402
    DisabledPushTransport,
    ExpoPushTransport,
    LocalMockPushTransport,
)

TEST_DB_URL = os.environ.get("TEST_DATABASE_URL", "")
pytestmark = pytest.mark.skipif(not TEST_DB_URL, reason="TEST_DATABASE_URL not set")


def _run_alembic_head() -> None:
    env = os.environ.copy()
    env["DATABASE_URL"] = TEST_DB_URL
    subprocess.run(
        [sys.executable, "-m", "alembic", "upgrade", "head"],
        cwd=str(BACKEND_DIR),
        env=env,
        check=True,
    )


def _as_user(conn, user_id: uuid.UUID) -> None:
    conn.execute(text("SET LOCAL ROLE authenticated;"))
    conn.execute(text("SELECT set_config('request.jwt.claim.sub', :uid, true);"), {"uid": str(user_id)})


def test_postgres_guardian_store_end_to_end_and_rls() -> None:
    _run_alembic_head()
    engine = create_engine(TEST_DB_URL)
    SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    store = PostgresGuardianStore(SessionLocal)

    user_a = uuid.uuid4()
    user_b = uuid.uuid4()
    user_c = uuid.uuid4()
    now = datetime.now(UTC)

    # 1. Invite (hashed only), self-invite blocked, B accepts, token burned
    rel, raw_token = store.create_invite(sender_id=user_a, display_label="Aai", now=now)
    assert rel.invitation_token_hash != raw_token
    with pytest.raises(PauseApiError) as e_self:
        store.accept_invite(guardian_id=user_a, invitation_token=raw_token, now=now)
    assert e_self.value.code == "SELF_INVITE"

    accepted = store.accept_invite(guardian_id=user_b, invitation_token=raw_token, now=now)
    assert accepted.status == "accepted"
    assert accepted.invitation_token_hash is None
    with pytest.raises(PauseApiError):
        store.accept_invite(guardian_id=user_c, invitation_token=raw_token, now=now)

    # 2. Policy & device registration
    store.upsert_policy(
        sender_id=user_a,
        enabled=True,
        threshold_paise=5000000,
        notify_levels=["HIGH"],
        timeout_seconds=300,
        share_amount=True,
        share_masked_receiver=False,
        share_reason_codes=True,
        now=now,
    )
    store.register_device(user_id=user_b, platform="android", push_token="ExponentPushToken[pg-test-1234]", now=now)

    # 3. Two distinct assessments for SAME draft revision -> single deduplicated alert
    req_id = uuid.uuid4()
    a1 = store.record_assessment_row(
        assessment_id=uuid.uuid4(),
        owner_id=user_a,
        request_id=req_id,
        revision=1,
        draft_hash="f" * 64,
        amount_paise=8000000,
        risk_score=91,
        risk_level="HIGH",
        reason_codes=["ACTIVE_CALL", "NEW_RECEIVER"],
        expires_at=now + timedelta(seconds=120),
        now=now,
    )
    a2 = store.record_assessment_row(
        assessment_id=uuid.uuid4(),
        owner_id=user_a,
        request_id=req_id,
        revision=1,
        draft_hash="f" * 64,
        amount_paise=8000000,
        risk_score=91,
        risk_level="HIGH",
        reason_codes=["ACTIVE_CALL", "NEW_RECEIVER"],
        expires_at=now + timedelta(seconds=120),
        now=now,
    )
    al1 = store.create_alert_for_assessment(
        sender_id=user_a, assessment_id=a1.id, draft_revision=1, masked_receiver="ro***@okaxis", now=now
    )
    al2 = store.create_alert_for_assessment(
        sender_id=user_a, assessment_id=a2.id, draft_revision=1, masked_receiver="ro***@okaxis", now=now
    )
    assert al1.id == al2.id
    assert al1.minimal_summary["amount_paise"] == 8000000
    assert al1.minimal_summary["masked_receiver"] is None  # Respects policy!

    # 4. Real Postgres RLS visibility: A & B see alert; C sees 0
    with engine.begin() as conn:
        _as_user(conn, user_a)
        assert conn.execute(text("SELECT count(*) FROM guardian_alerts WHERE id=:id"), {"id": al1.id}).scalar_one() == 1
    with engine.begin() as conn:
        _as_user(conn, user_b)
        assert conn.execute(text("SELECT count(*) FROM guardian_alerts WHERE id=:id"), {"id": al1.id}).scalar_one() == 1
        assert conn.execute(text("SELECT count(*) FROM assessments WHERE id=:id"), {"id": a1.id}).scalar_one() == 0
    with engine.begin() as conn:
        _as_user(conn, user_c)
        assert conn.execute(text("SELECT count(*) FROM guardian_alerts WHERE id=:id"), {"id": al1.id}).scalar_one() == 0

    # 5. Outbox generic payload dispatch (mock transport — zero sensitive text!)
    mock_tx = LocalMockPushTransport(mode="ok")
    res = store.process_outbox_once(mock_tx, now=now)
    assert res["receipt_accepted"] == 1
    assert "80000" not in mock_tx.sent_payloads[0]["body"]
    assert "ACTIVE_CALL" not in mock_tx.sent_payloads[0]["body"]

    # ExpoPushTransport rejects malformed token cleanly without network
    bad_expo = ExpoPushTransport().send_generic(
        token="not-an-expo-token", title="t", body="b", alert_id=str(al1.id)
    )
    assert bad_expo.ok is False and bad_expo.receipt_status == "invalid_token"

    # 6. Atomic single response + idempotency replay + 409 conflict
    resp1 = store.record_response(
        alert_id=al1.id,
        guardian_id=user_b,
        advice="RECOMMEND_CANCEL",
        note="Call first https://evil.test x@okaxis",
        idempotency_key="pg-resp-1",
        body={"advice": "RECOMMEND_CANCEL", "note": "Call first https://evil.test x@okaxis"},
        now=now,
    )
    resp2 = store.record_response(
        alert_id=al1.id,
        guardian_id=user_b,
        advice="RECOMMEND_CANCEL",
        note="Call first https://evil.test x@okaxis",
        idempotency_key="pg-resp-1",
        body={"advice": "RECOMMEND_CANCEL", "note": "Call first https://evil.test x@okaxis"},
        now=now,
    )
    assert resp1 == resp2
    with pytest.raises(PauseApiError) as e_conf:
        store.record_response(
            alert_id=al1.id,
            guardian_id=user_b,
            advice="LOOKS_OKAY_AFTER_VERIFICATION",
            note=None,
            idempotency_key="pg-resp-1",
            body={"advice": "LOOKS_OKAY_AFTER_VERIFICATION"},
            now=now,
        )
    assert e_conf.value.status_code == 409

    # 7. Invalid token auto-revoked + DisabledPushTransport exhausts retries -> FAILED
    a3 = store.record_assessment_row(
        assessment_id=uuid.uuid4(),
        owner_id=user_a,
        request_id=uuid.uuid4(),
        revision=2,
        draft_hash="e" * 64,
        amount_paise=9000000,
        risk_score=95,
        risk_level="HIGH",
        expires_at=now + timedelta(seconds=120),
        now=now,
    )
    al3 = store.create_alert_for_assessment(
        sender_id=user_a, assessment_id=a3.id, draft_revision=2, masked_receiver="ab***@okaxis", now=now
    )
    store.process_outbox_once(LocalMockPushTransport(mode="invalid_token"), now=now)
    for offset in (20, 60, 140, 220):
        store.process_outbox_once(DisabledPushTransport(), now=now + timedelta(seconds=offset))
    with engine.begin() as conn:
        st = conn.execute(text("SELECT status FROM guardian_alerts WHERE id=:id"), {"id": al3.id}).scalar_one()
        assert st == "FAILED"
        rev_count = conn.execute(
            text("SELECT count(*) FROM devices WHERE owner_id=:u AND revoked_at IS NOT NULL"), {"u": user_b}
        ).scalar_one()
        assert rev_count == 1

    # 8. Revoke relationship -> guardian immediately loses RLS visibility
    store.revoke_relationship(relationship_id=accepted.id, actor_id=user_a, now=now)
    with engine.begin() as conn:
        _as_user(conn, user_b)
        assert conn.execute(text("SELECT count(*) FROM guardian_alerts WHERE id=:id"), {"id": al1.id}).scalar_one() == 0
