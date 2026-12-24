import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Users } from 'lucide-react-native';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { GlassSurface } from '../../src/components/GlassSurface';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { usePaymentOrchestrator } from '../../src/orchestrator/usePaymentOrchestrator';
import { Colors, Radii, Spacing, Typography } from '../../src/theme/tokens';

/**
 * Screen 30 — Guardian review pending (/pay/guardian-pending).
 * Honestly reports Task 08 cloud dispatch unavailability — NEVER fakes an alert sent.
 */
export default function GuardianPendingScreen() {
  const router = useRouter();
  const guardianStatus = usePaymentOrchestrator((s) => s.guardianStatus);
  const requestGuardianInfo = usePaymentOrchestrator((s) => s.requestGuardianInfo);
  const cancelFlow = usePaymentOrchestrator((s) => s.cancelFlow);

  useEffect(() => {
    void requestGuardianInfo();
  }, [requestGuardianInfo]);

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Guardian review" />
        <View style={styles.content}>
          <GlassSurface style={styles.card}>
            <View style={styles.row}>
              <Users size={22} color={Colors.medium} />
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{guardianStatus?.status ?? 'SERVICE_UNAVAILABLE'}</Text>
              </View>
            </View>
            <Text style={styles.title}>
              {guardianStatus?.available ? 'Waiting for guardian advice' : 'Cloud guardian push not configured'}
            </Text>
            <Text style={styles.body}>
              {guardianStatus?.message ??
                'Cloud push credentials are not configured on this build. No notification has been sent. You remain in full control of this request.'}
            </Text>
          </GlassSurface>

          <GlassSurface style={styles.infoCard}>
            <Text style={styles.infoText}>
              No response never assumes approval. Guardians only share advice and can never
              authorise funds.
            </Text>
          </GlassSurface>

          <View style={styles.actions}>
            <GlassButton
              label="Cancel request"
              onPress={() => {
                cancelFlow('Cancelled from guardian review');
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
  content: { flex: 1, padding: Spacing.lg, gap: Spacing.md },
  card: { padding: Spacing.lg, gap: Spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  badge: { backgroundColor: Colors.mediumSurface, paddingHorizontal: Spacing.sm, paddingVertical: 4, borderRadius: Radii.pill },
  badgeText: { ...Typography.caption, color: Colors.medium, fontWeight: '600' },
  title: { ...Typography.h2, color: Colors.onSurface },
  body: { ...Typography.bodySmall, color: Colors.textSecondary },
  infoCard: { padding: Spacing.md },
  infoText: { ...Typography.caption, color: Colors.textMuted },
  actions: { marginTop: 'auto', gap: Spacing.xs },
});
