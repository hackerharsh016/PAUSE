import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { User } from 'lucide-react-native';
import { AppBackground } from '../../src/components/AppBackground';
import { StateView } from '../../src/components/StateView';
import { useOnboardingStore } from '../../src/stores/onboardingStore';
import { BOTTOM_TAB_RESERVED_PADDING, Colors, Spacing, Typography } from '../../src/theme/tokens';

/** Screen 60 — Profile tab placeholder (full settings/privacy centre ships in Task 09). */
export default function ProfileTabPlaceholder() {
  const router = useRouter();
  const mode = useOnboardingStore((s) => s.mode);
  const language = useOnboardingStore((s) => s.language);

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.container}>
          <Text style={styles.title}>Profile</Text>
          <StateView
            icon={<User size={26} color={Colors.primary} />}
            title={mode === 'authenticated' ? 'PAUSE account signed in' : 'Local-only mode'}
            body={`Language: ${language.toUpperCase()}. Full payment preferences, permissions management, and privacy data centre activate in Task 09.`}
            primaryLabel="Review language"
            onPrimary={() => router.push('/onboarding/language')}
            secondaryLabel="Review permissions"
            onSecondary={() => router.push('/onboarding/permissions')}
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
