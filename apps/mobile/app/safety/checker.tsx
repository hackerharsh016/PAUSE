import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Lock } from 'lucide-react-native';
import { getActiveAccessToken } from '../../src/auth/supabaseAuth';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { GlassSurface } from '../../src/components/GlassSurface';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { analyzeScamInputOffline, type ScamCheckInputType } from '../../src/safety/scamChecker';
import { PauseApiClient } from '../../src/services/apiClient';
import { useSafetyStore } from '../../src/stores/safetyStore';
import { Colors, Radii, Spacing, Typography } from '../../src/theme/tokens';

const DEFAULT_API_BASE = process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://127.0.0.1:8000';

/** Screen 52 — Scam checker input (/safety/checker). Online-first when signed in with deterministic offline fallback. */
export default function ScamCheckerInputScreen() {
  const router = useRouter();
  const setLastScamCheck = useSafetyStore((s) => s.setLastScamCheck);
  const [tab, setTab] = useState<ScamCheckInputType>('text');
  const [input, setInput] = useState('');
  const [checking, setChecking] = useState(false);

  const handleAnalyse = async () => {
    const localRes = analyzeScamInputOffline(tab, input);
    setChecking(true);
    try {
      const token = await getActiveAccessToken();
      if (token) {
        const api = new PauseApiClient({
          baseUrl: DEFAULT_API_BASE,
          getAccessToken: async () => token,
          timeoutMs: 8000,
        });
        const online = await api.checkScamOnline({ content_type: tab, content: input });
        const level =
          online.indicator_level === 'STRONG_PATTERN' || online.indicator_level === 'CAUTION'
            ? online.indicator_level
            : 'LOW_PATTERN';
        setLastScamCheck({
          ...localRes,
          indicatorLevel: level,
          findings: online.findings.map((f) => ({
            code: f.code,
            severity: f.severity === 'high' ? 'high' : 'medium',
            explanation: f.explanation,
          })),
          redactedPreview: online.redacted_preview,
          containsUnsafeScheme: online.contains_unsafe_scheme,
          disclaimer: online.disclaimer,
        });
        router.push(tab === 'qr' ? '/safety/qr-analysis' : '/safety/checker-result');
        return;
      }
    } catch {
      // Fallback transparently to deterministic offline result below
    } finally {
      setChecking(false);
    }
    setLastScamCheck(localRes);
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
            <GlassButton
              label="Analyse content"
              loading={checking}
              disabled={!input.trim() || checking}
              onPress={() => void handleAnalyse()}
            />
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
