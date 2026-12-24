/**
 * Transient Scam Checker result + local user preferences store (Task 09).
 * Does NOT persist untrusted scam-checker inputs or raw URIs to disk by default.
 */

import { create } from 'zustand';
import type { LocalScamCheckResult } from '../safety/scamChecker';

export interface SafetyPreferencesState {
  lastScamCheck: LocalScamCheckResult | null;
  voiceWarningsEnabled: boolean;
  highContrastHint: boolean;
  askProviderEveryTime: boolean;
  incidentNoteDraft: string;

  setLastScamCheck: (res: LocalScamCheckResult | null) => void;
  setVoiceWarningsEnabled: (v: boolean) => void;
  setHighContrastHint: (v: boolean) => void;
  setAskProviderEveryTime: (v: boolean) => void;
  setIncidentNoteDraft: (s: string) => void;
  clearTransientSafetyData: () => void;
}

export const useSafetyStore = create<SafetyPreferencesState>((set) => ({
  lastScamCheck: null,
  voiceWarningsEnabled: false,
  highContrastHint: false,
  askProviderEveryTime: true,
  incidentNoteDraft: '',

  setLastScamCheck: (lastScamCheck) => set({ lastScamCheck }),
  setVoiceWarningsEnabled: (voiceWarningsEnabled) => set({ voiceWarningsEnabled }),
  setHighContrastHint: (highContrastHint) => set({ highContrastHint }),
  setAskProviderEveryTime: (askProviderEveryTime) => set({ askProviderEveryTime }),
  setIncidentNoteDraft: (s) => set({ incidentNoteDraft: s.slice(0, 500) }),
  clearTransientSafetyData: () => set({ lastScamCheck: null, incidentNoteDraft: '' }),
}));
