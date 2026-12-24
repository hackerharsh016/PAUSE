import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { PaymentPurpose } from '../../../../packages/contracts/src/api';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { GlassSurface } from '../../src/components/GlassSurface';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { formatPaiseInrDisplay } from '../../src/lib/formatInr';
import { usePaymentOrchestrator } from '../../src/orchestrator/usePaymentOrchestrator';
import { Colors, Radii, Spacing, Typography } from '../../src/theme/tokens';

const PURPOSE_OPTIONS: { value: PaymentPurpose; label: string }[] = [
  { value: 'personal', label: 'Personal transfer' },
  { value: 'shopping', label: 'Goods or services' },
  { value: 'job_fee', label: 'Job or loan fee' },
  { value: 'prize_refund', label: 'Prize or refund' },
  { value: 'investment', label: 'Investment' },
  { value: 'other', label: 'Other / Not sure' },
];

/** Screen 25 — Payment purpose verification (/pay/purpose). */
export default function PurposeVerificationScreen() {
  const router = useRouter();
  const frozenDraft = usePaymentOrchestrator((s) => s.frozenDraft);
  const submitPurposeAnswer = usePaymentOrchestrator((s) => s.submitPurposeAnswer);
  const [selected, setSelected] = useState<PaymentPurpose | null>(null);

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Safety question" />
        <ScrollView contentContainerStyle={styles.content}>
          {frozenDraft ? (
            <View style={styles.pill}>
              <Text style={styles.pillText}>
                {formatPaiseInrDisplay(frozenDraft.amountPaise)} · {frozenDraft.receiverVpa}
              </Text>
            </View>
          ) : null}

          <Text style={styles.title}>What is this payment for?</Text>
          <Text style={styles.sub}>Your answer helps us identify common scam patterns.</Text>

          <View style={styles.options}>
            {PURPOSE_OPTIONS.map((opt) => {
              const active = selected === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  onPress={() => setSelected(opt.value)}
                >
                  <GlassSurface style={[styles.optRow, active && styles.optActive]}>
                    <Text style={styles.optLabel}>{opt.label}</Text>
                    <View style={[styles.radio, active && styles.radioActive]}>
                      {active ? <View style={styles.radioDot} /> : null}
                    </View>
                  </GlassSurface>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.footer}>
            <GlassButton
              label="Review my payment"
              disabled={!selected}
              onPress={() => {
                if (!selected) return;
                void submitPurposeAnswer(selected);
                router.replace('/pay/assessing');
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
  pill: { alignSelf: 'flex-start', backgroundColor: Colors.surfaceRaised, paddingHorizontal: Spacing.md, paddingVertical: 6, borderRadius: Radii.pill },
  pillText: { ...Typography.caption, color: Colors.textSecondary },
  title: { ...Typography.h1, color: Colors.onSurface },
  sub: { ...Typography.bodySmall, color: Colors.textSecondary },
  options: { gap: Spacing.xs },
  optRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: Spacing.md, minHeight: 56 },
  optActive: { borderColor: Colors.primary, backgroundColor: Colors.lowSurface },
  optLabel: { ...Typography.body, color: Colors.onSurface },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: Colors.outline, alignItems: 'center', justifyContent: 'center' },
  radioActive: { borderColor: Colors.primary },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: Colors.primary },
  footer: { marginTop: 'auto', paddingTop: Spacing.md },
});
