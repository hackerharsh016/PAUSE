"""Thread-safe bounded Guardian network, notification outbox & device store (Task 08).

Security & privacy invariants:
- Stores ONLY SHA-256 hash of opaque random invitation tokens (never raw token, never logged).
- Prevents self-invite, duplicate active relationship, expired invite, and token replay.
- Enforces sender/guardian/third-party authorization strictly (A/B/C isolation).
- Unique alert constraint on (sender_id, draft_id, draft_revision, relationship_id, policy_version)
  even when reassessment generates a new assessment_id.
- Shares ONLY policy-consented summary (amount_paise, masked_receiver, reason_codes).
  Never stores or returns raw VPA, URI, PIN, or bank details.
- Push outbox emits generic text + opaque alert_id ONLY (no amount/VPA/reasons on lock screen).
- Bounded exponential backoff retry with explicit terminal FAILED/EXPIRED states and invalid-token disable.
- Mirrors existing Task 02 Alembic schema (`0001_initial_schema_rls.py`) — zero schema duplication.
"""

from __future__ import annotations

import hashlib
import re
import secrets
import threading
import uuid
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from typing import Any

from app.errors import PauseApiError

_CONTROL_RE = re.compile(r"[\x00-\x1f\x7f]")
_VPA_RE = re.compile(r"[a-zA-Z0-9._-]{1,}@[a-zA-Z0-9.-]{2,}")
_URL_RE = re.compile(r"https?://\S+", re.IGNORECASE)


def _hash_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def sanitize_advisory_note(note: str | None) -> str | None:
    if note is None:
        return None
    cleaned = _CONTROL_RE.sub(" ", note).strip()
    cleaned = _URL_RE.sub("[link removed]", cleaned)
    cleaned = _VPA_RE.sub("[id removed]", cleaned)
    cleaned = cleaned[:200].strip()
    return cleaned or None


@dataclass
class RelationshipRecord:
    id: uuid.UUID
    sender_id: uuid.UUID
    guardian_id: uuid.UUID | None
    intended_contact_hint_hash: str
    display_label: str
    status: str  # pending | accepted | revoked | expired
    token_hash: str | None
    expires_at: datetime | None
    created_at: datetime
    revoked_at: datetime | None = None


@dataclass
class PolicyRecord:
    sender_id: uuid.UUID
    enabled: bool = False
    threshold_paise: int | None = None
    notify_levels: list[str] = field(default_factory=lambda: ["HIGH"])
    timeout_seconds: int = 300
    share_amount: bool = True
    share_masked_receiver: bool = True
    share_reason_codes: bool = True
    version: int = 1
    updated_at: datetime = field(default_factory=lambda: datetime.now(UTC))


@dataclass
class DeviceRecord:
    id: uuid.UUID
    user_id: uuid.UUID
    platform: str
    token_hash: str
    push_token: str  # Server-side dispatch only — never returned or logged
    active: bool
    registered_at: datetime
    expires_at: datetime


@dataclass
class AlertRecord:
    alert_id: uuid.UUID
    assessment_id: uuid.UUID
    sender_id: uuid.UUID
    guardian_id: uuid.UUID
    relationship_id: uuid.UUID
    draft_id: uuid.UUID
    draft_revision: int
    policy_version: int
    delivery_status: str  # QUEUED | SUBMITTED | RECEIPT_ACCEPTED | DEVICE_ACKNOWLEDGED | FAILED | EXPIRED
    amount_paise: int | None
    masked_receiver: str | None
    reason_codes: list[str]
    created_at: datetime
    expires_at: datetime
    cancelled: bool = False
    advice: str | None = None
    advice_note: str | None = None
    responded_at: datetime | None = None


@dataclass
class OutboxRecord:
    outbox_id: uuid.UUID
    alert_id: uuid.UUID
    recipient_user_id: uuid.UUID
    dedup_key: str
    status: str  # QUEUED | SUBMITTED | RECEIPT_ACCEPTED | DEVICE_ACKNOWLEDGED | FAILED | EXPIRED
    attempt_count: int = 0
    max_attempts: int = 4
    next_attempt_at: datetime = field(default_factory=lambda: datetime.now(UTC))
    provider_ticket_id: str | None = None
    last_error: str | None = None
    # Strictly generic lock-screen safe payload (zero amount, VPA, or reason codes)
    generic_title: str = "PAUSE Safety Alert"
    generic_body: str = "Open PAUSE to review a pending advisory request."


