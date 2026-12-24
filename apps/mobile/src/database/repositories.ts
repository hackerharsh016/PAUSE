/**
 * Local SQLite repository interfaces & implementation (Task 02).
 *
 * Isolates demo DB (`pause_demo.db`) from live DB (`pause_local.db`),
 * separates provider-reported outcome from verified settlement,
 * and supports explicit purge/revocation.
 */

import { MAX_AMOUNT_PAISE } from '../lib/upiUri';
import type { SqliteExecutor } from './migrations';

export interface SensitiveFieldProtector {
  protect(plaintext: string): string;
  reveal(protectedValue: string): string;
}

/**
 * Explicit placeholder protector for Task 02 dev/unit tests.
 * Does NOT provide cryptographic encryption at rest — production must inject
 * a platform-backed cipher (Android Keystore / SQLCipher).
 */
export const devPlaintextLabeledProtector: SensitiveFieldProtector = {
  protect: (plaintext: string) => `dev_unencrypted:${plaintext}`,
  reveal: (protectedValue: string) =>
    protectedValue.startsWith('dev_unencrypted:')
      ? protectedValue.slice('dev_unencrypted:'.length)
      : protectedValue,
};

export interface LocalPaymentDraft {
  id: string;
  revision: number;
  amountPaise: number;
  currency: 'INR';
  receiverVpa: string;
  originalUri: string | null;
  paymentSource: string;
  providerPackage: string | null;
  state: string;
  draftHash: string;
  cooldownDeadlineUtc: string | null;
  updatedAt: string;
}

export class LocalDatabaseRepositories {
  constructor(
    private readonly db: SqliteExecutor,
    private readonly protector: SensitiveFieldProtector = devPlaintextLabeledProtector,
  ) {}

