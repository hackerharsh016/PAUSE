import React from 'react';
import { ScrollView, Share, StyleSheet, Text, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { GlassSurface } from '../../src/components/GlassSurface';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { redactUntrustedContent } from '../../src/safety/scamChecker';
import { useSafetyStore } from '../../src/stores/safetyStore';
import { Colors, Spacing, Typography } from '../../src/theme/tokens';

/** Screen 59 — Redacted incident summary & share helper (/safety/incident). */
export default function IncidentSummaryScreen() {
  const note = useSafetyStore((s) => s.incidentNoteDraft);
  const setNote = useSafetyStore((s) => s.setIncidentNoteDraft);
  const redacted = redactUntrustedContent(note);

  const handleShare = async () => {
    const summary = [
      'PAUSE Safe Pay — Redacted Incident Summary',
      `Generated: ${new Date().toISOString()}`,
      `Summary: ${redacted || '(empty)'}`,
      'Note: No UPI PIN, OTP, raw URI, or bank password included.',
      'Official reporting: Call 1930 or visit https://cybercrime.gov.in/',
    ].join('\n');
    try {
      await Share.share({ message: summary });
    } catch {
      // User dismissed share sheet
    }
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Incident summary" />
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <GlassSurface style={styles.card}>
            <Text style={styles.label}>Optional notes (redacted before sharing)</Text>
            <TextInput
              style={styles.input}
              value={note}
              onChangeText={setNote}
              multiline
              maxLength={500}
              placeholder="Describe what happened without entering PINs, OTPs, or passwords..."
              placeholderTextColor={Colors.textMuted}
            />
          </GlassSurface>

          <GlassSurface style={styles.card}>
            <Text style={styles.label}>Redacted preview</Text>
            <Text style={styles.preview}>{redacted || 'Nothing entered yet.'}</Text>
          </GlassSurface>

          <GlassButton label="Share redacted summary" onPress={() => void handleShare()} />
          <Text style={styles.disclaimer}>
            PAUSE does not submit reports automatically. Always verify official portals before
            sharing evidence.
          </Text>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.xxl },
  card: { padding: Spacing.md, gap: Spacing.xs },
  label: { ...Typography.label, color: Colors.textSecondary },
  input: { minHeight: 110, color: Colors.onSurface, ...Typography.bodySmall, textAlignVertical: 'top' },
  preview: { ...Typography.bodySmall, color: Colors.primary },
  disclaimer: { ...Typography.caption, color: Colors.textMuted, textAlign: 'center' },
});
