import React from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AlertCircle, BookOpen, ChevronRight, SlidersHorizontal, Smartphone } from 'lucide-react-native';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { GlassSurface } from '../../src/components/GlassSurface';
import { t } from '../../src/safety/i18n';
import { useOnboardingStore } from '../../src/stores/onboardingStore';
import { BOTTOM_TAB_RESERVED_PADDING, Colors, Radii, Spacing, Typography } from '../../src/theme/tokens';

/** Screen 49 — Safety Hub (/safety). Honest foreground-only status; zero fake background service. */
export default function SafetyHubScreen() {
  const router = useRouter();
  const lang = useOnboardingStore((s) => s.language);
  const copy = t(lang);

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView contentContainerStyle={styles.content}>
          <Pressable style={styles.bgPill} onPress={() => router.push('/safety/background')}>
            <View style={styles.dot} />
            <Text style={styles.bgPillText}>{copy.bgForegroundOnly}</Text>
            <ChevronRight size={14} color={Colors.textMuted} />
          </Pressable>

          <Text style={styles.title}>{copy.safetyTitle}</Text>
          <Text style={styles.sub}>{copy.safetySubtitle}</Text>

          {Platform.OS === 'ios' ? (
            <GlassSurface variant="medium" style={styles.iosBanner}>
              <Text style={styles.iosText}>{copy.iosNotice}</Text>
            </GlassSurface>
          ) : null}

          <View style={styles.primaryActions}>
            <GlassButton label={copy.checkSuspicious} onPress={() => router.push('/safety/checker')} />
            <GlassButton label={copy.trustedContacts} variant="secondary" onPress={() => router.push('/guardians')} />
          </View>

          <GlassSurface style={styles.menuCard}>
            <MenuRow
              icon={<Smartphone size={18} color={Colors.primary} />}
              title={copy.deviceSafety}
              sub="Call state, usage access, remote-support apps"
              onPress={() => router.push('/safety/device')}
            />
            <MenuRow
              icon={<BookOpen size={18} color={Colors.primary} />}
              title={copy.awarenessLibrary}
              sub="Common UPI patterns & fictional practice"
              onPress={() => router.push('/safety/awareness')}
            />
            <MenuRow
              icon={<SlidersHorizontal size={18} color={Colors.primary} />}
              title="Protection settings"
              sub="Permissions, language, and privacy controls"
              onPress={() => router.push('/settings/permissions')}
              last
            />
          </GlassSurface>

          <Pressable onPress={() => router.push('/safety/emergency')}>
            <GlassSurface variant="high" style={styles.emergencyCard}>
              <AlertCircle size={20} color={Colors.high} />
              <View style={styles.emCopy}>
                <Text style={styles.emTitle}>Emergency assistance</Text>
                <Text style={styles.emSub}>Cybercrime helpline 1930 &amp; cybercrime.gov.in</Text>
              </View>
              <ChevronRight size={16} color={Colors.high} />
            </GlassSurface>
          </Pressable>

          {__DEV__ ? (
            <GlassButton
              label="Open Intent Lab (Dev Only)"
              variant="ghost"
              onPress={() => router.push('/intent-lab')}
            />
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

function MenuRow({ icon, title, sub, onPress, last }: { icon: React.ReactNode; title: string; sub: string; onPress: () => void; last?: boolean }) {
  return (
    <Pressable style={[styles.row, !last && styles.rowBorder]} onPress={onPress}>
      <View style={styles.rowIcon}>{icon}</View>
      <View style={styles.rowCopy}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowSub}>{sub}</Text>
      </View>
      <ChevronRight size={16} color={Colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: Spacing.lg, paddingBottom: BOTTOM_TAB_RESERVED_PADDING, gap: Spacing.md },
  bgPill: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.glassBorder, borderRadius: Radii.pill, paddingHorizontal: Spacing.md, paddingVertical: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.medium },
  bgPillText: { ...Typography.caption, color: Colors.textSecondary },
  title: { ...Typography.h1, color: Colors.onSurface },
  sub: { ...Typography.bodySmall, color: Colors.textSecondary },
  iosBanner: { padding: Spacing.md },
  iosText: { ...Typography.caption, color: Colors.medium },
  primaryActions: { gap: Spacing.xs },
  menuCard: { padding: Spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, padding: Spacing.md },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: Colors.glassBorder },
  rowIcon: { width: 32, alignItems: 'center' },
  rowCopy: { flex: 1, gap: 2 },
  rowTitle: { ...Typography.body, color: Colors.onSurface, fontWeight: '600' },
  rowSub: { ...Typography.caption, color: Colors.textMuted },
  emergencyCard: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, padding: Spacing.md },
  emCopy: { flex: 1, gap: 2 },
  emTitle: { ...Typography.body, color: Colors.onSurface, fontWeight: '600' },
  emSub: { ...Typography.caption, color: Colors.textSecondary },
});
