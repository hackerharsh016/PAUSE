import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  getSharedSessionStore,
  isSupabaseConfigured,
  verifySupabaseOtp,
} from '../../src/auth/supabaseAuth';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { GlassSurface } from '../../src/components/GlassSurface';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { useGuardianStore } from '../../src/services/guardianService';
import { useOnboardingStore } from '../../src/stores/onboardingStore';
import { Colors, Radii, Spacing, Typography } from '../../src/theme/tokens';

/**
 * Screen 04 — PAUSE verification code (/auth/verify).
 * Verifies Supabase Auth OTP into SecureStore when configured; reports honest unconfigured state otherwise.
 */
export default function VerifyCodeScreen() {
  const router = useRouter();
  const { contact } = useLocalSearchParams<{ contact?: string }>();
  const setSignedIn = useOnboardingStore((s) => s.setSignedIn);
  const setLocalOnlyMode = useOnboardingStore((s) => s.setLocalOnlyMode);
  const [code, setCode] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);

  const handleVerify = async () => {
    if (!/^\d{6}$/.test(code.trim())) {
      setStatus('Enter the 6-digit PAUSE code (never enter a bank OTP).');
      return;
    }
    if (!isSupabaseConfigured() || !contact) {
      setStatus(
        'Supabase Auth credentials are not configured in this local dev build. Continue in local-only mode to test payment entry.',
      );
      return;
    }
    setVerifying(true);
    const res = await verifySupabaseOtp(contact, code.trim());
    if (!res.ok) {
      setVerifying(false);
      setStatus(res.message);
      return;
    }
    const store = await getSharedSessionStore();
    await store.saveSession(res.session);
    setSignedIn(res.session.userId);
    void useGuardianStore.getState().syncWithBackend();
    setVerifying(false);
    router.replace('/onboarding/permissions');
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Verify PAUSE account" />
        <View style={styles.content}>
          <Text style={styles.title}>PAUSE verification code</Text>
          <Text style={styles.sub}>
            {contact ? `Intended account: ${contact}` : 'Enter your PAUSE app sign-in code.'}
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
              setCode(t.replace(/\D/g, '').slice(0, 6));
              if (status) setStatus(null);
            }}
            keyboardType="number-pad"
            placeholder="000000"
            placeholderTextColor={Colors.textMuted}
            maxLength={6}
          />
          {status ? <Text style={styles.status}>{status}</Text> : null}

          <View style={styles.footer}>
            <GlassButton
              label="Verify PAUSE code"
              loading={verifying}
              disabled={verifying}
              onPress={() => void handleVerify()}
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
    letterSpacing: 8,
    ...Typography.h2,
  },
  status: { ...Typography.bodySmall, color: Colors.textSecondary },
  footer: { marginTop: 'auto', gap: Spacing.sm },
});
