import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BellOff } from 'lucide-react-native';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassSurface } from '../../src/components/GlassSurface';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { StateView } from '../../src/components/StateView';
import { useGuardianStore } from '../../src/services/guardianService';
import { Colors, Radii, Spacing, Typography } from '../../src/theme/tokens';

type FilterTab = 'all' | 'guardian' | 'safety';

/** Screen 66 — Notifications / Alert Inbox (/notifications). */
export default function NotificationsInboxScreen() {
  const router = useRouter();
  const inbox = useGuardianStore((s) => s.inbox);
  const markAllRead = useGuardianStore((s) => s.markAllInboxRead);
  const syncWithBackend = useGuardianStore((s) => s.syncWithBackend);
  const [tab, setTab] = useState<FilterTab>('all');

  useFocusEffect(
    useCallback(() => {
      void syncWithBackend();
    }, [syncWithBackend]),
  );

  const items = useMemo(
    () => inbox.filter((i) => tab === 'all' || i.category === tab),
    [inbox, tab],
  );
  const unreadCount = inbox.filter((i) => !i.read).length;

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Notifications" />
        <View style={styles.content}>
          <View style={styles.segments}>
            {(['all', 'guardian', 'safety'] as const).map((t) => (
              <Pressable key={t} style={[styles.seg, tab === t && styles.segActive]} onPress={() => setTab(t)}>
                <Text style={[styles.segText, tab === t && styles.segTextActive]}>
                  {t === 'all' ? 'All' : t === 'guardian' ? 'Guardian' : 'Safety'}
                </Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.metaRow}>
            <Text style={styles.metaText}>{unreadCount} unread</Text>
            {unreadCount > 0 ? (
              <Pressable onPress={markAllRead}>
                <Text style={styles.markRead}>Mark all read</Text>
              </Pressable>
            ) : null}
          </View>

          {items.length === 0 ? (
            <View style={styles.emptyWrap}>
              <StateView
                icon={<BellOff size={24} color={Colors.primary} />}
                title="No alerts right now"
                body="Advisory alerts and safety notices appear here after authentication. Lock-screen pushes never expose amounts or UPI IDs."
              />
            </View>
          ) : (
            <FlatList
              data={items}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.list}
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => {
                    if (item.alertId) router.push(`/guardians/alert/${item.alertId}`);
                  }}
                >
                  <GlassSurface style={styles.row}>
                    <View style={styles.rowCopy}>
                      <Text style={styles.rowTitle}>{item.title}</Text>
                      <Text style={styles.rowSub}>{item.subtitle}</Text>
                    </View>
                    {item.expired ? <Text style={styles.expired}>Expired</Text> : null}
                  </GlassSurface>
                </Pressable>
              )}
            />
          )}

          <Text style={styles.privacy}>
            Lock-screen notifications hide payment amounts and receiver IDs by default.
          </Text>
        </View>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { flex: 1, padding: Spacing.lg, gap: Spacing.sm },
  segments: { flexDirection: 'row', backgroundColor: Colors.surface, borderRadius: Radii.pill, padding: 4, borderWidth: 1, borderColor: Colors.glassBorder },
  seg: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: Radii.pill },
  segActive: { backgroundColor: Colors.surfaceRaised },
  segText: { ...Typography.caption, color: Colors.textMuted },
  segTextActive: { color: Colors.onSurface, fontWeight: '600' },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  metaText: { ...Typography.caption, color: Colors.textSecondary },
  markRead: { ...Typography.caption, color: Colors.primary, fontWeight: '600' },
  emptyWrap: { flex: 1, justifyContent: 'center' },
  list: { gap: Spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: Spacing.md, gap: Spacing.sm },
  rowCopy: { flex: 1, gap: 2 },
  rowTitle: { ...Typography.bodySmall, color: Colors.onSurface, fontWeight: '600' },
  rowSub: { ...Typography.caption, color: Colors.textMuted },
  expired: { ...Typography.caption, color: Colors.textMuted },
  privacy: { ...Typography.caption, color: Colors.textMuted, textAlign: 'center', paddingTop: Spacing.xs },
});
