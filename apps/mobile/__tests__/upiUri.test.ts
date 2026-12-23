import {
  MAX_AMOUNT_PAISE,
  buildDummyUpiUri,
  evaluateLaunchGate,
  formatPaiseToExactDecimal,
  isValidVpaSyntax,
  parseDecimalInrToPaise,
  parseUpiUri,
  redactUpiUri,
  redactVpa,
} from '../src/lib/upiUri';

describe('parseDecimalInrToPaise / formatPaiseToExactDecimal', () => {
  test('parses integer and decimal strings without floating-point drift', () => {
    expect(parseDecimalInrToPaise('19.99')).toEqual({
      ok: true,
      paise: 1999,
      exactDecimalInr: '19.99',
    });
    expect(parseDecimalInrToPaise('500')).toEqual({
      ok: true,
      paise: 50000,
      exactDecimalInr: '500.00',
    });
    expect(parseDecimalInrToPaise('0.01')).toEqual({
      ok: true,
      paise: 1,
      exactDecimalInr: '0.01',
    });
    expect(parseDecimalInrToPaise('10.5')).toEqual({
      ok: true,
      paise: 1050,
      exactDecimalInr: '10.50',
    });
    expect(formatPaiseToExactDecimal(MAX_AMOUNT_PAISE)).toBe('99999999.99');
  });

  test('rejects zero, negative, sign, exponent, commas, >2 decimals, overflow', () => {
    expect(parseDecimalInrToPaise('')).toMatchObject({ ok: false, code: 'EMPTY' });
    expect(parseDecimalInrToPaise('0')).toMatchObject({ ok: false, code: 'ZERO_OR_NEGATIVE' });
    expect(parseDecimalInrToPaise('0.00')).toMatchObject({ ok: false, code: 'ZERO_OR_NEGATIVE' });
    expect(parseDecimalInrToPaise('-10')).toMatchObject({ ok: false, code: 'INVALID_FORMAT' });
    expect(parseDecimalInrToPaise('+10')).toMatchObject({ ok: false, code: 'INVALID_FORMAT' });
    expect(parseDecimalInrToPaise('1e5')).toMatchObject({ ok: false, code: 'INVALID_FORMAT' });
    expect(parseDecimalInrToPaise('1,000')).toMatchObject({ ok: false, code: 'INVALID_FORMAT' });
    expect(parseDecimalInrToPaise('12.345')).toMatchObject({ ok: false, code: 'TOO_MANY_DECIMALS' });
    expect(parseDecimalInrToPaise('100000000.00')).toMatchObject({ ok: false, code: 'OVERFLOW' });
  });
});

