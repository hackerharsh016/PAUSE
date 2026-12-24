import goldenVectors from '../../../packages/risk-config/golden_vectors_v1.json';
import {
  buildOfflineAssessmentResponse,
  evaluateRulesOffline,
} from '../src/services/offlineRules';
import { RiskAssessmentClient } from '../src/services/riskAssessmentClient';
import { PauseApiClient } from '../src/services/apiClient';
import type { RiskAssessRequest } from '../../../packages/contracts/src/api';

describe('Python / TypeScript offline rules parity', () => {
  test('matches every shared golden vector identically', () => {
    for (const c of goldenVectors.cases) {
      const res = evaluateRulesOffline(c.features as Record<string, unknown>);
      expect(res.ruleScore).toBe(c.expected_rule_score);
      expect(res.triggeredCodes).toEqual(c.expected_triggered_codes);
      expect(res.coverage).toBe(c.expected_coverage);
    }
  });

  test('offline fallback uses local- prefix, never fakes ML score, never emits silent LOW', () => {
    const ordinary = goldenVectors.cases[0];
    const res = buildOfflineAssessmentResponse({
      draftId: '11111111-1111-4111-8111-111111111111',
      revision: 1,
      draftHash: 'a'.repeat(64),
      features: ordinary.features as unknown as RiskAssessRequest['features'],
      nowMs: Date.parse('2026-12-24T10:00:00Z'),
    });
    expect(res.assessment_id.startsWith('local-offline-')).toBe(true);
    expect(res.mode).toBe('OFFLINE_RULES');
    expect(res.model_version).toBeNull();
    expect(res.risk_level).toBe('INCOMPLETE');
    expect(res.intervention.guardian_eligible).toBe(false);
  });
});

describe('RiskAssessmentClient online-first + offline fallback', () => {
  const sampleReq: RiskAssessRequest = {
    draft_id: '11111111-1111-4111-8111-111111111111',
    revision: 2,
    draft_hash: 'b'.repeat(64),
    schema_version: '1.0',
    platform: 'android',
    amount_paise: 25000,
    features: goldenVectors.cases[0].features as unknown as RiskAssessRequest['features'],
    availability: {},
  };

  test('falls back honestly to OFFLINE_RULES on network error/timeout', async () => {
    const api = new PauseApiClient({
      baseUrl: 'http://127.0.0.1:8000',
      getAccessToken: async () => 'tok',
      fetchImpl: async () => {
        throw new Error('network down');
      },
    });
    const client = new RiskAssessmentClient(api);
    const out = await client.assess(sampleReq, 'idem-1');
    expect(out.isOfflineFallback).toBe(true);
    expect(out.response.mode).toBe('OFFLINE_RULES');
    expect(out.response.model_version).toBeNull();
  });

  test('rejects mismatched revision from server and falls back safely', async () => {
    const api = new PauseApiClient({
      baseUrl: 'http://127.0.0.1:8000',
      getAccessToken: async () => 'tok',
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            assessment_id: '22222222-2222-4222-8222-222222222222',
            draft_id: sampleReq.draft_id,
            revision: 99, // mismatched!
            draft_hash: sampleReq.draft_hash,
            schema_version: '1.0',
            model_version: '1.0.0',
            policy_version: '1.0.0',
            mode: 'ONLINE_HYBRID',
            risk_score: 10,
            risk_level: 'LOW',
            coverage: 'FULL',
            applicable_count: 8,
            available_count: 8,
            evidence: [],
            unavailable_checks: [],
            expires_at: '2099-01-01T00:00:00Z',
            intervention: { action: 'ALLOW_HANDOFF', duration_seconds: 0, guardian_eligible: false },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
    });
    const client = new RiskAssessmentClient(api);
    const out = await client.assess(sampleReq, 'idem-2');
    expect(out.isOfflineFallback).toBe(true);
    expect(out.fallbackReason).toContain('mismatched');
  });
});
