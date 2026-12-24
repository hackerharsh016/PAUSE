"""Pure deterministic scam text/link/QR pattern analyzer (Task 09).

Security invariants:
- ZERO network fetches, ZERO URL opening, ZERO SSRF risk, ZERO LLM hallucination.
- Bounded input length (<= 4000 chars); treats all inputs as untrusted data.
- Redacts sensitive VPAs/URLs/long digit strings before returning any summary.
- NEVER claims a real-world fraud verdict — returns pattern indicators & verification advice only.
"""

from __future__ import annotations

import re
from dataclasses import dataclass

_VPA_RE = re.compile(r"[a-zA-Z0-9._-]{1,}@[a-zA-Z0-9.-]{2,}")
_URL_RE = re.compile(r"https?://[^\s<>\"']+", re.IGNORECASE)
_SCHEME_RE = re.compile(r"\b(javascript|data|file|intent)://?", re.IGNORECASE)
_DIGITS_RE = re.compile(r"\b\d{10,16}\b")

_PATTERNS: tuple[tuple[str, str, str, re.Pattern[str]], ...] = (
    (
        "URGENCY_COERCION",
        "high",
        "Uses urgency, threats, or countdown pressure.",
        re.compile(r"\b(urgent|immediately|within\s+\d+\s*(min|hour)|blocked|suspended|arrest|warrant|legal\s+action)\b", re.IGNORECASE),
    ),
    (
        "ADVANCE_FEE_PRIZE_REFUND",
        "high",
        "Mentions cashback, lottery, refund, job, or loan fee before receiving money.",
        re.compile(r"\b(cashback|lottery|prize|winner|processing\s+fee|registration\s+fee|refund|claim\s+now|loan\s+approval)\b", re.IGNORECASE),
    ),
    (
        "REMOTE_TOOL_MENTION",
        "high",
        "References remote-support software commonly abused in live-coaching scams.",
        re.compile(r"\b(anydesk|teamviewer|quicksupport|rustdesk|screen\s*share|chrome\s+remote)\b", re.IGNORECASE),
    ),
    (
        "CREDENTIAL_OR_PIN_REQUEST",
        "high",
        "Asks for UPI PIN, OTP, CVV, or KYC update — legitimate receivers never ask for these.",
        re.compile(r"\b(upi\s*pin|enter\s+pin|share\s+otp|send\s+otp|cvv|kyc\s+update|verify\s+pin)\b", re.IGNORECASE),
    ),
    (
        "AUTHORITY_IMPERSONATION",
        "medium",
        "Mentions police, CBI, RBI, customs, or bank officials requesting urgent payment.",
        re.compile(r"\b(cbi|police|customs|rbi|npci|digital\s+arrest|bank\s+manager|income\s+tax)\b", re.IGNORECASE),
    ),
    (
        "PAYMENT_LINK_OR_SHORTENER",
        "medium",
        "Contains external links or URL shorteners; do not open or pay without verifying independently.",
        re.compile(r"(https?://\S+|bit\.ly|tinyurl\.com|t\.co|cutt\.ly|rb\.gy)", re.IGNORECASE),
    ),
)


def redact_untrusted_text(text: str) -> str:
    redacted = _URL_RE.sub("[link redacted]", text)
    redacted = _VPA_RE.sub("[upi-id redacted]", redacted)
    redacted = _DIGITS_RE.sub("[number redacted]", redacted)
    return redacted[:280].strip()


@dataclass(frozen=True)
class PatternFinding:
    code: str
    severity: str
    explanation: str


@dataclass(frozen=True)
class ScamCheckResult:
    indicator_level: str  # LOW_PATTERN | CAUTION | STRONG_PATTERN
    findings: list[PatternFinding]
    redacted_preview: str
    contains_upi_uri: bool
    contains_unsafe_scheme: bool
    disclaimer: str


def analyze_untrusted_content(content_type: str, content: str) -> ScamCheckResult:
    bounded = (content or "")[:4000]
    findings: list[PatternFinding] = []
    seen: set[str] = set()

    for code, severity, explanation, rx in _PATTERNS:
        if rx.search(bounded) and code not in seen:
            seen.add(code)
            findings.append(PatternFinding(code=code, severity=severity, explanation=explanation))

    unsafe_scheme = bool(_SCHEME_RE.search(bounded))
    if unsafe_scheme:
        findings.append(
            PatternFinding(
                code="UNSAFE_URI_SCHEME",
                severity="high",
                explanation="Contains a non-standard URI scheme that could be unsafe if opened.",
            )
        )

    contains_upi = "upi://pay" in bounded.lower() or (content_type == "qr" and "pa=" in bounded.lower())
    if content_type == "qr" and contains_upi and "am=" in bounded.lower():
        findings.append(
            PatternFinding(
                code="QR_FIXED_AMOUNT",
                severity="medium",
                explanation="Scanning a QR code sends money — it is never required to receive money.",
            )
        )

    has_high = any(f.severity == "high" for f in findings)
    has_med = any(f.severity == "medium" for f in findings)
    level = "STRONG_PATTERN" if has_high else "CAUTION" if has_med else "LOW_PATTERN"

    return ScamCheckResult(
        indicator_level=level,
        findings=findings,
        redacted_preview=redact_untrusted_text(bounded),
        contains_upi_uri=contains_upi,
        contains_unsafe_scheme=unsafe_scheme,
        disclaimer=(
            "Pattern-based check only (no external URLs fetched, no remote reputation lookup). "
            "No warning does NOT guarantee safety — verify through official channels."
        ),
    )
