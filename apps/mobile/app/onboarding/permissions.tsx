import React, { useCallback, useEffect, useState } from 'react';
import { AppState, PermissionsAndroid, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Bell, Camera, Contact, Activity, PhoneCall, Shield } from 'lucide-react-native';
import { getDeviceIntelligence } from '../../modules/pause-device-intelligence/src';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { GlassSurface } from '../../src/components/GlassSurface';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { useOnboardingStore } from '../../src/stores/onboardingStore';
import { Colors, Spacing, Typography } from '../../src/theme/tokens';

/**
 * Screen 06 — Protection permissions onboarding (/onboarding/permissions).
 * Requests optional signals only in context; native Call/Usage wiring arrives in Task 04.
 */
export default function PermissionsOnboardingScreen() {
  const router = useRouter();
  const permissions = useOnboardingStore((s) => s.permissions);
  const setPermission = useOnboardingStore((s) => s.setPermission);
  const [notice, setNotice] = useState<string | null>(null);

  const refreshNativePermissions = useCallback(async () => {
    const res = await getDeviceIntelligence().getPermissionStates();
    setPermission(
      'phoneState',
      res.phoneState === 'granted'
        ? 'granted'
        : res.phoneState === 'unsupported'
          ? 'unavailable'
          : 'denied',
    );
    setPermission(
      'usageAccess',
      res.usageAccess === 'granted'
        ? 'granted'
        : res.usageAccess === 'unsupported'
          ? 'unavailable'
          : 'denied',
    );
  }, [setPermission]);

  useEffect(() => {
    void refreshNativePermissions();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refreshNativePermissions();
    });
    return () => sub.remove();
  }, [refreshNativePermissions]);

  const items = [
    {
      key: 'camera' as const,
      Icon: Camera,
      title: 'Camera',
      tag: 'Ask when used',
      desc: 'QR scanning only — never accessed in the background.',
      status: permissions.camera,
      actionLabel: 'Info',
      onEnable: () => setNotice('Camera permission is requested only when you open Scan & Pay.'),
    },
    {
      key: 'notifications' as const,
      Icon: Bell,
      title: 'Notifications',
      tag: 'Optional',
      desc: 'Risk warnings & advisory guardian replies when Guardian Network is enabled.',
      status: permissions.notifications,
      actionLabel: permissions.notifications === 'granted' ? 'Granted' : 'Allow',
      onEnable: async () => {
        try {
          const Notifications = await import('expo-notifications');
          const res = await Notifications.requestPermissionsAsync();
          const ok = res.granted || res.status === 'granted';
          setPermission('notifications', ok ? 'granted' : 'denied');
          setNotice(
            ok
              ? 'Notifications enabled for Guardian alerts.'
              : 'Notifications declined — you can still inspect alerts in-app.',
          );
        } catch {
          setNotice('Notification permission request unavailable in this runtime.');
        }
      },
    },
    {
      key: 'phoneState' as const,
      Icon: PhoneCall,
      title: 'Call state',
      tag: 'Optional · Android',
      desc: 'Active-call proxy only. Never reads call audio or numbers.',
      status: permissions.phoneState,
      actionLabel: permissions.phoneState === 'granted' ? 'Granted' : 'Allow',
      onEnable: async () => {
        if (Platform.OS !== 'android') {
          await refreshNativePermissions();
          setNotice('Active-call detection is only supported on Android — continuing safely.');
          return;
        }
        const status = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.READ_PHONE_STATE,
        );
        await refreshNativePermissions();
        setNotice(
          status === PermissionsAndroid.RESULTS.GRANTED
            ? 'Active-call proxy enabled (boolean state only, never audio or numbers).'
            : 'Call-state permission declined — continuing with safe reduced protection.',
        );
      },
    },
    {
      key: 'usageAccess' as const,
      Icon: Activity,
      title: 'App usage',
      tag: 'Optional · Settings',
      desc: 'Bounded remote-tool & switch counts (no raw app timeline).',
      status: permissions.usageAccess,
      actionLabel: permissions.usageAccess === 'granted' ? 'Granted' : 'Open',
      onEnable: async () => {
        const opened = await getDeviceIntelligence().openUsageAccessSettings();
        setNotice(
          opened
            ? 'Enable Usage access for PAUSE Safe Pay, then return here to refresh.'
            : 'Usage Access settings unavailable in this runtime (Android build required).',
        );
      },
    },
    {
      key: 'contacts' as const,
      Icon: Contact,
      title: 'Contacts',
      tag: 'Ask when selected',
      desc: 'Local contact picker only — never bulk-uploaded.',
      status: permissions.contacts,
      actionLabel: 'Info',
      onEnable: () => setNotice('Contacts are requested only when you tap Contacts to pay.'),
    },
  ];

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Permissions" />
        <ScrollView contentContainerStyle={styles.container}>
          <Text style={styles.title}>Protection, on your terms</Text>
          <Text style={styles.sub}>
            Permissions are requested in context. Optional Android signals can stay off.
          </Text>

          <GlassSurface padded={false}>
            {items.map(({ key, Icon, title, tag, desc, status, actionLabel, onEnable }, idx) => (
              <View key={key} style={[styles.row, idx > 0 && styles.divider]}>
                <Icon size={20} color={Colors.textSecondary} />
                <View style={styles.info}>
                  <Text style={styles.itemTitle}>
                    {title} <Text style={styles.tag}>{tag}</Text>
                  </Text>
                  <Text style={styles.desc}>{desc}</Text>
                  <Text style={styles.status}>Status: {status.replace('_', ' ')}</Text>
                </View>
                <GlassButton
                  label={actionLabel}
                  variant={status === 'granted' ? 'primary' : 'secondary'}
                  onPress={onEnable}
                  style={styles.smallBtn}
                />
              </View>
            ))}
          </GlassSurface>

          {notice ? (
            <GlassSurface variant="medium" style={styles.noticeBox}>
              <Text style={styles.noticeText}>{notice}</Text>
            </GlassSurface>
          ) : null}

          <View style={styles.assurance}>
            <Shield size={16} color={Colors.primary} />
            <Text style={styles.assuranceText}>
              We never read call audio, SMS, UPI PINs, or private app screens.
            </Text>
          </View>

          <View style={styles.footer}>
            <GlassButton
              label="Continue"
              onPress={() => router.push('/onboarding/guardian')}
            />
            <GlassButton
              label="Manage later (limited protection)"
              variant="ghost"
              onPress={() => router.push('/onboarding/limited')}
            />
          </View>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.xxl },
  title: { ...Typography.h1, color: Colors.onSurface },
  sub: { ...Typography.bodySmall, color: Colors.textSecondary },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, padding: Spacing.md },
  divider: { borderTopWidth: 1, borderTopColor: Colors.glassBorder },
  info: { flex: 1, gap: 2 },
  itemTitle: { ...Typography.body, color: Colors.onSurface, fontWeight: '600' },
  tag: { ...Typography.caption, color: Colors.textMuted, fontWeight: '500' },
  desc: { ...Typography.caption, color: Colors.textSecondary },
  status: { ...Typography.caption, color: Colors.textMuted, textTransform: 'capitalize' },
  smallBtn: { minHeight: 40, paddingHorizontal: Spacing.sm },
  noticeBox: { padding: Spacing.md },
  noticeText: { ...Typography.bodySmall, color: Colors.medium },
  assurance: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, marginTop: Spacing.xs },
  assuranceText: { ...Typography.caption, color: Colors.textSecondary, flex: 1 },
  footer: { gap: Spacing.xs, marginTop: Spacing.md },
});
