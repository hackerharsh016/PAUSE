/**
 * Strict integer-paise currency helpers and `upi://pay` URI parser/builder.
 *
 * Security & correctness invariants:
 * - Zero floating-point arithmetic for money.
 * - Positive amounts only, <= 2 decimal places, no sign/exponent/overflow.
 * - Bounded engineering ceiling (NOT a bank/NPCI UPI cap): Rs 99,999,999.99 (9,999,999,999 paise).
 * - Rejects non-`upi://pay` schemes/hosts, userinfo, path segments, fragments, duplicate params.
 * - Preserves original valid signed/fixed URIs byte-for-byte.
 * - Never invents merchant IDs (`mc`), transaction refs (`tr`), or signatures (`sign`).
 * - Redacts `pa`, `pn`, `tn`, `sign`, `tr`, `tid` for logging.
 */

export const MAX_AMOUNT_PAISE = 9_999_999_999; // Engineering bound (not claimed UPI limit)

export type MoneyParseResult =
  | { ok: true; paise: number; exactDecimalInr: string }
  | { ok: false; code: 'EMPTY' | 'INVALID_FORMAT' | 'ZERO_OR_NEGATIVE' | 'TOO_MANY_DECIMALS' | 'OVERFLOW'; message: string };

const DECIMAL_STRICT_RE = /^\d+(?:\.(\d+))?$/;
// Local syntax check only — syntax validity NEVER proves recipient existence or identity.
const VPA_SYNTAX_RE = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z0-9.-]{2,64}$/;
const ALLOWED_SIGNED_FIELDS = new Set(['sign', 'mc', 'tr', 'mode', 'tid', 'orgid', 'url']);
const REDACTED_KEYS = new Set(['pa', 'pn', 'tn', 'sign', 'tr', 'tid']);

export function formatPaiseToExactDecimal(paise: number): string {
  if (!Number.isSafeInteger(paise) || paise <= 0 || paise > MAX_AMOUNT_PAISE) {
    throw new RangeError('amount_paise must be a positive safe integer within engineering bounds');
  }
  const rupees = Math.floor(paise / 100);
  const frac = paise % 100;
  return `${rupees}.${frac.toString().padStart(2, '0')}`;
}

export function parseDecimalInrToPaise(raw: string): MoneyParseResult {
  const input = raw.trim();
  if (!input) {
    return { ok: false, code: 'EMPTY', message: 'Amount is required.' };
  }
  // Reject leading +/- signs, scientific notation, commas, currency symbols, internal spaces
  if (!DECIMAL_STRICT_RE.test(input)) {
    return {
      ok: false,
      code: 'INVALID_FORMAT',
      message: 'Enter a positive INR decimal amount (digits and at most one decimal point).',
    };
  }
  const [intPart, fracPart = ''] = input.split('.');
  if (fracPart.length > 2) {
    return {
      ok: false,
      code: 'TOO_MANY_DECIMALS',
      message: 'Amount may have at most 2 decimal places.',
    };
  }
  const normalizedInt = intPart.replace(/^0+/, '') || '0';
  if (normalizedInt.length > 10) {
    return { ok: false, code: 'OVERFLOW', message: 'Amount exceeds configured engineering limit.' };
  }
  const rupees = Number(normalizedInt);
  const paisePart = Number(fracPart.padEnd(2, '0'));
  const total = rupees * 100 + paisePart;
  if (!Number.isSafeInteger(total) || total > MAX_AMOUNT_PAISE) {
    return { ok: false, code: 'OVERFLOW', message: 'Amount exceeds configured engineering limit.' };
  }
  if (total <= 0) {
    return { ok: false, code: 'ZERO_OR_NEGATIVE', message: 'Amount must be greater than zero.' };
  }
  return {
    ok: true,
    paise: total,
    exactDecimalInr: formatPaiseToExactDecimal(total),
  };
}

export function isValidVpaSyntax(vpa: string): boolean {
  const trimmed = vpa.trim();
  if (!trimmed || trimmed.includes('..') || trimmed.startsWith('.') || trimmed.endsWith('.')) {
    return false;
  }
  if (!VPA_SYNTAX_RE.test(trimmed)) {
    return false;
  }
  const domain = trimmed.split('@')[1] ?? '';
  if (domain.startsWith('.') || domain.endsWith('.') || domain.startsWith('-') || domain.endsWith('-')) {
    return false;
  }
  return true;
}

export interface ParsedUpiRequest {
  originalUri: string;
  pa: string;
  pn: string | null;
  amPaise: number | null;
  amExactDecimal: string | null;
  cu: string;
  tn: string | null;
  isFixedAmount: boolean;
  isSignedOrMerchant: boolean;
  presentParams: string[];
}

