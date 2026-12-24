import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AlertTriangle } from 'lucide-react-native';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { GlassSurface } from '../../src/components/GlassSurface';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { getEvidenceCopy } from '../../src/orchestrator/evidenceCopy';
import { usePaymentOrchestrator } from '../../src/orchestrator/usePaymentOrchestrator';
import { Colors, Radii, Spacing, Typography } from '../../src/theme/tokens';

/** Screen 24 — Medium risk warning (/pay/medium-warning). */
export default function MediumWarningScreen() {
  const router = useRouter();
  const assessment = usePaymentOrchestrator((s) => s.assessment);
  const dispatch = usePaymentOrchestrator((s) => s.dispatch);
  const cancelFlow = usePaymentOrchestrator((s) => s.cancelFlow);

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Quick safety check" />
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.badge}>
            <AlertTriangle size={14} color={Colors.medium} />
            <Text style={styles.badgeText}>
              Medium risk · {assessment?.risk_score ?? '—'}/100 · {assessment?.mode === 'ONLINE_HYBRID' ? 'Hybrid ML' : assessment?.mode ?? 'Rules'}
            </Text>
          </View>

          <Text style={styles.title}>Double-check before continuing</Text>
          <Text style={styles.sub}>
            A few unusual signals showed up for this request. Answering one quick question helps
            PAUSE refine the check — it is not proof of fraud.
          </Text>

          <GlassSurface variant="medium" style={styles.list}>
            {(assessment?.evidence ?? []).slice(0, 4).map((ev) => {
              const copy = getEvidenceCopy(ev.code);
              return (
                <View key={ev.code} style={styles.row}>
                  <Text style={styles.evTitle}>{copy.title}</Text>
                  <Text style={styles.evDetail}>{ev.type} · {ev.source}</Text>
                </View>
              );
            })}
          </GlassSurface>

          <View style={styles.actions}>
            <GlassButton
              label="Answer quick question"
              onPress={() => {
                dispatch({ type: 'OPEN_PURPOSE_QUESTION' });
                router.push('/pay/purpose');
              }}
            />
            <GlassButton label="View all signals" variant="secondary" onPress={() => router.push('/pay/evidence')} />
            <GlassButton
              label="Cancel payment request"
              variant="ghost"
              onPress={() => {
                cancelFlow('Cancelled at medium-risk warning');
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
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: Colors.mediumSurface, paddingHorizontal: Spacing.md, paddingVertical: 6, borderRadius: Radii.pill },
  badgeText: { ...Typography.label, color: Colors.medium },
  title: { ...Typography.h1, color: Colors.onSurface },
  sub: { ...Typography.bodySmall, color: Colors.textSecondary },
  list: { padding: Spacing.md, gap: Spacing.sm },
  row: { gap: 2, borderBottomWidth: 1, borderBottomColor: Colors.glassBorder, paddingBottom: Spacing.xs },
  evTitle: { ...Typography.bodySmall, color: Colors.onSurface, fontWeight: '600' },
  evDetail: { ...Typography.caption, color: Colors.textMuted },
  actions: { marginTop: 'auto', gap: Spacing.xs },
});
