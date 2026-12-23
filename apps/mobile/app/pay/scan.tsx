import React, { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../src/components/AppBackground';
import { GlassButton } from '../../src/components/GlassButton';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { parseUpiUri } from '../../src/lib/upiUri';
import { useOnboardingStore } from '../../src/stores/onboardingStore';
import { usePaymentDraftStore } from '../../src/stores/paymentDraftStore';
import { Colors, Radii, Spacing, Typography } from '../../src/theme/tokens';

/**
 * Screen 10 — QR scanner (/pay/scan).
 * Uses strict `parseUpiUri`, stops camera on blur, preserves signed URI byte-for-byte,
 * never auto-opens decoded URLs.
 */
export default function QrScannerScreen() {
  const router = useRouter();
  const [permission, requestPermission] = useCameraPermissions();
  const setPermission = useOnboardingStore((s) => s.setPermission);
  const setReceiver = usePaymentDraftStore((s) => s.setReceiver);
  const [isFocused, setIsFocused] = useState(true);
  const handledRef = useRef(false);

  useFocusEffect(
    React.useCallback(() => {
      handledRef.current = false;
      setIsFocused(true);
      return () => {
        setIsFocused(false);
      };
    }, []),
  );

  const handleBarcode = ({ data }: { data: string }) => {
    if (handledRef.current) return;
    handledRef.current = true;
    const parsed = parseUpiUri(data);
    if (!parsed.ok) {
      router.push({ pathname: '/pay/scan/error', params: { reason: parsed.message } });
      return;
    }
    const req = parsed.request;
    setReceiver(
      {
        vpa: req.pa,
        displayName: req.pn,
        source: 'qr',
        verificationStatus: 'qr_unverified_pn',
        inPauseHistory: false,
      },
      {
        originalUri: req.originalUri,
        fixedAmountPaise: req.amPaise,
        fixedAmountRaw: req.amExactDecimal ?? undefined,
        isSignedMerchant: req.isSignedOrMerchant,
      },
    );
    router.push('/pay/receiver');
  };

  if (!permission?.granted) {
    return (
      <AppBackground>
        <SafeAreaView style={styles.safe}>
          <ScreenHeader title="Scan UPI QR" />
          <View style={styles.permBox}>
            <Text style={styles.permTitle}>Camera access for QR scanning</Text>
            <Text style={styles.permSub}>
              PAUSE only opens the camera on this screen and never saves photos or runs in the
              background.
            </Text>
            <GlassButton
              label="Allow camera"
              onPress={async () => {
                const res = await requestPermission();
                setPermission('camera', res.granted ? 'granted' : 'denied');
                if (!res.granted) {
                  router.push({
                    pathname: '/pay/scan/error',
                    params: { reason: 'Camera permission was not granted.', denied: '1' },
                  });
                }
              }}
            />
            <GlassButton
              label="Enter UPI ID instead"
              variant="secondary"
              onPress={() => router.replace('/pay/upi-id')}
            />
          </View>
        </SafeAreaView>
      </AppBackground>
    );
  }

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Scan UPI QR" />
        <View style={styles.scannerWrap}>
          <View style={styles.frame}>
            {isFocused ? (
              <CameraView
                style={StyleSheet.absoluteFill}
                barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                onBarcodeScanned={handleBarcode}
              />
            ) : null}
          </View>
          <Text style={styles.hint}>Place a UPI QR inside the frame</Text>
          <Text style={styles.subHint}>No URL or payment app launches automatically.</Text>
        </View>
        <View style={styles.bottomActions}>
          <GlassButton
            label="Enter UPI ID instead"
            variant="secondary"
            onPress={() => router.push('/pay/upi-id')}
          />
        </View>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  permBox: { flex: 1, padding: Spacing.lg, justifyContent: 'center', gap: Spacing.md },
  permTitle: { ...Typography.h2, color: Colors.onSurface },
  permSub: { ...Typography.bodySmall, color: Colors.textSecondary },
  scannerWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md, padding: Spacing.lg },
  frame: {
    width: 264,
    height: 264,
    borderRadius: Radii.xl,
    borderWidth: 2,
    borderColor: Colors.primary,
    overflow: 'hidden',
    backgroundColor: Colors.backgroundDeep,
  },
  hint: { ...Typography.body, color: Colors.onSurface },
  subHint: { ...Typography.caption, color: Colors.textMuted },
  bottomActions: { padding: Spacing.lg },
});
