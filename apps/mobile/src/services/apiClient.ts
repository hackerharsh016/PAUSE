/**
 * Typed PAUSE API client with runtime Zod validation, timeout, abort support,
 * and zero blind retries for mutations.
 */

import type { z } from 'zod';
import {
  ErrorEnvelopeSchema,
  HealthResponseSchema,
  ReadinessResponseSchema,
  RiskAssessResponseSchema,
  RiskConfigResponseSchema,
} from '../contracts/schemas';

export class ApiClientError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly retryable: boolean,
    public readonly requestId: string | null = null,
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

export interface ApiClientOptions {
  baseUrl: string;
  getAccessToken?: () => Promise<string | null>;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export class PauseApiClient {
  private readonly baseUrl: string;
  private readonly getAccessToken: () => Promise<string | null>;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(options: ApiClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/+$/, '');
    this.getAccessToken = options.getAccessToken ?? (async () => null);
    this.timeoutMs = options.timeoutMs ?? 3000;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  private async requestJson<T>(
    path: string,
    schema: z.ZodType<T>,
    init: {
      method: 'GET' | 'POST' | 'PUT' | 'DELETE';
      body?: unknown;
      idempotencyKey?: string;
      requiresAuth?: boolean;
      signal?: AbortSignal;
    },
  ): Promise<T> {
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    if (init.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (init.idempotencyKey) {
      headers['Idempotency-Key'] = init.idempotencyKey;
    }
    if (init.requiresAuth) {
      const token = await this.getAccessToken();
      if (!token) {
        throw new ApiClientError(401, 'UNAUTHENTICATED', 'Sign-in required for online request.', false);
      }
      headers.Authorization = `Bearer ${token}`;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const onExternalAbort = () => controller.abort();
    init.signal?.addEventListener('abort', onExternalAbort);

    let response: Response;
    try {
      response = await this.fetchImpl(`${this.baseUrl}${path}`, {
        method: init.method,
        headers,
        body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
        signal: controller.signal,
      });
    } catch (err) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      throw new ApiClientError(
        0,
        isAbort ? 'REQUEST_TIMEOUT_OR_ABORTED' : 'NETWORK_ERROR',
        isAbort ? 'Request timed out or was cancelled.' : 'Unable to reach PAUSE backend.',
        true,
      );
    } finally {
      clearTimeout(timer);
      init.signal?.removeEventListener('abort', onExternalAbort);
    }

    const text = await response.text();
    let jsonBody: unknown = null;
    try {
      jsonBody = text ? JSON.parse(text) : null;
    } catch {
      throw new ApiClientError(
        response.status,
        'INVALID_JSON',
        'Server returned non-JSON response.',
        false,
        response.headers.get('X-Request-ID'),
      );
    }

    if (!response.ok) {
      const parsedErr = ErrorEnvelopeSchema.safeParse(jsonBody);
      if (parsedErr.success) {
        throw new ApiClientError(
          response.status,
          parsedErr.data.code,
          parsedErr.data.message,
          parsedErr.data.retryable,
          parsedErr.data.request_id,
        );
      }
      throw new ApiClientError(
        response.status,
        'HTTP_ERROR',
        `Request failed with status ${response.status}.`,
        response.status === 429 || response.status >= 500,
        response.headers.get('X-Request-ID'),
      );
    }

    const parsed = schema.safeParse(jsonBody);
    if (!parsed.success) {
      throw new ApiClientError(
        response.status,
        'CONTRACT_VALIDATION_FAILED',
        'Server response did not match expected schema.',
        false,
        response.headers.get('X-Request-ID'),
      );
    }
    return parsed.data;
  }

  getHealth(signal?: AbortSignal) {
    return this.requestJson('/health', HealthResponseSchema, { method: 'GET', signal });
  }

  getReadiness(signal?: AbortSignal) {
    return this.requestJson('/ready', ReadinessResponseSchema, { method: 'GET', signal });
  }

  getRiskConfig(signal?: AbortSignal) {
    return this.requestJson('/api/v1/risk/config', RiskConfigResponseSchema, {
      method: 'GET',
      signal,
    });
  }

  assessRisk(payload: unknown, idempotencyKey: string, signal?: AbortSignal) {
    return this.requestJson('/api/v1/risk/assess', RiskAssessResponseSchema, {
      method: 'POST',
      body: payload,
      idempotencyKey,
      requiresAuth: true,
      signal,
    });
  }

  reassessRisk(payload: unknown, idempotencyKey: string, signal?: AbortSignal) {
    return this.requestJson('/api/v1/risk/reassess', RiskAssessResponseSchema, {
      method: 'POST',
      body: payload,
      idempotencyKey,
      requiresAuth: true,
      signal,
    });
  }
}
