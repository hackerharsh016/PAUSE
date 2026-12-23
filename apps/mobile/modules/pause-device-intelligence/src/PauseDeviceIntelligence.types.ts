export type SignalAvailability =
  | 'observed'
  | 'derived'
  | 'permission_denied'
  | 'unsupported'
  | 'stale'
  | 'not_applicable'
  | 'no_history'
  | 'error';

export type PermissionState =
  | 'granted'
  | 'denied'
  | 'not_requested'
  | 'unsupported'
  | 'special_access_required';

export interface CapabilityProbeResult {
  platform: 'android' | 'ios' | 'web' | 'unknown';
  apiLevel: number | null;
  telephonySupported: boolean;
  usageAccessSupported: boolean;
  targetedPackageVisibilitySupported: boolean;
  activeScreenSharingSupported: false;
  callAudioSupported: false;
  notes: string[];
}

export interface PermissionStatesResult {
  phoneState: PermissionState;
  usageAccess: PermissionState;
}

export interface CallStateProbeResult {
  availability: SignalAvailability;
  isOffHookProxy: boolean | null;
  unavailableReason: string | null;
  observedAtIso: string;
}

export interface UsageAccessProbeResult {
  availability: SignalAvailability;
  hasUsageAccess: boolean | null;
  unavailableReason: string | null;
  observedAtIso: string;
}

export interface TargetedRemoteAppProbeResult {
  availability: SignalAvailability;
  checkedPackageCount: number;
  visibleTargetedToolCount: number | null;
  unavailableReason: string | null;
  observedAtIso: string;
}

export interface SignalObservation<T> {
  value: T | null;
  availability: SignalAvailability;
  source: string;
  observedAtIso: string;
  unavailableReason: string | null;
}

export interface DeviceSignalSnapshot {
  platform: 'android' | 'ios' | 'web' | 'unknown';
  toolListVersion: string;
  collectedAtIso: string;
  activeCall: SignalObservation<boolean>;
  callDurationSeconds: SignalObservation<number>;
  recentRemoteAppInstall: SignalObservation<boolean>;
  recentRemoteAppUsage: SignalObservation<boolean>;
  communicationAppSwitchCount: SignalObservation<number>;
}

export interface SnapshotWindowConfig {
  remoteInstallWindowHours?: number;
  remoteUsageWindowMinutes?: number;
  appSwitchWindowMinutes?: number;
  freshnessMaxAgeSeconds?: number;
}

export interface NativeDeviceIntelligenceInterface {
  getCapabilities(): Promise<CapabilityProbeResult>;
  getPermissionStates(): Promise<PermissionStatesResult>;
  probeCallState(): Promise<CallStateProbeResult>;
  probeUsageAccess(): Promise<UsageAccessProbeResult>;
  probeTargetedRemoteApps(): Promise<TargetedRemoteAppProbeResult>;
  openUsageAccessSettings(): Promise<boolean>;
  startSessionObservation(): Promise<boolean>;
  stopSessionObservation(): Promise<void>;
  collectSnapshot(config?: SnapshotWindowConfig): Promise<DeviceSignalSnapshot>;
}
