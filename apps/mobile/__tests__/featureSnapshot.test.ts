import { ALLOWLISTED_FEATURES } from '../../../packages/contracts/src/api';
import {
  buildFeatureSnapshot,
  computeRobustBaseline,
  normalizePaymentSource,
  type LocalHistoryEntry,
} from '../src/services/featureSnapshotService';
import {
  makeAndroidObservedFixture,
  makeDeniedPermissionsFixture,
  makeIosReducedFixture,
} from '../src/services/featureFixtures';
import type { FrozenDraftSnapshot } from '../src/stores/paymentDraftStore';

const NOW_MS = Date.parse('2026-12-24T10:00:00.000Z');
const NOW_ISO = new Date(NOW_MS).toISOString();

function makeDraft(overrides?: Partial<FrozenDraftSnapshot>): FrozenDraftSnapshot {
  return {
    draftId: 'req-current',
    revision: 2,
    receiverVpa: 'secret.person@example',
    originalUri: null,
    amountPaise: 50025,
    currency: 'INR',
    paymentSource: 'upi_id',
    providerPackage: 'com.google.android.apps.nbu.paisa.user',
    isDemoAdapter: false,
    frozenAtIso: NOW_ISO,
    metrics: {
      sessionStartedAtMs: NOW_MS - 18_000,
      amountEntryStartedAtMs: NOW_MS - 5_000,
      amountEditCount: 1,
      receiverEditCount: 0,
      receiverIdPasted: true,
    },
    ...overrides,
  };
}

function makeHistory(count: number, amountPaise = 100000): LocalHistoryEntry[] {
  return Array.from({ length: count }, (_, i) => ({
    requestId: `hist-${i}`,
    revision: 1,
    receiverKeyHash: i === 0 ? 'hash-match' : `hash-${i}`,
    amountPaise,
    createdAtMs: NOW_MS - (i + 1) * 3_600_000,
    outcome: 'COMPLETED_REPORTED' as const,
    isDemo: false,
    wasFlaggedHigh: false,
    warningDismissed: i === 1,
  }));
}

