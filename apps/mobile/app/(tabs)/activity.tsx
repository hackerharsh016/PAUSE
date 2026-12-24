import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ReceiptText, Search } from 'lucide-react-native';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassSurface } from '../../src/components/GlassSurface';
import { StateView } from '../../src/components/StateView';
import { formatPaiseInrDisplay } from '../../src/lib/formatInr';
import { getOutcomeLabel } from '../../src/orchestrator/evidenceCopy';
import { useRequestHistoryStore } from '../../src/orchestrator/historyStore';
import { BOTTOM_TAB_RESERVED_PADDING, Colors, Radii, Spacing, Typography } from '../../src/theme/tokens';

type ActivityFilter = 'all' | 'flagged' | 'cancelled';

/** Screens 40 & 42 — Activity request history with search, filter chips & empty states. */
export default function ActivityScreen() {
  const router = useRouter();
  const records = useRequestHistoryStore((s) => s.records);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<ActivityFilter>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter((r) => {
      if (filter === 'flagged' && r.riskLevel !== 'HIGH' && r.riskLevel !== 'MEDIUM') return false;
      if (filter === 'cancelled' && r.outcome !== 'CANCELLED_BY_USER' && r.outcome !== 'RETURNED_CANCELLED') {
        return false;
      }
      if (!q) return true;
      return r.receiverLabel.toLowerCase().includes(q) || r.receiverMasked.toLowerCase().includes(q);
    });
  }, [records, query, filter]);

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.container}>
          <Text style={styles.title}>Activity</Text>
          <Text style={styles.sub}>PAUSE payment requests, not your bank statement.</Text>

          <View style={styles.searchWrap}>
            <Search size={18} color={Colors.textMuted} />
            <TextInput
              style={styles.searchInput}
              value={query}
              onChangeText={setQuery}
              placeholder="Search receiver or masked UPI ID"
              placeholderTextColor={Colors.textMuted}
            />
          </View>

          <View style={styles.chips}>
            {(['all', 'flagged', 'cancelled'] as const).map((chip) => {
              const active = filter === chip;
              return (
                <Pressable
                  key={chip}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => setFilter(chip)}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {chip === 'all' ? 'All' : chip === 'flagged' ? 'Flagged' : 'Cancelled'}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {filtered.length === 0 ? (
            <View style={styles.emptyWrap}>
              <StateView
                icon={<ReceiptText size={26} color={Colors.primary} />}
                title={records.length === 0 ? 'No request history yet' : 'No matching requests'}
                body={
                  records.length === 0
                    ? 'Drafts you check, cancel, or hand off appear here with exact risk evidence and unverified outcomes.'
                    : 'Try clearing your search or switching filters.'
                }
                primaryLabel={records.length === 0 ? 'Start a payment draft' : 'Clear filters'}
                onPrimary={() => {
                  if (records.length === 0) router.push('/pay/upi-id');
                  else {
                    setQuery('');
                    setFilter('all');
                  }
                }}
              />
            </View>
          ) : (
            <FlatList
              data={filtered}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.listContent}
              renderItem={({ item }) => {
                const outcome = getOutcomeLabel(item.outcome);
                const riskTone =
                  item.riskLevel === 'HIGH'
                    ? Colors.high
                    : item.riskLevel === 'MEDIUM'
                      ? Colors.medium
                      : Colors.low;
                return (
                  <Pressable onPress={() => router.push(`/activity/${item.id}`)}>
                    <GlassSurface style={styles.row}>
                      <View style={styles.avatar}>
                        <Text style={styles.avatarText}>
                          {item.receiverLabel.slice(0, 2).toUpperCase()}
                        </Text>
                      </View>
                      <View style={styles.rowMid}>
                        <Text style={styles.recName} numberOfLines={1}>
                          {item.receiverLabel}
                        </Text>
                        <View style={styles.metaLine}>
                          <Text style={[styles.riskBadge, { color: riskTone }]}>
                            {item.riskLevel ?? 'UNASSESSED'}
                          </Text>
                          <Text style={styles.outcomeText} numberOfLines={1}>
                            {outcome.label}
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.amount}>{formatPaiseInrDisplay(item.amountPaise)}</Text>
                    </GlassSurface>
                  </Pressable>
                );
              }}
            />
          )}
        </View>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { flex: 1, padding: Spacing.lg, gap: Spacing.sm },
  title: { ...Typography.h1, color: Colors.onSurface },
  sub: { ...Typography.caption, color: Colors.textSecondary },
  searchWrap: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, backgroundColor: Colors.surface, borderRadius: Radii.pill, borderWidth: 1, borderColor: Colors.glassBorder, paddingHorizontal: Spacing.md, minHeight: 46 },
  searchInput: { flex: 1, color: Colors.onSurface, ...Typography.bodySmall },
  chips: { flexDirection: 'row', gap: Spacing.xs, marginVertical: Spacing.xxs },
  chip: { paddingHorizontal: Spacing.md, paddingVertical: 8, borderRadius: Radii.pill, borderWidth: 1, borderColor: Colors.glassBorder, backgroundColor: Colors.surface },
  chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { ...Typography.label, color: Colors.textSecondary },
  chipTextActive: { color: Colors.onPrimary },
  emptyWrap: { flex: 1, justifyContent: 'center', paddingBottom: BOTTOM_TAB_RESERVED_PADDING },
  listContent: { gap: Spacing.xs, paddingBottom: BOTTOM_TAB_RESERVED_PADDING },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, padding: Spacing.md },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: Colors.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
  avatarText: { ...Typography.label, color: Colors.onSurface },
  rowMid: { flex: 1, gap: 2 },
  recName: { ...Typography.body, color: Colors.onSurface, fontWeight: '600' },
  metaLine: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  riskBadge: { ...Typography.caption, fontWeight: '700' },
  outcomeText: { ...Typography.caption, color: Colors.textMuted, flexShrink: 1 },
  amount: { ...Typography.body, color: Colors.onSurface, fontWeight: '700' },
});
