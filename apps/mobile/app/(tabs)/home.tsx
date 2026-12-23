import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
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
import { AppBackground } from '../../src/components/AppBackground';
import { GlassSurface } from '../../src/components/GlassSurface';
import { useOnboardingStore } from '../../src/stores/onboardingStore';
import {
  BOTTOM_TAB_RESERVED_PADDING,
  Colors,
  MIN_TOUCH_TARGET,
  Radii,
  Spacing,
  Typography,
} from '../../src/theme/tokens';

/**
 * Screen 09 — Home payment dashboard anchor (/home).
 * Note: dynamic honest protection status (never fake "Active") & reserved bottom padding
 * so floating nav never overlaps the Safety tip card.
 */
export default function HomeScreen() {
  const router = useRouter();
  const mode = useOnboardingStore((s) => s.mode);
  const perms = useOnboardingStore((s) => s.permissions);

  const anyOptionalSignalGranted =
    perms.phoneState === 'granted' || perms.usageAccess === 'granted';
  const protectionLabel = anyOptionalSignalGranted
    ? 'Limited local checks active'
    : 'Limited mode · Optional signals off';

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
                accessibilityLabel="Notifications inbox (Task 08)"
                onPress={() => router.push('/safety')}
                style={styles.circleBtn}
              >
                <Bell size={20} color={Colors.onSurface} />
              </Pressable>
            </View>
          </View>

          <View style={styles.statusPill}>
            <Shield size={14} color={anyOptionalSignalGranted ? Colors.primary : Colors.medium} />
            <Text style={styles.statusText}>{protectionLabel}</Text>
          </View>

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
          <GlassSurface style={styles.emptyRecent}>
            <Text style={styles.emptyRecentText}>
              No local PAUSE requests yet. Receivers you choose will appear here on this device.
            </Text>
          </GlassSurface>

          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/onboarding/guardian')}
            style={({ pressed }) => [pressed && styles.pressed]}
          >
            <GlassSurface style={styles.guardianRow}>
              <View style={styles.guardianIcon}>
                <Users size={20} color={Colors.primary} />
              </View>
              <View style={styles.guardianCopy}>
                <Text style={styles.guardianTitle}>
                  {mode === 'authenticated'
                    ? 'Guardian network · Not configured'
                    : 'Guardian: Local-only mode'}
                </Text>
                <Text style={styles.guardianSub}>
                  Sign in &amp; invite a trusted contact (Task 08) for optional high-risk alerts.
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
