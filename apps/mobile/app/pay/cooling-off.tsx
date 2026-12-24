import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Hourglass, PhoneOff, Users } from 'lucide-react-native';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { GlassSurface } from '../../src/components/GlassSurface';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { formatPaiseInrDisplay } from '../../src/lib/formatInr';
import { evaluateCooldown, formatCountdownMmSs, systemClock } from '../../src/orchestrator/clock';
import { usePaymentOrchestrator } from '../../src/orchestrator/usePaymentOrchestrator';
import { usePaymentDraftStore } from '../../src/stores/paymentDraftStore';
import { Colors, Radii, Spacing, Typography } from '../../src/theme/tokens';

/**
 * Screen 29 — Cooling-off countdown (/pay/cooling-off).
 * Persisted monotonic + UTC deadline; never shortens on clock rollback; expiry unlocks final review (never auto-launches).
 */
export default function CoolingOffScreen() {
  const router = useRouter();
  const cooldown = usePaymentOrchestrator((s) => s.cooldown);
  const frozenDraft = usePaymentOrchestrator((s) => s.frozenDraft);
  const isOfflineFallback = usePaymentOrchestrator((s) => s.isOfflineFallback);
  const guardianStatus = usePaymentOrchestrator((s) => s.guardianStatus);
  const tickCooldown = usePaymentOrchestrator((s) => s.tickCooldown);
  const dispatch = usePaymentOrchestrator((s) => s.dispatch);
  const cancelFlow = usePaymentOrchestrator((s) => s.cancelFlow);
  const requestGuardianInfo = usePaymentOrchestrator((s) => s.requestGuardianInfo);
  const receiver = usePaymentDraftStore((s) => s.receiver);

  const [remaining, setRemaining] = useState<number>(cooldown?.durationSeconds ?? 300);
  const [uncertain, setUncertain] = useState<boolean>(Boolean(cooldown?.clockUncertain));

  useEffect(() => {
    const update = () => {
      if (!cooldown) return;
      tickCooldown();
      const res = evaluateCooldown(
        cooldown,
        systemClock.nowUtcMs(),
        systemClock.monotonicMs(),
        systemClock.bootId(),
      );
      setRemaining(res.remainingSeconds);
      setUncertain(res.status === 'CLOCK_UNCERTAIN');
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [cooldown, tickCooldown]);

  const unlocked = Boolean(cooldown?.completed || uncertain || remaining <= 0);

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Cooling-off" />
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.pill}>
            <Hourglass size={14} color={Colors.primary} />
            <Text style={styles.pillText}>
              {uncertain ? 'Time uncertain — review required' : unlocked ? 'Review unlocked' : 'Paused before handoff'}
            </Text>
          </View>

          <Text style={styles.timer}>{uncertain ? '--:--' : formatCountdownMmSs(remaining)}</Text>
          <Text style={styles.title}>A moment to verify</Text>
          <Text style={styles.sub}>PAUSE has not opened the UPI app.</Text>

          {frozenDraft ? (
            <GlassSurface style={styles.card}>
              <View style={styles.rowBetween}>
                <View style={styles.recLeft}>
                  <Text style={styles.name}>{receiver?.displayName || 'Payment receiver'}</Text>
                  <Text style={styles.vpa}>{frozenDraft.receiverVpa}</Text>
                </View>
                <Text style={styles.amount}>{formatPaiseInrDisplay(frozenDraft.amountPaise)}</Text>
              </View>
              <View style={styles.divider} />
              <View style={styles.guardRow}>
                <Users size={16} color={Colors.textSecondary} />
                <Text style={styles.guardText}>
                  {guardianStatus?.message ??
                    (isOfflineFallback
                      ? 'Offline mode: server guardian alerts are unavailable.'
                      : 'Check guardian status to view advisory alert delivery.')}
                </Text>
              </View>
            </GlassSurface>
          ) : null}

          <GlassSurface style={styles.adviceCard}>
            <PhoneOff size={18} color={Colors.medium} />
            <View style={styles.adviceCopy}>
              <Text style={styles.adviceTitle}>End the call and verify independently</Text>
              <Text style={styles.adviceBody}>
                Call the person or organisation on a known number before continuing. This is not a
                hold on bank funds.
              </Text>
            </View>
          </GlassSurface>

          <View style={styles.actions}>
            <GlassButton
              label="Cancel request"
              onPress={() => {
                cancelFlow('Cancelled during cooling-off');
                router.replace('/pay/cancelled');
              }}
            />
            <GlassButton
              label={
                unlocked
                  ? 'Open final safety review'
                  : `Continue in ${formatCountdownMmSs(remaining)}`
              }
              variant="secondary"
              disabled={!unlocked}
              onPress={() => {
                dispatch({ type: 'OPEN_FINAL_REVIEW' });
                router.replace('/pay/final-review');
              }}
            />
            <GlassButton
              label="Check guardian status"
              variant="ghost"
              onPress={() => {
                void requestGuardianInfo();
                router.push('/pay/guardian-pending');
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
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'center', backgroundColor: Colors.surfaceRaised, paddingHorizontal: Spacing.md, paddingVertical: 6, borderRadius: Radii.pill },
  pillText: { ...Typography.caption, color: Colors.textSecondary },
  timer: { ...Typography.amount, fontSize: 56, color: Colors.onSurface, textAlign: 'center', marginTop: Spacing.xs },
  title: { ...Typography.h1, color: Colors.onSurface, textAlign: 'center' },
  sub: { ...Typography.bodySmall, color: Colors.textMuted, textAlign: 'center' },
  card: { padding: Spacing.md, gap: Spacing.sm },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm },
  recLeft: { flex: 1, gap: 2 },
  name: { ...Typography.body, color: Colors.onSurface, fontWeight: '600' },
  vpa: { ...Typography.caption, color: Colors.textMuted },
  amount: { ...Typography.h2, color: Colors.onSurface },
  divider: { height: 1, backgroundColor: Colors.glassBorder },
  guardRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  guardText: { ...Typography.caption, color: Colors.textSecondary, flex: 1 },
  adviceCard: { flexDirection: 'row', gap: Spacing.sm, padding: Spacing.md, alignItems: 'flex-start' },
  adviceCopy: { flex: 1, gap: 2 },
  adviceTitle: { ...Typography.bodySmall, color: Colors.onSurface, fontWeight: '600' },
  adviceBody: { ...Typography.caption, color: Colors.textSecondary },
  actions: { marginTop: 'auto', gap: Spacing.xs },
});
