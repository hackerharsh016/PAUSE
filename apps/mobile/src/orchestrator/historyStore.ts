/**
 * Reactive local request history store (screens 40–42) backed by SQLite (Task 10).
 *
 * Security & privacy invariants:
 * - Stores masked receiver + evidence codes ONLY — NEVER raw UPI URI or PIN/OTP.
 * - Explicitly distinguishes demo vs live records (`isDemo`).
 * - Always `verifiedSettlementStatus: 'UNVERIFIED'`.
 * - Baseline exclusions strictly isolate demo, cancelled, and high-flagged records.
 */

import { create } from 'zustand';
import {
  loadPersistedHistoryRecords,
  purgeAllLocalData,
  savePersistedHistoryRecord,
} from '../database/localStore';
import type { LocalHistoryEntry } from '../services/featureSnapshotService';
import type { RequestHistoryRecord } from './paymentTypes';
import { sha256Hex } from './draftHash';

export interface HistoryStoreState {
  records: RequestHistoryRecord[];
  hydrated: boolean;
  hydrateHistory: () => Promise<void>;
  addRecord: (record: RequestHistoryRecord) => void;
  getById: (id: string) => RequestHistoryRecord | null;
  toFeatureHistoryEntries: () => LocalHistoryEntry[];
  clearAll: () => void;
}

export const useRequestHistoryStore = create<HistoryStoreState>((set, get) => ({
  records: [],
  hydrated: false,

  hydrateHistory: async () => {
    const persisted = await loadPersistedHistoryRecords();
    if (persisted.length === 0) {
      set({ hydrated: true });
      return;
    }
    set((prev) => {
      const seen = new Set(prev.records.map((r) => r.id));
      const merged = [...prev.records, ...persisted.filter((r) => !seen.has(r.id))];
      merged.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
      return { records: merged, hydrated: true };
    });
  },

  addRecord: (record) => {
    set((prev) => {
      const filtered = prev.records.filter((r) => r.id !== record.id);
      return { records: [record, ...filtered] };
    });
    void savePersistedHistoryRecord(record).catch(() => {
      // Never block UI if background SQLite write fails in test/restricted env
    });
  },

  getById: (id) => get().records.find((r) => r.id === id) ?? null,

  toFeatureHistoryEntries: () =>
    get().records.map((r) => ({
      requestId: r.requestId,
      revision: r.revision,
      receiverKeyHash: sha256Hex(r.receiverMasked),
      amountPaise: r.amountPaise,
      createdAtMs: Date.parse(r.createdAt) || 0,
      outcome:
        r.outcome === 'PROVIDER_REPORTED_SUCCESS_UNVERIFIED'
          ? 'COMPLETED_REPORTED'
          : r.outcome === 'CANCELLED_BY_USER' || r.outcome === 'RETURNED_CANCELLED'
            ? 'CANCELLED'
            : r.outcome === 'FAILED' || r.outcome === 'PRE_LAUNCH_REJECTED'
              ? 'FAILED'
              : 'UNKNOWN',
      isDemo: r.isDemo,
      wasFlaggedHigh: r.riskLevel === 'HIGH',
      warningDismissed: r.riskLevel === 'HIGH' && r.outcome !== 'CANCELLED_BY_USER',
    })),

  clearAll: () => {
    set({ records: [] });
    void purgeAllLocalData().catch(() => {});
  },
}));
