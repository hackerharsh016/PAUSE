import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Pause } from 'lucide-react-native';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { GlassSurface } from '../../src/components/GlassSurface';
import { formatPaiseInrDisplay } from '../../src/lib/formatInr';
import { usePaymentOrchestrator } from '../../src/orchestrator/usePaymentOrchestrator';
import { usePaymentDraftStore } from '../../src/stores/paymentDraftStore';
import { Colors, Spacing, Typography } from '../../src/theme/tokens';

/**
 * Screen 22 — Assessing payment risk (/pay/assessing).
 * Single-flight loading view matching Obsidian Glass reference.
 * Routes strictly according to orchestrator phase (never side-effect launches).
 */
export default function AssessingRiskScreen() {
  const router = useRouter();
  const phase = usePaymentOrchestrator((s) => s.phase);
  const frozenDraft = usePaymentOrchestrator((s) => s.frozenDraft);
  const cancelFlow = usePaymentOrchestrator((s) => s.cancelFlow);
  const receiver = usePaymentDraftStore((s) => s.receiver);

  useEffect(() => {
    switch (phase) {
      case 'LOW_READY':
        router.replace('/pay/low-risk');
        break;
      case 'MEDIUM_WARNING':
        router.replace('/pay/medium-warning');
        break;
      case 'PURPOSE_RESULT':
        router.replace('/pay/purpose-result');
        break;
      case 'HIGH_INTERVENTION':
        router.replace('/pay/high-risk');
        break;
      case 'OFFLINE_LIMITED':
        router.replace('/pay/offline-review');
        break;
      case 'CANCELLED':
        router.replace('/pay/cancelled');
        break;
      default:
        break;
    }
  }, [phase, router]);

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <View style={styles.container}>
          {frozenDraft ? (
            <GlassSurface style={styles.draftPill}>
              <View style={styles.draftLeft}>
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

          <View style={styles.center}>
            <GlassSurface style={styles.card}>
              <View style={styles.ring}>
                <ActivityIndicator size="large" color={Colors.primary} style={styles.spinner} />
                <Pause size={20} color={Colors.primary} />
              </View>
              <Text style={styles.title}>Checking payment context...</Text>
              <Text style={styles.sub}>Assessing available signals</Text>
            </GlassSurface>
          </View>

          <GlassButton
            label="Cancel"
            variant="ghost"
            onPress={() => {
              cancelFlow('Cancelled while checking payment context');
              router.replace('/pay/cancelled');
            }}
          />
        </View>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { flex: 1, padding: Spacing.lg, justifyContent: 'space-between' },
  draftPill: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: Spacing.md, gap: Spacing.sm },
  draftLeft: { flex: 1, gap: 2 },
  name: { ...Typography.body, color: Colors.onSurface, fontWeight: '600' },
  vpa: { ...Typography.caption, color: Colors.textMuted },
  amount: { ...Typography.h2, color: Colors.onSurface },
  center: { flex: 1, justifyContent: 'center' },
  card: { alignItems: 'center', paddingVertical: Spacing.xxl, paddingHorizontal: Spacing.lg, gap: Spacing.md },
  ring: { width: 64, height: 64, alignItems: 'center', justifyContent: 'center' },
  spinner: { position: 'absolute', transform: [{ scale: 1.6 }] },
  title: { ...Typography.h2, color: Colors.onSurface, textAlign: 'center' },
  sub: { ...Typography.bodySmall, color: Colors.textMuted, textAlign: 'center' },
});
