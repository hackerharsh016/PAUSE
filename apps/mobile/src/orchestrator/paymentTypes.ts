/**
 * Pure payment orchestrator types (Task 07).
 * Exhaustive unions enforce valid transitions and prevent UI side effects
 * from ever bypassing risk gates or launching payments directly.
 */

import type { RiskAssessResponse, PaymentPurpose } from '../../../../packages/contracts/src/api';
import type { FrozenDraftSnapshot } from '../stores/paymentDraftStore';

export type PaymentPhase =
  | 'IDLE'
  | 'DRAFT_FROZEN'
  | 'ASSESSING'
  | 'LOW_READY'
  | 'MEDIUM_WARNING'
  | 'PURPOSE_QUESTION'
  | 'REASSESSING'
  | 'PURPOSE_RESULT'
  | 'HIGH_INTERVENTION'
  | 'COOLING_OFF'
  | 'FINAL_REVIEW'
  | 'OFFLINE_LIMITED'
  | 'LAUNCHING'
  | 'HANDOFF_DEMO'
  | 'PRE_LAUNCH_REJECTED'
  | 'OUTCOME_PROVIDER_SUCCESS_UNVERIFIED'
  | 'OUTCOME_DEMO_COMPLETED'
  | 'OUTCOME_UNKNOWN'
  | 'OUTCOME_FAILED'
  | 'OUTCOME_CANCELLED'
  | 'CANCELLED';

export type RequestOutcome =
  | 'CANCELLED_BY_USER'
  | 'PRE_LAUNCH_REJECTED'
  | 'DEMO_PREVIEW_COMPLETED'
  | 'PROVIDER_REPORTED_SUCCESS_UNVERIFIED'
  | 'UNKNOWN'
  | 'FAILED'
  | 'RETURNED_CANCELLED';

export interface CooldownState {
  draftId: string;
  revision: number;
  draftHash: string;
  assessmentId: string;
  evidenceKey: string;
  durationSeconds: number;
  startedAtUtcMs: number;
  deadlineUtcMs: number;
  startedMonotonicMs: number;
  deadlineMonotonicMs: number;
  bootId: string;
  completed: boolean;
  clockUncertain: boolean;
}

export interface LaunchAttemptRecord {
  attemptId: string;
  draftId: string;
  revision: number;
  providerPackage: string;
  isDemoAdapter: boolean;
  startedAtIso: string;
  outcome: RequestOutcome | null;
  detail: string | null;
}

export interface RequestHistoryRecord {
  id: string;
  requestId: string;
  draftId: string;
  revision: number;
  amountPaise: number;
  receiverLabel: string;
  receiverMasked: string;
  providerLabel: string;
  providerPackage: string | null;
  outcome: RequestOutcome;
  verifiedSettlementStatus: 'UNVERIFIED'; // Never VERIFIED without authorised bank proof
  riskScore: number | null;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'INCOMPLETE' | null;
  riskMode: 'ONLINE_HYBRID' | 'RULES_ONLY' | 'OFFLINE_RULES' | 'INCOMPLETE' | null;
  modelVersion: string | null;
  policyVersion: string | null;
  evidenceCodes: string[];
  unavailableChecks: string[];
  isDemo: boolean;
  excludeFromBaseline: boolean;
  detail: string | null;
  createdAt: string;
}

export interface OrchestratorState {
  phase: PaymentPhase;
  attemptSeq: number;
  activeAttemptId: string | null;
  frozenDraft: FrozenDraftSnapshot | null;
  draftHash: string | null;
  assessment: RiskAssessResponse | null;
  priorAssessment: RiskAssessResponse | null;
  isOfflineFallback: boolean;
  fallbackReason: string | null;
  selectedPurpose: PaymentPurpose | null;
  mediumAcknowledged: boolean;
  offlineAcknowledged: boolean;
  cooldown: CooldownState | null;
  launchAttempt: LaunchAttemptRecord | null;
  launchedAttemptIds: string[];
  rejectionReason: string | null;
  outcomeDetail: string | null;
  isForeground: boolean;
  lastError: string | null;
}

export type PaymentEvent =
  | {
      type: 'START_ASSESSMENT';
      attemptId: string;
      draft: FrozenDraftSnapshot;
      draftHash: string;
      nowUtcMs: number;
    }
  | {
      type: 'ASSESSMENT_RESOLVED';
      attemptId: string;
      draftId: string;
      revision: number;
      draftHash: string;
      response: RiskAssessResponse;
      isOfflineFallback: boolean;
      fallbackReason: string | null;
      nowUtcMs: number;
      providerEligible: boolean;
    }
  | {
      type: 'PREFLIGHT_REFRESHED';
      attemptId: string;
      draftId: string;
      revision: number;
      draftHash: string;
      response: RiskAssessResponse;
      isOfflineFallback: boolean;
      fallbackReason: string | null;
      nowUtcMs: number;
    }
  | {
      type: 'ASSESSMENT_FAILED';
      attemptId: string;
      reason: string;
    }
  | { type: 'OPEN_PURPOSE_QUESTION' }
  | { type: 'SELECT_PURPOSE'; purpose: PaymentPurpose }
  | { type: 'SUBMIT_PURPOSE'; attemptId: string; purpose: PaymentPurpose }
  | { type: 'ACKNOWLEDGE_MEDIUM' }
  | { type: 'ACKNOWLEDGE_OFFLINE' }
  | {
      type: 'START_COOLDOWN';
      durationSeconds: number;
      nowUtcMs: number;
      monotonicMs: number;
      bootId: string;
    }
  | {
      type: 'CHECK_COOLDOWN';
      nowUtcMs: number;
      monotonicMs: number;
      bootId: string;
    }
  | { type: 'OPEN_FINAL_REVIEW' }
  | {
      type: 'REQUEST_LAUNCH';
      launchAttemptId: string;
      nowUtcMs: number;
      nowIso: string;
      providerEligible: boolean;
    }
  | { type: 'PRE_LAUNCH_REJECTED'; reason: string }
  | { type: 'LAUNCH_RETURNED'; outcome: Exclude<RequestOutcome, 'CANCELLED_BY_USER' | 'PRE_LAUNCH_REJECTED'>; detail: string }
  | { type: 'APP_BACKGROUNDED' }
  | { type: 'APP_FOREGROUNDED' }
  | { type: 'DRAFT_EDITED_ABORT' }
  | { type: 'USER_CANCEL'; reason?: string }
  | { type: 'RECOVER_PERSISTED_LAUNCHING'; nowIso: string }
  | {
      type: 'RESTORE_COOLDOWN';
      draft: FrozenDraftSnapshot;
      draftHash: string;
      assessment: RiskAssessResponse;
      cooldown: CooldownState;
    }
  | { type: 'RESET' };

export const INITIAL_ORCHESTRATOR_STATE: OrchestratorState = {
  phase: 'IDLE',
  attemptSeq: 0,
  activeAttemptId: null,
  frozenDraft: null,
  draftHash: null,
  assessment: null,
  priorAssessment: null,
  isOfflineFallback: false,
  fallbackReason: null,
  selectedPurpose: null,
  mediumAcknowledged: false,
  offlineAcknowledged: false,
  cooldown: null,
  launchAttempt: null,
  launchedAttemptIds: [],
  rejectionReason: null,
  outcomeDetail: null,
  isForeground: true,
  lastError: null,
};
