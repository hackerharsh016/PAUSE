/**
 * Offline deterministic scam checker matching services/backend/app/safety_checker.py (Task 09).
 *
 * Security invariants:
 * - Zero network requests, zero auto-navigation, zero SSRF.
 * - Treats all user-pasted text/links/QRs as untrusted data (<= 4000 chars).
 * - Redacts VPAs, links, and long digit strings from displayed preview.
 * - Does NOT persist inputs by default.
 * - Never claims a definitive fraud verdict.
 */

import { parseUpiUri, type ParsedUpiRequest } from '../lib/upiUri';

export type ScamCheckInputType = 'text' | 'link' | 'qr';
export type ScamIndicatorLevel = 'LOW_PATTERN' | 'CAUTION' | 'STRONG_PATTERN';

export interface ScamFinding {
  code: string;
  severity: 'high' | 'medium';
  explanation: string;
}

export interface LocalScamCheckResult {
  inputType: ScamCheckInputType;
  indicatorLevel: ScamIndicatorLevel;
  findings: ScamFinding[];
  redactedPreview: string;
  parsedUpi: ParsedUpiRequest | null;
  upiParseError: string | null;
  containsUnsafeScheme: boolean;
  disclaimer: string;
}

const MAX_INPUT_CHARS = 4000;

const PATTERNS: { code: string; severity: 'high' | 'medium'; explanation: string; rx: RegExp }[] = [
  {
    code: 'URGENCY_COERCION',
    severity: 'high',
    explanation: 'Uses urgency, threats, or countdown pressure.',
    rx: /\b(urgent|immediately|within\s+\d+\s*(min|hour)|blocked|suspended|arrest|warrant|legal\s+action)\b/i,
  },
  {
    code: 'ADVANCE_FEE_PRIZE_REFUND',
    severity: 'high',
    explanation: 'Mentions cashback, lottery, refund, job, or loan fee before receiving money.',
    rx: /\b(cashback|lottery|prize|winner|processing\s+fee|registration\s+fee|refund|claim\s+now|loan\s+approval)\b/i,
  },
  {
    code: 'REMOTE_TOOL_MENTION',
    severity: 'high',
    explanation: 'References remote-support software commonly abused in live-coaching scams.',
    rx: /\b(anydesk|teamviewer|quicksupport|rustdesk|screen\s*share|chrome\s+remote)\b/i,
  },
  {
    code: 'CREDENTIAL_OR_PIN_REQUEST',
    severity: 'high',
    explanation: 'Asks for UPI PIN, OTP, CVV, or KYC update — legitimate receivers never ask for these.',
    rx: /\b(upi\s*pin|enter\s+pin|share\s+otp|send\s+otp|cvv|kyc\s+update|verify\s+pin)\b/i,
  },
  {
    code: 'AUTHORITY_IMPERSONATION',
    severity: 'medium',
    explanation: 'Mentions police, CBI, RBI, customs, or bank officials requesting urgent payment.',
    rx: /\b(cbi|police|customs|rbi|npci|digital\s+arrest|bank\s+manager|income\s+tax)\b/i,
  },
  {
    code: 'PAYMENT_LINK_OR_SHORTENER',
    severity: 'medium',
    explanation: 'Contains external links or URL shorteners; do not open without verifying independently.',
    rx: /(https?:\/\/\S+|bit\.ly|tinyurl\.com|t\.co|cutt\.ly|rb\.gy)/i,
  },
];

export function redactUntrustedContent(raw: string): string {
  return raw
    .replace(/https?:\/\/[^\s<>"']+/gi, '[link redacted]')
    .replace(/[a-zA-Z0-9._-]{1,}@[a-zA-Z0-9.-]{2,}/g, '[upi-id redacted]')
    .replace(/\b\d{10,16}\b/g, '[number redacted]')
    .slice(0, 280)
    .trim();
}

export function analyzeScamInputOffline(
  inputType: ScamCheckInputType,
  rawInput: string,
): LocalScamCheckResult {
  const bounded = (rawInput || '').slice(0, MAX_INPUT_CHARS);
  const findings: ScamFinding[] = [];
  for (const p of PATTERNS) {
    if (p.rx.test(bounded)) {
      findings.push({ code: p.code, severity: p.severity, explanation: p.explanation });
    }
  }

  const containsUnsafeScheme = /\b(javascript|data|file|intent):/i.test(bounded);
  if (containsUnsafeScheme) {
    findings.push({
      code: 'UNSAFE_URI_SCHEME',
      severity: 'high',
      explanation: 'Contains a non-standard URI scheme that could be unsafe if opened.',
    });
  }

  let parsedUpi: ParsedUpiRequest | null = null;
  let upiParseError: string | null = null;
  if (inputType === 'qr' || bounded.trim().toLowerCase().startsWith('upi://')) {
    const parsed = parseUpiUri(bounded.trim());
    if (parsed.ok) {
      parsedUpi = parsed.request;
      if (parsed.request.isFixedAmount) {
        findings.push({
          code: 'QR_FIXED_AMOUNT',
          severity: 'medium',
          explanation: 'Scanning a QR code sends money — it is never required to receive money.',
        });
      }
    } else {
      upiParseError = parsed.message;
      findings.push({
        code: 'INVALID_UPI_URI',
        severity: 'medium',
        explanation: 'Could not validate this as a safe upi://pay request.',
      });
    }
  }

  const hasHigh = findings.some((f) => f.severity === 'high');
  const hasMed = findings.some((f) => f.severity === 'medium');

  return {
    inputType,
    indicatorLevel: hasHigh ? 'STRONG_PATTERN' : hasMed ? 'CAUTION' : 'LOW_PATTERN',
    findings,
    redactedPreview: redactUntrustedContent(bounded),
    parsedUpi,
    upiParseError,
    containsUnsafeScheme,
    disclaimer:
      'Offline pattern check only — no URLs fetched, no remote reputation lookup. Absence of warnings does NOT guarantee safety.',
  };
}