describe('parseUpiUri & buildDummyUpiUri', () => {
  test('builds and escapes dummy URI cleanly without inventing merchant/sign fields', () => {
    const built = buildDummyUpiUri({
      pa: 'demo.user@example',
      pn: 'Demo Shop & Co',
      amountPaise: 50025,
      tn: 'Test note 100%',
    });
    expect(built.ok).toBe(true);
    if (!built.ok) return;
    expect(built.uri).toBe(
      'upi://pay?pa=demo.user%40example&pn=Demo%20Shop%20%26%20Co&am=500.25&cu=INR&tn=Test%20note%20100%25',
    );
    expect(built.uri).not.toContain('sign=');
    expect(built.uri).not.toContain('mc=');
    expect(built.uri).not.toContain('tr=');
  });

  test('preserves valid signed merchant URI byte-for-byte', () => {
    const signed =
      'upi://pay?pa=merchant%40example&pn=Demo%20Store&mc=1234&tr=TXN123&am=250.00&cu=INR&sign=AbC123%2B%3D';
    const parsed = parseUpiUri(signed);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.request.originalUri).toBe(signed);
    expect(parsed.request.isFixedAmount).toBe(true);
    expect(parsed.request.isSignedOrMerchant).toBe(true);
    expect(parsed.request.amPaise).toBe(25000);
    expect(parsed.request.amExactDecimal).toBe('250.00');
  });

  test('rejects duplicate parameters, unsafe schemes, fragments, userinfo, and wrong currency', () => {
    expect(parseUpiUri('https://example.com/pay?pa=a@b')).toMatchObject({
      ok: false,
      code: 'UNSAFE_SCHEME_OR_HOST',
    });
    expect(parseUpiUri('upi://collect?pa=a@b')).toMatchObject({
      ok: false,
      code: 'UNSAFE_SCHEME_OR_HOST',
    });
    expect(parseUpiUri('upi://user@pay?pa=a@b')).toMatchObject({
      ok: false,
      code: 'UNSAFE_URL_COMPONENT',
    });
    expect(parseUpiUri('upi://pay?pa=a@b#frag')).toMatchObject({
      ok: false,
      code: 'UNSAFE_URL_COMPONENT',
    });
    expect(parseUpiUri('upi://pay?pa=a@b&pa=c@d&am=10.00')).toMatchObject({
      ok: false,
      code: 'DUPLICATE_PARAM',
    });
    expect(parseUpiUri('upi://pay?pa=demo@example&am=10.00&cu=USD')).toMatchObject({
      ok: false,
      code: 'INVALID_CURRENCY',
    });
    expect(parseUpiUri('upi://pay?pa=not-a-vpa&am=10.00')).toMatchObject({
      ok: false,
      code: 'INVALID_VPA',
    });
  });

  test('validates VPA syntax strictly', () => {
    expect(isValidVpaSyntax('demo.user@example')).toBe(true);
    expect(isValidVpaSyntax('.bad@example')).toBe(false);
    expect(isValidVpaSyntax('bad..user@example')).toBe(false);
    expect(isValidVpaSyntax('bad@-example')).toBe(false);
  });

  test('redacts sensitive query fields and VPA for logging', () => {
    const uri = 'upi://pay?pa=secret.user%40example&pn=Secret%20Name&am=100.00&cu=INR&tn=Private&sign=XYZ';
    const redacted = redactUpiUri(uri);
    expect(redacted).not.toContain('secret.user');
    expect(redacted).not.toContain('Secret');
    expect(redacted).not.toContain('Private');
    expect(redacted).not.toContain('XYZ');
    expect(redacted).toContain('am=100.00');
    expect(redacted).toContain('cu=INR');
    expect(redactVpa('secret.user@example')).not.toContain('secret.user');
  });
});

describe('evaluateLaunchGate', () => {
  test('allows dry-run without owner confirmation and blocks unconfirmed live launch', () => {
    expect(
      evaluateLaunchGate({
        devMode: true,
        dryRun: true,
        ownerConfirmed: false,
        requestedPackage: null,
        availablePackages: [],
        uriParseOk: true,
      }),
    ).toEqual({ allowed: true, mode: 'DRY_RUN', reason: expect.any(String) });

    expect(
      evaluateLaunchGate({
        devMode: true,
        dryRun: false,
        ownerConfirmed: false,
        requestedPackage: 'com.google.android.apps.nbu.paisa.user',
        availablePackages: ['com.google.android.apps.nbu.paisa.user'],
        uriParseOk: true,
      }),
    ).toMatchObject({ allowed: false, code: 'OWNER_CONFIRM_REQUIRED' });
  });

  test('rejects live launch outside dev mode, with no handler, or on package mismatch', () => {
    expect(
      evaluateLaunchGate({
        devMode: false,
        dryRun: false,
        ownerConfirmed: true,
        requestedPackage: 'com.google.android.apps.nbu.paisa.user',
        availablePackages: ['com.google.android.apps.nbu.paisa.user'],
        uriParseOk: true,
      }),
    ).toMatchObject({ allowed: false, code: 'NOT_DEV_MODE' });

    expect(
      evaluateLaunchGate({
        devMode: true,
        dryRun: false,
        ownerConfirmed: true,
        requestedPackage: null,
        availablePackages: [],
        uriParseOk: true,
      }),
    ).toMatchObject({ allowed: false, code: 'NO_HANDLER' });

    expect(
      evaluateLaunchGate({
        devMode: true,
        dryRun: false,
        ownerConfirmed: true,
        requestedPackage: 'com.phonepe.app',
        availablePackages: ['com.google.android.apps.nbu.paisa.user'],
        uriParseOk: true,
      }),
    ).toMatchObject({ allowed: false, code: 'PACKAGE_MISMATCH' });
  });
});
