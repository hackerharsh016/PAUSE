"""Canonical draft encoding, SHA-256 hashing, money derivation & idempotency fingerprinting.

Shared specification between Python (`services/backend`) and TypeScript (`packages/contracts`):
- Currency is strictly INR; amount is positive integer `amount_paise` (no floating-point math).
- Engineering bound `MAX_AMOUNT_PAISE = 9_999_999_999` (NOT a claimed bank/NPCI UPI cap).
- Canonical JSON: UTF-8, NFC-normalized strings, sorted keys, compact separators `(",", ":")`.
- `draft_hash` = lowercase hex SHA-256 of canonical JSON bytes over:
  `amount_paise`, `currency`, `draft_id`, `original_uri`, `payment_source`,
  `provider_package`, `receiver_vpa`, `revision`, `schema_version`.
  NOTE: the backend receives ONLY the opaque `draft_hash` (never raw `receiver_vpa` or `original_uri`).
"""

from __future__ import annotations

import hashlib
import json
import unicodedata
from decimal import Decimal
from typing import Any

MAX_AMOUNT_PAISE = 9_999_999_999


def normalize_nfc(value: str) -> str:
    return unicodedata.normalize("NFC", value)


def _normalize_recursive(obj: Any) -> Any:
    if isinstance(obj, str):
        return normalize_nfc(obj)
    if isinstance(obj, dict):
        return {normalize_nfc(str(k)): _normalize_recursive(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [_normalize_recursive(item) for item in obj]
    return obj


def canonical_json_bytes(payload: dict[str, Any]) -> bytes:
    """Produce deterministic UTF-8 canonical JSON (NFC, sorted keys, compact separators)."""
    normalized = _normalize_recursive(payload)
    text = json.dumps(normalized, sort_keys=True, ensure_ascii=False, separators=(",", ":"))
    return text.encode("utf-8")


def sha256_hex(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def compute_draft_hash(
    *,
    schema_version: str,
    draft_id: str,
    revision: int,
    amount_paise: int,
    currency: str,
    receiver_vpa: str,
    original_uri: str | None,
    payment_source: str,
    provider_package: str | None,
) -> str:
    """Compute canonical draft SHA-256 (identical algorithm in TypeScript)."""
    if not isinstance(revision, int) or isinstance(revision, bool) or revision < 0:
        raise ValueError("revision must be a non-negative integer")
    validate_amount_paise(amount_paise)
    if currency != "INR":
        raise ValueError("currency must be INR")
    canonical_payload = {
        "amount_paise": amount_paise,
        "currency": currency,
        "draft_id": draft_id,
        "original_uri": original_uri,
        "payment_source": payment_source,
        "provider_package": provider_package,
        "receiver_vpa": receiver_vpa,
        "revision": revision,
        "schema_version": schema_version,
    }
    return sha256_hex(canonical_json_bytes(canonical_payload))


def validate_amount_paise(amount_paise: int, max_bound: int = MAX_AMOUNT_PAISE) -> int:
    if isinstance(amount_paise, bool) or not isinstance(amount_paise, int):
        raise ValueError("amount_paise must be an integer")
    if amount_paise <= 0 or amount_paise > max_bound:
        raise ValueError(f"amount_paise must be between 1 and {max_bound}")
    return amount_paise


def paise_to_inr_decimal(amount_paise: int) -> Decimal:
    """Derive exact INR Decimal once from integer paise (no float arithmetic)."""
    validate_amount_paise(amount_paise)
    return Decimal(amount_paise) / Decimal(100)


def idempotency_body_fingerprint(body: dict[str, Any]) -> str:
    return sha256_hex(canonical_json_bytes(body))
