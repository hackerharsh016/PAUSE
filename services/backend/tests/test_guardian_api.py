"""Comprehensive A/B/C multi-identity tests for Task 08 guardian APIs & outbox worker."""

from __future__ import annotations

import sys
import uuid
from datetime import UTC, datetime, timedelta
from pathlib import Path

import jwt
from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "services" / "backend"))

from app.config import Settings  # noqa: E402
from app.guardian_store import sanitize_advisory_note  # noqa: E402
from app.main import create_app  # noqa: E402
from app.outbox_worker import (  # noqa: E402
    DisabledPushTransport,
    LocalMockPushTransport,
    process_outbox_once,
)

TEST_SECRET = "local-unit-test-only-hs256-secret-key-32bytes"
TEST_ISSUER = "http://127.0.0.1:54321/auth/v1"
TEST_AUD = "authenticated"


def _make_settings() -> Settings:
    return Settings(
        app_env="test",
        supabase_jwt_issuer=TEST_ISSUER,
        supabase_jwt_audience=TEST_AUD,
        allow_local_hs256_auth=True,
        supabase_jwt_hs256_secret=TEST_SECRET,
    )


def _headers(sub: str, idem: str | None = None) -> dict[str, str]:
    tok = jwt.encode(
        {
            "sub": sub,
            "iss": TEST_ISSUER,
            "aud": TEST_AUD,
            "role": "authenticated",
            "exp": int((datetime.now(UTC) + timedelta(seconds=300)).timestamp()),
        },
        TEST_SECRET,
        algorithm="HS256",
    )
    h = {"Authorization": f"Bearer {tok}"}
    if idem:
        h["Idempotency-Key"] = idem
    return h


def _strong_assess_payload(draft_id: str | None = None, revision: int = 1) -> dict:
    return {
        "draft_id": draft_id or str(uuid.uuid4()),
        "revision": revision,
        "draft_hash": "d" * 64,
        "schema_version": "1.0",
        "platform": "android",
        "amount_paise": 8000000,
        "features": {
            "amount": 80000.0,
            "amount_to_baseline_ratio": 12.0,
            "is_new_receiver": True,
            "receiver_request_count": 0,
            "payment_velocity_24h": 4,
            "payment_purpose": "unknown",
            "payment_source": "upi_id",
            "active_call": True,
            "call_duration_seconds": 600,
            "recent_remote_app_install": False,
            "recent_remote_app_usage": True,
            "communication_app_switch_count": 5,
            "unusual_session_time": True,
            "amount_entry_duration_ms": 15000,
            "amount_edit_count": 3,
            "receiver_edit_count": 1,
            "receiver_id_pasted": True,
            "session_duration_seconds": 95,
            "previous_warning_dismissals": 1,
            "history_count": 24,
        },
        "availability": {
            "active_call": {"availability": "observed", "source": "android_telephony"},
            "recent_remote_app_usage": {"availability": "observed", "source": "android_usage_stats"},
        },
    }


def test_invite_accept_self_duplicate_reuse_expiry_and_revoke_abc() -> None:
    app = create_app(_make_settings())
    user_a = str(uuid.uuid4())
    user_b = str(uuid.uuid4())
    user_c = str(uuid.uuid4())

    with TestClient(app) as client:
        # Unauthenticated rejected
        assert client.get("/api/v1/guardians").status_code == 401

        # A invites B
        inv = client.post(
            "/api/v1/guardians/invite",
            json={"intended_contact_hint": "+919876543210", "display_label": "Aai", "expires_in_hours": 48},
            headers=_headers(user_a),
        )
        assert inv.status_code == 200
        ib = inv.json()
        token = ib["invitation_token_once"]
        assert token and len(token) >= 16
        rel_id = ib["relationship_id"]

        # Raw token NEVER stored inside store
        store = app.state.guardian_store
        assert store.relationships[uuid.UUID(rel_id)].token_hash != token

        # Duplicate active/pending invite blocked
        dup = client.post(
            "/api/v1/guardians/invite",
            json={"intended_contact_hint": "+919876543210", "display_label": "Aai", "expires_in_hours": 48},
            headers=_headers(user_a),
        )
        assert dup.status_code == 409

        # Self-invite blocked
        self_acc = client.post(
            "/api/v1/guardians/accept",
            json={"invitation_token": token},
            headers=_headers(user_a),
        )
        assert self_acc.status_code == 409
        assert self_acc.json()["code"] == "SELF_INVITE"

        # B accepts
        acc = client.post(
            "/api/v1/guardians/accept",
            json={"invitation_token": token},
            headers=_headers(user_b),
        )
        assert acc.status_code == 200
        assert acc.json()["status"] == "accepted"

        # Token replay rejected (token burned)
        replay = client.post(
            "/api/v1/guardians/accept",
            json={"invitation_token": token},
            headers=_headers(user_c),
        )
        assert replay.status_code in (404, 409)

        # C cannot see A/B relationship
        c_list = client.get("/api/v1/guardians", headers=_headers(user_c))
        assert c_list.status_code == 200
        assert c_list.json() == []

        # C cannot revoke A/B relationship
        assert client.delete(f"/api/v1/guardians/{rel_id}", headers=_headers(user_c)).status_code == 403

        # A revokes -> status revoked
        rev = client.delete(f"/api/v1/guardians/{rel_id}", headers=_headers(user_a))
        assert rev.status_code == 200
        assert rev.json()["status"] == "revoked"


