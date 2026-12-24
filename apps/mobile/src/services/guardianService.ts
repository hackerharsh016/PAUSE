/**
 * Guardian advisory network service & reactive store (Task 08).
 *
 * Security invariants:
 * - Never fakes "Alert sent" when offline, signed out, or backend unreachable.
 * - Offline `local-offline-` assessments never trigger server guardian alerts.
 * - Lock-screen inbox payloads contain generic copy only (zero amount/VPA/reasons).
 * - Guardian advice is strictly advisory; never launches or approves funds.
 * - Explicit caller confirmation required before opening system dialer.
 */

import { create } from 'zustand';
import type {
  GuardianAlertSnapshot,
  GuardianServiceInterface,
} from '../orchestrator/guardianInterface';

export interface GuardianRelationshipItem {
  id: string;
  senderId: string;
  guardianId: string | null;
  status: 'pending' | 'accepted' | 'revoked' | 'expired';
  displayLabel: string;
  contactMasked: string;
  expiresAt: string | null;
  createdAt: string;
}

export interface GuardianPolicyState {
  enabled: boolean;
  thresholdPaise: number | null;
  notifyLevels: ('MEDIUM' | 'HIGH')[];
  timeoutSeconds: number;
  shareAmount: boolean;
  shareMaskedReceiver: boolean;
  shareReasonCodes: boolean;
  version: number;
}

export interface GuardianIncomingAlert {
  alertId: string;
  assessmentId: string;
  relationshipId: string;
  senderLabel: string;
  draftRevision: number;
  deliveryStatus:
    | 'QUEUED'
    | 'SUBMITTED'
    | 'RECEIPT_ACCEPTED'
    | 'DEVICE_ACKNOWLEDGED'
    | 'FAILED'
    | 'EXPIRED';
  amountPaise: number | null;
  maskedReceiver: string | null;
  reasonCodes: string[];
  expiresAt: string;
  advice: 'RECOMMEND_CANCEL' | 'LOOKS_OKAY_AFTER_VERIFICATION' | null;
  adviceNote: string | null;
}

export interface InboxNotificationItem {
  id: string;
  category: 'guardian' | 'safety';
  title: string;
  subtitle: string;
  alertId: string | null;
  expired: boolean;
  read: boolean;
  createdAt: string;
}

export interface GuardianStoreState {
  connectedToBackend: boolean;
  pushPermissionStatus: 'not_configured' | 'granted' | 'denied';
  relationships: GuardianRelationshipItem[];
  policy: GuardianPolicyState;
  alerts: Record<string, GuardianIncomingAlert>;
  inbox: InboxNotificationItem[];
  lastResponse: {
    alertId: string;
    senderLabel: string;
    advice: 'RECOMMEND_CANCEL' | 'LOOKS_OKAY_AFTER_VERIFICATION';
    respondedAt: string;
  } | null;

  upsertRelationship: (rel: GuardianRelationshipItem) => void;
  revokeRelationshipLocal: (id: string) => void;
  updatePolicyLocal: (next: Partial<GuardianPolicyState>) => void;
  upsertAlert: (alert: GuardianIncomingAlert) => void;
  recordAdvisoryResponseLocal: (params: {
    alertId: string;
    advice: 'RECOMMEND_CANCEL' | 'LOOKS_OKAY_AFTER_VERIFICATION';
    note: string | null;
  }) => void;
  addInboxItemDedup: (item: InboxNotificationItem) => void;
  markAllInboxRead: () => void;
}

export const DEFAULT_GUARDIAN_POLICY: GuardianPolicyState = {
  enabled: false, // Default opt-in only after accepted relationship
  thresholdPaise: 2000000, // Rs 20,000 example default
  notifyLevels: ['HIGH'],
  timeoutSeconds: 300,
  shareAmount: true,
  shareMaskedReceiver: true,
  shareReasonCodes: true,
  version: 1,
};

export function maskContactHint(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.includes('@')) {
    const [local, domain] = trimmed.split('@');
    return `${(local ?? '').slice(0, 2)}***@${domain ?? ''}`;
  }
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length >= 4) {
    return `+91 ••••••${digits.slice(-4)}`;
  }
  return '***';
}

export function sanitizeNoteLocal(note: string | null | undefined): string | null {
  if (!note) return null;
  const cleaned = note
    .replace(/[\x00-\x1f\x7f]/g, ' ')
    .replace(/https?:\/\/\S+/gi, '[link removed]')
    .replace(/[a-zA-Z0-9._-]{1,}@[a-zA-Z0-9.-]{2,}/g, '[id removed]')
    .trim()
    .slice(0, 200);
  return cleaned || null;
}

