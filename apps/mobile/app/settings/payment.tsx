import React from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { GlassSurface } from '../../src/components/GlassSurface';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { usePaymentDraftStore } from '../../src/stores/paymentDraftStore';
import { useSafetyStore } from '../../src/stores/safetyStore';
import { Colors, Spacing, Typography } from '../../src/theme/tokens';

/** Screen 61 — Payment preferences (/settings/payment). */
export default function PaymentPreferencesScreen() {
  const router = useRouter();
  const provider = usePaymentDraftStore((s) => s.provider);
  const askEveryTime = useSafetyStore((s) => s.askProviderEveryTime);
  const setAskEveryTime = useSafetyStore((s) => s.setAskProviderEveryTime);

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Payment preferences" />
        <ScrollView contentContainerStyle={styles.content}>
          <GlassSurface style={styles.card}>
            <Text style={styles.label}>Current selected app</Text>
            <Text style={styles.val}>{provider ? provider.label : 'None selected'}</Text>
            <GlassButton label="Choose compatible app" variant="secondary" onPress={() => router.push('/pay/provider')} />
          </GlassSurface>

          <GlassSurface style={styles.rowCard}>
            <View style={styles.rowCopy}>
              <Text style={styles.val}>Ask every time</Text>
              <Text style={styles.sub}>Confirm which UPI app to open for every payment request</Text>
            </View>
            <Switch value={askEveryTime} onValueChange={setAskEveryTime} trackColor={{ false: Colors.disabled, true: Colors.primary }} thumbColor={Colors.onSurface} />
          </GlassSurface>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: Spacing.lg, gap: Spacing.md },
  card: { padding: Spacing.md, gap: Spacing.sm },
  label: { ...Typography.caption, color: Colors.textMuted },
  val: { ...Typography.body, color: Colors.onSurface, fontWeight: '600' },
  sub: { ...Typography.caption, color: Colors.textMuted },
  rowCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: Spacing.md, gap: Spacing.sm },
  rowCopy: { flex: 1, gap: 2 },
});
