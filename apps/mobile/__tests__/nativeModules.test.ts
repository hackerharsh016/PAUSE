import { createDeviceIntelligenceFallback } from '../modules/pause-device-intelligence/src';
import { createUpiAdapterFallback, redactUriForLog } from '../modules/pause-upi-adapter/src';

describe('native module safe fallbacks', () => {
  test('device intelligence fallback exposes explicit unavailable reasons (never false)', async () => {
    const dev = createDeviceIntelligenceFallback('test_unavailable');
    const call = await dev.probeCallState();
    expect(call.availability).toBe('unsupported');
    expect(call.isOffHookProxy).toBeNull();
    expect(call.unavailableReason).toBe('test_unavailable');

    const usage = await dev.probeUsageAccess();
    expect(usage.availability).toBe('unsupported');
    expect(usage.hasUsageAccess).toBeNull();

    const caps = await dev.getCapabilities();
    expect(caps.activeScreenSharingSupported).toBe(false);
    expect(caps.callAudioSupported).toBe(false);
  });

  test('UPI adapter fallback respects dry-run and redacts sensitive fields', async () => {
    const adapter = createUpiAdapterFallback('no_native_bridge');
    const disc = await adapter.discoverHandlers();
    expect(disc.handlers).toEqual([]);
    expect(disc.availability).toBe('unsupported');

    const res = await adapter.launchUri({
      uri: 'upi://pay?pa=real.person%40okaxis&pn=Real%20Name&am=10.00&cu=INR',
      packageName: 'com.google.android.apps.nbu.paisa.user',
      dryRun: true,
      ownerConfirmed: false,
    });
    expect(res.status).toBe('DRY_RUN');
    expect(res.redactedUri).not.toContain('real.person');
    expect(res.redactedUri).not.toContain('Real');
    expect(redactUriForLog('upi://pay?pa=a%40b&tr=SECRET123&am=5.00')).not.toContain('SECRET123');
  });
});
