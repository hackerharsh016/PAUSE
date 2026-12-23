import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Lock } from 'lucide-react-native';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { GlassSurface } from '../../src/components/GlassSurface';
import { ReceiverCard } from '../../src/components/ReceiverCard';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { StateView } from '../../src/components/StateView';
import { formatPaiseInrDisplay } from '../../src/lib/formatInr';
import { usePaymentDraftStore } from '../../src/stores/paymentDraftStore';
import { Colors, Spacing, Typography } from '../../src/theme/tokens';

/**
 * Screen 18 — Fixed amount / signed request (/pay/fixed-amount).
 * Read-only amount; preserves original signed URI byte-for-byte.
 */
export default function FixedAmountScreen() {
  const router = useRouter();
  const receiver = usePaymentDraftStore((s) => s.receiver);
  const amountPaise = usePaymentDraftStore((s) => s.amountPaise);
  const isSignedMerchant = usePaymentDraftStore((s) => s.isSignedMerchant);
  const provider = usePaymentDraftStore((s) => s.provider);
  const freezeForAssessment = usePaymentDraftStore((s) => s.freezeForAssessment);
  const releaseFreeze = usePaymentDraftStore((s) => s.releaseFreeze);
  const [notice, setNotice] = useState<string | null>(null);

  if (!receiver || !amountPaise) {
    return (
      <AppBackground>
        <SafeAreaView style={styles.safe}>
          <ScreenHeader title="Fixed amount" />
          <View style={styles.center}>
            <StateView
              title="No fixed payment request"
              body="Scan a fixed-amount or signed UPI QR code to review it here."
              primaryLabel="Scan QR"
              onPrimary={() => router.replace('/pay/scan')}
            />
          </View>
        </SafeAreaView>
      </AppBackground>
    );
  }

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Fixed amount request" />
        <View style={styles.content}>
          <ReceiverCard
            name={receiver.displayName}
            vpa={receiver.vpa}
            sourceLabel={isSignedMerchant ? 'Signed request' : 'Fixed QR'}
          />

          <GlassSurface style={styles.amountCard}>
            <View style={styles.lockRow}>
              <Lock size={16} color={Colors.primary} />
              <Text style={styles.lockText}>Read-only amount from original URI</Text>
            </View>
            <Text style={styles.hero}>{formatPaiseInrDisplay(amountPaise)}</Text>
            <Text style={styles.note}>
              Original request parameters and any signature are preserved byte-for-byte without
              modification.
            </Text>
          </GlassSurface>

          {notice ? (
            <GlassSurface variant="medium" style={styles.notice}>
              <Text style={styles.noticeText}>{notice}</Text>
            </GlassSurface>
          ) : null}

          <View style={styles.footer}>
            <GlassButton
              label={provider ? `App: ${provider.label}` : 'Choose payment app'}
              variant="secondary"
              onPress={() => router.push('/pay/provider')}
            />
            <GlassButton
              label={`Continue (${formatPaiseInrDisplay(amountPaise)})`}
              disabled={!provider}
              onPress={() => {
                const frozen = freezeForAssessment();
                if (frozen) {
                  setNotice(
                    `Frozen fixed draft #${frozen.revision}. Assessment & handoff connect in Task 07.`,
                  );
                  releaseFreeze();
                }
              }}
            />
            <GlassButton
              label="Cancel"
              variant="ghost"
              onPress={() => router.replace('/home')}
            />
          </View>
        </View>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  center: { flex: 1, padding: Spacing.lg, justifyContent: 'center' },
  content: { flex: 1, padding: Spacing.lg, gap: Spacing.md },
  amountCard: { alignItems: 'center', gap: Spacing.sm, paddingVertical: Spacing.xl },
  lockRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  lockText: { ...Typography.caption, color: Colors.primary },
  hero: { ...Typography.amount, color: Colors.onSurface },
  note: { ...Typography.caption, color: Colors.textMuted, textAlign: 'center' },
  notice: { padding: Spacing.md },
  noticeText: { ...Typography.caption, color: Colors.medium },
  footer: { marginTop: 'auto', gap: Spacing.sm },
});
