"""Backend contract, JWT auth, canonical hash, redaction & stub tests."""

from __future__ import annotations

import json
import sys
import uuid
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from pathlib import Path

import jwt
import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "services" / "backend"))

from app.canonical import (  # noqa: E402
    MAX_AMOUNT_PAISE,
    canonical_json_bytes,
    compute_draft_hash,
    idempotency_body_fingerprint,
    paise_to_inr_decimal,
    validate_amount_paise,
)
from app.config import Settings  # noqa: E402
from app.errors import redact_text  # noqa: E402
from app.main import create_app  # noqa: E402
from app.schemas.risk import RiskAssessRequest  # noqa: E402

TEST_SECRET = "local-unit-test-only-hs256-secret-key-32bytes"
TEST_ISSUER = "http://127.0.0.1:54321/auth/v1"
TEST_AUD = "authenticated"


def _make_settings(app_env: str = "test") -> Settings:
    return Settings(
        app_env=app_env,  # type: ignore[arg-type]
        supabase_jwt_issuer=TEST_ISSUER,
        supabase_jwt_audience=TEST_AUD,
        allow_local_hs256_auth=True,
        supabase_jwt_hs256_secret=TEST_SECRET,
    )


def _mint_jwt(
    *,
    sub: str | None = None,
    iss: str = TEST_ISSUER,
    aud: str = TEST_AUD,
    exp_delta_seconds: int = 300,
    secret: str = TEST_SECRET,
    alg: str = "HS256",
) -> str:
    payload = {
        "sub": sub or str(uuid.uuid4()),
        "iss": iss,
        "aud": aud,
        "role": "authenticated",
        "exp": int((datetime.now(UTC) + timedelta(seconds=exp_delta_seconds)).timestamp()),
    }
    if alg == "none":
        return jwt.encode(payload, None, algorithm="none")
    return jwt.encode(payload, secret, algorithm=alg)


def _valid_risk_payload() -> dict:
    return {
        "draft_id": str(uuid.uuid4()),
        "revision": 1,
        "draft_hash": "a" * 64,
        "schema_version": "1.0",
        "platform": "android",
        "amount_paise": 50025,
        "features": {
            "amount": 500.25,
            "amount_to_baseline_ratio": None,
            "is_new_receiver": None,
            "receiver_request_count": None,
            "payment_velocity_24h": 0,
            "payment_purpose": "unknown",
            "payment_source": "qr",
            "active_call": None,
            "call_duration_seconds": None,
            "recent_remote_app_install": None,
            "recent_remote_app_usage": None,
            "communication_app_switch_count": None,
            "unusual_session_time": None,
            "amount_entry_duration_ms": 4200,
            "amount_edit_count": 1,
            "receiver_edit_count": 0,
            "receiver_id_pasted": None,
            "session_duration_seconds": 18,
            "previous_warning_dismissals": 0,
            "history_count": 0,
        },
        "availability": {
            "active_call": {
                "availability": "permission_denied",
                "source": "android_telephony",
            },
            "amount_to_baseline_ratio": {
                "availability": "no_history",
                "source": "local_baseline",
            },
            "receiver_id_pasted": {
                "availability": "not_applicable",
                "source": "in_app",
            },
            "amount_entry_duration_ms": {
                "availability": "observed",
                "source": "in_app",
            },
        },
    }


def test_settings_reject_unsafe_production_hs256_and_http() -> None:
    with pytest.raises(ValidationError):
        Settings(
            app_env="production",
            allow_local_hs256_auth=True,
            supabase_jwt_hs256_secret=TEST_SECRET,
            supabase_jwt_issuer="https://example.supabase.co/auth/v1",
            supabase_jwks_url="https://example.supabase.co/auth/v1/.well-known/jwks.json",
        )
    with pytest.raises(ValidationError):
        Settings(
            app_env="production",
            allow_local_hs256_auth=False,
            supabase_jwt_issuer="http://insecure.local/auth/v1",
            supabase_jwks_url="https://example.supabase.co/auth/v1/.well-known/jwks.json",
        )


def test_canonical_hash_matches_golden_vectors() -> None:
    fixture = json.loads(
        (ROOT / "packages" / "contracts" / "fixtures" / "golden_draft_hash.json").read_text(
            encoding="utf-8"
        )
    )
    for vec in fixture["vectors"]:
        inp = vec["input"]
        actual_json = canonical_json_bytes(inp).decode("utf-8")
        assert actual_json == vec["expected_canonical_json"], vec["name"]
        h1 = compute_draft_hash(**inp)
        h2 = compute_draft_hash(**inp)
        assert len(h1) == 64
        assert h1 == h2


def test_money_bounds_and_exact_decimal() -> None:
    assert paise_to_inr_decimal(50025) == Decimal("500.25")
    assert validate_amount_paise(1) == 1
    assert validate_amount_paise(MAX_AMOUNT_PAISE) == MAX_AMOUNT_PAISE
    for bad in (0, -1, True, 1.5, MAX_AMOUNT_PAISE + 1):
        with pytest.raises(ValueError):
            validate_amount_paise(bad)  # type: ignore[arg-type]
    assert idempotency_body_fingerprint({"a": 1, "b": 2}) == idempotency_body_fingerprint(
        {"b": 2, "a": 1}
    )


