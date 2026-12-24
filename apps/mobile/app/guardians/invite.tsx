import React, { useState } from 'react';
import { ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { GlassSurface } from '../../src/components/GlassSurface';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { maskContactHint, useGuardianStore } from '../../src/services/guardianService';
import { Colors, Radii, Spacing, Typography } from '../../src/theme/tokens';

/**
 * Screen 44 — Add / invite trusted contact (/guardians/invite).
 * Zero bulk contact upload; explicit native share action only.
 */
export default function InviteGuardianScreen() {
  const router = useRouter();
  const upsertRelationship = useGuardianStore((s) => s.upsertRelationship);
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleInvite = async () => {
    const cleanName = name.trim();
    const cleanContact = contact.trim();
    if (cleanName.length < 1) {
      setError('Enter a contact display label.');
      return;
    }
    if (cleanContact.length < 4) {
      setError('Enter a valid phone number or email hint.');
      return;
    }
    setError(null);
    const id = `rel-${Date.now()}`;
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 48 * 3600 * 1000).toISOString();
    upsertRelationship({
      id,
      senderId: 'local-user',
      guardianId: null,
      status: 'pending',
      displayLabel: cleanName,
      contactMasked: maskContactHint(cleanContact),
      expiresAt,
      createdAt: now.toISOString(),
    });
    // Explicit user-initiated native share (never claims SMS sent automatically)
    try {
      await Share.share({
        message: `Join me on PAUSE Safe Pay as an advisory trusted contact. Invitations expire in 48 hours. (Connect cloud backend to generate a live single-use token.)`,
      });
    } catch {
      // User dismissed share sheet — relationship stays pending locally
    }
    router.replace(`/guardians/${id}`);
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Add trusted contact" />
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.label}>Name</Text>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="e.g. Aai or Ramesh"
            placeholderTextColor={Colors.textMuted}
            maxLength={60}
          />

          <Text style={styles.label}>Phone number or email</Text>
          <TextInput
            style={styles.input}
            value={contact}
            onChangeText={setContact}
            placeholder="98765 43210 or name@example.com"
            placeholderTextColor={Colors.textMuted}
            maxLength={120}
            autoCapitalize="none"
          />

          <GlassSurface style={styles.sharedCard}>
            <Text style={styles.sharedTitle}>Shared in alerts only</Text>
            <View style={styles.chips}>
              {['Amount', 'Masked receiver', 'Risk reasons'].map((c) => (
                <View key={c} style={styles.chip}>
                  <Text style={styles.chipText}>{c}</Text>
                </View>
              ))}
            </View>
            <Text style={styles.sharedNote}>
              Your contact stays inactive until they accept. Full UPI ID, raw URIs, PINs, and bank
              details are never shared. No contacts are bulk uploaded.
            </Text>
          </GlassSurface>

          {error ? <Text style={styles.err}>{error}</Text> : null}

          <View style={styles.actions}>
            <GlassButton label="Share invitation" onPress={() => void handleInvite()} />
            <GlassButton label="Cancel" variant="secondary" onPress={() => router.back()} />
          </View>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: Spacing.lg, gap: Spacing.md, flexGrow: 1 },
  label: { ...Typography.label, color: Colors.textSecondary },
  input: { minHeight: 52, borderRadius: Radii.md, backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.glassBorder, color: Colors.onSurface, paddingHorizontal: Spacing.md, ...Typography.body },
  sharedCard: { padding: Spacing.md, gap: Spacing.sm, marginTop: Spacing.xs },
  sharedTitle: { ...Typography.bodySmall, color: Colors.onSurface, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs },
  chip: { borderWidth: 1, borderColor: Colors.outline, borderRadius: Radii.pill, paddingHorizontal: Spacing.sm, paddingVertical: 4 },
  chipText: { ...Typography.caption, color: Colors.primary },
  sharedNote: { ...Typography.caption, color: Colors.textMuted },
  err: { ...Typography.caption, color: Colors.high },
  actions: { marginTop: 'auto', gap: Spacing.xs },
});
