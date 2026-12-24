import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AlertTriangle, ChevronRight, ShieldCheck } from 'lucide-react-native';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { GlassSurface } from '../../src/components/GlassSurface';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { formatPaiseInrDisplay } from '../../src/lib/formatInr';
import { getEvidenceCopy } from '../../src/orchestrator/evidenceCopy';
import { usePaymentOrchestrator } from '../../src/orchestrator/usePaymentOrchestrator';
import { usePaymentDraftStore } from '../../src/stores/paymentDraftStore';
import { Colors, Radii, Spacing, Typography } from '../../src/theme/tokens';

/** Screen 27 — High-risk intervention (/pay/high-risk). */
export default function HighRiskInterventionScreen() {
  const router = useRouter();
  const assessment = usePaymentOrchestrator((s) => s.assessment);
  const frozenDraft = usePaymentOrchestrator((s) => s.frozenDraft);
  const beginCoolingOff = usePaymentOrchestrator((s) => s.beginCoolingOff);
  const cancelFlow = usePaymentOrchestrator((s) => s.cancelFlow);
  const receiver = usePaymentDraftStore((s) => s.receiver);
  const provider = usePaymentDraftStore((s) => s.provider);
  const scorePct = Math.min(100, Math.max(0, assessment?.risk_score ?? 0));

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Safety review" />
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.badge}>
            <AlertTriangle size={14} color={Colors.high} />
            <Text style={styles.badgeText}>
              High risk · {assessment?.risk_score ?? '—'}/100 · {assessment?.mode === 'ONLINE_HYBRID' ? 'Hybrid ML' : assessment?.mode ?? 'Rules'}
            </Text>
          </View>

          <Text style={styles.title}>Pause before you pay</Text>
          <Text style={styles.sub}>No payment has been sent.</Text>

          <View style={styles.barTrack}>
            <View style={[styles.barFill, { width: `${scorePct}%` }]} />
          </View>

          {frozenDraft ? (
            <GlassSurface variant="high" style={styles.amountCard}>
              <View style={styles.amountTop}>
                <Text style={styles.amount}>{formatPaiseInrDisplay(frozenDraft.amountPaise)}</Text>
                <Text style={styles.via}>via {provider?.label ?? 'UPI app'}</Text>
              </View>
              <View style={styles.divider} />
              <View style={styles.receiverRow}>
                <View style={styles.recLeft}>
                  <Text style={styles.recName}>{receiver?.displayName || 'Payment receiver'}</Text>
                  <Text style={styles.recVpa}>{frozenDraft.receiverVpa}</Text>
                </View>
                <View style={styles.draftTag}>
                  <Text style={styles.draftTagText}>Draft</Text>
                </View>
              </View>
            </GlassSurface>
          ) : null}

          <View style={styles.sigHeader}>
            <Text style={styles.sigTitle}>Key signals</Text>
            <Pressable style={styles.allBtn} onPress={() => router.push('/pay/evidence')}>
              <Text style={styles.allText}>All signals</Text>
              <ChevronRight size={14} color={Colors.primary} />
            </Pressable>
          </View>

          <GlassSurface style={styles.sigCard}>
            {(assessment?.evidence ?? []).slice(0, 3).map((ev) => {
              const copy = getEvidenceCopy(ev.code);
              return (
                <View key={ev.code} style={styles.sigRow}>
                  <Text style={styles.sigLabel}>{copy.title}</Text>
                  <Text style={styles.sigSource}>{ev.type}</Text>
                </View>
              );
            })}
          </GlassSurface>

          <View style={styles.actions}>
            <GlassButton
              label="Cancel payment request"
              onPress={() => {
                cancelFlow('Cancelled at high-risk intervention');
                router.replace('/pay/cancelled');
              }}
            />
            <GlassButton
              label="Start safety review"
              variant="secondary"
              onPress={() => {
                beginCoolingOff();
                const nextPhase = usePaymentOrchestrator.getState().phase;
                router.replace(nextPhase === 'FINAL_REVIEW' ? '/pay/final-review' : '/pay/cooling-off');
              }}
            />
          </View>

          <View style={styles.footerRow}>
            <ShieldCheck size={14} color={Colors.textMuted} />
            <Text style={styles.footerText}>
              PAUSE Intelligence · Score is a risk indicator, not fraud probability.
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: Spacing.lg, gap: Spacing.md, flexGrow: 1 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: Colors.highSurface, paddingHorizontal: Spacing.md, paddingVertical: 6, borderRadius: Radii.pill },
  badgeText: { ...Typography.label, color: Colors.high },
  title: { ...Typography.h1, color: Colors.onSurface },
  sub: { ...Typography.bodySmall, color: Colors.textSecondary },
  barTrack: { height: 6, borderRadius: 3, backgroundColor: Colors.surfaceRaised, overflow: 'hidden' },
  barFill: { height: 6, borderRadius: 3, backgroundColor: Colors.high },
  amountCard: { padding: Spacing.lg, gap: Spacing.sm },
  amountTop: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: Spacing.sm },
  amount: { ...Typography.display, color: Colors.onSurface, fontSize: 34 },
  via: { ...Typography.caption, color: Colors.textSecondary },
  divider: { height: 1, backgroundColor: Colors.glassBorder },
  receiverRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  recLeft: { flex: 1, gap: 2 },
  recName: { ...Typography.body, color: Colors.onSurface, fontWeight: '600' },
  recVpa: { ...Typography.caption, color: Colors.textMuted },
  draftTag: { borderWidth: 1, borderColor: Colors.outline, borderRadius: Radii.pill, paddingHorizontal: Spacing.sm, paddingVertical: 2 },
  draftTagText: { ...Typography.caption, color: Colors.textSecondary },
  sigHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sigTitle: { ...Typography.label, color: Colors.textSecondary },
  allBtn: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  allText: { ...Typography.label, color: Colors.primary },
  sigCard: { padding: Spacing.md, gap: Spacing.sm },
  sigRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm },
  sigLabel: { ...Typography.bodySmall, color: Colors.onSurface, flex: 1 },
  sigSource: { ...Typography.caption, color: Colors.textMuted },
  actions: { marginTop: 'auto', gap: Spacing.xs },
  footerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  footerText: { ...Typography.caption, color: Colors.textMuted, flexShrink: 1, textAlign: 'center' },
});
