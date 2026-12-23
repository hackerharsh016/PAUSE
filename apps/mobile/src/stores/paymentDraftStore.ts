/**
 * Pure immutable draft revision & interaction telemetry store (Zustand).
 *
 * Invariants:
 * - Meaningful edits (receiver, amount, provider) ALWAYS increment revision and invalidate eligibility.
 * - Single-flight `freezeForAssessment()` prevents rapid double-taps from submitting twice.
 * - Raw URI and VPA stay on device only.
 * - Typed interaction metrics hook feeds Task 04's FeatureSnapshotService.
 */

import { create } from 'zustand';
import { MAX_AMOUNT_PAISE, parseDecimalInrToPaise } from '../lib/upiUri';

export type EntrySource = 'qr' | 'upi_id' | 'saved_contact' | 'shared_link' | 'number_local';

export interface ReceiverDraft {
  vpa: string;
  displayName: string | null;
  source: EntrySource;
  verificationStatus: 'unverified_syntax' | 'saved_local' | 'qr_unverified_pn';
  inPauseHistory: boolean;
}

export interface ProviderSelection {
  packageName: string;
  label: string;
  isDemoAdapter: boolean;
}

export interface InAppInteractionMetrics {
  sessionStartedAtMs: number;
  amountEntryStartedAtMs: number | null;
  amountEditCount: number;
  receiverEditCount: number;
  receiverIdPasted: boolean | null; // null when source !== 'upi_id'
}

export interface FrozenDraftSnapshot {
  draftId: string;
  revision: number;
  receiverVpa: string;
  originalUri: string | null;
  amountPaise: number;
  currency: 'INR';
  paymentSource: EntrySource;
  providerPackage: string | null;
  isDemoAdapter: boolean;
  frozenAtIso: string;
  metrics: InAppInteractionMetrics;
}

export interface PaymentDraftState {
  draftId: string;
  revision: number;
  receiver: ReceiverDraft | null;
  originalUri: string | null;
  isFixedAmount: boolean;
  isSignedMerchant: boolean;
  amountRaw: string;
  amountPaise: number | null;
  note: string;
  provider: ProviderSelection | null;
  assessmentEligible: boolean;
  isFreezing: boolean;
  frozenSnapshot: FrozenDraftSnapshot | null;
  metrics: InAppInteractionMetrics;

  // Actions
  setReceiver: (receiver: ReceiverDraft, opts?: { originalUri?: string | null; fixedAmountPaise?: number | null; fixedAmountRaw?: string; isSignedMerchant?: boolean; pasted?: boolean }) => void;
  setAmountRaw: (nextRaw: string) => void;
  appendKeypadKey: (key: string) => void;
  setNote: (note: string) => void;
  setProvider: (provider: ProviderSelection | null) => void;
  freezeForAssessment: () => FrozenDraftSnapshot | null;
  releaseFreeze: () => void;
  resetDraft: () => void;
}

