import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronRight, Shield, Wallet } from 'lucide-react-native';
import { AppBackground } from '../../src/components/AppBackground';
import { AmountKeypad } from '../../src/components/AmountKeypad';
import { GlassButton } from '../../src/components/GlassButton';
import { GlassSurface } from '../../src/components/GlassSurface';
import { ReceiverCard } from '../../src/components/ReceiverCard';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { StateView } from '../../src/components/StateView';
import { formatAmountInputDisplay, formatPaiseInrDisplay } from '../../src/lib/formatInr';
import { usePaymentDraftStore } from '../../src/stores/paymentDraftStore';
import { Colors, Radii, Spacing, Typography } from '../../src/theme/tokens';

/**
 * Screen 17 — Enter payment amount (/pay/amount).
 * Uses integer-paise keypad, single-flight draft freeze, and honest dev-stub notice
 * until Task 07 wires the live hybrid risk engine & external handoff.
 */
export default function EnterAmountScreen() {
  const router = useRouter();
  const receiver = usePaymentDraftStore((s) => s.receiver);
  const amountRaw = usePaymentDraftStore((s) => s.amountRaw);
  const amountPaise = usePaymentDraftStore((s) => s.amountPaise);
  const note = usePaymentDraftStore((s) => s.note);
  const provider = usePaymentDraftStore((s) => s.provider);
  const isFreezing = usePaymentDraftStore((s) => s.isFreezing);
  const appendKeypadKey = usePaymentDraftStore((s) => s.appendKeypadKey);
  const setNote = usePaymentDraftStore((s) => s.setNote);
  const freezeForAssessment = usePaymentDraftStore((s) => s.freezeForAssessment);
  const releaseFreeze = usePaymentDraftStore((s) => s.releaseFreeze);

  const [stubNotice, setStubNotice] = useState<string | null>(null);

  if (!receiver) {
    return (
      <AppBackground>
        <SafeAreaView style={styles.safe}>
          <ScreenHeader title="Enter amount" />
          <View style={styles.emptyWrap}>
            <StateView
              title="No receiver selected"
              body="Select a receiver first before entering a payment amount."
              primaryLabel="Enter UPI ID"
              onPrimary={() => router.replace('/pay/upi-id')}
            />
          </View>
        </SafeAreaView>
      </AppBackground>
    );
  }

  const canPay = Boolean(amountPaise && amountPaise > 0 && provider && !isFreezing);

  const handlePay = () => {
    const frozen = freezeForAssessment();
    if (!frozen) return;
    setStubNotice(
      `Draft revision #${frozen.revision} frozen (${formatPaiseInrDisplay(frozen.amountPaise)}). Full risk assessment & handoff connect in Task 07 — no external app was launched.`,
    );
    releaseFreeze();
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Enter amount" />
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <ReceiverCard
            name={receiver.displayName}
            vpa={receiver.vpa}
            sourceLabel={receiver.inPauseHistory ? 'Recent' : 'New'}
            trailingIcon="edit"
            onPress={() => router.back()}
          />

          <Text style={styles.amountHero}>{formatAmountInputDisplay(amountRaw)}</Text>

          <TextInput
            style={styles.noteInput}
            value={note}
            onChangeText={setNote}
            placeholder="Add a note (optional)"
            placeholderTextColor={Colors.textMuted}
            maxLength={80}
          />

          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/pay/provider')}
            style={({ pressed }) => [pressed && styles.pressed]}
          >
            <GlassSurface style={styles.providerRow}>
              <View style={styles.providerIcon}>
                <Wallet size={20} color={Colors.onSurface} />
              </View>
              <View style={styles.providerCopy}>
                <Text style={styles.providerLabel}>
                  {provider ? provider.label : 'Choose payment app'}
                </Text>
                <Text style={styles.providerSub}>
                  {provider
                    ? provider.isDemoAdapter
                      ? 'Demo adapter (no real transfer)'
                      : 'Selected installed UPI app'
                    : 'Tap to discover compatible apps'}
                </Text>
              </View>
              <Text style={styles.changeText}>{provider ? 'Change' : 'Select'}</Text>
              <ChevronRight size={16} color={Colors.textMuted} />
            </GlassSurface>
          </Pressable>

          {stubNotice ? (
            <GlassSurface variant="medium" style={styles.stubBox}>
              <Text style={styles.stubText}>{stubNotice}</Text>
            </GlassSurface>
          ) : null}

          <AmountKeypad onKeyPress={appendKeypadKey} />

          <GlassButton
            label={amountPaise ? `Pay ${formatPaiseInrDisplay(amountPaise)}` : 'Enter amount'}
            disabled={!canPay}
            loading={isFreezing}
            onPress={handlePay}
          />

          <View style={styles.footerRow}>
            <Shield size={14} color={Colors.textMuted} />
            <Text style={styles.footerNote}>
              Risk check runs before handoff. No UPI PIN is entered inside PAUSE.
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  emptyWrap: { flex: 1, padding: Spacing.lg, justifyContent: 'center' },
  container: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.xl, gap: Spacing.md },
  amountHero: {
    ...Typography.amount,
    color: Colors.onSurface,
    textAlign: 'center',
    marginVertical: Spacing.sm,
  },
  noteInput: {
    minHeight: 50,
    borderRadius: Radii.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    color: Colors.onSurface,
    paddingHorizontal: Spacing.md,
    ...Typography.bodySmall,
  },
  providerRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, padding: Spacing.md },
  providerIcon: {
    width: 40,
    height: 40,
    borderRadius: Radii.sm,
    backgroundColor: Colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  providerCopy: { flex: 1, gap: 2 },
  providerLabel: { ...Typography.body, color: Colors.onSurface, fontWeight: '600' },
  providerSub: { ...Typography.caption, color: Colors.textMuted },
  changeText: { ...Typography.label, color: Colors.primary },
  stubBox: { padding: Spacing.md },
  stubText: { ...Typography.caption, color: Colors.medium },
  footerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  footerNote: { ...Typography.caption, color: Colors.textMuted, flexShrink: 1, textAlign: 'center' },
  pressed: { opacity: 0.85 },
});
