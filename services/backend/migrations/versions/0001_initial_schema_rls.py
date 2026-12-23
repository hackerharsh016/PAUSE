"""Initial PAUSE Safe Pay schema and deny-by-default Row Level Security (Task 02).

Revision ID: 0001_initial_schema_rls
Revises:
Create Date: 2026-12-24
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0001_initial_schema_rls"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

ALL_TABLES = (
    "profiles",
    "consent_events",
    "devices",
    "guardian_relationships",
    "guardian_policies",
    "assessments",
    "guardian_alerts",
    "guardian_responses",
    "notification_outbox",
    "audit_events",
    "awareness_content",
    "incident_reports",
    "idempotency_keys",
)


def _ensure_auth_shim_for_local_postgres() -> None:
    """Create `authenticated` role and `auth.uid()` ONLY if absent (for standalone local Postgres).

    On real Supabase instances both already exist and are untouched.
    """
    op.execute(
        """
        DO $$
        BEGIN
          IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
            CREATE ROLE authenticated NOLOGIN;
          END IF;
        END $$;
        """
    )
    op.execute("CREATE SCHEMA IF NOT EXISTS auth;")
    op.execute(
        """
        DO $$
        BEGIN
          IF NOT EXISTS (
            SELECT 1 FROM pg_proc p
            JOIN pg_namespace n ON n.oid = p.pronamespace
            WHERE n.nspname = 'auth' AND p.proname = 'uid'
          ) THEN
            EXECUTE $fn$
              CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $body$
                SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid;
              $body$;
            $fn$;
          END IF;
        END $$;
        """
    )


def upgrade() -> None:
    _ensure_auth_shim_for_local_postgres()

    # 1. profiles
    op.create_table(
        "profiles",
        sa.Column("user_id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("locale", sa.String(10), nullable=False, server_default="en-IN"),
        sa.Column("status", sa.String(24), nullable=False, server_default="active"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("timezone('utc', now())")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("timezone('utc', now())")),
    )

    # 2. consent_events (append-only)
    op.create_table(
        "consent_events",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("profiles.user_id", ondelete="CASCADE"), nullable=False),
        sa.Column("capability", sa.String(64), nullable=False),
        sa.Column("action", sa.String(16), nullable=False),
        sa.Column("notice_version", sa.String(32), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("timezone('utc', now())")),
        sa.CheckConstraint("action IN ('granted', 'revoked')", name="ck_consent_action"),
    )
    op.create_index("ix_consent_events_user_time", "consent_events", ["user_id", "created_at"])

    # 3. devices
    op.create_table(
        "devices",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("owner_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("profiles.user_id", ondelete="CASCADE"), nullable=False),
        sa.Column("platform", sa.String(16), nullable=False),
        sa.Column("push_token_encrypted", sa.Text(), nullable=False),
        sa.Column("last_seen", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("timezone('utc', now())")),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint("platform IN ('android', 'ios')", name="ck_devices_platform"),
    )
    op.create_index("ix_devices_owner", "devices", ["owner_id"])

    # 4. guardian_relationships
    op.create_table(
        "guardian_relationships",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("sender_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("profiles.user_id", ondelete="CASCADE"), nullable=False),
        sa.Column("guardian_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("profiles.user_id", ondelete="CASCADE"), nullable=True),
        sa.Column("display_label", sa.String(60), nullable=False),
        sa.Column("invitation_token_hash", sa.String(64), nullable=True, unique=True),
        sa.Column("status", sa.String(16), nullable=False, server_default="pending"),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("timezone('utc', now())")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("timezone('utc', now())")),
        sa.CheckConstraint("status IN ('pending', 'accepted', 'revoked', 'expired')", name="ck_guardian_rel_status"),
        sa.CheckConstraint("guardian_id IS NULL OR sender_id <> guardian_id", name="ck_guardian_no_self_invite"),
    )
    op.create_index("ix_guardian_rel_sender", "guardian_relationships", ["sender_id", "status"])
    op.create_index("ix_guardian_rel_guardian", "guardian_relationships", ["guardian_id", "status"])
    op.create_index(
        "uq_guardian_active_pair",
        "guardian_relationships",
        ["sender_id", "guardian_id"],
        unique=True,
        postgresql_where=sa.text("status IN ('pending', 'accepted') AND guardian_id IS NOT NULL"),
    )

    # 5. guardian_policies
    op.create_table(
        "guardian_policies",
        sa.Column("sender_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("profiles.user_id", ondelete="CASCADE"), primary_key=True),
        sa.Column("enabled", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("threshold_paise", sa.BigInteger(), nullable=True),
        sa.Column("notify_levels", postgresql.JSONB(), nullable=False, server_default=sa.text("'[\"HIGH\"]'::jsonb")),
        sa.Column("timeout_seconds", sa.Integer(), nullable=False, server_default="300"),
        sa.Column(
            "share_fields",
            postgresql.JSONB(),
            nullable=False,
            server_default=sa.text("jsonb_build_object('amount', true, 'masked_receiver', true, 'reason_codes', true)"),
        ),
        sa.Column("version", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("timezone('utc', now())")),
        sa.CheckConstraint("threshold_paise IS NULL OR threshold_paise > 0", name="ck_gp_threshold"),
        sa.CheckConstraint("timeout_seconds BETWEEN 60 AND 900", name="ck_gp_timeout"),
    )

    # 6. assessments (no raw VPA or URI stored)
    op.create_table(
        "assessments",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("owner_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("profiles.user_id", ondelete="CASCADE"), nullable=False),
        sa.Column("request_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("revision", sa.Integer(), nullable=False),
        sa.Column("draft_hash", sa.String(64), nullable=False),
        sa.Column("amount_paise", sa.BigInteger(), nullable=False),
        sa.Column("schema_version", sa.String(16), nullable=False),
        sa.Column("model_version", sa.String(32), nullable=True),
        sa.Column("policy_version", sa.String(32), nullable=False),
        sa.Column("mode", sa.String(24), nullable=False),
        sa.Column("risk_score", sa.Integer(), nullable=True),
        sa.Column("risk_level", sa.String(16), nullable=False),
        sa.Column("coverage", sa.String(16), nullable=False),
        sa.Column("evidence", postgresql.JSONB(), nullable=False, server_default=sa.text("'[]'::jsonb")),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("retain_until", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("timezone('utc', now())")),
        sa.CheckConstraint("revision >= 0", name="ck_assessments_revision"),
        sa.CheckConstraint("amount_paise > 0", name="ck_assessments_amount_positive"),
        sa.CheckConstraint("risk_score IS NULL OR (risk_score BETWEEN 0 AND 100)", name="ck_assessments_score"),
        sa.CheckConstraint("risk_level IN ('LOW', 'MEDIUM', 'HIGH', 'INCOMPLETE')", name="ck_assessments_level"),
        sa.CheckConstraint("mode IN ('ONLINE_HYBRID', 'RULES_ONLY', 'OFFLINE_RULES', 'INCOMPLETE')", name="ck_assessments_mode"),
    )
    op.create_index("ix_assessments_owner_time", "assessments", ["owner_id", "created_at"])
    op.create_index("ix_assessments_request_rev", "assessments", ["request_id", "revision"])

    # 7. guardian_alerts
    op.create_table(
        "guardian_alerts",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("assessment_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("assessments.id", ondelete="CASCADE"), nullable=False),
        sa.Column("relationship_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("guardian_relationships.id", ondelete="CASCADE"), nullable=False),
        sa.Column("request_revision", sa.Integer(), nullable=False),
        sa.Column("policy_version", sa.String(32), nullable=False),
        sa.Column("minimal_summary", postgresql.JSONB(), nullable=False, server_default=sa.text("'{}'::jsonb")),
        sa.Column("status", sa.String(24), nullable=False, server_default="QUEUED"),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("retain_until", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("timezone('utc', now())")),
        sa.UniqueConstraint("assessment_id", "relationship_id", name="uq_guardian_alert_assessment_rel"),
        sa.UniqueConstraint("request_revision", "relationship_id", "policy_version", name="uq_guardian_alert_rev_rel_policy"),
        sa.CheckConstraint(
            "status IN ('QUEUED', 'SUBMITTED', 'RECEIPT_ACCEPTED', 'DEVICE_ACKNOWLEDGED', 'FAILED', 'EXPIRED')",
            name="ck_guardian_alerts_status",
        ),
    )
    op.create_index("ix_guardian_alerts_rel_time", "guardian_alerts", ["relationship_id", "created_at"])

    # 8. guardian_responses
    op.create_table(
        "guardian_responses",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("alert_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("guardian_alerts.id", ondelete="CASCADE"), nullable=False),
        sa.Column("responder_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("profiles.user_id", ondelete="CASCADE"), nullable=False),
        sa.Column("advice", sa.String(40), nullable=False),
        sa.Column("note", sa.String(200), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("timezone('utc', now())")),
        sa.UniqueConstraint("alert_id", name="uq_guardian_response_per_alert"),
        sa.CheckConstraint("advice IN ('RECOMMEND_CANCEL', 'LOOKS_OKAY_AFTER_VERIFICATION')", name="ck_guardian_response_advice"),
    )

    # 9. notification_outbox
    op.create_table(
        "notification_outbox",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("event_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("recipient_user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("profiles.user_id", ondelete="CASCADE"), nullable=False),
        sa.Column("payload_ref", postgresql.JSONB(), nullable=False, server_default=sa.text("'{}'::jsonb")),
        sa.Column("delivery_state", sa.String(24), nullable=False, server_default="QUEUED"),
        sa.Column("attempts", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("next_attempt_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("timezone('utc', now())")),
        sa.UniqueConstraint("event_id", name="uq_outbox_event_id"),
        sa.CheckConstraint(
            "delivery_state IN ('QUEUED', 'SUBMITTED', 'RECEIPT_ACCEPTED', 'DEVICE_ACKNOWLEDGED', 'FAILED', 'EXPIRED')",
            name="ck_outbox_state",
        ),
    )
    op.create_index("ix_outbox_retry", "notification_outbox", ["delivery_state", "next_attempt_at"])

    # 10. audit_events
    op.create_table(
        "audit_events",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("actor_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("action", sa.String(64), nullable=False),
        sa.Column("target_opaque_id", sa.String(128), nullable=False),
        sa.Column("outcome", sa.String(32), nullable=False),
        sa.Column("retain_until", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("timezone('utc', now())")),
    )
    op.create_index("ix_audit_actor_time", "audit_events", ["actor_id", "created_at"])

    # 11. awareness_content
    op.create_table(
        "awareness_content",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("locale", sa.String(10), nullable=False),
        sa.Column("category", sa.String(64), nullable=False),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("body_markdown", sa.Text(), nullable=False),
        sa.Column("version", sa.String(16), nullable=False),
        sa.Column("publication_status", sa.String(16), nullable=False, server_default="draft"),
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint("publication_status IN ('draft', 'reviewed', 'published', 'archived')", name="ck_awareness_pub_status"),
    )
    op.create_index("ix_awareness_locale_status", "awareness_content", ["locale", "publication_status"])

    # 12. incident_reports (optional P1)
    op.create_table(
        "incident_reports",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("owner_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("profiles.user_id", ondelete="CASCADE"), nullable=False),
        sa.Column("redacted_details", postgresql.JSONB(), nullable=False, server_default=sa.text("'{}'::jsonb")),
        sa.Column("status", sa.String(24), nullable=False, server_default="saved"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("timezone('utc', now())")),
    )
    op.create_index("ix_incident_owner_time", "incident_reports", ["owner_id", "created_at"])

    # 13. idempotency_keys
    op.create_table(
        "idempotency_keys",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("actor_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("operation", sa.String(64), nullable=False),
        sa.Column("draft_revision", sa.Integer(), nullable=False),
        sa.Column("idempotency_key", sa.String(128), nullable=False),
        sa.Column("body_hash", sa.String(64), nullable=False),
        sa.Column("status_code", sa.Integer(), nullable=False),
        sa.Column("response_body", postgresql.JSONB(), nullable=False, server_default=sa.text("'{}'::jsonb")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("timezone('utc', now())")),
        sa.UniqueConstraint("actor_id", "operation", "draft_revision", "idempotency_key", name="uq_idempotency_scope"),
    )

    # Enable deny-by-default RLS on EVERY table
    for table in ALL_TABLES:
        op.execute(f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY;")
        op.execute(f"ALTER TABLE {table} FORCE ROW LEVEL SECURITY;")
        op.execute(f"REVOKE ALL ON TABLE {table} FROM PUBLIC;")

    # Least-privilege grants to authenticated role (RLS governs exact rows)
    op.execute("GRANT SELECT, UPDATE ON profiles TO authenticated;")
    op.execute("GRANT SELECT, INSERT ON consent_events TO authenticated;")
    op.execute("GRANT SELECT, INSERT, UPDATE, DELETE ON devices TO authenticated;")
    op.execute("GRANT SELECT, INSERT, UPDATE ON guardian_relationships TO authenticated;")
    op.execute("GRANT SELECT, INSERT, UPDATE ON guardian_policies TO authenticated;")
    op.execute("GRANT SELECT ON assessments TO authenticated;")
    op.execute("GRANT SELECT ON guardian_alerts TO authenticated;")
    op.execute("GRANT SELECT, INSERT ON guardian_responses TO authenticated;")
    op.execute("GRANT SELECT ON awareness_content TO authenticated;")
    op.execute("GRANT SELECT, INSERT, DELETE ON incident_reports TO authenticated;")
    # notification_outbox, audit_events, idempotency_keys intentionally NO direct authenticated grant (server-only)

    # Owner-scoped policies
    op.execute("CREATE POLICY profiles_owner_select ON profiles FOR SELECT TO authenticated USING (user_id = auth.uid());")
    op.execute("CREATE POLICY profiles_owner_update ON profiles FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());")

    op.execute("CREATE POLICY consent_owner_select ON consent_events FOR SELECT TO authenticated USING (user_id = auth.uid());")
    op.execute("CREATE POLICY consent_owner_insert ON consent_events FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());")

    op.execute("CREATE POLICY devices_owner_all ON devices FOR ALL TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());")

    op.execute("CREATE POLICY gp_owner_all ON guardian_policies FOR ALL TO authenticated USING (sender_id = auth.uid()) WITH CHECK (sender_id = auth.uid());")

    op.execute("CREATE POLICY assessments_owner_select ON assessments FOR SELECT TO authenticated USING (owner_id = auth.uid());")

    op.execute("CREATE POLICY incident_owner_all ON incident_reports FOR ALL TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());")

    op.execute("CREATE POLICY awareness_published_select ON awareness_content FOR SELECT TO authenticated USING (publication_status = 'published');")

    # Relationship policies: sender or guardian on their own row ONLY
    op.execute(
        """
        CREATE POLICY guardian_rel_party_select ON guardian_relationships
        FOR SELECT TO authenticated
        USING (sender_id = auth.uid() OR guardian_id = auth.uid());
        """
    )
    op.execute(
        """
        CREATE POLICY guardian_rel_sender_insert ON guardian_relationships
        FOR INSERT TO authenticated
        WITH CHECK (sender_id = auth.uid() AND status = 'pending');
        """
    )
    op.execute(
        """
        CREATE POLICY guardian_rel_party_update ON guardian_relationships
        FOR UPDATE TO authenticated
        USING (sender_id = auth.uid() OR guardian_id = auth.uid())
        WITH CHECK (sender_id = auth.uid() OR guardian_id = auth.uid());
        """
    )

    # Alert policies: sender sees own alerts; guardian sees ONLY alerts for ACCEPTED relationships
    op.execute(
        """
        CREATE POLICY guardian_alerts_scoped_select ON guardian_alerts
        FOR SELECT TO authenticated
        USING (
          EXISTS (
            SELECT 1 FROM guardian_relationships r
            WHERE r.id = guardian_alerts.relationship_id
              AND (
                r.sender_id = auth.uid()
                OR (r.guardian_id = auth.uid() AND r.status = 'accepted')
              )
          )
        );
        """
    )

    # Response policies: accepted guardian writes own response; sender or accepted guardian reads
    op.execute(
        """
        CREATE POLICY guardian_responses_scoped_select ON guardian_responses
        FOR SELECT TO authenticated
        USING (
          EXISTS (
            SELECT 1 FROM guardian_alerts a
            JOIN guardian_relationships r ON r.id = a.relationship_id
            WHERE a.id = guardian_responses.alert_id
              AND (
                r.sender_id = auth.uid()
                OR (r.guardian_id = auth.uid() AND r.status = 'accepted')
              )
          )
        );
        """
    )
    op.execute(
        """
        CREATE POLICY guardian_responses_accepted_insert ON guardian_responses
        FOR INSERT TO authenticated
        WITH CHECK (
          responder_id = auth.uid()
          AND EXISTS (
            SELECT 1 FROM guardian_alerts a
            JOIN guardian_relationships r ON r.id = a.relationship_id
            WHERE a.id = guardian_responses.alert_id
              AND r.guardian_id = auth.uid()
              AND r.status = 'accepted'
          )
        );
        """
    )


def downgrade() -> None:
    for table in reversed(ALL_TABLES):
        op.drop_table(table)
