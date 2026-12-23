import { Platform } from 'react-native';
import { PauseDeviceIntelligenceNative } from './PauseDeviceIntelligenceModule';
import type {
  CallStateProbeResult,
  CapabilityProbeResult,
  DeviceSignalSnapshot,
  NativeDeviceIntelligenceInterface,
  PermissionStatesResult,
  SignalObservation,
  TargetedRemoteAppProbeResult,
  UsageAccessProbeResult,
} from './PauseDeviceIntelligence.types';

export * from './PauseDeviceIntelligence.types';

function nowIso(): string {
  return new Date().toISOString();
}

function unsupportedObs<T>(source: string, reason: string, ts: string): SignalObservation<T> {
  return {
    value: null,
    availability: 'unsupported',
    source,
    observedAtIso: ts,
    unavailableReason: reason,
  };
}

export function createDeviceIntelligenceFallback(
  reason = 'native_module_unavailable',
): NativeDeviceIntelligenceInterface {
  const plat =
    Platform.OS === 'android' || Platform.OS === 'ios' || Platform.OS === 'web'
      ? Platform.OS
      : 'unknown';

  return {
    async getCapabilities(): Promise<CapabilityProbeResult> {
      return {
        platform: plat,
        apiLevel: typeof Platform.Version === 'number' ? Platform.Version : null,
        telephonySupported: false,
        usageAccessSupported: false,
        targetedPackageVisibilitySupported: false,
        activeScreenSharingSupported: false,
        callAudioSupported: false,
        notes: [`Fallback active: ${reason}. Run in an Expo Development Build on Android.`],
      };
    },
    async getPermissionStates(): Promise<PermissionStatesResult> {
      return {
        phoneState: 'unsupported',
        usageAccess: 'unsupported',
      };
    },
    async probeCallState(): Promise<CallStateProbeResult> {
      return {
        availability: 'unsupported',
        isOffHookProxy: null,
        unavailableReason: reason,
        observedAtIso: nowIso(),
      };
    },
    async probeUsageAccess(): Promise<UsageAccessProbeResult> {
      return {
        availability: 'unsupported',
        hasUsageAccess: null,
        unavailableReason: reason,
        observedAtIso: nowIso(),
      };
    },
    async probeTargetedRemoteApps(): Promise<TargetedRemoteAppProbeResult> {
      return {
        availability: 'unsupported',
        checkedPackageCount: 0,
        visibleTargetedToolCount: null,
        unavailableReason: reason,
        observedAtIso: nowIso(),
      };
    },
    async openUsageAccessSettings(): Promise<boolean> {
      return false;
    },
    async startSessionObservation(): Promise<boolean> {
      return false;
    },
    async stopSessionObservation(): Promise<void> {
      // no-op in fallback
    },
    async collectSnapshot(): Promise<DeviceSignalSnapshot> {
      const ts = nowIso();
      return {
        platform: plat,
        toolListVersion: 'v1-fallback',
        collectedAtIso: ts,
        activeCall: unsupportedObs<boolean>('fallback_telephony', reason, ts),
        callDurationSeconds: unsupportedObs<number>('fallback_telephony', reason, ts),
        recentRemoteAppInstall: unsupportedObs<boolean>('fallback_package_manager', reason, ts),
        recentRemoteAppUsage: unsupportedObs<boolean>('fallback_usage_stats', reason, ts),
        communicationAppSwitchCount: unsupportedObs<number>('fallback_usage_stats', reason, ts),
      };
    },
  };
}

export function getDeviceIntelligence(): NativeDeviceIntelligenceInterface {
  return PauseDeviceIntelligenceNative ?? createDeviceIntelligenceFallback();
}
