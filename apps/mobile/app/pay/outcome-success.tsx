import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CheckCircle2, Info } from 'lucide-react-native';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { GlassSurface } from '../../src/components/GlassSurface';
import { formatPaiseInrDisplay } from '../../src/lib/formatInr';
import { usePaymentOrchestrator } from '../../src/orchestrator/usePaymentOrchestrator';
import { usePaymentDraftStore } from '../../src/stores/paymentDraftStore';
import { Colors, Radii, Spacing, Typography } from '../../src/theme/tokens';

/**
 * Screen 38 — Provider-reported success (unverified) / Demo preview complete (/pay/outcome-success).
 * NEVER claims authoritative bank settlement.
 */
export default function ProviderReportedSuccessScreen() {
  const router = useRouter();
  const phase = usePaymentOrchestrator((s) => s.phase);
  const frozenDraft = usePaymentOrchestrator((s) => s.frozenDraft);
  const resetOrchestrator = usePaymentOrchestrator((s) => s.resetOrchestrator);
  const resetDraft = usePaymentDraftStore((s) => s.resetDraft);
  const provider = usePaymentDraftStore((s) => s.provider);

  const isDemo = phase === 'OUTCOME_DEMO_COMPLETED' || Boolean(frozenDraft?.isDemoAdapter);

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <View style={styles.content}>
          <View style={styles.top}>
            <View style={styles.iconCircle}>
              <CheckCircle2 size={28} color={Colors.low} />
            </View>
            <Text style={styles.title}>
              {isDemo ? 'Demo preview complete' : 'Provider reported success'}
            </Text>
            <Text style={styles.sub}>
              {isDemo
                ? 'No real UPI app opened and no money moved.'
                : `${provider?.label ?? 'UPI app'} returned a success status for this handoff.`}
            </Text>

            <View style={styles.badge}>
              <Info size={14} color={Colors.medium} />
              <Text style={styles.badgeText}>
                {isDemo ? 'Illustrative demo only' : 'Not independently verified by PAUSE'}
              </Text>
            </View>
          </View>

          {frozenDraft ? (
            <GlassSurface style={styles.summary}>
              <View style={styles.row}>
                <Text style={styles.key}>Requested amount</Text>
                <Text style={styles.val}>{formatPaiseInrDisplay(frozenDraft.amountPaise)}</Text>
              </View>
              <View style={styles.row}>
                <Text style={styles.key}>Receiver ID</Text>
                <Text style={styles.val}>{frozenDraft.receiverVpa}</Text>
              </View>
              <View style={styles.row}>
                <Text style={styles.key}>Provider</Text>
                <Text style={styles.val}>{provider?.label ?? 'UPI App'}</Text>
              </View>
              <View style={styles.row}>
                <Text style={styles.key}>Settlement</Text>
                <Text style={styles.valMuted}>Unverified</Text>
              </View>
            </GlassSurface>
          ) : null}

          <View style={styles.actions}>
            <GlassButton
              label="Done"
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
  content: { flex: 1, padding: Spacing.lg, gap: Spacing.lg, justifyContent: 'space-between' },
  top: { gap: Spacing.xs, paddingTop: Spacing.xl },
  iconCircle: { width: 52, height: 52, borderRadius: 26, backgroundColor: Colors.lowSurface, alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.xs },
  title: { ...Typography.h1, color: Colors.onSurface },
  sub: { ...Typography.bodySmall, color: Colors.textSecondary },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: Colors.surfaceRaised, borderWidth: 1, borderColor: Colors.outline, paddingHorizontal: Spacing.md, paddingVertical: 6, borderRadius: Radii.pill, marginTop: Spacing.xs },
  badgeText: { ...Typography.caption, color: Colors.onSurface },
  summary: { padding: Spacing.md, gap: Spacing.sm },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: Colors.glassBorder, paddingBottom: Spacing.xs },
  key: { ...Typography.bodySmall, color: Colors.textMuted },
  val: { ...Typography.bodySmall, color: Colors.onSurface, fontWeight: '600' },
  valMuted: { ...Typography.bodySmall, color: Colors.medium, fontWeight: '600' },
  actions: { gap: Spacing.xs },
});
