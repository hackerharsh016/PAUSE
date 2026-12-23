# Environment and commands

Check versions locally, record actual outputs in Task 01. Examples assume Bash/Git Bash unless noted. Windows PowerShell equivalents: `$env:NAME='value'`; use `.venv\Scripts\python.exe` instead of `.venv/bin/python`; `Get-Content -Raw <path>` for reading a prompt. Quote `"ML data"`. All commands from repo root unless `cd` specified; inspect existing scripts before execution. Never paste placeholders literally. Do not install global tools automatically without permission.

```sh
git --version
node --version
npm --version
python --version
adb version
adb devices -l
java -version
gemini --version
docker version
```

Select compatible Expo SDK/RN via https://docs.expo.dev/get-started/create-a-project/ and https://docs.expo.dev/guides/local-app-development/; native modules https://docs.expo.dev/modules/get-started/. If mobile project absent, use `npx create-expo-app@latest apps/mobile` only after reviewing current SDK/template and empty destination. Then in `apps/mobile`: `npx expo install expo-dev-client`, `npx expo-doctor`, `npx expo install --check`, `npx expo run:android --device`, `npx expo start --dev-client`. Use `npx expo install` for SDK-native dependencies; commit compatible lock. `npx create-expo-module@latest --help` then select local module workflow supported by pinned SDK; use existing module template if present. Do not use prebuild --clean over user native edits. Android hardware test needs authorised USB debugging and device; iOS build on Mac or separately authorised EAS, not claimed on Windows. No real payments during smoke tests.

Python: verify 3.12, `python -m venv .venv`; install exact pinned requirements established by Task 02 (`.venv/bin/python -m pip install -r services/backend/requirements-dev.txt` or documented package equivalent). Use editable package install if defined (`-e packages/intelligence`). Do not mix system Python. Target stable command entrypoints (agents create them and document deviations):

```sh
# mobile (inside apps/mobile)
npm ci
npm run lint
npm run typecheck
npm test -- --runInBand
npx expo-doctor
# repo root, after backend bootstrap
.venv/bin/python -m pytest services/backend/tests packages/intelligence/tests
.venv/bin/python -m ruff check services/backend packages/intelligence ml
# run API from root with PYTHONPATH or editable install as documented by Task 02
.venv/bin/python -m uvicorn app.main:app --app-dir services/backend --host 127.0.0.1 --port 8000
```

Local Supabase: `supabase --version`, `supabase start`, `supabase status` (after owner allows Docker/local setup); Task 02 documents single Alembic upgrade command and test database isolation. Never run reset against shared/remote database. Android emulator can reach host via 10.0.2.2; physical device via approved local network or `adb reverse tcp:8000 tcp:8000` for authorised test device. Debug local HTTP exception only; production HTTPS. Do not bind public interfaces by default.

## Configuration (examples only)

Mobile `.env.example`: `EXPO_PUBLIC_API_BASE_URL`, `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `EXPO_PUBLIC_APP_MODE` (development/demo/live; enforce build-time safe gate; public env never secrets). Backend `.env.example`: `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_JWT_ISSUER`, `SUPABASE_JWT_AUDIENCE`, `SUPABASE_JWKS_URL` (or configured local auth signing verification), `SUPABASE_SERVICE_ROLE_KEY` if genuinely needed (server only), `MODEL_ARTIFACT_PATH`, `POLICY_PATH`, `APP_ENV`, `EXPO_ACCESS_TOKEN` only if required server-side. Use no real values; validate required config at startup. Secrets via owner-managed local env or CI secrets, never commit. Distinct demo/local/staging; never default to live provider execution. Document test tokens generated locally, no logs of tokens. `adb`, Android Studio, Supabase dashboard, EAS/Play signing require user-approved access. No remote deployment/build submission by agent.
