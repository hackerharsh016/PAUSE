import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ShieldX } from 'lucide-react-native';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { GlassSurface } from '../../src/components/GlassSurface';
import { usePaymentOrchestrator } from '../../src/orchestrator/usePaymentOrchestrator';
import { Colors, Spacing, Typography } from '../../src/theme/tokens';

/** Screen 37 — Pre-launch rejection / unsupported provider (/pay/handoff-rejected). */
export default function HandoffRejectedScreen() {
  const router = useRouter();
  const reason = usePaymentOrchestrator((s) => s.rejectionReason);
  const resetOrchestrator = usePaymentOrchestrator((s) => s.resetOrchestrator);

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <View style={styles.content}>
          <View style={styles.center}>
            <GlassSurface variant="high" style={styles.card}>
              <ShieldX size={32} color={Colors.high} />
              <Text style={styles.title}>Could not open payment app</Text>
              <Text style={styles.body}>
                Confirmed pre-launch failure — no external app opened and no payment started.{' '}
                {reason ? `(${reason})` : ''}
              </Text>
            </GlassSurface>
          </View>
          <View style={styles.actions}>
            <GlassButton label="Choose another app" onPress={() => router.replace('/pay/provider')} />
            <GlassButton
              label="Back to home"
              variant="secondary"
              onPress={() => {
                resetOrchestrator();
                router.replace('/home');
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
  title: { ...Typography.h1, color: Colors.onSurface, textAlign: 'center' },
  body: { ...Typography.bodySmall, color: Colors.textSecondary, textAlign: 'center' },
  actions: { gap: Spacing.xs },
});
