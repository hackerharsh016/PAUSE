import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { GlassSurface } from '../../src/components/GlassSurface';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { PRACTICE_SCENARIOS } from '../../src/safety/awarenessData';
import { Colors, Radii, Spacing, Typography } from '../../src/theme/tokens';

/** Screen 57 — Optional P2 fictional scam practice simulator (/safety/practice). Never launches UPI. */
export default function ScamPracticeScreen() {
  const [idx, setIdx] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const scenario = PRACTICE_SCENARIOS[idx];

  const isCorrect = selected === scenario.safeChoiceIndex;

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Practice drill (Fictional)" />
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>Fictional simulation — never launches UPI</Text>
          </View>

          <GlassSurface style={styles.card}>
            <Text style={styles.title}>{scenario.title}</Text>
            <Text style={styles.body}>{scenario.prompt}</Text>
          </GlassSurface>

          <View style={styles.choices}>
            {scenario.choices.map((c, i) => (
              <Pressable key={c} onPress={() => setSelected(i)}>
                <GlassSurface style={[styles.choiceRow, selected === i && styles.choiceActive]}>
                  <Text style={styles.choiceText}>{c}</Text>
                </GlassSurface>
              </Pressable>
            ))}
          </View>

          {selected !== null ? (
            <GlassSurface variant={isCorrect ? 'low' : 'medium'} style={styles.card}>
              <Text style={styles.feedbackTitle}>{isCorrect ? 'Safest choice!' : 'Worth reconsidering'}</Text>
              <Text style={styles.body}>{scenario.explanation}</Text>
            </GlassSurface>
          ) : null}

          <GlassButton
            label={idx + 1 < PRACTICE_SCENARIOS.length ? 'Next fictional drill' : 'Restart drills'}
            variant="secondary"
            onPress={() => {
              setSelected(null);
              setIdx((prev) => (prev + 1) % PRACTICE_SCENARIOS.length);
            }}
          />
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.xxl },
  badge: { alignSelf: 'flex-start', backgroundColor: Colors.mediumSurface, borderRadius: Radii.pill, paddingHorizontal: Spacing.md, paddingVertical: 5 },
  badgeText: { ...Typography.caption, color: Colors.medium, fontWeight: '600' },
  card: { padding: Spacing.md, gap: Spacing.xs },
  title: { ...Typography.h2, color: Colors.onSurface },
  body: { ...Typography.bodySmall, color: Colors.textSecondary },
  choices: { gap: Spacing.xs },
  choiceRow: { padding: Spacing.md },
  choiceActive: { borderColor: Colors.primary, backgroundColor: Colors.lowSurface },
  choiceText: { ...Typography.bodySmall, color: Colors.onSurface },
  feedbackTitle: { ...Typography.body, color: Colors.onSurface, fontWeight: '700' },
});
