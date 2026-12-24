import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, Share, StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronRight, Info, Trash2, Upload, UserX } from 'lucide-react-native';
import { getActiveAccessToken } from '../../src/auth/supabaseAuth';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassSurface } from '../../src/components/GlassSurface';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { useRequestHistoryStore } from '../../src/orchestrator/historyStore';
import { PauseApiClient } from '../../src/services/apiClient';
import { useGuardianStore } from '../../src/services/guardianService';
import { useOnboardingStore } from '../../src/stores/onboardingStore';
import { useSafetyStore } from '../../src/stores/safetyStore';
import { Colors, Spacing, Typography } from '../../src/theme/tokens';

const DEFAULT_API_BASE = process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://127.0.0.1:8000';

/** Screen 64 — Privacy & data centre (/settings/privacy). */
export default function PrivacyDataCentreScreen() {
  const router = useRouter();
  const records = useRequestHistoryStore((s) => s.records);
  const clearHistory = useRequestHistoryStore((s) => s.clearAll);
  const clearTransient = useSafetyStore((s) => s.clearTransientSafetyData);
  const signOutLocal = useOnboardingStore((s) => s.signOutLocal);
  const relationships = useGuardianStore((s) => s.relationships);
  const [busy, setBusy] = useState(false);

  const handleExport = async () => {
    setBusy(true);
    let serverSummary: { status: string; note: string } | null = null;
    try {
      const token = await getActiveAccessToken();
      if (token) {
        const api = new PauseApiClient({ baseUrl: DEFAULT_API_BASE, getAccessToken: async () => token });
        const res = await api.exportPrivacyData();
        serverSummary = { status: res.status, note: res.note };
      }
    } catch {
      serverSummary = null;
    } finally {
      setBusy(false);
    }

    const payload = {
      exported_at: new Date().toISOString(),
      local_request_count: records.length,
      guardian_relationship_count: relationships.length,
      cloud_export: serverSummary ?? 'Signed out or offline — local summary only',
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
      'Removes local PAUSE request history, drafts, and transient scam checks from this device. Bank/UPI history is untouched.',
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

  const executeServerDelete = async () => {
    setBusy(true);
    try {
      const token = await getActiveAccessToken();
      if (!token) {
        clearHistory();
        clearTransient();
        Alert.alert(
          'Local data cleared',
          'You are in local-only mode. Sign in to revoke cloud guardian links and device tokens.',
        );
        return;
      }
      const api = new PauseApiClient({ baseUrl: DEFAULT_API_BASE, getAccessToken: async () => token });
      const res = await api.deletePrivacyData();
      clearHistory();
      clearTransient();
      await signOutLocal();
      Alert.alert(`Deletion status: ${res.status}`, res.note);
    } catch (err) {
      Alert.alert(
        'Server deletion failed',
        err instanceof Error ? err.message : 'Unable to contact privacy service right now.',
      );
    } finally {
      setBusy(false);
    }
  };

  const confirmDeleteNotice = () => {
    Alert.alert(
      'Delete PAUSE account & revoke sharing?',
      'Clears local PAUSE data, revokes guardian links & device tokens on the server when signed in, and flags external auth closure (90d/180d retention exceptions apply).',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Revoke & request deletion', style: 'destructive', onPress: () => void executeServerDelete() },
      ],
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
            <ActionRow icon={<Upload size={18} color={Colors.primary} />} label={busy ? 'Preparing export...' : 'Export PAUSE summary'} onPress={() => void handleExport()} />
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
