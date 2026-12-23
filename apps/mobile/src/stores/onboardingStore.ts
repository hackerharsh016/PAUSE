/**
 * Onboarding, language, consent, and local-only session state store (Zustand).
 */

import { create } from 'zustand';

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
  setPreferredProvider: (pkg: string | null) => void;
  completeOnboarding: () => void;
}

export const useOnboardingStore = create<OnboardingState>((set) => ({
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
  setPreferredProvider: (preferredProviderPkg) => set({ preferredProviderPkg }),
  completeOnboarding: () => set({ hasCompletedOnboarding: true, lastStep: '/home' }),
}));
