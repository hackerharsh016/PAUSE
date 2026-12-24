/**
 * Online-first RiskAssessmentClient with strict revision/hash/expiry checks
 * and honest OFFLINE_RULES fallback on timeout/network/503 failure.
 */

import type {
  RiskAssessRequest,
  RiskAssessResponse,
  RiskReassessRequest,
} from '../../../../packages/contracts/src/api';
import type { PauseApiClient } from './apiClient';
import { buildOfflineAssessmentResponse } from './offlineRules';

export interface AssessOutcome {
  response: RiskAssessResponse;
  isOfflineFallback: boolean;
  fallbackReason: string | null;
}

export class RiskAssessmentClient {
  constructor(
    private readonly apiClient: PauseApiClient,
    private readonly nowMs: () => number = () => Date.now(),
  ) {}

  private _fallback(request: RiskAssessRequest, reason: string, purposeOverride?: string | null): AssessOutcome {
    const features =
      purposeOverride != null
        ? { ...request.features, payment_purpose: purposeOverride as RiskAssessRequest['features']['payment_purpose'] }
        : request.features;
    return {
      response: buildOfflineAssessmentResponse({
        draftId: request.draft_id,
        revision: request.revision,
        draftHash: request.draft_hash,
        features,
        nowMs: this.nowMs(),
      }),
      isOfflineFallback: true,
      fallbackReason: reason,
    };
  }

  private _validateBinding(request: RiskAssessRequest, serverRes: RiskAssessResponse): void {
    if (
      serverRes.draft_id !== request.draft_id ||
      serverRes.revision !== request.revision ||
      serverRes.draft_hash !== request.draft_hash
    ) {
      throw new Error('stale_or_mismatched_assessment_binding');
    }
    const expMs = Date.parse(serverRes.expires_at);
    if (Number.isNaN(expMs) || expMs <= this.nowMs()) {
      throw new Error('expired_assessment_response');
    }
  }

  async assess(
    request: RiskAssessRequest,
    idempotencyKey: string,
    opts?: { signal?: AbortSignal; signedIn?: boolean },
  ): Promise<AssessOutcome> {
    if (opts?.signedIn === false) {
      return this._fallback(request, 'signed_out_local_only');
    }
    try {
      const serverRes = await this.apiClient.assessRisk(request, idempotencyKey, opts?.signal);
      this._validateBinding(request, serverRes);
      return { response: serverRes, isOfflineFallback: false, fallbackReason: null };
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'online_assessment_unavailable';
      return this._fallback(request, reason);
    }
  }

  async reassess(
    request: RiskReassessRequest,
    idempotencyKey: string,
    opts?: { signal?: AbortSignal; signedIn?: boolean },
  ): Promise<AssessOutcome> {
    if (opts?.signedIn === false) {
      return this._fallback(request, 'signed_out_local_only', request.purpose_answer);
    }
    try {
      const serverRes = await this.apiClient.reassessRisk(request, idempotencyKey, opts?.signal);
      this._validateBinding(request, serverRes);
      return { response: serverRes, isOfflineFallback: false, fallbackReason: null };
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'online_assessment_unavailable';
      return this._fallback(request, reason, request.purpose_answer);
    }
  }
}
