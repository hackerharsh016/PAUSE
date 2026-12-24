import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Info } from 'lucide-react-native';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { GlassSurface } from '../../src/components/GlassSurface';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { StateView } from '../../src/components/StateView';
import { useGuardianStore } from '../../src/services/guardianService';
import { Colors, Radii, Spacing, Typography } from '../../src/theme/tokens';

/** Screen 45 — Relationship status (Pending / Connected / Expired / Revoked). */
export default function RelationshipDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const rel = useGuardianStore((s) => s.relationships.find((r) => r.id === id) ?? null);
  const revoke = useGuardianStore((s) => s.revokeRelationshipLocal);

  if (!rel) {
    return (
      <AppBackground>
        <SafeAreaView style={styles.safe}>
          <ScreenHeader title="Trusted contact" />
          <View style={styles.empty}>
            <StateView
              title="Relationship not found"
              body="This trusted contact entry is no longer available."
              primaryLabel="Back to contacts"
              onPrimary={() => router.replace('/guardians')}
            />
          </View>
        </SafeAreaView>
      </AppBackground>
    );
  }

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Trusted contact" />
        <View style={styles.content}>
          <GlassSurface style={styles.card}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{rel.displayLabel.slice(0, 2).toUpperCase()}</Text>
            </View>
            <Text style={styles.name}>{rel.displayLabel}</Text>
            <Text style={styles.contact}>{rel.contactMasked}</Text>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>
                {rel.status === 'pending'
                  ? 'Waiting for acceptance'
                  : rel.status === 'accepted'
                    ? 'Connected'
                    : rel.status}
              </Text>
            </View>
            <Text style={styles.desc}>
              {rel.status === 'pending'
                ? 'No payment alerts are shared until this invitation is accepted. Expires in 48 hours.'
                : rel.status === 'accepted'
                  ? 'Active advisory contact. You can revoke access at any time.'
                  : 'This relationship is inactive and receives no alerts.'}
            </Text>
          </GlassSurface>

          <GlassSurface style={styles.infoBox}>
            <Info size={16} color={Colors.primary} />
            <Text style={styles.infoText}>
              Shared when active: payment amount, masked receiver, and risk reasons per your policy.
            </Text>
          </GlassSurface>

          <View style={styles.actions}>
            {rel.status === 'pending' || rel.status === 'accepted' ? (
              <GlassButton
                label={rel.status === 'pending' ? 'Cancel invite' : 'Revoke access'}
                variant="secondary"
                onPress={() => {
                  revoke(rel.id);
                  router.replace('/guardians');
                }}
              />
            ) : null}
            <GlassButton label="Back to contacts" variant="ghost" onPress={() => router.replace('/guardians')} />
          </View>
        </View>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  empty: { flex: 1, justifyContent: 'center', padding: Spacing.lg },
  content: { flex: 1, padding: Spacing.lg, gap: Spacing.md },
  card: { alignItems: 'center', padding: Spacing.xl, gap: Spacing.xs },
  avatar: { width: 58, height: 58, borderRadius: 29, backgroundColor: Colors.surfaceRaised, alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.xs },
  avatarText: { ...Typography.h2, color: Colors.onSurface },
  name: { ...Typography.h1, color: Colors.onSurface },
  contact: { ...Typography.bodySmall, color: Colors.textMuted },
  badge: { backgroundColor: Colors.mediumSurface, paddingHorizontal: Spacing.md, paddingVertical: 5, borderRadius: Radii.pill, marginTop: Spacing.xs },
  badgeText: { ...Typography.caption, color: Colors.medium, fontWeight: '600' },
  desc: { ...Typography.bodySmall, color: Colors.textSecondary, textAlign: 'center', marginTop: Spacing.xs },
  infoBox: { flexDirection: 'row', gap: Spacing.sm, padding: Spacing.md, alignItems: 'center' },
  infoText: { ...Typography.caption, color: Colors.textSecondary, flex: 1 },
  actions: { marginTop: 'auto', gap: Spacing.xs },
});
