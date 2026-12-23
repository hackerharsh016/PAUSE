import React from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { QrCode } from 'lucide-react-native';
import { AppBackground } from '../../../src/components/AppBackground';
import { GlassButton } from '../../../src/components/GlassButton';
import { ScreenHeader } from '../../../src/components/ScreenHeader';
import { StateView } from '../../../src/components/StateView';
import { Colors, Spacing } from '../../../src/theme/tokens';

/** Screen 11 — QR invalid / camera unavailable (/pay/scan/error). */
export default function ScanErrorScreen() {
  const router = useRouter();
  const { reason, denied } = useLocalSearchParams<{ reason?: string; denied?: string }>();
  const isDenied = denied === '1';

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Scan UPI QR" />
        <View style={styles.content}>
          <StateView
            variant="medium"
            icon={<QrCode size={28} color={Colors.medium} />}
            title={
              isDenied
                ? 'Camera unavailable'
                : "This QR isn't a supported UPI payment request."
            }
            body={
              reason ??
              'It may be a plain website link or another format. Unsupported codes are not automatically fraud, and no payment has started.'
            }
            primaryLabel={isDenied ? 'Open settings' : 'Try again'}
            onPrimary={() => {
              if (isDenied) {
                void Linking.openSettings();
              } else {
                router.replace('/pay/scan');
              }
            }}
            secondaryLabel="Enter UPI ID"
            onSecondary={() => router.replace('/pay/upi-id')}
          />
          <GlassButton label="Cancel" variant="ghost" onPress={() => router.replace('/home')} />
        </View>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { flex: 1, padding: Spacing.lg, justifyContent: 'center', gap: Spacing.md },
});
