import { SessionStore } from '../src/auth/supabaseAuth';
import {
  getCurrentSchemaVersion,
  runMigrationsDown,
  runMigrationsUp,
  type SqliteExecutor,
} from '../src/database/migrations';
import { LocalDatabaseRepositories, getDatabaseFileName } from '../src/database/repositories';

function createFakeSqlite(): SqliteExecutor {
  const meta = new Map<string, string>();
  const drafts = new Map<string, Record<string, string | number | null>>();
  const consents: Record<string, string>[] = [];

  return {
    async execAsync(sql: string) {
      if (sql.includes('DROP TABLE IF EXISTS schema_meta')) meta.clear();
      if (sql.includes('DROP TABLE IF EXISTS payment_drafts') || sql.includes('DELETE FROM payment_drafts')) {
        drafts.clear();
      }
      if (sql.includes('DROP TABLE IF EXISTS consent_events')) consents.length = 0;
    },
    async runAsync(sql: string, params = []) {
      if (sql.includes('INTO schema_meta')) {
        meta.set(String(params[0]), String(params[1]));
      } else if (sql.includes('INTO payment_drafts')) {
        drafts.set(String(params[0]), {
          id: params[0],
          revision: params[1],
          amount_paise: params[2],
          currency: params[3],
          receiver_vpa_protected: params[4],
          original_uri_protected: params[5],
          payment_source: params[6],
          provider_package: params[7],
          state: params[8],
          draft_hash: params[9],
          cooldown_deadline_utc: params[10],
          updated_at: params[11],
        });
      } else if (sql.includes('INTO consent_events')) {
        consents.push({
          id: String(params[0]),
          capability: String(params[1]),
          action: String(params[2]),
        });
      }
    },
    async getFirstAsync<T>(sql: string, params = []) {
      if (sql.includes('FROM schema_meta')) {
        const val = meta.get(String(params[0]));
        return val === undefined ? null : ({ value: val } as T);
      }
      if (sql.includes('FROM payment_drafts')) {
        return (drafts.get(String(params[0])) ?? null) as T | null;
      }
      return null;
    },
    async getAllAsync<T>() {
      return [] as T[];
    },
  };
}

describe('SessionStore (SecureStore adapter)', () => {
  test('persists, restores, rejects expired, and clears session on logout', async () => {
    const kv = new Map<string, string>();
    let now = Date.parse('2026-12-24T00:00:00Z');
    const store = new SessionStore(
      {
        async getItemAsync(k) {
          return kv.get(k) ?? null;
        },
        async setItemAsync(k, v) {
          kv.set(k, v);
        },
        async deleteItemAsync(k) {
          kv.delete(k);
        },
      },
      () => now,
    );

    await store.saveSession({
      accessToken: 'tok-test',
      refreshToken: 'ref-test',
      userId: '11111111-1111-4111-8111-111111111111',
      expiresAtIso: '2026-12-24T01:00:00Z',
    });
    expect(await store.getAccessToken()).toBe('tok-test');

    // Simulate token expiry
    now = Date.parse('2026-12-24T02:00:00Z');
    expect(await store.getAccessToken()).toBeNull();

    await store.clearSession();
    expect(kv.size).toBe(0);
  });
});

describe('SQLite migrations & LocalDatabaseRepositories', () => {
  test('migrates up, persists/reads draft, purges, and rolls down cleanly', async () => {
    const db = createFakeSqlite();
    expect(await getCurrentSchemaVersion(db)).toBe(0);
    expect(await runMigrationsUp(db)).toBe(1);
    expect(await getCurrentSchemaVersion(db)).toBe(1);

    const repo = new LocalDatabaseRepositories(db);
    await repo.upsertDraft({
      id: 'draft-1',
      revision: 0,
      amountPaise: 25000,
      currency: 'INR',
      receiverVpa: 'demo@example',
      originalUri: null,
      paymentSource: 'upi_id',
      providerPackage: null,
      state: 'DRAFT',
      draftHash: 'a'.repeat(64),
      cooldownDeadlineUtc: null,
      updatedAt: '2026-12-24T00:00:00Z',
    });

    const loaded = await repo.getDraft('draft-1');
    expect(loaded?.amountPaise).toBe(25000);
    expect(loaded?.receiverVpa).toBe('demo@example');

    // Rejects non-integer / zero paise
    await expect(
      repo.upsertDraft({
        id: 'draft-bad',
        revision: 0,
        amountPaise: 0,
        currency: 'INR',
        receiverVpa: 'demo@example',
        originalUri: null,
        paymentSource: 'upi_id',
        providerPackage: null,
        state: 'DRAFT',
        draftHash: 'a'.repeat(64),
        cooldownDeadlineUtc: null,
        updatedAt: '2026-12-24T00:00:00Z',
      }),
    ).rejects.toThrow(RangeError);

    await repo.purgeSensitiveLocalData();
    expect(await repo.getDraft('draft-1')).toBeNull();

    expect(await runMigrationsDown(db, 0)).toBe(0);
    expect(await getCurrentSchemaVersion(db)).toBe(0);
    expect(getDatabaseFileName('demo')).toBe('pause_demo.db');
    expect(getDatabaseFileName('live')).toBe('pause_local.db');
  });
});
