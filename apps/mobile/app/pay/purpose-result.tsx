import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AlertTriangle, CheckCircle2 } from 'lucide-react-native';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { GlassSurface } from '../../src/components/GlassSurface';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { usePaymentOrchestrator } from '../../src/orchestrator/usePaymentOrchestrator';
import { Colors, Spacing, Typography } from '../../src/theme/tokens';

/** Screen 26 — Purpose verification result (/pay/purpose-result). */
export default function PurposeResultScreen() {
  const router = useRouter();
  const assessment = usePaymentOrchestrator((s) => s.assessment);
  const selectedPurpose = usePaymentOrchestrator((s) => s.selectedPurpose);
  const mediumAcknowledged = usePaymentOrchestrator((s) => s.mediumAcknowledged);
  const dispatch = usePaymentOrchestrator((s) => s.dispatch);
  const cancelFlow = usePaymentOrchestrator((s) => s.cancelFlow);

  const isLow = assessment?.risk_level === 'LOW';

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Updated check" />
        <View style={styles.content}>
          <GlassSurface variant={isLow ? 'low' : 'medium'} style={styles.card}>
            {isLow ? (
              <CheckCircle2 size={28} color={Colors.low} />
            ) : (
              <AlertTriangle size={28} color={Colors.medium} />
            )}
            <Text style={styles.title}>
              {isLow ? 'Risk remains low after review' : 'Caution signals still present'}
            </Text>
            <Text style={styles.body}>
              Purpose recorded: {selectedPurpose ?? 'unknown'}. Score:{' '}
              {assessment?.risk_score ?? '—'}/100 ({assessment?.mode ?? 'OFFLINE_RULES'}). Scores
              are indicators, not fraud probabilities.
            </Text>
          </GlassSurface>

          <View style={styles.footer}>
            {!isLow && !mediumAcknowledged ? (
              <GlassButton
                label="I understand — unlock continue"
                variant="secondary"
                onPress={() => dispatch({ type: 'ACKNOWLEDGE_MEDIUM' })}
              />
            ) : (
              <GlassButton
                label="Continue to payment app"
                onPress={() => router.replace('/pay/handoff')}
              />
            )}
            <GlassButton
              label="Cancel payment request"
              variant="ghost"
              onPress={() => {
                cancelFlow('Cancelled after purpose check');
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
  content: { flex: 1, padding: Spacing.lg, justifyContent: 'space-between', gap: Spacing.md },
  card: { padding: Spacing.xl, alignItems: 'center', gap: Spacing.sm },
  title: { ...Typography.h2, color: Colors.onSurface, textAlign: 'center' },
  body: { ...Typography.bodySmall, color: Colors.textSecondary, textAlign: 'center' },
  footer: { gap: Spacing.xs },
});
