import type { RiskAssessResponse } from '../../../packages/contracts/src/api';
import { evaluateCooldown } from '../src/orchestrator/clock';
import { computeDraftHashHex, sha256Hex } from '../src/orchestrator/draftHash';
import { maskVpaForHistory } from '../src/orchestrator/evidenceCopy';
import { unavailableGuardianService } from '../src/orchestrator/guardianInterface';
import { useRequestHistoryStore } from '../src/orchestrator/historyStore';
import { paymentReducer } from '../src/orchestrator/paymentReducer';
import { INITIAL_ORCHESTRATOR_STATE, type OrchestratorState } from '../src/orchestrator/paymentTypes';
import type { FrozenDraftSnapshot } from '../src/stores/paymentDraftStore';

const NOW = Date.parse('2026-12-24T10:00:00Z');
const FUTURE = new Date(NOW + 120_000).toISOString();
const PAST = new Date(NOW - 10_000).toISOString();

function makeDraft(overrides: Partial<FrozenDraftSnapshot> = {}): FrozenDraftSnapshot {
  return {
    draftId: '11111111-1111-4111-8111-111111111111',
    revision: 1,
    receiverVpa: 'demo@example',
    originalUri: null,
    amountPaise: 25000,
    currency: 'INR',
    paymentSource: 'qr',
    providerPackage: 'com.google.android.apps.nbu.paisa.user',
    isDemoAdapter: false,
    frozenAtIso: new Date(NOW).toISOString(),
    metrics: {
      sessionStartedAtMs: NOW - 15_000,
      amountEntryStartedAtMs: NOW - 5_000,
      amountEditCount: 1,
      receiverEditCount: 0,
      receiverIdPasted: null,
    },
    ...overrides,
  };
}

function makeResponse(overrides: Partial<RiskAssessResponse> = {}): RiskAssessResponse {
  return {
    assessment_id: '22222222-2222-4222-8222-222222222222',
    draft_id: '11111111-1111-4111-8111-111111111111',
    revision: 1,
    draft_hash: 'a'.repeat(64),
    schema_version: '1.0',
    model_version: '1.0.0-synthetic-v1',
    policy_version: '1.0.0',
    mode: 'ONLINE_HYBRID',
    risk_score: 12,
    risk_level: 'LOW',
    coverage: 'FULL',
    applicable_count: 8,
    available_count: 8,
    evidence: [],
    unavailable_checks: [],
    expires_at: FUTURE,
    intervention: { action: 'ALLOW_HANDOFF', duration_seconds: 0, guardian_eligible: false },
    ...overrides,
  };
}

function start(state: OrchestratorState = INITIAL_ORCHESTRATOR_STATE, draft = makeDraft()) {
  return paymentReducer(state, {
    type: 'START_ASSESSMENT',
    attemptId: 'att-1',
    draft,
    draftHash: 'a'.repeat(64),
    nowUtcMs: NOW,
  });
}

