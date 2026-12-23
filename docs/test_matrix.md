# Acceptance matrix

Each row requires actual evidence path, command/exit code, OS/device or environment and PASS/FAIL/BLOCKED/NOT RUN in Task 10. Automated fixtures are not physical-device proof. Do not move real funds.

| ID | Test / expected result | Task |
|---|---|---|
| AT-01 | QR malformed/duplicate/signed/fixed/manual amount zero/exponent/overflow; correct local draft and unmapped phone fallback | 01,03 |
| AT-02 | Normal valid low risk -> one eligible handoff; if unsupported clearly labelled demo, no PIN | 01,07 |
| AT-03 | Legitimate large purchase/family active call/normal technical support not high solely from one weak signal | 05,06 |
| AT-04 | Live coaching with actual or labelled synthetic inputs -> evidence, high, cooldown, guardian advice | 06,07,08 |
| AT-05 | Slow burn no call -> medium purpose question and reassessment using actual answer | 06,07 |
| AT-06 | Offline/timeout/denied permissions/iOS -> unknown values, labelled rules or limited review; never silent low | 04,06,09 |
| AT-07 | Double tap/edit/back/stale response/revision mismatch -> one request, no stale launch | 03,07 |
| AT-08 | Background/kill/reopen/clock rollback/expiry -> persisted review, never auto launch or shortened cooldown | 07 |
| AT-09 | Guardian accepted/revoked/expired/no response/duplicate/replay/network -> scoped access, one alert, finite wait | 02,08 |
| AT-10 | No handler/rejected pre-launch vs uncertain provider result/cancel/reported success -> correct status, no auto retry or settlement | 01,07 |
| AT-11 | JWT/RLS isolation, payload redaction, no credentials, demo separation, dependency/secret scan, local backup handling | 02,08,09,10 |
| AT-12 | Native UI reference and all P0 states, small/large screens, keyboard, TalkBack, 200% font scale, contrast, Hindi/Marathi | 03,07,09,10 |
| AT-13 | Dataset lineage, no leakage, validation-only selection, final synthetic test/slices, latency, golden TS/Python parity | 05,06 |
| AT-14 | Emergency links official verified, user-initiated call/report, no recovery promise | 09 |

Device target per SRS: Android API 29+ proposed; test 29/31/33/34+ and current supported version when feasible, record actual API/OEM/app versions, permissions/revocation, airplane mode and real physical device. iOS reduced coverage and build where available; NOT RUN if Mac/EAS unavailable. UPI matrix per actual installed provider: generic/explicit package, personal/static/fixed/original signed merchant, app opens, prefill receiver/amount, provider rejects, return/cancel; do not reach authentication unless explicitly authorised. Technical compatibility does not establish terms. Record device logs redacted; no screenshots with real VPA, phone, account, secrets. Guardian two-device test includes receipt vs device acknowledgement distinction, no-response and revoked relationship. Security tests use local fixtures/owned environment. CI uses mock native bridges and no live payment adapters. Report measured latency (p50/p95, sample size/device/network), not guessed. Release gate: no public distribution, signing or claims until SRS §10.3 real data, authorisation, review and security conditions satisfied.
