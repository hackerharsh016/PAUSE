import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { HelpCircle } from 'lucide-react-native';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { StateView } from '../../src/components/StateView';
import { Colors, Spacing } from '../../src/theme/tokens';

/**
 * Screen 15 — UPI ID not found / resolution unavailable (/pay/receiver-unresolved).
 * Clearly distinguishes unavailable lookup service from confirmed no match.
 */
export default function ReceiverUnresolvedScreen() {
  const router = useRouter();
  const { label, reason, unavailable } = useLocalSearchParams<{
    label?: string;
    reason?: string;
    unavailable?: string;
  }>();

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="UPI ID needed" />
        <View style={styles.content}>
          <StateView
            variant="medium"
            icon={<HelpCircle size={28} color={Colors.medium} />}
            title={
              unavailable === '1'
                ? 'Lookup service unavailable'
                : `No saved UPI ID for ${label ?? 'this recipient'}`
            }
            body={
              reason ??
              'Enter the UPI ID directly or scan the recipient QR code. PAUSE never guesses bank handles.'
            }
            primaryLabel="Enter UPI ID"
            onPrimary={() => router.replace('/pay/upi-id')}
            secondaryLabel="Scan QR"
            onSecondary={() => router.replace('/pay/scan')}
          />
          <GlassButton label="Back" variant="ghost" onPress={() => router.back()} />
        </View>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { flex: 1, padding: Spacing.lg, justifyContent: 'center', gap: Spacing.md },
});
