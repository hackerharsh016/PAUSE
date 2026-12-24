import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CheckCircle2 } from 'lucide-react-native';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { GlassSurface } from '../../src/components/GlassSurface';
import { formatPaiseInrDisplay } from '../../src/lib/formatInr';
import { usePaymentOrchestrator } from '../../src/orchestrator/usePaymentOrchestrator';
import { usePaymentDraftStore } from '../../src/stores/paymentDraftStore';
import { Colors, Radii, Spacing, Typography } from '../../src/theme/tokens';

/**
 * Screen 23 — Low observed risk handoff (/pay/low-risk).
 * Proceeds ONLY via explicit user button (no auto-timer/render side-effect launch).
 */
export default function LowRiskHandoffScreen() {
  const router = useRouter();
  const assessment = usePaymentOrchestrator((s) => s.assessment);
  const frozenDraft = usePaymentOrchestrator((s) => s.frozenDraft);
  const cancelFlow = usePaymentOrchestrator((s) => s.cancelFlow);
  const receiver = usePaymentDraftStore((s) => s.receiver);
  const provider = usePaymentDraftStore((s) => s.provider);

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <View style={styles.container}>
          <View style={styles.center}>
            <GlassSurface variant="low" style={styles.card}>
              <View style={styles.iconCircle}>
                <CheckCircle2 size={28} color={Colors.low} />
              </View>
              <Text style={styles.title}>Low observed risk</Text>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>
                  {assessment?.risk_score !== null && assessment?.risk_score !== undefined
                    ? `${String(assessment.risk_score).padStart(2, '0')}/100 · ${assessment.mode === 'ONLINE_HYBRID' ? 'Hybrid ML' : assessment.mode}`
                    : 'Context checked'}
                </Text>
              </View>

              {frozenDraft ? (
                <GlassSurface style={styles.summaryRow}>
                  <View style={styles.summaryLeft}>
                    <Text style={styles.name} numberOfLines={1}>
                      {receiver?.displayName || 'Payment receiver'}
                    </Text>
                    <Text style={styles.vpa} numberOfLines={1}>
                      {frozenDraft.receiverVpa}
                    </Text>
                  </View>
                  <Text style={styles.amount}>{formatPaiseInrDisplay(frozenDraft.amountPaise)}</Text>
                </GlassSurface>
              ) : null}

              <Text style={styles.hint}>
                Ready for {provider?.label ?? 'selected app'}. Verify the recipient inside your UPI
                app before confirming.
              </Text>
            </GlassSurface>
          </View>

          <View style={styles.actions}>
            <GlassButton
              label={`Continue to ${provider?.isDemoAdapter ? 'Demo preview' : provider?.label ?? 'app'}`}
              onPress={() => router.replace('/pay/handoff')}
            />
            <GlassButton label="View check details" variant="secondary" onPress={() => router.push('/pay/evidence')} />
            <GlassButton
              label="Cancel"
              variant="ghost"
              onPress={() => {
                cancelFlow('Cancelled at low-risk review');
                router.replace('/pay/cancelled');
              }}
            />
          </View>
        </View>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { flex: 1, padding: Spacing.lg, justifyContent: 'space-between' },
  center: { flex: 1, justifyContent: 'center' },
  card: { alignItems: 'center', padding: Spacing.xl, gap: Spacing.md },
  iconCircle: { width: 56, height: 56, borderRadius: 28, backgroundColor: Colors.lowSurface, alignItems: 'center', justifyContent: 'center' },
  title: { ...Typography.h1, color: Colors.onSurface, textAlign: 'center' },
  badge: { backgroundColor: Colors.lowSurface, paddingHorizontal: Spacing.md, paddingVertical: Spacing.xxs, borderRadius: Radii.pill },
  badgeText: { ...Typography.caption, color: Colors.low, fontWeight: '600' },
  summaryRow: { width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: Spacing.md, gap: Spacing.sm },
  summaryLeft: { flex: 1, gap: 2 },
  name: { ...Typography.body, color: Colors.onSurface, fontWeight: '600' },
  vpa: { ...Typography.caption, color: Colors.textMuted },
  amount: { ...Typography.h2, color: Colors.onSurface },
  hint: { ...Typography.caption, color: Colors.textSecondary, textAlign: 'center' },
  actions: { gap: Spacing.xs },
});
