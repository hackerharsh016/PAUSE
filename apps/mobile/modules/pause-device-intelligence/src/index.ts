import { Platform } from 'react-native';
import { PauseDeviceIntelligenceNative } from './PauseDeviceIntelligenceModule';
import type {
  CallStateProbeResult,
  CapabilityProbeResult,
  NativeDeviceIntelligenceInterface,
  PermissionStatesResult,
  TargetedRemoteAppProbeResult,
  UsageAccessProbeResult,
} from './PauseDeviceIntelligence.types';

export * from './PauseDeviceIntelligence.types';

function nowIso(): string {
  return new Date().toISOString();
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
  };
}

export function getDeviceIntelligence(): NativeDeviceIntelligenceInterface {
  return PauseDeviceIntelligenceNative ?? createDeviceIntelligenceFallback();
}