def test_risk_schema_rejects_contradictions_and_forbidden_extras() -> None:
    good = _valid_risk_payload()
    parsed = RiskAssessRequest.model_validate(good)
    assert parsed.amount_paise == 50025

    # Mismatched amount vs amount_paise
    bad_amt = _valid_risk_payload()
    bad_amt["features"]["amount"] = 500.99
    with pytest.raises(ValidationError):
        RiskAssessRequest.model_validate(bad_amt)

    # Forbidden VPA field inside features
    bad_vpa = _valid_risk_payload()
    bad_vpa["features"]["vpa"] = "secret@example"
    with pytest.raises(ValidationError):
        RiskAssessRequest.model_validate(bad_vpa)

    # Forbidden scenario leakage field
    bad_scen = _valid_risk_payload()
    bad_scen["features"]["scenario"] = "live_coaching"
    with pytest.raises(ValidationError):
        RiskAssessRequest.model_validate(bad_scen)

    # Contradictory availability: permission_denied with non-null value
    bad_avail1 = _valid_risk_payload()
    bad_avail1["features"]["active_call"] = False
    with pytest.raises(ValidationError):
        RiskAssessRequest.model_validate(bad_avail1)

    # Contradictory availability: observed with null value
    bad_avail2 = _valid_risk_payload()
    bad_avail2["features"]["amount_entry_duration_ms"] = None
    with pytest.raises(ValidationError):
        RiskAssessRequest.model_validate(bad_avail2)

    # Unknown availability key
    bad_avail3 = _valid_risk_payload()
    bad_avail3["availability"]["receiver_risk_score"] = {
        "availability": "unsupported",
        "source": "none",
    }
    with pytest.raises(ValidationError):
        RiskAssessRequest.model_validate(bad_avail3)


def test_health_and_readiness_honest_no_model() -> None:
    app = create_app(_make_settings(), load_default_engine=False)
    client = TestClient(app)

    h = client.get("/health")
    assert h.status_code == 200
    assert h.json()["status"] == "ok"
    assert "X-Request-ID" in h.headers

    r = client.get("/ready")
    assert r.status_code == 503
    body = r.json()
    assert body["model_loaded"] is False
    assert body["mode"] == "RULES_ONLY_PENDING"

    cfg = client.get("/api/v1/risk/config")
    assert cfg.status_code == 200
    assert cfg.json()["model_ready"] is False
    assert cfg.json()["rules_ready"] is False


def test_jwt_validation_rejects_expired_wrong_iss_aud_sig_and_alg_none() -> None:
    app = create_app(_make_settings(), load_default_engine=False)
    client = TestClient(app)
    payload = _valid_risk_payload()

    # No header -> 401
    res = client.post("/api/v1/risk/assess", json=payload)
    assert res.status_code == 401
    assert res.json()["code"] == "UNAUTHENTICATED"

    # Expired -> 401
    res = client.post(
        "/api/v1/risk/assess",
        json=payload,
        headers={"Authorization": f"Bearer {_mint_jwt(exp_delta_seconds=-10)}"},
    )
    assert res.status_code == 401
    assert res.json()["code"] == "TOKEN_EXPIRED"

    # Wrong issuer -> 401
    res = client.post(
        "/api/v1/risk/assess",
        json=payload,
        headers={"Authorization": f"Bearer {_mint_jwt(iss='https://evil.example/auth')}"},
    )
    assert res.status_code == 401

    # Wrong audience -> 401
    res = client.post(
        "/api/v1/risk/assess",
        json=payload,
        headers={"Authorization": f"Bearer {_mint_jwt(aud='wrong')}"},
    )
    assert res.status_code == 401

    # Wrong signature -> 401
    res = client.post(
        "/api/v1/risk/assess",
        json=payload,
        headers={"Authorization": f"Bearer {_mint_jwt(secret='wrong-secret-key-not-matching-123456')}"},
    )
    assert res.status_code == 401

    # alg=none -> 401
    res = client.post(
        "/api/v1/risk/assess",
        json=payload,
        headers={"Authorization": f"Bearer {_mint_jwt(alg='none')}"},
    )
    assert res.status_code == 401

    # Valid JWT -> reaches honest 503 ENGINE_NOT_READY (never fake score)
    valid_token = _mint_jwt()
    res = client.post(
        "/api/v1/risk/assess",
        json=payload,
        headers={"Authorization": f"Bearer {valid_token}", "Idempotency-Key": "k-1"},
    )
    assert res.status_code == 503
    assert res.json()["code"] == "ENGINE_NOT_READY"


def test_guardian_and_privacy_stubs_return_honest_501() -> None:
    app = create_app(_make_settings())
    client = TestClient(app)
    headers = {"Authorization": f"Bearer {_mint_jwt()}"}

    # Task 08 guardians endpoint requires JWT (401 unauthenticated, 200 authenticated)
    assert client.get("/api/v1/guardians").status_code == 401
    assert client.get("/api/v1/guardians", headers=headers).status_code == 200
    # Task 09 safety/awareness/privacy routes now active (no 501 stubs remaining)
    assert client.get("/api/v1/awareness").status_code == 200
    assert client.post("/api/v1/privacy/export", headers=headers).status_code == 200
    assert client.post("/api/v1/privacy/delete", headers=headers).status_code == 200
    assert client.post("/api/v1/privacy/export").status_code == 401


def test_log_redaction_strips_jwt_vpa_and_upi_uri() -> None:
    raw = "Authorization Bearer abc.def.ghi paid user.name@okaxis via upi://pay?pa=x%40y&am=10.00"
    red = redact_text(raw)
    assert "abc.def.ghi" not in red
    assert "user.name@okaxis" not in red
    assert "x%40y" not in red
    assert "[REDACTED_TOKEN]" in red
    assert "[REDACTED_VPA]" in red
