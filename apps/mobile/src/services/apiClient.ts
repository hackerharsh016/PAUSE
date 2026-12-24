/**
 * Typed PAUSE API client with runtime Zod validation, timeout, abort support,
 * and zero blind retries for mutations.
 */

import type { z } from 'zod';
import {
  DeviceRegisterResponseSchema,
  ErrorEnvelopeSchema,
  GuardianAlertDetailSchema,
  GuardianInviteResponseSchema,
  GuardianPolicyResponseSchema,
  GuardianRelationshipListSchema,
  GuardianRelationshipSummarySchema,
  GuardianResponseResultSchema,
  HealthResponseSchema,
  NotificationInboxListSchema,
  PrivacyActionResponseSchema,
  ProfileSyncResponseSchema,
  ReadinessResponseSchema,
  RiskAssessResponseSchema,
  RiskConfigResponseSchema,
  ScamCheckResponseSchema,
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
    this.timeoutMs = options.timeoutMs ?? 10000;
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

  listGuardians(signal?: AbortSignal) {
    return this.requestJson('/api/v1/guardians', GuardianRelationshipListSchema, {
      method: 'GET',
      requiresAuth: true,
      signal,
    });
  }

  inviteGuardian(
    payload: { intended_contact_hint: string; display_label: string; expires_in_hours?: number },
    signal?: AbortSignal,
  ) {
    return this.requestJson('/api/v1/guardians/invite', GuardianInviteResponseSchema, {
      method: 'POST',
      body: payload,
      requiresAuth: true,
      signal,
    });
  }

  acceptGuardianInvite(invitationToken: string, signal?: AbortSignal) {
    return this.requestJson('/api/v1/guardians/accept', GuardianRelationshipSummarySchema, {
      method: 'POST',
      body: { invitation_token: invitationToken },
      requiresAuth: true,
      signal,
    });
  }

  revokeGuardian(relationshipId: string, signal?: AbortSignal) {
    return this.requestJson(
      `/api/v1/guardians/${encodeURIComponent(relationshipId)}`,
      GuardianRelationshipSummarySchema.pick({ status: true }).extend({ relationship_id: GuardianRelationshipSummarySchema.shape.id }),
      {
        method: 'DELETE',
        requiresAuth: true,
        signal,
      },
    );
  }

  getGuardianPolicy(signal?: AbortSignal) {
    return this.requestJson('/api/v1/guardians/policy', GuardianPolicyResponseSchema, {
      method: 'GET',
      requiresAuth: true,
      signal,
    });
  }

  updateGuardianPolicy(
    payload: {
      enabled: boolean;
      threshold_paise: number | null;
      notify_levels: ('MEDIUM' | 'HIGH')[];
      timeout_seconds: number;
      share_amount: boolean;
      share_masked_receiver: boolean;
      share_reason_codes: boolean;
    },
    signal?: AbortSignal,
  ) {
    return this.requestJson('/api/v1/guardians/policy', GuardianPolicyResponseSchema, {
      method: 'PUT',
      body: payload,
      requiresAuth: true,
      signal,
    });
  }

  createGuardianAlert(
    payload: { assessment_id: string; draft_revision: number; masked_receiver?: string | null },
    idempotencyKey: string,
    signal?: AbortSignal,
  ) {
    return this.requestJson('/api/v1/guardian-alerts', GuardianAlertDetailSchema, {
      method: 'POST',
      body: payload,
      idempotencyKey,
      requiresAuth: true,
      signal,
    });
  }

  getGuardianAlert(alertId: string, signal?: AbortSignal) {
    return this.requestJson(
      `/api/v1/guardian-alerts/${encodeURIComponent(alertId)}`,
      GuardianAlertDetailSchema,
      {
        method: 'GET',
        requiresAuth: true,
        signal,
      },
    );
  }

  respondGuardianAlert(
    alertId: string,
    payload: { advice: 'RECOMMEND_CANCEL' | 'LOOKS_OKAY_AFTER_VERIFICATION'; note?: string | null },
    idempotencyKey: string,
    signal?: AbortSignal,
  ) {
    return this.requestJson(
      `/api/v1/guardian-alerts/${encodeURIComponent(alertId)}/response`,
      GuardianResponseResultSchema,
      {
        method: 'POST',
        body: payload,
        idempotencyKey,
        requiresAuth: true,
        signal,
      },
    );
  }

  registerDevice(
    payload: { platform: 'android' | 'ios'; push_token: string },
    signal?: AbortSignal,
  ) {
    return this.requestJson('/api/v1/devices/register', DeviceRegisterResponseSchema, {
      method: 'POST',
      body: payload,
      requiresAuth: true,
      signal,
    });
  }

  listNotifications(signal?: AbortSignal) {
    return this.requestJson('/api/v1/notifications', NotificationInboxListSchema, {
      method: 'GET',
      requiresAuth: true,
      signal,
    });
  }

  exportPrivacyData(signal?: AbortSignal) {
    return this.requestJson('/api/v1/privacy/export', PrivacyActionResponseSchema, {
      method: 'POST',
      requiresAuth: true,
      signal,
    });
  }

  deletePrivacyData(signal?: AbortSignal) {
    return this.requestJson('/api/v1/privacy/delete', PrivacyActionResponseSchema, {
      method: 'POST',
      requiresAuth: true,
      signal,
    });
  }

  checkScamOnline(
    payload: { content_type: 'text' | 'link' | 'qr'; content: string },
    signal?: AbortSignal,
  ) {
    return this.requestJson('/api/v1/scam/check', ScamCheckResponseSchema, {
      method: 'POST',
      body: payload,
      requiresAuth: true,
      signal,
    });
  }

  syncProfile(locale = 'en-IN', signal?: AbortSignal) {
    return this.requestJson('/api/v1/profile/sync', ProfileSyncResponseSchema, {
      method: 'POST',
      body: { locale },
      requiresAuth: true,
      signal,
    });
  }
}
