"""Backend tests for Task 09 awareness, scam checker, and privacy export/delete APIs."""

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
from app.main import create_app  # noqa: E402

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


def _headers(sub: str) -> dict[str, str]:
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
    return {"Authorization": f"Bearer {tok}"}


def test_awareness_multilingual_and_fallback() -> None:
    app = create_app(_make_settings(), load_default_engine=False)
    with TestClient(app) as client:
        en = client.get("/api/v1/awareness?locale=en-IN")
        hi = client.get("/api/v1/awareness?locale=hi-IN")
        mr = client.get("/api/v1/awareness?locale=mr-IN")
        fb = client.get("/api/v1/awareness?locale=fr-FR")
        assert en.status_code == 200 and len(en.json()) >= 4
        assert hi.status_code == 200 and len(hi.json()) >= 2
        assert mr.status_code == 200 and len(mr.json()) >= 2
        assert fb.status_code == 200 and fb.json() == en.json()


def test_scam_checker_detects_patterns_redacts_and_rejects_unauth_or_oversized() -> None:
    app = create_app(_make_settings(), load_default_engine=False)
    h = _headers(str(uuid.uuid4()))
    with TestClient(app) as client:
        # Unauth rejected
        assert client.post("/api/v1/scam/check", json={"content_type": "text", "content": "hi"}).status_code == 401
        # Oversized rejected (422)
        assert client.post("/api/v1/scam/check", json={"content_type": "text", "content": "x" * 4001}, headers=h).status_code == 422

        # Suspicious advance-fee + remote + urgent + VPA + URL + unsafe scheme
        res = client.post(
            "/api/v1/scam/check",
            json={
                "content_type": "text",
                "content": "URGENT! Won cashback prize. Install AnyDesk, enter UPI PIN at https://phish.test or pay a@okaxis javascript:alert(1)",
            },
            headers=h,
        )
        assert res.status_code == 200
        body = res.json()
        assert body["indicator_level"] == "STRONG_PATTERN"
        codes = {f["code"] for f in body["findings"]}
        assert "URGENCY_COERCION" in codes
        assert "ADVANCE_FEE_PRIZE_REFUND" in codes
        assert "REMOTE_TOOL_MENTION" in codes
        assert "CREDENTIAL_OR_PIN_REQUEST" in codes
        assert "a@okaxis" not in body["redacted_preview"]
        assert "https://phish.test" not in body["redacted_preview"]

        # Ordinary benign text -> LOW_PATTERN
        ok = client.post(
            "/api/v1/scam/check",
            json={"content_type": "text", "content": "Dinner split for Friday night"},
            headers=h,
        )
        assert ok.status_code == 200
        assert ok.json()["indicator_level"] == "LOW_PATTERN"


def test_privacy_export_and_delete_revokes_guardian_links_and_devices() -> None:
    app = create_app(_make_settings(), load_default_engine=False)
    user_a = str(uuid.uuid4())
    user_b = str(uuid.uuid4())
    with TestClient(app) as client:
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
        client.post(
            "/api/v1/devices/register",
            json={"platform": "android", "push_token": "ExponentPushToken[del-test-12345]"},
            headers=_headers(user_a),
        )

        exp = client.post("/api/v1/privacy/export", headers=_headers(user_a))
        assert exp.status_code == 200
        assert exp.json()["status"] == "COMPLETED"
        assert "1 guardian relationships" in exp.json()["note"]

        dl = client.post("/api/v1/privacy/delete", headers=_headers(user_a))
        assert dl.status_code == 200
        assert dl.json()["status"] == "PENDING_MANUAL_REVIEW"  # Honest about external auth purge!
        assert "Revoked 1 guardian link(s) and 1 device token(s)" in dl.json()["note"]
        assert app.state.guardian_store.active_tokens_for_user(uuid.UUID(user_a)) == []