function makeDraftId(): string {
  // Deterministic-safe UUID v4 format for local drafts
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function initialMetrics(now = Date.now()): InAppInteractionMetrics {
  return {
    sessionStartedAtMs: now,
    amountEntryStartedAtMs: null,
    amountEditCount: 0,
    receiverEditCount: 0,
    receiverIdPasted: null,
  };
}

export function applyKeypadKey(current: string, key: string): string {
  if (key === 'BACKSPACE') {
    return current.slice(0, -1);
  }
  if (key === '.') {
    if (current.includes('.')) return current;
    return current === '' ? '0.' : `${current}.`;
  }
  if (!/^\d$/.test(key)) return current;
  const [, frac] = current.split('.');
  if (frac !== undefined && frac.length >= 2) return current;
  if (current === '0') return key;
  const candidate = `${current}${key}`;
  const parsed = parseDecimalInrToPaise(candidate);
  if (!parsed.ok && parsed.code === 'OVERFLOW') return current;
  if (parsed.ok && parsed.paise > MAX_AMOUNT_PAISE) return current;
  return candidate;
}

export const usePaymentDraftStore = create<PaymentDraftState>((set, get) => ({
  draftId: makeDraftId(),
  revision: 0,
  receiver: null,
  originalUri: null,
  isFixedAmount: false,
  isSignedMerchant: false,
  amountRaw: '',
  amountPaise: null,
  note: '',
  provider: null,
  assessmentEligible: false,
  isFreezing: false,
  frozenSnapshot: null,
  metrics: initialMetrics(),

  setReceiver: (receiver, opts) => {
    const prev = get();
    const isSame = prev.receiver?.vpa === receiver.vpa && prev.originalUri === (opts?.originalUri ?? null);
    const fixedPaise = opts?.fixedAmountPaise ?? null;
    const fixedRaw = opts?.fixedAmountRaw ?? (fixedPaise ? (fixedPaise / 100).toFixed(2) : '');
    set({
      receiver,
      originalUri: opts?.originalUri ?? null,
      isFixedAmount: fixedPaise !== null,
      isSignedMerchant: Boolean(opts?.isSignedMerchant),
      amountRaw: fixedPaise !== null ? fixedRaw : prev.isFixedAmount ? '' : prev.amountRaw,
      amountPaise: fixedPaise !== null ? fixedPaise : prev.isFixedAmount ? null : prev.amountPaise,
      revision: isSame ? prev.revision : prev.revision + 1,
      assessmentEligible: false,
      frozenSnapshot: null,
      isFreezing: false,
      metrics: {
        ...prev.metrics,
        receiverEditCount: prev.receiver ? prev.metrics.receiverEditCount + (isSame ? 0 : 1) : 0,
        receiverIdPasted:
          receiver.source === 'upi_id' ? Boolean(opts?.pasted ?? prev.metrics.receiverIdPasted ?? false) : null,
      },
    });
  },

  setAmountRaw: (nextRaw) => {
    const prev = get();
    if (prev.isFixedAmount) return; // Signed/fixed amounts are read-only
    const parsed = parseDecimalInrToPaise(nextRaw);
    set({
      amountRaw: nextRaw,
      amountPaise: parsed.ok ? parsed.paise : null,
      revision: prev.amountRaw === nextRaw ? prev.revision : prev.revision + 1,
      assessmentEligible: false,
      frozenSnapshot: null,
      metrics: {
        ...prev.metrics,
        amountEntryStartedAtMs: prev.metrics.amountEntryStartedAtMs ?? Date.now(),
        amountEditCount: prev.amountRaw === nextRaw ? prev.metrics.amountEditCount : prev.metrics.amountEditCount + 1,
      },
    });
  },

  appendKeypadKey: (key) => {
    const prev = get();
    if (prev.isFixedAmount) return;
    const next = applyKeypadKey(prev.amountRaw, key);
    if (next !== prev.amountRaw) {
      get().setAmountRaw(next);
    }
  },

  setNote: (note) => set({ note: note.slice(0, 80) }),

  setProvider: (provider) => {
    const prev = get();
    const changed = prev.provider?.packageName !== provider?.packageName;
    set({
      provider,
      revision: changed ? prev.revision + 1 : prev.revision,
      assessmentEligible: false,
      frozenSnapshot: null,
    });
  },

  freezeForAssessment: () => {
    const s = get();
    if (s.isFreezing || !s.receiver || !s.amountPaise || !s.provider) {
      return null;
    }
    const snapshot: FrozenDraftSnapshot = {
      draftId: s.draftId,
      revision: s.revision,
      receiverVpa: s.receiver.vpa,
      originalUri: s.originalUri,
      amountPaise: s.amountPaise,
      currency: 'INR',
      paymentSource: s.receiver.source,
      providerPackage: s.provider.packageName,
      isDemoAdapter: s.provider.isDemoAdapter,
      frozenAtIso: new Date().toISOString(),
      metrics: s.metrics,
    };
    set({ isFreezing: true, frozenSnapshot: snapshot });
    return snapshot;
  },

  releaseFreeze: () => set({ isFreezing: false }),

  resetDraft: () =>
    set({
      draftId: makeDraftId(),
      revision: 0,
      receiver: null,
      originalUri: null,
      isFixedAmount: false,
      isSignedMerchant: false,
      amountRaw: '',
      amountPaise: null,
      note: '',
      provider: null,
      assessmentEligible: false,
      isFreezing: false,
      frozenSnapshot: null,
      metrics: initialMetrics(),
    }),
}));
