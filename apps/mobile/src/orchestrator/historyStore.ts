/**
 * Reactive local request history store (screens 40–42).
 *
 * Security & privacy invariants:
 * - Stores masked receiver + evidence codes ONLY — NEVER raw UPI URI or PIN/OTP.
 * - Explicitly distinguishes demo vs live records (`isDemo`).
 * - Always `verifiedSettlementStatus: 'UNVERIFIED'`.
 * - Baseline exclusions strictly isolate demo, cancelled, and high-flagged records.
 */

import { create } from 'zustand';
import type { LocalHistoryEntry } from '../services/featureSnapshotService';
import type { RequestHistoryRecord } from './paymentTypes';
import { sha256Hex } from './draftHash';

export interface HistoryStoreState {
  records: RequestHistoryRecord[];
  addRecord: (record: RequestHistoryRecord) => void;
  getById: (id: string) => RequestHistoryRecord | null;
  toFeatureHistoryEntries: () => LocalHistoryEntry[];
  clearAll: () => void;
}

export const useRequestHistoryStore = create<HistoryStoreState>((set, get) => ({
  records: [],

  addRecord: (record) => {
    set((prev) => {
      // Prevent duplicate record IDs
      const filtered = prev.records.filter((r) => r.id !== record.id);
      return { records: [record, ...filtered] };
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

  clearAll: () => set({ records: [] }),
}));