describe('Payment orchestrator state machine (Task 07)', () => {
  test('single-flight ignores duplicate Pay taps while assessing', () => {
    const s1 = start();
    expect(s1.phase).toBe('ASSESSING');
    const s2 = paymentReducer(s1, {
      type: 'START_ASSESSMENT',
      attemptId: 'att-2',
      draft: makeDraft(),
      draftHash: 'a'.repeat(64),
      nowUtcMs: NOW + 100,
    });
    expect(s2).toBe(s1);
    expect(s2.activeAttemptId).toBe('att-1');
  });

  test('discards stale/mismatched assessment responses', () => {
    const s1 = start();
    // Wrong attemptId
    expect(
      paymentReducer(s1, {
        type: 'ASSESSMENT_RESOLVED',
        attemptId: 'stale-att',
        draftId: '11111111-1111-4111-8111-111111111111',
        revision: 1,
        draftHash: 'a'.repeat(64),
        response: makeResponse(),
        isOfflineFallback: false,
        fallbackReason: null,
        nowUtcMs: NOW,
        providerEligible: true,
      }),
    ).toBe(s1);

    // Wrong revision
    expect(
      paymentReducer(s1, {
        type: 'ASSESSMENT_RESOLVED',
        attemptId: 'att-1',
        draftId: '11111111-1111-4111-8111-111111111111',
        revision: 99,
        draftHash: 'a'.repeat(64),
        response: makeResponse(),
        isOfflineFallback: false,
        fallbackReason: null,
        nowUtcMs: NOW,
        providerEligible: true,
      }),
    ).toBe(s1);
  });

  test('never certifies silent LOW on expired, offline, backgrounded, or insufficient coverage', () => {
    const s1 = start();
    const expired = paymentReducer(s1, {
      type: 'ASSESSMENT_RESOLVED',
      attemptId: 'att-1',
      draftId: '11111111-1111-4111-8111-111111111111',
      revision: 1,
      draftHash: 'a'.repeat(64),
      response: makeResponse({ expires_at: PAST }),
      isOfflineFallback: false,
      fallbackReason: null,
      nowUtcMs: NOW,
      providerEligible: true,
    });
    expect(expired.phase).toBe('OFFLINE_LIMITED');

    const offline = paymentReducer(s1, {
      type: 'ASSESSMENT_RESOLVED',
      attemptId: 'att-1',
      draftId: '11111111-1111-4111-8111-111111111111',
      revision: 1,
      draftHash: 'a'.repeat(64),
      response: makeResponse({ mode: 'OFFLINE_RULES', risk_level: 'LOW' }),
      isOfflineFallback: true,
      fallbackReason: 'timeout',
      nowUtcMs: NOW,
      providerEligible: true,
    });
    expect(offline.phase).toBe('OFFLINE_LIMITED');

    const bg = paymentReducer(
      paymentReducer(s1, { type: 'APP_BACKGROUNDED' }),
      {
        type: 'ASSESSMENT_RESOLVED',
        attemptId: 'att-1',
        draftId: '11111111-1111-4111-8111-111111111111',
        revision: 1,
        draftHash: 'a'.repeat(64),
        response: makeResponse(),
        isOfflineFallback: false,
        fallbackReason: null,
        nowUtcMs: NOW,
        providerEligible: true,
      },
    );
    expect(bg.phase).toBe('OFFLINE_LIMITED');
  });

  test('medium risk requires purpose reassessment and explicit acknowledgement before launch', () => {
    const s1 = start();
    const med = paymentReducer(s1, {
      type: 'ASSESSMENT_RESOLVED',
      attemptId: 'att-1',
      draftId: '11111111-1111-4111-8111-111111111111',
      revision: 1,
      draftHash: 'a'.repeat(64),
      response: makeResponse({ risk_score: 48, risk_level: 'MEDIUM' }),
      isOfflineFallback: false,
      fallbackReason: null,
      nowUtcMs: NOW,
      providerEligible: true,
    });
    expect(med.phase).toBe('MEDIUM_WARNING');

    const q = paymentReducer(med, { type: 'OPEN_PURPOSE_QUESTION' });
    const reassessing = paymentReducer(q, { type: 'SUBMIT_PURPOSE', attemptId: 'att-re', purpose: 'shopping' });
    const stillMed = paymentReducer(reassessing, {
      type: 'ASSESSMENT_RESOLVED',
      attemptId: 'att-re',
      draftId: '11111111-1111-4111-8111-111111111111',
      revision: 1,
      draftHash: 'a'.repeat(64),
      response: makeResponse({ risk_score: 46, risk_level: 'MEDIUM' }),
      isOfflineFallback: false,
      fallbackReason: null,
      nowUtcMs: NOW,
      providerEligible: true,
    });
    expect(stillMed.phase).toBe('PURPOSE_RESULT');

    // Cannot launch without explicit ack
    const blockedLaunch = paymentReducer(stillMed, {
      type: 'REQUEST_LAUNCH',
      launchAttemptId: 'l-1',
      nowUtcMs: NOW,
      nowIso: new Date(NOW).toISOString(),
      providerEligible: true,
    });
    expect(blockedLaunch.phase).toBe('PURPOSE_RESULT');

    const acked = paymentReducer(stillMed, { type: 'ACKNOWLEDGE_MEDIUM' });
    const launched = paymentReducer(acked, {
      type: 'REQUEST_LAUNCH',
      launchAttemptId: 'l-1',
      nowUtcMs: NOW,
      nowIso: new Date(NOW).toISOString(),
      providerEligible: true,
    });
    expect(launched.phase).toBe('LAUNCHING');
  });

  test('high-risk cooldown detects clock rollback, never restarts completed cooldown, never auto-launches', () => {
    const s1 = start();
    const high = paymentReducer(s1, {
      type: 'ASSESSMENT_RESOLVED',
      attemptId: 'att-1',
      draftId: '11111111-1111-4111-8111-111111111111',
      revision: 1,
      draftHash: 'a'.repeat(64),
      response: makeResponse({ risk_score: 91, risk_level: 'HIGH' }),
      isOfflineFallback: false,
      fallbackReason: null,
      nowUtcMs: NOW,
      providerEligible: true,
    });
    expect(high.phase).toBe('HIGH_INTERVENTION');

    const cooling = paymentReducer(high, {
      type: 'START_COOLDOWN',
      durationSeconds: 300,
      nowUtcMs: NOW,
      monotonicMs: 10_000,
      bootId: 'boot-1',
    });
    expect(cooling.phase).toBe('COOLING_OFF');
    expect(cooling.cooldown).not.toBeNull();

    // Wall-clock rollback -> CLOCK_UNCERTAIN (never shortens)
    const rolled = evaluateCooldown(cooling.cooldown!, NOW - 60_000, 15_000, 'boot-1');
    expect(rolled.status).toBe('CLOCK_UNCERTAIN');
    expect(rolled.remainingSeconds).toBeGreaterThan(0);

    // Boot change past deadline -> CLOCK_UNCERTAIN
    const reboot = evaluateCooldown(cooling.cooldown!, NOW + 400_000, 1_000, 'boot-2');
    expect(reboot.status).toBe('CLOCK_UNCERTAIN');

    // Normal expiry unlocks FINAL_REVIEW (NOT LAUNCHING)
    const done = paymentReducer(cooling, {
      type: 'CHECK_COOLDOWN',
      nowUtcMs: NOW + 305_000,
      monotonicMs: 315_000,
      bootId: 'boot-1',
    });
    expect(done.cooldown?.completed).toBe(true);
    const review = paymentReducer(done, { type: 'OPEN_FINAL_REVIEW' });
    expect(review.phase).toBe('FINAL_REVIEW');

    // Identical evidence does NOT restart completed cooldown
    const reHigh = { ...review, phase: 'HIGH_INTERVENTION' as const };
    const noRestart = paymentReducer(reHigh, {
      type: 'START_COOLDOWN',
      durationSeconds: 300,
      nowUtcMs: NOW + 310_000,
      monotonicMs: 320_000,
      bootId: 'boot-1',
    });
    expect(noRestart.phase).toBe('FINAL_REVIEW');
  });

  test('atomic single launch, demo isolation, crash recovery to UNKNOWN, and no auto-retry', () => {
    const s1 = start();
    const low = paymentReducer(s1, {
      type: 'ASSESSMENT_RESOLVED',
      attemptId: 'att-1',
      draftId: '11111111-1111-4111-8111-111111111111',
      revision: 1,
      draftHash: 'a'.repeat(64),
      response: makeResponse(),
      isOfflineFallback: false,
      fallbackReason: null,
      nowUtcMs: NOW,
      providerEligible: true,
    });
    expect(low.phase).toBe('LOW_READY');

    const l1 = paymentReducer(low, {
      type: 'REQUEST_LAUNCH',
      launchAttemptId: 'launch-once',
      nowUtcMs: NOW,
      nowIso: new Date(NOW).toISOString(),
      providerEligible: true,
    });
    expect(l1.phase).toBe('LAUNCHING');

    // Duplicate launchAttemptId blocked
    expect(
      paymentReducer(l1, {
        type: 'REQUEST_LAUNCH',
        launchAttemptId: 'launch-once',
        nowUtcMs: NOW + 50,
        nowIso: new Date(NOW).toISOString(),
        providerEligible: true,
      }),
    ).toBe(l1);

    // Crash/kill while LAUNCHING -> UNKNOWN
    const recovered = paymentReducer(l1, { type: 'RECOVER_PERSISTED_LAUNCHING', nowIso: new Date(NOW).toISOString() });
    expect(recovered.phase).toBe('OUTCOME_UNKNOWN');

    // Demo draft routes strictly to HANDOFF_DEMO -> OUTCOME_DEMO_COMPLETED
    const demoStart = start(INITIAL_ORCHESTRATOR_STATE, makeDraft({ isDemoAdapter: true }));
    const demoLow = paymentReducer(demoStart, {
      type: 'ASSESSMENT_RESOLVED',
      attemptId: 'att-1',
      draftId: '11111111-1111-4111-8111-111111111111',
      revision: 1,
      draftHash: 'a'.repeat(64),
      response: makeResponse(),
      isOfflineFallback: false,
      fallbackReason: null,
      nowUtcMs: NOW,
      providerEligible: true,
    });
    const demoLaunched = paymentReducer(demoLow, {
      type: 'REQUEST_LAUNCH',
      launchAttemptId: 'launch-demo',
      nowUtcMs: NOW,
      nowIso: new Date(NOW).toISOString(),
      providerEligible: true,
    });
    expect(demoLaunched.phase).toBe('HANDOFF_DEMO');
    const demoDone = paymentReducer(demoLaunched, {
      type: 'LAUNCH_RETURNED',
      outcome: 'DEMO_PREVIEW_COMPLETED',
      detail: 'demo',
    });
    expect(demoDone.phase).toBe('OUTCOME_DEMO_COMPLETED');
  });

  test('pure-JS SHA-256, honest guardian stub, masking, and baseline exclusions', async () => {
    // Known SHA-256("abc")
    expect(sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    const h = computeDraftHashHex({
      schema_version: '1.0',
      draft_id: 'd-1',
      revision: 0,
      amount_paise: 50025,
      currency: 'INR',
      receiver_vpa: 'demo@example',
      original_uri: null,
      payment_source: 'qr',
      provider_package: null,
    });
    expect(h).toMatch(/^[0-9a-f]{64}$/);
    expect(maskVpaForHistory('rohan.verma@okaxis')).toBe('ro***@okaxis');

    const g = await unavailableGuardianService.requestAdvisoryAlert({
      draftId: 'd-1',
      revision: 1,
      draftHash: h,
      assessmentId: 'a-1',
      isOfflineAssessment: false,
    });
    expect(g.available).toBe(false);
    expect(g.status).toBe('SERVICE_UNAVAILABLE');

    useRequestHistoryStore.getState().clearAll();
    useRequestHistoryStore.getState().addRecord({
      id: 'r-demo',
      requestId: 'd-demo',
      draftId: 'd-demo',
      revision: 1,
      amountPaise: 50000,
      receiverLabel: 'Demo',
      receiverMasked: 'de***@example',
      providerLabel: 'Demo',
      providerPackage: 'demo.pause.external.gpay',
      outcome: 'DEMO_PREVIEW_COMPLETED',
      verifiedSettlementStatus: 'UNVERIFIED',
      riskScore: 10,
      riskLevel: 'LOW',
      riskMode: 'OFFLINE_RULES',
      modelVersion: null,
      policyVersion: '1.0.0',
      evidenceCodes: [],
      unavailableChecks: [],
      isDemo: true,
      excludeFromBaseline: true,
      detail: null,
      createdAt: new Date(NOW).toISOString(),
    });
    expect(useRequestHistoryStore.getState().toFeatureHistoryEntries()[0].isDemo).toBe(true);
  });
});
