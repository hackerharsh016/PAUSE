# Task 03 — Stitch-native UI, onboarding & payment initiation

## Role / objective
Act as a senior React Native mobile engineer and Android UX implementer. Convert the approved Stitch PNG/HTML into real native screens, not a website wrapper. Implement screens 01–21 and functional payment draft entry with typed state. Use existing SRS and visual assets, not a redesigned generic theme.

## Branch and inputs
Read `GEMINI.md`, `rules.md`, `docs/git_workflow.md`, `docs/srs.md` §§3–5 and Appendix A 01–21, `docs/design.md`, `docs/ui_import.md`, `docs/PAUSE_Screen_Interactions_and_Flows.md`, `docs/contracts.md`, `docs/ui-manifest.json` and Tasks 01–02 evidence. Create `git switch -c task/03-native-ui-payment-entry` from reviewed integration base. Missing UI exports are visual blockers: implement honest native reference approximation only if needed, record unresolved IDs. No WebView, DOM, Tailwind runtime, static screenshot or fake screen interaction.

## Implementation work
1. Inspect actual PNG and HTML for each mapped ID. Read layout/css offline, extract verified tokens and asset metadata, compare reference to design.md. Implement theme (obsidian/petrol/jade/pearl/semantic amber/coral), typography Manrope + appropriate script fallbacks, glass tint/border, rounded components, responsive spacing and 48dp targets. Build GlassSurface, GlassButton, AppShell, ReceiverCard, AmountKeypad, ProviderSelector, StateView, FormField, section headings, focus/disabled/loading states. Use Expo Blur only if performance acceptable, tinted fallback. Support safe areas, keyboard and font scaling. Use local licensed assets only, no remote HTML. Route files thin, business logic in features.
2. Implement Expo Router tabs Home 09 / Activity 40 / Safety 49 / Profile 60; latter destinations can be explicit not-yet-implemented placeholders until owned tasks, no fake UI. Focused payment routes hide tabs. Splash/session restore, welcome, language selection, optional Supabase sign-in/PAUSE verification (03/04), capability onboarding and skipped state (06/07), guardian intro (08) with link later. Never request native permissions until explanation and user action; if Task 04 not ready, show actual unavailable status. No forced account or fake login. Handle Android back and draft restoration.
3. Home 09: scan, UPI ID, contacts, number, recent receivers; display only truthful capability and guardian state. Camera QR 10/11 with permission denied/invalid/manual fallback, stop camera on blur; share/deep-link ingestion only parse allowed UPI requests, no auto launch. Strict parser reuse Task 01 tests. Preserve original signed URI exactly; fixed amount read-only, reject duplicate params, invalid currency, unsafe URL, unsupported signing semantics. Never treat `pn` as verified identity. Receiver review 16 with source/familiarity/verification state, local format validation only. Contact picker 13 uses consent and explicit saved local mapping; manual entry for unmapped. Number 14/15 shows lookup unavailable unless authorised adapter exists; no fabricated VPA. Recent 21 from SQLite only. Use synthetic fixtures solely in demo build.
4. Amount 17/18: parse decimal string -> integer paise, zero/negative/exponent/overflow/precision rejection, optional note locally, formatting Indian INR, fixed signed request cannot edit. Provider selector 19/20 uses typed discovery adapter, real compatible/unknown statuses, no default assumption installed. Change provider increments revision, invalidates eligibility. For unavailable provider, offer safe recovery or labelled demo path. Choose exactly one provider; do not silently fall back to other app. Keep raw URI on device. Pay creates frozen draft snapshot with ID/revision/hash, single flight, button disabled while assessing; Task 07 owns full assessment/handoff, until then transition to explicit dev-only stub or unavailable review, no real launch. Use Zustand draft store, React Hook Form/Zod inputs, SQLite repo and TanStack Query where needed. Track in-app edits/timestamps via typed hook interface Task 04 extends.
5. Implement state variants for each 01–21 including permissions, errors, no contacts/receivers, offline/signed-out, loading and back navigation. Preserve drafts across recreation without launching. Native UI screenshot comparison at reference 393x852dp and actual small/large device. Update manifest status only after visual/functional evidence; link redacted screenshots. UI values are dynamic; design images may contain sample names/amounts, never hardcode them for live.

## Commands and validation
```sh
git switch -c task/03-native-ui-payment-entry
cd apps/mobile
# inspect package.json; install only missing Expo-compatible deps
npx expo install expo-camera expo-contacts expo-secure-store expo-sqlite expo-blur expo-linear-gradient
npm run lint
npm run typecheck
npm test -- --runInBand
npx expo-doctor
npx expo start --dev-client
```
Use existing dev client; rebuild if native deps change (`npx expo run:android --device`, owner approved). Write Jest/RNTL tests for onboarding resume, permission denied, invalid QR, duplicate fields/signed preservation, manual VPA, contact/phone fallback, decimal-to-paise edge cases, provider unavailable and change invalidates, draft persistence, rapid double tap, back retains draft, no automatic external launch. Verify no actual external payment. Add Maestro flow for Home -> manual -> amount, QR permission fallback, labelled demo. AT-01/07/12; TalkBack, keyboard, reduced motion, Hindi/Marathi wrapping manually when available. Record screenshot mapping and differences, not fabricated parity.

## Deliverables
Native 01–21 screens or explicit deferred gated P1/P2, reusable components, navigation and working draft data path. `docs/evidence/task-03/` contains screenshot/manifest reconciliation, automated/manual tests and missing exports. Update ledger and decision records. Local commit `feat(task-03): native UI and payment entry` if allowed; no merge/push. Handoff exact interfaces for Task 04 and Task 07.
