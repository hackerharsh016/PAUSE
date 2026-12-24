import React from 'react';
import { Alert, Pressable, ScrollView, Share, StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronRight, Info, Trash2, Upload, UserX } from 'lucide-react-native';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassSurface } from '../../src/components/GlassSurface';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { useRequestHistoryStore } from '../../src/orchestrator/historyStore';
import { useGuardianStore } from '../../src/services/guardianService';
import { useSafetyStore } from '../../src/stores/safetyStore';
import { Colors, Spacing, Typography } from '../../src/theme/tokens';

/** Screen 64 — Privacy & data centre (/settings/privacy). */
export default function PrivacyDataCentreScreen() {
  const router = useRouter();
  const records = useRequestHistoryStore((s) => s.records);
  const clearHistory = useRequestHistoryStore((s) => s.clearAll);
  const clearTransient = useSafetyStore((s) => s.clearTransientSafetyData);
  const relationships = useGuardianStore((s) => s.relationships);

  const handleExport = async () => {
    const payload = {
      exported_at: new Date().toISOString(),
      local_request_count: records.length,
      guardian_relationship_count: relationships.length,
      note: 'No raw UPI URIs, PINs, OTPs, push tokens, or secrets are included.',
    };
    try {
      await Share.share({ message: JSON.stringify(payload, null, 2) });
    } catch {
      // Dismissed
    }
  };

  const confirmClearLocal = () => {
    Alert.alert(
      'Clear local request history?',
      'Removes local PAUSE request history and transient scam checks from this device. Bank/UPI history is untouched.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear local data',
          style: 'destructive',
          onPress: () => {
            clearHistory();
            clearTransient();
          },
        },
      ],
    );
  };

  const confirmDeleteNotice = () => {
    Alert.alert(
      'Account closure & server purge',
      'Calls /api/v1/privacy/delete when signed in to revoke guardian links & device tokens. Full external auth purge & retention exceptions (90d assessments/alerts, 180d audit proposed) require manual admin confirmation.',
      [{ text: 'Understood' }],
    );
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Privacy & data" />
        <ScrollView contentContainerStyle={styles.content}>
          <GlassSurface style={styles.card}>
            <Text style={styles.h}>Stays on your device</Text>
            <Text style={styles.b}>
              Payment drafts, local request history, and derived risk features stay on your device
              (proposed 90d retention unless cleared earlier).
            </Text>
            <Text style={[styles.h, { marginTop: Spacing.xs }]}>Shared only when enabled</Text>
            <Text style={styles.b}>
              Consented guardian alert summaries are shared with verified contacts only when enabled.
            </Text>
          </GlassSurface>

          <GlassSurface style={styles.menu}>
            <ActionRow icon={<Upload size={18} color={Colors.primary} />} label="Export local PAUSE summary" onPress={() => void handleExport()} />
            <ActionRow icon={<ChevronRight size={18} color={Colors.primary} />} label="Manage guardian consent" onPress={() => router.push('/guardians/policy')} />
            <ActionRow icon={<Trash2 size={18} color={Colors.medium} />} label="Clear local request history" onPress={confirmClearLocal} tone={Colors.medium} />
            <ActionRow icon={<UserX size={18} color={Colors.high} />} label="Delete PAUSE account" onPress={confirmDeleteNotice} tone={Colors.high} last />
          </GlassSurface>

          <GlassSurface style={styles.infoBox}>
            <Info size={16} color={Colors.primary} />
            <Text style={styles.b}>
              Deleting PAUSE data removes only PAUSE drafts and preferences. It never deletes bank
              or UPI app transactions.
            </Text>
          </GlassSurface>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

function ActionRow({ icon, label, onPress, tone, last }: { icon: React.ReactNode; label: string; onPress: () => void; tone?: string; last?: boolean }) {
  return (
    <Pressable style={[styles.row, !last && styles.rowBorder]} onPress={onPress}>
      {icon}
      <Text style={[styles.rowText, tone ? { color: tone } : null]}>{label}</Text>
      <ChevronRight size={16} color={Colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: Spacing.lg, gap: Spacing.md },
  card: { padding: Spacing.md, gap: Spacing.xs },
  h: { ...Typography.bodySmall, color: Colors.onSurface, fontWeight: '600' },
  b: { ...Typography.caption, color: Colors.textSecondary, flexShrink: 1 },
  menu: { padding: Spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, padding: Spacing.md },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: Colors.glassBorder },
  rowText: { ...Typography.bodySmall, color: Colors.onSurface, fontWeight: '600', flex: 1 },
  infoBox: { flexDirection: 'row', gap: Spacing.sm, padding: Spacing.md, alignItems: 'flex-start' },
});