@dataclass
class InboxRecord:
    notification_id: uuid.UUID
    user_id: uuid.UUID
    dedup_key: str
    category: str  # guardian | safety
    title: str
    subtitle: str
    alert_id: uuid.UUID | None
    created_at: datetime
    read: bool = False


class GuardianDomainStore:
    def __init__(self) -> None:
        self._lock = threading.Lock()
        self.relationships: dict[uuid.UUID, RelationshipRecord] = {}
        self.token_index: dict[str, uuid.UUID] = {}
        self.policies: dict[uuid.UUID, PolicyRecord] = {}
        self.devices: dict[uuid.UUID, DeviceRecord] = {}
        self.alerts: dict[uuid.UUID, AlertRecord] = {}
        self.alert_unique_index: dict[tuple[str, str, int, str, int], uuid.UUID] = {}
        self.outbox: dict[uuid.UUID, OutboxRecord] = {}
        self.outbox_dedup: set[str] = set()
        self.inbox: dict[uuid.UUID, InboxRecord] = {}
        self.inbox_dedup: set[tuple[str, str]] = set()
        self.alert_idempotency: dict[tuple[str, int, str], tuple[str, uuid.UUID]] = {}
        self.response_idempotency: dict[tuple[str, str, str], tuple[str, dict[str, str]]] = {}
        self.invite_rate_log: dict[str, list[datetime]] = {}

    def _utcnow(self) -> datetime:
        return datetime.now(UTC)

    # --- Invitations & relationships ---

    def create_invite(
        self,
        *,
        sender_id: uuid.UUID,
        intended_contact_hint: str,
        display_label: str,
        expires_in_hours: int,
        now: datetime | None = None,
        rate_limit_per_hour: int = 10,
    ) -> tuple[RelationshipRecord, str]:
        ts = now or self._utcnow()
        sender_key = str(sender_id)
        with self._lock:
            recent = [t for t in self.invite_rate_log.get(sender_key, []) if (ts - t) < timedelta(hours=1)]
            if len(recent) >= rate_limit_per_hour:
                raise PauseApiError(
                    status_code=429,
                    code="RATE_LIMITED",
                    message="Too many invitations created recently. Please wait before inviting again.",
                    retryable=True,
                )
            recent.append(ts)
            self.invite_rate_log[sender_key] = recent

            hint_hash = _hash_token(intended_contact_hint.strip().lower())
            # Prevent duplicate active/pending invite for same sender + contact hint
            for rel in self.relationships.values():
                if rel.sender_id == sender_id and rel.intended_contact_hint_hash == hint_hash:
                    if rel.status == "accepted" or (
                        rel.status == "pending" and rel.expires_at and rel.expires_at > ts
                    ):
                        raise PauseApiError(
                            status_code=409,
                            code="DUPLICATE_RELATIONSHIP",
                            message="An active or pending relationship already exists for this contact.",
                        )

            raw_token = secrets.token_urlsafe(32)
            token_hash = _hash_token(raw_token)
            rel_id = uuid.uuid4()
            rec = RelationshipRecord(
                id=rel_id,
                sender_id=sender_id,
                guardian_id=None,
                intended_contact_hint_hash=hint_hash,
                display_label=display_label.strip(),
                status="pending",
                token_hash=token_hash,
                expires_at=ts + timedelta(hours=expires_in_hours),
                created_at=ts,
            )
            self.relationships[rel_id] = rec
            self.token_index[token_hash] = rel_id
            return rec, raw_token

    def accept_invite(
        self,
        *,
        guardian_id: uuid.UUID,
        invitation_token: str,
        now: datetime | None = None,
    ) -> RelationshipRecord:
        ts = now or self._utcnow()
        token_hash = _hash_token(invitation_token.strip())
        with self._lock:
            rel_id = self.token_index.get(token_hash)
            if rel_id is None:
                raise PauseApiError(
                    status_code=404,
                    code="INVITE_NOT_FOUND",
                    message="Invitation token is invalid or unavailable.",
                )
            rec = self.relationships[rel_id]
            if rec.status == "accepted":
                raise PauseApiError(
                    status_code=409,
                    code="INVITE_ALREADY_USED",
                    message="This invitation has already been accepted.",
                )
            if rec.status == "revoked":
                raise PauseApiError(
                    status_code=403,
                    code="INVITE_REVOKED",
                    message="This invitation was revoked by the sender.",
                )
            if rec.expires_at is None or rec.expires_at <= ts:
                rec.status = "expired"
                raise PauseApiError(
                    status_code=410,
                    code="INVITE_EXPIRED",
                    message="This invitation has expired.",
                )
            if rec.sender_id == guardian_id:
                raise PauseApiError(
                    status_code=409,
                    code="SELF_INVITE",
                    message="You cannot accept your own guardian invitation.",
                )
            # Prevent duplicate active relationship between same two users
            for other in self.relationships.values():
                if (
                    other.id != rec.id
                    and other.status == "accepted"
                    and other.sender_id == rec.sender_id
                    and other.guardian_id == guardian_id
                ):
                    raise PauseApiError(
                        status_code=409,
                        code="DUPLICATE_RELATIONSHIP",
                        message="An active guardian relationship already exists between these accounts.",
                    )

            rec.guardian_id = guardian_id
            rec.status = "accepted"
            rec.token_hash = None  # Single-use token burned on acceptance
            del self.token_index[token_hash]

            self._enqueue_inbox_locked(
                user_id=rec.sender_id,
                dedup_key=f"rel-accepted-{rec.id}",
                category="guardian",
                title="Trusted contact verified",
                subtitle=f"{rec.display_label} accepted your guardian invite.",
                alert_id=None,
                now=ts,
            )
            return rec

    def list_relationships(self, user_id: uuid.UUID, now: datetime | None = None) -> list[RelationshipRecord]:
        ts = now or self._utcnow()
        with self._lock:
            out: list[RelationshipRecord] = []
            for rec in self.relationships.values():
                if rec.status == "pending" and rec.expires_at and rec.expires_at <= ts:
                    rec.status = "expired"
                if rec.sender_id == user_id or rec.guardian_id == user_id:
                    out.append(rec)
            out.sort(key=lambda r: r.created_at, reverse=True)
            return out

    def revoke_relationship(
        self,
        *,
        relationship_id: uuid.UUID,
        actor_id: uuid.UUID,
        now: datetime | None = None,
    ) -> RelationshipRecord:
        ts = now or self._utcnow()
        with self._lock:
            rec = self.relationships.get(relationship_id)
            if rec is None:
                raise PauseApiError(status_code=404, code="NOT_FOUND", message="Relationship not found.")
            if rec.sender_id != actor_id and rec.guardian_id != actor_id:
                raise PauseApiError(status_code=403, code="FORBIDDEN", message="Not authorised for this relationship.")
            rec.status = "revoked"
            rec.revoked_at = ts
            if rec.token_hash and rec.token_hash in self.token_index:
                del self.token_index[rec.token_hash]
                rec.token_hash = None
            # Stop any still-queued outbox dispatches for this relationship immediately
            for alert in self.alerts.values():
                if alert.relationship_id == relationship_id and alert.delivery_status == "QUEUED":
                    alert.delivery_status = "EXPIRED"
                    alert.cancelled = True
                    for ob in self.outbox.values():
                        if ob.alert_id == alert.alert_id and ob.status == "QUEUED":
                            ob.status = "EXPIRED"
            return rec

    # --- Policies ---

    def update_policy(
        self,
        *,
        sender_id: uuid.UUID,
        enabled: bool,
        threshold_paise: int | None,
        notify_levels: list[str],
        timeout_seconds: int,
        share_amount: bool,
        share_masked_receiver: bool,
        share_reason_codes: bool,
        now: datetime | None = None,
    ) -> PolicyRecord:
        ts = now or self._utcnow()
        with self._lock:
            prev = self.policies.get(sender_id)
            next_version = (prev.version + 1) if prev else 1
            rec = PolicyRecord(
                sender_id=sender_id,
                enabled=enabled,
                threshold_paise=threshold_paise,
                notify_levels=sorted(set(notify_levels)) or ["HIGH"],
                timeout_seconds=timeout_seconds,
                share_amount=share_amount,
                share_masked_receiver=share_masked_receiver,
                share_reason_codes=share_reason_codes,
                version=next_version,
                updated_at=ts,
            )
            self.policies[sender_id] = rec
            return rec

    def get_policy(self, sender_id: uuid.UUID) -> PolicyRecord:
        with self._lock:
            return self.policies.get(sender_id) or PolicyRecord(sender_id=sender_id)

    # --- Devices ---

    def register_device(
        self,
        *,
        user_id: uuid.UUID,
        platform: str,
        push_token: str,
        now: datetime | None = None,
    ) -> DeviceRecord:
        ts = now or self._utcnow()
        token_hash = _hash_token(push_token)
        with self._lock:
            for existing in self.devices.values():
                if existing.user_id == user_id and existing.token_hash == token_hash:
                    existing.active = True
                    existing.registered_at = ts
                    existing.expires_at = ts + timedelta(days=90)
                    return existing
            dev = DeviceRecord(
                id=uuid.uuid4(),
                user_id=user_id,
                platform=platform,
                token_hash=token_hash,
                push_token=push_token,
                active=True,
                registered_at=ts,
                expires_at=ts + timedelta(days=90),
            )
            self.devices[dev.id] = dev
            return dev

    def revoke_device(self, *, device_id: uuid.UUID, user_id: uuid.UUID) -> None:
        with self._lock:
            dev = self.devices.get(device_id)
            if dev is None:
                raise PauseApiError(status_code=404, code="NOT_FOUND", message="Device not found.")
            if dev.user_id != user_id:
                raise PauseApiError(status_code=403, code="FORBIDDEN", message="Not authorised to revoke this device.")
            dev.active = False

    def disable_invalid_token(self, push_token: str) -> None:
        th = _hash_token(push_token)
        with self._lock:
            for dev in self.devices.values():
                if dev.token_hash == th:
                    dev.active = False

    def active_tokens_for_user(self, user_id: uuid.UUID, now: datetime | None = None) -> list[str]:
        ts = now or self._utcnow()
        with self._lock:
            return [
                d.push_token
                for d in self.devices.values()
                if d.user_id == user_id and d.active and d.expires_at > ts
            ]

    # --- Alerts & outbox ---

    def _enqueue_inbox_locked(
        self,
        *,
        user_id: uuid.UUID,
        dedup_key: str,
        category: str,
        title: str,
        subtitle: str,
        alert_id: uuid.UUID | None,
        now: datetime,
    ) -> None:
        slot = (str(user_id), dedup_key)
        if slot in self.inbox_dedup:
            return
        self.inbox_dedup.add(slot)
        nid = uuid.uuid4()
        self.inbox[nid] = InboxRecord(
            notification_id=nid,
            user_id=user_id,
            dedup_key=dedup_key,
            category=category,
            title=title,
            subtitle=subtitle,
            alert_id=alert_id,
            created_at=now,
        )

    def create_alert_for_assessment(
        self,
        *,
        sender_id: uuid.UUID,
        assessment_id: uuid.UUID,
        draft_id: uuid.UUID,
        draft_revision: int,
        risk_level: str,
        amount_paise: int,
        masked_receiver: str,
        reason_codes: list[str],
        assessment_expires_at: datetime,
        idempotency_key: str | None = None,
        body_hash: str | None = None,
        now: datetime | None = None,
    ) -> AlertRecord:
        ts = now or self._utcnow()
        with self._lock:
            if idempotency_key and body_hash:
                slot = (str(sender_id), draft_revision, idempotency_key)
                saved = self.alert_idempotency.get(slot)
                if saved is not None:
                    saved_hash, saved_alert_id = saved
                    if saved_hash != body_hash:
                        raise PauseApiError(
                            status_code=409,
                            code="IDEMPOTENCY_CONFLICT",
                            message="Idempotency key was already used with a different alert payload.",
                        )
                    return self.alerts[saved_alert_id]
            if assessment_expires_at <= ts:
                raise PauseApiError(
                    status_code=409,
                    code="ASSESSMENT_EXPIRED",
                    message="Cannot dispatch a guardian alert for an expired assessment.",
                )
            policy = self.policies.get(sender_id)
            if policy is None or not policy.enabled:
                raise PauseApiError(
                    status_code=409,
                    code="GUARDIAN_POLICY_DISABLED",
                    message="Guardian alerts are disabled in your policy.",
                )
            if risk_level not in policy.notify_levels:
                raise PauseApiError(
                    status_code=409,
                    code="BELOW_NOTIFY_LEVEL",
                    message=f"Risk level {risk_level} is not enabled for guardian alerts.",
                )
            if policy.threshold_paise is not None and amount_paise < policy.threshold_paise:
                raise PauseApiError(
                    status_code=409,
                    code="BELOW_AMOUNT_THRESHOLD",
                    message="Request amount is below your configured guardian alert threshold.",
                )

            accepted = [
                r
                for r in self.relationships.values()
                if r.sender_id == sender_id and r.status == "accepted" and r.guardian_id is not None
            ]
            if not accepted:
                raise PauseApiError(
                    status_code=409,
                    code="NO_ACCEPTED_GUARDIAN",
                    message="No accepted trusted guardian relationship exists.",
                )
            rel = sorted(accepted, key=lambda r: r.created_at)[0]
            assert rel.guardian_id is not None

            # Idempotent unique key ignores assessment_id changes on the same draft/revision/relationship/policy
            uniq = (str(sender_id), str(draft_id), draft_revision, str(rel.id), policy.version)
            existing_id = self.alert_unique_index.get(uniq)
            if existing_id is not None:
                return self.alerts[existing_id]

            alert_id = uuid.uuid4()
            expires_at = ts + timedelta(seconds=policy.timeout_seconds)
            rec = AlertRecord(
                alert_id=alert_id,
                assessment_id=assessment_id,
                sender_id=sender_id,
                guardian_id=rel.guardian_id,
                relationship_id=rel.id,
                draft_id=draft_id,
                draft_revision=draft_revision,
                policy_version=policy.version,
                delivery_status="QUEUED",
                amount_paise=amount_paise if policy.share_amount else None,
                masked_receiver=masked_receiver if policy.share_masked_receiver else None,
                reason_codes=list(reason_codes) if policy.share_reason_codes else [],
                created_at=ts,
                expires_at=expires_at,
            )
            self.alerts[alert_id] = rec
            self.alert_unique_index[uniq] = alert_id

            dedup_key = f"alert-{draft_id}-r{draft_revision}-{rel.id}-p{policy.version}"
            if dedup_key not in self.outbox_dedup:
                self.outbox_dedup.add(dedup_key)
                ob_id = uuid.uuid4()
                self.outbox[ob_id] = OutboxRecord(
                    outbox_id=ob_id,
                    alert_id=alert_id,
                    recipient_user_id=rel.guardian_id,
                    dedup_key=dedup_key,
                    status="QUEUED",
                    next_attempt_at=ts,
                )
            self._enqueue_inbox_locked(
                user_id=rel.guardian_id,
                dedup_key=dedup_key,
                category="guardian",
                title="Safety review requested",
                subtitle="Open PAUSE to review a pending advisory alert.",
                alert_id=alert_id,
                now=ts,
            )
            if idempotency_key and body_hash:
                self.alert_idempotency[(str(sender_id), draft_revision, idempotency_key)] = (body_hash, alert_id)
            return rec

    def get_alert(self, *, alert_id: uuid.UUID, actor_id: uuid.UUID, now: datetime | None = None) -> AlertRecord:
        ts = now or self._utcnow()
        with self._lock:
            rec = self.alerts.get(alert_id)
            if rec is None:
                raise PauseApiError(status_code=404, code="NOT_FOUND", message="Alert not found.")
            if rec.sender_id != actor_id and rec.guardian_id != actor_id:
                raise PauseApiError(status_code=403, code="FORBIDDEN", message="Not authorised for this alert.")
            rel = self.relationships.get(rec.relationship_id)
            if rec.guardian_id == actor_id and (rel is None or rel.status != "accepted"):
                raise PauseApiError(status_code=403, code="RELATIONSHIP_REVOKED", message="Relationship is no longer active.")
            if rec.expires_at <= ts and rec.delivery_status in ("QUEUED", "SUBMITTED"):
                rec.delivery_status = "EXPIRED"
            # Acknowledge receipt when authenticated guardian opens the alert
            if rec.guardian_id == actor_id and rec.delivery_status in ("SUBMITTED", "RECEIPT_ACCEPTED"):
                rec.delivery_status = "DEVICE_ACKNOWLEDGED"
                for ob in self.outbox.values():
                    if ob.alert_id == alert_id:
                        ob.status = "DEVICE_ACKNOWLEDGED"
            return rec

    def cancel_alert(self, *, alert_id: uuid.UUID, sender_id: uuid.UUID) -> AlertRecord:
        with self._lock:
            rec = self.alerts.get(alert_id)
            if rec is None:
                raise PauseApiError(status_code=404, code="NOT_FOUND", message="Alert not found.")
            if rec.sender_id != sender_id:
                raise PauseApiError(status_code=403, code="FORBIDDEN", message="Only the sender can cancel this alert.")
            rec.cancelled = True
            if rec.delivery_status == "QUEUED":
                rec.delivery_status = "EXPIRED"
                for ob in self.outbox.values():
                    if ob.alert_id == alert_id and ob.status == "QUEUED":
                        ob.status = "EXPIRED"
            return rec

    def record_response(
        self,
        *,
        alert_id: uuid.UUID,
        guardian_id: uuid.UUID,
        advice: str,
        note: str | None,
        idempotency_key: str | None,
        body_hash: str,
        now: datetime | None = None,
    ) -> dict[str, str]:
        ts = now or self._utcnow()
        with self._lock:
            if idempotency_key:
                slot = (str(guardian_id), str(alert_id), idempotency_key)
                saved = self.response_idempotency.get(slot)
                if saved is not None:
                    saved_hash, saved_resp = saved
                    if saved_hash != body_hash:
                        raise PauseApiError(
                            status_code=409,
                            code="IDEMPOTENCY_CONFLICT",
                            message="Idempotency key was already used with a different response payload.",
                        )
                    return saved_resp

            rec = self.alerts.get(alert_id)
            if rec is None:
                raise PauseApiError(status_code=404, code="NOT_FOUND", message="Alert not found.")
            if rec.guardian_id != guardian_id:
                raise PauseApiError(status_code=403, code="FORBIDDEN", message="Only the assigned guardian may respond.")
            rel = self.relationships.get(rec.relationship_id)
            if rel is None or rel.status != "accepted":
                raise PauseApiError(status_code=403, code="RELATIONSHIP_REVOKED", message="Relationship is no longer active.")
            if rec.cancelled:
                raise PauseApiError(status_code=409, code="ALERT_CANCELLED", message="Sender cancelled this request.")
            if rec.expires_at <= ts:
                rec.delivery_status = "EXPIRED"
                raise PauseApiError(status_code=410, code="ALERT_EXPIRED", message="This alert has expired.")
            if rec.advice is not None:
                raise PauseApiError(status_code=409, code="ALREADY_RESPONDED", message="An advisory response was already recorded.")

            rec.advice = advice
            rec.advice_note = sanitize_advisory_note(note)
            rec.responded_at = ts
            rec.delivery_status = "DEVICE_ACKNOWLEDGED"

            self._enqueue_inbox_locked(
                user_id=rec.sender_id,
                dedup_key=f"resp-{rec.alert_id}",
                category="guardian",
                title="Guardian advice received",
                subtitle="Open PAUSE to view your trusted contact's recommendation.",
                alert_id=rec.alert_id,
                now=ts,
            )

            resp = {
                "alert_id": str(rec.alert_id),
                "advice": advice,
                "status": "RECORDED",
                "responded_at": ts.isoformat(),
            }
            if idempotency_key:
                self.response_idempotency[(str(guardian_id), str(alert_id), idempotency_key)] = (body_hash, resp)
            return resp

    def list_notifications(self, user_id: uuid.UUID, now: datetime | None = None) -> list[dict[str, Any]]:
        ts = now or self._utcnow()
        with self._lock:
            items = [n for n in self.inbox.values() if n.user_id == user_id]
            items.sort(key=lambda n: n.created_at, reverse=True)
            out: list[dict[str, Any]] = []
            for n in items:
                expired = False
                if n.alert_id and n.alert_id in self.alerts:
                    expired = self.alerts[n.alert_id].expires_at <= ts or self.alerts[n.alert_id].cancelled
                out.append(
                    {
                        "notification_id": n.notification_id,
                        "category": n.category,
                        "title": n.title,
                        "subtitle": n.subtitle,
                        "alert_id": n.alert_id,
                        "expired": expired,
                        "read": n.read,
                        "created_at": n.created_at,
                    }
                )
            return out

    def privacy_summary(self, user_id: uuid.UUID) -> tuple[int, int]:
        rel_count = len(self.list_relationships(user_id))
        inbox_count = len(self.list_notifications(user_id))
        return rel_count, inbox_count

    def privacy_revoke_all(self, user_id: uuid.UUID) -> tuple[int, int]:
        revoked_rels = 0
        for rel in list(self.list_relationships(user_id)):
            if rel.status in ("pending", "accepted"):
                self.revoke_relationship(relationship_id=rel.id, actor_id=user_id)
                revoked_rels += 1
        revoked_devs = 0
        with self._lock:
            for dev in self.devices.values():
                if dev.user_id == user_id and dev.active:
                    dev.active = False
                    revoked_devs += 1
            self.policies.pop(user_id, None)
            self.inbox = {k: v for k, v in self.inbox.items() if v.user_id != user_id}
        return revoked_rels, revoked_devs
