import { getAwarenessArticles, PRACTICE_SCENARIOS } from '../src/safety/awarenessData';
import { t } from '../src/safety/i18n';
import { PLATFORM_CAPABILITY_MATRIX } from '../src/safety/platformCapabilities';
import { analyzeScamInputOffline, redactUntrustedContent } from '../src/safety/scamChecker';

describe('Safety hub, scam checker, awareness & iOS matrix (Task 09)', () => {
  test('detects strong scam patterns, unsafe schemes, and redacts sensitive fields', () => {
    const res = analyzeScamInputOffline(
      'text',
      'URGENT! You won cashback. Install AnyDesk & enter UPI PIN at https://evil.test or pay a@okaxis javascript:alert(1)',
    );
    expect(res.indicatorLevel).toBe('STRONG_PATTERN');
    expect(res.containsUnsafeScheme).toBe(true);
    expect(res.redactedPreview).not.toContain('a@okaxis');
    expect(res.redactedPreview).not.toContain('https://evil.test');
    expect(res.findings.map((f) => f.code)).toEqual(
      expect.arrayContaining([
        'URGENCY_COERCION',
        'ADVANCE_FEE_PRIZE_REFUND',
        'REMOTE_TOOL_MENTION',
        'CREDENTIAL_OR_PIN_REQUEST',
        'UNSAFE_URI_SCHEME',
      ]),
    );

    const benign = analyzeScamInputOffline('text', 'Dinner split for Friday night');
    expect(benign.indicatorLevel).toBe('LOW_PATTERN');
    expect(redactUntrustedContent('x'.repeat(5000)).length).toBeLessThanOrEqual(280);
  });

  test('analyses valid/invalid QR UPI strings offline without executing payment', () => {
    const valid = analyzeScamInputOffline('qr', 'upi://pay?pa=demo@example&am=499&cu=INR');
    expect(valid.parsedUpi?.amPaise).toBe(49900);
    expect(valid.findings.some((f) => f.code === 'QR_FIXED_AMOUNT')).toBe(true);

    const invalid = analyzeScamInputOffline('qr', 'https://not-upi.example/pay');
    expect(invalid.parsedUpi).toBeNull();
    expect(invalid.findings.some((f) => f.code === 'INVALID_UPI_URI')).toBe(true);
  });

  test('provides localized en/hi/mr copy, awareness fallback, and honest iOS restrictions', () => {
    expect(t('hi').checkSuspicious).not.toBe(t('en').checkSuspicious);
    expect(t('mr').safetyTitle).not.toBe(t('en').safetyTitle);
    expect(getAwarenessArticles('en').length).toBeGreaterThanOrEqual(4);
    expect(getAwarenessArticles('hi').length).toBeGreaterThanOrEqual(2);
    expect(getAwarenessArticles('mr').length).toBeGreaterThanOrEqual(2);
    expect(getAwarenessArticles('fr')).toEqual(getAwarenessArticles('en'));
    expect(PRACTICE_SCENARIOS.length).toBeGreaterThanOrEqual(2);

    const screenSharing = PLATFORM_CAPABILITY_MATRIX.find((r) => r.id === 'screen_sharing');
    expect(screenSharing?.currentPlatformSupported).toBe(false);
    const usage = PLATFORM_CAPABILITY_MATRIX.find((r) => r.id === 'usage_stats');
    expect(usage?.iosStatus.toLowerCase()).toContain('unsupported');
  });
});
