import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ShieldAlert } from 'lucide-react-native';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { StateView } from '../../src/components/StateView';
import { Colors, Spacing } from '../../src/theme/tokens';

/**
 * Screen 07 — Limited protection / consent skipped (/onboarding/limited).
 */
export default function LimitedProtectionScreen() {
  const router = useRouter();

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Limited protection" />
        <View style={styles.content}>
          <StateView
            variant="medium"
            icon={<ShieldAlert size={28} color={Colors.medium} />}
            title="You can still use PAUSE"
            body="Optional Android device checks are currently off or unavailable. Missing checks stay marked as unknown — PAUSE never treats missing signals as safe."
            primaryLabel="Continue to PAUSE"
            onPrimary={() => router.push('/onboarding/guardian')}
            secondaryLabel="Review permissions"
            onSecondary={() => router.back()}
          />
          <GlassButton
            label="Go straight to Home"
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
