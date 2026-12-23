/**
 * Deterministic FeatureSnapshotService (Task 04).
 *
 * Guarantees:
 * - Emits EXACTLY the 20 allowlisted features (zero VPA, raw URI, contact name, scenario, or receiver_risk_score).
 * - Unknown / denied / unsupported / stale / no_history / not_applicable stay null (NEVER false or 0).
 * - Excludes demo, cancelled, and flagged requests from trusted baseline.
 * - Minimum 10 suitable prior requests before computing median/MAD baseline ratio (no div-by-zero).
 * - payment_purpose masked to 'unknown' on initial Pay; actual answer only post-question.
 * - Discards late native snapshots if draft revision changed during async collection.
 * - Clamps durations to >= 0 under clock rollback.
 */

import type {
  FeatureName,
  PaymentPurpose,
  PaymentSource,
  PlatformName,
  RiskFeatures,
  SignalAvailability,
  SignalMeta,
} from '../../../../packages/contracts/src/api';
import type {
  DeviceSignalSnapshot,
  SignalObservation,
} from '../../modules/pause-device-intelligence/src';
import type { EntrySource, FrozenDraftSnapshot } from '../stores/paymentDraftStore';

export const MIN_BASELINE_HISTORY_COUNT = 10;
export const VELOCITY_WINDOW_MS = 24 * 60 * 60 * 1000; // 24h proposal
export const WARNING_DISMISSAL_WINDOW_MS = 30 * 24 * 60 * 60 * 1000; // 30d proposal
export const DEFAULT_FRESHNESS_MAX_AGE_MS = 60 * 1000; // 60s proposal

export interface LocalHistoryEntry {
  requestId: string;
  revision: number;
  receiverKeyHash: string; // Opaque local hash — never raw VPA sent to server
  amountPaise: number;
  createdAtMs: number;
  outcome: 'COMPLETED_REPORTED' | 'UNKNOWN' | 'CANCELLED' | 'FAILED';
  isDemo: boolean;
  wasFlaggedHigh: boolean;
  warningDismissed: boolean;
}

export interface RobustBaseline {
  count: number;
  medianPaise: number | null;
  madPaise: number | null;
}

export interface SnapshotBuildResult {
  draftId: string;
  revision: number;
  platform: PlatformName;
  amountPaise: number;
  features: RiskFeatures;
  availability: Partial<Record<FeatureName, SignalMeta>>;
}

function median(sorted: number[]): number {
  const n = sorted.length;
  const mid = Math.floor(n / 2);
  return n % 2 === 1 ? sorted[mid] : Math.floor((sorted[mid - 1] + sorted[mid]) / 2);
}

/**
 * Robust median / MAD over trusted local requests ONLY.
 * Excludes demo, cancelled, and high-flagged records to reduce baseline poisoning.
 */
export function computeRobustBaseline(
  history: LocalHistoryEntry[],
  currentRequestId?: string,
): RobustBaseline {
  // Deduplicate by requestId (keep highest revision)
  const byReq = new Map<string, LocalHistoryEntry>();
  for (const h of history) {
    if (currentRequestId && h.requestId === currentRequestId) continue;
    const prev = byReq.get(h.requestId);
    if (!prev || h.revision > prev.revision) byReq.set(h.requestId, h);
  }

  const trusted = [...byReq.values()].filter(
    (h) => !h.isDemo && !h.wasFlaggedHigh && h.outcome !== 'CANCELLED' && h.amountPaise > 0,
  );
  if (trusted.length === 0) {
    return { count: 0, medianPaise: null, madPaise: null };
  }
  const sorted = trusted.map((t) => t.amountPaise).sort((a, b) => a - b);
  const med = median(sorted);
  const absDevs = sorted.map((v) => Math.abs(v - med)).sort((a, b) => a - b);
  const mad = median(absDevs);
  return { count: trusted.length, medianPaise: med, madPaise: mad };
}

/**
 * Normalizes mobile EntrySource into V1 dataset payment_source enum.
 * Explicit mapping: `number_local` -> `saved_contact` (documented in feature_semantics.md).
 */
