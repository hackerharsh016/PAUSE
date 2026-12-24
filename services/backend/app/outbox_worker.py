"""Notification outbox processor with bounded exponential backoff & generic push payloads (Task 08).

- Default transport is `DisabledPushTransport` (NEVER fakes real push delivery).
- `LocalMockPushTransport` is strictly for automated unit tests / explicitly labelled local demos.
- Never includes amount, VPA, URI, or reason codes in lock-screen push payloads.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Protocol

from app.guardian_store import GuardianDomainStore


@dataclass(frozen=True)
class PushSendResult:
    ok: bool
    ticket_id: str | None = None
    receipt_status: str | None = None  # "ok" | "invalid_token" | "transient_error" | "disabled"
    error: str | None = None


class PushTransport(Protocol):
    def send_generic(self, *, token: str, title: str, body: str, alert_id: str) -> PushSendResult: ...


class DisabledPushTransport:
    """Honest default when real Expo push credentials/devices are not configured."""

    def send_generic(self, *, token: str, title: str, body: str, alert_id: str) -> PushSendResult:
        _ = (token, title, body, alert_id)
        return PushSendResult(ok=False, receipt_status="disabled", error="push_credentials_not_configured")


class LocalMockPushTransport:
    """Test-only mock transport capturing generic lock-screen payloads (never real delivery)."""

    def __init__(self, *, mode: str = "ok") -> None:
        self.mode = mode
        self.sent_payloads: list[dict[str, str]] = []

    def send_generic(self, *, token: str, title: str, body: str, alert_id: str) -> PushSendResult:
        if self.mode == "invalid_token":
            return PushSendResult(ok=False, receipt_status="invalid_token", error="DeviceNotRegistered")
        if self.mode == "transient_error":
            return PushSendResult(ok=False, receipt_status="transient_error", error="upstream_503")
        self.sent_payloads.append({"title": title, "body": body, "alert_id": alert_id})
        return PushSendResult(ok=True, ticket_id=f"mock-ticket-{len(self.sent_payloads)}", receipt_status="ok")


def process_outbox_once(
    store: GuardianDomainStore,
    transport: PushTransport | None = None,
    *,
    now: datetime | None = None,
    base_backoff_seconds: int = 15,
) -> dict[str, int]:
    """Process due QUEUED outbox items once with bounded exponential backoff."""
    tx = transport or DisabledPushTransport()
    ts = now or datetime.now(UTC)
    counts = {"submitted": 0, "receipt_accepted": 0, "retried": 0, "failed": 0, "expired": 0}

    with store._lock:
        due = [
            ob
            for ob in store.outbox.values()
            if ob.status == "QUEUED" and ob.next_attempt_at <= ts
        ]

    for ob in due:
        alert = store.alerts.get(ob.alert_id)
        if alert is None or alert.cancelled or alert.expires_at <= ts:
            ob.status = "EXPIRED"
            if alert is not None and alert.delivery_status == "QUEUED":
                alert.delivery_status = "EXPIRED"
            counts["expired"] += 1
            continue

        tokens = store.active_tokens_for_user(ob.recipient_user_id, now=ts)
        if not tokens:
            ob.attempt_count += 1
            ob.last_error = "no_active_device_token"
            if ob.attempt_count >= ob.max_attempts:
                ob.status = "FAILED"
                alert.delivery_status = "FAILED"
                counts["failed"] += 1
            else:
                ob.next_attempt_at = ts + timedelta(seconds=base_backoff_seconds * (2 ** (ob.attempt_count - 1)))
                counts["retried"] += 1
            continue

        any_ok = False
        for tok in tokens:
            res = tx.send_generic(
                token=tok,
                title=ob.generic_title,
                body=ob.generic_body,
                alert_id=str(ob.alert_id),
            )
            if res.ok:
                any_ok = True
                ob.provider_ticket_id = res.ticket_id
                if res.receipt_status == "ok":
                    ob.status = "RECEIPT_ACCEPTED"
                    alert.delivery_status = "RECEIPT_ACCEPTED"
                    counts["receipt_accepted"] += 1
                else:
                    ob.status = "SUBMITTED"
                    alert.delivery_status = "SUBMITTED"
                    counts["submitted"] += 1
            elif res.receipt_status == "invalid_token":
                store.disable_invalid_token(tok)
                ob.last_error = res.error
            else:
                ob.last_error = res.error

        if not any_ok:
            ob.attempt_count += 1
            if ob.attempt_count >= ob.max_attempts:
                ob.status = "FAILED"
                alert.delivery_status = "FAILED"
                counts["failed"] += 1
            else:
                ob.next_attempt_at = ts + timedelta(seconds=base_backoff_seconds * (2 ** (ob.attempt_count - 1)))
                counts["retried"] += 1

    return counts
