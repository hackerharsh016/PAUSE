import React, { useCallback, useEffect, useState } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ArrowRight,
  AtSign,
  Bell,
  ChevronRight,
  Contact,
  Hash,
  History,
  Lightbulb,
  QrCode,
  Shield,
  Users,
} from 'lucide-react-native';
import { getDeviceIntelligence } from '../../modules/pause-device-intelligence/src';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassSurface } from '../../src/components/GlassSurface';
import { formatPaiseInrDisplay } from '../../src/lib/formatInr';
import { useRequestHistoryStore } from '../../src/orchestrator/historyStore';
import { PauseApiClient } from '../../src/services/apiClient';
import { useGuardianStore } from '../../src/services/guardianService';
import { useOnboardingStore } from '../../src/stores/onboardingStore';
import {
  BOTTOM_TAB_RESERVED_PADDING,
  Colors,
  MIN_TOUCH_TARGET,
  Radii,
  Spacing,
  Typography,
} from '../../src/theme/tokens';

const DEFAULT_API_BASE = process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://127.0.0.1:8000';

/**
 * Screen 09 — Home payment dashboard anchor (/home).
 * Dynamic honest protection status, live backend /ready probe, recent PAUSE history, and notifications.
 */
export default function HomeScreen() {
  const router = useRouter();
  const mode = useOnboardingStore((s) => s.mode);
  const perms = useOnboardingStore((s) => s.permissions);
  const setPermission = useOnboardingStore((s) => s.setPermission);
  const records = useRequestHistoryStore((s) => s.records);
  const relationships = useGuardianStore((s) => s.relationships);
  const [backendStatus, setBackendStatus] = useState<'checking' | 'ONLINE_HYBRID' | 'RULES_ONLY' | 'OFFLINE'>('checking');
  const [modelVersion, setModelVersion] = useState<string | null>(null);

  const syncPermissionsAndBackend = useCallback(async () => {
    const syncNative = async () => {
      try {
        const res = await getDeviceIntelligence().getPermissionStates();
        setPermission(
          'phoneState',
          res.phoneState === 'granted' ? 'granted' : res.phoneState === 'unsupported' ? 'unavailable' : 'denied',
        );
        setPermission(
          'usageAccess',
          res.usageAccess === 'granted' ? 'granted' : res.usageAccess === 'unsupported' ? 'unavailable' : 'denied',
        );
      } catch {
        // Ignore native probe failure
      }
    };
    const syncBackend = async (): Promise<{
      status: 'ONLINE_HYBRID' | 'RULES_ONLY' | 'OFFLINE';
      version: string | null;
    }> => {
      try {
        const client = new PauseApiClient({ baseUrl: DEFAULT_API_BASE, timeoutMs: 8000 });
        const ready = await client.getReadiness();
        return {
          status: ready.mode === 'ONLINE_HYBRID' && ready.model_loaded ? 'ONLINE_HYBRID' : 'RULES_ONLY',
          version: ready.model_version,
        };
      } catch {
        return { status: 'OFFLINE', version: null };
      }
    };
    const [, next] = await Promise.all([syncNative(), syncBackend()]);
    return next;
  }, [setPermission]);

  useEffect(() => {
    let active = true;
    void syncPermissionsAndBackend().then((next) => {
      if (!active) return;
      setBackendStatus(next.status);
      setModelVersion(next.version);
    });
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void syncPermissionsAndBackend().then((next) => {
          if (!active) return;
          setBackendStatus(next.status);
          setModelVersion(next.version);
        });
      }
    });
    return () => {
      active = false;
      sub.remove();
    };
  }, [syncPermissionsAndBackend]);

  const acceptedGuardians = relationships.filter((r) => r.status === 'accepted').length;
  const anyOptionalSignalGranted =
    perms.phoneState === 'granted' || perms.usageAccess === 'granted';

  let protectionLabel = 'Checking PAUSE protection...';
  let statusColor: string = Colors.medium;
  let statusPressRoute: '/auth/sign-in' | '/settings/permissions' | null = null;

  if (mode === 'authenticated' && backendStatus === 'ONLINE_HYBRID') {
    protectionLabel = anyOptionalSignalGranted
      ? `Online Hybrid ML active · ${modelVersion ?? 'v1'}`
      : 'Online Hybrid ML active · Device signals off';
    statusColor = Colors.low;
    if (!anyOptionalSignalGranted) statusPressRoute = '/settings/permissions';
  } else if (mode === 'authenticated' && backendStatus === 'RULES_ONLY') {
    protectionLabel = 'Cloud rules active · ML model unavailable';
    statusColor = Colors.medium;
  } else if (mode === 'authenticated' && backendStatus === 'OFFLINE') {
    protectionLabel = 'Offline rules mode · Backend unreachable';
    statusColor = Colors.medium;
  } else if (mode === 'signed_out_local' && (backendStatus === 'ONLINE_HYBRID' || backendStatus === 'RULES_ONLY')) {
    protectionLabel = 'Cloud ML ready · Tap to sign in';
    statusColor = Colors.primary;
    statusPressRoute = '/auth/sign-in';
  } else if (backendStatus === 'OFFLINE') {
    protectionLabel = anyOptionalSignalGranted
      ? 'Offline rules mode · Device checks active'
      : 'Offline rules mode · Optional signals off';
    statusColor = Colors.medium;
    statusPressRoute = '/settings/permissions';
  }

  const recentNonDemo = records.slice(0, 3);

  const quickActions = [
    { label: 'UPI ID', Icon: AtSign, onPress: () => router.push('/pay/upi-id') },
    { label: 'Contacts', Icon: Contact, onPress: () => router.push('/pay/contacts') },
    { label: 'Number', Icon: Hash, onPress: () => router.push('/pay/number') },
    { label: 'Recent', Icon: History, onPress: () => router.push('/pay/recent') },
  ];

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView contentContainerStyle={styles.container}>
          <View style={styles.header}>
            <View style={styles.brandRow}>
              <View style={styles.logoMark}>
                <View style={styles.bar} />
                <View style={styles.bar} />
              </View>
              <Text style={styles.wordmark}>pause.</Text>
            </View>
            <View style={styles.headerActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Notifications inbox"
                onPress={() => router.push('/notifications')}
                style={styles.circleBtn}
              >
                <Bell size={20} color={Colors.onSurface} />
              </Pressable>
            </View>
          </View>

          <Pressable
            disabled={!statusPressRoute}
            onPress={() => {
              if (statusPressRoute) router.push(statusPressRoute);
            }}
            style={styles.statusPill}
          >
            <Shield size={14} color={statusColor} />
            <Text style={styles.statusText}>{protectionLabel}</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Scan and pay using UPI QR code"
            onPress={() => router.push('/pay/scan')}
            style={({ pressed }) => [pressed && styles.pressed]}
          >
            <GlassSurface style={styles.scanCard}>
              <View style={styles.scanCopy}>
                <Text style={styles.scanTitle}>Scan &amp; Pay</Text>
                <Text style={styles.scanSub}>
                  Scan any UPI QR code before opening your payment app
                </Text>
                <View style={styles.scanCtaRow}>
                  <Text style={styles.scanCta}>Open camera</Text>
                  <ArrowRight size={16} color={Colors.primary} />
                </View>
              </View>
              <View style={styles.scanIconWell}>
                <QrCode size={32} color={Colors.primary} />
              </View>
            </GlassSurface>
          </Pressable>

          <View style={styles.quickGrid}>
            {quickActions.map(({ label, Icon, onPress }) => (
              <Pressable
                key={label}
                accessibilityRole="button"
                accessibilityLabel={label}
                onPress={onPress}
                style={({ pressed }) => [styles.quickTile, pressed && styles.pressed]}
              >
                <Icon size={20} color={Colors.onSurface} />
                <Text style={styles.quickLabel}>{label}</Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recent receivers</Text>
            <Text style={styles.sectionMeta}>PAUSE history</Text>
          </View>
          {recentNonDemo.length === 0 ? (
            <GlassSurface style={styles.emptyRecent}>
              <Text style={styles.emptyRecentText}>
                No local PAUSE requests yet. Receivers you choose will appear here on this device.
              </Text>
            </GlassSurface>
          ) : (
            <GlassSurface style={styles.recentList}>
              {recentNonDemo.map((item) => (
                <Pressable
                  key={item.id}
                  style={styles.recentRow}
                  onPress={() => router.push(`/activity/${item.id}`)}
                >
                  <View style={styles.recentCopy}>
                    <Text style={styles.recentName} numberOfLines={1}>
                      {item.receiverLabel}
                    </Text>
                    <Text style={styles.recentSub} numberOfLines={1}>
                      {item.receiverMasked} · {item.riskLevel ?? 'UNASSESSED'}
                    </Text>
                  </View>
                  <Text style={styles.recentAmount}>{formatPaiseInrDisplay(item.amountPaise)}</Text>
                </Pressable>
              ))}
            </GlassSurface>
          )}

          <Pressable
            accessibilityRole="button"
            onPress={() =>
              router.push(
                mode === 'authenticated'
                  ? acceptedGuardians > 0
                    ? '/guardians'
                    : '/onboarding/guardian'
                  : '/auth/sign-in',
              )
            }
            style={({ pressed }) => [pressed && styles.pressed]}
          >
            <GlassSurface style={styles.guardianRow}>
              <View style={styles.guardianIcon}>
                <Users size={20} color={Colors.primary} />
              </View>
              <View style={styles.guardianCopy}>
                <Text style={styles.guardianTitle}>
                  {acceptedGuardians > 0
                    ? `Guardian network · ${acceptedGuardians} active`
                    : mode === 'authenticated'
                      ? 'Guardian network · Set up contact'
                      : 'Sign in for Cloud ML & Guardians'}
                </Text>
                <Text style={styles.guardianSub}>
                  {acceptedGuardians > 0
                    ? 'Advisory alerts configured for high-risk requests.'
                    : mode === 'authenticated'
                      ? 'Invite a trusted contact for optional high-risk alerts.'
                      : 'Create or sign into a PAUSE account to use live ML & Guardian alerts.'}
                </Text>
              </View>
              <ChevronRight size={20} color={Colors.textMuted} />
            </GlassSurface>
          </Pressable>

          <GlassSurface style={styles.tipCard}>
            <Lightbulb size={18} color={Colors.primary} style={styles.tipIcon} />
            <View style={styles.tipCopy}>
              <Text style={styles.tipTitle}>Safety tip</Text>
              <Text style={styles.tipBody}>
                You never enter a UPI PIN inside PAUSE. Final payment always happens in your
                installed UPI app.
              </Text>
            </View>
          </GlassSurface>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: BOTTOM_TAB_RESERVED_PADDING,
    gap: Spacing.md,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  logoMark: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: Colors.lowSurface,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  bar: { width: 4, height: 14, borderRadius: 2, backgroundColor: Colors.primary },
  wordmark: { ...Typography.h1, color: Colors.onSurface, fontSize: 26 },
  headerActions: { flexDirection: 'row', gap: Spacing.xs },
  circleBtn: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: MIN_TOUCH_TARGET / 2,
    backgroundColor: Colors.glass,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    backgroundColor: Colors.glass,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
  },
  statusText: { ...Typography.label, color: Colors.textSecondary, fontSize: 12 },
  scanCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  scanCopy: { flex: 1, gap: Spacing.xs },
  scanTitle: { ...Typography.h1, color: Colors.onSurface, fontSize: 26 },
  scanSub: { ...Typography.bodySmall, color: Colors.textSecondary },
  scanCtaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  scanCta: { ...Typography.label, color: Colors.primary },
  scanIconWell: {
    width: 68,
    height: 68,
    borderRadius: Radii.lg,
    backgroundColor: Colors.lowSurface,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickGrid: { flexDirection: 'row', gap: Spacing.xs },
  quickTile: {
    flex: 1,
    minHeight: 74,
    borderRadius: Radii.lg,
    backgroundColor: Colors.glass,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  quickLabel: { ...Typography.caption, color: Colors.onSurface },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: Spacing.xs,
  },
  sectionTitle: { ...Typography.h2, color: Colors.onSurface },
  sectionMeta: { ...Typography.caption, color: Colors.textMuted },
  emptyRecent: { paddingVertical: Spacing.md },
  emptyRecentText: { ...Typography.bodySmall, color: Colors.textMuted },
  recentList: { padding: Spacing.sm, gap: Spacing.xs },
  recentRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 6, paddingHorizontal: Spacing.xs, gap: Spacing.sm },
  recentCopy: { flex: 1, gap: 2 },
  recentName: { ...Typography.bodySmall, color: Colors.onSurface, fontWeight: '600' },
  recentSub: { ...Typography.caption, color: Colors.textMuted },
  recentAmount: { ...Typography.bodySmall, color: Colors.primary, fontWeight: '700' },
  guardianRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, padding: Spacing.md },
  guardianIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.lowSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guardianCopy: { flex: 1, gap: 2 },
  guardianTitle: { ...Typography.bodySmall, color: Colors.onSurface, fontWeight: '600' },
  guardianSub: { ...Typography.caption, color: Colors.textMuted },
  tipCard: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm, padding: Spacing.md },
  tipIcon: { marginTop: 2 },
  tipCopy: { flex: 1, gap: 2 },
  tipTitle: { ...Typography.bodySmall, color: Colors.onSurface, fontWeight: '600' },
  tipBody: { ...Typography.caption, color: Colors.textSecondary },
  pressed: { opacity: 0.84 },
});
