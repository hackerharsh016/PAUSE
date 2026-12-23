import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ReceiptText } from 'lucide-react-native';
import { AppBackground } from '../../src/components/AppBackground';
import { StateView } from '../../src/components/StateView';
import { BOTTOM_TAB_RESERVED_PADDING, Colors, Spacing, Typography } from '../../src/theme/tokens';

/** Screen 40 — Activity tab placeholder (full request timeline ships in Task 07). */
export default function ActivityTabPlaceholder() {
  const router = useRouter();
  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.container}>
          <Text style={styles.title}>Activity</Text>
          <StateView
            icon={<ReceiptText size={26} color={Colors.primary} />}
            title="No request history yet"
            body="Full PAUSE request timeline, risk snapshots, and outcome labels (kept separate from bank settlement) activate in Task 07."
            primaryLabel="Start a payment draft"
            onPrimary={() => router.push('/pay/upi-id')}
          />
        </View>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { flex: 1, padding: Spacing.lg, paddingBottom: BOTTOM_TAB_RESERVED_PADDING, gap: Spacing.md },
  title: { ...Typography.h1, color: Colors.onSurface },
});
