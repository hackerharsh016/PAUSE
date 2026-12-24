/**
 * Zustand payment orchestrator driving the pure `paymentReducer` (Task 07 + Task 10 persistence & auth wiring).
 *
 * Bridges:
 * - `usePaymentDraftStore` (immutable frozen snapshot & revision invalidation)
 * - `FeatureSnapshotService` + `pause-device-intelligence`
 * - `RiskAssessmentClient` (online-first hybrid API via SessionStore token with OFFLINE_RULES fallback)
 * - `localStore` (SQLite persistence for cooldowns, LAUNCHING crash recovery, and history)
 * - `systemClock` (monotonic + UTC deadline tracking)
 * - `guardianService` (authenticated guardian advisory alert dispatch)
 * - `getUpiAdapter()` + `demoAdapter` (atomic single-launch, zero live launch without gate)
 */

import { create } from 'zustand';
import type { PaymentPurpose, RiskAssessRequest, RiskReassessRequest } from '../../../../packages/contracts/src/api';
import { getDeviceIntelligence } from '../../modules/pause-device-intelligence/src';
import { getUpiAdapter } from '../../modules/pause-upi-adapter/src';
import { getActiveAccessToken } from '../auth/supabaseAuth';
import { loadPersistedRecovery, savePersistedRecovery } from '../database/localStore';
import { buildDummyUpiUri } from '../lib/upiUri';
import { PauseApiClient } from '../services/apiClient';
import { buildFeatureSnapshot } from '../services/featureSnapshotService';
import { guardianService } from '../services/guardianService';
import { RiskAssessmentClient } from '../services/riskAssessmentClient';
import { useOnboardingStore } from '../stores/onboardingStore';
import { usePaymentDraftStore, type FrozenDraftSnapshot } from '../stores/paymentDraftStore';
import { systemClock } from './clock';
import { computeDraftHashHex, sha256Hex } from './draftHash';
import { maskVpaForHistory } from './evidenceCopy';
import { type GuardianAlertSnapshot } from './guardianInterface';
import { useRequestHistoryStore } from './historyStore';
import { paymentReducer } from './paymentReducer';
import {
  INITIAL_ORCHESTRATOR_STATE,
  type OrchestratorState,
  type PaymentEvent,
  type RequestHistoryRecord,
  type RequestOutcome,
} from './paymentTypes';

const DEFAULT_API_BASE = process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://127.0.0.1:8000';
const DEFAULT_COOLING_OFF_SECONDS = 300;

let activeAbortController: AbortController | null = null;
let sharedRiskClient: RiskAssessmentClient | null = null;

function getRiskClient(): RiskAssessmentClient {
  if (!sharedRiskClient) {
    const api = new PauseApiClient({
      baseUrl: DEFAULT_API_BASE,
      getAccessToken: () => getActiveAccessToken(),
      timeoutMs: 10000,
    });
    sharedRiskClient = new RiskAssessmentClient(api, () => systemClock.nowUtcMs());
  }
  return sharedRiskClient;
}

function makeAttemptId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
}

async function resolveIsSignedIn(explicit?: boolean): Promise<boolean> {
  if (explicit !== undefined) return explicit;
  if (useOnboardingStore.getState().mode === 'authenticated') return true;
  const tok = await getActiveAccessToken();
  return Boolean(tok);
}

function syncRecoveryPersistence(state: OrchestratorState): void {
  if (
    (state.phase === 'COOLING_OFF' || state.phase === 'FINAL_REVIEW' || state.phase === 'LAUNCHING') &&
    state.frozenDraft &&
    state.draftHash
  ) {
    void savePersistedRecovery({
      phase: state.phase,
      frozenDraft: state.frozenDraft,
      draftHash: state.draftHash,
      assessment: state.assessment,
      cooldown: state.cooldown,
      isOfflineFallback: state.isOfflineFallback,
      fallbackReason: state.fallbackReason,
      savedAtIso: new Date(systemClock.nowUtcMs()).toISOString(),
    }).catch(() => {});
    return;
  }
  if (
    state.phase === 'IDLE' ||
    state.phase === 'CANCELLED' ||
    state.phase === 'PRE_LAUNCH_REJECTED' ||
    state.phase.startsWith('OUTCOME_')
  ) {
    void savePersistedRecovery(null).catch(() => {});
  }
}

