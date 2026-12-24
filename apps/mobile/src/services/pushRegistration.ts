/**
 * Safe `expo-notifications` registration helper (Task 08 follow-up).
 *
 * Security & honesty invariants:
 * - Requests notification permission ONLY after explicit in-app explanation.
 * - Configures generic lock-screen safe notification handling (zero raw amounts/VPAs).
 * - Returns honest status (`unavailable` / `denied` / `granted`) — NEVER fakes a push token.
 */

import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

export type PushRegistrationOutcome =
  | { status: 'granted'; expoPushToken: string; platform: 'android' | 'ios' }
  | { status: 'denied'; reason: string }
  | { status: 'unavailable'; reason: string };

export async function configureGenericNotificationHandler(): Promise<void> {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

export async function requestPushTokenAfterConsent(projectId?: string): Promise<PushRegistrationOutcome> {
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') {
    return { status: 'unavailable', reason: 'unsupported_platform' };
  }
  try {
    const existing = await Notifications.getPermissionsAsync();
    let finalStatus = existing.status;
    if (finalStatus !== 'granted') {
      const requested = await Notifications.requestPermissionsAsync();
      finalStatus = requested.status;
    }
    if (finalStatus !== 'granted') {
      return { status: 'denied', reason: 'notification_permission_denied' };
    }
    const tokenRes = projectId
      ? await Notifications.getExpoPushTokenAsync({ projectId })
      : await Notifications.getExpoPushTokenAsync();
    if (!tokenRes?.data) {
      return { status: 'unavailable', reason: 'empty_expo_push_token' };
    }
    return {
      status: 'granted',
      expoPushToken: tokenRes.data,
      platform: Platform.OS,
    };
  } catch (err) {
    return {
      status: 'unavailable',
      reason: err instanceof Error ? err.message : 'expo_push_token_unavailable',
    };
  }
}
