import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../../src/components/AppBackground';
import { GlassButton } from '../../../src/components/GlassButton';
import { GlassSurface } from '../../../src/components/GlassSurface';
import { ScreenHeader } from '../../../src/components/ScreenHeader';
import { StateView } from '../../../src/components/StateView';
import { getAwarenessArticles } from '../../../src/safety/awarenessData';
import { useOnboardingStore } from '../../../src/stores/onboardingStore';
import { Colors, Spacing, Typography } from '../../../src/theme/tokens';

/** Screen 56 — Awareness article detail (/safety/awareness/[id]). */
export default function AwarenessArticleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const lang = useOnboardingStore((s) => s.language);
  const article = getAwarenessArticles(lang).find((a) => a.id === id) ?? null;

  if (!article) {
    return (
      <AppBackground>
        <SafeAreaView style={styles.safe}>
          <ScreenHeader title="Awareness guide" />
          <View style={styles.empty}>
            <StateView
              title="Article not found"
              body="Return to the awareness library to read available guides."
              primaryLabel="Back to library"
              onPrimary={() => router.replace('/safety/awareness')}
            />
          </View>
        </SafeAreaView>
      </AppBackground>
    );
  }

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title={article.category} />
        <ScrollView contentContainerStyle={styles.content}>
          <GlassSurface style={styles.card}>
            <Text style={styles.title}>{article.title}</Text>
            <Text style={styles.summary}>{article.summary}</Text>
            <Text style={styles.body}>{article.body}</Text>
            <Text style={styles.meta}>Content version v{article.version} · Educational only</Text>
          </GlassSurface>
          <GlassButton label="Emergency support (1930)" onPress={() => router.push('/safety/emergency')} />
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  empty: { flex: 1, justifyContent: 'center', padding: Spacing.lg },
  content: { padding: Spacing.lg, gap: Spacing.md },
  card: { padding: Spacing.lg, gap: Spacing.sm },
  title: { ...Typography.h1, color: Colors.onSurface },
  summary: { ...Typography.body, color: Colors.primary },
  body: { ...Typography.bodySmall, color: Colors.textSecondary },
  meta: { ...Typography.caption, color: Colors.textMuted, marginTop: Spacing.xs },
});
