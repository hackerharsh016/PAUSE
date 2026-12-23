import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Users } from 'lucide-react-native';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { StateView } from '../../src/components/StateView';
import { useOnboardingStore } from '../../src/stores/onboardingStore';
import { Colors, Spacing, Typography } from '../../src/theme/tokens';

/**
 * Screen 08 — Guardian setup introduction (/onboarding/guardian).
 * Full invitation/push workflow wires in Task 08. No pre-enabled sharing.
 */
export default function GuardianIntroScreen() {
  const router = useRouter();
  const completeOnboarding = useOnboardingStore((s) => s.completeOnboarding);

  const finishToHome = () => {
    completeOnboarding();
    router.replace('/home');
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Trusted contact" />
        <View style={styles.content}>
          <StateView
            icon={<Users size={28} color={Colors.primary} />}
            title="Add a second pair of eyes"
            body="In Task 08, you can invite a trusted family member to receive optional advisory alerts on high-risk drafts. They can never approve or block bank funds."
            primaryLabel="Continue to Home"
            onPrimary={finishToHome}
          />
          <Text style={styles.note}>
            Sharing is strictly opt-in after an accepted relationship. No alerts are enabled by default.
          </Text>
          <GlassButton label="Not now" variant="ghost" onPress={finishToHome} />
        </View>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { flex: 1, padding: Spacing.lg, justifyContent: 'center', gap: Spacing.md },
  note: { ...Typography.caption, color: Colors.textMuted, textAlign: 'center' },
});
