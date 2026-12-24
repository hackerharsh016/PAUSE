import type { RiskAssessResponse } from '../../../packages/contracts/src/api';
import {
  SessionStore,
  refreshSupabaseSession,
  signInSupabasePassword,
  signUpSupabaseEmail,
} from '../src/auth/supabaseAuth';
import {
  loadPersistedHistoryRecords,
  loadPersistedRecovery,
  savePersistedRecovery,
  setSqliteBridgeForTesting,
} from '../src/database/localStore';
import type { SqliteExecutor } from '../src/database/migrations';
import { computeDraftHashHex } from '../src/orchestrator/draftHash';
import { useRequestHistoryStore } from '../src/orchestrator/historyStore';
import { buildEvidenceKey, paymentReducer } from '../src/orchestrator/paymentReducer';
import { INITIAL_ORCHESTRATOR_STATE } from '../src/orchestrator/paymentTypes';
import { usePaymentOrchestrator } from '../src/orchestrator/usePaymentOrchestrator';
import { PauseApiClient } from '../src/services/apiClient';
import type { FrozenDraftSnapshot } from '../src/stores/paymentDraftStore';

function createInMemorySqlite(): SqliteExecutor {
  const meta = new Map<string, string>();
  const prefs = new Map<string, { value_json: string; updated_at: string }>();
  const drafts = new Map<string, Record<string, string | number | null>>();
  const history = new Map<string, Record<string, string | number | null>>();

  return {
    async execAsync(sql: string) {
      if (sql.includes('DELETE FROM payment_drafts')) drafts.clear();
      if (sql.includes('DELETE FROM request_history')) history.clear();
    },
    async runAsync(sql: string, params = []) {
      if (sql.includes('INTO schema_meta')) {
        meta.set(String(params[0]), String(params[1]));
      } else if (sql.includes('INTO preferences')) {
        prefs.set(String(params[0]), {
          value_json: String(params[1]),
          updated_at: String(params[2]),
        });
      } else if (sql.includes('DELETE FROM preferences')) {
        for (const p of params) prefs.delete(String(p));
      } else if (sql.includes('INTO payment_drafts')) {
        drafts.set(String(params[0]), {
          id: params[0],
          revision: params[1],
          amount_paise: params[2],
          currency: params[3],
          receiver_vpa_protected: params[4],
          original_uri_protected: params[5],
          payment_source: params[6],
          provider_package: params[7],
          state: params[8],
          draft_hash: params[9],
          cooldown_deadline_utc: params[10],
          updated_at: params[11],
        });
      } else if (sql.includes('INTO request_history')) {
        history.set(String(params[0]), {
          id: params[0],
          request_id: params[1],
          revision: params[2],
          amount_paise: params[3],
          outcome: params[4],
          verified_settlement_status: 'UNVERIFIED',
          evidence_snapshot_json: params[5],
          provider_response_summary: params[6],
          is_demo: params[7],
          exclude_from_baseline: params[8],
          created_at: params[9],
        });
      }
    },
    async getFirstAsync<T>(sql: string, params = []) {
      if (sql.includes('FROM schema_meta')) {
        const v = meta.get(String(params[0]));
        return v === undefined ? null : ({ value: v } as T);
      }
      if (sql.includes('FROM preferences')) {
        const row = prefs.get(String(params[0]));
        return (row ? { value_json: row.value_json } : null) as T | null;
      }
      if (sql.includes('FROM payment_drafts')) {
        return (drafts.get(String(params[0])) ?? null) as T | null;
      }
      return null;
    },
    async getAllAsync<T>(sql: string) {
      if (sql.includes('FROM request_history')) {
        return [...history.values()] as T[];
      }
      return [] as T[];
    },
  };
}

function makeFrozen(overrides: Partial<FrozenDraftSnapshot> = {}): FrozenDraftSnapshot {
  return {
    draftId: '33333333-3333-4333-8333-333333333333',
    revision: 2,
    receiverVpa: 'merchant@example',
    originalUri: null,
    amountPaise: 500000,
    currency: 'INR',
    paymentSource: 'upi_id',
    providerPackage: 'demo.pause.external.gpay',
    isDemoAdapter: true,
    frozenAtIso: '2026-12-24T12:00:00.000Z',
    metrics: {
      sessionStartedAtMs: 1_700_000_000_000,
      amountEntryStartedAtMs: 1_700_000_005_000,
      amountEditCount: 1,
      receiverEditCount: 0,
      receiverIdPasted: false,
    },
    ...overrides,
  };
}

