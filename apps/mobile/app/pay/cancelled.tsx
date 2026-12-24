import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { XCircle } from 'lucide-react-native';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { GlassSurface } from '../../src/components/GlassSurface';
import { usePaymentOrchestrator } from '../../src/orchestrator/usePaymentOrchestrator';
import { usePaymentDraftStore } from '../../src/stores/paymentDraftStore';
import { Colors, Spacing, Typography } from '../../src/theme/tokens';

/** Screen 33 — Payment request cancelled (/pay/cancelled). */
export default function PaymentCancelledScreen() {
  const router = useRouter();
  const detail = usePaymentOrchestrator((s) => s.outcomeDetail);
  const resetOrchestrator = usePaymentOrchestrator((s) => s.resetOrchestrator);
  const resetDraft = usePaymentDraftStore((s) => s.resetDraft);

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <View style={styles.content}>
          <View style={styles.center}>
            <GlassSurface style={styles.card}>
              <XCircle size={32} color={Colors.primary} />
              <Text style={styles.title}>Request cancelled</Text>
              <Text style={styles.body}>
                {detail ?? 'No UPI app was opened and no payment was initiated.'}
              </Text>
            </GlassSurface>
          </View>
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
  content: { flex: 1, padding: Spacing.lg, justifyContent: 'space-between' },
  center: { flex: 1, justifyContent: 'center' },
  card: { alignItems: 'center', padding: Spacing.xl, gap: Spacing.sm },
  title: { ...Typography.h1, color: Colors.onSurface },
  body: { ...Typography.bodySmall, color: Colors.textSecondary, textAlign: 'center' },
  actions: { gap: Spacing.xs },
});
