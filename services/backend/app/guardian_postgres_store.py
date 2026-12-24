"""PostgreSQL-backed Guardian store using Task 02's existing Alembic/SQLAlchemy schema.

Zero schema duplication — maps directly onto:
- profiles, devices, guardian_relationships, guardian_policies
- assessments, guardian_alerts, guardian_responses, notification_outbox, idempotency_keys

Security notes:
- Invitation tokens stored strictly as SHA-256 hashes (single-use, burned on acceptance).
- `push_token_encrypted` currently uses an explicit `dev_unencrypted:` marker for local dev/test
  until production KMS field-level encryption is attached. Never logged or returned to clients.
- Push outbox `payload_ref` stores generic lock-screen safe metadata + opaque alert_id ONLY.
"""

from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, sessionmaker

from app.db.models import (
    Assessment,
    Device,
    GuardianAlert,
    GuardianPolicy,
    GuardianRelationship,
    GuardianResponse,
    NotificationOutbox,
    Profile,
)
from app.errors import PauseApiError
from app.guardian_store import _hash_token, sanitize_advisory_note
from app.idempotency import check_or_record_idempotency
from app.outbox_worker import DisabledPushTransport, PushTransport

_DEV_TOKEN_PREFIX = "dev_unencrypted:"


def _protect_push_token(raw: str) -> str:
    return f"{_DEV_TOKEN_PREFIX}{raw}"


def _reveal_push_token(stored: str) -> str:
    return stored[len(_DEV_TOKEN_PREFIX) :] if stored.startswith(_DEV_TOKEN_PREFIX) else stored


