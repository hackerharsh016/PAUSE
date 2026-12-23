import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GlassButton } from '../../src/components/GlassButton';
import { GlassSurface } from '../../src/components/GlassSurface';
import { ProviderSelector, type ProviderOption } from '../../src/components/ProviderSelector';
import { getUpiAdapter } from '../../modules/pause-upi-adapter/src';
import { usePaymentDraftStore } from '../../src/stores/paymentDraftStore';
import { Colors, Radii, Spacing, Typography } from '../../src/theme/tokens';

const DEMO_ADAPTER_OPTION: ProviderOption = {
  packageName: 'demo.pause.external.gpay',
  label: 'Demo handoff preview (Screen 36)',
  shortCode: 'DM',
  available: true,
  isDemoAdapter: true,
};

/**
 * Screen 19 — Choose payment app (/pay/provider). Bottom-sheet presentation.
 * Discovers real handlers via `pause-upi-adapter`; clearly labels demo fallback.
 */
export default function ChooseProviderSheet() {
  const router = useRouter();
  const current = usePaymentDraftStore((s) => s.provider);
  const setProvider = usePaymentDraftStore((s) => s.setProvider);
  const [selected, setSelected] = useState<string | null>(current?.packageName ?? null);
  const [options, setOptions] = useState<ProviderOption[]>([DEMO_ADAPTER_OPTION]);

  useEffect(() => {
    let active = true;
    void (async () => {
      const res = await getUpiAdapter().discoverHandlers();
      if (!active) return;
      const discovered: ProviderOption[] = res.handlers.map((h) => ({
        packageName: h.packageName,
        label: h.label,
        shortCode: h.label.slice(0, 2).toUpperCase(),
        available: true,
        isDemoAdapter: false,
      }));
      // Show demo option explicitly until Task 01 physical-device provider gate passes
      setOptions([...discovered, DEMO_ADAPTER_OPTION]);
    })();
    return () => {
      active = false;
    };
  }, []);

  const chosenObj = options.find((o) => o.packageName === selected) ?? null;

  return (
    <View style={styles.backdrop}>
      <Pressable style={styles.scrim} onPress={() => router.back()} />
      <SafeAreaView edges={['bottom']} style={styles.sheetWrap}>
        <GlassSurface variant="sheet" style={styles.sheet}>
          <View style={styles.handle} />
          <Text style={styles.title}>Choose how to pay</Text>
          <Text style={styles.sub}>
            Changing the app invalidates any previous check. Live personal UPI handoff stays gated
            until verified on-device.
          </Text>

          <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
            <ProviderSelector
              options={options}
              selectedPackage={selected}
              onSelect={(opt) => setSelected(opt.packageName)}
            />
          </ScrollView>

          <View style={styles.actions}>
            <GlassButton
              label="Use selected app"
              disabled={!chosenObj}
              onPress={() => {
                if (!chosenObj) return;
                setProvider({
                  packageName: chosenObj.packageName,
                  label: chosenObj.label,
                  isDemoAdapter: Boolean(chosenObj.isDemoAdapter),
                });
                router.back();
              }}
            />
            <GlassButton
              label="No compatible app?"
              variant="ghost"
              onPress={() => router.replace('/pay/provider-unavailable')}
            />
          </View>
        </GlassSurface>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: Colors.scrim },
  sheetWrap: { maxHeight: '82%' },
  sheet: {
    borderTopLeftRadius: Radii.sheet,
    borderTopRightRadius: Radii.sheet,
    gap: Spacing.sm,
    paddingBottom: Spacing.xl,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.outline,
    alignSelf: 'center',
    marginBottom: Spacing.xs,
  },
  title: { ...Typography.h2, color: Colors.onSurface },
  sub: { ...Typography.caption, color: Colors.textSecondary },
  scroll: { maxHeight: 320 },
  scrollContent: { paddingVertical: Spacing.xs },
  actions: { gap: Spacing.xs, marginTop: Spacing.sm },
});
