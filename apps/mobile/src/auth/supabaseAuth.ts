/**
 * SecureStore-backed session token manager (PAUSE Auth ≠ Bank OTP).
 *
 * Security invariants:
 * - Never stores tokens in SQLite or AsyncStorage.
 * - Never logs access or refresh tokens.
 * - Supports explicit local-only mode when signed out.
 */

export interface AuthSession {
  accessToken: string;
  refreshToken: string | null;
  userId: string;
  expiresAtIso: string;
}

export interface SecureKeyValueStore {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
}

const SESSION_KEY = 'pause.auth.session.v1';

export class SessionStore {
  constructor(
    private readonly store: SecureKeyValueStore,
    private readonly nowMs: () => number = () => Date.now(),
  ) {}

  async saveSession(session: AuthSession): Promise<void> {
    if (!session.accessToken || !session.userId) {
      throw new Error('Cannot persist empty auth session.');
    }
    await this.store.setItemAsync(SESSION_KEY, JSON.stringify(session));
  }

  async restoreSession(): Promise<AuthSession | null> {
    const raw = await this.store.getItemAsync(SESSION_KEY);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as Partial<AuthSession>;
      if (
        typeof parsed.accessToken !== 'string' ||
        typeof parsed.userId !== 'string' ||
        typeof parsed.expiresAtIso !== 'string'
      ) {
        await this.clearSession();
        return null;
      }
      const expMs = Date.parse(parsed.expiresAtIso);
      if (Number.isNaN(expMs) || expMs <= this.nowMs()) {
        // Expired session must not be reused as authenticated
        return null;
      }
      return {
        accessToken: parsed.accessToken,
        refreshToken: typeof parsed.refreshToken === 'string' ? parsed.refreshToken : null,
        userId: parsed.userId,
        expiresAtIso: parsed.expiresAtIso,
      };
    } catch {
      await this.clearSession();
      return null;
    }
  }

  async getAccessToken(): Promise<string | null> {
    const session = await this.restoreSession();
    return session?.accessToken ?? null;
  }

  async clearSession(): Promise<void> {
    await this.store.deleteItemAsync(SESSION_KEY);
  }
}

export async function createExpoSessionStore(): Promise<SessionStore> {
  const SecureStore = await import('expo-secure-store');
  return new SessionStore({
    getItemAsync: (k) => SecureStore.getItemAsync(k),
    setItemAsync: (k, v) => SecureStore.setItemAsync(k, v),
    deleteItemAsync: (k) => SecureStore.deleteItemAsync(k),
  });
}
