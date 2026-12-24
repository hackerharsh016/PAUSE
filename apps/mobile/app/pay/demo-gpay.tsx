import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Info, Landmark, X } from 'lucide-react-native';
import { formatPaiseInrDisplay } from '../../src/lib/formatInr';
import { usePaymentOrchestrator } from '../../src/orchestrator/usePaymentOrchestrator';
import { usePaymentDraftStore } from '../../src/stores/paymentDraftStore';
import { Radii, Spacing, Typography } from '../../src/theme/tokens';

/**
 * Screen 36 — Illustrative external Google Pay handoff demo (/pay/demo-gpay).
 * Visually distinct light preview clearly labelled NOT live. Zero PIN/OTP/secrets/payment execution.
 */
export default function DemoExternalGpayScreen() {
  const router = useRouter();
  const frozenDraft = usePaymentOrchestrator((s) => s.frozenDraft);
  const completeDemoPreview = usePaymentOrchestrator((s) => s.completeDemoPreview);
  const receiver = usePaymentDraftStore((s) => s.receiver);

  const label = receiver?.displayName || 'Demo Recipient';
  const initial = label.slice(0, 1).toUpperCase();

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.banner}>
        <Info size={16} color="#475569" />
        <Text style={styles.bannerText}>
          Illustrative external Google Pay handoff — not a live screen
        </Text>
      </View>

      <View style={styles.header}>
        <Pressable
          accessibilityLabel="Close demo preview"
          style={styles.closeBtn}
          onPress={() => {
            completeDemoPreview('RETURNED_CANCELLED');
            router.replace('/pay/outcome-unknown');
          }}
        >
          <X size={22} color="#1E293B" />
        </Pressable>
        <Text style={styles.headerTitle}>Google Pay (Demo)</Text>
        <View style={styles.headerSpacer} />
      </View>

      <View style={styles.center}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initial}</Text>
        </View>
        <Text style={styles.paying}>Paying {label}</Text>
        <Text style={styles.vpa}>{frozenDraft?.receiverVpa ?? 'demo@example'}</Text>
        <Text style={styles.amount}>
          {frozenDraft ? formatPaiseInrDisplay(frozenDraft.amountPaise) : '₹0'}
        </Text>
      </View>

      <View style={styles.sheet}>
        <View style={styles.bankCard}>
          <View style={styles.bankIcon}>
            <Landmark size={18} color="#334155" />
          </View>
          <View style={styles.bankCopy}>
            <Text style={styles.bankTitle}>Demo Bank •••• 0000</Text>
            <Text style={styles.bankSub}>Fictional preview account (no real funds)</Text>
          </View>
        </View>

        <Pressable
          style={styles.primaryBtn}
          onPress={() => {
            completeDemoPreview('DEMO_PREVIEW_COMPLETED');
            router.replace('/pay/outcome-success');
          }}
        >
          <Text style={styles.primaryBtnText}>Finish demo preview</Text>
        </Pressable>

        <Text style={styles.disclaimer}>
          External provider preview after PAUSE handoff. No PIN, OTP, or payment execution is
          simulated.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F8FAFC' },
  banner: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, backgroundColor: '#E2E8F0', margin: Spacing.md, padding: Spacing.sm, borderRadius: Radii.sm },
  bannerText: { ...Typography.caption, color: '#334155', flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.md },
  closeBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { ...Typography.h2, color: '#0F172A' },
  headerSpacer: { width: 44 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.xs, padding: Spacing.lg },
  avatar: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#CBD5E1', alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.xs },
  avatarText: { fontSize: 24, fontWeight: '700', color: '#0F172A' },
  paying: { ...Typography.h2, color: '#0F172A' },
  vpa: { ...Typography.bodySmall, color: '#475569' },
  amount: { ...Typography.amount, color: '#0F172A', marginTop: Spacing.sm },
  sheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: Radii.sheet, borderTopRightRadius: Radii.sheet, padding: Spacing.lg, gap: Spacing.md, borderTopWidth: 1, borderTopColor: '#E2E8F0' },
  bankCard: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: Radii.md, padding: Spacing.md },
  bankIcon: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' },
  bankCopy: { flex: 1 },
  bankTitle: { ...Typography.bodySmall, color: '#0F172A', fontWeight: '600' },
  bankSub: { ...Typography.caption, color: '#64748B' },
  primaryBtn: { height: 54, borderRadius: Radii.pill, backgroundColor: '#1A56DB', alignItems: 'center', justifyContent: 'center' },
  primaryBtnText: { ...Typography.body, color: '#FFFFFF', fontWeight: '600' },
  disclaimer: { ...Typography.caption, color: '#64748B', textAlign: 'center' },
});
