import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { GlassSurface } from '../../src/components/GlassSurface';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { formatPaiseInrDisplay } from '../../src/lib/formatInr';
import { useSafetyStore } from '../../src/stores/safetyStore';
import { Colors, Spacing, Typography } from '../../src/theme/tokens';

/** Screen 54 — QR / payment-link safety analysis (/safety/qr-analysis). Never launches payment directly. */
export default function QrPaymentAnalysisScreen() {
  const router = useRouter();
  const res = useSafetyStore((s) => s.lastScamCheck);

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="QR / link analysis" />
        <ScrollView contentContainerStyle={styles.content}>
          <GlassSurface variant="medium" style={styles.card}>
            <Text style={styles.title}>
              {res?.parsedUpi ? 'Valid upi://pay format (unverified receiver)' : 'Invalid or non-UPI QR'}
            </Text>
            <Text style={styles.body}>
              {res?.parsedUpi
                ? `Fixed amount: ${res.parsedUpi.amPaise ? formatPaiseInrDisplay(res.parsedUpi.amPaise) : 'none'}. Remember: scanning a QR sends money — never scan to receive a refund.`
                : res?.upiParseError ?? 'This input is not a safe upi://pay URI.'}
            </Text>
          </GlassSurface>

          <GlassSurface style={styles.card}>
            <Text style={styles.body}>{res?.disclaimer ?? 'Offline syntax analysis only.'}</Text>
          </GlassSurface>

          <View style={styles.actions}>
            <GlassButton label="Back to Safety" onPress={() => router.replace('/safety')} />
          </View>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: Spacing.lg, gap: Spacing.md, flexGrow: 1 },
  card: { padding: Spacing.md, gap: Spacing.xs },
  title: { ...Typography.h2, color: Colors.onSurface },
  body: { ...Typography.bodySmall, color: Colors.textSecondary },
  actions: { marginTop: 'auto' },
});