function recordOutcomeToHistory(state: OrchestratorState, outcome: RequestOutcome, detail: string | null): void {
  if (!state.frozenDraft) return;
  const draftState = usePaymentDraftStore.getState();
  const receiverLabel = draftState.receiver?.displayName || maskVpaForHistory(state.frozenDraft.receiverVpa);
  const providerLabel = draftState.provider?.label ?? (state.frozenDraft.isDemoAdapter ? 'Demo preview' : 'UPI App');
  const rec: RequestHistoryRecord = {
    id: `req-${state.frozenDraft.draftId}-r${state.frozenDraft.revision}-${outcome}`,
    requestId: state.frozenDraft.draftId,
    draftId: state.frozenDraft.draftId,
    revision: state.frozenDraft.revision,
    amountPaise: state.frozenDraft.amountPaise,
    receiverLabel,
    receiverMasked: maskVpaForHistory(state.frozenDraft.receiverVpa),
    providerLabel,
    providerPackage: state.frozenDraft.providerPackage,
    outcome,
    verifiedSettlementStatus: 'UNVERIFIED',
    riskScore: state.assessment?.risk_score ?? null,
    riskLevel: state.assessment?.risk_level ?? null,
    riskMode: state.assessment?.mode ?? null,
    modelVersion: state.assessment?.model_version ?? null,
    policyVersion: state.assessment?.policy_version ?? null,
    evidenceCodes: state.assessment?.evidence.map((e) => e.code) ?? [],
    unavailableChecks: state.assessment?.unavailable_checks ?? [],
    isDemo: state.frozenDraft.isDemoAdapter,
    excludeFromBaseline:
      state.frozenDraft.isDemoAdapter ||
      outcome === 'CANCELLED_BY_USER' ||
      state.assessment?.risk_level === 'HIGH',
    detail,
    createdAt: new Date(systemClock.nowUtcMs()).toISOString(),
  };
  useRequestHistoryStore.getState().addRecord(rec);
}

export interface PaymentOrchestratorStore extends OrchestratorState {
  guardianStatus: GuardianAlertSnapshot | null;
  dispatch: (event: PaymentEvent) => void;
  hydrateRecovery: () => Promise<void>;
  startAssessment: (frozen: FrozenDraftSnapshot, opts?: { signedIn?: boolean }) => Promise<void>;
  submitPurposeAnswer: (purpose: PaymentPurpose, opts?: { signedIn?: boolean }) => Promise<void>;
  refreshPreflightForFinalReview: (opts?: { signedIn?: boolean }) => Promise<'FINAL_REVIEW' | 'HIGH_INTERVENTION' | 'OFFLINE_LIMITED'>;
  beginCoolingOff: () => void;
  tickCooldown: () => void;
  requestGuardianInfo: () => Promise<void>;
  executeHandoff: (opts?: { ownerConfirmedLive?: boolean }) => Promise<void>;
  completeDemoPreview: (outcome: 'DEMO_PREVIEW_COMPLETED' | 'RETURNED_CANCELLED') => void;
  cancelFlow: (reason?: string) => void;
  abortForEdit: () => void;
  resetOrchestrator: () => void;
}