class PostgresGuardianStore:
    def __init__(self, session_factory: sessionmaker[Session]) -> None:
        self._session_factory = session_factory

    def _ensure_profile(self, db: Session, user_id: uuid.UUID) -> None:
        existing = db.get(Profile, user_id)
        if existing is None:
            db.add(Profile(user_id=user_id, locale="en-IN", status="active"))
            db.flush()

    def create_invite(
        self,
        *,
        sender_id: uuid.UUID,
        display_label: str,
        expires_in_hours: int = 48,
        now: datetime | None = None,
    ) -> tuple[GuardianRelationship, str]:
        import secrets

        ts = now or datetime.now(UTC)
        raw_token = secrets.token_urlsafe(32)
        token_hash = _hash_token(raw_token)
        with self._session_factory() as db:
            self._ensure_profile(db, sender_id)
            rel = GuardianRelationship(
                id=uuid.uuid4(),
                sender_id=sender_id,
                guardian_id=None,
                display_label=display_label.strip(),
                invitation_token_hash=token_hash,
                status="pending",
                expires_at=ts + timedelta(hours=expires_in_hours),
                created_at=ts,
                updated_at=ts,
            )
            db.add(rel)
            db.commit()
            db.refresh(rel)
            return rel, raw_token

    def accept_invite(
        self,
        *,
        guardian_id: uuid.UUID,
        invitation_token: str,
        now: datetime | None = None,
    ) -> GuardianRelationship:
        ts = now or datetime.now(UTC)
        token_hash = _hash_token(invitation_token.strip())
        with self._session_factory() as db:
            self._ensure_profile(db, guardian_id)
            rel = db.execute(
                select(GuardianRelationship).where(
                    GuardianRelationship.invitation_token_hash == token_hash
                )
            ).scalar_one_or_none()
            if rel is None:
                raise PauseApiError(
                    status_code=404,
                    code="INVITE_NOT_FOUND",
                    message="Invitation token is invalid or already used.",
                )
            if rel.status == "accepted":
                raise PauseApiError(
                    status_code=409,
                    code="INVITE_ALREADY_USED",
                    message="This invitation has already been accepted.",
                )
            if rel.status == "revoked":
                raise PauseApiError(
                    status_code=403,
                    code="INVITE_REVOKED",
                    message="This invitation was revoked by the sender.",
                )
            if rel.expires_at is None or rel.expires_at <= ts:
                rel.status = "expired"
                rel.updated_at = ts
                db.commit()
                raise PauseApiError(
                    status_code=410,
                    code="INVITE_EXPIRED",
                    message="This invitation has expired.",
                )
            if rel.sender_id == guardian_id:
                raise PauseApiError(
                    status_code=409,
                    code="SELF_INVITE",
                    message="You cannot accept your own guardian invitation.",
                )
            rel.guardian_id = guardian_id
            rel.status = "accepted"
            rel.invitation_token_hash = None  # Burn single-use token
            rel.updated_at = ts
            try:
                db.commit()
            except IntegrityError as exc:
                db.rollback()
                raise PauseApiError(
                    status_code=409,
                    code="DUPLICATE_RELATIONSHIP",
                    message="An active guardian relationship already exists between these accounts.",
                ) from exc
            db.refresh(rel)
            return rel

    def revoke_relationship(
        self,
        *,
        relationship_id: uuid.UUID,
        actor_id: uuid.UUID,
        now: datetime | None = None,
    ) -> GuardianRelationship:
        ts = now or datetime.now(UTC)
        with self._session_factory() as db:
            rel = db.get(GuardianRelationship, relationship_id)
            if rel is None:
                raise PauseApiError(status_code=404, code="NOT_FOUND", message="Relationship not found.")
            if rel.sender_id != actor_id and rel.guardian_id != actor_id:
                raise PauseApiError(status_code=403, code="FORBIDDEN", message="Not authorised for this relationship.")
            rel.status = "revoked"
            rel.invitation_token_hash = None
            rel.updated_at = ts
            queued_alerts = db.execute(
                select(GuardianAlert).where(
                    GuardianAlert.relationship_id == relationship_id,
                    GuardianAlert.status == "QUEUED",
                )
            ).scalars().all()
            for alert in queued_alerts:
                alert.status = "EXPIRED"
                obs = db.execute(
                    select(NotificationOutbox).where(
                        NotificationOutbox.event_id == alert.id,
                        NotificationOutbox.delivery_state == "QUEUED",
                    )
                ).scalars().all()
                for ob in obs:
                    ob.delivery_state = "EXPIRED"
            db.commit()
            db.refresh(rel)
            return rel

    def upsert_policy(
        self,
        *,
        sender_id: uuid.UUID,
        enabled: bool,
        threshold_paise: int | None,
        notify_levels: list[str],
        timeout_seconds: int = 300,
        share_amount: bool = True,
        share_masked_receiver: bool = True,
        share_reason_codes: bool = True,
        now: datetime | None = None,
    ) -> GuardianPolicy:
        ts = now or datetime.now(UTC)
        with self._session_factory() as db:
            self._ensure_profile(db, sender_id)
            pol = db.get(GuardianPolicy, sender_id)
            fields = {
                "amount": share_amount,
                "masked_receiver": share_masked_receiver,
                "reason_codes": share_reason_codes,
            }
            if pol is None:
                pol = GuardianPolicy(
                    sender_id=sender_id,
                    enabled=enabled,
                    threshold_paise=threshold_paise,
                    notify_levels=sorted(set(notify_levels)) or ["HIGH"],
                    timeout_seconds=timeout_seconds,
                    share_fields=fields,
                    version=1,
                    updated_at=ts,
                )
                db.add(pol)
            else:
                pol.enabled = enabled
                pol.threshold_paise = threshold_paise
                pol.notify_levels = sorted(set(notify_levels)) or ["HIGH"]
                pol.timeout_seconds = timeout_seconds
                pol.share_fields = fields
                pol.version += 1
                pol.updated_at = ts
            db.commit()
            db.refresh(pol)
            return pol

    def register_device(
        self,
        *,
        user_id: uuid.UUID,
        platform: str,
        push_token: str,
        now: datetime | None = None,
    ) -> Device:
        ts = now or datetime.now(UTC)
        with self._session_factory() as db:
            self._ensure_profile(db, user_id)
            dev = Device(
                id=uuid.uuid4(),
                owner_id=user_id,
                platform=platform,
                push_token_encrypted=_protect_push_token(push_token),
                last_seen=ts,
                revoked_at=None,
            )
            db.add(dev)
            db.commit()
            db.refresh(dev)
            return dev

    def record_assessment_row(
        self,
        *,
        assessment_id: uuid.UUID,
        owner_id: uuid.UUID,
        request_id: uuid.UUID,
        revision: int,
        draft_hash: str,
        amount_paise: int,
        risk_score: int | None,
        risk_level: str,
        policy_version: str = "1.0.0",
        schema_version: str = "1.0",
        mode: str = "ONLINE_HYBRID",
        coverage: str = "FULL",
        reason_codes: list[str] | None = None,
        expires_at: datetime | None = None,
        now: datetime | None = None,
    ) -> Assessment:
        ts = now or datetime.now(UTC)
        with self._session_factory() as db:
            self._ensure_profile(db, owner_id)
            row = Assessment(
                id=assessment_id,
                owner_id=owner_id,
                request_id=request_id,
                revision=revision,
                draft_hash=draft_hash,
                amount_paise=amount_paise,
                schema_version=schema_version,
                model_version="1.0.0-synthetic-v1" if mode == "ONLINE_HYBRID" else None,
                policy_version=policy_version,
                mode=mode,
                risk_score=risk_score,
                risk_level=risk_level,
                coverage=coverage,
                evidence=[{"code": c} for c in (reason_codes or [])],
                expires_at=expires_at or (ts + timedelta(seconds=120)),
                retain_until=ts + timedelta(days=90),
                created_at=ts,
            )
            db.add(row)
            db.commit()
            db.refresh(row)
            return row

    def create_alert_for_assessment(
        self,
        *,
        sender_id: uuid.UUID,
        assessment_id: uuid.UUID,
        draft_revision: int,
        masked_receiver: str,
        now: datetime | None = None,
    ) -> GuardianAlert:
        ts = now or datetime.now(UTC)
        with self._session_factory() as db:
            assessment = db.get(Assessment, assessment_id)
            if assessment is None:
                raise PauseApiError(status_code=404, code="ASSESSMENT_NOT_FOUND", message="Assessment not found.")
            if assessment.owner_id != sender_id:
                raise PauseApiError(status_code=403, code="FORBIDDEN", message="Assessment does not belong to user.")
            if assessment.revision != draft_revision:
                raise PauseApiError(status_code=409, code="REVISION_MISMATCH", message="Draft revision mismatch.")
            if assessment.expires_at <= ts:
                raise PauseApiError(status_code=409, code="ASSESSMENT_EXPIRED", message="Assessment expired.")

            pol = db.get(GuardianPolicy, sender_id)
            if pol is None or not pol.enabled:
                raise PauseApiError(status_code=409, code="GUARDIAN_POLICY_DISABLED", message="Guardian policy disabled.")
            if assessment.risk_level not in (pol.notify_levels or []):
                raise PauseApiError(status_code=409, code="BELOW_NOTIFY_LEVEL", message="Risk level not enabled.")
            if pol.threshold_paise is not None and assessment.amount_paise < pol.threshold_paise:
                raise PauseApiError(status_code=409, code="BELOW_AMOUNT_THRESHOLD", message="Below threshold.")

            rel = db.execute(
                select(GuardianRelationship)
                .where(
                    GuardianRelationship.sender_id == sender_id,
                    GuardianRelationship.status == "accepted",
                    GuardianRelationship.guardian_id.is_not(None),
                )
                .order_by(GuardianRelationship.created_at.asc())
            ).scalars().first()
            if rel is None or rel.guardian_id is None:
                raise PauseApiError(status_code=409, code="NO_ACCEPTED_GUARDIAN", message="No accepted guardian.")

            pol_ver_str = str(pol.version)
            existing = db.execute(
                select(GuardianAlert).where(
                    GuardianAlert.request_revision == draft_revision,
                    GuardianAlert.relationship_id == rel.id,
                    GuardianAlert.policy_version == pol_ver_str,
                )
            ).scalar_one_or_none()
            if existing is not None:
                return existing

            share = pol.share_fields or {}
            reason_codes = [str(e.get("code", "")) for e in (assessment.evidence or []) if isinstance(e, dict) and e.get("code")]
            minimal_summary: dict[str, Any] = {
                "amount_paise": assessment.amount_paise if share.get("amount", True) else None,
                "masked_receiver": masked_receiver if share.get("masked_receiver", True) else None,
                "reason_codes": reason_codes if share.get("reason_codes", True) else [],
            }
            alert = GuardianAlert(
                id=uuid.uuid4(),
                assessment_id=assessment.id,
                relationship_id=rel.id,
                request_revision=draft_revision,
                policy_version=pol_ver_str,
                minimal_summary=minimal_summary,
                status="QUEUED",
                expires_at=ts + timedelta(seconds=pol.timeout_seconds),
                retain_until=ts + timedelta(days=90),
                created_at=ts,
            )
            db.add(alert)
            db.flush()

            # Strictly generic lock-screen safe outbox reference (zero amount, VPA, or reasons)
            ob = NotificationOutbox(
                id=uuid.uuid4(),
                event_id=alert.id,
                recipient_user_id=rel.guardian_id,
                payload_ref={
                    "alert_id": str(alert.id),
                    "generic_title": "PAUSE Safety Alert",
                    "generic_body": "Open PAUSE to review a pending advisory request.",
                },
                delivery_state="QUEUED",
                attempts=0,
                next_attempt_at=ts,
                created_at=ts,
            )
            db.add(ob)
            try:
                db.commit()
            except IntegrityError:
                db.rollback()
                again = db.execute(
                    select(GuardianAlert).where(
                        GuardianAlert.request_revision == draft_revision,
                        GuardianAlert.relationship_id == rel.id,
                        GuardianAlert.policy_version == pol_ver_str,
                    )
                ).scalar_one()
                return again
            db.refresh(alert)
            return alert

    def record_response(
        self,
        *,
        alert_id: uuid.UUID,
        guardian_id: uuid.UUID,
        advice: str,
        note: str | None,
        idempotency_key: str,
        body: dict[str, Any],
        now: datetime | None = None,
    ) -> dict[str, Any]:
        ts = now or datetime.now(UTC)
        with self._session_factory() as db:
            alert = db.get(GuardianAlert, alert_id)
            if alert is None:
                raise PauseApiError(status_code=404, code="NOT_FOUND", message="Alert not found.")
            rel = db.get(GuardianRelationship, alert.relationship_id)
            if rel is None or rel.guardian_id != guardian_id:
                raise PauseApiError(status_code=403, code="FORBIDDEN", message="Not authorised.")
            if rel.status != "accepted":
                raise PauseApiError(status_code=403, code="RELATIONSHIP_REVOKED", message="Relationship revoked.")

            tentative_response = {
                "alert_id": str(alert.id),
                "advice": advice,
                "status": "RECORDED",
                "responded_at": ts.isoformat(),
            }
            idem = check_or_record_idempotency(
                db,
                actor_id=guardian_id,
                operation="guardian.response",
                draft_revision=alert.request_revision,
                idempotency_key=idempotency_key,
                body=body,
                status_code=200,
                response_body=tentative_response,
            )
            if idem.replayed:
                return idem.response_body

            if alert.expires_at <= ts:
                alert.status = "EXPIRED"
                db.commit()
                raise PauseApiError(status_code=410, code="ALERT_EXPIRED", message="Alert expired.")

            existing_resp = db.execute(
                select(GuardianResponse).where(GuardianResponse.alert_id == alert.id)
            ).scalar_one_or_none()
            if existing_resp is not None:
                db.rollback()
                raise PauseApiError(status_code=409, code="ALREADY_RESPONDED", message="Already responded.")

            db.add(
                GuardianResponse(
                    id=uuid.uuid4(),
                    alert_id=alert.id,
                    responder_id=guardian_id,
                    advice=advice,
                    note=sanitize_advisory_note(note),
                    created_at=ts,
                )
            )
            alert.status = "DEVICE_ACKNOWLEDGED"
            db.commit()
            return tentative_response

    def process_outbox_once(
        self,
        transport: PushTransport | None = None,
        *,
        now: datetime | None = None,
        max_attempts: int = 4,
        base_backoff_seconds: int = 15,
    ) -> dict[str, int]:
        tx = transport or DisabledPushTransport()
        ts = now or datetime.now(UTC)
        counts = {"receipt_accepted": 0, "submitted": 0, "retried": 0, "failed": 0, "expired": 0}

        with self._session_factory() as db:
            due = db.execute(
                select(NotificationOutbox).where(
                    NotificationOutbox.delivery_state == "QUEUED",
                    NotificationOutbox.next_attempt_at <= ts,
                )
            ).scalars().all()
            for ob in due:
                alert = db.get(GuardianAlert, ob.event_id)
                if alert is None or alert.status == "EXPIRED" or alert.expires_at <= ts:
                    ob.delivery_state = "EXPIRED"
                    if alert is not None and alert.status == "QUEUED":
                        alert.status = "EXPIRED"
                    counts["expired"] += 1
                    continue

                devices = db.execute(
                    select(Device).where(
                        Device.owner_id == ob.recipient_user_id,
                        Device.revoked_at.is_(None),
                    )
                ).scalars().all()
                any_ok = False
                for dev in devices:
                    raw_tok = _reveal_push_token(dev.push_token_encrypted)
                    res = tx.send_generic(
                        token=raw_tok,
                        title=str(ob.payload_ref.get("generic_title", "PAUSE Safety Alert")),
                        body=str(ob.payload_ref.get("generic_body", "Open PAUSE to review a pending request.")),
                        alert_id=str(ob.event_id),
                    )
                    if res.ok:
                        any_ok = True
                        state = "RECEIPT_ACCEPTED" if res.receipt_status == "ok" else "SUBMITTED"
                        ob.delivery_state = state
                        alert.status = state
                        counts["receipt_accepted" if state == "RECEIPT_ACCEPTED" else "submitted"] += 1
                    elif res.receipt_status == "invalid_token":
                        dev.revoked_at = ts

                if not any_ok:
                    ob.attempts += 1
                    if ob.attempts >= max_attempts:
                        ob.delivery_state = "FAILED"
                        alert.status = "FAILED"
                        counts["failed"] += 1
                    else:
                        ob.next_attempt_at = ts + timedelta(seconds=base_backoff_seconds * (2 ** (ob.attempts - 1)))
                        counts["retried"] += 1
            db.commit()
        return counts
