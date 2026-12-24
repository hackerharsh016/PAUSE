import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AlertTriangle } from 'lucide-react-native';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { GlassSurface } from '../../src/components/GlassSurface';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { formatPaiseInrDisplay } from '../../src/lib/formatInr';
import { usePaymentOrchestrator } from '../../src/orchestrator/usePaymentOrchestrator';
import { usePaymentDraftStore } from '../../src/stores/paymentDraftStore';
import { Colors, Radii, Spacing, Typography } from '../../src/theme/tokens';

/**
 * Screen 39 — Outcome unknown / failed / returned cancelled (/pay/outcome-unknown).
 * Zero automatic retry — user must verify UPI app or bank statement first.
 */
export default function OutcomeUnknownScreen() {
  const router = useRouter();
  const phase = usePaymentOrchestrator((s) => s.phase);
  const frozenDraft = usePaymentOrchestrator((s) => s.frozenDraft);
  const outcomeDetail = usePaymentOrchestrator((s) => s.outcomeDetail);
  const resetOrchestrator = usePaymentOrchestrator((s) => s.resetOrchestrator);
  const resetDraft = usePaymentDraftStore((s) => s.resetDraft);
  const provider = usePaymentDraftStore((s) => s.provider);

  const activeTab: 'Unknown' | 'Failed' | 'Cancelled' =
    phase === 'OUTCOME_FAILED' ? 'Failed' : phase === 'OUTCOME_CANCELLED' ? 'Cancelled' : 'Unknown';

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Handoff outcome" />
        <View style={styles.content}>
          <View style={styles.segments}>
            {(['Unknown', 'Failed', 'Cancelled'] as const).map((tab) => (
              <View key={tab} style={[styles.seg, activeTab === tab && styles.segActive]}>
                <Text style={[styles.segText, activeTab === tab && styles.segTextActive]}>{tab}</Text>
              </View>
            ))}
          </View>

          <View style={styles.badge}>
            <Text style={styles.badgeText}>
              {activeTab === 'Unknown'
                ? 'Outcome unconfirmed'
                : activeTab === 'Failed'
                  ? 'Provider reported failure'
                  : 'Returned / cancelled'}
            </Text>
          </View>

          <Text style={styles.title}>Check your payment app</Text>
          <Text style={styles.sub}>
            {outcomeDetail ??
              'PAUSE has not received a reliable payment confirmation. Check your UPI app before attempting another payment.'}
          </Text>

          {frozenDraft ? (
            <GlassSurface style={styles.summary}>
              <View style={styles.row}>
                <Text style={styles.key}>{frozenDraft.receiverVpa}</Text>
                <Text style={styles.val}>{formatPaiseInrDisplay(frozenDraft.amountPaise)}</Text>
              </View>
              <View style={styles.row}>
                <Text style={styles.key}>Provider</Text>
                <Text style={styles.val}>{provider?.label ?? 'UPI App'}</Text>
              </View>
            </GlassSurface>
          ) : null}

          <GlassSurface variant="medium" style={styles.warnBox}>
            <AlertTriangle size={18} color={Colors.medium} />
            <Text style={styles.warnText}>
              Do not retry immediately until you verify your UPI app history or bank statement, to
              avoid a duplicate payment.
            </Text>
          </GlassSurface>

          <View style={styles.actions}>
            <GlassButton
              label="Back to home"
              onPress={() => {
                resetOrchestrator();
                resetDraft();
                router.replace('/home');
              }}
            />
            <GlassButton
              label="View activity"
              variant="secondary"
              onPress={() => {
                resetOrchestrator();
                router.replace('/activity');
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
  content: { flex: 1, padding: Spacing.lg, gap: Spacing.md },
  segments: { flexDirection: 'row', backgroundColor: Colors.surface, borderRadius: Radii.pill, padding: 4, borderWidth: 1, borderColor: Colors.glassBorder },
  seg: { flex: 1, paddingVertical: Spacing.xs, alignItems: 'center', borderRadius: Radii.pill },
  segActive: { backgroundColor: Colors.surfaceRaised },
  segText: { ...Typography.caption, color: Colors.textMuted },
  segTextActive: { color: Colors.onSurface, fontWeight: '600' },
  badge: { alignSelf: 'flex-start', backgroundColor: Colors.mediumSurface, paddingHorizontal: Spacing.md, paddingVertical: 5, borderRadius: Radii.pill },
  badgeText: { ...Typography.caption, color: Colors.medium, fontWeight: '600' },
  title: { ...Typography.h1, color: Colors.onSurface },
  sub: { ...Typography.bodySmall, color: Colors.textSecondary },
  summary: { padding: Spacing.md, gap: Spacing.sm },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  key: { ...Typography.bodySmall, color: Colors.textSecondary },
  val: { ...Typography.bodySmall, color: Colors.onSurface, fontWeight: '600' },
  warnBox: { flexDirection: 'row', gap: Spacing.sm, padding: Spacing.md, alignItems: 'flex-start' },
  warnText: { ...Typography.caption, color: Colors.textSecondary, flex: 1 },
  actions: { marginTop: 'auto', gap: Spacing.xs },
});
