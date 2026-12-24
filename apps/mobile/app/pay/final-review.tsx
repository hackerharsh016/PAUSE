import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AlertTriangle, CheckSquare, Square } from 'lucide-react-native';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { GlassSurface } from '../../src/components/GlassSurface';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { formatPaiseInrDisplay } from '../../src/lib/formatInr';
import { usePaymentOrchestrator } from '../../src/orchestrator/usePaymentOrchestrator';
import { Colors, Spacing, Typography } from '../../src/theme/tokens';

/** Screen 32 — Continue despite risk / final explicit review (/pay/final-review). */
export default function FinalReviewScreen() {
  const router = useRouter();
  const frozenDraft = usePaymentOrchestrator((s) => s.frozenDraft);
  const assessment = usePaymentOrchestrator((s) => s.assessment);
  const cooldown = usePaymentOrchestrator((s) => s.cooldown);
  const cancelFlow = usePaymentOrchestrator((s) => s.cancelFlow);
  const [confirmed, setConfirmed] = useState(false);

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Final confirmation" />
        <View style={styles.content}>
          <GlassSurface variant="high" style={styles.card}>
            <AlertTriangle size={26} color={Colors.high} />
            <Text style={styles.title}>You are choosing to continue</Text>
            <Text style={styles.body}>
              {cooldown?.clockUncertain
                ? 'Device clock changed during cooldown, so extra care is required. '
                : 'Cooling-off has finished. '}
              High-risk signals ({assessment?.risk_score ?? '—'}/100) still apply to{' '}
              {frozenDraft ? formatPaiseInrDisplay(frozenDraft.amountPaise) : 'this payment'}.
            </Text>
          </GlassSurface>

          <Pressable style={styles.checkRow} onPress={() => setConfirmed((v) => !v)}>
            {confirmed ? (
              <CheckSquare size={22} color={Colors.primary} />
            ) : (
              <Square size={22} color={Colors.outline} />
            )}
            <Text style={styles.checkText}>
              I verified the receiver independently and accept the risk of opening my UPI app.
            </Text>
          </Pressable>

          <View style={styles.actions}>
            <GlassButton
              label="Cancel payment request"
              onPress={() => {
                cancelFlow('Cancelled at final risk confirmation');
                router.replace('/pay/cancelled');
              }}
            />
            <GlassButton
              label="Continue to payment app"
              variant="secondary"
              disabled={!confirmed}
              onPress={() => router.replace('/pay/handoff')}
            />
          </View>
        </View>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { flex: 1, padding: Spacing.lg, gap: Spacing.md },
  card: { padding: Spacing.xl, alignItems: 'center', gap: Spacing.sm },
  title: { ...Typography.h2, color: Colors.onSurface, textAlign: 'center' },
  body: { ...Typography.bodySmall, color: Colors.textSecondary, textAlign: 'center' },
  checkRow: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm, paddingVertical: Spacing.sm },
  checkText: { ...Typography.bodySmall, color: Colors.onSurface, flex: 1 },
  actions: { marginTop: 'auto', gap: Spacing.xs },
});
