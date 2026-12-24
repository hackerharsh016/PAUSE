import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ExternalLink, QrCode, ShieldCheck, SearchCheck, Users } from 'lucide-react-native';
import { AppBackground } from '../src/components/AppBackground';
import { GlassButton } from '../src/components/GlassButton';
import { GlassSurface } from '../src/components/GlassSurface';
import { Colors, Radii, Spacing, Typography } from '../src/theme/tokens';

/**
 * Screen 02 — Welcome & product introduction (/welcome).
 */
export default function WelcomeScreen() {
  const router = useRouter();

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.container}>
          <Text style={styles.brand}>pause.</Text>
          <Text style={styles.hero}>Pay with confidence.</Text>

          <GlassSurface style={styles.flowCard}>
            <View style={styles.flowRow}>
              <View style={styles.flowChip}>
                <QrCode size={16} color={Colors.onSurface} />
                <Text style={styles.flowChipText}>Request</Text>
              </View>
              <View style={styles.dash} />
              <View style={styles.pausePill}>
                <View style={styles.miniBar} />
                <View style={styles.miniBar} />
              </View>
              <View style={styles.dash} />
              <View style={styles.flowChip}>
                <ExternalLink size={16} color={Colors.onSurface} />
                <Text style={styles.flowChipText}>UPI app</Text>
              </View>
            </View>
          </GlassSurface>

          <View style={styles.points}>
            <View style={styles.pointRow}>
              <View style={styles.iconWell}>
                <ShieldCheck size={20} color={Colors.onSurface} />
              </View>
              <View style={styles.pointText}>
                <Text style={styles.pointTitle}>Check before paying</Text>
                <Text style={styles.pointBody}>
                  Assess request risk before your supported UPI app opens.
                </Text>
              </View>
            </View>

            <View style={styles.pointRow}>
              <View style={styles.iconWell}>
                <SearchCheck size={20} color={Colors.onSurface} />
              </View>
              <View style={styles.pointText}>
                <Text style={styles.pointTitle}>Understand suspicious requests</Text>
                <Text style={styles.pointBody}>
                  Spot active-call pressure, new receivers, and advance-fee patterns.
                </Text>
              </View>
            </View>

            <View style={styles.pointRow}>
              <View style={styles.iconWell}>
                <Users size={20} color={Colors.onSurface} />
              </View>
              <View style={styles.pointText}>
                <Text style={styles.pointTitle}>Keep someone you trust informed</Text>
                <Text style={styles.pointBody}>
                  Send an optional advisory guardian alert on high-risk drafts.
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.footer}>
            <Text style={styles.boundary}>PAUSE does not hold money or ask for your UPI PIN.</Text>
            <GlassButton
              label="Continue"
              onPress={() => router.push('/auth/sign-in')}
            />
            <GlassButton
              label="I already have an account"
              variant="ghost"
              onPress={() => router.push({ pathname: '/auth/sign-in', params: { tab: 'signin' } })}
            />
          </View>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { flexGrow: 1, padding: Spacing.lg, gap: Spacing.xl, justifyContent: 'space-between' },
  brand: { ...Typography.h2, color: Colors.primary, marginTop: Spacing.xs },
  hero: { ...Typography.display, color: Colors.onSurface },
  flowCard: { paddingVertical: Spacing.md, paddingHorizontal: Spacing.md },
  flowRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  flowChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: Radii.sm,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
  },
  flowChipText: { ...Typography.bodySmall, color: Colors.onSurface },
  dash: { flex: 1, height: 1, backgroundColor: Colors.outline, marginHorizontal: Spacing.xs },
  pausePill: {
    width: 44,
    height: 44,
    borderRadius: Radii.sm,
    backgroundColor: Colors.lowSurface,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  miniBar: { width: 4, height: 16, borderRadius: 2, backgroundColor: Colors.primary },
  points: { gap: Spacing.lg },
  pointRow: { flexDirection: 'row', gap: Spacing.md, alignItems: 'flex-start' },
  iconWell: {
    width: 44,
    height: 44,
    borderRadius: Radii.sm,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pointText: { flex: 1, gap: 4 },
  pointTitle: { ...Typography.body, color: Colors.onSurface, fontWeight: '600' },
  pointBody: { ...Typography.bodySmall, color: Colors.textSecondary },
  footer: { gap: Spacing.sm, marginTop: Spacing.md },
  boundary: { ...Typography.caption, color: Colors.textMuted, textAlign: 'center', marginBottom: 4 },
});