function makeHighResponse(expiresAtIso: string, score = 84): RiskAssessResponse {
  return {
    assessment_id: '44444444-4444-4444-8444-444444444444',
    draft_id: '33333333-3333-4333-8333-333333333333',
    revision: 2,
    draft_hash: 'b'.repeat(64),
    schema_version: '1.0',
    model_version: '1.0.0-synthetic-v1',
    policy_version: '1.0.0',
    mode: 'ONLINE_HYBRID',
    risk_score: score,
    risk_level: 'HIGH',
    coverage: 'FULL',
    applicable_count: 8,
    available_count: 8,
    evidence: [{ code: 'ACTIVE_CALL', type: 'OBSERVED', value: true, source: 'android_telephony' }],
    unavailable_checks: [],
    expires_at: expiresAtIso,
    intervention: { action: 'COOLING_OFF', duration_seconds: 300, guardian_eligible: true },
  };
}

describe('Task 10 SQLite recovery, preflight refresh & API client integration', () => {
  afterEach(() => {
    setSqliteBridgeForTesting(null);
    usePaymentOrchestrator.getState().resetOrchestrator();
    useRequestHistoryStore.getState().clearAll();
  });

  test('persists LAUNCHING state to SQLite and recovers to OUTCOME_UNKNOWN + history on restart', async () => {
    const fakeDb = createInMemorySqlite();
    setSqliteBridgeForTesting(fakeDb);

    const draft = makeFrozen({ isDemoAdapter: false, providerPackage: 'com.phonepe.app' });
    const hash = computeDraftHashHex({
      schema_version: '1.0',
      draft_id: draft.draftId,
      revision: draft.revision,
      amount_paise: draft.amountPaise,
      currency: 'INR',
      receiver_vpa: draft.receiverVpa,
      original_uri: draft.originalUri,
      payment_source: draft.paymentSource,
      provider_package: draft.providerPackage,
    });

    await savePersistedRecovery({
      phase: 'LAUNCHING',
      frozenDraft: draft,
      draftHash: hash,
      assessment: makeHighResponse('2026-12-24T12:05:00.000Z'),
      cooldown: null,
      isOfflineFallback: false,
      fallbackReason: null,
      savedAtIso: '2026-12-24T12:00:00.000Z',
    });

    // Simulate fresh process state
    usePaymentOrchestrator.setState({ ...INITIAL_ORCHESTRATOR_STATE, guardianStatus: null });
    useRequestHistoryStore.setState({ records: [], hydrated: false });

    await usePaymentOrchestrator.getState().hydrateRecovery();
    expect(usePaymentOrchestrator.getState().phase).toBe('OUTCOME_UNKNOWN');
    expect(await loadPersistedRecovery()).toBeNull();

    const persistedHist = await loadPersistedHistoryRecords();
    expect(persistedHist).toHaveLength(1);
    expect(persistedHist[0].outcome).toBe('UNKNOWN');
    expect(persistedHist[0].verifiedSettlementStatus).toBe('UNVERIFIED');
  });

  test('PREFLIGHT_REFRESHED preserves completed cooldown when evidence is unchanged', () => {
    const now = Date.parse('2026-12-24T12:00:00.000Z');
    const draft = makeFrozen();
    const initialRes = makeHighResponse(new Date(now + 120_000).toISOString(), 84);
    const hash = 'b'.repeat(64);
    const evKey = buildEvidenceKey(initialRes);

    const stateInFinalReview = {
      ...INITIAL_ORCHESTRATOR_STATE,
      phase: 'FINAL_REVIEW' as const,
      frozenDraft: draft,
      draftHash: hash,
      assessment: initialRes,
      cooldown: {
        draftId: draft.draftId,
        revision: draft.revision,
        draftHash: hash,
        assessmentId: initialRes.assessment_id,
        evidenceKey: evKey,
        durationSeconds: 300,
        startedAtUtcMs: now,
        deadlineUtcMs: now + 300_000,
        startedMonotonicMs: 1000,
        deadlineMonotonicMs: 301_000,
        bootId: 'boot-1',
        completed: true,
        clockUncertain: false,
      },
    };

    const refreshedRes = makeHighResponse(new Date(now + 420_000).toISOString(), 84);
    const afterSame = paymentReducer(stateInFinalReview, {
      type: 'PREFLIGHT_REFRESHED',
      attemptId: 'pre-1',
      draftId: draft.draftId,
      revision: draft.revision,
      draftHash: hash,
      response: refreshedRes,
      isOfflineFallback: false,
      fallbackReason: null,
      nowUtcMs: now + 305_000,
    });
    expect(afterSame.phase).toBe('FINAL_REVIEW');
    expect(afterSame.cooldown?.completed).toBe(true);

    // Worsened/new high-risk evidence forces re-review
    const worsenedRes = {
      ...refreshedRes,
      risk_score: 95,
      evidence: [
        ...refreshedRes.evidence,
        { code: 'RECENT_REMOTE_TOOL_USE', type: 'OBSERVED' as const, value: true, source: 'android_usage_stats' },
      ],
    };
    const afterWorsened = paymentReducer(stateInFinalReview, {
      type: 'PREFLIGHT_REFRESHED',
      attemptId: 'pre-2',
      draftId: draft.draftId,
      revision: draft.revision,
      draftHash: hash,
      response: worsenedRes,
      isOfflineFallback: false,
      fallbackReason: null,
      nowUtcMs: now + 305_000,
    });
    expect(afterWorsened.phase).toBe('HIGH_INTERVENTION');
    expect(afterWorsened.cooldown).toBeNull();
  });

  test('PauseApiClient forwards SessionStore Bearer token for guardian & privacy routes', async () => {
    const kv = new Map<string, string>();
    const sessionStore = new SessionStore(
      {
        async getItemAsync(k) {
          return kv.get(k) ?? null;
        },
        async setItemAsync(k, v) {
          kv.set(k, v);
        },
        async deleteItemAsync(k) {
          kv.delete(k);
        },
      },
      () => Date.parse('2026-12-24T12:00:00Z'),
    );
    await sessionStore.saveSession({
      accessToken: 'jwt-valid-test-token',
      refreshToken: null,
      userId: '55555555-5555-4555-8555-555555555555',
      expiresAtIso: '2026-12-24T13:00:00Z',
    });

    let seenAuth: string | null = null;
    const mockFetch: typeof fetch = async (_url, init) => {
      const headers = init?.headers as Record<string, string> | undefined;
      seenAuth = headers?.Authorization ?? null;
      return new Response(
        JSON.stringify({
          request_id: '66666666-6666-4666-8666-666666666666',
          status: 'PENDING_MANUAL_REVIEW',
          note: 'Revoked 1 guardian link(s).',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    };

    const client = new PauseApiClient({
      baseUrl: 'http://127.0.0.1:8000',
      getAccessToken: () => sessionStore.getAccessToken(),
      fetchImpl: mockFetch,
    });
    const out = await client.deletePrivacyData();
    expect(seenAuth).toBe('Bearer jwt-valid-test-token');
    expect(out.status).toBe('PENDING_MANUAL_REVIEW');
  });

  test('Supabase signup, password sign-in, and refresh session parse real payloads cleanly', async () => {
    const prevUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
    const prevKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://demo-proj.supabase.co';
    process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test_key_12345';

    try {
      const signupAuthed = await signUpSupabaseEmail(
        'user@example.com',
        'secret123',
        'Test User',
        async () =>
          new Response(
            JSON.stringify({
              access_token: 'tok-signup',
              refresh_token: 'ref-signup',
              expires_in: 3600,
              user: { id: '77777777-7777-4777-8777-777777777777' },
            }),
            { status: 200 },
          ),
      );
      expect(signupAuthed.ok).toBe(true);
      if (signupAuthed.ok && signupAuthed.status === 'authenticated') {
        expect(signupAuthed.session.accessToken).toBe('tok-signup');
      } else {
        throw new Error('Expected immediate authenticated signup session');
      }

      const signupConfirm = await signUpSupabaseEmail(
        'confirm@example.com',
        'secret123',
        undefined,
        async () =>
          new Response(
            JSON.stringify({ id: '88888888-8888-4888-8888-888888888888', email: 'confirm@example.com' }),
            { status: 200 },
          ),
      );
      expect(signupConfirm).toEqual({
        ok: true,
        status: 'confirmation_required',
        email: 'confirm@example.com',
      });

      const signedIn = await signInSupabasePassword(
        'user@example.com',
        'secret123',
        async () =>
          new Response(
            JSON.stringify({
              access_token: 'tok-pass',
              refresh_token: 'ref-pass',
              expires_in: 3600,
              user: { id: '77777777-7777-4777-8777-777777777777' },
            }),
            { status: 200 },
          ),
      );
      expect(signedIn.ok).toBe(true);

      const refreshed = await refreshSupabaseSession(
        'ref-pass',
        async () =>
          new Response(
            JSON.stringify({
              access_token: 'tok-refreshed',
              refresh_token: 'ref-next',
              expires_in: 3600,
              user: { id: '77777777-7777-4777-8777-777777777777' },
            }),
            { status: 200 },
          ),
      );
      expect(refreshed.ok).toBe(true);
      if (refreshed.ok) {
        expect(refreshed.session.accessToken).toBe('tok-refreshed');
      }
    } finally {
      if (prevUrl === undefined) delete process.env.EXPO_PUBLIC_SUPABASE_URL;
      else process.env.EXPO_PUBLIC_SUPABASE_URL = prevUrl;
      if (prevKey === undefined) delete process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
      else process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = prevKey;
    }
  });
});
