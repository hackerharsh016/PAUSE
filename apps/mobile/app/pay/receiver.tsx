import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Info } from 'lucide-react-native';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { GlassSurface } from '../../src/components/GlassSurface';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { StateView } from '../../src/components/StateView';
import { usePaymentDraftStore } from '../../src/stores/paymentDraftStore';
import { Colors, Radii, Spacing, Typography } from '../../src/theme/tokens';

/**
 * Screen 16 — Review receiver (/pay/receiver).
 * Never displays a fake verified green tick — shows actual source and PAUSE history only.
 */
export default function ReviewReceiverScreen() {
  const router = useRouter();
  const receiver = usePaymentDraftStore((s) => s.receiver);
  const isFixedAmount = usePaymentDraftStore((s) => s.isFixedAmount);

  if (!receiver) {
    return (
      <AppBackground>
        <SafeAreaView style={styles.safe}>
          <ScreenHeader title="Review receiver" />
          <View style={styles.emptyWrap}>
            <StateView
              title="No receiver selected"
              body="Choose a receiver by scanning a QR code or entering a UPI ID first."
              primaryLabel="Enter UPI ID"
              onPrimary={() => router.replace('/pay/upi-id')}
            />
          </View>
        </SafeAreaView>
      </AppBackground>
    );
  }

  const sourceLabel =
    receiver.source === 'qr'
      ? 'Scanned QR (unverified name)'
      : receiver.source === 'saved_contact'
        ? 'Local saved mapping'
        : 'Entered by you';

  const initials = (receiver.displayName || receiver.vpa).slice(0, 2).toUpperCase();

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Review receiver" />
        <View style={styles.content}>
          <View style={styles.identityBlock}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials}</Text>
            </View>
            <Text style={styles.name}>{receiver.displayName || receiver.vpa.split('@')[0]}</Text>
            <Text style={styles.vpa}>{receiver.vpa}</Text>
            <View style={styles.pill}>
              <Text style={styles.pillText}>{sourceLabel}</Text>
            </View>
          </View>

          <View style={styles.cards}>
            <GlassSurface style={styles.infoRow}>
              <Info size={18} color={Colors.textSecondary} />
              <Text style={styles.infoText}>
                Confirm the actual recipient name in your UPI app before completing the transfer.
              </Text>
            </GlassSurface>

            <GlassSurface style={styles.historyRow}>
              <Text style={styles.historyLabel}>PAUSE history</Text>
              <Text style={styles.historyVal}>
                {receiver.inPauseHistory ? 'Seen in local history' : 'New receiver in PAUSE'}
              </Text>
            </GlassSurface>
          </View>

          <View style={styles.footer}>
            <GlassButton
              label={isFixedAmount ? 'Review fixed amount' : 'Enter amount'}
              onPress={() =>
                router.push(isFixedAmount ? '/pay/fixed-amount' : '/pay/amount')
              }
            />
            <GlassButton
              label="Change receiver"
              variant="secondary"
              onPress={() => router.back()}
            />
          </View>
        </View>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  emptyWrap: { flex: 1, padding: Spacing.lg, justifyContent: 'center' },
  content: { flex: 1, padding: Spacing.lg, justifyContent: 'space-between' },
  identityBlock: { alignItems: 'center', gap: Spacing.xs, marginTop: Spacing.xl },
  avatar: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: Colors.surfaceRaised,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xs,
  },
  avatarText: { ...Typography.h2, color: Colors.onSurface },
  name: { ...Typography.h1, color: Colors.onSurface, textAlign: 'center' },
  vpa: { ...Typography.body, color: Colors.textSecondary },
  pill: {
    marginTop: Spacing.xs,
    borderRadius: Radii.pill,
    backgroundColor: Colors.glass,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
  },
  pillText: { ...Typography.caption, color: Colors.textSecondary },
  cards: { gap: Spacing.sm, marginTop: 'auto', marginBottom: Spacing.lg },
  infoRow: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'center', padding: Spacing.md },
  infoText: { ...Typography.bodySmall, color: Colors.textSecondary, flex: 1 },
  historyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.md,
  },
  historyLabel: { ...Typography.bodySmall, color: Colors.textMuted },
  historyVal: { ...Typography.bodySmall, color: Colors.onSurface, fontWeight: '600' },
  footer: { gap: Spacing.sm },
});