export type UpiParseResult =
  | { ok: true; request: ParsedUpiRequest }
  | {
      ok: false;
      code:
        | 'EMPTY'
        | 'UNSAFE_SCHEME_OR_HOST'
        | 'UNSAFE_URL_COMPONENT'
        | 'DUPLICATE_PARAM'
        | 'MALFORMED_QUERY'
        | 'INVALID_VPA'
        | 'INVALID_CURRENCY'
        | 'INVALID_AMOUNT';
      message: string;
    };

function safeDecodeComponent(val: string): string | null {
  try {
    return decodeURIComponent(val.replace(/\+/g, ' '));
  } catch {
    return null;
  }
}

export function parseUpiUri(raw: string): UpiParseResult {
  if (!raw || typeof raw !== 'string') {
    return { ok: false, code: 'EMPTY', message: 'URI is empty.' };
  }
  // Reject control characters or leading/trailing whitespace smuggling
  if (/[\x00-\x1f\x7f]/.test(raw) || raw !== raw.trim()) {
    return { ok: false, code: 'UNSAFE_URL_COMPONENT', message: 'URI contains invalid control or whitespace characters.' };
  }
  if (raw.includes('#')) {
    return { ok: false, code: 'UNSAFE_URL_COMPONENT', message: 'URI fragments are not allowed.' };
  }

  const schemeEnd = raw.indexOf('://');
  if (schemeEnd === -1) {
    return { ok: false, code: 'UNSAFE_SCHEME_OR_HOST', message: 'Only upi://pay URIs are supported.' };
  }
  const scheme = raw.slice(0, schemeEnd).toLowerCase();
  if (scheme !== 'upi') {
    return { ok: false, code: 'UNSAFE_SCHEME_OR_HOST', message: `Unsupported scheme: ${scheme}` };
  }

  const afterScheme = raw.slice(schemeEnd + 3);
  const qIdx = afterScheme.indexOf('?');
  const authorityAndPath = qIdx === -1 ? afterScheme : afterScheme.slice(0, qIdx);
  if (authorityAndPath.includes('@')) {
    return { ok: false, code: 'UNSAFE_URL_COMPONENT', message: 'Userinfo is not allowed in URI.' };
  }
  if (authorityAndPath.toLowerCase() !== 'pay') {
    return { ok: false, code: 'UNSAFE_SCHEME_OR_HOST', message: 'Only upi://pay host is supported.' };
  }

  if (qIdx === -1) {
    return { ok: false, code: 'INVALID_VPA', message: 'Missing required receiver parameter (pa).' };
  }

  const query = afterScheme.slice(qIdx + 1);
  if (!query) {
    return { ok: false, code: 'MALFORMED_QUERY', message: 'Query string is empty.' };
  }

  const params = new Map<string, string>();
  const presentParams: string[] = [];

  for (const part of query.split('&')) {
    if (!part) {
      return { ok: false, code: 'MALFORMED_QUERY', message: 'Empty parameter in query string.' };
    }
    const eq = part.indexOf('=');
    if (eq === -1) {
      return { ok: false, code: 'MALFORMED_QUERY', message: 'Malformed query parameter without "=".' };
    }
    const keyRaw = part.slice(0, eq);
    const valRaw = part.slice(eq + 1);
    const key = safeDecodeComponent(keyRaw)?.toLowerCase();
    const val = safeDecodeComponent(valRaw);
    if (!key || val === null) {
      return { ok: false, code: 'MALFORMED_QUERY', message: 'Invalid percent-encoding in query parameter.' };
    }
    if (params.has(key)) {
      return {
        ok: false,
        code: 'DUPLICATE_PARAM',
        message: `Duplicate query parameter rejected: ${key}`,
      };
    }
    params.set(key, val);
    presentParams.push(key);
  }

  const pa = params.get('pa') ?? '';
  if (!isValidVpaSyntax(pa)) {
    return { ok: false, code: 'INVALID_VPA', message: 'Missing or malformed UPI ID (pa).' };
  }

  const cu = (params.get('cu') ?? 'INR').toUpperCase();
  if (cu !== 'INR') {
    return { ok: false, code: 'INVALID_CURRENCY', message: `Only INR currency is supported (got ${cu}).` };
  }

  let amPaise: number | null = null;
  let amExactDecimal: string | null = null;
  if (params.has('am')) {
    const parsedAmt = parseDecimalInrToPaise(params.get('am') ?? '');
    if (!parsedAmt.ok) {
      return { ok: false, code: 'INVALID_AMOUNT', message: parsedAmt.message };
    }
    amPaise = parsedAmt.paise;
    amExactDecimal = parsedAmt.exactDecimalInr;
  }

  const isSignedOrMerchant = presentParams.some((k) => ALLOWED_SIGNED_FIELDS.has(k));

  return {
    ok: true,
    request: {
      // Preserve original URI byte-for-byte (critical for signed/fixed requests)
      originalUri: raw,
      pa,
      pn: params.get('pn') ?? null,
      amPaise,
      amExactDecimal,
      cu,
      tn: params.get('tn') ?? null,
      isFixedAmount: amPaise !== null,
      isSignedOrMerchant,
      presentParams,
    },
  };
}