export const usePaymentOrchestrator = create<PaymentOrchestratorStore>((set, get) => ({
  ...INITIAL_ORCHESTRATOR_STATE,
  guardianStatus: null,

  dispatch: (event) => {
    set((curr) => {
      const next = paymentReducer(curr, event);
      syncRecoveryPersistence(next);
      return next;
    });
  },

  hydrateRecovery: async () => {
    const curr = get();
    if (curr.phase !== 'IDLE') return;
    const saved = await loadPersistedRecovery();
    if (!saved) return;
    if (saved.phase === 'LAUNCHING') {
      set({
        ...INITIAL_ORCHESTRATOR_STATE,
        phase: 'LAUNCHING',
        frozenDraft: saved.frozenDraft,
        draftHash: saved.draftHash,
        assessment: saved.assessment,
      });
      get().dispatch({
        type: 'RECOVER_PERSISTED_LAUNCHING',
        nowIso: new Date(systemClock.nowUtcMs()).toISOString(),
      });
      recordOutcomeToHistory(
        get(),
        'UNKNOWN',
        'App restarted while external UPI handoff was in progress. Verify your UPI app before retrying.',
      );
      return;
    }
    if ((saved.phase === 'COOLING_OFF' || saved.phase === 'FINAL_REVIEW') && saved.cooldown && saved.assessment) {
      get().dispatch({
        type: 'RESTORE_COOLDOWN',
        draft: saved.frozenDraft,
        draftHash: saved.draftHash,
        assessment: saved.assessment,
        cooldown: saved.cooldown,
      });
      get().dispatch({
        type: 'CHECK_COOLDOWN',
        nowUtcMs: systemClock.nowUtcMs(),
        monotonicMs: systemClock.monotonicMs(),
        bootId: systemClock.bootId(),
      });
    }
  },

  startAssessment: async (frozen, opts) => {
    if (activeAbortController) {
      activeAbortController.abort();
      activeAbortController = null;
    }
    const controller = new AbortController();
    activeAbortController = controller;

    const draftHash = computeDraftHashHex({
      schema_version: '1.0',
      draft_id: frozen.draftId,
      revision: frozen.revision,
      amount_paise: frozen.amountPaise,
      currency: 'INR',
      receiver_vpa: frozen.receiverVpa,
      original_uri: frozen.originalUri,
      payment_source: frozen.paymentSource,
      provider_package: frozen.providerPackage,
    });
    const attemptId = makeAttemptId('assess');
    get().dispatch({
      type: 'START_ASSESSMENT',
      attemptId,
      draft: frozen,
      draftHash,
      nowUtcMs: systemClock.nowUtcMs(),
    });

    try {
      const [deviceSnapshot, signedIn] = await Promise.all([
        getDeviceIntelligence().collectSnapshot(),
        resolveIsSignedIn(opts?.signedIn),
      ]);
      if (controller.signal.aborted) return;

      const snap = buildFeatureSnapshot({
        frozenDraft: frozen,
        receiverKeyHash: sha256Hex(maskVpaForHistory(frozen.receiverVpa)),
        history: useRequestHistoryStore.getState().toFeatureHistoryEntries(),
        deviceSnapshot,
        nowMs: systemClock.nowUtcMs(),
        getCurrentRevision: () => usePaymentDraftStore.getState().revision,
      });
      if (!snap) {
        get().dispatch({ type: 'DRAFT_EDITED_ABORT' });
        return;
      }

      const req: RiskAssessRequest = {
        draft_id: frozen.draftId,
        revision: frozen.revision,
        draft_hash: draftHash,
        schema_version: '1.0',
        platform: snap.platform,
        amount_paise: snap.amountPaise,
        features: snap.features,
        availability: snap.availability,
      };

      const outcome = await getRiskClient().assess(req, `idem-${frozen.draftId}-r${frozen.revision}`, {
        signal: controller.signal,
        signedIn,
      });
      if (controller.signal.aborted) return;

      get().dispatch({
        type: 'ASSESSMENT_RESOLVED',
        attemptId,
        draftId: frozen.draftId,
        revision: frozen.revision,
        draftHash,
        response: outcome.response,
        isOfflineFallback: outcome.isOfflineFallback,
        fallbackReason: outcome.fallbackReason,
        nowUtcMs: systemClock.nowUtcMs(),
        providerEligible: Boolean(frozen.providerPackage),
      });
    } catch (err) {
      if (controller.signal.aborted) return;
      get().dispatch({
        type: 'ASSESSMENT_FAILED',
        attemptId,
        reason: err instanceof Error ? err.message : 'assessment_error',
      });
    } finally {
      if (activeAbortController === controller) {
        activeAbortController = null;
      }
      usePaymentDraftStore.getState().releaseFreeze();
    }
  },

  submitPurposeAnswer: async (purpose, opts) => {
    const curr = get();
    if (!curr.frozenDraft || !curr.draftHash || !curr.assessment) return;
    if (activeAbortController) activeAbortController.abort();
    const controller = new AbortController();
    activeAbortController = controller;

    const attemptId = makeAttemptId('reassess');
    get().dispatch({ type: 'SUBMIT_PURPOSE', attemptId, purpose });

    try {
      const [deviceSnapshot, signedIn] = await Promise.all([
        getDeviceIntelligence().collectSnapshot(),
        resolveIsSignedIn(opts?.signedIn),
      ]);
      if (controller.signal.aborted) return;

      const snap = buildFeatureSnapshot({
        frozenDraft: curr.frozenDraft,
        receiverKeyHash: sha256Hex(maskVpaForHistory(curr.frozenDraft.receiverVpa)),
        history: useRequestHistoryStore.getState().toFeatureHistoryEntries(),
        deviceSnapshot,
        nowMs: systemClock.nowUtcMs(),
        purposeAnswer: purpose,
        getCurrentRevision: () => usePaymentDraftStore.getState().revision,
      });
      if (!snap) {
        get().dispatch({ type: 'DRAFT_EDITED_ABORT' });
        return;
      }

      const req: RiskReassessRequest = {
        draft_id: curr.frozenDraft.draftId,
        revision: curr.frozenDraft.revision,
        draft_hash: curr.draftHash,
        schema_version: '1.0',
        platform: snap.platform,
        amount_paise: snap.amountPaise,
        features: snap.features,
        availability: snap.availability,
        prior_assessment_id: curr.assessment.assessment_id,
        purpose_answer: purpose,
      };

      const outcome = await getRiskClient().reassess(
        req,
        `idem-re-${curr.frozenDraft.draftId}-r${curr.frozenDraft.revision}-${purpose}`,
        { signal: controller.signal, signedIn },
      );
      if (controller.signal.aborted) return;

      get().dispatch({
        type: 'ASSESSMENT_RESOLVED',
        attemptId,
        draftId: curr.frozenDraft.draftId,
        revision: curr.frozenDraft.revision,
        draftHash: curr.draftHash,
        response: outcome.response,
        isOfflineFallback: outcome.isOfflineFallback,
        fallbackReason: outcome.fallbackReason,
        nowUtcMs: systemClock.nowUtcMs(),
        providerEligible: Boolean(curr.frozenDraft.providerPackage),
      });
    } catch (err) {
      if (controller.signal.aborted) return;
      get().dispatch({
        type: 'ASSESSMENT_FAILED',
        attemptId,
        reason: err instanceof Error ? err.message : 'reassess_error',
      });
    } finally {
      if (activeAbortController === controller) activeAbortController = null;
    }
  },

  refreshPreflightForFinalReview: async (opts) => {
    const curr = get();
    if (!curr.frozenDraft || !curr.draftHash || !curr.assessment) {
      return 'OFFLINE_LIMITED';
    }
    const nowMs = systemClock.nowUtcMs();
    const expMs = Date.parse(curr.assessment.expires_at);
    if (!Number.isNaN(expMs) && expMs > nowMs) {
      return curr.phase === 'HIGH_INTERVENTION' ? 'HIGH_INTERVENTION' : 'FINAL_REVIEW';
    }

    const [deviceSnapshot, signedIn] = await Promise.all([
      getDeviceIntelligence().collectSnapshot(),
      resolveIsSignedIn(opts?.signedIn),
    ]);
    const snap = buildFeatureSnapshot({
      frozenDraft: curr.frozenDraft,
      receiverKeyHash: sha256Hex(maskVpaForHistory(curr.frozenDraft.receiverVpa)),
      history: useRequestHistoryStore.getState().toFeatureHistoryEntries(),
      deviceSnapshot,
      nowMs: systemClock.nowUtcMs(),
      purposeAnswer: curr.selectedPurpose ?? undefined,
    });
    if (!snap) return 'OFFLINE_LIMITED';

    const req: RiskAssessRequest = {
      draft_id: curr.frozenDraft.draftId,
      revision: curr.frozenDraft.revision,
      draft_hash: curr.draftHash,
      schema_version: '1.0',
      platform: snap.platform,
      amount_paise: snap.amountPaise,
      features: snap.features,
      availability: snap.availability,
    };
    const attemptId = makeAttemptId('preflight');
    const outcome = await getRiskClient().assess(
      req,
      `idem-preflight-${curr.frozenDraft.draftId}-r${curr.frozenDraft.revision}-${Math.floor(nowMs / 1000)}`,
      { signedIn },
    );

    get().dispatch({
      type: 'PREFLIGHT_REFRESHED',
      attemptId,
      draftId: curr.frozenDraft.draftId,
      revision: curr.frozenDraft.revision,
      draftHash: curr.draftHash,
      response: outcome.response,
      isOfflineFallback: outcome.isOfflineFallback,
      fallbackReason: outcome.fallbackReason,
      nowUtcMs: systemClock.nowUtcMs(),
    });

    const nextPhase = get().phase;
    if (nextPhase === 'HIGH_INTERVENTION') return 'HIGH_INTERVENTION';
    if (nextPhase === 'OFFLINE_LIMITED') return 'OFFLINE_LIMITED';
    return 'FINAL_REVIEW';
  },

  beginCoolingOff: () => {
    const curr = get();
    const duration = curr.assessment?.intervention.duration_seconds || DEFAULT_COOLING_OFF_SECONDS;
    get().dispatch({
      type: 'START_COOLDOWN',
      durationSeconds: duration,
      nowUtcMs: systemClock.nowUtcMs(),
      monotonicMs: systemClock.monotonicMs(),
      bootId: systemClock.bootId(),
    });
  },

  tickCooldown: () => {
    get().dispatch({
      type: 'CHECK_COOLDOWN',
      nowUtcMs: systemClock.nowUtcMs(),
      monotonicMs: systemClock.monotonicMs(),
      bootId: systemClock.bootId(),
    });
  },

  requestGuardianInfo: async () => {
    const curr = get();
    if (!curr.frozenDraft || !curr.draftHash || !curr.assessment) return;
    const snap = await guardianService.requestAdvisoryAlert({
      draftId: curr.frozenDraft.draftId,
      revision: curr.frozenDraft.revision,
      draftHash: curr.draftHash,
      assessmentId: curr.assessment.assessment_id,
      maskedReceiver: maskVpaForHistory(curr.frozenDraft.receiverVpa),
      isOfflineAssessment: curr.isOfflineFallback || curr.assessment.mode === 'OFFLINE_RULES',
    });
    set({ guardianStatus: snap });
  },

  executeHandoff: async (opts) => {
    const curr = get();
    if (!curr.frozenDraft) return;
    const launchAttemptId = `launch-${curr.frozenDraft.draftId}-r${curr.frozenDraft.revision}`;
    const prevPhase = curr.phase;

    get().dispatch({
      type: 'REQUEST_LAUNCH',
      launchAttemptId,
      nowUtcMs: systemClock.nowUtcMs(),
      nowIso: new Date(systemClock.nowUtcMs()).toISOString(),
      providerEligible: Boolean(curr.frozenDraft.providerPackage),
    });

    const after = get();
    if (after.phase === prevPhase && prevPhase !== 'HANDOFF_DEMO' && prevPhase !== 'LAUNCHING') {
      return;
    }
    if (after.phase === 'HANDOFF_DEMO') {
      return;
    }
    if (after.phase !== 'LAUNCHING') {
      return;
    }

    let uri = curr.frozenDraft.originalUri;
    if (!uri) {
      const built = buildDummyUpiUri({
        pa: curr.frozenDraft.receiverVpa,
        amountPaise: curr.frozenDraft.amountPaise,
      });
      if (!built.ok) {
        get().dispatch({ type: 'PRE_LAUNCH_REJECTED', reason: built.message });
        recordOutcomeToHistory(get(), 'PRE_LAUNCH_REJECTED', built.message);
        return;
      }
      uri = built.uri;
    }

    const res = await getUpiAdapter().launchUri({
      uri,
      packageName: curr.frozenDraft.providerPackage,
      dryRun: !opts?.ownerConfirmedLive,
      ownerConfirmed: Boolean(opts?.ownerConfirmedLive),
    });

    if (
      res.status === 'REJECTED_INVALID_URI' ||
      res.status === 'REJECTED_NO_HANDLER' ||
      res.status === 'REJECTED_PACKAGE_MISMATCH' ||
      res.status === 'UNSUPPORTED_PLATFORM' ||
      res.status === 'GATE_BLOCKED' ||
      res.status === 'ERROR'
    ) {
      get().dispatch({ type: 'PRE_LAUNCH_REJECTED', reason: res.detail });
      recordOutcomeToHistory(get(), 'PRE_LAUNCH_REJECTED', res.detail);
      return;
    }

    if (res.status === 'DRY_RUN') {
      get().dispatch({
        type: 'LAUNCH_RETURNED',
        outcome: 'UNKNOWN',
        detail: `${res.detail} Live P2P launch requires verified device gate.`,
      });
      recordOutcomeToHistory(get(), 'UNKNOWN', res.detail);
      return;
    }

    get().dispatch({
      type: 'LAUNCH_RETURNED',
      outcome: 'PROVIDER_REPORTED_SUCCESS_UNVERIFIED',
      detail: res.detail,
    });
    recordOutcomeToHistory(get(), 'PROVIDER_REPORTED_SUCCESS_UNVERIFIED', res.detail);
  },

  completeDemoPreview: (outcome) => {
    const curr = get();
    if (curr.phase !== 'HANDOFF_DEMO') return;
    const detail =
      outcome === 'DEMO_PREVIEW_COMPLETED'
        ? 'Illustrative demo handoff reviewed (no PIN, OTP, or funds moved).'
        : 'Exited illustrative demo preview without continuing.';
    get().dispatch({ type: 'LAUNCH_RETURNED', outcome, detail });
    recordOutcomeToHistory(get(), outcome, detail);
  },

  cancelFlow: (reason) => {
    if (activeAbortController) {
      activeAbortController.abort();
      activeAbortController = null;
    }
    const before = get();
    get().dispatch({ type: 'USER_CANCEL', reason });
    recordOutcomeToHistory(get(), before.phase === 'LAUNCHING' ? 'UNKNOWN' : 'CANCELLED_BY_USER', reason ?? 'Cancelled by user');
    usePaymentDraftStore.getState().releaseFreeze();
  },

  abortForEdit: () => {
    if (activeAbortController) {
      activeAbortController.abort();
      activeAbortController = null;
    }
    get().dispatch({ type: 'DRAFT_EDITED_ABORT' });
    usePaymentDraftStore.getState().releaseFreeze();
  },

  resetOrchestrator: () => {
    if (activeAbortController) {
      activeAbortController.abort();
      activeAbortController = null;
    }
    void savePersistedRecovery(null).catch(() => {});
    set({ ...INITIAL_ORCHESTRATOR_STATE, guardianStatus: null });
  },
}));
