/**
 * Canonical draft JSON encoding (identical to services/backend/app/canonical.py).
 * UTF-8, NFC-normalized strings, sorted keys, compact separators `(",", ":")`.
 */

import { MAX_AMOUNT_PAISE } from './api';

export interface CanonicalDraftInput {
  schema_version: string;
  draft_id: string;
  revision: number;
  amount_paise: number;
  currency: 'INR';
  receiver_vpa: string;
  original_uri: string | null;
  payment_source: string;
  provider_package: string | null;
}

function normalizeNfc(value: string): string {
  return value.normalize('NFC');
}

export function canonicalDraftJson(input: CanonicalDraftInput): string {
  if (!Number.isSafeInteger(input.revision) || input.revision < 0) {
    throw new RangeError('revision must be a non-negative safe integer');
  }
  if (
    !Number.isSafeInteger(input.amount_paise) ||
    input.amount_paise <= 0 ||
    input.amount_paise > MAX_AMOUNT_PAISE
  ) {
    throw new RangeError('amount_paise must be a positive safe integer within bounds');
  }
  if (input.currency !== 'INR') {
    throw new Error('currency must be INR');
  }

  // Keys strictly sorted lexicographically to match Python json.dumps(..., sort_keys=True)
  const ordered: Record<string, string | number | null> = {
    amount_paise: input.amount_paise,
    currency: normalizeNfc(input.currency),
    draft_id: normalizeNfc(input.draft_id),
    original_uri: input.original_uri === null ? null : normalizeNfc(input.original_uri),
    payment_source: normalizeNfc(input.payment_source),
    provider_package:
      input.provider_package === null ? null : normalizeNfc(input.provider_package),
    receiver_vpa: normalizeNfc(input.receiver_vpa),
    revision: input.revision,
    schema_version: normalizeNfc(input.schema_version),
  };

  return JSON.stringify(ordered);
}
