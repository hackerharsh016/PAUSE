/**
 * Runtime SQLite bridge wiring `LocalDatabaseRepositories` into PAUSE mobile stores (Task 10).
 *
 * Security & persistence invariants:
 * - Isolates demo DB (`pause_demo.db`) from live DB (`pause_local.db`).
 * - Persists active orchestrator recovery state (cooldown deadlines & LAUNCHING flag)
 *   plus request history so process kill/reopen recovers truthfully (AT-08).
 * - Gracefully no-ops if native `expo-sqlite` is unavailable (e.g. Jest Node test env)
 *   unless an explicit test executor is injected via `setSqliteBridgeForTesting`.
 */

import type { RiskAssessResponse } from '../../../../packages/contracts/src/api';
import type { CooldownState, PaymentPhase, RequestHistoryRecord } from '../orchestrator/paymentTypes';
import type { FrozenDraftSnapshot } from '../stores/paymentDraftStore';
import { runMigrationsUp, type SqliteExecutor } from './migrations';
import { getDatabaseFileName, LocalDatabaseRepositories } from './repositories';

const RECOVERY_PREF_KEY = 'orchestrator.recovery.v1';
const HISTORY_PREF_KEY = 'orchestrator.history_ui.v1';

export interface PersistedOrchestratorRecovery {
  phase: PaymentPhase;
  frozenDraft: FrozenDraftSnapshot;
  draftHash: string;
  assessment: RiskAssessResponse | null;
  cooldown: CooldownState | null;
  isOfflineFallback: boolean;
  fallbackReason: string | null;
  savedAtIso: string;
}

let testExecutorOverride: SqliteExecutor | null = null;
let cachedDb: SqliteExecutor | null = null;
let cachedRepo: LocalDatabaseRepositories | null = null;
let initPromise: Promise<{ db: SqliteExecutor; repo: LocalDatabaseRepositories } | null> | null = null;

export function setSqliteBridgeForTesting(executor: SqliteExecutor | null): void {
  testExecutorOverride = executor;
  cachedDb = null;
  cachedRepo = null;
  initPromise = null;
}

function getAppMode(): 'development' | 'demo' | 'live' {
  const raw = process.env.EXPO_PUBLIC_APP_MODE;
  if (raw === 'demo' || raw === 'live') return raw;
  return 'development';
}

async function openNativeSqlite(): Promise<SqliteExecutor | null> {
  if (testExecutorOverride) return testExecutorOverride;
  try {
    const SQLite = await import('expo-sqlite');
    if (typeof SQLite.openDatabaseAsync !== 'function') return null;
    const dbName = getDatabaseFileName(getAppMode());
    const nativeDb = await SQLite.openDatabaseAsync(dbName);
    return {
      execAsync: (sql) => nativeDb.execAsync(sql),
      runAsync: async (sql, params = []) => {
        await nativeDb.runAsync(sql, params);
      },
      getFirstAsync: (sql, params = []) => nativeDb.getFirstAsync(sql, params),
      getAllAsync: (sql, params = []) => nativeDb.getAllAsync(sql, params),
    };
  } catch {
    return null;
  }
}

export async function getLocalPersistence(): Promise<{
  db: SqliteExecutor;
  repo: LocalDatabaseRepositories;
} | null> {
  if (cachedDb && cachedRepo) return { db: cachedDb, repo: cachedRepo };
  if (!initPromise) {
    initPromise = (async () => {
      const db = await openNativeSqlite();
      if (!db) return null;
      await runMigrationsUp(db);
      const repo = new LocalDatabaseRepositories(db);
      cachedDb = db;
      cachedRepo = repo;
      return { db, repo };
    })();
  }
  const result = await initPromise;
  if (!result) initPromise = null;
  return result;
}

export async function savePersistedRecovery(
  recovery: PersistedOrchestratorRecovery | null,
): Promise<void> {
  const ctx = await getLocalPersistence();
  if (!ctx) return;
  if (recovery === null) {
    await ctx.db.runAsync('DELETE FROM preferences WHERE key = ?', [RECOVERY_PREF_KEY]);
    return;
  }
  await ctx.repo.upsertDraft({
    id: recovery.frozenDraft.draftId,
    revision: recovery.frozenDraft.revision,
    amountPaise: recovery.frozenDraft.amountPaise,
    currency: 'INR',
    receiverVpa: recovery.frozenDraft.receiverVpa,
    originalUri: recovery.frozenDraft.originalUri,
    paymentSource: recovery.frozenDraft.paymentSource,
    providerPackage: recovery.frozenDraft.providerPackage,
    state: recovery.phase,
    draftHash: recovery.draftHash,
    cooldownDeadlineUtc: recovery.cooldown ? new Date(recovery.cooldown.deadlineUtcMs).toISOString() : null,
    updatedAt: recovery.savedAtIso,
  });
  await ctx.db.runAsync(
    'INSERT OR REPLACE INTO preferences (key, value_json, updated_at) VALUES (?, ?, ?)',
    [RECOVERY_PREF_KEY, JSON.stringify(recovery), recovery.savedAtIso],
  );
}

