/**
 * Pure deterministic payment intervention reducer (Task 07).
 *
 * Security & correctness invariants:
 * - Zero network, SQLite, navigation, or native module side effects inside this file.
 * - Single-flight assessment: double-tap START_ASSESSMENT while ASSESSING/REASSESSING is ignored.
 * - Stale/mismatched response (attemptId, draftId, revision, draftHash) is discarded.
 * - Expired assessment (expires_at <= nowUtcMs) is rejected -> OFFLINE_LIMITED.
 * - LOW_READY requires ONLINE_HYBRID + FULL/PARTIAL coverage + eligible provider + foreground.
 * - Cooldown never shortens on clock rollback or restarts when evidenceKey is unchanged.
 * - Atomic single launch: each launchAttemptId can transition to LAUNCHING at most once.
 * - App kill/crash while LAUNCHING recovers strictly to OUTCOME_UNKNOWN.
 * - Never emits VERIFIED_SUCCESS settlement status.
 */

import type { RiskAssessResponse } from '../../../../packages/contracts/src/api';
import { buildCooldownState, evaluateCooldown } from './clock';
import {
  INITIAL_ORCHESTRATOR_STATE,
  type OrchestratorState,
  type PaymentEvent,
} from './paymentTypes';

export function buildEvidenceKey(assessment: RiskAssessResponse): string {
  const codes = assessment.evidence
    .map((e) => e.code)
    .sort()
    .join('|');
  return `${assessment.draft_hash}:${assessment.risk_level}:${assessment.risk_score ?? 'null'}:${codes}`;
}

function isAssessmentExpired(assessment: RiskAssessResponse, nowUtcMs: number): boolean {
  const expMs = Date.parse(assessment.expires_at);
  return Number.isNaN(expMs) || expMs <= nowUtcMs;
}

function isLowHandoffEligible(
  state: OrchestratorState,
  response: RiskAssessResponse,
  nowUtcMs: number,
  providerEligible: boolean,
): boolean {
  return (
    response.risk_level === 'LOW' &&
    response.mode === 'ONLINE_HYBRID' &&
    (response.coverage === 'FULL' || response.coverage === 'PARTIAL') &&
    !isAssessmentExpired(response, nowUtcMs) &&
    providerEligible &&
    state.isForeground
  );
}

