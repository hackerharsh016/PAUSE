/**
 * Versioned SQLite migrations (Task 02 local mobile persistence).
 *
 * Security note (honest gap documented per Task 02):
 * - Expo SQLite is NOT automatically encrypted at rest on all devices.
 * - Sensitive fields (`receiver_vpa_protected`, `original_uri_protected`) pass through
 *   an explicit `SensitiveFieldProtector` interface before write/after read.
 * - Production builds MUST wire platform-backed key encryption (Android Keystore / SQLCipher)
 *   and disable insecure cloud backup (`allowBackup=false`).
 * - Demo store uses a separate DB name (`pause_demo.db`) so fixtures never mix with live history.
 */

export interface SqliteExecutor {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params?: (string | number | null)[]): Promise<void>;
  getFirstAsync<T>(sql: string, params?: (string | number | null)[]): Promise<T | null>;
  getAllAsync<T>(sql: string, params?: (string | number | null)[]): Promise<T[]>;
}

export interface Migration {
  version: number;
  name: string;
  upSql: string;
  downSql: string;
}

export const MOBILE_MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: 'initial_local_schema',
    upSql: `
      CREATE TABLE IF NOT EXISTS schema_meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS payment_drafts (
        id TEXT PRIMARY KEY,
        revision INTEGER NOT NULL CHECK (revision >= 0),
        amount_paise INTEGER NOT NULL CHECK (amount_paise > 0),
        currency TEXT NOT NULL CHECK (currency = 'INR'),
        receiver_vpa_protected TEXT NOT NULL,
        original_uri_protected TEXT,
        payment_source TEXT NOT NULL,
        provider_package TEXT,
        state TEXT NOT NULL,
        draft_hash TEXT NOT NULL,
        cooldown_deadline_utc TEXT,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS request_history (
        id TEXT PRIMARY KEY,
        request_id TEXT NOT NULL,
        revision INTEGER NOT NULL CHECK (revision >= 0),
        amount_paise INTEGER NOT NULL CHECK (amount_paise > 0),
        outcome TEXT NOT NULL,
        verified_settlement_status TEXT NOT NULL DEFAULT 'UNVERIFIED'
          CHECK (verified_settlement_status IN ('UNVERIFIED', 'VERIFIED_BY_AUTHORISED_SOURCE')),
        evidence_snapshot_json TEXT NOT NULL,
        provider_response_summary TEXT,
        is_demo INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0, 1)),
        exclude_from_baseline INTEGER NOT NULL DEFAULT 0 CHECK (exclude_from_baseline IN (0, 1)),
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS receivers (
        id TEXT PRIMARY KEY,
        contact_ref TEXT,
        receiver_vpa_protected TEXT NOT NULL,
        user_label TEXT NOT NULL,
        source TEXT NOT NULL,
        verification_status TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS baseline (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        history_count INTEGER NOT NULL DEFAULT 0,
        median_paise INTEGER,
        mad_paise INTEGER,
        version TEXT NOT NULL,
        computed_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS preferences (
        key TEXT PRIMARY KEY,
        value_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS consent_events (
        id TEXT PRIMARY KEY,
        capability TEXT NOT NULL,
        action TEXT NOT NULL CHECK (action IN ('granted', 'revoked')),
        notice_version TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
    `,
    downSql: `
      DROP TABLE IF EXISTS consent_events;
      DROP TABLE IF EXISTS preferences;
      DROP TABLE IF EXISTS baseline;
      DROP TABLE IF EXISTS receivers;
      DROP TABLE IF EXISTS request_history;
      DROP TABLE IF EXISTS payment_drafts;
      DROP TABLE IF EXISTS schema_meta;
    `,
  },
];

export async function getCurrentSchemaVersion(db: SqliteExecutor): Promise<number> {
  await db.execAsync(
    'CREATE TABLE IF NOT EXISTS schema_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);',
  );
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM schema_meta WHERE key = ?',
    ['schema_version'],
  );
  if (!row) return 0;
  const parsed = Number(row.value);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : 0;
}

export async function runMigrationsUp(db: SqliteExecutor): Promise<number> {
  let current = await getCurrentSchemaVersion(db);
  for (const mig of MOBILE_MIGRATIONS) {
    if (mig.version <= current) continue;
    await db.execAsync('BEGIN TRANSACTION;');
    try {
      await db.execAsync(mig.upSql);
      await db.runAsync(
        'INSERT OR REPLACE INTO schema_meta (key, value) VALUES (?, ?)',
        ['schema_version', String(mig.version)],
      );
      await db.execAsync('COMMIT;');
      current = mig.version;
    } catch (err) {
      await db.execAsync('ROLLBACK;');
      throw err;
    }
  }
  return current;
}

export async function runMigrationsDown(db: SqliteExecutor, targetVersion = 0): Promise<number> {
  let current = await getCurrentSchemaVersion(db);
  for (const mig of [...MOBILE_MIGRATIONS].reverse()) {
    if (mig.version > current || mig.version <= targetVersion) continue;
    await db.execAsync('BEGIN TRANSACTION;');
    try {
      await db.execAsync(mig.downSql);
      if (targetVersion > 0) {
        await db.execAsync(
          'CREATE TABLE IF NOT EXISTS schema_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);',
        );
        await db.runAsync(
          'INSERT OR REPLACE INTO schema_meta (key, value) VALUES (?, ?)',
          ['schema_version', String(mig.version - 1)],
        );
      }
      await db.execAsync('COMMIT;');
      current = mig.version - 1;
    } catch (err) {
      await db.execAsync('ROLLBACK;');
      throw err;
    }
  }
  return current;
}
