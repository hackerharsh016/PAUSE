# PAUSE Safe Pay — Hackathon Demonstration Runbook

> **Date:** 2026-12-24 · **Branch:** `task/10-validation-release-demo`  
> **Safety Rule:** NEVER execute a real UPI transfer, NEVER collect a real UPI PIN/bank OTP, and NEVER present synthetic ML metrics as real-world fraud detection accuracy.

---

## 1. Actual vs. Simulated / Synthetic Features (Judge Transparency Table)

| Capability | Status in Demo | Truthful Explanation |
|---|---|---|
| **QR / UPI ID parsing & integer-paise math** | **Real** | Strict `upi://pay` parser, positive integer-paise arithmetic, byte-for-byte signed URI preservation. |
| **Android call state & UsageStats / targeted remote-tool checks** | **Real (optional permissions)** | Kotlin `PauseDeviceIntelligenceModule` uses `TelephonyCallback` (no phone number/audio), `UsageStatsManager` (5 m switches / 30 m remote tools), and scoped `<queries>` (no `QUERY_ALL_PACKAGES`). Screen sharing is excluded (`false`). |
| **Hybrid PAUSE Intelligence API (`ONLINE_HYBRID`)** | **Real inference / Synthetic model** | FastAPI loads SHA-256 verified `pause_model_v1.joblib` + `risk_policy_v1.json` + median/MAD anomaly. **Model trained on synthetic V1 dataset only (10,000 rows).** |
| **Offline fallback (`OFFLINE_RULES`)** | **Real** | Shared TypeScript `risk_policy_v1.json` deterministic rules; never imitates ML scores. |
| **High-risk 300 s cooling-off & SQLite crash recovery** | **Real** | Monotonic + UTC deadline persisted to `expo-sqlite`; `LAUNCHING` crash recovers to `OUTCOME_UNKNOWN`. Production cooldown is `300 s` (never shortened). |
| **Guardian alerts & advisory response** | **Real API + Postgres/RLS; Push gated on credentials** | Backend A/B/C isolation, hashed single-use invites, deduped alerts, and generic lock-screen payloads are real; live FCM push requires `EXPO_ACCESS_TOKEN` + two physical devices. |
| **External UPI handoff (`Screen 36` Demo Adapter)** | **Labelled Demo (`demo.pause.external.gpay`)** | Illustrative external Google Pay handoff preview with zero PIN/OTP/funds moved. Live P2P `ACTION_VIEW` stays gated until provider compatibility & terms are verified. |
| **Mobile-number-to-VPA lookup & bank settlement check** | **Unavailable / Unverified** | Screen 14 shows honest unavailable fallback; Activity outcomes always remain `UNVERIFIED`. |
| **PAUSE Connect** | **Future institutional contract only** | Pure Python `packages/intelligence` package (zero FastAPI/DB imports) ready for future bank/PSP SDK integration; no bank partnership implemented now. |

---

## 2. Pre-Demo Setup (5 Minutes Before Presentation)

### A. Start Local FastAPI Backend (Terminal 1, repo root)

```powershell
# Ensure services/backend/.env has valid local dev/test auth config (or Supabase URL/JWKS)
.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir services/backend --host 127.0.0.1 --port 8000
```

Verify readiness:
```powershell
curl http://127.0.0.1:8000/health
curl http://127.0.0.1:8000/ready
# Expected: {"status":"ready","model_loaded":true,"mode":"ONLINE_HYBRID",...}
```

### B. Connect Android Device or Emulator (Terminal 2)

- **Emulator (`Pixel_9`):** App reaches host backend via `http://10.0.2.2:8000` (set in `apps/mobile/.env` `EXPO_PUBLIC_API_BASE_URL`).
- **Physical Android device (USB debugging) or Emulator:** Run `adb reverse tcp:8000 tcp:8000` (and `adb reverse tcp:8081 tcp:8081` when loading from Metro).
- **Fallback if backend/network is unavailable:** PAUSE automatically runs `OFFLINE_RULES` (`Screen 34`) with zero crash and zero fake ML scores.
- **Metro Dev Client (if running debug APK on Windows):** `Set-Location apps/mobile; npx expo start --dev-client --host localhost --port 8081` (always pass `--host localhost` on Windows so Expo does not bind to a virtual WSL/Hyper-V adapter).

