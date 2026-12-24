/**
 * SecureStore-backed session token manager & Supabase OTP client (PAUSE Auth ≠ Bank OTP).
 *
 * Security invariants:
 * - Never stores tokens in SQLite or AsyncStorage.
 * - Never logs access or refresh tokens.
 * - Supports explicit local-only mode when signed out or unconfigured.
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
      const rawExpired = await this.store.getItemAsync(SESSION_KEY);
      // Do not clear if a refreshToken exists; caller may refresh via refreshSupabaseSession
      const expMs = Date.parse(parsed.expiresAtIso);
      if (Number.isNaN(expMs) || expMs <= this.nowMs()) {
        // Expired session must not be reused as authenticated
        void rawExpired;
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
  try {
    const SecureStore = await import('expo-secure-store');
    if (typeof SecureStore.getItemAsync === 'function') {
      return new SessionStore({
        getItemAsync: (k) => SecureStore.getItemAsync(k),
        setItemAsync: (k, v) => SecureStore.setItemAsync(k, v),
        deleteItemAsync: (k) => SecureStore.deleteItemAsync(k),
      });
    }
  } catch {
    // Fallback to ephemeral in-memory store in non-native test environments
  }
  const memory = new Map<string, string>();
  return new SessionStore({
    getItemAsync: async (k) => memory.get(k) ?? null,
    setItemAsync: async (k, v) => {
      memory.set(k, v);
    },
    deleteItemAsync: async (k) => {
      memory.delete(k);
    },
  });
}

let sharedSessionStorePromise: Promise<SessionStore> | null = null;

export function getSharedSessionStore(): Promise<SessionStore> {
  if (!sharedSessionStorePromise) {
    sharedSessionStorePromise = createExpoSessionStore();
  }
  return sharedSessionStorePromise;
}

export async function getActiveAccessToken(): Promise<string | null> {
  const store = await getSharedSessionStore();
  const active = await store.getAccessToken();
  if (active) return active;

  // Attempt transparent refresh if SecureStore still holds a refresh token
  try {
    const SecureStore = await import('expo-secure-store');
    if (typeof SecureStore.getItemAsync === 'function') {
      const raw = await SecureStore.getItemAsync(SESSION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AuthSession>;
        if (parsed.refreshToken) {
          const refreshed = await refreshSupabaseSession(parsed.refreshToken);
          if (refreshed.ok) {
            await store.saveSession(refreshed.session);
            return refreshed.session.accessToken;
          }
        }
      }
    }
  } catch {
    // Ignore refresh errors and treat as unauthenticated
  }
  return null;
}

export function getSupabaseConfig(): { url: string; key: string } | null {
  const url = (process.env.EXPO_PUBLIC_SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
  const key = (process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '').trim();
  if (!url || !key) return null;
  if (key.includes('REPLACE_WITH') || key.includes('placeholder') || url.includes('example')) {
    return null;
  }
  return { url, key };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig() !== null;
}

async function readAuthErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const body = (await res.json()) as {
      error_description?: string;
      msg?: string;
      message?: string;
    };
    const msg = body.error_description || body.msg || body.message;
    if (typeof msg === 'string' && msg.trim().length > 0) {
      return `${msg.trim()} (HTTP ${res.status})`;
    }
  } catch {
    // Fallback to HTTP status
  }
  return `${fallback} (HTTP ${res.status}).`;
}

function buildAuthSession(json: {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  user?: { id?: string };
}): AuthSession | null {
  if (!json.access_token || !json.user?.id) return null;
  const expiresInSec =
    typeof json.expires_in === 'number' && json.expires_in > 0 ? json.expires_in : 3600;
  return {
    accessToken: json.access_token,
    refreshToken: json.refresh_token ?? null,
    userId: json.user.id,
    expiresAtIso: new Date(Date.now() + expiresInSec * 1000).toISOString(),
  };
}

export async function signUpSupabaseEmail(
  email: string,
  password: string,
  fullName?: string,
  fetchImpl: typeof fetch = fetch,
): Promise<
  | { ok: true; status: 'authenticated'; session: AuthSession }
  | { ok: true; status: 'confirmation_required'; email: string }
  | { ok: false; code: 'NOT_CONFIGURED' | 'AUTH_ERROR'; message: string }
> {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    return {
      ok: false,
      code: 'NOT_CONFIGURED',
      message: 'Supabase Auth credentials are not configured in this build.',
    };
  }
  try {
    const cleanEmail = email.trim();
    const res = await fetchImpl(`${cfg.url}/auth/v1/signup`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: cfg.key,
      },
      body: JSON.stringify({
        email: cleanEmail,
        password,
        ...(fullName?.trim() ? { data: { full_name: fullName.trim() } } : {}),
      }),
    });
    if (!res.ok) {
      return {
        ok: false,
        code: 'AUTH_ERROR',
        message: await readAuthErrorMessage(res, 'Could not create PAUSE account'),
      };
    }
    const json = (await res.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      user?: { id?: string };
      id?: string;
    };
    const session = buildAuthSession(json);
    if (session) {
      return { ok: true, status: 'authenticated', session };
    }
    return { ok: true, status: 'confirmation_required', email: cleanEmail };
  } catch {
    return {
      ok: false,
      code: 'AUTH_ERROR',
      message: 'Network error while creating PAUSE account.',
    };
  }
}

export async function signInSupabasePassword(
  email: string,
  password: string,
  fetchImpl: typeof fetch = fetch,
): Promise<
  | { ok: true; session: AuthSession }
  | { ok: false; code: 'NOT_CONFIGURED' | 'AUTH_ERROR'; message: string }
> {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    return {
      ok: false,
      code: 'NOT_CONFIGURED',
      message: 'Supabase Auth credentials are not configured in this build.',
    };
  }
  try {
    const res = await fetchImpl(`${cfg.url}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: cfg.key,
      },
      body: JSON.stringify({ email: email.trim(), password }),
    });
    if (!res.ok) {
      return {
        ok: false,
        code: 'AUTH_ERROR',
        message: await readAuthErrorMessage(res, 'Invalid email or password'),
      };
    }
    const json = (await res.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      user?: { id?: string };
    };
    const session = buildAuthSession(json);
    if (!session) {
      return {
        ok: false,
        code: 'AUTH_ERROR',
        message: 'Auth server returned an incomplete session.',
      };
    }
    return { ok: true, session };
  } catch {
    return {
      ok: false,
      code: 'AUTH_ERROR',
      message: 'Network error while signing in to PAUSE.',
    };
  }
}

export async function refreshSupabaseSession(
  refreshToken: string,
  fetchImpl: typeof fetch = fetch,
): Promise<
  | { ok: true; session: AuthSession }
  | { ok: false; code: 'NOT_CONFIGURED' | 'AUTH_ERROR'; message: string }
> {
  const cfg = getSupabaseConfig();
  if (!cfg || !refreshToken) {
    return {
      ok: false,
      code: 'NOT_CONFIGURED',
      message: 'Refresh session unavailable.',
    };
  }
  try {
    const res = await fetchImpl(`${cfg.url}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: cfg.key,
      },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
    if (!res.ok) {
      return {
        ok: false,
        code: 'AUTH_ERROR',
        message: await readAuthErrorMessage(res, 'Session refresh failed'),
      };
    }
    const json = (await res.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      user?: { id?: string };
    };
    const session = buildAuthSession(json);
    if (!session) {
      return { ok: false, code: 'AUTH_ERROR', message: 'Incomplete refresh response.' };
    }
    return { ok: true, session };
  } catch {
    return { ok: false, code: 'AUTH_ERROR', message: 'Network error refreshing session.' };
  }
}

export async function requestSupabaseOtp(
  contact: string,
  fetchImpl: typeof fetch = fetch,
): Promise<{ ok: true; channel: 'email' | 'phone' } | { ok: false; code: 'NOT_CONFIGURED' | 'AUTH_ERROR'; message: string }> {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    return {
      ok: false,
      code: 'NOT_CONFIGURED',
      message: 'Supabase Auth credentials are not configured in this build.',
    };
  }
  const trimmed = contact.trim();
  const isEmail = trimmed.includes('@');
  const body = isEmail ? { email: trimmed, create_user: true } : { phone: trimmed, create_user: true };
  try {
    const res = await fetchImpl(`${cfg.url}/auth/v1/otp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: cfg.key,
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      return {
        ok: false,
        code: 'AUTH_ERROR',
        message: await readAuthErrorMessage(res, 'Could not send PAUSE verification code'),
      };
    }
    return { ok: true, channel: isEmail ? 'email' : 'phone' };
  } catch {
    return {
      ok: false,
      code: 'AUTH_ERROR',
      message: 'Network error while requesting PAUSE verification code.',
    };
  }
}

export async function verifySupabaseOtp(
  contact: string,
  token: string,
  fetchImpl: typeof fetch = fetch,
  otpType?: 'email' | 'sms' | 'signup',
): Promise<
  | { ok: true; session: AuthSession }
  | { ok: false; code: 'NOT_CONFIGURED' | 'AUTH_ERROR'; message: string }
> {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    return {
      ok: false,
      code: 'NOT_CONFIGURED',
      message: 'Supabase Auth credentials are not configured in this build.',
    };
  }
  const trimmed = contact.trim();
  const isEmail = trimmed.includes('@');
  const resolvedType = otpType ?? (isEmail ? 'email' : 'sms');
  const body = isEmail
    ? { email: trimmed, token: token.trim(), type: resolvedType }
    : { phone: trimmed, token: token.trim(), type: resolvedType === 'signup' ? 'sms' : resolvedType };
  try {
    const res = await fetchImpl(`${cfg.url}/auth/v1/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: cfg.key,
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      return {
        ok: false,
        code: 'AUTH_ERROR',
        message: await readAuthErrorMessage(res, 'Invalid or expired PAUSE verification code'),
      };
    }
    const json = (await res.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      user?: { id?: string };
    };
    const session = buildAuthSession(json);
    if (!session) {
      return {
        ok: false,
        code: 'AUTH_ERROR',
        message: 'Auth server returned an incomplete session.',
      };
    }
    return { ok: true, session };
  } catch {
    return {
      ok: false,
      code: 'AUTH_ERROR',
      message: 'Network error while verifying PAUSE code.',
    };
  }
}
