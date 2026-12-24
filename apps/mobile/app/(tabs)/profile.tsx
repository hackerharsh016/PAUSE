import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Bell, ChevronRight, HelpCircle, Languages, Lock, Shield, User, Wallet } from 'lucide-react-native';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassSurface } from '../../src/components/GlassSurface';
import { useOnboardingStore } from '../../src/stores/onboardingStore';
import { BOTTOM_TAB_RESERVED_PADDING, Colors, Spacing, Typography } from '../../src/theme/tokens';

/** Screen 60 — Profile & settings hub (/profile). */
export default function ProfileScreen() {
  const router = useRouter();
  const mode = useOnboardingStore((s) => s.mode);
  const language = useOnboardingStore((s) => s.language);

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.title}>Profile</Text>

          <GlassSurface style={styles.accountCard}>
            <View style={styles.avatar}>
              <User size={22} color={Colors.onSurface} />
            </View>
            <View style={styles.accCopy}>
              <Text style={styles.accTitle}>
                {mode === 'authenticated' ? 'PAUSE account' : 'Local-only mode'}
              </Text>
              <Text style={styles.accSub}>
                {mode === 'authenticated'
                  ? 'Signed in · Cloud features depend on config'
                  : 'Payments & offline checks work on-device'}
              </Text>
            </View>
          </GlassSurface>

          <GlassSurface style={styles.menu}>
            <Row icon={<Wallet size={18} color={Colors.primary} />} title="Preferred payment app" sub="Default provider preference" onPress={() => router.push('/settings/payment')} />
            <Row icon={<Languages size={18} color={Colors.primary} />} title="Language & accessibility" sub={`${language.toUpperCase()} · voice warnings & contrast`} onPress={() => router.push('/settings/language')} />
            <Row icon={<Shield size={18} color={Colors.primary} />} title="Permissions" sub="Call state, camera, usage access" onPress={() => router.push('/settings/permissions')} />
            <Row icon={<Lock size={18} color={Colors.primary} />} title="Privacy & data" sub="Export, clear local history, closure" onPress={() => router.push('/settings/privacy')} />
            <Row icon={<Bell size={18} color={Colors.primary} />} title="Notifications" sub="Guardian alerts & inbox" onPress={() => router.push('/notifications')} />
            <Row icon={<HelpCircle size={18} color={Colors.primary} />} title="Help & about" sub="Limitations, legal, synthetic ML note" onPress={() => router.push('/settings/help')} last />
          </GlassSurface>

          <GlassSurface style={styles.menu}>
            <Row icon={<Shield size={18} color={Colors.medium} />} title="Trusted contacts" sub="Manage opt-in advisory guardians" onPress={() => router.push('/guardians')} last />
          </GlassSurface>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

function Row({ icon, title, sub, onPress, last }: { icon: React.ReactNode; title: string; sub: string; onPress: () => void; last?: boolean }) {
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
  title: { ...Typography.h1, color: Colors.onSurface },
  accountCard: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, padding: Spacing.md },
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: Colors.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
  accCopy: { flex: 1, gap: 2 },
  accTitle: { ...Typography.body, color: Colors.onSurface, fontWeight: '600' },
  accSub: { ...Typography.caption, color: Colors.textMuted },
  menu: { padding: Spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, padding: Spacing.md },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: Colors.glassBorder },
  rowIcon: { width: 28, alignItems: 'center' },
  rowCopy: { flex: 1, gap: 2 },
  rowTitle: { ...Typography.bodySmall, color: Colors.onSurface, fontWeight: '600' },
  rowSub: { ...Typography.caption, color: Colors.textMuted },
});