export function paymentReducer(state: OrchestratorState, event: PaymentEvent): OrchestratorState {
  switch (event.type) {
    case 'START_ASSESSMENT': {
      // Single-flight guard: ignore duplicate Pay taps while already assessing or launching
      if (state.phase === 'ASSESSING' || state.phase === 'REASSESSING' || state.phase === 'LAUNCHING') {
        return state;
      }
      return {
        ...INITIAL_ORCHESTRATOR_STATE,
        attemptSeq: state.attemptSeq + 1,
        phase: 'ASSESSING',
        activeAttemptId: event.attemptId,
        frozenDraft: event.draft,
        draftHash: event.draftHash,
        isForeground: state.isForeground,
        launchedAttemptIds: state.launchedAttemptIds,
        // Preserve completed cooldown ONLY if same draft/hash/revision
        cooldown:
          state.cooldown &&
          state.cooldown.draftId === event.draft.draftId &&
          state.cooldown.revision === event.draft.revision &&
          state.cooldown.draftHash === event.draftHash
            ? state.cooldown
            : null,
      };
    }

    case 'ASSESSMENT_RESOLVED': {
      if (state.phase !== 'ASSESSING' && state.phase !== 'REASSESSING') {
        return state;
      }
      // Strict stale/race discard check
      if (
        event.attemptId !== state.activeAttemptId ||
        !state.frozenDraft ||
        event.draftId !== state.frozenDraft.draftId ||
        event.revision !== state.frozenDraft.revision ||
        event.draftHash !== state.draftHash
      ) {
        return state;
      }

      const res = event.response;
      if (isAssessmentExpired(res, event.nowUtcMs)) {
        return {
          ...state,
          phase: 'OFFLINE_LIMITED',
          activeAttemptId: null,
          assessment: res,
          isOfflineFallback: true,
          fallbackReason: 'expired_assessment_response',
          offlineAcknowledged: false,
        };
      }

      const wasReassess = state.phase === 'REASSESSING';
      const evidenceKey = buildEvidenceKey(res);
      const preservedCooldown =
        state.cooldown && state.cooldown.evidenceKey === evidenceKey ? state.cooldown : null;

      // Offline fallback or INCOMPLETE/RULES_ONLY without HIGH escalation -> Screen 34
      if (
        (event.isOfflineFallback || res.mode === 'OFFLINE_RULES' || res.risk_level === 'INCOMPLETE') &&
        res.risk_level !== 'HIGH'
      ) {
        return {
          ...state,
          phase: 'OFFLINE_LIMITED',
          activeAttemptId: null,
          assessment: res,
          isOfflineFallback: event.isOfflineFallback,
          fallbackReason: event.fallbackReason,
          offlineAcknowledged: false,
          cooldown: preservedCooldown,
        };
      }

      if (res.risk_level === 'HIGH') {
        return {
          ...state,
          phase: 'HIGH_INTERVENTION',
          activeAttemptId: null,
          assessment: res,
          isOfflineFallback: event.isOfflineFallback,
          fallbackReason: event.fallbackReason,
          cooldown: preservedCooldown,
        };
      }

      if (res.risk_level === 'MEDIUM') {
        return {
          ...state,
          phase: wasReassess ? 'PURPOSE_RESULT' : 'MEDIUM_WARNING',
          activeAttemptId: null,
          assessment: res,
          isOfflineFallback: event.isOfflineFallback,
          fallbackReason: event.fallbackReason,
          mediumAcknowledged: false,
          cooldown: preservedCooldown,
        };
      }

      // LOW
      if (wasReassess) {
        return {
          ...state,
          phase: 'PURPOSE_RESULT',
          activeAttemptId: null,
          assessment: res,
          isOfflineFallback: event.isOfflineFallback,
          fallbackReason: event.fallbackReason,
          mediumAcknowledged: true,
        };
      }

      if (isLowHandoffEligible(state, res, event.nowUtcMs, event.providerEligible)) {
        return {
          ...state,
          phase: 'LOW_READY',
          activeAttemptId: null,
          assessment: res,
          isOfflineFallback: event.isOfflineFallback,
          fallbackReason: event.fallbackReason,
        };
      }

      return {
        ...state,
        phase: 'OFFLINE_LIMITED',
        activeAttemptId: null,
        assessment: res,
        isOfflineFallback: true,
        fallbackReason: !state.isForeground
          ? 'app_not_foreground'
          : !event.providerEligible
            ? 'provider_not_eligible'
            : 'insufficient_coverage_for_low',
        offlineAcknowledged: false,
      };
    }

    case 'PREFLIGHT_REFRESHED': {
      if (
        !state.frozenDraft ||
        event.draftId !== state.frozenDraft.draftId ||
        event.revision !== state.frozenDraft.revision ||
        event.draftHash !== state.draftHash
      ) {
        return state;
      }
      const res = event.response;
      if (isAssessmentExpired(res, event.nowUtcMs)) {
        return {
          ...state,
          phase: 'OFFLINE_LIMITED',
          assessment: res,
          isOfflineFallback: true,
          fallbackReason: 'expired_preflight_response',
          offlineAcknowledged: false,
        };
      }
      if (event.isOfflineFallback || res.mode === 'OFFLINE_RULES' || res.risk_level === 'INCOMPLETE') {
        return {
          ...state,
          phase: 'OFFLINE_LIMITED',
          assessment: res,
          isOfflineFallback: event.isOfflineFallback,
          fallbackReason: event.fallbackReason,
          offlineAcknowledged: false,
        };
      }
      const newKey = buildEvidenceKey(res);
      const completedSameEvidence =
        Boolean(state.cooldown?.completed) && state.cooldown?.evidenceKey === newKey;
      if (state.phase === 'FINAL_REVIEW' && state.cooldown && (state.cooldown.completed || state.cooldown.clockUncertain)) {
        if (completedSameEvidence || res.risk_level !== 'HIGH') {
          // Do not restart an already-completed cooldown solely because TTL expired with unchanged evidence
          return {
            ...state,
            phase: 'FINAL_REVIEW',
            assessment: res,
            isOfflineFallback: false,
            fallbackReason: null,
          };
        }
        // Materially new/worsened high-risk evidence requires fresh high-risk review
        return {
          ...state,
          phase: 'HIGH_INTERVENTION',
          assessment: res,
          cooldown: null,
          isOfflineFallback: false,
          fallbackReason: null,
        };
      }
      return {
        ...state,
        assessment: res,
        isOfflineFallback: event.isOfflineFallback,
        fallbackReason: event.fallbackReason,
      };
    }

    case 'ASSESSMENT_FAILED': {
      if (state.phase !== 'ASSESSING' && state.phase !== 'REASSESSING') {
        return state;
      }
      return {
        ...state,
        phase: 'OFFLINE_LIMITED',
        activeAttemptId: null,
        isOfflineFallback: true,
        fallbackReason: event.reason,
        offlineAcknowledged: false,
        lastError: event.reason,
      };
    }

    case 'OPEN_PURPOSE_QUESTION': {
      if (state.phase !== 'MEDIUM_WARNING' && state.phase !== 'PURPOSE_RESULT') {
        return state;
      }
      return { ...state, phase: 'PURPOSE_QUESTION' };
    }

    case 'SELECT_PURPOSE': {
      return { ...state, selectedPurpose: event.purpose };
    }

    case 'SUBMIT_PURPOSE': {
      if (state.phase !== 'PURPOSE_QUESTION' && state.phase !== 'MEDIUM_WARNING') {
        return state;
      }
      return {
        ...state,
        phase: 'REASSESSING',
        activeAttemptId: event.attemptId,
        selectedPurpose: event.purpose,
        priorAssessment: state.assessment,
        attemptSeq: state.attemptSeq + 1,
      };
    }

    case 'ACKNOWLEDGE_MEDIUM': {
      if (state.phase !== 'PURPOSE_RESULT' && state.phase !== 'MEDIUM_WARNING') {
        return state;
      }
      return { ...state, mediumAcknowledged: true };
    }

    case 'ACKNOWLEDGE_OFFLINE': {
      if (state.phase !== 'OFFLINE_LIMITED') {
        return state;
      }
      return { ...state, offlineAcknowledged: true };
    }

    case 'START_COOLDOWN': {
      if (state.phase !== 'HIGH_INTERVENTION' || !state.frozenDraft || !state.draftHash || !state.assessment) {
        return state;
      }
      const evidenceKey = buildEvidenceKey(state.assessment);
      // Do NOT restart an already-completed cooldown for identical evidence
      if (state.cooldown && state.cooldown.completed && state.cooldown.evidenceKey === evidenceKey) {
        return { ...state, phase: 'FINAL_REVIEW' };
      }
      // Keep active cooldown if already running for same evidence
      if (state.cooldown && !state.cooldown.completed && state.cooldown.evidenceKey === evidenceKey) {
        return { ...state, phase: 'COOLING_OFF' };
      }
      const cd = buildCooldownState({
        draftId: state.frozenDraft.draftId,
        revision: state.frozenDraft.revision,
        draftHash: state.draftHash,
        assessmentId: state.assessment.assessment_id,
        evidenceKey,
        durationSeconds: event.durationSeconds,
        nowUtcMs: event.nowUtcMs,
        monotonicMs: event.monotonicMs,
        bootId: event.bootId,
      });
      return {
        ...state,
        phase: cd.completed ? 'FINAL_REVIEW' : 'COOLING_OFF',
        cooldown: cd,
      };
    }

    case 'CHECK_COOLDOWN': {
      if (!state.cooldown) return state;
      const check = evaluateCooldown(state.cooldown, event.nowUtcMs, event.monotonicMs, event.bootId);
      if (check.status === 'CLOCK_UNCERTAIN') {
        return {
          ...state,
          cooldown: { ...state.cooldown, clockUncertain: true, completed: false },
          lastError: check.reason,
        };
      }
      if (check.status === 'COMPLETE') {
        return {
          ...state,
          cooldown: { ...state.cooldown, completed: true, clockUncertain: false },
        };
      }
      return state;
    }

    case 'OPEN_FINAL_REVIEW': {
      if (state.phase !== 'COOLING_OFF' || !state.cooldown) {
        return state;
      }
      // Expiry enables final review (NEVER auto-launches!). Clock-uncertain requires review only if complete gate met.
      if (!state.cooldown.completed && !state.cooldown.clockUncertain) {
        return state;
      }
      return { ...state, phase: 'FINAL_REVIEW' };
    }

    case 'REQUEST_LAUNCH': {
      if (!state.frozenDraft || !event.providerEligible || !state.isForeground) {
        return state;
      }
      // Atomic compare-and-set per launchAttemptId (prevents duplicate launch)
      if (state.launchedAttemptIds.includes(event.launchAttemptId)) {
        return state;
      }
      // Strict gate: only approved phases may transition to LAUNCHING
      const allowed =
        state.phase === 'LOW_READY' ||
        (state.phase === 'FINAL_REVIEW' &&
          Boolean(state.cooldown && (state.cooldown.completed || state.cooldown.clockUncertain))) ||
        (state.phase === 'PURPOSE_RESULT' && state.mediumAcknowledged) ||
        (state.phase === 'OFFLINE_LIMITED' && state.offlineAcknowledged);

      if (!allowed) {
        return state;
      }
      if (state.assessment && isAssessmentExpired(state.assessment, event.nowUtcMs)) {
        return {
          ...state,
          phase: 'OFFLINE_LIMITED',
          offlineAcknowledged: false,
          fallbackReason: 'expired_before_launch',
        };
      }
      const nextPhase = state.frozenDraft.isDemoAdapter ? 'HANDOFF_DEMO' : 'LAUNCHING';
      return {
        ...state,
        phase: nextPhase,
        launchedAttemptIds: [...state.launchedAttemptIds, event.launchAttemptId],
        launchAttempt: {
          attemptId: event.launchAttemptId,
          draftId: state.frozenDraft.draftId,
          revision: state.frozenDraft.revision,
          providerPackage: state.frozenDraft.providerPackage ?? 'unknown',
          isDemoAdapter: state.frozenDraft.isDemoAdapter,
          startedAtIso: event.nowIso,
          outcome: null,
          detail: null,
        },
      };
    }

    case 'PRE_LAUNCH_REJECTED': {
      if (state.phase !== 'LAUNCHING' && state.phase !== 'LOW_READY' && state.phase !== 'FINAL_REVIEW' && state.phase !== 'OFFLINE_LIMITED' && state.phase !== 'PURPOSE_RESULT') {
        return state;
      }
      return {
        ...state,
        phase: 'PRE_LAUNCH_REJECTED',
        rejectionReason: event.reason,
        launchAttempt: state.launchAttempt
          ? { ...state.launchAttempt, outcome: 'PRE_LAUNCH_REJECTED', detail: event.reason }
          : null,
      };
    }

    case 'LAUNCH_RETURNED': {
      if (state.phase !== 'LAUNCHING' && state.phase !== 'HANDOFF_DEMO') {
        return state;
      }
      const nextPhase =
        event.outcome === 'DEMO_PREVIEW_COMPLETED'
          ? 'OUTCOME_DEMO_COMPLETED'
          : event.outcome === 'PROVIDER_REPORTED_SUCCESS_UNVERIFIED'
            ? 'OUTCOME_PROVIDER_SUCCESS_UNVERIFIED'
            : event.outcome === 'FAILED'
              ? 'OUTCOME_FAILED'
              : event.outcome === 'RETURNED_CANCELLED'
                ? 'OUTCOME_CANCELLED'
                : 'OUTCOME_UNKNOWN';
      return {
        ...state,
        phase: nextPhase,
        outcomeDetail: event.detail,
        launchAttempt: state.launchAttempt
          ? { ...state.launchAttempt, outcome: event.outcome, detail: event.detail }
          : null,
      };
    }

    case 'APP_BACKGROUNDED':
      return { ...state, isForeground: false };

    case 'APP_FOREGROUNDED':
      return { ...state, isForeground: true };

    case 'DRAFT_EDITED_ABORT':
    case 'USER_CANCEL': {
      if (state.phase === 'LAUNCHING') {
        // Once external activity started, user returning/cancelling cannot undo potential payment -> UNKNOWN
        return {
          ...state,
          phase: 'OUTCOME_UNKNOWN',
          activeAttemptId: null,
          outcomeDetail: 'Returned from external handoff before confirmed status.',
        };
      }
      return {
        ...state,
        phase: 'CANCELLED',
        activeAttemptId: null,
        mediumAcknowledged: false,
        offlineAcknowledged: false,
        outcomeDetail: event.type === 'USER_CANCEL' ? event.reason ?? 'Cancelled by user' : 'Draft edited; re-assessment required.',
      };
    }

    case 'RECOVER_PERSISTED_LAUNCHING': {
      return {
        ...state,
        phase: 'OUTCOME_UNKNOWN',
        activeAttemptId: null,
        outcomeDetail: `App restarted while external handoff was in progress (${event.nowIso}). Check your UPI app before retrying.`,
      };
    }

    case 'RESTORE_COOLDOWN': {
      return {
        ...INITIAL_ORCHESTRATOR_STATE,
        phase: event.cooldown.completed ? 'FINAL_REVIEW' : 'COOLING_OFF',
        frozenDraft: event.draft,
        draftHash: event.draftHash,
        assessment: event.assessment,
        cooldown: event.cooldown,
        isForeground: true,
      };
    }

    case 'RESET':
      return { ...INITIAL_ORCHESTRATOR_STATE };
  }
}
