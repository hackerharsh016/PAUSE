/**
 * Runtime Zod schemas mirroring services/backend Pydantic v2 contracts (schema v1.0).
 * Validated on every API response before mobile UI consumes it.
 */

import { z } from 'zod';

export const ErrorEnvelopeSchema = z
  .object({
    code: z.string(),
    message: z.string(),
    retryable: z.boolean(),
    request_id: z.string(),
  })
  .strict();

export const HealthResponseSchema = z
  .object({
    status: z.literal('ok'),
    service: z.string(),
    version: z.string(),
    app_env: z.string(),
  })
  .strict();

export const ReadinessResponseSchema = z
  .object({
    status: z.enum(['ready', 'degraded']),
    model_loaded: z.boolean(),
    model_version: z.string().nullable(),
    policy_version: z.string().nullable(),
    mode: z.enum(['ONLINE_HYBRID', 'RULES_ONLY', 'RULES_ONLY_PENDING']),
    checked_at: z.string(),
    notes: z.array(z.string()),
  })
  .strict();

export const RiskConfigResponseSchema = z
  .object({
    schema_version: z.string(),
    policy_version: z.string().nullable(),
    config_checksum: z.string().nullable(),
    rules_ready: z.boolean(),
    model_ready: z.boolean(),
  })
  .strict();

export const EvidenceItemSchema = z
  .object({
    code: z.string(),
    type: z.enum(['OBSERVED', 'DERIVED', 'UNAVAILABLE']),
    value: z.union([z.string(), z.number(), z.boolean(), z.null()]).optional(),
    source: z.string(),
    observed_at: z.string().nullable().optional(),
  })
  .strict();

export const InterventionPolicySchema = z
  .object({
    action: z.enum(['ALLOW_HANDOFF', 'ASK_PURPOSE', 'COOLING_OFF', 'LIMITED_REVIEW']),
    duration_seconds: z.number().int().min(0),
    guardian_eligible: z.boolean(),
  })
  .strict();

export const RiskAssessResponseSchema = z
  .object({
    assessment_id: z.string().uuid(),
    draft_id: z.string().uuid(),
    revision: z.number().int().min(0),
    draft_hash: z.string().regex(/^[0-9a-f]{64}$/),
    schema_version: z.string(),
    model_version: z.string().nullable(),
    policy_version: z.string(),
    mode: z.enum(['ONLINE_HYBRID', 'RULES_ONLY', 'OFFLINE_RULES', 'INCOMPLETE']),
    risk_score: z.number().int().min(0).max(100).nullable(),
    risk_level: z.enum(['LOW', 'MEDIUM', 'HIGH', 'INCOMPLETE']),
    coverage: z.enum(['FULL', 'PARTIAL', 'LIMITED', 'NONE']),
    applicable_count: z.number().int().min(0),
    available_count: z.number().int().min(0),
    evidence: z.array(EvidenceItemSchema),
    unavailable_checks: z.array(z.string()),
    expires_at: z.string(),
    intervention: InterventionPolicySchema,
  })
  .strict();

const RelationshipStatusSchema = z.enum(['pending', 'accepted', 'revoked', 'expired']);
const DeliveryStatusSchema = z.enum([
  'QUEUED',
  'SUBMITTED',
  'RECEIPT_ACCEPTED',
  'DEVICE_ACKNOWLEDGED',
  'FAILED',
  'EXPIRED',
]);
const GuardianAdviceSchema = z.enum(['RECOMMEND_CANCEL', 'LOOKS_OKAY_AFTER_VERIFICATION']);

export const GuardianInviteResponseSchema = z
  .object({
    relationship_id: z.string().uuid(),
    status: RelationshipStatusSchema,
    expires_at: z.string(),
    invitation_token_once: z.string().nullable().optional(),
  })
  .strict();

export const GuardianRelationshipSummarySchema = z
  .object({
    id: z.string().uuid(),
    sender_id: z.string().uuid(),
    guardian_id: z.string().uuid().nullable(),
    status: RelationshipStatusSchema,
    display_label: z.string(),
    expires_at: z.string().nullable(),
    created_at: z.string(),
  })
  .strict();

export const GuardianRelationshipListSchema = z.array(GuardianRelationshipSummarySchema);

export const GuardianPolicyResponseSchema = z
  .object({
    enabled: z.boolean(),
    threshold_paise: z.number().int().nullable(),
    notify_levels: z.array(z.enum(['MEDIUM', 'HIGH'])),
    timeout_seconds: z.number().int().min(60).max(900),
    share_amount: z.boolean(),
    share_masked_receiver: z.boolean(),
    share_reason_codes: z.boolean(),
    version: z.number().int().min(1),
    updated_at: z.string(),
  })
  .strict();

export const GuardianAlertDetailSchema = z
  .object({
    alert_id: z.string().uuid(),
    assessment_id: z.string().uuid(),
    relationship_id: z.string().uuid(),
    draft_revision: z.number().int().min(0),
    delivery_status: DeliveryStatusSchema,
    amount_paise: z.number().int().nullable().optional(),
    masked_receiver: z.string().nullable().optional(),
    reason_codes: z.array(z.string()),
    expires_at: z.string(),
    advice: GuardianAdviceSchema.nullable().optional(),
  })
  .strict();

export const GuardianResponseResultSchema = z
  .object({
    alert_id: z.string().uuid(),
    advice: GuardianAdviceSchema,
    status: z.string(),
    responded_at: z.string(),
  })
  .strict();

export const DeviceRegisterResponseSchema = z
  .object({
    device_id: z.string().uuid(),
    platform: z.enum(['android', 'ios']),
    registered_at: z.string(),
  })
  .strict();

export const NotificationInboxItemSchema = z
  .object({
    notification_id: z.string().uuid(),
    category: z.enum(['guardian', 'safety']),
    title: z.string(),
    subtitle: z.string(),
    alert_id: z.string().uuid().nullable().optional(),
    expired: z.boolean(),
    read: z.boolean(),
    created_at: z.string(),
  })
  .strict();

export const NotificationInboxListSchema = z.array(NotificationInboxItemSchema);

export const PrivacyActionResponseSchema = z
  .object({
    request_id: z.string().uuid(),
    status: z.enum(['QUEUED', 'COMPLETED', 'PENDING_MANUAL_REVIEW']),
    note: z.string(),
  })
  .strict();

export const ScamCheckResponseSchema = z
  .object({
    indicator_level: z.string(),
    findings: z.array(
      z.object({
        code: z.string(),
        severity: z.string(),
        explanation: z.string(),
      }),
    ),
    redacted_preview: z.string(),
    contains_upi_uri: z.boolean(),
    contains_unsafe_scheme: z.boolean(),
    disclaimer: z.string(),
  })
  .strict();

export const ProfileSyncResponseSchema = z
  .object({
    user_id: z.string().uuid(),
    locale: z.string(),
    status: z.string(),
    synced_to_postgres: z.boolean(),
  })
  .strict();
