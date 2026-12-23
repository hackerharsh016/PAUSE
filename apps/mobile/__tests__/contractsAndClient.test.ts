import goldenFixture from '../../../packages/contracts/fixtures/golden_draft_hash.json';
import { canonicalDraftJson } from '../../../packages/contracts/src/canonical';
import { RiskAssessResponseSchema } from '../src/contracts/schemas';
import { ApiClientError, PauseApiClient } from '../src/services/apiClient';

describe('canonical draft encoding parity', () => {
  test('matches Python golden vectors byte-for-byte', () => {
    for (const vec of goldenFixture.vectors) {
      const actual = canonicalDraftJson(vec.input as Parameters<typeof canonicalDraftJson>[0]);
      expect(actual).toBe(vec.expected_canonical_json);
    }
  });
});

describe('Zod contract validation & PauseApiClient', () => {
  test('rejects malformed or contradictory API response payloads', () => {
    const parsed = RiskAssessResponseSchema.safeParse({
      assessment_id: 'not-a-uuid',
      risk_score: 150,
    });
    expect(parsed.success).toBe(false);
  });

  test('validates honest /ready 503 error envelope and never retries mutations blindly', async () => {
    let callCount = 0;
    const mockFetch: typeof fetch = async () => {
      callCount += 1;
      return new Response(
        JSON.stringify({
          code: 'ENGINE_NOT_READY',
          message: 'Pending Tasks 05-06',
          retryable: false,
          request_id: 'req-123',
        }),
        { status: 503, headers: { 'Content-Type': 'application/json' } },
      );
    };

    const client = new PauseApiClient({
      baseUrl: 'http://127.0.0.1:8000',
      getAccessToken: async () => 'fake-token-for-unit-test',
      fetchImpl: mockFetch,
    });

    await expect(client.assessRisk({ test: true }, 'idem-1')).rejects.toMatchObject({
      statusCode: 503,
      code: 'ENGINE_NOT_READY',
      retryable: false,
      requestId: 'req-123',
    } satisfies Partial<ApiClientError>);
    expect(callCount).toBe(1);
  });

  test('blocks unauthenticated call to protected endpoint cleanly', async () => {
    const client = new PauseApiClient({
      baseUrl: 'http://127.0.0.1:8000',
      getAccessToken: async () => null,
    });
    await expect(client.assessRisk({}, 'idem-2')).rejects.toMatchObject({
      statusCode: 401,
      code: 'UNAUTHENTICATED',
    });
  });

  test('handles timeout/abort cleanly', async () => {
    const slowFetch: typeof fetch = async (_url, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          const e = new Error('aborted');
          e.name = 'AbortError';
          reject(e);
        });
      });

    const client = new PauseApiClient({
      baseUrl: 'http://127.0.0.1:8000',
      timeoutMs: 30,
      fetchImpl: slowFetch,
    });
    await expect(client.getHealth()).rejects.toMatchObject({
      code: 'REQUEST_TIMEOUT_OR_ABORTED',
    });
  });
});
