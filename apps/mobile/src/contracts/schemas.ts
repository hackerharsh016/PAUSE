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
