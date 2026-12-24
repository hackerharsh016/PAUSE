import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WifiOff, CheckCircle2, AlertTriangle } from 'lucide-react-native';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { GlassSurface } from '../../src/components/GlassSurface';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { usePaymentOrchestrator } from '../../src/orchestrator/usePaymentOrchestrator';
import { Colors, Radii, Spacing, Typography } from '../../src/theme/tokens';

/**
 * Screen 34 — Risk check incomplete / offline fallback (/pay/offline-review).
 * Missing checks NEVER mean safe; user must explicitly retry, acknowledge, or cancel.
 */
export default function OfflineReviewScreen() {
  const router = useRouter();
  const assessment = usePaymentOrchestrator((s) => s.assessment);
  const frozenDraft = usePaymentOrchestrator((s) => s.frozenDraft);
  const fallbackReason = usePaymentOrchestrator((s) => s.fallbackReason);
  const offlineAcknowledged = usePaymentOrchestrator((s) => s.offlineAcknowledged);
  const startAssessment = usePaymentOrchestrator((s) => s.startAssessment);
  const dispatch = usePaymentOrchestrator((s) => s.dispatch);
  const cancelFlow = usePaymentOrchestrator((s) => s.cancelFlow);

  const isAuthMissing =
    fallbackReason === 'signed_out_local_only' ||
    Boolean(fallbackReason?.includes('HTTP 401')) ||
    Boolean(fallbackReason?.includes('UNAUTHENTICATED')) ||
    Boolean(fallbackReason?.includes('TOKEN_EXPIRED')) ||
    Boolean(fallbackReason?.includes('INVALID_TOKEN')) ||
    Boolean(fallbackReason?.includes('UNSUPPORTED_ALGORITHM')) ||
    Boolean(fallbackReason?.toLowerCase().includes('sign-in'));

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Risk check" />
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.banner}>
            <WifiOff size={14} color={Colors.medium} />
            <Text style={styles.bannerText}>
              {isAuthMissing
                ? 'Local-only session — sign in for Cloud Hybrid ML'
                : assessment?.mode === 'OFFLINE_RULES'
                  ? 'Offline rules mode — online check unavailable'
                  : 'Limited context — missing checks'}
            </Text>
          </View>

          <GlassSurface variant="medium" style={styles.heroCard}>
            <Text style={styles.title}>
              {isAuthMissing ? 'Sign in for Cloud Hybrid ML' : "Some checks couldn't run"}
            </Text>
            <Text style={styles.body}>
              {isAuthMissing
                ? 'On-device rules ran because no active PAUSE account session is signed in. Sign in or create a PAUSE account to score with the cloud Hybrid ML model.'
                : `On-device rules ran using available signals only (${fallbackReason ?? 'limited_context'}). Missing checks do NOT mean this payment is safe.`}
            </Text>
          </GlassSurface>

          <GlassSurface style={styles.list}>
            {(assessment?.unavailable_checks ?? []).slice(0, 4).map((code) => (
              <View key={code} style={styles.row}>
                <AlertTriangle size={16} color={Colors.medium} />
                <Text style={styles.rowText}>{code.replace(/_/g, ' ')} — unavailable</Text>
              </View>
            ))}
            <View style={styles.row}>
              <CheckCircle2 size={16} color={Colors.low} />
              <Text style={styles.rowText}>Amount &amp; local rules — checked on device</Text>
            </View>
          </GlassSurface>

          <View style={styles.actions}>
            {isAuthMissing ? (
              <GlassButton
                label="Sign in / Create PAUSE account"
                onPress={() => router.push('/auth/sign-in')}
              />
            ) : (
              <GlassButton
                label="Retry online check"
                onPress={() => {
                  if (!frozenDraft) return;
                  void startAssessment(frozenDraft);
                  router.replace('/pay/assessing');
                }}
              />
            )}
            {!offlineAcknowledged ? (
              <GlassButton
                label="Review available checks & unlock"
                variant="secondary"
                onPress={() => dispatch({ type: 'ACKNOWLEDGE_OFFLINE' })}
              />
            ) : (
              <GlassButton
                label="Continue with limited check"
                variant="secondary"
                onPress={() => router.replace('/pay/handoff')}
              />
            )}
            <GlassButton
              label="Cancel request"
              variant="ghost"
              onPress={() => {
                cancelFlow('Cancelled after incomplete/offline check');
                router.replace('/pay/cancelled');
              }}
            />
          </View>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: Spacing.lg, gap: Spacing.md, flexGrow: 1 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: Colors.mediumSurface, paddingHorizontal: Spacing.md, paddingVertical: Spacing.xs, borderRadius: Radii.pill },
  bannerText: { ...Typography.caption, color: Colors.medium, flex: 1 },
  heroCard: { padding: Spacing.lg, gap: Spacing.xs },
  title: { ...Typography.h1, color: Colors.onSurface },
  body: { ...Typography.bodySmall, color: Colors.textSecondary },
  list: { padding: Spacing.md, gap: Spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  rowText: { ...Typography.caption, color: Colors.textSecondary, flex: 1 },
  actions: { marginTop: 'auto', gap: Spacing.xs },
});
