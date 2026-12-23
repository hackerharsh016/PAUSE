const { withAndroidManifest } = require('expo/config-plugins');

const TARGETED_REMOTE_PACKAGES = [
  'com.anydesk.anydeskandroid',
  'com.teamviewer.quicksupport.market',
  'com.teamviewer.teamviewer.market.mobile',
  'com.carriez.flutter_hbb',
  'com.google.chromeremotedesktop',
];

const KNOWN_UPI_PACKAGES = [
  'com.google.android.apps.nbu.paisa.user',
  'com.phonepe.app',
  'net.one97.paytm',
  'in.org.npci.upiapp',
];

/**
 * Reproducible Expo config plugin (CNG-safe — survives `expo prebuild`).
 * Declares ONLY scoped <queries> and optional READ_PHONE_STATE.
 * Never adds QUERY_ALL_PACKAGES, READ_SMS, READ_CALL_LOG, or AccessibilityService.
 */
function withPauseNativeConfig(config) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;

    // Ensure optional READ_PHONE_STATE is declared once
    manifest['uses-permission'] = manifest['uses-permission'] || [];
    const hasPhonePerm = manifest['uses-permission'].some(
      (item) => item?.$?.['android:name'] === 'android.permission.READ_PHONE_STATE',
    );
    if (!hasPhonePerm) {
      manifest['uses-permission'].push({
        $: { 'android:name': 'android.permission.READ_PHONE_STATE' },
      });
    }

    // Ensure scoped <queries> block exists
    manifest.queries = manifest.queries || [];
    if (manifest.queries.length === 0) {
      manifest.queries.push({ intent: [], package: [] });
    }
    const q = manifest.queries[0];
    q.intent = q.intent || [];
    q.package = q.package || [];

    const hasUpiIntent = q.intent.some((it) => {
      const action = it?.action?.[0]?.$?.['android:name'];
      const data = it?.data?.[0]?.$;
      return (
        action === 'android.intent.action.VIEW' &&
        data?.['android:scheme'] === 'upi' &&
        data?.['android:host'] === 'pay'
      );
    });
    if (!hasUpiIntent) {
      q.intent.push({
        action: [{ $: { 'android:name': 'android.intent.action.VIEW' } }],
        data: [{ $: { 'android:scheme': 'upi', 'android:host': 'pay' } }],
      });
    }

    for (const pkg of [...KNOWN_UPI_PACKAGES, ...TARGETED_REMOTE_PACKAGES]) {
      const exists = q.package.some((p) => p?.$?.['android:name'] === pkg);
      if (!exists) {
        q.package.push({ $: { 'android:name': pkg } });
      }
    }

    return cfg;
  });
}

module.exports = withPauseNativeConfig;
