# PAUSE Safe Pay — Backend, Contracts & Local DB Setup

> **Task 02 guide.** Local development & testing only — no remote deployments or live payment execution.

## 1. Python 3.12 Virtual Environment

From repo root (Windows PowerShell):

```powershell
python -m venv .venv
.venv\Scripts\python.exe -m pip install --upgrade pip
.venv\Scripts\python.exe -m pip install -r services/backend/requirements-dev.txt -e packages/intelligence
```

Copy `services/backend/.env.example` to `services/backend/.env` (never commit `.env`).

## 2. Run API Locally

```powershell
.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir services/backend --host 127.0.0.1 --port 8000
```

- Liveness: `GET http://127.0.0.1:8000/health`
- Readiness: `GET http://127.0.0.1:8000/ready` (returns honest `503` / `model_loaded: false` until Tasks 05–06)
- Android emulator host alias: `http://10.0.2.2:8000`
- Physical Android device (authorised USB debugging): `adb reverse tcp:8000 tcp:8000` then use `http://127.0.0.1:8000`

## 3. Single Alembic Migration Chain (including RLS)

`services/backend/migrations/` is the **single source of truth** for all application tables and deny-by-default RLS policies. `supabase/config.toml` provides local Auth & Realtime only — do **not** create duplicate tables under `supabase/migrations/`.

```powershell
$env:DATABASE_URL="postgresql+psycopg://postgres:postgres@127.0.0.1:54322/postgres"
cd services/backend
..\..\.venv\Scripts\python.exe -m alembic upgrade head
# Rollback test (fresh local DB ONLY):
..\..\.venv\Scripts\python.exe -m alembic downgrade base
```

## 4. OpenAPI Contract Export & Drift Check

```powershell
.venv\Scripts\python.exe scripts/export_openapi.py
.venv\Scripts\python.exe scripts/export_openapi.py --check
```

## 5. Run Verification Suites

```powershell
.venv\Scripts\python.exe -m ruff check services/backend packages/intelligence scripts
.venv\Scripts\python.exe -m pytest packages/intelligence/tests services/backend/tests -v
```

To include the real PostgreSQL + RLS integration test (`test_rls_postgres.py`), set `TEST_DATABASE_URL` pointing to a **local throwaway test DB only** (never remote/shared).

## 6. Local Mobile SQLite Security Note

`expo-sqlite` is **not** automatically encrypted at rest on all devices. Sensitive fields (`receiver_vpa_protected`, `original_uri_protected`) pass through `SensitiveFieldProtector`. Task 02 wires a clearly labelled dev placeholder (`devPlaintextLabeledProtector`); production builds must supply a platform-backed cipher (Android Keystore / SQLCipher) and disable insecure cloud backup (`android:allowBackup="false"`). Demo mode uses a separate DB file (`pause_demo.db`).
