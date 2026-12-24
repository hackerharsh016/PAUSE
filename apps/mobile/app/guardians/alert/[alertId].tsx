import React, { useEffect, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PhoneCall } from 'lucide-react-native';
import { getActiveAccessToken } from '../../../src/auth/supabaseAuth';
import { AppBackground } from '../../../src/components/AppBackground';
import { GlassButton } from '../../../src/components/GlassButton';
import { GlassSurface } from '../../../src/components/GlassSurface';
import { ScreenHeader } from '../../../src/components/ScreenHeader';
import { StateView } from '../../../src/components/StateView';
import { formatPaiseInrDisplay } from '../../../src/lib/formatInr';
import { getEvidenceCopy } from '../../../src/orchestrator/evidenceCopy';
import { PauseApiClient } from '../../../src/services/apiClient';
import { sanitizeNoteLocal, useGuardianStore } from '../../../src/services/guardianService';
import { Colors, Radii, Spacing, Typography } from '../../../src/theme/tokens';

type AdviceOption = 'RECOMMEND_CANCEL' | 'LOOKS_OKAY_AFTER_VERIFICATION';
const DEFAULT_API_BASE = process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://127.0.0.1:8000';

/**
 * Screen 47 — Guardian incoming alert (/guardians/alert/[alertId]).
 * Strictly advisory; explicit caller confirmation before opening system dialer.
 */
