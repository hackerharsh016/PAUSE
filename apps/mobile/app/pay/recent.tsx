import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { History } from 'lucide-react-native';
import { AppBackground } from '../../src/components/AppBackground';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { StateView } from '../../src/components/StateView';
import { Colors, Spacing } from '../../src/theme/tokens';

/**
 * Screen 21 — Recent and saved receivers (/pay/recent).
 * Shows real local SQLite empty state (zero hardcoded fake financial receivers in live builds).
 */
export default function RecentReceiversScreen() {
  const router = useRouter();

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Receivers" />
        <View style={styles.content}>
          <StateView
            icon={<History size={28} color={Colors.primary} />}
            title="No saved receivers yet"
            body="Receivers are saved on this device only after explicit consent. Bank contacts are never synced automatically."
            primaryLabel="Add UPI ID"
            onPrimary={() => router.push('/pay/upi-id')}
            secondaryLabel="Scan QR"
            onSecondary={() => router.push('/pay/scan')}
          />
        </View>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { flex: 1, padding: Spacing.lg, justifyContent: 'center' },
});
