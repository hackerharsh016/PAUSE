import React from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassSurface } from '../../src/components/GlassSurface';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { Colors, Spacing, Typography } from '../../src/theme/tokens';

/** Screen 65 — Help, legal & about PAUSE (/settings/help). Zero certification or bank-fraud-guarantee claims. */
export default function HelpAboutScreen() {
  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Help & about" />
        <ScrollView contentContainerStyle={styles.content}>
          <GlassSurface style={styles.card}>
            <Text style={styles.title}>PAUSE Safe Pay (v0.1.0 prototype)</Text>
            <Text style={styles.body}>
              PAUSE Safe Pay is an independent pre-payment scam prevention tool. It does not process
              payments, hold bank funds, authenticate UPI PINs, or confirm bank settlement.
            </Text>
          </GlassSurface>

          <GlassSurface style={styles.card}>
            <Text style={styles.h}>Model &amp; score disclosure</Text>
            <Text style={styles.body}>
              Current ML artefacts are trained on a synthetic v1 dataset for prototype research.
              Risk scores (0–100) are heuristic indicators — NOT calibrated real-world fraud
              probabilities and NOT a regulatory certification.
            </Text>
          </GlassSurface>

          <GlassSurface style={styles.card}>
            <Text style={styles.h}>Official India cybercrime reporting</Text>
            <Text style={styles.body}>
              Helpline: 1930 (24/7 toll-free, MHA/I4C) · Portal: https://cybercrime.gov.in/
              (verified 2026-12-24).
            </Text>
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
  title: { ...Typography.h2, color: Colors.onSurface },
  h: { ...Typography.bodySmall, color: Colors.primary, fontWeight: '600' },
  body: { ...Typography.bodySmall, color: Colors.textSecondary },
});
