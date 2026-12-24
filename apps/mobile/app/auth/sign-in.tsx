import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ShieldCheck } from 'lucide-react-native';
import { isSupabaseConfigured, requestSupabaseOtp } from '../../src/auth/supabaseAuth';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { GlassSurface } from '../../src/components/GlassSurface';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { useOnboardingStore } from '../../src/stores/onboardingStore';
import { Colors, Radii, Spacing, Typography } from '../../src/theme/tokens';

/**
 * Screen 03 — Sign in / create PAUSE account (/auth/sign-in).
 * Explicitly NOT a banking login. Calls Supabase OTP when configured; supports local-only mode.
 */
export default function SignInScreen() {
  const router = useRouter();
  const setLocalOnlyMode = useOnboardingStore((s) => s.setLocalOnlyMode);
  const [phoneOrEmail, setPhoneOrEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const handleSend = async () => {
    const trimmed = phoneOrEmail.trim();
    if (trimmed.length < 5) {
      setError('Enter a valid email or mobile number for your PAUSE account.');
      return;
    }
    setError(null);
    if (!isSupabaseConfigured()) {
      router.push({ pathname: '/auth/verify', params: { contact: trimmed } });
      return;
    }
    setSending(true);
    const res = await requestSupabaseOtp(trimmed);
    setSending(false);
    if (!res.ok && res.code !== 'NOT_CONFIGURED') {
      setError(res.message);
      return;
    }
    router.push({ pathname: '/auth/verify', params: { contact: trimmed } });
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="PAUSE Account" />
        <View style={styles.content}>
          <Text style={styles.title}>Sign in to PAUSE</Text>
          <Text style={styles.sub}>
            Optional account used for online hybrid risk checks and Guardian alerts. Never enter
            bank passwords or UPI PINs here.
          </Text>

          <GlassSurface style={styles.notice}>
            <ShieldCheck size={18} color={Colors.primary} />
            <Text style={styles.noticeText}>
              PAUSE verification codes only sign into this app — they are never bank OTPs.
            </Text>
          </GlassSurface>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Mobile number or email</Text>
            <TextInput
              style={styles.input}
              value={phoneOrEmail}
              onChangeText={(t) => {
                setPhoneOrEmail(t);
                if (error) setError(null);
              }}
              placeholder="+91 98XXXXXX10 or you@example.com"
              placeholderTextColor={Colors.textMuted}
              autoCapitalize="none"
            />
            {error ? <Text style={styles.error}>{error}</Text> : null}
          </View>

          <View style={styles.footer}>
            <GlassButton
              label="Send PAUSE code"
              loading={sending}
              disabled={sending}
              onPress={() => void handleSend()}
            />
            <GlassButton
              label="Continue in local-only mode"
              variant="secondary"
              onPress={() => {
                setLocalOnlyMode();
                router.push('/onboarding/permissions');
              }}
            />
          </View>
        </View>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { flex: 1, padding: Spacing.lg, gap: Spacing.md },
  title: { ...Typography.h1, color: Colors.onSurface },
  sub: { ...Typography.bodySmall, color: Colors.textSecondary },
  notice: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, padding: Spacing.md },
  noticeText: { ...Typography.caption, color: Colors.textSecondary, flex: 1 },
  fieldGroup: { gap: Spacing.xs, marginTop: Spacing.sm },
  label: { ...Typography.label, color: Colors.textSecondary },
  input: {
    minHeight: 56,
    borderRadius: Radii.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    color: Colors.onSurface,
    paddingHorizontal: Spacing.md,
    ...Typography.body,
  },
  error: { ...Typography.caption, color: Colors.high },
  footer: { marginTop: 'auto', gap: Spacing.sm },
});
