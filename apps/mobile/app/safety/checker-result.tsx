import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { GlassSurface } from '../../src/components/GlassSurface';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { StateView } from '../../src/components/StateView';
import { useSafetyStore } from '../../src/stores/safetyStore';
import { Colors, Spacing, Typography } from '../../src/theme/tokens';

/** Screen 53 — Scam checker result (/safety/checker-result). */
export default function ScamCheckerResultScreen() {
  const router = useRouter();
  const res = useSafetyStore((s) => s.lastScamCheck);
  const setIncidentNoteDraft = useSafetyStore((s) => s.setIncidentNoteDraft);

  if (!res) {
    return (
      <AppBackground>
        <SafeAreaView style={styles.safe}>
          <ScreenHeader title="Pattern check" />
          <View style={styles.empty}>
            <StateView
              title="No check result"
              body="Paste a message or link first to inspect common scam patterns offline."
              primaryLabel="Open checker"
              onPrimary={() => router.replace('/safety/checker')}
            />
          </View>
        </SafeAreaView>
      </AppBackground>
    );
  }

  const tone =
    res.indicatorLevel === 'STRONG_PATTERN'
      ? Colors.high
      : res.indicatorLevel === 'CAUTION'
        ? Colors.medium
        : Colors.low;

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Pattern check result" />
        <ScrollView contentContainerStyle={styles.content}>
          <GlassSurface style={styles.card}>
            <Text style={[styles.level, { color: tone }]}>{res.indicatorLevel.replace(/_/g, ' ')}</Text>
            <Text style={styles.previewLabel}>Redacted preview</Text>
            <Text style={styles.preview}>{res.redactedPreview || '—'}</Text>
          </GlassSurface>

          <GlassSurface style={styles.card}>
            <Text style={styles.secTitle}>Matched patterns ({res.findings.length})</Text>
            {res.findings.length === 0 ? (
              <Text style={styles.body}>No known wording patterns matched. Still verify independently.</Text>
            ) : (
              res.findings.map((f) => (
                <View key={f.code} style={styles.finding}>
                  <Text style={styles.fTitle}>{f.code.replace(/_/g, ' ')}</Text>
                  <Text style={styles.body}>{f.explanation}</Text>
                </View>
              ))
            )}
          </GlassSurface>

          <GlassSurface style={styles.card}>
            <Text style={styles.disclaimer}>{res.disclaimer}</Text>
          </GlassSurface>

          <View style={styles.actions}>
            <GlassButton
              label="Prepare incident summary"
              variant="secondary"
              onPress={() => {
                setIncidentNoteDraft(`Pattern check: ${res.indicatorLevel}. Preview: ${res.redactedPreview}`);
                router.push('/safety/incident');
              }}
            />
            <GlassButton label="Emergency support (1930)" onPress={() => router.push('/safety/emergency')} />
          </View>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  empty: { flex: 1, justifyContent: 'center', padding: Spacing.lg },
  content: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.xxl },
  card: { padding: Spacing.md, gap: Spacing.xs },
  level: { ...Typography.h1 },
  previewLabel: { ...Typography.caption, color: Colors.textMuted },
  preview: { ...Typography.bodySmall, color: Colors.onSurface },
  secTitle: { ...Typography.label, color: Colors.textSecondary },
  finding: { borderBottomWidth: 1, borderBottomColor: Colors.glassBorder, paddingBottom: Spacing.xs, gap: 2 },
  fTitle: { ...Typography.bodySmall, color: Colors.onSurface, fontWeight: '600' },
  body: { ...Typography.caption, color: Colors.textSecondary },
  disclaimer: { ...Typography.caption, color: Colors.textMuted },
  actions: { gap: Spacing.xs },
});
