import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassSurface } from '../../src/components/GlassSurface';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { StateView } from '../../src/components/StateView';
import { formatPaiseInrDisplay } from '../../src/lib/formatInr';
import { getOutcomeLabel } from '../../src/orchestrator/evidenceCopy';
import { useRequestHistoryStore } from '../../src/orchestrator/historyStore';
import { Colors, Spacing, Typography } from '../../src/theme/tokens';

/**
 * Screen 41 — Payment request details (/activity/[id]).
 * Displays masked receiver, revision, evidence codes & unverified outcome — NEVER raw URI.
 */
export default function PaymentRequestDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const record = useRequestHistoryStore((s) => (id ? s.getById(id) : null));

  if (!record) {
    return (
      <AppBackground>
        <SafeAreaView style={styles.safe}>
          <ScreenHeader title="Request details" />
          <View style={styles.emptyWrap}>
            <StateView
              title="Request not found"
              body="This local PAUSE request entry is no longer available."
              primaryLabel="Back to activity"
              onPrimary={() => router.replace('/activity')}
            />
          </View>
        </SafeAreaView>
      </AppBackground>
    );
  }

  const outcome = getOutcomeLabel(record.outcome);

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Request details" />
        <ScrollView contentContainerStyle={styles.content}>
          <GlassSurface style={styles.card}>
            <Text style={styles.amount}>{formatPaiseInrDisplay(record.amountPaise)}</Text>
            <Text style={styles.receiver}>{record.receiverLabel}</Text>
            <Text style={styles.masked}>{record.receiverMasked}</Text>
            <Text style={styles.outcome}>{outcome.label}</Text>
            {record.isDemo ? (
              <Text style={styles.demoTag}>Demo fixture — excluded from baseline</Text>
            ) : null}
          </GlassSurface>

          <GlassSurface style={styles.card}>
            <Row k="Revision" v={`#${record.revision}`} />
            <Row k="Settlement" v="Unverified (check UPI app)" />
            <Row k="Provider" v={record.providerLabel} />
            <Row k="Risk mode" v={record.riskMode ?? '—'} />
            <Row k="Risk indicator" v={record.riskScore !== null ? `${record.riskScore}/100` : '—'} />
            <Row k="Model / Policy" v={`${record.modelVersion ?? 'none'} / ${record.policyVersion ?? '—'}`} />
            <Row k="Created" v={record.createdAt} />
          </GlassSurface>

          <GlassSurface style={styles.card}>
            <Text style={styles.secTitle}>Evidence codes</Text>
            <Text style={styles.body}>
              {record.evidenceCodes.length > 0 ? record.evidenceCodes.join(', ') : 'None triggered'}
            </Text>
            <Text style={styles.secTitle}>Unavailable checks</Text>
            <Text style={styles.body}>
              {record.unavailableChecks.length > 0 ? record.unavailableChecks.join(', ') : 'None'}
            </Text>
          </GlassSurface>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowK}>{k}</Text>
      <Text style={styles.rowV}>{v}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  emptyWrap: { flex: 1, justifyContent: 'center', padding: Spacing.lg },
  content: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.xxl },
  card: { padding: Spacing.md, gap: Spacing.xs },
  amount: { ...Typography.amount, color: Colors.onSurface, fontSize: 36 },
  receiver: { ...Typography.h2, color: Colors.onSurface },
  masked: { ...Typography.caption, color: Colors.textMuted },
  outcome: { ...Typography.bodySmall, color: Colors.primary, fontWeight: '600', marginTop: 4 },
  demoTag: { ...Typography.caption, color: Colors.medium },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.sm, borderBottomWidth: 1, borderBottomColor: Colors.glassBorder, paddingVertical: 6 },
  rowK: { ...Typography.caption, color: Colors.textMuted },
  rowV: { ...Typography.caption, color: Colors.onSurface, flexShrink: 1, textAlign: 'right' },
  secTitle: { ...Typography.label, color: Colors.textSecondary, marginTop: 4 },
  body: { ...Typography.caption, color: Colors.onSurface },
});
