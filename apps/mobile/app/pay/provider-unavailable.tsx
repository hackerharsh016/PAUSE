import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Smartphone } from 'lucide-react-native';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { StateView } from '../../src/components/StateView';
import { Colors, Spacing } from '../../src/theme/tokens';

/** Screen 20 — No compatible payment app (/pay/provider-unavailable). */
export default function ProviderUnavailableScreen() {
  const router = useRouter();

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Payment apps" />
        <View style={styles.content}>
          <StateView
            variant="medium"
            icon={<Smartphone size={28} color={Colors.medium} />}
            title="No compatible payment app found"
            body="No installed UPI app responded to the scoped discovery probe. PAUSE never launches an unverified app or fakes a payment transfer."
            primaryLabel="Check again"
            onPrimary={() => router.replace('/pay/provider')}
            secondaryLabel="Back to Home"
            onSecondary={() => router.replace('/home')}
          />
          <GlassButton
            label="Save draft note & return"
            variant="ghost"
            onPress={() => router.replace('/home')}
          />
        </View>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { flex: 1, padding: Spacing.lg, justifyContent: 'center', gap: Spacing.md },
});
