# Task 09 — Safety hub, privacy, settings & reduced iOS support

## Role / objective
Act as a senior cross-platform mobile engineer, Android privacy specialist and accessible FinTech UX developer. Finish P0 safety/emergency/preferences and prioritised P1 features, make iOS degrade safely, and reconcile the approved UI. No new product or unsupported monitoring. P2 features explicitly gated; don't let iOS parity delay Android core.

## Branch / context
Read `GEMINI.md`, `rules.md`, `docs/git_workflow.md`, SRS FR-24–32 and Appendix A 49–66, §§2.3/5/7–9, `docs/ui_import.md`, native capability and guardian evidence. Create `git switch -c task/09-safety-settings-ios` from clean reviewed base. Preserve earlier working flows and reference visuals.

## Implementation
1. Port 49 Safety hub, 50 background protection status, 51 device signals: show actual capability/consent/current state and observed vs unavailable, refresh on resume, clear stale values. Native permissions screen 63 with reason and user-triggered request/settings, deny/revoke behavior, no forced access. Default foreground-only signals. Optional P1 Android foreground service only if concrete user-visible benefit, applicable service type, notification, lifecycle/battery and current Android/Play rules validated; otherwise explicitly defer and label background protection unavailable. No persistent hidden service, fake active indicator, screen sharing claim or iOS always-on promise. Never use broad package queries/accessibility/overlay.
2. Implement 52/53 voluntarily shared scam text/link checker, 54 QR/payment-link analysis if P1 in scope. Use local deterministic pattern analysis or authenticated minimised backend route with explicit user consent for sharing. No background messages, automatic URL fetch/navigation, real fraud verdict, remote reputation claim or LLM invented evidence. Treat inputs as untrusted, limit size, avoid SSRF and arbitrary schemes, redact sensitive content, do not persist by default; user selects whether to include in incident report. Display pattern warning, explanation and independent verification; safe payment draft only through existing validated parser, no automatic execution. 55/56 awareness library/versioned reviewed content in English/Hindi/Marathi; 57 practice simulator optional P2, explicitly fictional and never launches UPI. No unverified legal/scam recovery promise.
3. 58 emergency assistance P0, 59 optional incident summary: verify official India reporting contact 1930 and https://cybercrime.gov.in/ plus bank contact guidance against official sources at implementation; record checked date and references. User-initiated dialer/link only; encourage independently contacting bank via official channel, no automatic report or reversal. Redacted user-selected incident export, preview and confirmation before share, no raw VPA/credentials by default. Provide offline guidance and errors.
4. 60–65 profile, payment preference (supported provider only), language/voice/accessibility, permission controls, privacy/data centre, help/legal/about. Implement i18next English/Hindi/Marathi strings including risk reasons, status and warnings; review meaning and fallback, Expo Speech optional stop on navigation, no sensitive details spoken by default. Local preference persistence; notification controls reflect actual consent. Data export/delete/account closure P1: authenticated ownership, scoped data selection, remove local sensitive data on confirmation, revoke token/guardian relationship, server deletion/cascade or anonymisation with documented retention exceptions. Do not falsely promise deletion before completion; protect backups, no raw logs. Retention proposals 90d assessment/alerts, 180d audit, token until revoked; record owner approval/review, not legal guarantee. If external auth deletion/admin not permitted, explicit pending/blocker. Integrate 66 inbox from Task 08; dedup and expiry. Settings and help never claim certification.
5. iOS: build shared React Native UI, use Swift native bridge only for tested permitted call observation, return unknown for unsupported app usage/remote tools and denied permissions; no general cross-app monitoring. Provider-specific URL scheme only if validated, else clear demo/unavailable. iOS capability and permission UX, local rules/guardian where supported, no forced parity. Check native module registration/config and platform guards so unsupported functions don't crash; handle no camera/contacts/notifications. If Mac/Xcode or approved EAS unavailable, verify TS/unit tests and static config, mark native iOS build NOT RUN; no blanket iOS support claim. Android remains primary acceptance.
6. Test actual reference PNG/HTML for every owned screen, reuse native components and preserve Obsidian Glass. Reconcile manifest (all 01–66 ownership) and document P1/P2 deferred status, accessibility, keyboard and localised copy differences. No filler routes disguised as functionality.

## Commands / tests
```sh
git switch -c task/09-safety-settings-ios
cd apps/mobile
npx expo install expo-speech # only if required and missing
npm run lint
npm run typecheck
npm test -- --runInBand
npx expo-doctor
npx expo run:android --device # authorised test device
# Mac with approved device/simulator only: npx expo run:ios
cd ../..
.venv/bin/python -m pytest services/backend/tests packages/intelligence/tests
```
Test capability revocation/resume, unknown vs false, untrusted text and URL, oversized/invalid QR, no auto navigation/network fetch, offline content, safe emergency user action, privacy export/deletion ownership and token invalidation, language changes/TTS stop, Android/iOS missing-signal paths, no secrets/PII logs, small/large font and screen reader. AT-06/11/12/14. Verify official contact links, record source/date. No real reports/calls in automated tests. Evidence for actual iOS build only if run.

## Deliverables
Native 49–66 safety/settings scope with honest optional deferrals, localised warnings, data/consent controls, reduced iOS capability matrix, source verification, privacy tests, UI coverage report under `docs/evidence/task-09/`. Update ADRs/progress; local commit `feat(task-09): safety privacy and cross-platform fallback` if allowed. No merge/push. Handoff final known limitations for Task 10.
