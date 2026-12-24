import React, { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, PermissionsAndroid, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getDeviceIntelligence, type PermissionStatesResult } from '../../modules/pause-device-intelligence/src';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { GlassSurface } from '../../src/components/GlassSurface';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { useOnboardingStore } from '../../src/stores/onboardingStore';
import { Colors, Spacing, Typography } from '../../src/theme/tokens';

/** Screen 63 — Permissions management (/settings/permissions). User-triggered; never forces access. */
export default function PermissionsManagementScreen() {
  const [perms, setPerms] = useState<PermissionStatesResult | null>(null);
  const setPermission = useOnboardingStore((s) => s.setPermission);

  const syncStorePermissions = useCallback(
    (res: PermissionStatesResult) => {
      setPerms(res);
      setPermission(
        'phoneState',
        res.phoneState === 'granted'
          ? 'granted'
          : res.phoneState === 'unsupported'
            ? 'unavailable'
            : 'denied',
      );
      setPermission(
        'usageAccess',
        res.usageAccess === 'granted'
          ? 'granted'
          : res.usageAccess === 'unsupported'
            ? 'unavailable'
            : 'denied',
      );
    },
    [setPermission],
  );

  const refresh = useCallback(async () => {
    const res = await getDeviceIntelligence().getPermissionStates();
    syncStorePermissions(res);
  }, [syncStorePermissions]);

  useEffect(() => {
    let active = true;
    void getDeviceIntelligence()
      .getPermissionStates()
      .then((res) => {
        if (active) syncStorePermissions(res);
      });
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void refresh();
    });
    return () => {
      active = false;
      sub.remove();
    };
  }, [refresh, syncStorePermissions]);

  const handleRequestCallState = async () => {
    if (Platform.OS === 'android') {
      await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.READ_PHONE_STATE);
      await refresh();
    }
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Permissions" />
        <ScrollView contentContainerStyle={styles.content}>
          <GlassSurface style={styles.card}>
            <Row title="Phone call state (optional)" value={perms?.phoneState ?? 'checking'} desc="Detects active call proxy only — never reads numbers or audio." />
            <Row title="Usage Access (special)" value={perms?.usageAccess ?? 'checking'} desc="Checks recent remote-support app usage locally on Android." />
          </GlassSurface>

          {Platform.OS === 'android' ? (
            <GlassButton label="Allow call state permission" onPress={() => void handleRequestCallState()} />
          ) : null}
          <GlassButton label="Open Android Usage Access settings" variant="secondary" onPress={() => void getDeviceIntelligence().openUsageAccessSettings()} />
          <GlassButton label="Open app OS settings" variant="ghost" onPress={() => void Linking.openSettings()} />
          <Text style={styles.note}>
            Revoking a permission immediately marks that signal unavailable (never false/safe).
          </Text>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

function Row({ title, value, desc }: { title: string; value: string; desc: string }) {
  return (
    <View style={styles.row}>
      <View style={styles.rowTop}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.val}>{value}</Text>
      </View>
      <Text style={styles.desc}>{desc}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: Spacing.lg, gap: Spacing.md },
  card: { padding: Spacing.md, gap: Spacing.sm },
  row: { gap: 2, borderBottomWidth: 1, borderBottomColor: Colors.glassBorder, paddingBottom: Spacing.xs },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.sm },
  title: { ...Typography.bodySmall, color: Colors.onSurface, fontWeight: '600', flex: 1 },
  val: { ...Typography.caption, color: Colors.primary },
  desc: { ...Typography.caption, color: Colors.textMuted },
  note: { ...Typography.caption, color: Colors.textMuted, textAlign: 'center' },
});