export interface DummyDraftInput {
  pa: string;
  pn?: string;
  amountPaise: number;
  tn?: string;
}

export function buildDummyUpiUri(draft: DummyDraftInput): { ok: true; uri: string } | { ok: false; message: string } {
  if (!isValidVpaSyntax(draft.pa)) {
    return { ok: false, message: 'Invalid dummy VPA syntax.' };
  }
  let exactAmount: string;
  try {
    exactAmount = formatPaiseToExactDecimal(draft.amountPaise);
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : 'Invalid amount_paise.' };
  }
  const pairs: [string, string][] = [['pa', draft.pa.trim()]];
  if (draft.pn?.trim()) {
    pairs.push(['pn', draft.pn.trim()]);
  }
  pairs.push(['am', exactAmount]);
  pairs.push(['cu', 'INR']);
  if (draft.tn?.trim()) {
    pairs.push(['tn', draft.tn.trim()]);
  }
  // Never fabricate mc, tr, tid, or sign.
  const encoded = pairs.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&');
  return { ok: true, uri: `upi://pay?${encoded}` };
}

export function redactVpa(vpa: string): string {
  const at = vpa.indexOf('@');
  if (at === -1) return '[REDACTED]';
  const local = vpa.slice(0, at);
  const domain = vpa.slice(at + 1);
  if (local.length <= 2) return `**@${domain}`;
  return `${local.slice(0, 2)}${'•'.repeat(Math.min(4, local.length - 2))}@${domain}`;
}

export function redactUpiUri(raw: string): string {
  const qIdx = raw.indexOf('?');
  if (qIdx === -1) return raw.slice(0, 32);
  const base = raw.slice(0, qIdx);
  const query = raw.slice(qIdx + 1);
  const safeParts = query.split('&').map((part) => {
    const eq = part.indexOf('=');
    if (eq === -1) return part;
    const key = part.slice(0, eq);
    if (REDACTED_KEYS.has(key.toLowerCase())) {
      return `${key}=[REDACTED]`;
    }
    return part;
  });
  return `${base}?${safeParts.join('&')}`;
}

export interface LaunchGateInput {
  devMode: boolean;
  dryRun: boolean;
  ownerConfirmed: boolean;
  requestedPackage: string | null;
  availablePackages: string[];
  uriParseOk: boolean;
}

export type LaunchGateDecision =
  | { allowed: true; mode: 'DRY_RUN' | 'OWNER_CONFIRMED_LIVE_TEST'; reason: string }
  | { allowed: false; code: 'INVALID_URI' | 'NOT_DEV_MODE' | 'OWNER_CONFIRM_REQUIRED' | 'NO_HANDLER' | 'PACKAGE_MISMATCH'; reason: string };

export function evaluateLaunchGate(input: LaunchGateInput): LaunchGateDecision {
  if (!input.uriParseOk) {
    return { allowed: false, code: 'INVALID_URI', reason: 'URI failed strict validation.' };
  }
  if (input.dryRun) {
    return { allowed: true, mode: 'DRY_RUN', reason: 'Dry-run mode does not open any external app.' };
  }
  if (!input.devMode) {
    return {
      allowed: false,
      code: 'NOT_DEV_MODE',
      reason: 'Live external launch gate is disabled outside approved development tests.',
    };
  }
  if (!input.ownerConfirmed) {
    return {
      allowed: false,
      code: 'OWNER_CONFIRM_REQUIRED',
      reason: 'Explicit owner confirmation is required before opening a real UPI app.',
    };
  }
  if (input.availablePackages.length === 0) {
    return {
      allowed: false,
      code: 'NO_HANDLER',
      reason: 'No compatible UPI handler discovered on device.',
    };
  }
  if (input.requestedPackage && !input.availablePackages.includes(input.requestedPackage)) {
    return {
      allowed: false,
      code: 'PACKAGE_MISMATCH',
      reason: 'Requested package is not in the discovered compatible handlers.',
    };
  }
  return {
    allowed: true,
    mode: 'OWNER_CONFIRMED_LIVE_TEST',
    reason: 'Owner-confirmed test launch permitted — stop before authentication.',
  };
}
