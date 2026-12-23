import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../src/components/AppBackground';
import { useOnboardingStore } from '../src/stores/onboardingStore';
import { Colors, Spacing, Typography } from '../src/theme/tokens';

/**
 * Screen 01 — Splash (/splash). Auto-advances without button or auto-launching any provider.
 */
export default function SplashScreen() {
  const router = useRouter();
  const hasCompleted = useOnboardingStore((s) => s.hasCompletedOnboarding);
  const lastStep = useOnboardingStore((s) => s.lastStep);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (hasCompleted) {
        router.replace('/home');
      } else if (lastStep && lastStep !== '/splash') {
        router.replace(lastStep as '/welcome');
      } else {
        router.replace('/welcome');
      }
    }, 600);
    return () => clearTimeout(timer);
  }, [hasCompleted, lastStep, router]);

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}>
          <View style={styles.logoMark}>
            <View style={styles.bar} />
            <View style={styles.bar} />
          </View>
          <Text style={styles.wordmark}>pause.</Text>
          <Text style={styles.tagline}>A moment of intelligence before every payment.</Text>
        </View>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl, gap: Spacing.md },
  logoMark: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: Colors.lowSurface,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  bar: { width: 7, height: 26, borderRadius: 4, backgroundColor: Colors.primary },
  wordmark: { ...Typography.display, color: Colors.onSurface },
  tagline: { ...Typography.bodySmall, color: Colors.textSecondary, textAlign: 'center' },
});
