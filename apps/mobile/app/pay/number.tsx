import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { GlassSurface } from '../../src/components/GlassSurface';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { Colors, Radii, Spacing, Typography } from '../../src/theme/tokens';

/**
 * Screen 14 — Pay using mobile number (/pay/number).
 * P2 honest fallback: NO fabricated mobile-to-UPI handle mapping!
 */
export default function NumberPayScreen() {
  const router = useRouter();
  const [phone, setPhone] = useState('');
  const validPhone = /^\d{10}$/.test(phone.replace(/\D/g, ''));

  const handleLookup = () => {
    if (!validPhone) return;
    router.push({
      pathname: '/pay/receiver-unresolved',
      params: {
        label: phone.trim(),
        reason:
          'Authorised mobile-number-to-UPI resolution is not configured (no partner resolver). PAUSE never guesses or invents a UPI ID suffix.',
        unavailable: '1',
      },
    });
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Mobile number" />
        <View style={styles.content}>
          <Text style={styles.title}>Pay using mobile number</Text>
          <GlassSurface variant="medium" style={styles.notice}>
            <Text style={styles.noticeText}>
              Live number lookup requires an authorised partner resolver (unavailable in this
              prototype). Local saved mappings only.
            </Text>
          </GlassSurface>

          <TextInput
            style={styles.input}
            value={phone}
            onChangeText={(t) => setPhone(t.replace(/[^\d+\s-]/g, '').slice(0, 14))}
            keyboardType="phone-pad"
            placeholder="10-digit mobile number"
            placeholderTextColor={Colors.textMuted}
          />

          <View style={styles.footer}>
            <GlassButton label="Check local mappings" disabled={!validPhone} onPress={handleLookup} />
            <GlassButton
              label="Enter UPI ID instead"
              variant="secondary"
              onPress={() => router.replace('/pay/upi-id')}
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
  notice: { padding: Spacing.md },
  noticeText: { ...Typography.bodySmall, color: Colors.medium },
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
  footer: { marginTop: 'auto', gap: Spacing.sm },
});
