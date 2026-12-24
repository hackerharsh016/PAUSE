import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Info } from 'lucide-react-native';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassSurface } from '../../src/components/GlassSurface';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { getEvidenceCopy } from '../../src/orchestrator/evidenceCopy';
import { usePaymentOrchestrator } from '../../src/orchestrator/usePaymentOrchestrator';
import { Colors, Radii, Spacing, Typography } from '../../src/theme/tokens';

/** Screen 28 — Risk evidence panel (/pay/evidence). Strictly OBSERVED / DERIVED / UNAVAILABLE. */
export default function RiskEvidenceScreen() {
  const assessment = usePaymentOrchestrator((s) => s.assessment);
  const evidence = assessment?.evidence ?? [];
  const observed = evidence.filter((e) => e.type === 'OBSERVED');
  const derived = evidence.filter((e) => e.type === 'DERIVED');
  const unavailable = assessment?.unavailable_checks ?? [];

  const tone =
    assessment?.risk_level === 'HIGH'
      ? Colors.high
      : assessment?.risk_level === 'MEDIUM'
        ? Colors.medium
        : Colors.low;

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Why PAUSE flagged this" />
        <ScrollView contentContainerStyle={styles.content}>
          <GlassSurface style={styles.metaCard}>
            <View style={[styles.badge, { borderColor: tone }]}>
              <Text style={[styles.badgeText, { color: tone }]}>
                {assessment?.risk_level ?? 'INCOMPLETE'} · {assessment?.risk_score ?? '—'}/100
              </Text>
            </View>
            <View style={styles.metaRight}>
              <Text style={styles.metaText}>Mode: {assessment?.mode ?? 'OFFLINE_RULES'}</Text>
              <Text style={styles.metaText}>
                Model: {assessment?.model_version ?? 'none'} · Policy: {assessment?.policy_version ?? '—'}
              </Text>
            </View>
          </GlassSurface>

          <Text style={styles.secTitle}>Observed evidence ({observed.length})</Text>
          <GlassSurface style={styles.group}>
            {observed.length === 0 ? (
              <Text style={styles.empty}>No observed warning signals recorded.</Text>
            ) : (
              observed.map((ev) => {
                const copy = getEvidenceCopy(ev.code);
                return (
                  <View key={`${ev.code}-${ev.source}`} style={styles.item}>
                    <Text style={styles.itemTitle}>{copy.title}</Text>
                    <Text style={styles.itemMeta}>Source: {ev.source}</Text>
                    <Text style={styles.itemBody}>{copy.detail}</Text>
                  </View>
                );
              })
            )}
          </GlassSurface>

          <Text style={styles.secTitle}>Derived indicators ({derived.length})</Text>
          <GlassSurface style={styles.group}>
            {derived.length === 0 ? (
              <Text style={styles.empty}>No derived warning indicators recorded.</Text>
            ) : (
              derived.map((ev) => {
                const copy = getEvidenceCopy(ev.code);
                return (
                  <View key={`${ev.code}-${ev.source}`} style={styles.item}>
                    <Text style={styles.itemTitle}>{copy.title}</Text>
                    <Text style={styles.itemMeta}>Source: {ev.source}</Text>
                    <Text style={styles.itemBody}>{copy.detail}</Text>
                  </View>
                );
              })
            )}
          </GlassSurface>

          <Text style={styles.secTitle}>Unavailable checks ({unavailable.length})</Text>
          <GlassSurface style={styles.group}>
            {unavailable.length === 0 ? (
              <Text style={styles.empty}>All applicable optional signals were available.</Text>
            ) : (
              unavailable.map((code) => (
                <View key={code} style={styles.item}>
                  <Text style={styles.itemTitle}>{code.replace(/_/g, ' ')}</Text>
                  <Text style={styles.itemMeta}>Unavailable — missing does NOT mean safe</Text>
                </View>
              ))
            )}
          </GlassSurface>

          <GlassSurface style={styles.disclaimer}>
            <Info size={16} color={Colors.primary} />
            <Text style={styles.disclaimerText}>
              Risk score is an indicator derived from available checks, NOT a fraud probability or
              bank verification. Verify the receiver independently before paying.
            </Text>
          </GlassSurface>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.xxl },
  metaCard: { padding: Spacing.md, gap: Spacing.xs },
  badge: { alignSelf: 'flex-start', borderWidth: 1, borderRadius: Radii.pill, paddingHorizontal: Spacing.md, paddingVertical: 4 },
  badgeText: { ...Typography.label },
  metaRight: { gap: 2 },
  metaText: { ...Typography.caption, color: Colors.textSecondary },
  secTitle: { ...Typography.label, color: Colors.textSecondary, marginTop: Spacing.xs },
  group: { padding: Spacing.md, gap: Spacing.sm },
  item: { gap: 2, borderBottomWidth: 1, borderBottomColor: Colors.glassBorder, paddingBottom: Spacing.xs },
  itemTitle: { ...Typography.bodySmall, color: Colors.onSurface, fontWeight: '600' },
  itemMeta: { ...Typography.caption, color: Colors.primary },
  itemBody: { ...Typography.caption, color: Colors.textMuted },
  empty: { ...Typography.caption, color: Colors.textMuted },
  disclaimer: { flexDirection: 'row', gap: Spacing.sm, padding: Spacing.md, alignItems: 'flex-start' },
  disclaimerText: { ...Typography.caption, color: Colors.textSecondary, flex: 1 },
});
