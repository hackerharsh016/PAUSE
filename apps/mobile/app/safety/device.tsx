import React, { useCallback, useEffect, useState } from 'react';
import { AppState, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Info } from 'lucide-react-native';
import { getDeviceIntelligence, type DeviceSignalSnapshot } from '../../modules/pause-device-intelligence/src';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { GlassSurface } from '../../src/components/GlassSurface';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { Colors, Spacing, Typography } from '../../src/theme/tokens';

/** Screen 51 — Device safety observed signals (/safety/device). Zero fake Play Integrity claims. */
export default function DeviceSafetySignalsScreen() {
  const router = useRouter();
  const [snap, setSnap] = useState<DeviceSignalSnapshot | null>(null);

  const refresh = useCallback(async () => {
    const res = await getDeviceIntelligence().collectSnapshot();
    setSnap(res);
  }, []);

  useEffect(() => {
    let active = true;
    void getDeviceIntelligence()
      .collectSnapshot()
      .then((res) => {
        if (active) setSnap(res);
      });
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
    });
    return () => {
      active = false;
      sub.remove();
    };
  }, [refresh]);

  const formatObs = (val: boolean | number | null | undefined, availability: string | undefined) => {
    if (availability === undefined) return 'Checking...';
    if (val === null || val === undefined) return `Unavailable (${availability})`;
    return String(val);
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Device safety" />
        <ScrollView contentContainerStyle={styles.content}>
          <GlassSurface style={styles.card}>
            <Row label="Active call state proxy" value={formatObs(snap?.activeCall.value, snap?.activeCall.availability)} />
            <Row label="Recent remote-tool install" value={formatObs(snap?.recentRemoteAppInstall.value, snap?.recentRemoteAppInstall.availability)} />
            <Row label="Recent remote-tool usage" value={formatObs(snap?.recentRemoteAppUsage.value, snap?.recentRemoteAppUsage.availability)} />
            <Row label="Comm app switches (5m)" value={formatObs(snap?.communicationAppSwitchCount.value, snap?.communicationAppSwitchCount.availability)} />
            <Row label="Screen-sharing state" value="Unsupported (never claimed)" />
            <Row label="Call audio inspection" value="Never collected" />
          </GlassSurface>

          <GlassSurface style={styles.note}>
            <Info size={16} color={Colors.medium} />
            <Text style={styles.noteText}>
              An installed remote-support app alone is not fraud, and installation does not mean
              your screen is being shared. Unavailable signals are never treated as safe.
            </Text>
          </GlassSurface>

          <View style={styles.actions}>
            <GlassButton label="Refresh checks" onPress={() => void refresh()} />
            <GlassButton label="Manage permissions" variant="secondary" onPress={() => router.push('/settings/permissions')} />
          </View>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowVal}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: Spacing.lg, gap: Spacing.md, flexGrow: 1 },
  card: { padding: Spacing.md, gap: Spacing.sm },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.sm, borderBottomWidth: 1, borderBottomColor: Colors.glassBorder, paddingBottom: Spacing.xs },
  rowLabel: { ...Typography.bodySmall, color: Colors.onSurface, flex: 1 },
  rowVal: { ...Typography.caption, color: Colors.primary, textAlign: 'right', flexShrink: 1 },
  note: { flexDirection: 'row', gap: Spacing.sm, padding: Spacing.md, alignItems: 'flex-start' },
  noteText: { ...Typography.caption, color: Colors.textSecondary, flex: 1 },
  actions: { marginTop: 'auto', gap: Spacing.xs },
});
