import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getActiveAccessToken } from '../../src/auth/supabaseAuth';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { GlassSurface } from '../../src/components/GlassSurface';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { PauseApiClient } from '../../src/services/apiClient';
import { useGuardianStore } from '../../src/services/guardianService';
import { Colors, Radii, Spacing, Typography } from '../../src/theme/tokens';

const DEFAULT_API_BASE = process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://127.0.0.1:8000';

/** Screen 46 — Guardian preferences & protection policy (/guardians/policy). */
export default function GuardianPolicyScreen() {
  const router = useRouter();
  const policy = useGuardianStore((s) => s.policy);
  const updatePolicyLocal = useGuardianStore((s) => s.updatePolicyLocal);

  const [enabled, setEnabled] = useState(policy.enabled);
  const [medium, setMedium] = useState(policy.notifyLevels.includes('MEDIUM'));
  const [shareAmount, setShareAmount] = useState(policy.shareAmount);
  const [shareMasked, setShareMasked] = useState(policy.shareMaskedReceiver);
  const [shareReasons, setShareReasons] = useState(policy.shareReasonCodes);
  const [thresholdInr, setThresholdInr] = useState(
    policy.thresholdPaise ? String(Math.floor(policy.thresholdPaise / 100)) : '20000',
  );
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    const num = Number(thresholdInr.replace(/\D/g, ''));
    const nextPolicy = {
      enabled,
      notifyLevels: (medium ? ['MEDIUM', 'HIGH'] : ['HIGH']) as ('MEDIUM' | 'HIGH')[],
      thresholdPaise: Number.isFinite(num) && num > 0 ? num * 100 : null,
      shareAmount,
      shareMaskedReceiver: shareMasked,
      shareReasonCodes: shareReasons,
    };
    setSaving(true);
    try {
      const authToken = await getActiveAccessToken();
      if (authToken) {
        const api = new PauseApiClient({ baseUrl: DEFAULT_API_BASE, getAccessToken: async () => authToken });
        const remote = await api.updateGuardianPolicy({
          enabled: nextPolicy.enabled,
          threshold_paise: nextPolicy.thresholdPaise,
          notify_levels: nextPolicy.notifyLevels,
          timeout_seconds: policy.timeoutSeconds,
          share_amount: nextPolicy.shareAmount,
          share_masked_receiver: nextPolicy.shareMaskedReceiver,
          share_reason_codes: nextPolicy.shareReasonCodes,
        });
        updatePolicyLocal({ ...nextPolicy, version: remote.version - 1 });
      } else {
        updatePolicyLocal(nextPolicy);
      }
      router.back();
    } catch (err) {
      Alert.alert('Save failed', err instanceof Error ? err.message : 'Could not update policy.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Protection policy" />
        <ScrollView contentContainerStyle={styles.content}>
          <GlassSurface style={styles.group}>
            <ToggleRow label="High-risk alerts" sub="Opt-in advisory ping after mutual consent" value={enabled} onChange={setEnabled} />
            <ToggleRow label="Medium-risk alerts" sub="Optional extra advisory ping" value={medium} onChange={setMedium} />
            <View style={styles.thresholdRow}>
              <View style={styles.rowCopy}>
                <Text style={styles.rowTitle}>Self-set amount limit (₹)</Text>
                <Text style={styles.rowSub}>Alert only above this amount</Text>
              </View>
              <TextInput
                style={styles.amtInput}
                value={thresholdInr}
                onChangeText={setThresholdInr}
                keyboardType="number-pad"
                maxLength={8}
              />
            </View>
          </GlassSurface>

          <GlassSurface style={styles.group}>
            <ToggleRow label="Share payment amount" sub="Include requested INR amount" value={shareAmount} onChange={setShareAmount} />
            <ToggleRow label="Share masked receiver" sub="Never shares full UPI ID or URI" value={shareMasked} onChange={setShareMasked} />
            <ToggleRow label="Share risk reason codes" sub="Shows why PAUSE flagged the draft" value={shareReasons} onChange={setShareReasons} />
          </GlassSurface>

          <GlassSurface style={styles.noteCard}>
            <Text style={styles.noteText}>
              Advisory window: {Math.floor(policy.timeoutSeconds / 60)} minutes (concurrent with
              cooling-off). If no response arrives, you decide whether to proceed — no response
              never assumes approval.
            </Text>
          </GlassSurface>

          <View style={styles.actions}>
            <GlassButton label="Save preferences" loading={saving} disabled={saving} onPress={() => void handleSave()} />
          </View>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

function ToggleRow({ label, sub, value, onChange }: { label: string; sub: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={styles.row}>
      <View style={styles.rowCopy}>
        <Text style={styles.rowTitle}>{label}</Text>
        <Text style={styles.rowSub}>{sub}</Text>
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ false: Colors.disabled, true: Colors.primary }} thumbColor={Colors.onSurface} />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: Spacing.lg, gap: Spacing.md, flexGrow: 1 },
  group: { padding: Spacing.md, gap: Spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm, paddingVertical: 4 },
  thresholdRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm, paddingVertical: 4 },
  rowCopy: { flex: 1, gap: 2 },
  rowTitle: { ...Typography.bodySmall, color: Colors.onSurface, fontWeight: '600' },
  rowSub: { ...Typography.caption, color: Colors.textMuted },
  amtInput: { minWidth: 96, height: 42, borderRadius: Radii.sm, borderWidth: 1, borderColor: Colors.outline, backgroundColor: Colors.surfaceRaised, color: Colors.onSurface, paddingHorizontal: Spacing.sm, textAlign: 'right', ...Typography.bodySmall },
  noteCard: { padding: Spacing.md },
  noteText: { ...Typography.caption, color: Colors.textSecondary },
  actions: { marginTop: 'auto' },
});