export function normalizePaymentSource(source: EntrySource | string): PaymentSource {
  switch (source) {
    case 'qr':
      return 'qr';
    case 'upi_id':
      return 'upi_id';
    case 'saved_contact':
    case 'number_local':
      return 'saved_contact';
    case 'shared_link':
      return 'shared_link';
    default:
      return 'unknown';
  }
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

function sanitizeObservation<T>(
  obs: SignalObservation<T>,
  nowMs: number,
  maxAgeMs: number,
): { value: T | null; meta: SignalMeta } {
  const obsMs = Date.parse(obs.observedAtIso);
  const isStaleByClock =
    obs.value !== null &&
    (Number.isNaN(obsMs) || nowMs < obsMs || nowMs - obsMs > maxAgeMs);

  if (isStaleByClock) {
    return {
      value: null,
      meta: {
        availability: 'stale',
        source: obs.source,
        observed_at: Number.isNaN(obsMs) ? null : obs.observedAtIso,
      },
    };
  }

  return {
    value: obs.value,
    meta: {
      availability: obs.availability as SignalAvailability,
      source: obs.source,
      observed_at: obs.observedAtIso,
    },
  };
}

function isUnusualHour(nowMs: number, trustedHistory: LocalHistoryEntry[]): boolean {
  const currentHour = new Date(nowMs).getUTCHours();
  const hours = trustedHistory.map((h) => new Date(h.createdAtMs).getUTCHours());
  const nearCount = hours.filter((hr) => {
    const diff = Math.abs(hr - currentHour);
    return Math.min(diff, 24 - diff) <= 2;
  }).length;
  return nearCount / hours.length < 0.1;
}

export interface BuildFeatureSnapshotInput {
  frozenDraft: FrozenDraftSnapshot;
  receiverKeyHash: string;
  history: LocalHistoryEntry[];
  deviceSnapshot: DeviceSignalSnapshot;
  nowMs: number;
  purposeAnswer?: PaymentPurpose | null; // null/omitted on initial Pay -> masked to 'unknown'
  freshnessMaxAgeMs?: number;
  getCurrentRevision?: () => number;
}

/**
 * Builds the 20-feature snapshot bound to frozenDraft.revision.
 * Returns null if draft revision changed mid-collection (race protection).
 */
export function buildFeatureSnapshot(
  input: BuildFeatureSnapshotInput,
): SnapshotBuildResult | null {
  if (input.getCurrentRevision && input.getCurrentRevision() !== input.frozenDraft.revision) {
    return null;
  }

  const { frozenDraft, history, deviceSnapshot, nowMs } = input;
  const maxAgeMs = input.freshnessMaxAgeMs ?? DEFAULT_FRESHNESS_MAX_AGE_MS;
  const nowIso = new Date(nowMs).toISOString();

  // Deduplicate prior requests excluding current draft
  const priorByReq = new Map<string, LocalHistoryEntry>();
  for (const entry of history) {
    if (entry.requestId === frozenDraft.draftId) continue;
    const prev = priorByReq.get(entry.requestId);
    if (!prev || entry.revision > prev.revision) priorByReq.set(entry.requestId, entry);
  }
  const distinctPrior = [...priorByReq.values()].filter((h) => !h.isDemo);
  const historyCount = distinctPrior.length;

  const baseline = computeRobustBaseline(history, frozenDraft.draftId);
  const hasSufficientBaseline =
    baseline.count >= MIN_BASELINE_HISTORY_COUNT &&
    baseline.medianPaise !== null &&
    baseline.medianPaise > 0;

  const amountInr = frozenDraft.amountPaise / 100;
  const amountRatio = hasSufficientBaseline
    ? round4(frozenDraft.amountPaise / (baseline.medianPaise as number))
    : null;

  const receiverRequestCount =
    historyCount > 0
      ? distinctPrior.filter((h) => h.receiverKeyHash === input.receiverKeyHash).length
      : null;
  const isNewReceiver = receiverRequestCount !== null ? receiverRequestCount === 0 : null;

  const velocity24h = distinctPrior.filter(
    (h) => h.createdAtMs <= nowMs && nowMs - h.createdAtMs <= VELOCITY_WINDOW_MS,
  ).length;

  const prevDismissals = distinctPrior.filter(
    (h) =>
      h.warningDismissed &&
      h.createdAtMs <= nowMs &&
      nowMs - h.createdAtMs <= WARNING_DISMISSAL_WINDOW_MS,
  ).length;

  const trustedForTime = distinctPrior.filter(
    (h) => !h.wasFlaggedHigh && h.outcome !== 'CANCELLED',
  );
  const unusualTime =
    trustedForTime.length >= MIN_BASELINE_HISTORY_COUNT
      ? isUnusualHour(nowMs, trustedForTime)
      : null;

  const normalizedSource = normalizePaymentSource(frozenDraft.paymentSource);
  const receiverIdPasted =
    normalizedSource === 'upi_id' ? Boolean(frozenDraft.metrics.receiverIdPasted) : null;

  // Monotonic non-negative clamping protects against wall-clock rollback
  const sessionDurationSeconds = Math.max(
    0,
    Math.floor((nowMs - frozenDraft.metrics.sessionStartedAtMs) / 1000),
  );
  const amountEntryDurationMs =
    frozenDraft.metrics.amountEntryStartedAtMs !== null
      ? Math.max(0, Math.floor(nowMs - frozenDraft.metrics.amountEntryStartedAtMs))
      : 0;

  // Native device signals (never coerce null -> false)
  const callObs = sanitizeObservation(deviceSnapshot.activeCall, nowMs, maxAgeMs);
  const callDurObs = sanitizeObservation(deviceSnapshot.callDurationSeconds, nowMs, maxAgeMs);
  const installObs = sanitizeObservation(deviceSnapshot.recentRemoteAppInstall, nowMs, maxAgeMs);
  const usageObs = sanitizeObservation(deviceSnapshot.recentRemoteAppUsage, nowMs, maxAgeMs);
  const switchObs = sanitizeObservation(deviceSnapshot.communicationAppSwitchCount, nowMs, maxAgeMs);

  const features: RiskFeatures = {
    amount: amountInr,
    amount_to_baseline_ratio: amountRatio,
    is_new_receiver: isNewReceiver,
    receiver_request_count: receiverRequestCount,
    payment_velocity_24h: velocity24h,
    payment_purpose: input.purposeAnswer ?? 'unknown',
    payment_source: normalizedSource,
    active_call: callObs.value,
    call_duration_seconds: callDurObs.value,
    recent_remote_app_install: installObs.value,
    recent_remote_app_usage: usageObs.value,
    communication_app_switch_count: switchObs.value,
    unusual_session_time: unusualTime,
    amount_entry_duration_ms: amountEntryDurationMs,
    amount_edit_count: Math.max(0, frozenDraft.metrics.amountEditCount),
    receiver_edit_count: Math.max(0, frozenDraft.metrics.receiverEditCount),
    receiver_id_pasted: receiverIdPasted,
    session_duration_seconds: sessionDurationSeconds,
    previous_warning_dismissals: prevDismissals,
    history_count: historyCount,
  };

  const availability: Partial<Record<FeatureName, SignalMeta>> = {
    amount: { availability: 'observed', source: 'draft', observed_at: frozenDraft.frozenAtIso },
    amount_to_baseline_ratio: hasSufficientBaseline
      ? { availability: 'derived', source: 'local_baseline', observed_at: nowIso }
      : { availability: 'no_history', source: 'local_baseline', observed_at: nowIso },
    is_new_receiver:
      isNewReceiver !== null
        ? { availability: 'derived', source: 'local_history', observed_at: nowIso }
        : { availability: 'no_history', source: 'local_history', observed_at: nowIso },
    receiver_request_count:
      receiverRequestCount !== null
        ? { availability: 'derived', source: 'local_history', observed_at: nowIso }
        : { availability: 'no_history', source: 'local_history', observed_at: nowIso },
    payment_velocity_24h: { availability: 'derived', source: 'local_history', observed_at: nowIso },
    payment_purpose: input.purposeAnswer
      ? { availability: 'observed', source: 'user_answer', observed_at: nowIso }
      : { availability: 'not_applicable', source: 'pre_question', observed_at: nowIso },
    payment_source: { availability: 'observed', source: 'draft', observed_at: frozenDraft.frozenAtIso },
    active_call: callObs.meta,
    call_duration_seconds: callDurObs.meta,
    recent_remote_app_install: installObs.meta,
    recent_remote_app_usage: usageObs.meta,
    communication_app_switch_count: switchObs.meta,
    unusual_session_time:
      unusualTime !== null
        ? { availability: 'derived', source: 'local_baseline', observed_at: nowIso }
        : { availability: 'no_history', source: 'local_baseline', observed_at: nowIso },
    amount_entry_duration_ms: { availability: 'observed', source: 'in_app', observed_at: nowIso },
    amount_edit_count: { availability: 'observed', source: 'in_app', observed_at: nowIso },
    receiver_edit_count: { availability: 'observed', source: 'in_app', observed_at: nowIso },
    receiver_id_pasted:
      receiverIdPasted !== null
        ? { availability: 'observed', source: 'in_app', observed_at: nowIso }
        : { availability: 'not_applicable', source: 'in_app', observed_at: nowIso },
    session_duration_seconds: { availability: 'observed', source: 'in_app', observed_at: nowIso },
    previous_warning_dismissals: { availability: 'derived', source: 'local_history', observed_at: nowIso },
    history_count: { availability: 'derived', source: 'local_history', observed_at: nowIso },
  };

  const platform: PlatformName = deviceSnapshot.platform === 'ios' ? 'ios' : 'android';

  return {
    draftId: frozenDraft.draftId,
    revision: frozenDraft.revision,
    platform,
    amountPaise: frozenDraft.amountPaise,
    features,
    availability,
  };
}