### C. Seeded Fictional Test Profile (No Real Financial Data)

- Fictional receiver VPAs: `chai.stall@example`, `urgent.prize@example`, `merchant.shop@example`.
- Use **Demo handoff preview (Screen 36)** (`demo.pause.external.gpay`) as the selected payment app for all live stage demonstrations.

---

## 3. Guided 5-Minute Live Demonstration Script

### Scene 1: Normal Low-Risk Request → Frictionless Demo Handoff
1. Open **PAUSE** (`Splash 01` → `Welcome 02` → `Language 05` → `Local-only mode` / `Signed-in` → `Permissions 06` → `Home 09`).
2. Tap **UPI ID** (`12`), enter `chai.stall@example`, review receiver (`16` — note syntax validity is explicitly *not* bank confirmation).
3. Enter `₹120` (`17`), select **Demo handoff preview (Screen 36)** (`19`), tap **Pay ₹120**.
4. **Talking point:** *"Low observed risk stays out of the user's way — when online hybrid context is available and low, it proceeds cleanly to the selected handoff preview (Screen 36) without any PIN field inside PAUSE."*

### Scene 2: Live Coaching Scam → High-Risk Evidence, 300 s Cooling-Off & Cancellation
1. On **Home** (`09`), initiate `₹80,000` to `urgent.prize@example` (while on an active cellular call on a physical device, or using the explicitly labelled dev/test fixture).
2. Tap **Pay ₹80,000** → **High Risk Intervention (`27`)** opens with score indicator (0–100, *not* fraud probability).
3. Tap **All signals (`28`)** to show `OBSERVED`, `DERIVED`, and `UNAVAILABLE` checks separately (never claiming active screen sharing or bank reputation).
4. Tap **Start safety review (`29`)** → `300 s` cooling-off countdown begins (persisted in SQLite across app background/kill; delays PAUSE handoff only, never holds bank funds).
5. Tap **Check guardian status (`30`)** to show opt-in advisory delivery status (or honest unconfigured notice if offline/signed-out), then tap **Cancel payment request (`33`)**.
6. **Talking point:** *"PAUSE never blocks bank accounts or traps the user; it restores calm decision time and notifies a consented trusted contact strictly in an advisory role."*

### Scene 3: Slow-Burn Scam (No Call) → Purpose Verification & Reassessment
1. Initiate `₹15,000` via shared link / pasted VPA with no active call → **Medium Risk (`24`)**.
2. Tap **Answer quick question (`25`)**, select **"Prize or refund"**, tap **Review my payment**.
3. Backend `/api/v1/risk/reassess` incorporates the actual user answer (`PURPOSE_ADVANCE_FEE`) and escalates to **High Risk (`27`)**.

### Scene 4: Offline / Denied Permissions & Safety Hub
1. Show **Safety Hub (`49`)** → **Device safety (`51`)** (unavailable/denied signals clearly labelled `null`/`permission_denied`, never `false`).
2. Open **Scam checker (`52`)**, paste `"URGENT! Won cashback prize. Install AnyDesk now."` → **Analyse offline (`53`)** (local heuristics, zero auto URL fetch).
3. Show **Emergency assistance (`58`)** (`1930` / `cybercrime.gov.in`, user-initiated confirmation dialog) and **Activity (`40`/`41`)** showing `UNVERIFIED` outcomes and masked VPAs.

### Scene 5: PAUSE Connect (Future Institutional Architecture)
1. Explain that [packages/intelligence](file:///C:/Projects/PAUSE/packages/intelligence) has zero FastAPI or mobile dependencies and shares the exact `risk_policy_v1.json` contract for future bank/PSP SDK adoption (`PAUSE Connect`), while `PAUSE Safe Pay` demonstrates the standalone consumer boundary today.

---

## 4. What NOT to Say to Judges

- Do **not** claim `"90% real-world fraud accuracy"` — state clearly that model evaluation (`75.83%` masked / `81.83%` post-purpose synthetic recall, `20.0%`/`21.0%` synthetic FPR on `test.csv`) is **synthetic V1 internal validation only**.
- Do **not** claim PAUSE `"froze money"` or `"blocked the bank transfer"` or `"verified the recipient's bank name"`.
- Do **not** claim live arbitrary personal UPI Intent compatibility across all Indian UPI apps until tested on physical devices with provider terms review.
