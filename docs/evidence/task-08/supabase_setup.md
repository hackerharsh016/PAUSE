# Live Supabase Auth, Realtime & Expo Push Setup Guide (Task 08 Follow-up)

Both `services/backend/.env` and `apps/mobile/.env` have been created with safe placeholders and are strictly **gitignored** (`.env` / `.env.*` in `.gitignore`). **Never paste secrets into chat or commit real keys.**

## 1. Option A — Local Supabase Stack (CLI + Docker)

Both Docker (`29.10.2`) and Supabase CLI (`2.109.1`) are installed locally:

```powershell
supabase start
supabase status
```

Copy the printed local values into:
- `services/backend/.env` (`DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_JWT_ISSUER`, `SUPABASE_JWKS_URL`, `SUPABASE_SERVICE_ROLE_KEY`)
- `apps/mobile/.env` (`EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`)

## 2. Option B — Owned Dev Supabase Cloud Project

In your Supabase dashboard → Project Settings → API / Authentication:
- Copy Project URL → `SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_URL`
- Set `SUPABASE_JWT_ISSUER=<SUPABASE_URL>/auth/v1`
- Set `SUPABASE_JWKS_URL=<SUPABASE_URL>/auth/v1/.well-known/jwks.json`
- Copy **anon/publishable** key → `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- Copy **service_role** key → `SUPABASE_SERVICE_ROLE_KEY` (backend `.env` **ONLY**)
- Copy Postgres connection string → `DATABASE_URL` (`postgresql+psycopg://...`)

## 3. Apply Schema & Create Test Accounts (A & B)

```powershell
Set-Location services\backend
..\..\.venv\Scripts\python.exe -m alembic upgrade head
```

Create two owned test users (`A` sender, `B` guardian) in Supabase Auth (Dashboard or local Studio), then obtain JWTs for A and B to verify live RLS isolation & Realtime subscriptions on `guardian_alerts` / `guardian_responses`.

## 4. Real Expo Push Notifications (Physical Android Devices)

1. `expo-notifications` is installed and pinned to Expo SDK 58 in `apps/mobile/package.json`.
2. Add your FCM V1 credentials inside EAS/Expo Push Dashboard (never commit `google-services.json` — it is gitignored).
3. Place your server-only token in `services/backend/.env` as `EXPO_ACCESS_TOKEN`.
4. Connect an authorized physical Android device (`adb devices -l`) and rebuild:
   ```powershell
   Set-Location apps\mobile
   npx expo run:android --device
   ```
5. Pass `ExpoPushTransport(access_token=settings.expo_access_token)` to `process_outbox_once()` / `PostgresGuardianStore.process_outbox_once()`.