def test_alert_dedup_policy_fields_outbox_generic_payload_and_response() -> None:
    app = create_app(_make_settings())
    user_a = str(uuid.uuid4())
    user_b = str(uuid.uuid4())
    user_c = str(uuid.uuid4())

    with TestClient(app) as client:
        # Setup A <-> B
        inv = client.post(
            "/api/v1/guardians/invite",
            json={"intended_contact_hint": "b@example.com", "display_label": "Parent"},
            headers=_headers(user_a),
        ).json()
        client.post(
            "/api/v1/guardians/accept",
            json={"invitation_token": inv["invitation_token_once"]},
            headers=_headers(user_b),
        )

        # Policy enabled, share_amount=True, share_masked_receiver=False, share_reason_codes=True
        pol = client.put(
            "/api/v1/guardians/policy",
            json={
                "enabled": True,
                "threshold_paise": 5000000,
                "notify_levels": ["HIGH"],
                "timeout_seconds": 300,
                "share_amount": True,
                "share_masked_receiver": False,
                "share_reason_codes": True,
            },
            headers=_headers(user_a),
        )
        assert pol.status_code == 200
        assert pol.json()["version"] == 1

        # B registers a push device
        dev = client.post(
            "/api/v1/devices/register",
            json={"platform": "android", "push_token": "ExponentPushToken[test-token-123456]"},
            headers=_headers(user_b),
        )
        assert dev.status_code == 200

        # A creates two different assessments for the SAME draft_id + revision
        shared_draft_id = str(uuid.uuid4())
        a1 = client.post(
            "/api/v1/risk/assess",
            json=_strong_assess_payload(draft_id=shared_draft_id, revision=1),
            headers=_headers(user_a),
        ).json()
        a2 = client.post(
            "/api/v1/risk/assess",
            json=_strong_assess_payload(draft_id=shared_draft_id, revision=1),
            headers=_headers(user_a),
        ).json()
        assert a1["assessment_id"] != a2["assessment_id"]

        # Alert deduped even with different assessment_id!
        al1 = client.post(
            "/api/v1/guardian-alerts",
            json={"assessment_id": a1["assessment_id"], "draft_revision": 1},
            headers=_headers(user_a),
        )
        al2 = client.post(
            "/api/v1/guardian-alerts",
            json={"assessment_id": a2["assessment_id"], "draft_revision": 1},
            headers=_headers(user_a),
        )
        assert al1.status_code == 200
        assert al2.status_code == 200
        assert al1.json()["alert_id"] == al2.json()["alert_id"]
        assert al1.json()["amount_paise"] == 8000000
        assert al1.json()["masked_receiver"] is None  # Respects policy!

        alert_id = al1.json()["alert_id"]

        # Third-party C denied
        assert client.get(f"/api/v1/guardian-alerts/{alert_id}", headers=_headers(user_c)).status_code == 403

        # Outbox emits STRICTLY generic payload (zero amount, VPA, or reason codes!)
        mock_tx = LocalMockPushTransport(mode="ok")
        counts = process_outbox_once(app.state.guardian_store, mock_tx)
        assert counts["receipt_accepted"] == 1
        pushed = mock_tx.sent_payloads[0]
        assert "80000" not in pushed["title"] and "80000" not in pushed["body"]
        assert "ACTIVE_CALL" not in pushed["body"]
        assert pushed["alert_id"] == alert_id

        # B opens alert -> transitions RECEIPT_ACCEPTED -> DEVICE_ACKNOWLEDGED
        fetched = client.get(f"/api/v1/guardian-alerts/{alert_id}", headers=_headers(user_b))
        assert fetched.status_code == 200
        assert fetched.json()["delivery_status"] == "DEVICE_ACKNOWLEDGED"

        # B responds with idempotency + sanitized note
        r1 = client.post(
            f"/api/v1/guardian-alerts/{alert_id}/response",
            json={"advice": "RECOMMEND_CANCEL", "note": "Check https://evil.test or pay a@okaxis"},
            headers=_headers(user_b, idem="resp-1"),
        )
        assert r1.status_code == 200
        assert r1.json()["advice"] == "RECOMMEND_CANCEL"

        # Idempotent replay returns identical result
        r2 = client.post(
            f"/api/v1/guardian-alerts/{alert_id}/response",
            json={"advice": "RECOMMEND_CANCEL", "note": "Check https://evil.test or pay a@okaxis"},
            headers=_headers(user_b, idem="resp-1"),
        )
        assert r2.status_code == 200
        assert r2.json() == r1.json()

        # Different payload with same idempotency key -> 409 CONFLICT
        r3 = client.post(
            f"/api/v1/guardian-alerts/{alert_id}/response",
            json={"advice": "LOOKS_OKAY_AFTER_VERIFICATION"},
            headers=_headers(user_b, idem="resp-1"),
        )
        assert r3.status_code == 409

        # Second distinct response -> 409 ALREADY_RESPONDED
        r4 = client.post(
            f"/api/v1/guardian-alerts/{alert_id}/response",
            json={"advice": "LOOKS_OKAY_AFTER_VERIFICATION"},
            headers=_headers(user_b, idem="resp-2"),
        )
        assert r4.status_code == 409

        # Inbox contains deduped notification for both A & B
        inbox_a = client.get("/api/v1/notifications", headers=_headers(user_a)).json()
        inbox_b = client.get("/api/v1/notifications", headers=_headers(user_b)).json()
        assert len(inbox_a) == 2  # accepted + advice received
        assert len(inbox_b) == 1  # safety review requested

        # Sanitization strips links & VPAs
        assert sanitize_advisory_note("Call me https://x.y foo@okaxis\x00") == "Call me [link removed] [id removed]"


