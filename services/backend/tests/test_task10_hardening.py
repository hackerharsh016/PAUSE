"""Task 10 hardening & latency verification tests."""

from __future__ import annotations

import math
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


def _settings() -> Settings:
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


def _high_payload() -> dict:
    return {
        "draft_id": str(uuid.uuid4()),
        "revision": 1,
        "draft_hash": "e" * 64,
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


def test_guardian_alert_masked_receiver_and_idempotency_conflict() -> None:
    app = create_app(_settings())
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
        client.put(
            "/api/v1/guardians/policy",
            json={"enabled": True, "notify_levels": ["HIGH"], "timeout_seconds": 300},
            headers=_headers(user_a),
        )

        assess = client.post("/api/v1/risk/assess", json=_high_payload(), headers=_headers(user_a)).json()
        r1 = client.post(
            "/api/v1/guardian-alerts",
            json={
                "assessment_id": assess["assessment_id"],
                "draft_revision": 1,
                "masked_receiver": "ro***@okaxis",
            },
            headers=_headers(user_a, idem="alert-key-1"),
        )
        assert r1.status_code == 200
        assert r1.json()["masked_receiver"] == "ro***@okaxis"

        # Same idempotency key with conflicting masked_receiver -> 409 CONFLICT
        r2 = client.post(
            "/api/v1/guardian-alerts",
            json={
                "assessment_id": assess["assessment_id"],
                "draft_revision": 1,
                "masked_receiver": "other@okaxis",
            },
            headers=_headers(user_a, idem="alert-key-1"),
        )
        assert r2.status_code == 409
        assert r2.json()["code"] == "IDEMPOTENCY_CONFLICT"


def test_warm_risk_assess_p50_p95_benchmark_under_1500ms() -> None:
    app = create_app(_settings())
    headers = _headers(str(uuid.uuid4()))
    payload = _high_payload()
    with TestClient(app) as client:
        for _ in range(5):
            assert client.post("/api/v1/risk/assess", json=payload, headers=headers).status_code == 200
        samples: list[float] = []
        for _ in range(50):
            t0 = time.perf_counter()
            resp = client.post("/api/v1/risk/assess", json=payload, headers=headers)
            samples.append((time.perf_counter() - t0) * 1000.0)
            assert resp.status_code == 200
        samples.sort()
        p50 = samples[len(samples) // 2]
        idx = 0.95 * (len(samples) - 1)
        p95 = samples[math.floor(idx)] + (samples[math.ceil(idx)] - samples[math.floor(idx)]) * (idx - math.floor(idx))
        assert p50 < 500.0
        assert p95 < 1500.0


def test_mobile_20_feature_cold_start_payload_and_profile_sync() -> None:
    app = create_app(_settings())
    user_id = str(uuid.uuid4())
    headers = _headers(user_id, idem="mobile-20-cold")
    ts = "2026-12-24T12:00:00Z"

    for purpose_val in (None, "unknown"):
        payload = {
            "draft_id": str(uuid.uuid4()),
            "revision": 2,
            "draft_hash": "d" * 64,
            "schema_version": "1.0",
            "platform": "android",
            "amount_paise": 50000,
            "features": {
                "amount": 500.0,
                "amount_to_baseline_ratio": None,
                "is_new_receiver": None,
                "receiver_request_count": None,
                "payment_velocity_24h": 0,
                "payment_purpose": purpose_val,
                "payment_source": "upi_id",
                "active_call": False,
                "call_duration_seconds": 0,
                "recent_remote_app_install": False,
                "recent_remote_app_usage": False,
                "communication_app_switch_count": 0,
                "unusual_session_time": None,
                "amount_entry_duration_ms": 4200,
                "amount_edit_count": 1,
                "receiver_edit_count": 0,
                "receiver_id_pasted": False,
                "session_duration_seconds": 15,
                "previous_warning_dismissals": 0,
                "history_count": 0,
            },
            "availability": {
                "amount": {"availability": "observed", "source": "draft", "observed_at": ts},
                "amount_to_baseline_ratio": {"availability": "no_history", "source": "local_baseline", "observed_at": ts},
                "is_new_receiver": {"availability": "no_history", "source": "local_history", "observed_at": ts},
                "receiver_request_count": {"availability": "no_history", "source": "local_history", "observed_at": ts},
                "payment_velocity_24h": {"availability": "derived", "source": "local_history", "observed_at": ts},
                "payment_purpose": {"availability": "not_applicable", "source": "pre_question", "observed_at": ts},
                "payment_source": {"availability": "observed", "source": "draft", "observed_at": ts},
                "active_call": {"availability": "observed", "source": "android_telephony", "observed_at": ts},
                "call_duration_seconds": {"availability": "observed", "source": "android_telephony", "observed_at": ts},
                "recent_remote_app_install": {"availability": "observed", "source": "android_package_manager", "observed_at": ts},
                "recent_remote_app_usage": {"availability": "observed", "source": "android_usage_stats", "observed_at": ts},
                "communication_app_switch_count": {"availability": "observed", "source": "android_usage_stats", "observed_at": ts},
                "unusual_session_time": {"availability": "no_history", "source": "local_baseline", "observed_at": ts},
                "amount_entry_duration_ms": {"availability": "observed", "source": "in_app", "observed_at": ts},
                "amount_edit_count": {"availability": "observed", "source": "in_app", "observed_at": ts},
                "receiver_edit_count": {"availability": "observed", "source": "in_app", "observed_at": ts},
                "receiver_id_pasted": {"availability": "observed", "source": "in_app", "observed_at": ts},
                "session_duration_seconds": {"availability": "observed", "source": "in_app", "observed_at": ts},
                "previous_warning_dismissals": {"availability": "derived", "source": "local_history", "observed_at": ts},
                "history_count": {"availability": "derived", "source": "local_history", "observed_at": ts},
            },
        }
        with TestClient(app) as client:
            resp = client.post(
                "/api/v1/risk/assess",
                json=payload,
                headers=_headers(user_id, idem=f"mobile-20-{purpose_val}"),
            )
            assert resp.status_code == 200
            body = resp.json()
            assert body["mode"] == "ONLINE_HYBRID"
            assert body["model_version"] == "1.0.0-synthetic-v1"

            prof = client.post(
                "/api/v1/profile/sync",
                json={"locale": "hi"},
                headers=_headers(user_id),
            )
            assert prof.status_code == 200
            assert prof.json()["user_id"] == user_id
            assert prof.json()["locale"] == "hi-IN"
    _ = headers
