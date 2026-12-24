import React from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassSurface } from '../../src/components/GlassSurface';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { useOnboardingStore } from '../../src/stores/onboardingStore';
import { useSafetyStore } from '../../src/stores/safetyStore';
import { Colors, Spacing, Typography } from '../../src/theme/tokens';

const LANGS: { code: 'en' | 'hi' | 'mr'; label: string }[] = [
  { code: 'en', label: 'English (en-IN)' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
  { code: 'mr', label: 'मराठी (Marathi)' },
];

/** Screen 62 — Language, voice warnings & accessibility (/settings/language). */
export default function LanguageAccessibilityScreen() {
  const lang = useOnboardingStore((s) => s.language);
  const setLanguage = useOnboardingStore((s) => s.setLanguage);
  const voice = useSafetyStore((s) => s.voiceWarningsEnabled);
  const setVoice = useSafetyStore((s) => s.setVoiceWarningsEnabled);
  const highContrast = useSafetyStore((s) => s.highContrastHint);
  const setHighContrast = useSafetyStore((s) => s.setHighContrastHint);

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Language & accessibility" />
        <ScrollView contentContainerStyle={styles.content}>
          <GlassSurface style={styles.card}>
            {LANGS.map((l) => (
              <Pressable key={l.code} onPress={() => setLanguage(l.code)}>
                <View style={[styles.langRow, lang === l.code && styles.langActive]}>
                  <Text style={styles.langText}>{l.label}</Text>
                  <Text style={styles.pick}>{lang === l.code ? 'Selected' : ''}</Text>
                </View>
              </Pressable>
            ))}
          </GlassSurface>

          <GlassSurface style={styles.card}>
            <View style={styles.swRow}>
              <View style={styles.swCopy}>
                <Text style={styles.langText}>Voice warning preference</Text>
                <Text style={styles.sub}>Optional spoken cue (no sensitive amounts or IDs spoken; TTS module deferred)</Text>
              </View>
              <Switch value={voice} onValueChange={setVoice} trackColor={{ false: Colors.disabled, true: Colors.primary }} thumbColor={Colors.onSurface} />
            </View>
            <View style={styles.swRow}>
              <View style={styles.swCopy}>
                <Text style={styles.langText}>Enhanced contrast hint</Text>
                <Text style={styles.sub}>Follows OS font scaling and screen reader labels</Text>
              </View>
              <Switch value={highContrast} onValueChange={setHighContrast} trackColor={{ false: Colors.disabled, true: Colors.primary }} thumbColor={Colors.onSurface} />
            </View>
          </GlassSurface>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: Spacing.lg, gap: Spacing.md },
  card: { padding: Spacing.md, gap: Spacing.xs },
  langRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: Spacing.sm, borderRadius: 12 },
  langActive: { backgroundColor: Colors.lowSurface },
  langText: { ...Typography.bodySmall, color: Colors.onSurface, fontWeight: '600' },
  pick: { ...Typography.caption, color: Colors.primary },
  swRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: Spacing.sm, paddingVertical: 6 },
  swCopy: { flex: 1, gap: 2 },
  sub: { ...Typography.caption, color: Colors.textMuted },
});
