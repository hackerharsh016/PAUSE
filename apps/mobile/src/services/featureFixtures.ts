/**
 * TEST-ONLY labelled device signal fixtures (never used silently in live builds).
 */

import type { DeviceSignalSnapshot } from '../../modules/pause-device-intelligence/src';

export function makeAndroidObservedFixture(
  nowIso: string,
  overrides?: Partial<{
    activeCall: boolean;
    callDurationSeconds: number | null;
    recentRemoteInstall: boolean;
    recentRemoteUsage: boolean;
    commSwitches: number;
  }>,
): DeviceSignalSnapshot {
  const activeCall = overrides?.activeCall ?? false;
  const callDur = overrides?.callDurationSeconds !== undefined ? overrides.callDurationSeconds : activeCall ? 180 : 0;
  return {
    platform: 'android',
    toolListVersion: 'demo-fixture-v1',
    collectedAtIso: nowIso,
    activeCall: { value: activeCall, availability: 'observed', source: 'demo_fixture_telephony', observedAtIso: nowIso, unavailableReason: null },
    callDurationSeconds: {
      value: callDur,
      availability: callDur === null ? 'stale' : 'observed',
      source: 'demo_fixture_telephony',
      observedAtIso: nowIso,
      unavailableReason: callDur === null ? 'preexisting_call_unknown_start' : null,
    },
    recentRemoteAppInstall: { value: overrides?.recentRemoteInstall ?? false, availability: 'observed', source: 'demo_fixture_pkg', observedAtIso: nowIso, unavailableReason: null },
    recentRemoteAppUsage: { value: overrides?.recentRemoteUsage ?? false, availability: 'observed', source: 'demo_fixture_usage', observedAtIso: nowIso, unavailableReason: null },
    communicationAppSwitchCount: { value: overrides?.commSwitches ?? 0, availability: 'observed', source: 'demo_fixture_usage', observedAtIso: nowIso, unavailableReason: null },
  };
}

export function makeDeniedPermissionsFixture(nowIso: string): DeviceSignalSnapshot {
  return {
    platform: 'android',
    toolListVersion: 'demo-fixture-v1',
    collectedAtIso: nowIso,
    activeCall: { value: null, availability: 'permission_denied', source: 'android_telephony', observedAtIso: nowIso, unavailableReason: 'read_phone_state_not_granted' },
    callDurationSeconds: { value: null, availability: 'permission_denied', source: 'android_telephony', observedAtIso: nowIso, unavailableReason: 'read_phone_state_not_granted' },
    recentRemoteAppInstall: { value: false, availability: 'observed', source: 'android_package_manager', observedAtIso: nowIso, unavailableReason: null },
    recentRemoteAppUsage: { value: null, availability: 'permission_denied', source: 'android_usage_stats', observedAtIso: nowIso, unavailableReason: 'usage_access_not_granted' },
    communicationAppSwitchCount: { value: null, availability: 'permission_denied', source: 'android_usage_stats', observedAtIso: nowIso, unavailableReason: 'usage_access_not_granted' },
  };
}

export function makeIosReducedFixture(nowIso: string): DeviceSignalSnapshot {
  return {
    platform: 'ios',
    toolListVersion: 'ios-stub-v1',
    collectedAtIso: nowIso,
    activeCall: { value: null, availability: 'unsupported', source: 'ios_callkit_stub', observedAtIso: nowIso, unavailableReason: 'ios_call_probe_deferred_to_task_09' },
    callDurationSeconds: { value: null, availability: 'unsupported', source: 'ios_callkit_stub', observedAtIso: nowIso, unavailableReason: 'ios_call_probe_deferred_to_task_09' },
    recentRemoteAppInstall: { value: null, availability: 'unsupported', source: 'ios_unsupported', observedAtIso: nowIso, unavailableReason: 'ios_package_visibility_unsupported' },
    recentRemoteAppUsage: { value: null, availability: 'unsupported', source: 'ios_unsupported', observedAtIso: nowIso, unavailableReason: 'ios_usage_access_unsupported' },
    communicationAppSwitchCount: { value: null, availability: 'unsupported', source: 'ios_unsupported', observedAtIso: nowIso, unavailableReason: 'ios_usage_access_unsupported' },
  };
}