  async upsertDraft(draft: LocalPaymentDraft): Promise<void> {
    if (
      !Number.isSafeInteger(draft.amountPaise) ||
      draft.amountPaise <= 0 ||
      draft.amountPaise > MAX_AMOUNT_PAISE
    ) {
      throw new RangeError('amountPaise must be a positive safe integer within bounds');
    }
    if (!Number.isSafeInteger(draft.revision) || draft.revision < 0) {
      throw new RangeError('revision must be a non-negative integer');
    }
    if (draft.currency !== 'INR') {
      throw new Error('currency must be INR');
    }

    await this.db.execAsync('BEGIN TRANSACTION;');
    try {
      await this.db.runAsync(
        `INSERT OR REPLACE INTO payment_drafts (
          id, revision, amount_paise, currency, receiver_vpa_protected,
          original_uri_protected, payment_source, provider_package,
          state, draft_hash, cooldown_deadline_utc, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          draft.id,
          draft.revision,
          draft.amountPaise,
          draft.currency,
          this.protector.protect(draft.receiverVpa),
          draft.originalUri === null ? null : this.protector.protect(draft.originalUri),
          draft.paymentSource,
          draft.providerPackage,
          draft.state,
          draft.draftHash,
          draft.cooldownDeadlineUtc,
          draft.updatedAt,
        ],
      );
      await this.db.execAsync('COMMIT;');
    } catch (err) {
      await this.db.execAsync('ROLLBACK;');
      throw err;
    }
  }

  async getDraft(id: string): Promise<LocalPaymentDraft | null> {
    const row = await this.db.getFirstAsync<{
      id: string;
      revision: number;
      amount_paise: number;
      currency: 'INR';
      receiver_vpa_protected: string;
      original_uri_protected: string | null;
      payment_source: string;
      provider_package: string | null;
      state: string;
      draft_hash: string;
      cooldown_deadline_utc: string | null;
      updated_at: string;
    }>('SELECT * FROM payment_drafts WHERE id = ?', [id]);
    if (!row) return null;
    return {
      id: row.id,
      revision: row.revision,
      amountPaise: row.amount_paise,
      currency: row.currency,
      receiverVpa: this.protector.reveal(row.receiver_vpa_protected),
      originalUri:
        row.original_uri_protected === null
          ? null
          : this.protector.reveal(row.original_uri_protected),
      paymentSource: row.payment_source,
      providerPackage: row.provider_package,
      state: row.state,
      draftHash: row.draft_hash,
      cooldownDeadlineUtc: row.cooldown_deadline_utc,
      updatedAt: row.updated_at,
    };
  }

  async recordConsent(
    id: string,
    capability: string,
    action: 'granted' | 'revoked',
    noticeVersion: string,
    createdAt: string,
  ): Promise<void> {
    await this.db.runAsync(
      'INSERT INTO consent_events (id, capability, action, notice_version, created_at) VALUES (?, ?, ?, ?, ?)',
      [id, capability, action, noticeVersion, createdAt],
    );
  }

  async saveRequestHistory(entry: {
    id: string;
    requestId: string;
    revision: number;
    amountPaise: number;
    outcome: string;
    evidenceSnapshotJson: string;
    providerResponseSummary: string | null;
    isDemo: boolean;
    excludeFromBaseline: boolean;
    createdAt: string;
  }): Promise<void> {
    if (!Number.isSafeInteger(entry.amountPaise) || entry.amountPaise <= 0 || entry.amountPaise > MAX_AMOUNT_PAISE) {
      throw new RangeError('amountPaise must be a positive safe integer within bounds');
    }
    await this.db.runAsync(
      `INSERT OR IGNORE INTO request_history (
        id, request_id, revision, amount_paise, outcome, verified_settlement_status,
        evidence_snapshot_json, provider_response_summary, is_demo, exclude_from_baseline, created_at
      ) VALUES (?, ?, ?, ?, ?, 'UNVERIFIED', ?, ?, ?, ?, ?)`,
      [
        entry.id,
        entry.requestId,
        entry.revision,
        entry.amountPaise,
        entry.outcome,
        entry.evidenceSnapshotJson,
        entry.providerResponseSummary,
        entry.isDemo ? 1 : 0,
        entry.excludeFromBaseline ? 1 : 0,
        entry.createdAt,
      ],
    );
  }

  async listRequestHistory(limit = 100): Promise<
    {
      id: string;
      requestId: string;
      revision: number;
      amountPaise: number;
      outcome: string;
      verifiedSettlementStatus: 'UNVERIFIED';
      evidenceSnapshotJson: string;
      providerResponseSummary: string | null;
      isDemo: boolean;
      excludeFromBaseline: boolean;
      createdAt: string;
    }[]
  > {
    const rows = await this.db.getAllAsync<{
      id: string;
      request_id: string;
      revision: number;
      amount_paise: number;
      outcome: string;
      verified_settlement_status: string;
      evidence_snapshot_json: string;
      provider_response_summary: string | null;
      is_demo: number;
      exclude_from_baseline: number;
      created_at: string;
    }>('SELECT * FROM request_history ORDER BY created_at DESC LIMIT ?', [Math.max(1, Math.min(500, limit))]);
    return rows.map((r) => ({
      id: r.id,
      requestId: r.request_id,
      revision: r.revision,
      amountPaise: r.amount_paise,
      outcome: r.outcome,
      verifiedSettlementStatus: 'UNVERIFIED' as const,
      evidenceSnapshotJson: r.evidence_snapshot_json,
      providerResponseSummary: r.provider_response_summary,
      isDemo: r.is_demo === 1,
      excludeFromBaseline: r.exclude_from_baseline === 1,
      createdAt: r.created_at,
    }));
  }

  async purgeSensitiveLocalData(): Promise<void> {
    await this.db.execAsync('BEGIN TRANSACTION;');
    try {
      await this.db.execAsync('DELETE FROM payment_drafts;');
      await this.db.execAsync('DELETE FROM request_history;');
      await this.db.execAsync('DELETE FROM receivers;');
      await this.db.execAsync('DELETE FROM baseline;');
      await this.db.execAsync('COMMIT;');
    } catch (err) {
      await this.db.execAsync('ROLLBACK;');
      throw err;
    }
  }
}

export function getDatabaseFileName(mode: 'development' | 'demo' | 'live'): string {
  return mode === 'demo' ? 'pause_demo.db' : 'pause_local.db';
}
