import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ShieldCheck } from 'lucide-react-native';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { GlassSurface } from '../../src/components/GlassSurface';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { formatPaiseInrDisplay } from '../../src/lib/formatInr';
import { useGuardianStore } from '../../src/services/guardianService';
import { Colors, Radii, Spacing, Typography } from '../../src/theme/tokens';

/** Screen 43 — Trusted contacts / Guardian centre (/guardians). */
export default function GuardianCentreScreen() {
  const router = useRouter();
  const relationships = useGuardianStore((s) => s.relationships);
  const policy = useGuardianStore((s) => s.policy);
  const connectedToBackend = useGuardianStore((s) => s.connectedToBackend);

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Trusted contacts" />
        <ScrollView contentContainerStyle={styles.content}>
          <GlassSurface style={styles.statusCard}>
            <View style={styles.statusLeft}>
              <ShieldCheck size={20} color={policy.enabled ? Colors.low : Colors.medium} />
              <View style={styles.statusCopy}>
                <Text style={styles.statusTitle}>Guardian alerts</Text>
                <Text style={styles.statusSub}>
                  {connectedToBackend
                    ? policy.enabled
                      ? 'Enabled for configured drafts'
                      : 'Paused by your policy'
                    : 'Local setup mode — cloud push not connected'}
                </Text>
              </View>
            </View>
            <View style={[styles.pill, policy.enabled ? styles.pillOn : styles.pillOff]}>
              <Text style={[styles.pillText, policy.enabled ? styles.pillTextOn : styles.pillTextOff]}>
                {policy.enabled ? 'On' : 'Off'}
              </Text>
            </View>
          </GlassSurface>

          <GlassSurface style={styles.listCard}>
            {relationships.length === 0 ? (
              <Text style={styles.emptyText}>
                No trusted contacts added yet. No alerts are sent until someone accepts your invite
                and cloud push is configured.
              </Text>
            ) : (
              relationships.map((rel) => {
                const badgeStyle =
                  rel.status === 'accepted'
                    ? styles.pillOn
                    : rel.status === 'pending'
                      ? styles.pillPending
                      : styles.pillOff;
                const textStyle =
                  rel.status === 'accepted'
                    ? styles.pillTextOn
                    : rel.status === 'pending'
                      ? styles.pillTextPending
                      : styles.pillTextOff;
                return (
                  <Pressable key={rel.id} onPress={() => router.push(`/guardians/${rel.id}`)}>
                    <View style={styles.relRow}>
                      <View style={styles.avatar}>
                        <Text style={styles.avatarText}>
                          {rel.displayLabel.slice(0, 2).toUpperCase()}
                        </Text>
                      </View>
                      <View style={styles.relMid}>
                        <Text style={styles.relName}>{rel.displayLabel}</Text>
                        <Text style={styles.relSub}>
                          {rel.contactMasked} ·{' '}
                          {rel.status === 'accepted'
                            ? 'Consent verified'
                            : rel.status === 'pending'
                              ? 'Waiting for acceptance'
                              : rel.status}
                        </Text>
                      </View>
                      <View style={[styles.pill, badgeStyle]}>
                        <Text style={[styles.pillText, textStyle]}>
                          {rel.status === 'accepted'
                            ? 'Active'
                            : rel.status === 'pending'
                              ? 'Pending'
                              : rel.status}
                        </Text>
                      </View>
                    </View>
                  </Pressable>
                );
              })
            )}
          </GlassSurface>

          <GlassSurface style={styles.policyCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.policyLabel}>Alert policy</Text>
              <Text style={styles.policyMeta}>v{policy.version}</Text>
            </View>
            <Text style={styles.policyTitle}>
              {policy.notifyLevels.join(' + ')} alerts
              {policy.thresholdPaise ? ` / Above ${formatPaiseInrDisplay(policy.thresholdPaise)}` : ''}
            </Text>
            <Text style={styles.policyNote}>
              Trusted contacts act in an advisory role only. They cannot approve or block bank
              payments, and you can revoke access anytime.
            </Text>
          </GlassSurface>

          <View style={styles.actions}>
            <GlassButton label="Add contact" onPress={() => router.push('/guardians/invite')} />
            <GlassButton
              label="Manage alert policy"
              variant="secondary"
              onPress={() => router.push('/guardians/policy')}
            />
            <GlassButton
              label="View received alerts"
              variant="ghost"
              onPress={() => router.push('/notifications')}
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
  statusCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: Spacing.md, gap: Spacing.sm },
  statusLeft: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, flex: 1 },
  statusCopy: { flex: 1, gap: 2 },
  statusTitle: { ...Typography.body, color: Colors.onSurface, fontWeight: '600' },
  statusSub: { ...Typography.caption, color: Colors.textMuted },
  listCard: { padding: Spacing.md, gap: Spacing.sm },
  emptyText: { ...Typography.caption, color: Colors.textSecondary },
  relRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingVertical: Spacing.xs },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: Colors.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
  avatarText: { ...Typography.label, color: Colors.onSurface },
  relMid: { flex: 1, gap: 2 },
  relName: { ...Typography.body, color: Colors.onSurface, fontWeight: '600' },
  relSub: { ...Typography.caption, color: Colors.textMuted },
  pill: { paddingHorizontal: Spacing.sm, paddingVertical: 4, borderRadius: Radii.pill },
  pillOn: { backgroundColor: Colors.lowSurface },
  pillPending: { backgroundColor: Colors.mediumSurface },
  pillOff: { backgroundColor: Colors.surfaceRaised },
  pillText: { ...Typography.caption, fontWeight: '600' },
  pillTextOn: { color: Colors.low },
  pillTextPending: { color: Colors.medium },
  pillTextOff: { color: Colors.textMuted },
  policyCard: { padding: Spacing.md, gap: Spacing.xs },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between' },
  policyLabel: { ...Typography.caption, color: Colors.textMuted },
  policyMeta: { ...Typography.caption, color: Colors.primary },
  policyTitle: { ...Typography.body, color: Colors.onSurface, fontWeight: '600' },
  policyNote: { ...Typography.caption, color: Colors.textSecondary },
  actions: { marginTop: 'auto', gap: Spacing.xs },
});
