import React from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Info } from 'lucide-react-native';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassSurface } from '../../src/components/GlassSurface';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { PLATFORM_CAPABILITY_MATRIX } from '../../src/safety/platformCapabilities';
import { Colors, Spacing, Typography } from '../../src/theme/tokens';

/** Screen 50 — Background protection status & cross-platform capability matrix. */
export default function BackgroundProtectionStatusScreen() {
  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Background protection" />
        <ScrollView contentContainerStyle={styles.content}>
          <GlassSurface variant="medium" style={styles.card}>
            <Text style={styles.title}>Foreground-only checks active</Text>
            <Text style={styles.body}>
              Continuous background monitoring is intentionally deferred (no hidden foreground
              service, no overlay, no accessibility abuse). Signals are evaluated strictly when you
              review a payment inside PAUSE.
            </Text>
          </GlassSurface>

          <Text style={styles.secLabel}>Platform matrix (current: {Platform.OS})</Text>
          <GlassSurface style={styles.card}>
            {PLATFORM_CAPABILITY_MATRIX.map((row) => (
              <View key={row.id} style={styles.row}>
                <Text style={styles.rowTitle}>{row.label}</Text>
                <Text style={styles.rowSub}>Android: {row.androidStatus}</Text>
                <Text style={styles.rowSub}>iOS: {row.iosStatus}</Text>
              </View>
            ))}
          </GlassSurface>

          <GlassSurface style={styles.infoRow}>
            <Info size={16} color={Colors.primary} />
            <Text style={styles.infoText}>
              iOS builds remain reduced by OS design; native iOS compilation requires macOS/Xcode
              and is marked NOT RUN on Windows.
            </Text>
          </GlassSurface>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.xxl },
  card: { padding: Spacing.md, gap: Spacing.sm },
  title: { ...Typography.h2, color: Colors.onSurface },
  body: { ...Typography.bodySmall, color: Colors.textSecondary },
  secLabel: { ...Typography.label, color: Colors.textSecondary },
  row: { gap: 2, borderBottomWidth: 1, borderBottomColor: Colors.glassBorder, paddingBottom: Spacing.xs },
  rowTitle: { ...Typography.bodySmall, color: Colors.onSurface, fontWeight: '600' },
  rowSub: { ...Typography.caption, color: Colors.textMuted },
  infoRow: { flexDirection: 'row', gap: Spacing.sm, padding: Spacing.md, alignItems: 'flex-start' },
  infoText: { ...Typography.caption, color: Colors.textSecondary, flex: 1 },
});
