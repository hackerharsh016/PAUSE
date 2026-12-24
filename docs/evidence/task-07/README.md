# Task 07 Evidence — Payment Orchestrator, Risk Interventions & External Handoff

**Date:** 2026-12-24
**Branch:** `task/07-payment-interventions-handoff` (branched from `main` `e21e7a3`)

## 1. Orchestrator State Machine

```mermaid
stateDiagram-v2
    [*] --> IDLE
    IDLE --> ASSESSING: START_ASSESSMENT (single-flight)
    ASSESSING --> LOW_READY: LOW + ONLINE_HYBRID + FULL/PARTIAL + foreground + valid TTL
    ASSESSING --> MEDIUM_WARNING: MEDIUM
    ASSESSING --> HIGH_INTERVENTION: HIGH
    ASSESSING --> OFFLINE_LIMITED: timeout / 503 / OFFLINE_RULES / INCOMPLETE / expired / bg
    ASSESSING --> CANCELLED: USER_CANCEL / DRAFT_EDITED_ABORT

    MEDIUM_WARNING --> PURPOSE_QUESTION: OPEN_PURPOSE_QUESTION
    PURPOSE_QUESTION --> REASSESSING: SUBMIT_PURPOSE
    REASSESSING --> HIGH_INTERVENTION: escalated HIGH
    REASSESSING --> PURPOSE_RESULT: LOW or remaining MEDIUM
    PURPOSE_RESULT --> LAUNCHING: ACKNOWLEDGE_MEDIUM + REQUEST_LAUNCH

    HIGH_INTERVENTION --> COOLING_OFF: START_COOLDOWN (300s monotonic + UTC)
    HIGH_INTERVENTION --> FINAL_REVIEW: completed cooldown & identical evidenceKey
    COOLING_OFF --> FINAL_REVIEW: COMPLETE or CLOCK_UNCERTAIN (never auto-launch)
    FINAL_REVIEW --> LAUNCHING: explicit confirmation + REQUEST_LAUNCH

    OFFLINE_LIMITED --> ASSESSING: retry
    OFFLINE_LIMITED --> LAUNCHING: ACKNOWLEDGE_OFFLINE + REQUEST_LAUNCH

    LOW_READY --> LAUNCHING: explicit Continue + REQUEST_LAUNCH (atomic CAS)
    LOW_READY --> HANDOFF_DEMO: isDemoAdapter=true (Screen 36)
    LAUNCHING --> PRE_LAUNCH_REJECTED: invalid URI / no handler / package mismatch
    LAUNCHING --> OUTCOME_PROVIDER_SUCCESS_UNVERIFIED: launched (unverified)
    LAUNCHING --> OUTCOME_UNKNOWN: dry-run / crash / kill / return without callback
    LAUNCHING --> OUTCOME_FAILED: provider failure
    LAUNCHING --> OUTCOME_CANCELLED: returned cancelled
    HANDOFF_DEMO --> OUTCOME_DEMO_COMPLETED: finish demo preview
```

## 2. Recovery Matrix

| Event | State Machine Behaviour | User-Facing Outcome |
|---|---|---|
| Rapid double-tap on Pay | Ignored while `ASSESSING`/`REASSESSING`/`LAUNCHING` | Single assessment/launch only |
| Edit draft / back during check | `AbortController.abort()`, revision increments, stale response discarded | Cancelled; re-assessment required |
| Stale response (`attemptId` / `revision` / `draftHash` mismatch) | Silently discarded | Cannot unlock stale draft |
| API timeout / 503 / offline / expired TTL | Transitions to `OFFLINE_LIMITED` | Screen 34; retry, acknowledge, or cancel (never silent `LOW`) |
| App backgrounded before Low handoff | `isForeground=false` blocks `LOW_READY` | Screen 34 limited review |
| Medium purpose unanswered / back | Never loops or launches | Remains cancelled / safe |
| Clock rollback or device reboot during 300 s cooldown | `evaluateCooldown` returns `CLOCK_UNCERTAIN` | Never shortens cooldown; requires explicit extra review |
| Identical evidence after completed cooldown | Preserves completed cooldown | Opens `FINAL_REVIEW` without restarting 300 s |
| App kill / crash while `LAUNCHING` | `RECOVER_PERSISTED_LAUNCHING` → `OUTCOME_UNKNOWN` | Screen 39; verify UPI app before retrying |
| Unsupported / mismatched package / invalid URI | Confirmed pre-launch rejection | Screen 37 (`PRE_LAUNCH_REJECTED`); zero external launch |
| Provider returns without reliable callback | `OUTCOME_UNKNOWN` | Screen 39; zero auto-retry or auto provider switch |
| Repeated launch call on native Kotlin module | `AtomicBoolean.compareAndSet(false, true)` | Returns `GATE_BLOCKED` |

