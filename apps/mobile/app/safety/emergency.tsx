import React from 'react';
import { Alert, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { GlassSurface } from '../../src/components/GlassSurface';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { t } from '../../src/safety/i18n';
import { useOnboardingStore } from '../../src/stores/onboardingStore';
import { Colors, Radii, Spacing, Typography } from '../../src/theme/tokens';

/**
 * Screen 58 — Emergency assistance (/safety/emergency).
 * Verified India MHA/I4C channels (checked 2026-12-24): helpline 1930 & https://cybercrime.gov.in/.
 * User-initiated dialer/browser only — never dials or submits automatically.
 */
export default function EmergencyAssistanceScreen() {
  const router = useRouter();
  const lang = useOnboardingStore((s) => s.language);
  const copy = t(lang);

  const confirmCall1930 = () => {
    Alert.alert(
      'Open dialer for 1930?',
      '1930 is India’s 24/7 National Cybercrime Helpline (MHA/I4C). Nothing is dialled automatically.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Open dialer', onPress: () => void Linking.openURL('tel:1930') },
      ],
    );
  };

  const confirmOpenPortal = () => {
    Alert.alert(
      'Open cybercrime.gov.in?',
      'Opens India’s official National Cyber Crime Reporting Portal in your browser.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Open portal', onPress: () => void Linking.openURL('https://cybercrime.gov.in/') },
      ],
    );
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Emergency support" />
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>Immediate steps</Text>
          </View>
          <Text style={styles.title}>{copy.emergencyTitle}</Text>
          <Text style={styles.sub}>{copy.emergencySubtitle}</Text>

          <GlassSurface style={styles.card}>
            {[
              '1. Stop communication if it is safe to hang up or leave the chat.',
              '2. Do not authorise any payment, UPI PIN, or one-time password.',
              '3. Contact your bank using its official app or the number on your card.',
              '4. Report suspected financial cybercrime promptly during the golden hour.',
            ].map((step) => (
              <Text key={step} style={styles.step}>{step}</Text>
            ))}
          </GlassSurface>

          <GlassSurface style={styles.card}>
            <Text style={styles.chTitle}>Official India cybercrime support (verified 2026-12-24)</Text>
            <View style={styles.row}>
              <Text style={styles.key}>Helpline (MHA / I4C)</Text>
              <Text style={styles.val}>1930</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.key}>Reporting portal</Text>
              <Text style={styles.val}>cybercrime.gov.in</Text>
            </View>
            <Text style={styles.hint}>
              Nothing is dialled or submitted automatically; your action opens the dialer or browser.
            </Text>
          </GlassSurface>

          <View style={styles.actions}>
            <GlassButton label="Call 1930" onPress={confirmCall1930} />
            <GlassButton label="Open cybercrime.gov.in" variant="secondary" onPress={confirmOpenPortal} />
            <GlassButton label="Prepare redacted incident summary" variant="ghost" onPress={() => router.push('/safety/incident')} />
          </View>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.xxl },
  badge: { alignSelf: 'flex-start', backgroundColor: Colors.highSurface, paddingHorizontal: Spacing.md, paddingVertical: 5, borderRadius: Radii.pill },
  badgeText: { ...Typography.caption, color: Colors.high, fontWeight: '600' },
  title: { ...Typography.h1, color: Colors.onSurface },
  sub: { ...Typography.bodySmall, color: Colors.textSecondary },
  card: { padding: Spacing.md, gap: Spacing.sm },
  step: { ...Typography.bodySmall, color: Colors.onSurface },
  chTitle: { ...Typography.label, color: Colors.primary },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  key: { ...Typography.bodySmall, color: Colors.textSecondary },
  val: { ...Typography.body, color: Colors.onSurface, fontWeight: '700' },
  hint: { ...Typography.caption, color: Colors.textMuted },
  actions: { gap: Spacing.xs },
});
