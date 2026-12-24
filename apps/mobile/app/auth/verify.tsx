import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  getActiveAccessToken,
  getSharedSessionStore,
  isSupabaseConfigured,
  requestSupabaseOtp,
  verifySupabaseOtp,
} from '../../src/auth/supabaseAuth';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { GlassSurface } from '../../src/components/GlassSurface';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { PauseApiClient } from '../../src/services/apiClient';
import { useGuardianStore } from '../../src/services/guardianService';
import { useOnboardingStore } from '../../src/stores/onboardingStore';
import { Colors, Radii, Spacing, Typography } from '../../src/theme/tokens';

const DEFAULT_API_BASE = process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://127.0.0.1:8000';

/**
 * Screen 04 — PAUSE verification code (/auth/verify).
 * Supports 6–8 digit Supabase OTP or signup email confirmation tokens into SecureStore.
 */
export default function VerifyCodeScreen() {
  const router = useRouter();
  const { contact, mode } = useLocalSearchParams<{ contact?: string; mode?: string }>();
  const hasCompletedOnboarding = useOnboardingStore((s) => s.hasCompletedOnboarding);
  const language = useOnboardingStore((s) => s.language);
  const setSignedIn = useOnboardingStore((s) => s.setSignedIn);
  const setLocalOnlyMode = useOnboardingStore((s) => s.setLocalOnlyMode);
  const [code, setCode] = useState('');
  const [status, setStatus] = useState<string | null>(
    mode === 'signup'
      ? 'Account created! Enter the 6–8 digit verification code from your email, or click the email confirmation link and sign in with your password.'
      : null,
  );
  const [verifying, setVerifying] = useState(false);

  const nextRoute = () => (hasCompletedOnboarding ? '/(tabs)/home' : '/onboarding/language');

  const handleVerify = async () => {
    if (!/^\d{6,8}$/.test(code.trim())) {
      setStatus('Enter the 6–8 digit PAUSE verification code (never enter a bank OTP).');
      return;
    }
    if (!isSupabaseConfigured() || !contact) {
      setStatus(
        'Supabase Auth credentials are not configured in this build. Continue in local-only mode or rebuild with .env configured.',
      );
      return;
    }
    setVerifying(true);
    const otpType = mode === 'signup' ? 'signup' : undefined;
    const res = await verifySupabaseOtp(contact, code.trim(), fetch, otpType);
    if (!res.ok) {
      setVerifying(false);
      setStatus(res.message);
      return;
    }
    const store = await getSharedSessionStore();
    await store.saveSession(res.session);
    setSignedIn(res.session.userId);
    void new PauseApiClient({
      baseUrl: DEFAULT_API_BASE,
      getAccessToken: () => getActiveAccessToken(),
      timeoutMs: 10000,
    })
      .syncProfile(language)
      .catch(() => {});
    void useGuardianStore.getState().syncWithBackend();
    setVerifying(false);
    router.replace(nextRoute());
  };

  const handleResend = async () => {
    if (!contact || !isSupabaseConfigured()) return;
    setVerifying(true);
    const res = await requestSupabaseOtp(contact);
    setVerifying(false);
    setStatus(res.ok ? `Sent a fresh verification code to ${contact}.` : res.message);
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Verify PAUSE account" />
        <View style={styles.content}>
          <Text style={styles.title}>PAUSE verification code</Text>
          <Text style={styles.sub}>
            {contact ? `Intended account: ${contact}` : 'Enter your PAUSE app verification code.'}
          </Text>

          <GlassSurface variant="medium" style={styles.warn}>
            <Text style={styles.warnText}>
              Not a bank OTP. Do not share verification codes with anyone on a call.
            </Text>
          </GlassSurface>

          <TextInput
            style={styles.input}
            value={code}
            onChangeText={(t) => {
              setCode(t.replace(/\D/g, '').slice(0, 8));
              if (status) setStatus(null);
            }}
            keyboardType="number-pad"
            placeholder="000000"
            placeholderTextColor={Colors.textMuted}
            maxLength={8}
          />
          {status ? <Text style={styles.status}>{status}</Text> : null}

          <View style={styles.footer}>
            <GlassButton
              label="Verify PAUSE code"
              loading={verifying}
              disabled={verifying}
              onPress={() => void handleVerify()}
            />
            {contact ? (
              <GlassButton
                label="Resend verification code"
                variant="secondary"
                disabled={verifying}
                onPress={() => void handleResend()}
              />
            ) : null}
            <GlassButton
              label="Sign in with password instead"
              variant="ghost"
              onPress={() => router.replace('/auth/sign-in')}
            />
            <GlassButton
              label="Continue in local-only mode"
              variant="ghost"
              onPress={() => {
                setLocalOnlyMode();
                router.push(nextRoute());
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
  warn: { padding: Spacing.md },
  warnText: { ...Typography.bodySmall, color: Colors.medium },
  input: {
    minHeight: 56,
    borderRadius: Radii.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    color: Colors.onSurface,
    paddingHorizontal: Spacing.md,
    textAlign: 'center',
    letterSpacing: 6,
    ...Typography.h2,
  },
  status: { ...Typography.bodySmall, color: Colors.textSecondary },
  footer: { marginTop: 'auto', gap: Spacing.xs },
});