## 3. Screens Implemented (22–42)

All implemented natively in Obsidian Glass (zero WebView, zero DOM):
- `22` Assessing (`app/pay/assessing.tsx`)
- `23` Low observed risk (`app/pay/low-risk.tsx`)
- `24` Medium warning (`app/pay/medium-warning.tsx`)
- `25` Purpose verification (`app/pay/purpose.tsx`)
- `26` Purpose result (`app/pay/purpose-result.tsx`)
- `27` High-risk intervention (`app/pay/high-risk.tsx`)
- `28` Risk evidence (`app/pay/evidence.tsx`)
- `29` Cooling-off countdown (`app/pay/cooling-off.tsx`)
- `30` Guardian review pending (`app/pay/guardian-pending.tsx` — honest `SERVICE_UNAVAILABLE` until Task 08)
- `31` Guardian advises stopping (`app/pay/guardian-advice.tsx` — typed interface until Task 08)
- `32` Final confirmation (`app/pay/final-review.tsx`)
- `33` Cancelled (`app/pay/cancelled.tsx`)
- `34` Offline / incomplete (`app/pay/offline-review.tsx`)
- `35` Secure handoff transition (`app/pay/handoff.tsx`)
- `36` Demo Google Pay preview (`app/pay/demo-gpay.tsx` — clearly labelled light preview; zero PIN/OTP/secrets)
- `37` Handoff rejected / unsupported (`app/pay/handoff-rejected.tsx`)
- `38` Provider-reported success unverified (`app/pay/outcome-success.tsx`)
- `39` Unknown / failed / cancelled (`app/pay/outcome-unknown.tsx`)
- `40` & `42` Activity timeline & empty/filter (`app/(tabs)/activity.tsx`)
- `41` Request details (`app/activity/[id].tsx` — masked receiver, zero raw URI)

## 4. Verification & Honest Limitations

- **Verified locally (`apps/mobile`, Windows PowerShell 5.1, Node 22):**
  - `npm run lint` (`eslint .`) → exit `0` (0 errors, 0 warnings)
  - `npm run typecheck` (`tsc --noEmit`) → exit `0` (0 errors)
  - `npm test` (`jest --runInBand`) → exit `0` (**8/8 suites, 40/40 tests passed**, including `paymentOrchestrator.test.ts` covering single-flight, stale/race discard, expired TTL, offline/backgrounded `LOW` block, medium purpose reassessment & acknowledgement, 300 s cooldown rollback/reboot/non-restart, atomic single launch, demo isolation, crash recovery to `UNKNOWN`, pure-JS SHA-256, honest guardian stub, masking, and baseline exclusions)
- **NOT RUN:** Physical Android `npx expo run:android --device`, live UPI Intent handoff matrix, Maestro E2E flows, TalkBack / 200% font scale / Hindi-Marathi side-by-side screenshots, and `npx expo-doctor` (offline sandbox; no new npm deps added in Task 07).
- **Security invariants:** Live P2P launch remains dry-run gated until verified on physical device; guardian cloud alerts remain honestly `SERVICE_UNAVAILABLE` until Task 08; `verifiedSettlementStatus` is always `'UNVERIFIED'`; no PIN/OTP captured anywhere.

## 5. Test Matrix (Task 07)

- **AT-02 (handoff / demo isolation):** PARTIAL (unit/adapter guard PASS; physical provider matrix NOT RUN)
- **AT-04 (medium reassess & high intervention):** PASS (reducer + UI wired)
- **AT-05 (offline fallback / expired TTL / never silent LOW):** PASS
- **AT-06 (evidence OBSERVED/DERIVED/UNAVAILABLE & missing checks):** PASS
- **AT-07 (single-flight, double-tap, stale response, race, atomic launch):** PASS
- **AT-08 (cooldown 300s, clock rollback, crash recovery, no auto-retry):** PASS
- **AT-10 (native adapter atomic CAS & pre-launch rejection):** PARTIAL (Kotlin code updated; hardware run NOT RUN)
- **AT-12 (TalkBack, 200% font scale, device screenshots):** NOT RUN
