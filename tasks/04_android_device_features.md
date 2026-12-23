# Task 04 — Android native intelligence & feature collection

## Role / objective
Act as an Android Kotlin engineer, privacy-focused systems developer and ML feature engineer. Implement the real permitted device signal collection layer and deterministic in-app/history feature snapshot, with iOS reduced capabilities. Do not add invasive surveillance, claim active screen sharing or train model here.

## Branch / context
Read `GEMINI.md`, `rules.md`, `docs/git_workflow.md`, SRS §§2.3,3,6.2,7–9, `docs/contracts.md`, `docs/ml_protocol.md`, Task 01 feasibility, Task 02 schemas and Task 03 draft/UI contracts. Create `git switch -c task/04-android-device-features` from clean reviewed base. Respect existing Expo module skeleton and version; no wholesale native rewrite.

## Implementation work
1. Extend `pause-device-intelligence` local Expo module using Kotlin Expo Modules API, coroutines/background dispatch and lifecycle-safe listeners. Expose typed `getCapabilities`, `getPermissionStates`, user-triggered request/open usage access settings, `collectSnapshot`, start/stop session observation if needed. Config plugin reproduces scoped permissions/queries. No `QUERY_ALL_PACKAGES`, AccessibilityService, READ_SMS, READ_CALL_LOG, screen capture, microphone or other-app overlay. No persistent ML polling. Native checks must be optional; handle SecurityException, unsupported API, OEM gaps, permission revoke while app is active, app resume; stale returns unknown. Do not force permissions on startup.
2. Cellular call context: TelephonyManager/TelephonyCallback on supported API, supported older fallback where applicable, READ_PHONE_STATE request after consent. Distinguish idle vs off-hook/dialling ambiguity, missing permission, unsupported device/no telephony, observed start time vs preexisting call unknown duration. Return observed state only; no numbers/audio or VoIP assumption. Use monotonic elapsed time where possible, release listener on lifecycle end. Model active_call means observed proxy, not confirmed scam.
3. UsageStatsManager: special Usage Access, AppOps/permission status verification and user-facing settings intent, bounded query windows (5min communication switches, 30min targeted remote-tool use proposal). Aggregate counts locally; no raw package timeline leaves device. Account for delayed/missing events, don't convert absent visibility into false unless semantics support it. Targeted PackageManager queries for known tools only, recent install window 48h proposal from accessible metadata. Document tool list source/version and distinguish installation/use from actual remote control. No active screen-sharing attribute. iOS Swift module only exposes tested permitted call observation if feasible; otherwise capability unsupported/unknown, no cross-app scanning. Optional background monitoring P1 later, not required for foreground snapshot.
4. Build `FeatureSnapshotService`: explicit 20-field schema, value + availability + source + observed_at, freshness; use actual draft amount/receiver/source and no raw VPA sent. Derive receiver_request_count and new-in-PAUSE familiarity from distinct prior local requests; if no history unknown, not verified new recipient. 24h velocity excludes current and duplicate revisions. Statistical median/MAD baseline from >=10 suitable historical requests, exclude flagged/demo/cancelled trusted baseline, no divide by zero; no bank settlement claim. Unusual time if sufficient history; prior warning dismissals over proposed 30d distinct events. Implement in-app monotonic amount-entry duration, edit counts, explicit paste only (unknown/inapplicable if QR), session duration; no global keyboard/clipboard watching. Purpose unknown before question. Map source categories per dataset, document phone mapping as saved_contact or explicit new version. Do not send metadata like contact names.
5. Align runtime windows and semantics with CSV generator; write feature audit table `docs/evidence/task-04/feature_semantics.md` (field, source, unit, window, missing reason, SRS vs dataset gap, actual Android behavior). Do not silently reinterpret label-linked synthetic fields or fake history. Add shared fixtures with known values incl cold start, iOS, revoked permission, stale data. Snapshot freeze with draft revision; late response from native module discarded after edit/cancel. Privacy consent storage/refresh wired to onboarding/permissions and UI evidence availability. Live/demo adapter distinction.

## Commands and tests
```sh
git switch -c task/04-android-device-features
cd apps/mobile
npx expo-doctor
npm run lint
npm run typecheck
npm test -- --runInBand
npx expo run:android --device # owner-approved hardware, rebuild native modules
adb devices -l
# run appropriate Gradle test task for generated project/module after inspecting task list
# ./gradlew tasks --all (inside generated android/; gradlew.bat on Windows)
```
Use actual supported module build tooling; never run destructive prebuild. Write Kotlin unit tests for aggregation/windows, permission denied/unsupported/stale/error, call duration unknown, lifecycle listener cleanup, package visibility unknown; JS tests for feature types, null vs false, baseline cold start/exclusion, distinct history, clock drift, paste source, source normalization, snapshot race. On authorised device test permission grant/deny/revoke and call-state transitions without recording details; Usage Access grant/deny and actual app-switch availability. Test iOS stub compiles if environment available; mark NOT RUN otherwise. Check app manifests for forbidden permissions. AT-06/11/13. Report exact device API/OS and observed evidence, never simulate a real signal without demo label.

## Deliverables
Kotlin module and iOS fallback, versioned feature snapshot service, real consent integration, window/semantics audit, unit/device evidence and privacy review. Update schema additively only with ADR and compatibility tests. Update `docs/progress.md`; local commit `feat(task-04): native signals and feature snapshots` if allowed. No merge/push. Hand off actual feature availability and mismatches to ML lead.
