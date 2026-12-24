import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronRight } from 'lucide-react-native';
import { AppBackground } from '../../../src/components/AppBackground';
import { GlassButton } from '../../../src/components/GlassButton';
import { GlassSurface } from '../../../src/components/GlassSurface';
import { ScreenHeader } from '../../../src/components/ScreenHeader';
import { AWARENESS_VERSION, getAwarenessArticles } from '../../../src/safety/awarenessData';
import { useOnboardingStore } from '../../../src/stores/onboardingStore';
import { Colors, Spacing, Typography } from '../../../src/theme/tokens';

/** Screen 55 — Scam awareness library (/safety/awareness). */
export default function AwarenessLibraryScreen() {
  const router = useRouter();
  const lang = useOnboardingStore((s) => s.language);
  const articles = getAwarenessArticles(lang);

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Scam awareness" />
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.meta}>
            Reviewed educational guides · v{AWARENESS_VERSION} · Language: {lang.toUpperCase()}
          </Text>

          {articles.map((art) => (
            <Pressable key={art.id} onPress={() => router.push(`/safety/awareness/${art.id}`)}>
              <GlassSurface style={styles.card}>
                <View style={styles.cardCopy}>
                  <Text style={styles.cat}>{art.category}</Text>
                  <Text style={styles.title}>{art.title}</Text>
                  <Text style={styles.summary}>{art.summary}</Text>
                </View>
                <ChevronRight size={18} color={Colors.textMuted} />
              </GlassSurface>
            </Pressable>
          ))}

          <GlassButton
            label="Try fictional practice quiz (P2)"
            variant="secondary"
            onPress={() => router.push('/safety/practice')}
          />
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: Spacing.lg, gap: Spacing.sm, paddingBottom: Spacing.xxl },
  meta: { ...Typography.caption, color: Colors.textMuted },
  card: { flexDirection: 'row', alignItems: 'center', padding: Spacing.md, gap: Spacing.sm },
  cardCopy: { flex: 1, gap: 4 },
  cat: { ...Typography.caption, color: Colors.primary, fontWeight: '600' },
  title: { ...Typography.body, color: Colors.onSurface, fontWeight: '600' },
  summary: { ...Typography.caption, color: Colors.textSecondary },
});
