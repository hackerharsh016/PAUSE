/**
 * Guardian advisory network service & reactive store (Task 08 + Task 10 online wiring).
 *
 * Security invariants:
 * - Never fakes "Alert sent" when offline, signed out, or backend unreachable.
 * - Offline `local-offline-` assessments never trigger server guardian alerts.
 * - Lock-screen inbox payloads contain generic copy only (zero amount/VPA/reasons).
 * - Guardian advice is strictly advisory; never launches or approves funds.
 * - Explicit caller confirmation required before opening system dialer.
 */

import { create } from 'zustand';
import { getActiveAccessToken } from '../auth/supabaseAuth';
import type {
  GuardianAlertSnapshot,
  GuardianServiceInterface,
} from '../orchestrator/guardianInterface';
import { ApiClientError, PauseApiClient } from './apiClient';
import { requestPushTokenAfterConsent } from './pushRegistration';

const DEFAULT_API_BASE = process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://127.0.0.1:8000';

function getGuardianApiClient(): PauseApiClient {
  return new PauseApiClient({
    baseUrl: DEFAULT_API_BASE,
    getAccessToken: () => getActiveAccessToken(),
    timeoutMs: 10000,
  });
}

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
  syncWithBackend: () => Promise<boolean>;
  registerPushDevice: (projectId?: string) => Promise<{ ok: boolean; status: string }>;
}

