/**
 * Shared PAUSE Safe Pay /api/v1 TypeScript types (version 1.0).
 * Generated/aligned from services/backend Pydantic schemas & packages/contracts/openapi.json.
 */

export const CONTRACT_SCHEMA_VERSION = '1.0' as const;
export const MAX_AMOUNT_PAISE = 9_999_999_999;

export const ALLOWLISTED_FEATURES = [
  'amount',
  'amount_to_baseline_ratio',
  'is_new_receiver',
  'receiver_request_count',
  'payment_velocity_24h',
  'payment_purpose',
  'payment_source',
  'active_call',
  'call_duration_seconds',
  'recent_remote_app_install',
  'recent_remote_app_usage',
  'communication_app_switch_count',
  'unusual_session_time',
  'amount_entry_duration_ms',
  'amount_edit_count',
  'receiver_edit_count',
  'receiver_id_pasted',
  'session_duration_seconds',
  'previous_warning_dismissals',
  'history_count',
] as const;

export type FeatureName = (typeof ALLOWLISTED_FEATURES)[number];
export type PlatformName = 'android' | 'ios';
export type SignalAvailability =
  | 'observed'
  | 'derived'
  | 'permission_denied'
  | 'unsupported'
  | 'stale'
  | 'not_applicable'
  | 'no_history'
  | 'error';
export type RiskMode = 'ONLINE_HYBRID' | 'RULES_ONLY' | 'OFFLINE_RULES' | 'INCOMPLETE';
export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'INCOMPLETE';
export type CoverageLevel = 'FULL' | 'PARTIAL' | 'LIMITED' | 'NONE';
export type EvidenceType = 'OBSERVED' | 'DERIVED' | 'UNAVAILABLE';
export type InterventionAction =
  | 'ALLOW_HANDOFF'
  | 'ASK_PURPOSE'
  | 'COOLING_OFF'
  | 'LIMITED_REVIEW';
export type PaymentSource = 'qr' | 'upi_id' | 'saved_contact' | 'shared_link' | 'unknown';
export type PaymentPurpose =
  | 'unknown'
  | 'personal'
  | 'shopping'
  | 'services'
  | 'investment'
  | 'prize_refund'
  | 'job_fee'
  | 'loan_fee'
  | 'official_fee'
  | 'other';

export interface ErrorEnvelope {
  code: string;
  message: string;
  retryable: boolean;
  request_id: string;
}

export interface HealthResponse {
  status: 'ok';
  service: string;
  version: string;
  app_env: string;
}

export interface ReadinessResponse {
  status: 'ready' | 'degraded';
  model_loaded: boolean;
  model_version: string | null;
  policy_version: string | null;
  mode: 'ONLINE_HYBRID' | 'RULES_ONLY' | 'RULES_ONLY_PENDING';
  checked_at: string;
  notes: string[];
}

export interface SignalMeta {
  availability: SignalAvailability;
  source: string;
  observed_at?: string | null;
}

export interface RiskFeatures {
  amount: number;
  amount_to_baseline_ratio: number | null;
  is_new_receiver: boolean | null;
  receiver_request_count: number | null;
  payment_velocity_24h: number | null;
  payment_purpose: PaymentPurpose | null;
  payment_source: PaymentSource | null;
  active_call: boolean | null;
  call_duration_seconds: number | null;
  recent_remote_app_install: boolean | null;
  recent_remote_app_usage: boolean | null;
  communication_app_switch_count: number | null;
  unusual_session_time: boolean | null;
  amount_entry_duration_ms: number | null;
  amount_edit_count: number | null;
  receiver_edit_count: number | null;
  receiver_id_pasted: boolean | null;
  session_duration_seconds: number | null;
  previous_warning_dismissals: number | null;
  history_count: number | null;
}

export interface RiskAssessRequest {
  draft_id: string;
  revision: number;
  draft_hash: string;
  schema_version: '1.0';
  platform: PlatformName;
  amount_paise: number;
  features: RiskFeatures;
  availability: Partial<Record<FeatureName, SignalMeta>>;
}

export interface RiskReassessRequest extends RiskAssessRequest {
  prior_assessment_id: string;
  purpose_answer?: PaymentPurpose | null;
}

export interface EvidenceItem {
  code: string;
  type: EvidenceType;
  value?: string | number | boolean | null;
  source: string;
  observed_at?: string | null;
}

export interface InterventionPolicy {
  action: InterventionAction;
  duration_seconds: number;
  guardian_eligible: boolean;
}

export interface RiskAssessResponse {
  assessment_id: string;
  draft_id: string;
  revision: number;
  draft_hash: string;
  schema_version: string;
  model_version: string | null;
  policy_version: string;
  mode: RiskMode;
  risk_score: number | null;
  risk_level: RiskLevel;
  coverage: CoverageLevel;
  applicable_count: number;
  available_count: number;
  evidence: EvidenceItem[];
  unavailable_checks: string[];
  expires_at: string;
  intervention: InterventionPolicy;
}

export interface RiskConfigResponse {
  schema_version: string;
  policy_version: string | null;
  config_checksum: string | null;
  rules_ready: boolean;
  model_ready: boolean;
}
