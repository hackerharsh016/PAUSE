import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CheckCircle2 } from 'lucide-react-native';
import { useForm, Controller, useWatch } from 'react-hook-form';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { isValidVpaSyntax } from '../../src/lib/upiUri';
import { usePaymentDraftStore } from '../../src/stores/paymentDraftStore';
import { Colors, Radii, Spacing, Typography } from '../../src/theme/tokens';

interface FormValues {
  vpa: string;
}

/**
 * Screen 12 — Enter UPI ID (/pay/upi-id).
 * Syntax validation NEVER proves bank identity. Tracks explicit in-app paste only.
 */
export default function EnterUpiIdScreen() {
  const router = useRouter();
  const setReceiver = usePaymentDraftStore((s) => s.setReceiver);
  const [pasted, setPasted] = useState(false);

  const { control, handleSubmit, setValue } = useForm<FormValues>({
    defaultValues: { vpa: '' },
  });

  const currentVpa = useWatch({ control, name: 'vpa', defaultValue: '' });
  const syntaxOk = isValidVpaSyntax(currentVpa);

  const onSubmit = (data: FormValues) => {
    const trimmed = data.vpa.trim();
    if (!isValidVpaSyntax(trimmed)) return;
    setReceiver(
      {
        vpa: trimmed,
        displayName: null,
        source: 'upi_id',
        verificationStatus: 'unverified_syntax',
        inPauseHistory: false,
      },
      { originalUri: null, fixedAmountPaise: null, isSignedMerchant: false, pasted },
    );
    router.push('/pay/receiver');
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="UPI ID" />
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>Pay to UPI ID</Text>
          <Text style={styles.sub}>
            Enter a handle like name@bank. Recipient identity is confirmed in your payment app.
          </Text>

          <Text style={styles.label}>UPI ID</Text>
          <Controller
            control={control}
            name="vpa"
            render={({ field: { onChange, value } }) => (
              <View style={styles.inputRow}>
                <Text style={styles.at}>@</Text>
                <TextInput
                  style={styles.input}
                  value={value}
                  onChangeText={(next) => {
                    // Detect likely in-app paste (large multi-char jump) without reading clipboard
                    if (next.length - value.length > 4) setPasted(true);
                    onChange(next);
                  }}
                  placeholder="name@bank"
                  placeholderTextColor={Colors.textMuted}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                {value.length > 0 ? (
                  <GlassButton
                    label="Clear"
                    variant="ghost"
                    onPress={() => {
                      setValue('vpa', '');
                      setPasted(false);
                    }}
                    style={styles.clearBtn}
                  />
                ) : null}
              </View>
            )}
          />

          {currentVpa.trim().length > 0 ? (
            syntaxOk ? (
              <View style={styles.validRow}>
                <CheckCircle2 size={16} color={Colors.primary} />
                <Text style={styles.validText}>
                  Format looks valid (not bank identity confirmation).
                </Text>
              </View>
            ) : (
              <Text style={styles.errorText}>Enter a valid UPI ID format like name@bank.</Text>
            )
          ) : null}

          <View style={styles.footer}>
            <GlassButton
              label="Continue"
              disabled={!syntaxOk}
              onPress={handleSubmit(onSubmit)}
            />
          </View>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { flexGrow: 1, padding: Spacing.lg, gap: Spacing.md },
  title: { ...Typography.h1, color: Colors.onSurface },
  sub: { ...Typography.bodySmall, color: Colors.textSecondary },
  label: { ...Typography.label, color: Colors.textSecondary, marginTop: Spacing.sm },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    borderRadius: Radii.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    paddingHorizontal: Spacing.md,
    gap: Spacing.xs,
  },
  at: { ...Typography.h2, color: Colors.primary },
  input: { flex: 1, color: Colors.onSurface, ...Typography.body },
  clearBtn: { minHeight: 40, paddingHorizontal: Spacing.xs },
  validRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  validText: { ...Typography.caption, color: Colors.primary },
  errorText: { ...Typography.caption, color: Colors.high },
  footer: { marginTop: 'auto', paddingTop: Spacing.lg },
});