def test_outbox_invalid_token_disable_and_retry_exhaustion() -> None:
    app = create_app(_make_settings())
    user_a = str(uuid.uuid4())
    user_b = str(uuid.uuid4())

    with TestClient(app) as client:
        inv = client.post(
            "/api/v1/guardians/invite",
            json={"intended_contact_hint": "g2@example.com", "display_label": "Sibling"},
            headers=_headers(user_a),
        ).json()
        client.post(
            "/api/v1/guardians/accept",
            json={"invitation_token": inv["invitation_token_once"]},
            headers=_headers(user_b),
        )
        client.put(
            "/api/v1/guardians/policy",
            json={"enabled": True, "notify_levels": ["HIGH"], "timeout_seconds": 300},
            headers=_headers(user_a),
        )
        client.post(
            "/api/v1/devices/register",
            json={"platform": "android", "push_token": "ExponentPushToken[bad-token-123456]"},
            headers=_headers(user_b),
        )
        a = client.post(
            "/api/v1/risk/assess",
            json=_strong_assess_payload(),
            headers=_headers(user_a),
        ).json()
        client.post(
            "/api/v1/guardian-alerts",
            json={"assessment_id": a["assessment_id"], "draft_revision": 1},
            headers=_headers(user_a),
        )

        # Invalid token auto-disabled on first attempt
        store = app.state.guardian_store
        process_outbox_once(store, LocalMockPushTransport(mode="invalid_token"))
        assert store.active_tokens_for_user(uuid.UUID(user_b)) == []

        # Default DisabledPushTransport / no active token exhausts retries inside 300s window -> FAILED
        now = datetime.now(UTC)
        for offset_sec in (20, 60, 140, 220):
            process_outbox_once(store, DisabledPushTransport(), now=now + timedelta(seconds=offset_sec))
        ob = next(iter(store.outbox.values()))
        assert ob.status == "FAILED"
