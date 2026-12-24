"""End-to-end FastAPI tests for Task 06 hybrid risk endpoints & RULES_ONLY fallback."""

from __future__ import annotations

import math
import shutil
import sys
import time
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
ARTIFACTS_DIR = ROOT / "ml" / "artifacts"


def _make_settings(**overrides: object) -> Settings:
    base = {
        "app_env": "test",
        "supabase_jwt_issuer": TEST_ISSUER,
        "supabase_jwt_audience": TEST_AUD,
        "allow_local_hs256_auth": True,
        "supabase_jwt_hs256_secret": TEST_SECRET,
    }
    base.update(overrides)
    return Settings(**base)  # type: ignore[arg-type]


def _mint_jwt(sub: str | None = None) -> str:
    payload = {
        "sub": sub or str(uuid.uuid4()),
        "iss": TEST_ISSUER,
        "aud": TEST_AUD,
        "role": "authenticated",
        "exp": int((datetime.now(UTC) + timedelta(seconds=300)).timestamp()),
    }
    return jwt.encode(payload, TEST_SECRET, algorithm="HS256")


def _sample_payload(*, amount_paise: int = 8000000, strong: bool = False) -> dict:
    return {
        "draft_id": str(uuid.uuid4()),
        "revision": 1,
        "draft_hash": "c" * 64,
        "schema_version": "1.0",
        "platform": "android",
        "amount_paise": amount_paise,
        "features": {
            "amount": amount_paise / 100.0,
            "amount_to_baseline_ratio": 12.0 if strong else 1.2,
            "is_new_receiver": strong,
            "receiver_request_count": 0 if strong else 5,
            "payment_velocity_24h": 4 if strong else 1,
            "payment_purpose": "unknown",
            "payment_source": "upi_id" if strong else "qr",
            "active_call": strong,
            "call_duration_seconds": 600 if strong else 0,
            "recent_remote_app_install": False,
            "recent_remote_app_usage": strong,
            "communication_app_switch_count": 5 if strong else 0,
            "unusual_session_time": strong,
            "amount_entry_duration_ms": 15000 if strong else 3000,
            "amount_edit_count": 3 if strong else 0,
            "receiver_edit_count": 1 if strong else 0,
            "receiver_id_pasted": strong if strong else None,
            "session_duration_seconds": 95 if strong else 12,
            "previous_warning_dismissals": 1 if strong else 0,
            "history_count": 24,
        },
        "availability": {
            "active_call": {"availability": "observed", "source": "android_telephony"},
            "recent_remote_app_usage": {"availability": "observed", "source": "android_usage_stats"},
        },
    }


def test_ready_config_and_online_hybrid_assess() -> None:
    app = create_app(_make_settings())
    with TestClient(app) as client:
        ready = client.get("/ready")
        assert ready.status_code == 200
        rb = ready.json()
        assert rb["model_loaded"] is True
        assert rb["mode"] == "ONLINE_HYBRID"
        assert rb["model_version"] is not None
        assert rb["policy_version"] is not None

        cfg = client.get("/api/v1/risk/config")
        assert cfg.status_code == 200
        cb = cfg.json()
        assert cb["rules_ready"] is True
        assert cb["model_ready"] is True
        assert cb["config_checksum"] and len(cb["config_checksum"]) == 64

        headers = {"Authorization": f"Bearer {_mint_jwt()}", "Idempotency-Key": "assess-strong-1"}
        payload = _sample_payload(strong=True)
        res = client.post("/api/v1/risk/assess", json=payload, headers=headers)
        assert res.status_code == 200
        body = res.json()
        assert body["mode"] == "ONLINE_HYBRID"
        assert body["model_version"] == rb["model_version"]
        assert body["draft_id"] == payload["draft_id"]
        assert body["revision"] == payload["revision"]
        assert body["draft_hash"] == payload["draft_hash"]
        assert body["risk_level"] == "HIGH"
        assert body["intervention"]["action"] == "COOLING_OFF"
        assert body["intervention"]["duration_seconds"] == 300
        assert body["intervention"]["guardian_eligible"] is True
        assert datetime.fromisoformat(body["expires_at"]) > datetime.now(UTC)

        # Idempotent replay returns identical assessment_id
        res2 = client.post("/api/v1/risk/assess", json=payload, headers=headers)
        assert res2.status_code == 200
        assert res2.json()["assessment_id"] == body["assessment_id"]

        # Same key + modified payload -> 409 CONFLICT
        conflict_payload = _sample_payload(amount_paise=50000, strong=False)
        conflict_payload["draft_id"] = payload["draft_id"]
        res3 = client.post("/api/v1/risk/assess", json=conflict_payload, headers=headers)
        assert res3.status_code == 409
        assert res3.json()["code"] == "IDEMPOTENCY_CONFLICT"

        # Oversized Idempotency-Key -> 400
        res4 = client.post(
            "/api/v1/risk/assess",
            json=payload,
            headers={"Authorization": headers["Authorization"], "Idempotency-Key": "x" * 129},
        )
        assert res4.status_code == 400
        assert res4.json()["code"] == "INVALID_IDEMPOTENCY_KEY"