describe('FeatureSnapshotService (exact 20-feature allowlist)', () => {
  test('emits exactly 20 allowlisted fields and excludes VPA/URI/metadata', () => {
    const res = buildFeatureSnapshot({
      frozenDraft: makeDraft(),
      receiverKeyHash: 'hash-new',
      history: makeHistory(12, 100000),
      deviceSnapshot: makeAndroidObservedFixture(NOW_ISO, { activeCall: true, callDurationSeconds: 120 }),
      nowMs: NOW_MS,
    });
    expect(res).not.toBeNull();
    const keys = Object.keys(res!.features).sort();
    expect(keys).toEqual([...ALLOWLISTED_FEATURES].sort());
    expect(res!.features.amount).toBe(500.25);
    expect(res!.features.amount_to_baseline_ratio).toBe(0.5003);
    expect(res!.features.is_new_receiver).toBe(true);
    expect(res!.features.receiver_request_count).toBe(0);
    expect(res!.features.payment_purpose).toBeNull(); // masked before question without contradicting not_applicable
    expect(res!.features.receiver_id_pasted).toBe(true);
    expect(res!.features.previous_warning_dismissals).toBe(1);
    expect(res!.features.active_call).toBe(true);
    expect(res!.features.call_duration_seconds).toBe(120);
    expect(JSON.stringify(res)).not.toContain('secret.person@example');
  });

  test('cold start keeps history-derived features null (no_history), never false', () => {
    const res = buildFeatureSnapshot({
      frozenDraft: makeDraft(),
      receiverKeyHash: 'hash-new',
      history: [],
      deviceSnapshot: makeAndroidObservedFixture(NOW_ISO),
      nowMs: NOW_MS,
    })!;
    expect(res.features.history_count).toBe(0);
    expect(res.features.amount_to_baseline_ratio).toBeNull();
    expect(res.availability.amount_to_baseline_ratio?.availability).toBe('no_history');
    expect(res.features.is_new_receiver).toBeNull();
    expect(res.features.receiver_request_count).toBeNull();
    expect(res.features.unusual_session_time).toBeNull();
    expect(res.features.payment_velocity_24h).toBe(0);
  });

  test('denied permissions and iOS reduced stay null (never coerced to false)', () => {
    const denied = buildFeatureSnapshot({
      frozenDraft: makeDraft(),
      receiverKeyHash: 'hash-new',
      history: [],
      deviceSnapshot: makeDeniedPermissionsFixture(NOW_ISO),
      nowMs: NOW_MS,
    })!;
    expect(denied.features.active_call).toBeNull();
    expect(denied.availability.active_call?.availability).toBe('permission_denied');
    expect(denied.features.recent_remote_app_usage).toBeNull();
    expect(denied.features.communication_app_switch_count).toBeNull();

    const ios = buildFeatureSnapshot({
      frozenDraft: makeDraft(),
      receiverKeyHash: 'hash-new',
      history: [],
      deviceSnapshot: makeIosReducedFixture(NOW_ISO),
      nowMs: NOW_MS,
    })!;
    expect(ios.platform).toBe('ios');
    expect(ios.features.active_call).toBeNull();
    expect(ios.features.recent_remote_app_install).toBeNull();
    expect(ios.features.recent_remote_app_usage).toBeNull();
    expect(ios.features.communication_app_switch_count).toBeNull();
    expect(ios.availability.recent_remote_app_usage?.availability).toBe('unsupported');
  });

  test('marks stale native snapshot null and clamps clock rollback durations to 0', () => {
    const staleIso = new Date(NOW_MS - 120_000).toISOString();
    const res = buildFeatureSnapshot({
      frozenDraft: makeDraft({
        metrics: {
          sessionStartedAtMs: NOW_MS + 60_000, // simulated backward clock jump
          amountEntryStartedAtMs: NOW_MS + 10_000,
          amountEditCount: 0,
          receiverEditCount: 0,
          receiverIdPasted: false,
        },
      }),
      receiverKeyHash: 'hash-match',
      history: makeHistory(2),
      deviceSnapshot: makeAndroidObservedFixture(staleIso, { activeCall: true }),
      nowMs: NOW_MS,
      freshnessMaxAgeMs: 60_000,
    })!;
    expect(res.features.active_call).toBeNull();
    expect(res.availability.active_call?.availability).toBe('stale');
    expect(res.features.session_duration_seconds).toBe(0);
    expect(res.features.amount_entry_duration_ms).toBe(0);
  });

  test('receiver_id_pasted is null (not_applicable) for QR and normalizes source categories', () => {
    const res = buildFeatureSnapshot({
      frozenDraft: makeDraft({ paymentSource: 'qr' }),
      receiverKeyHash: 'hash-match',
      history: makeHistory(2),
      deviceSnapshot: makeAndroidObservedFixture(NOW_ISO),
      nowMs: NOW_MS,
      purposeAnswer: 'services',
    })!;
    expect(res.features.receiver_id_pasted).toBeNull();
    expect(res.availability.receiver_id_pasted?.availability).toBe('not_applicable');
    expect(res.features.payment_purpose).toBe('services');
    expect(normalizePaymentSource('number_local')).toBe('saved_contact');
    expect(normalizePaymentSource('unknown_method')).toBe('unknown');
  });

  test('discards late snapshot when draft revision changed during async collection', () => {
    const res = buildFeatureSnapshot({
      frozenDraft: makeDraft({ revision: 2 }),
      receiverKeyHash: 'hash-x',
      history: [],
      deviceSnapshot: makeAndroidObservedFixture(NOW_ISO),
      nowMs: NOW_MS,
      getCurrentRevision: () => 3, // edited mid-flight
    });
    expect(res).toBeNull();
  });

  test('robust baseline excludes demo, cancelled, high-flagged, and duplicate revisions', () => {
    const history: LocalHistoryEntry[] = [
      ...makeHistory(3, 100000),
      {
        requestId: 'hist-0', // duplicate older revision
        revision: 0,
        receiverKeyHash: 'hash-match',
        amountPaise: 99999999,
        createdAtMs: NOW_MS - 1000,
        outcome: 'COMPLETED_REPORTED',
        isDemo: false,
        wasFlaggedHigh: false,
        warningDismissed: false,
      },
      {
        requestId: 'demo-1',
        revision: 1,
        receiverKeyHash: 'h',
        amountPaise: 9999999,
        createdAtMs: NOW_MS - 1000,
        outcome: 'COMPLETED_REPORTED',
        isDemo: true,
        wasFlaggedHigh: false,
        warningDismissed: false,
      },
      {
        requestId: 'cancel-1',
        revision: 1,
        receiverKeyHash: 'h',
        amountPaise: 8888888,
        createdAtMs: NOW_MS - 1000,
        outcome: 'CANCELLED',
        isDemo: false,
        wasFlaggedHigh: false,
        warningDismissed: false,
      },
      {
        requestId: 'flag-1',
        revision: 1,
        receiverKeyHash: 'h',
        amountPaise: 7777777,
        createdAtMs: NOW_MS - 1000,
        outcome: 'COMPLETED_REPORTED',
        isDemo: false,
        wasFlaggedHigh: true,
        warningDismissed: false,
      },
    ];
    const base = computeRobustBaseline(history, 'req-current');
    expect(base.count).toBe(3);
    expect(base.medianPaise).toBe(100000);
    expect(base.madPaise).toBe(0);
  });
});
