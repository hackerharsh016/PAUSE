import React, { useState } from 'react';
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { getDeviceIntelligence } from '../modules/pause-device-intelligence/src';
import { getUpiAdapter } from '../modules/pause-upi-adapter/src';
import {
  buildDummyUpiUri,
  evaluateLaunchGate,
  parseDecimalInrToPaise,
  parseUpiUri,
  redactUpiUri,
} from '../src/lib/upiUri';

/**
 * Dev-only Intent Lab & native capability probe (Task 01).
 *
 * - Defaults strictly to DRY RUN.
 * - Uses fictional dummy receiver only.
 * - Never executes real transfers or imitates a provider PIN screen.
 * - Redacts pa/pn/tn/sign/tr/tid in visible logs.
 */
export default function IntentLabScreen() {
  const [dummyVpa, setDummyVpa] = useState('demo.receiver@example');
  const [dummyName, setDummyName] = useState('Demo Merchant');
  const [dummyAmount, setDummyAmount] = useState('1.00');
  const [selectedPkg, setSelectedPkg] = useState('');
  const [logs, setLogs] = useState<string[]>([
    'Intent Lab ready (DRY RUN default). No live payment execution enabled.',
  ]);
  const [discoveredPackages, setDiscoveredPackages] = useState<string[]>([]);

  const pushLog = (line: string) => {
    setLogs((prev) => [`[${new Date().toISOString().slice(11, 19)}] ${line}`, ...prev].slice(0, 30));
  };

  const runCapabilityProbe = async () => {
    const dev = getDeviceIntelligence();
    const caps = await dev.getCapabilities();
    const perms = await dev.getPermissionStates();
    const call = await dev.probeCallState();
    const usage = await dev.probeUsageAccess();
    const remote = await dev.probeTargetedRemoteApps();
    pushLog(`CAPS platform=${caps.platform} api=${String(caps.apiLevel)} telephony=${caps.telephonySupported}`);
    pushLog(`PERMS phone=${perms.phoneState} usage=${perms.usageAccess}`);
    pushLog(`CALL avail=${call.availability} offHook=${String(call.isOffHookProxy)} reason=${String(call.unavailableReason)}`);
    pushLog(`USAGE avail=${usage.availability} reason=${String(usage.unavailableReason)}`);
    pushLog(`REMOTE checked=${remote.checkedPackageCount} visible=${String(remote.visibleTargetedToolCount)} avail=${remote.availability}`);
  };

  const runDiscover = async () => {
    const upi = getUpiAdapter();
    const res = await upi.discoverHandlers();
    const pkgs = res.handlers.map((h) => h.packageName);
    setDiscoveredPackages(pkgs);
    pushLog(
      `DISCOVER avail=${res.availability} count=${pkgs.length} pkgs=${pkgs.join(',') || 'none'} reason=${String(res.unavailableReason)}`,
    );
  };

  const runDryRunProbe = async () => {
    const money = parseDecimalInrToPaise(dummyAmount);
    if (!money.ok) {
      pushLog(`AMOUNT_REJECTED ${money.code}: ${money.message}`);
      return;
    }
    const built = buildDummyUpiUri({
      pa: dummyVpa,
      pn: dummyName,
      amountPaise: money.paise,
      tn: 'PAUSE Task 01 Dry Run',
    });
    if (!built.ok) {
      pushLog(`BUILD_REJECTED ${built.message}`);
      return;
    }
    const parsed = parseUpiUri(built.uri);
    const gate = evaluateLaunchGate({
      devMode: __DEV__,
      dryRun: true,
      ownerConfirmed: false,
      requestedPackage: selectedPkg.trim() || null,
      availablePackages: discoveredPackages,
      uriParseOk: parsed.ok,
    });
    const upi = getUpiAdapter();
    const canOpen = await upi.canOpenUri(built.uri, selectedPkg.trim() || null);
    const res = await upi.launchUri({
      uri: built.uri,
      packageName: selectedPkg.trim() || null,
      dryRun: true,
      ownerConfirmed: false,
    });
    pushLog(`DRY_RUN gate=${gate.allowed ? gate.mode : gate.code} canOpen=${canOpen.canOpen} (${canOpen.reason})`);
    pushLog(`REDACTED_URI ${redactUpiUri(built.uri)}`);
    pushLog(`RESULT ${res.status}: ${res.detail}`);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.banner}>
          <Text style={styles.bannerTitle}>DEV-ONLY · DRY RUN DEFAULT</Text>
          <Text style={styles.bannerText}>
            Live UPI handoff is disabled in Task 01 until physical-device compatibility and owner
            confirmation are completed.
          </Text>
        </View>

        <Text style={styles.label}>Dummy VPA (fictional)</Text>
        <TextInput
          style={styles.input}
          value={dummyVpa}
          onChangeText={setDummyVpa}
          autoCapitalize="none"
          placeholder="demo.receiver@example"
          placeholderTextColor="#9BAEB1"
        />

        <Text style={styles.label}>Dummy Payee Name</Text>
        <TextInput
          style={styles.input}
          value={dummyName}
          onChangeText={setDummyName}
          placeholder="Demo Merchant"
          placeholderTextColor="#9BAEB1"
        />

        <Text style={styles.label}>Amount (INR, positive decimal)</Text>
        <TextInput
          style={styles.input}
          value={dummyAmount}
          onChangeText={setDummyAmount}
          keyboardType="decimal-pad"
          placeholder="1.00"
          placeholderTextColor="#9BAEB1"
        />

        <Text style={styles.label}>Target Package (optional)</Text>
        <TextInput
          style={styles.input}
          value={selectedPkg}
          onChangeText={setSelectedPkg}
          autoCapitalize="none"
          placeholder="com.google.android.apps.nbu.paisa.user"
          placeholderTextColor="#9BAEB1"
        />

        <Pressable accessibilityRole="button" style={styles.primaryBtn} onPress={runDryRunProbe}>
          <Text style={styles.primaryBtnText}>Validate &amp; Dry-Run URI</Text>
        </Pressable>

        <View style={styles.row}>
          <Pressable accessibilityRole="button" style={styles.secondaryBtn} onPress={runDiscover}>
            <Text style={styles.secondaryBtnText}>Discover UPI Apps</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            style={styles.secondaryBtn}
            onPress={runCapabilityProbe}
          >
            <Text style={styles.secondaryBtnText}>Probe Device Signals</Text>
          </Pressable>
        </View>

        <View style={styles.logBox}>
          <Text style={styles.logTitle}>Redacted Output Log</Text>
          {logs.map((line, idx) => (
            <Text key={`${idx}-${line.slice(0, 12)}`} style={styles.logLine}>
              {line}
            </Text>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#091419' },
  container: { padding: 20, gap: 12 },
  banner: {
    borderRadius: 16,
    backgroundColor: '#392F24',
    borderWidth: 1,
    borderColor: '#E8B978',
    padding: 14,
    gap: 4,
  },
  bannerTitle: { color: '#E8B978', fontSize: 13, fontWeight: '700' },
  bannerText: { color: '#F4F5EF', fontSize: 13, lineHeight: 18 },
  label: { color: '#B6C8C8', fontSize: 13, fontWeight: '600', marginTop: 4 },
  input: {
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: '#14272D',
    borderWidth: 1,
    borderColor: 'rgba(216,242,233,0.16)',
    color: '#F4F5EF',
    paddingHorizontal: 14,
    fontSize: 15,
  },
  primaryBtn: {
    minHeight: 56,
    borderRadius: 16,
    backgroundColor: '#C1E7D8',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  primaryBtnText: { color: '#102B27', fontSize: 16, fontWeight: '700' },
  row: { flexDirection: 'row', gap: 10 },
  secondaryBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: '#20363B',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  secondaryBtnText: { color: '#F4F5EF', fontSize: 13, fontWeight: '600', textAlign: 'center' },
  logBox: {
    borderRadius: 16,
    backgroundColor: '#071014',
    borderWidth: 1,
    borderColor: '#597478',
    padding: 14,
    gap: 6,
    marginTop: 8,
  },
  logTitle: { color: '#C1E7D8', fontSize: 13, fontWeight: '700', marginBottom: 4 },
  logLine: { color: '#B6C8C8', fontSize: 12, fontFamily: 'monospace' },
});