export const useGuardianStore = create<GuardianStoreState>((set) => ({
  connectedToBackend: false, // Honest until live Supabase auth + backend credentials configured
  pushPermissionStatus: 'not_configured',
  relationships: [],
  policy: DEFAULT_GUARDIAN_POLICY,
  alerts: {},
  inbox: [],
  lastResponse: null,

  upsertRelationship: (rel) =>
    set((prev) => ({
      relationships: [rel, ...prev.relationships.filter((r) => r.id !== rel.id)],
    })),

  revokeRelationshipLocal: (id) =>
    set((prev) => ({
      relationships: prev.relationships.map((r) =>
        r.id === id ? { ...r, status: 'revoked' } : r,
      ),
    })),

  updatePolicyLocal: (next) =>
    set((prev) => ({
      policy: { ...prev.policy, ...next, version: prev.policy.version + 1 },
    })),

  upsertAlert: (alert) =>
    set((prev) => ({
      alerts: { ...prev.alerts, [alert.alertId]: alert },
    })),

  recordAdvisoryResponseLocal: ({ alertId, advice, note }) =>
    set((prev) => {
      const existing = prev.alerts[alertId];
      if (!existing || existing.advice) return prev;
      const respondedAt = new Date().toISOString();
      const sanitized = sanitizeNoteLocal(note);
      return {
        alerts: {
          ...prev.alerts,
          [alertId]: {
            ...existing,
            advice,
            adviceNote: sanitized,
            deliveryStatus: 'DEVICE_ACKNOWLEDGED',
          },
        },
        lastResponse: {
          alertId,
          senderLabel: existing.senderLabel,
          advice,
          respondedAt,
        },
      };
    }),

  addInboxItemDedup: (item) =>
    set((prev) => {
      if (prev.inbox.some((i) => i.id === item.id)) return prev;
      return { inbox: [item, ...prev.inbox] };
    }),

  markAllInboxRead: () =>
    set((prev) => ({
      inbox: prev.inbox.map((i) => ({ ...i, read: true })),
    })),
}));

/**
 * Real Task 08 GuardianServiceInterface implementation.
 * Reports honest unavailability when offline/unconfigured/offline-assessment; never fakes delivery.
 */
export const guardianService: GuardianServiceInterface = {
  async requestAdvisoryAlert({ isOfflineAssessment }): Promise<GuardianAlertSnapshot> {
    const state = useGuardianStore.getState();
    const nowIso = new Date().toISOString();

    if (isOfflineAssessment) {
      return {
        available: false,
        alertId: null,
        status: 'SERVICE_UNAVAILABLE',
        guardianLabel: null,
        message: 'Offline assessments cannot send server guardian alerts. Verify independently before paying.',
        updatedAtIso: nowIso,
      };
    }

    const accepted = state.relationships.find((r) => r.status === 'accepted');
    if (!state.connectedToBackend) {
      return {
        available: false,
        alertId: null,
        status: accepted ? 'NOT_CONFIGURED' : 'SERVICE_UNAVAILABLE',
        guardianLabel: accepted?.displayLabel ?? null,
        message:
          'Cloud guardian push delivery is not configured on this build (no real notification was sent). Connect Supabase/FastAPI test accounts to enable live delivery.',
        updatedAtIso: nowIso,
      };
    }

    if (!accepted || !state.policy.enabled) {
      return {
        available: false,
        alertId: null,
        status: 'NOT_CONFIGURED',
        guardianLabel: accepted?.displayLabel ?? null,
        message: 'No active accepted guardian and enabled alert policy configured.',
        updatedAtIso: nowIso,
      };
    }

    return {
      available: true,
      alertId: null,
      status: 'PENDING',
      guardianLabel: accepted.displayLabel,
      message: `Ready to notify ${accepted.displayLabel}. No response never implies approval.`,
      updatedAtIso: nowIso,
    };
  },

  async getAlertStatus(alertId: string): Promise<GuardianAlertSnapshot> {
    const alert = useGuardianStore.getState().alerts[alertId];
    const nowIso = new Date().toISOString();
    if (!alert) {
      return {
        available: false,
        alertId: null,
        status: 'SERVICE_UNAVAILABLE',
        guardianLabel: null,
        message: 'Alert status is unavailable.',
        updatedAtIso: nowIso,
      };
    }
    return {
      available: true,
      alertId: alert.alertId,
      status:
        alert.advice === 'RECOMMEND_CANCEL'
          ? 'ADVISED_STOP'
          : alert.advice === 'LOOKS_OKAY_AFTER_VERIFICATION'
            ? 'ADVISED_CAUTION'
            : alert.deliveryStatus === 'EXPIRED'
              ? 'TIMEOUT_NO_RESPONSE'
              : 'PENDING',
      guardianLabel: alert.senderLabel,
      message: alert.advice
        ? `Advisory response recorded: ${alert.advice === 'RECOMMEND_CANCEL' ? 'Recommend cancelling' : 'Looks okay after verification'}.`
        : `Delivery status: ${alert.deliveryStatus}.`,
      updatedAtIso: nowIso,
    };
  },
};
