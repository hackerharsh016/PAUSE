import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ShieldCheck } from 'lucide-react-native';
import {
  getActiveAccessToken,
  getSharedSessionStore,
  isSupabaseConfigured,
  requestSupabaseOtp,
  signInSupabasePassword,
  signUpSupabaseEmail,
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

type AuthTab = 'signup' | 'signin' | 'otp';

/**
 * Screen 03 — Create account / Sign in to PAUSE (/auth/sign-in).
 * Supports Email+Password registration, Password sign-in, and OTP sign-in via Supabase Auth.
 * Flows cleanly into /onboarding/language during onboarding. Explicitly NOT a banking login.
 */
export default function SignInScreen() {
  const router = useRouter();
  const { tab: initialTabParam } = useLocalSearchParams<{ tab?: string }>();
  const hasCompletedOnboarding = useOnboardingStore((s) => s.hasCompletedOnboarding);
  const language = useOnboardingStore((s) => s.language);
  const setSignedIn = useOnboardingStore((s) => s.setSignedIn);
  const setLocalOnlyMode = useOnboardingStore((s) => s.setLocalOnlyMode);

  const initialTab: AuthTab =
    initialTabParam === 'signin' || initialTabParam === 'otp' ? initialTabParam : 'signup';
  const [tab, setTab] = useState<AuthTab>(initialTab);
  const [fullName, setFullName] = useState('');
  const [emailOrContact, setEmailOrContact] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const nextRouteAfterAuth = () =>
    hasCompletedOnboarding ? '/(tabs)/home' : '/onboarding/language';

  const completeAuthenticatedLogin = async (userId: string, sessionStorePayload: {
    accessToken: string;
    refreshToken: string | null;
    userId: string;
    expiresAtIso: string;
  }) => {
    const store = await getSharedSessionStore();
    await store.saveSession(sessionStorePayload);
    setSignedIn(userId);
    void new PauseApiClient({
      baseUrl: DEFAULT_API_BASE,
      getAccessToken: () => getActiveAccessToken(),
      timeoutMs: 10000,
    })
      .syncProfile(language)
      .catch(() => {});
    void useGuardianStore.getState().syncWithBackend();
    router.replace(nextRouteAfterAuth());
  };

  const handleSubmit = async () => {
    const trimmedContact = emailOrContact.trim();
    setError(null);

    if (tab === 'otp') {
      if (trimmedContact.length < 5) {
        setError('Enter a valid email or mobile number for your PAUSE account.');
        return;
      }
      if (!isSupabaseConfigured()) {
        router.push({ pathname: '/auth/verify', params: { contact: trimmedContact, mode: 'otp' } });
        return;
      }
      setSubmitting(true);
      const res = await requestSupabaseOtp(trimmedContact);
      setSubmitting(false);
      if (!res.ok && res.code !== 'NOT_CONFIGURED') {
        setError(res.message);
        return;
      }
      router.push({ pathname: '/auth/verify', params: { contact: trimmedContact, mode: 'otp' } });
      return;
    }

    if (!trimmedContact.includes('@') || trimmedContact.length < 5) {
      setError('Enter a valid email address for your PAUSE account.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (!isSupabaseConfigured()) {
      setError('Supabase URL and publishable key are not configured in this build (.env).');
      return;
    }

    setSubmitting(true);
    if (tab === 'signup') {
      const res = await signUpSupabaseEmail(trimmedContact, password, fullName);
      setSubmitting(false);
      if (!res.ok) {
        setError(res.message);
        return;
      }
      if (res.status === 'authenticated') {
        await completeAuthenticatedLogin(res.session.userId, res.session);
        return;
      }
      router.push({ pathname: '/auth/verify', params: { contact: res.email, mode: 'signup' } });
      return;
    }

    const res = await signInSupabasePassword(trimmedContact, password);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    await completeAuthenticatedLogin(res.session.userId, res.session);
  };

  const primaryLabel =
    tab === 'signup'
      ? 'Create PAUSE account'
      : tab === 'signin'
        ? 'Sign in to PAUSE'
        : 'Send PAUSE code';

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="PAUSE Account" />
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={styles.title}>
              {tab === 'signup' ? 'Create your PAUSE account' : 'Sign in to PAUSE'}
            </Text>
            <Text style={styles.sub}>
              Used for online Hybrid ML risk checks and Guardian alerts. Never enter bank passwords
              or UPI PINs here.
            </Text>

            <View style={styles.segments}>
              {([
                { key: 'signup' as const, label: 'Create account' },
                { key: 'signin' as const, label: 'Sign in' },
                { key: 'otp' as const, label: 'OTP code' },
              ]).map((seg) => (
                <Pressable
                  key={seg.key}
                  style={[styles.seg, tab === seg.key && styles.segActive]}
                  onPress={() => {
                    setTab(seg.key);
                    setError(null);
                  }}
                >
                  <Text style={[styles.segText, tab === seg.key && styles.segTextActive]}>
                    {seg.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <GlassSurface style={styles.notice}>
              <ShieldCheck size={18} color={Colors.primary} />
              <Text style={styles.noticeText}>
                Separate from UPI/bank apps — used only to authenticate PAUSE cloud checks.
              </Text>
            </GlassSurface>

            {tab === 'signup' ? (
              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Your name (optional)</Text>
                <TextInput
                  style={styles.input}
                  value={fullName}
                  onChangeText={setFullName}
                  placeholder="Aarav Sharma"
                  placeholderTextColor={Colors.textMuted}
                />
              </View>
            ) : null}

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>
                {tab === 'otp' ? 'Email or mobile number' : 'Email address'}
              </Text>
              <TextInput
                style={styles.input}
                value={emailOrContact}
                onChangeText={(t) => {
                  setEmailOrContact(t);
                  if (error) setError(null);
                }}
                placeholder={tab === 'otp' ? 'you@example.com or +91 98XXXXXX10' : 'you@example.com'}
                placeholderTextColor={Colors.textMuted}
                keyboardType={tab === 'otp' ? 'default' : 'email-address'}
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            {tab !== 'otp' ? (
              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Password (min 6 characters)</Text>
                <TextInput
                  style={styles.input}
                  value={password}
                  onChangeText={(t) => {
                    setPassword(t);
                    if (error) setError(null);
                  }}
                  placeholder="••••••••"
                  placeholderTextColor={Colors.textMuted}
                  secureTextEntry
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>
            ) : null}

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <View style={styles.footer}>
              <GlassButton
                label={primaryLabel}
                loading={submitting}
                disabled={submitting}
                onPress={() => void handleSubmit()}
              />
              <GlassButton
                label="Continue in local-only mode"
                variant="secondary"
                onPress={() => {
                  setLocalOnlyMode();
                  router.push(nextRouteAfterAuth());
                }}
              />
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  content: { flexGrow: 1, padding: Spacing.lg, gap: Spacing.md },
  title: { ...Typography.h1, color: Colors.onSurface },
  sub: { ...Typography.bodySmall, color: Colors.textSecondary },
  segments: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    borderRadius: Radii.pill,
    padding: 4,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
  },
  seg: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: Radii.pill },
  segActive: { backgroundColor: Colors.surfaceRaised },
  segText: { ...Typography.caption, color: Colors.textMuted },
  segTextActive: { color: Colors.onSurface, fontWeight: '600' },
  notice: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, padding: Spacing.md },
  noticeText: { ...Typography.caption, color: Colors.textSecondary, flex: 1 },
  fieldGroup: { gap: Spacing.xs },
  label: { ...Typography.label, color: Colors.textSecondary },
  input: {
    minHeight: 54,
    borderRadius: Radii.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    color: Colors.onSurface,
    paddingHorizontal: Spacing.md,
    ...Typography.body,
  },
  error: { ...Typography.caption, color: Colors.high },
  footer: { marginTop: 'auto', paddingTop: Spacing.md, gap: Spacing.sm },
});
