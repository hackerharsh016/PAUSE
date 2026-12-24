import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ShieldAlert } from 'lucide-react-native';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { GlassSurface } from '../../src/components/GlassSurface';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { usePaymentOrchestrator } from '../../src/orchestrator/usePaymentOrchestrator';
import { Colors, Spacing, Typography } from '../../src/theme/tokens';

/**
 * Screen 31 — Guardian advises stopping (/pay/guardian-advice).
 * Typed interface surface wired to Task 08 cloud guardian response.
 */
export default function GuardianAdviceScreen() {
  const router = useRouter();
  const guardianStatus = usePaymentOrchestrator((s) => s.guardianStatus);
  const cancelFlow = usePaymentOrchestrator((s) => s.cancelFlow);

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Guardian advice" />
        <View style={styles.content}>
          <GlassSurface variant="high" style={styles.card}>
            <ShieldAlert size={28} color={Colors.high} />
            <Text style={styles.title}>
              {guardianStatus?.available ? 'Your guardian advises stopping' : 'No guardian response yet'}
            </Text>
            <Text style={styles.body}>
              {guardianStatus?.message ??
                'Live guardian advice arrives when you are signed in with an active guardian. Guardians only advise — they never authorise bank transfers.'}
            </Text>
          </GlassSurface>
          <View style={styles.actions}>
            <GlassButton
              label="Cancel payment request"
              onPress={() => {
                cancelFlow('Cancelled after reviewing guardian advice');
                router.replace('/pay/cancelled');
              }}
            />
            <GlassButton label="Back to review" variant="secondary" onPress={() => router.back()} />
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
  actions: { gap: Spacing.xs },
});
