import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Lock } from 'lucide-react-native';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { GlassSurface } from '../../src/components/GlassSurface';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { analyzeScamInputOffline, type ScamCheckInputType } from '../../src/safety/scamChecker';
import { useSafetyStore } from '../../src/stores/safetyStore';
import { Colors, Radii, Spacing, Typography } from '../../src/theme/tokens';

/** Screen 52 — Scam checker input (/safety/checker). Zero auto URL fetch; offline pattern check. */
export default function ScamCheckerInputScreen() {
  const router = useRouter();
  const setLastScamCheck = useSafetyStore((s) => s.setLastScamCheck);
  const [tab, setTab] = useState<ScamCheckInputType>('text');
  const [input, setInput] = useState('');

  const handleAnalyse = () => {
    const res = analyzeScamInputOffline(tab, input);
    setLastScamCheck(res);
    router.push(tab === 'qr' ? '/safety/qr-analysis' : '/safety/checker-result');
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Check suspicious content" />
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.segments}>
            {([
              { key: 'text' as const, label: 'Message' },
              { key: 'link' as const, label: 'Link' },
              { key: 'qr' as const, label: 'QR URI' },
            ]).map((seg) => (
              <Pressable key={seg.key} style={[styles.seg, tab === seg.key && styles.segActive]} onPress={() => setTab(seg.key)}>
                <Text style={[styles.segText, tab === seg.key && styles.segTextActive]}>{seg.label}</Text>
              </Pressable>
            ))}
          </View>

          <GlassSurface style={styles.card}>
            <Text style={styles.label}>
              {tab === 'text' ? 'Message text' : tab === 'link' ? 'Suspicious link (never opened)' : 'QR / upi://pay string'}
            </Text>
            <TextInput
              style={styles.textArea}
              value={input}
              onChangeText={setInput}
              multiline
              maxLength={4000}
              placeholder={
                tab === 'qr'
                  ? 'upi://pay?pa=example@bank&am=499&cu=INR'
                  : 'Paste suspicious text here to inspect patterns offline...'
              }
              placeholderTextColor={Colors.textMuted}
              autoCapitalize="none"
            />
          </GlassSurface>

          <GlassSurface style={styles.infoBox}>
            <Lock size={16} color={Colors.primary} />
            <Text style={styles.infoText}>
              Only content you choose to paste is checked on-device. Links are never fetched or
              opened automatically, and inputs are not saved by default.
            </Text>
          </GlassSurface>

          <View style={styles.actions}>
            <GlassButton label="Analyse offline" disabled={!input.trim()} onPress={handleAnalyse} />
          </View>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: Spacing.lg, gap: Spacing.md, flexGrow: 1 },
  segments: { flexDirection: 'row', backgroundColor: Colors.surface, borderRadius: Radii.pill, padding: 4, borderWidth: 1, borderColor: Colors.glassBorder },
  seg: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: Radii.pill },
  segActive: { backgroundColor: Colors.surfaceRaised },
  segText: { ...Typography.caption, color: Colors.textMuted },
  segTextActive: { color: Colors.onSurface, fontWeight: '600' },
  card: { padding: Spacing.md, gap: Spacing.xs },
  label: { ...Typography.label, color: Colors.textSecondary },
  textArea: { minHeight: 140, color: Colors.onSurface, ...Typography.bodySmall, textAlignVertical: 'top' },
  infoBox: { flexDirection: 'row', gap: Spacing.sm, padding: Spacing.md, alignItems: 'flex-start' },
  infoText: { ...Typography.caption, color: Colors.textSecondary, flex: 1 },
  actions: { marginTop: 'auto' },
});