export async function loadPersistedRecovery(): Promise<PersistedOrchestratorRecovery | null> {
  const ctx = await getLocalPersistence();
  if (!ctx) return null;
  const row = await ctx.db.getFirstAsync<{ value_json: string }>(
    'SELECT value_json FROM preferences WHERE key = ?',
    [RECOVERY_PREF_KEY],
  );
  if (!row) return null;
  try {
    const parsed = JSON.parse(row.value_json) as PersistedOrchestratorRecovery;
    if (!parsed?.frozenDraft?.draftId || !parsed?.phase || !parsed?.draftHash) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function savePersistedHistoryRecord(record: RequestHistoryRecord): Promise<void> {
  const ctx = await getLocalPersistence();
  if (!ctx) return;
  await ctx.repo.saveRequestHistory({
    id: record.id,
    requestId: record.requestId,
    revision: record.revision,
    amountPaise: record.amountPaise,
    outcome: record.outcome,
    evidenceSnapshotJson: JSON.stringify({
      evidenceCodes: record.evidenceCodes,
      unavailableChecks: record.unavailableChecks,
      riskScore: record.riskScore,
      riskLevel: record.riskLevel,
      riskMode: record.riskMode,
    }),
    providerResponseSummary: record.detail,
    isDemo: record.isDemo,
    excludeFromBaseline: record.excludeFromBaseline,
    createdAt: record.createdAt,
  });
  // Persist UI-safe masked summary list (no raw VPA or raw URI)
  const existing = await loadPersistedHistoryRecords();
  const next = [record, ...existing.filter((r) => r.id !== record.id)].slice(0, 100);
  await ctx.db.runAsync(
    'INSERT OR REPLACE INTO preferences (key, value_json, updated_at) VALUES (?, ?, ?)',
    [HISTORY_PREF_KEY, JSON.stringify(next), record.createdAt],
  );
}

export async function loadPersistedHistoryRecords(): Promise<RequestHistoryRecord[]> {
  const ctx = await getLocalPersistence();
  if (!ctx) return [];
  const row = await ctx.db.getFirstAsync<{ value_json: string }>(
    'SELECT value_json FROM preferences WHERE key = ?',
    [HISTORY_PREF_KEY],
  );
  if (row) {
    try {
      const parsed = JSON.parse(row.value_json) as RequestHistoryRecord[];
      if (Array.isArray(parsed)) return parsed;
    } catch {
      // Fall back to request_history table
    }
  }
  const rows = await ctx.repo.listRequestHistory(100);
  return rows.map((r) => {
    let snap: {
      evidenceCodes?: string[];
      unavailableChecks?: string[];
      riskScore?: number | null;
      riskLevel?: RequestHistoryRecord['riskLevel'];
      riskMode?: RequestHistoryRecord['riskMode'];
    } = {};
    try {
      snap = JSON.parse(r.evidenceSnapshotJson);
    } catch {
      snap = {};
    }
    return {
      id: r.id,
      requestId: r.requestId,
      draftId: r.requestId,
      revision: r.revision,
      amountPaise: r.amountPaise,
      receiverLabel: 'Saved request',
      receiverMasked: '••••',
      providerLabel: 'UPI App',
      providerPackage: null,
      outcome: r.outcome as RequestHistoryRecord['outcome'],
      verifiedSettlementStatus: 'UNVERIFIED',
      riskScore: snap.riskScore ?? null,
      riskLevel: snap.riskLevel ?? null,
      riskMode: snap.riskMode ?? null,
      modelVersion: null,
      policyVersion: null,
      evidenceCodes: snap.evidenceCodes ?? [],
      unavailableChecks: snap.unavailableChecks ?? [],
      isDemo: r.isDemo,
      excludeFromBaseline: r.excludeFromBaseline,
      detail: r.providerResponseSummary,
      createdAt: r.createdAt,
    };
  });
}

export async function purgeAllLocalData(): Promise<void> {
  const ctx = await getLocalPersistence();
  if (!ctx) return;
  await ctx.repo.purgeSensitiveLocalData();
  await ctx.db.runAsync('DELETE FROM preferences WHERE key IN (?, ?)', [
    RECOVERY_PREF_KEY,
    HISTORY_PREF_KEY,
  ]);
}