export default function GuardianIncomingAlertScreen() {
  const { alertId } = useLocalSearchParams<{ alertId: string }>();
  const router = useRouter();
  const alert = useGuardianStore((s) => (alertId ? s.alerts[alertId] ?? null : null));
  const upsertAlert = useGuardianStore((s) => s.upsertAlert);
  const recordResponse = useGuardianStore((s) => s.recordAdvisoryResponseLocal);

  const [advice, setAdvice] = useState<AdviceOption | null>(null);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!alertId || alert) return;
    let active = true;
    void (async () => {
      const token = await getActiveAccessToken();
      if (!token || !active) return;
      try {
        const api = new PauseApiClient({ baseUrl: DEFAULT_API_BASE, getAccessToken: async () => token });
        const remote = await api.getGuardianAlert(alertId);
        if (!active) return;
        upsertAlert({
          alertId: remote.alert_id,
          assessmentId: remote.assessment_id,
          relationshipId: remote.relationship_id,
          senderLabel: 'Sender',
          draftRevision: remote.draft_revision,
          deliveryStatus: remote.delivery_status,
          amountPaise: remote.amount_paise ?? null,
          maskedReceiver: remote.masked_receiver ?? null,
          reasonCodes: remote.reason_codes,
          expiresAt: remote.expires_at,
          advice: remote.advice ?? null,
          adviceNote: null,
        });
      } catch {
        // Unavailable / revoked / expired handled by StateView below
      }
    })();
    return () => {
      active = false;
    };
  }, [alertId, alert, upsertAlert]);

  if (!alert) {
    return (
      <AppBackground>
        <SafeAreaView style={styles.safe}>
          <ScreenHeader title="Safety alert" />
          <View style={styles.empty}>
            <StateView
              title="Alert unavailable"
              body="This alert may have expired, been revoked, or requires an authenticated session."
              primaryLabel="Back to inbox"
              onPrimary={() => router.replace('/notifications')}
            />
          </View>
        </SafeAreaView>
      </AppBackground>
    );
  }

  const confirmCall = () => {
    Alert.alert(
      'Open system dialer?',
      `Call ${alert.senderLabel} directly to verify this payment request. PAUSE never places calls automatically.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Open dialer', onPress: () => void Linking.openURL('tel:') },
      ],
    );
  };

  const handleSubmit = async () => {
    if (!advice) return;
    setSubmitting(true);
    try {
      const token = await getActiveAccessToken();
      const cleanedNote = sanitizeNoteLocal(note);
      if (token) {
        const api = new PauseApiClient({ baseUrl: DEFAULT_API_BASE, getAccessToken: async () => token });
        await api.respondGuardianAlert(
          alert.alertId,
          { advice, note: cleanedNote },
          `resp-${alert.alertId}`,
        );
      }
      recordResponse({ alertId: alert.alertId, advice, note: cleanedNote });
      router.replace('/guardians/response-sent');
    } catch (err) {
      Alert.alert('Could not submit response', err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title={`Safety alert from ${alert.senderLabel}`} />
        <ScrollView contentContainerStyle={styles.content}>
          <GlassSurface variant="high" style={styles.heroCard}>
            <Text style={styles.amount}>
              {alert.amountPaise !== null ? formatPaiseInrDisplay(alert.amountPaise) : 'Amount hidden'}
            </Text>
            <Text style={styles.sub}>
              Masked receiver: {alert.maskedReceiver ?? 'Hidden by policy'}
            </Text>
            <Text style={styles.note}>No payment has been handed off yet.</Text>
          </GlassSurface>

          <GlassSurface style={styles.reasonCard}>
            {alert.reasonCodes.length === 0 ? (
              <Text style={styles.sub}>Reason details hidden by sender policy.</Text>
            ) : (
              alert.reasonCodes.map((code) => (
                <Text key={code} style={styles.reasonRow}>
                  • {getEvidenceCopy(code).title}
                </Text>
              ))
            )}
          </GlassSurface>

          <Pressable style={styles.callBtn} onPress={confirmCall}>
            <PhoneCall size={18} color={Colors.onSurface} />
            <Text style={styles.callText}>Call {alert.senderLabel}</Text>
          </Pressable>

          <Text style={styles.secLabel}>Your advice</Text>
          {([
            { value: 'RECOMMEND_CANCEL' as const, label: 'Recommend cancelling' },
            { value: 'LOOKS_OKAY_AFTER_VERIFICATION' as const, label: 'Looks okay after verification' },
          ]).map((opt) => {
            const active = advice === opt.value;
            return (
              <Pressable key={opt.value} onPress={() => setAdvice(opt.value)}>
                <GlassSurface style={[styles.optRow, active && styles.optActive]}>
                  <Text style={styles.optText}>{opt.label}</Text>
                  <View style={[styles.radio, active && styles.radioActive]}>
                    {active ? <View style={styles.dot} /> : null}
                  </View>
                </GlassSurface>
              </Pressable>
            );
          })}

          <TextInput
            style={styles.noteInput}
            value={note}
            onChangeText={setNote}
            placeholder="Add a short message (optional, no links/UPI IDs)"
            placeholderTextColor={Colors.textMuted}
            maxLength={200}
          />

          <GlassButton
            label={advice ? 'Send advisory response' : 'Select an option to respond'}
            disabled={!advice || submitting}
            loading={submitting}
            onPress={() => void handleSubmit()}
          />

          <Text style={styles.footer}>
            Advisory only. Guardians cannot transfer, block, or approve funds.
          </Text>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  empty: { flex: 1, justifyContent: 'center', padding: Spacing.lg },
  content: { padding: Spacing.lg, gap: Spacing.sm, paddingBottom: Spacing.xxl },
  heroCard: { padding: Spacing.lg, gap: 4 },
  amount: { ...Typography.display, color: Colors.onSurface, fontSize: 34 },
  sub: { ...Typography.caption, color: Colors.textSecondary },
  note: { ...Typography.caption, color: Colors.primary, marginTop: 4 },
  reasonCard: { padding: Spacing.md, gap: 6 },
  reasonRow: { ...Typography.bodySmall, color: Colors.onSurface },
  callBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.xs, height: 50, borderRadius: Radii.pill, backgroundColor: Colors.surfaceRaised, borderWidth: 1, borderColor: Colors.glassBorder },
  callText: { ...Typography.bodySmall, color: Colors.onSurface, fontWeight: '600' },
  secLabel: { ...Typography.label, color: Colors.textSecondary, marginTop: Spacing.xs },
  optRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: Spacing.md, minHeight: 54 },
  optActive: { borderColor: Colors.primary, backgroundColor: Colors.lowSurface },
  optText: { ...Typography.bodySmall, color: Colors.onSurface, fontWeight: '600' },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: Colors.outline, alignItems: 'center', justifyContent: 'center' },
  radioActive: { borderColor: Colors.primary },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: Colors.primary },
  noteInput: { minHeight: 50, borderRadius: Radii.md, backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.glassBorder, color: Colors.onSurface, paddingHorizontal: Spacing.md, ...Typography.bodySmall },
  footer: { ...Typography.caption, color: Colors.textMuted, textAlign: 'center', marginTop: Spacing.xs },
});