def test_tampered_model_serves_honest_rules_only_fallback(tmp_path: Path) -> None:
    for f in ("pause_model_v1.joblib", "sha256_manifest.json", "model_metadata.json"):
        shutil.copy2(ARTIFACTS_DIR / f, tmp_path / f)
    p = tmp_path / "pause_model_v1.joblib"
    buf = bytearray(p.read_bytes())
    buf[10] ^= 0xAA
    p.write_bytes(bytes(buf))

    app = create_app(_make_settings(model_artifact_path=str(tmp_path)))
    with TestClient(app) as client:
        ready = client.get("/ready")
        assert ready.status_code == 503
        rb = ready.json()
        assert rb["model_loaded"] is False
        assert rb["mode"] == "RULES_ONLY"
        assert any("checksum_mismatch" in note for note in rb["notes"])

        headers = {"Authorization": f"Bearer {_mint_jwt()}"}
        res = client.post("/api/v1/risk/assess", json=_sample_payload(strong=True), headers=headers)
        assert res.status_code == 200
        body = res.json()
        assert body["mode"] == "RULES_ONLY"
        assert body["model_version"] is None
        assert body["risk_level"] == "HIGH"


def test_reassess_applies_purpose_answer_and_checks_ownership() -> None:
    app = create_app(_make_settings())
    user_a = str(uuid.uuid4())
    user_b = str(uuid.uuid4())
    headers_a = {"Authorization": f"Bearer {_mint_jwt(sub=user_a)}"}
    headers_b = {"Authorization": f"Bearer {_mint_jwt(sub=user_b)}"}

    with TestClient(app) as client:
        base_payload = _sample_payload(amount_paise=499900, strong=False)
        base_payload["features"]["is_new_receiver"] = True
        base_payload["features"]["amount_to_baseline_ratio"] = 3.5
        base_payload["features"]["payment_source"] = "shared_link"
        first = client.post("/api/v1/risk/assess", json=base_payload, headers=headers_a)
        assert first.status_code == 200
        first_body = first.json()

        re_payload = {
            **base_payload,
            "prior_assessment_id": first_body["assessment_id"],
            "purpose_answer": "prize_refund",
        }
        second = client.post("/api/v1/risk/reassess", json=re_payload, headers=headers_a)
        assert second.status_code == 200
        sb = second.json()
        assert sb["risk_score"] >= first_body["risk_score"]
        assert sb["risk_level"] == "HIGH"
        purpose_ev = [e for e in sb["evidence"] if e["code"] == "PURPOSE_ADVANCE_FEE"]
        assert len(purpose_ev) == 1
        assert purpose_ev[0]["source"] == "user_answer"

        # Another user cannot reassess user_a's prior assessment
        forbidden = client.post("/api/v1/risk/reassess", json=re_payload, headers=headers_b)
        assert forbidden.status_code == 403
        assert forbidden.json()["code"] == "FORBIDDEN"

        # Mismatched draft_id for same user -> 409 DRAFT_MISMATCH
        wrong_draft = {**re_payload, "draft_id": str(uuid.uuid4())}
        mismatch = client.post("/api/v1/risk/reassess", json=wrong_draft, headers=headers_a)
        assert mismatch.status_code == 409
        assert mismatch.json()["code"] == "DRAFT_MISMATCH"


def test_forbidden_extra_fields_and_unauthenticated_rejected() -> None:
    app = create_app(_make_settings())
    with TestClient(app) as client:
        payload = _sample_payload()
        assert client.post("/api/v1/risk/assess", json=payload).status_code == 401

        bad = _sample_payload()
        bad["features"]["vpa"] = "scammer@example"
        res = client.post(
            "/api/v1/risk/assess",
            json=bad,
            headers={"Authorization": f"Bearer {_mint_jwt()}"},
        )
        assert res.status_code == 422


def test_warm_risk_assess_latency_smoke() -> None:
    app = create_app(_make_settings())
    headers = {"Authorization": f"Bearer {_mint_jwt()}"}
    payload = _sample_payload(strong=False)
    with TestClient(app) as client:
        for _ in range(3):
            assert client.post("/api/v1/risk/assess", json=payload, headers=headers).status_code == 200
        timings_ms: list[float] = []
        for _ in range(30):
            t0 = time.perf_counter()
            r = client.post("/api/v1/risk/assess", json=payload, headers=headers)
            timings_ms.append((time.perf_counter() - t0) * 1000.0)
            assert r.status_code == 200
        timings_ms.sort()
        idx = 0.95 * (len(timings_ms) - 1)
        lo = math.floor(idx)
        hi = math.ceil(idx)
        p95 = timings_ms[lo] + (timings_ms[hi] - timings_ms[lo]) * (idx - lo)
        assert p95 < 1500.0