export const DEFAULT_GUARDIAN_POLICY: GuardianPolicyState = {
  enabled: false,
  thresholdPaise: 2000000,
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

export const useGuardianStore = create<GuardianStoreState>((set, get) => ({
  connectedToBackend: false,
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

  syncWithBackend: async () => {
    const token = await getActiveAccessToken();
    if (!token) {
      set({ connectedToBackend: false });
      return false;
    }
    const client = getGuardianApiClient();
    try {
      const [rels, pol, inbox] = await Promise.all([
        client.listGuardians(),
        client.getGuardianPolicy(),
        client.listNotifications(),
      ]);
      const mappedRels: GuardianRelationshipItem[] = rels.map((r) => ({
        id: r.id,
        senderId: r.sender_id,
        guardianId: r.guardian_id,
        status: r.status,
        displayLabel: r.display_label,
        contactMasked: 'Verified PAUSE account',
        expiresAt: r.expires_at,
        createdAt: r.created_at,
      }));
      const mappedInbox: InboxNotificationItem[] = inbox.map((n) => ({
        id: n.notification_id,
        category: n.category,
        title: n.title,
        subtitle: n.subtitle,
        alertId: n.alert_id ?? null,
        expired: n.expired,
        read: n.read,
        createdAt: n.created_at,
      }));
      set({
        connectedToBackend: true,
        relationships: mappedRels,
        policy: {
          enabled: pol.enabled,
          thresholdPaise: pol.threshold_paise,
          notifyLevels: pol.notify_levels,
          timeoutSeconds: pol.timeout_seconds,
          shareAmount: pol.share_amount,
          shareMaskedReceiver: pol.share_masked_receiver,
          shareReasonCodes: pol.share_reason_codes,
          version: pol.version,
        },
        inbox: mappedInbox,
      });
      return true;
    } catch {
      set({ connectedToBackend: false });
      return false;
    }
  },

  registerPushDevice: async (projectId) => {
    const outcome = await requestPushTokenAfterConsent(projectId);
    if (outcome.status === 'denied') {
      set({ pushPermissionStatus: 'denied' });
      return { ok: false, status: outcome.reason };
    }
    if (outcome.status === 'unavailable') {
      return { ok: false, status: outcome.reason };
    }
    set({ pushPermissionStatus: 'granted' });
    const token = await getActiveAccessToken();
    if (!token) {
      return { ok: false, status: 'signed_out_local_only' };
    }
    try {
      await getGuardianApiClient().registerDevice({
        platform: outcome.platform,
        push_token: outcome.expoPushToken,
      });
      set({ connectedToBackend: true });
      return { ok: true, status: 'registered' };
    } catch (err) {
      return {
        ok: false,
        status: err instanceof Error ? err.message : 'device_register_failed',
      };
    }
  },
}));

/**
 * GuardianServiceInterface backed by authenticated FastAPI when signed in,
 * with honest unavailability reporting when offline or unconfigured.
 */
export const guardianService: GuardianServiceInterface = {
  async requestAdvisoryAlert({
    revision,
    assessmentId,
    maskedReceiver,
    isOfflineAssessment,
  }): Promise<GuardianAlertSnapshot> {
    const state = useGuardianStore.getState();
    const nowIso = new Date().toISOString();

    if (isOfflineAssessment || assessmentId.startsWith('local-offline-')) {
      return {
        available: false,
        alertId: null,
        status: 'SERVICE_UNAVAILABLE',
        guardianLabel: null,
        message: 'Offline assessments cannot send server guardian alerts. Verify independently before paying.',
        updatedAtIso: nowIso,
      };
    }

    const token = await getActiveAccessToken();
    if (!token) {
      const accepted = state.relationships.find((r) => r.status === 'accepted');
      return {
        available: false,
        alertId: null,
        status: accepted ? 'NOT_CONFIGURED' : 'SERVICE_UNAVAILABLE',
        guardianLabel: accepted?.displayLabel ?? null,
        message:
          'Sign in to a PAUSE account to dispatch cloud guardian alerts. No notification was sent.',
        updatedAtIso: nowIso,
      };
    }

    try {
      const alert = await getGuardianApiClient().createGuardianAlert(
        {
          assessment_id: assessmentId,
          draft_revision: revision,
          masked_receiver: maskedReceiver ?? null,
        },
        `alert-${assessmentId}-r${revision}`,
      );
      useGuardianStore.setState({ connectedToBackend: true });
      useGuardianStore.getState().upsertAlert({
        alertId: alert.alert_id,
        assessmentId: alert.assessment_id,
        relationshipId: alert.relationship_id,
        senderLabel: 'You',
        draftRevision: alert.draft_revision,
        deliveryStatus: alert.delivery_status,
        amountPaise: alert.amount_paise ?? null,
        maskedReceiver: alert.masked_receiver ?? null,
        reasonCodes: alert.reason_codes,
        expiresAt: alert.expires_at,
        advice: alert.advice ?? null,
        adviceNote: null,
      });
      return {
        available: true,
        alertId: alert.alert_id,
        status:
          alert.advice === 'RECOMMEND_CANCEL'
            ? 'ADVISED_STOP'
            : alert.advice === 'LOOKS_OKAY_AFTER_VERIFICATION'
              ? 'ADVISED_CAUTION'
              : alert.delivery_status === 'QUEUED'
                ? 'PENDING'
                : 'SENT',
        guardianLabel:
          state.relationships.find((r) => r.id === alert.relationship_id)?.displayLabel ??
          'Trusted contact',
        message: `Advisory alert status: ${alert.delivery_status}. No response never implies approval.`,
        updatedAtIso: nowIso,
      };
    } catch (err) {
      if (err instanceof ApiClientError && err.statusCode === 409) {
        return {
          available: false,
          alertId: null,
          status: 'NOT_CONFIGURED',
          guardianLabel: null,
          message: err.message,
          updatedAtIso: nowIso,
        };
      }
      return {
        available: false,
        alertId: null,
        status: 'SERVICE_UNAVAILABLE',
        guardianLabel: null,
        message:
          err instanceof Error
            ? `Unable to reach guardian service (${err.message}). No notification was sent.`
            : 'Guardian service unavailable. No notification was sent.',
        updatedAtIso: nowIso,
      };
    }
  },

  async getAlertStatus(alertId: string): Promise<GuardianAlertSnapshot> {
    const nowIso = new Date().toISOString();
    const token = await getActiveAccessToken();
    if (token) {
      try {
        const remote = await getGuardianApiClient().getGuardianAlert(alertId);
        return {
          available: true,
          alertId: remote.alert_id,
          status:
            remote.advice === 'RECOMMEND_CANCEL'
              ? 'ADVISED_STOP'
              : remote.advice === 'LOOKS_OKAY_AFTER_VERIFICATION'
                ? 'ADVISED_CAUTION'
                : remote.delivery_status === 'EXPIRED'
                  ? 'TIMEOUT_NO_RESPONSE'
                  : 'SENT',
          guardianLabel: null,
          message: remote.advice
            ? `Advisory response recorded: ${remote.advice === 'RECOMMEND_CANCEL' ? 'Recommend cancelling' : 'Looks okay after verification'}.`
            : `Delivery status: ${remote.delivery_status}.`,
          updatedAtIso: nowIso,
        };
      } catch {
        // Fall through to local store
      }
    }

    const alert = useGuardianStore.getState().alerts[alertId];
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
