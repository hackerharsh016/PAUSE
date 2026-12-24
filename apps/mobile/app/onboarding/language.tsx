import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CheckCircle2, Circle } from 'lucide-react-native';
import { getActiveAccessToken } from '../../src/auth/supabaseAuth';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { PauseApiClient } from '../../src/services/apiClient';
import { useOnboardingStore, type AppLanguage } from '../../src/stores/onboardingStore';
import { Colors, Radii, Spacing, Typography } from '../../src/theme/tokens';

const DEFAULT_API_BASE = process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://127.0.0.1:8000';

const LANGS: { code: AppLanguage; name: string; native: string }[] = [
  { code: 'en', name: 'English (India)', native: 'English' },
  { code: 'hi', name: 'Hindi', native: 'हिन्दी' },
  { code: 'mr', name: 'Marathi', native: 'मराठी' },
];

/**
 * Screen 05 — Choose language (/onboarding/language).
 * Changing language never resets an active payment draft.
 */
export default function LanguageScreen() {
  const router = useRouter();
  const language = useOnboardingStore((s) => s.language);
  const mode = useOnboardingStore((s) => s.mode);
  const setLanguage = useOnboardingStore((s) => s.setLanguage);

  const handleContinue = () => {
    if (mode === 'authenticated') {
      void new PauseApiClient({
        baseUrl: DEFAULT_API_BASE,
        getAccessToken: () => getActiveAccessToken(),
        timeoutMs: 10000,
      })
        .syncProfile(language)
        .catch(() => {});
    }
    router.push('/onboarding/permissions');
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Language" />
        <View style={styles.content}>
          <Text style={styles.title}>Choose your language</Text>
          <Text style={styles.sub}>
            Warnings and safety advice stay readable in text. You can change this anytime in Profile.
          </Text>

          <View style={styles.list}>
            {LANGS.map((l) => {
              const selected = language === l.code;
              return (
                <Pressable
                  key={l.code}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  onPress={() => setLanguage(l.code)}
                  style={[styles.row, selected && styles.rowSelected]}
                >
                  <View style={styles.rowText}>
                    <Text style={styles.native}>{l.native}</Text>
                    <Text style={styles.name}>{l.name}</Text>
                  </View>
                  {selected ? (
                    <CheckCircle2 size={22} color={Colors.primary} />
                  ) : (
                    <Circle size={22} color={Colors.outline} />
                  )}
                </Pressable>
              );
            })}
          </View>

          <View style={styles.footer}>
            <GlassButton
              label="Continue"
              onPress={handleContinue}
            />
          </View>
        </View>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { flex: 1, padding: Spacing.lg, gap: Spacing.lg },
  title: { ...Typography.h1, color: Colors.onSurface },
  sub: { ...Typography.bodySmall, color: Colors.textSecondary },
  list: { gap: Spacing.sm, marginTop: Spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 68,
    borderRadius: Radii.lg,
    backgroundColor: Colors.glass,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    paddingHorizontal: Spacing.md,
  },
  rowSelected: { backgroundColor: Colors.lowSurface, borderColor: Colors.primary },
  rowText: { gap: 2 },
  native: { ...Typography.body, color: Colors.onSurface, fontWeight: '600' },
  name: { ...Typography.caption, color: Colors.textMuted },
  footer: { marginTop: 'auto', gap: Spacing.sm },
});
