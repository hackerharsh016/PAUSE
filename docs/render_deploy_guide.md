# PAUSE Safe Pay — Render Cloud Backend Deployment & Standalone Android APK Guide

Use this guide to host the **PAUSE FastAPI + Hybrid ML Backend** on [Render](https://render.com) and connect a **Standalone Release Android APK** to it for an untethered live demo on a real Android phone (no laptop USB cable or Metro server required during the demo).

> [!IMPORTANT]
> Never commit real `.env` files, service-role keys, signing keystores, or JWT secrets to Git. Only use **Supabase Publishable / Anon keys** in `apps/mobile/.env`, and keep **Service Role / Expo Push tokens** strictly inside Render's server Environment Variables UI.

---

## 1. Prerequisites

1. A **GitHub / GitLab repository** containing this codebase (with [services/backend/Dockerfile](file:///C:/Projects/PAUSE/services/backend/Dockerfile), [render.yaml](file:///C:/Projects/PAUSE/render.yaml), and [.dockerignore](file:///C:/Projects/PAUSE/.dockerignore)).
2. A **Render** account (Free or Starter web service tier).
3. A **Supabase** project (Free tier works) — required because `APP_ENV=production` enforces HTTPS Supabase JWT issuer & JWKS verification in [config.py](file:///C:/Projects/PAUSE/services/backend/app/config.py#L36-L43).

---

## 2. Step 1 — Get Your Supabase Values

From your Supabase Project Dashboard (**Project Settings → API / Data API**):
1. Copy **Project URL**: `https://<PROJECT_REF>.supabase.co`
2. Copy **Publishable / anon public key** (for `apps/mobile/.env` ONLY).
3. Copy **service_role secret key** (for Render server env vars ONLY if using server-side DB/admin tasks; optional for stateless ML demo).
4. Enable **Email** provider in **Authentication → Sign In / Providers** so users can register with Email + Password (`Create account`) inside PAUSE and receive a real JWT Bearer token for `/api/v1/risk/assess`, `/guardians`, and `/safety`.
   - For immediate hackathon demo sign-up without SMTP email confirmation delays, turn **OFF** *Confirm email* under **Authentication → Sign In / Providers → Email**.
   - Under **Project Settings → JWT Keys**, ensure an **ECC (P-256 / `ES256`)** or RSA asymmetric signing key is active so `https://<PROJECT_REF>.supabase.co/auth/v1/.well-known/jwks.json` publishes public keys (`APP_ENV=production` rejects legacy HS256-only tokens per PAUSE security rules).

*(Database & Profile Sync)*: Run `alembic -c services/backend/alembic.ini upgrade head` once against your Supabase Postgres URI (`DATABASE_URL`) and set `DATABASE_URL` in Render env vars. Migration `0002_auth_profile_sync_trigger` installs an automatic `auth.users -> public.profiles` trigger + backfill, and PAUSE also calls `POST /api/v1/profile/sync` on sign-in and records anonymized risk summaries to `public.assessments` whenever `DATABASE_URL` is configured on Render.

---

## 3. Step 2 — Deploy FastAPI + Hybrid ML Backend on Render

### Option A: One-Click Blueprint (`render.yaml`)
1. Push your repo branch containing [render.yaml](file:///C:/Projects/PAUSE/render.yaml).
2. In Render Dashboard: **New + → Blueprint** → select your repository → Render detects `pause-safe-pay-api` (`runtime: docker`, `dockerfilePath: ./services/backend/Dockerfile`, `dockerContext: .`, `healthCheckPath: /health`).
3. Fill in the prompted `sync: false` environment variables (listed in Option B below) and click **Apply**.

### Option B: Manual Docker Web Service Setup
1. In Render Dashboard: **New + → Web Service** → connect your repository.
2. Configure build settings carefully:
   - **Language / Runtime:** `Docker`
   - **Branch:** your pushed branch
   - **Root Directory:** *(leave blank — repo root `.` is required so Docker can copy `packages/intelligence`, `packages/risk-config`, `ml/artifacts`, and `services/backend`)*
   - **Dockerfile Path:** `./services/backend/Dockerfile`
   - **Health Check Path:** `/health`
   - **Instance Type:** `Free` (or `Starter` to eliminate spin-down delays)
3. Add **Environment Variables** in Render:

| Key | Value | Notes |
| --- | --- | --- |
| `APP_ENV` | `production` | Enforces HTTPS JWKS & disables HS256 test auth |
| `ALLOW_LOCAL_HS256_AUTH` | `false` | Must be `false` in `production` |
| `SUPABASE_URL` | `https://<PROJECT_REF>.supabase.co` | Your Supabase Project URL |
| `SUPABASE_JWT_ISSUER` | `https://<PROJECT_REF>.supabase.co/auth/v1` | Must start with `https://` |
| `SUPABASE_JWT_AUDIENCE` | `authenticated` | Standard Supabase Auth audience |
| `SUPABASE_JWKS_URL` | `https://<PROJECT_REF>.supabase.co/auth/v1/.well-known/jwks.json` | Must start with `https://` |
| `DATABASE_URL` | *(your Supabase Postgres URI)* | Optional unless running Postgres migrations/store |
| `SUPABASE_SERVICE_ROLE_KEY` | *(optional server secret)* | Server-only; never put in mobile `.env` |
| `EXPO_ACCESS_TOKEN` | *(optional Expo push token)* | Required only for live 2-device push delivery |

4. Deploy and verify BOTH endpoints in your browser:
   - `https://<your-render-service>.onrender.com/health` → `{"status":"ok","service":"pause-backend",...}`
   - `https://<your-render-service>.onrender.com/ready` → `{"status":"ready","model_loaded":true,"model_version":"1.0.0-synthetic-v1","mode":"ONLINE_HYBRID",...}`

> [!TIP]
> **Render Free Tier Cold-Start Warning:** Free Render services sleep after 15 minutes of inactivity and take ~30–60 s to cold-boot. Because PAUSE enforces a 3 s risk API timeout before automatically falling back to `OFFLINE_RULES`, always open `/ready` in a browser **1 minute before starting your demo** so the container is warm.

---

## 4. Step 3 — Connect the Mobile App (`apps/mobile/.env`)

Open `apps/mobile/.env` (create it from [apps/mobile/.env.example](file:///C:/Projects/PAUSE/apps/mobile/.env.example) if missing) and replace `10.0.2.2` / localhost values with your live Render & Supabase URLs:

```dotenv
EXPO_PUBLIC_API_BASE_URL=https://<your-render-service>.onrender.com
EXPO_PUBLIC_SUPABASE_URL=https://<PROJECT_REF>.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY>
EXPO_PUBLIC_APP_MODE=demo
```

> [!IMPORTANT]
> Expo inlines `EXPO_PUBLIC_*` environment variables into the JavaScript bundle **when the APK is built**. Whenever you edit `apps/mobile/.env` (or switch Render URLs), you **must rebuild the standalone APK** so the new URL is compiled into the app bundle.

---

## 5. Step 4 — Build & Install the Standalone APK (One Command)

Run [scripts/build_standalone_apk.ps1](file:///C:/Projects/PAUSE/scripts/build_standalone_apk.ps1) from the repository root (`C:\Projects\PAUSE`):

```powershell
# Build standalone APK for modern 64-bit Android phones (arm64-v8a)
.\scripts\build_standalone_apk.ps1

# Or override EXPO_PUBLIC_API_BASE_URL explicitly and install straight onto your USB-connected phone:
.\scripts\build_standalone_apk.ps1 -ApiUrl "https://<your-render-service>.onrender.com" -Install
```

Optional flags:
- `-Arch "arm64-v8a,armeabi-v7a"` — include older 32-bit Android phones alongside 64-bit phones.
- `-Prebuild` — regenerate `apps/mobile/android` cleanly via Expo prebuild before compiling.
- `-Clean` — run Gradle clean before `assembleRelease`.
- `-Install` — push the built APK via `adb install -r` automatically after packaging.

The compiled standalone APK is copied to:
`dist/pause-safe-pay-standalone.apk`

If transferring without USB debugging, copy `dist/pause-safe-pay-standalone.apk` onto your Android phone (Drive / USB file transfer / Nearby Share) and tap it to install (allow *Install unknown apps*). Once installed, the phone runs completely standalone against your Render cloud backend over mobile data or Wi-Fi—follow [docs/demo_runbook.md](file:///C:/Projects/PAUSE/docs/demo_runbook.md) for the 5-minute demo script.
