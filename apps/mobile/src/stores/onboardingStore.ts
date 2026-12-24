/**
 * Onboarding, language, consent, and session state store (Zustand).
 */

import { create } from 'zustand';
import { getDeviceIntelligence } from '../../modules/pause-device-intelligence/src';
import { getActiveAccessToken, getSharedSessionStore } from '../auth/supabaseAuth';
import { PauseApiClient } from '../services/apiClient';

const DEFAULT_API_BASE = process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://127.0.0.1:8000';

export type AppLanguage = 'en' | 'hi' | 'mr';
export type ConsentStatus = 'not_requested' | 'granted' | 'denied' | 'revoked' | 'unavailable';

export interface OnboardingState {
  hasCompletedOnboarding: boolean;
  language: AppLanguage;
  mode: 'signed_out_local' | 'authenticated';
  userId: string | null;
  lastStep: string | null;
  permissions: {
    camera: ConsentStatus;
    notifications: ConsentStatus;
    phoneState: ConsentStatus;
    usageAccess: ConsentStatus;
    contacts: ConsentStatus;
  };
  preferredProviderPkg: string | null;

  setLanguage: (lang: AppLanguage) => void;
  setLastStep: (route: string) => void;
  setPermission: (key: keyof OnboardingState['permissions'], status: ConsentStatus) => void;
  setSignedIn: (userId: string) => void;
  setLocalOnlyMode: () => void;
  hydrateSession: () => Promise<void>;
  signOutLocal: () => Promise<void>;
  setPreferredProvider: (pkg: string | null) => void;
  completeOnboarding: () => void;
}

export const useOnboardingStore = create<OnboardingState>((set, get) => ({
  hasCompletedOnboarding: false,
  language: 'en',
  mode: 'signed_out_local',
  userId: null,
  lastStep: null,
  permissions: {
    camera: 'not_requested',
    notifications: 'not_requested',
    phoneState: 'not_requested',
    usageAccess: 'not_requested',
    contacts: 'not_requested',
  },
  preferredProviderPkg: null,

  setLanguage: (language) => set({ language }),
  setLastStep: (lastStep) => set({ lastStep }),
  setPermission: (key, status) =>
    set((s) => ({ permissions: { ...s.permissions, [key]: status } })),
  setSignedIn: (userId) => set({ mode: 'authenticated', userId }),
  setLocalOnlyMode: () => set({ mode: 'signed_out_local', userId: null }),
  hydrateSession: async () => {
    try {
      const store = await getSharedSessionStore();
      let session = await store.restoreSession();
      if (!session) {
        const refreshed = await getActiveAccessToken();
        if (refreshed) {
          session = await store.restoreSession();
        }
      }
      if (session) {
        set({ mode: 'authenticated', userId: session.userId });
        void new PauseApiClient({
          baseUrl: DEFAULT_API_BASE,
          getAccessToken: () => getActiveAccessToken(),
          timeoutMs: 10000,
        })
          .syncProfile(get().language)
          .catch(() => {});
      }
    } catch {
      // Remain safely in local-only mode if SecureStore read fails
    }
    try {
      const perms = await getDeviceIntelligence().getPermissionStates();
      set((s) => ({
        permissions: {
          ...s.permissions,
          phoneState:
            perms.phoneState === 'granted'
              ? 'granted'
              : perms.phoneState === 'unsupported'
                ? 'unavailable'
                : 'denied',
          usageAccess:
            perms.usageAccess === 'granted'
              ? 'granted'
              : perms.usageAccess === 'unsupported'
                ? 'unavailable'
                : 'denied',
        },
      }));
    } catch {
      // Ignore native module probe failures in test runtimes
    }
  },
  signOutLocal: async () => {
    try {
      const store = await getSharedSessionStore();
      await store.clearSession();
    } catch {
      // Ignore storage cleanup errors
    }
    set({ mode: 'signed_out_local', userId: null });
  },
  setPreferredProvider: (preferredProviderPkg) => set({ preferredProviderPkg }),
  completeOnboarding: () => set({ hasCompletedOnboarding: true, lastStep: '/home' }),
}));
