import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowUpRight } from 'lucide-react-native';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { GlassSurface } from '../../src/components/GlassSurface';
import { formatPaiseInrDisplay } from '../../src/lib/formatInr';
import { usePaymentOrchestrator } from '../../src/orchestrator/usePaymentOrchestrator';
import { usePaymentDraftStore } from '../../src/stores/paymentDraftStore';
import { Colors, Spacing, Typography } from '../../src/theme/tokens';

/**
 * Screen 35 — Secure handoff transition (/pay/handoff).
 * Invokes orchestrator `executeHandoff()` exactly once via ref guard.
 * Never retries automatically or switches providers.
 */
export default function SecureHandoffTransitionScreen() {
  const router = useRouter();
  const phase = usePaymentOrchestrator((s) => s.phase);
  const frozenDraft = usePaymentOrchestrator((s) => s.frozenDraft);
  const executeHandoff = usePaymentOrchestrator((s) => s.executeHandoff);
  const cancelFlow = usePaymentOrchestrator((s) => s.cancelFlow);
  const provider = usePaymentDraftStore((s) => s.provider);
  const invokedRef = useRef(false);

  useEffect(() => {
    if (!invokedRef.current) {
      invokedRef.current = true;
      void executeHandoff({ ownerConfirmedLive: false }); // Live P2P stays dry-run until physical-device proof
    }
  }, [executeHandoff]);

  useEffect(() => {
    switch (phase) {
      case 'HANDOFF_DEMO':
        router.replace('/pay/demo-gpay');
        break;
      case 'PRE_LAUNCH_REJECTED':
        router.replace('/pay/handoff-rejected');
        break;
      case 'OUTCOME_PROVIDER_SUCCESS_UNVERIFIED':
      case 'OUTCOME_DEMO_COMPLETED':
        router.replace('/pay/outcome-success');
        break;
      case 'OUTCOME_UNKNOWN':
      case 'OUTCOME_FAILED':
      case 'OUTCOME_CANCELLED':
        router.replace('/pay/outcome-unknown');
        break;
      default:
        break;
    }
  }, [phase, router]);

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <View style={styles.container}>
          <View style={styles.center}>
            <GlassSurface style={styles.card}>
              <View style={styles.iconWrap}>
                <ActivityIndicator size="small" color={Colors.primary} />
                <ArrowUpRight size={20} color={Colors.primary} />
              </View>
              <Text style={styles.title}>Preparing handoff...</Text>
              <Text style={styles.body}>
                {provider?.isDemoAdapter
                  ? 'Opening illustrative demo preview (no real app or funds).'
                  : `Validating ${provider?.label ?? 'UPI app'} before handoff. Stop before PIN.`}
              </Text>
              {frozenDraft ? (
                <Text style={styles.amount}>{formatPaiseInrDisplay(frozenDraft.amountPaise)}</Text>
              ) : null}
            </GlassSurface>
          </View>
          <GlassButton
            label="Cancel"
            variant="ghost"
            onPress={() => {
              cancelFlow('Cancelled during handoff transition');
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
  center: { flex: 1, justifyContent: 'center' },
  card: { alignItems: 'center', padding: Spacing.xl, gap: Spacing.md },
  iconWrap: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  title: { ...Typography.h2, color: Colors.onSurface },
  body: { ...Typography.bodySmall, color: Colors.textSecondary, textAlign: 'center' },
  amount: { ...Typography.h1, color: Colors.primary },
});
