/**
 * Cross-platform capability & reduced-iOS honesty matrix (Task 09).
 *
 * Ensures unsupported capabilities are NEVER reported as false/safe or "Active".
 */

import { Platform } from 'react-native';

export interface PlatformCapabilityRow {
  id: string;
  label: string;
  androidStatus: string;
  iosStatus: string;
  currentPlatformSupported: boolean;
}

export const PLATFORM_CAPABILITY_MATRIX: PlatformCapabilityRow[] = [
  {
    id: 'call_state',
    label: 'Active call state proxy',
    androidStatus: 'Optional (READ_PHONE_STATE)',
    iosStatus: 'Reduced (CallKit observer only when built on macOS)',
    currentPlatformSupported: true,
  },
  {
    id: 'usage_stats',
    label: 'Recent remote-tool usage',
    androidStatus: 'Optional (Usage Access special permission)',
    iosStatus: 'Unsupported by iOS sandbox',
    currentPlatformSupported: Platform.OS === 'android',
  },
  {
    id: 'targeted_packages',
    label: 'Targeted remote-tool visibility',
    androidStatus: 'Scoped <queries> (no QUERY_ALL_PACKAGES)',
    iosStatus: 'Unsupported by iOS sandbox',
    currentPlatformSupported: Platform.OS === 'android',
  },
  {
    id: 'background_service',
    label: 'Continuous background monitoring',
    androidStatus: 'Deferred (foreground-only default)',
    iosStatus: 'Unsupported by iOS',
    currentPlatformSupported: false,
  },
  {
    id: 'screen_sharing',
    label: 'Active screen-sharing detection',
    androidStatus: 'Unsupported (never claimed)',
    iosStatus: 'Unsupported (never claimed)',
    currentPlatformSupported: false,
  },
  {
    id: 'call_audio',
    label: 'Call audio / content analysis',
    androidStatus: 'Never collected',
    iosStatus: 'Never collected',
    currentPlatformSupported: false,
  },
];
