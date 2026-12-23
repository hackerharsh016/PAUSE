# Implementation ownership and coverage

| Task | Screen IDs (SRS Appendix A) | Requirements / outputs |
|---|---|---|
| 01 | inventory 01–66; feasibility harness only | FR-09,20, NFR-07/10/12; source manifest and provider matrix |
| 02 | infrastructure for 03/04/40/43–48/64/66 | FR-02,10–11,16–17,21–23,31–32; schemas, auth, persistence, RLS |
| 03 | 01–21 | FR-01–10, native UI and state, auth/consent, QR and supported input fallback |
| 04 | native services for 06/07/22/28/50/51/63 | FR-10,24,30; device/behavioral feature collector |
| 05 | none; model used by 22–28 | FR-11, SRS §6.1–6.3; data audit, train/validation |
| 06 | service for 22–34 | FR-11–14,19; hybrid API/offline policy, final evaluation |
| 07 | 22–42 | FR-10–15,18–22; risk, timer, outcomes, activity; 30/31 guardian interface wired in 08 |
| 08 | 43–48, finish 08/30/31/66 | FR-16–17,23,32; invitations, push, responses and inbox |
| 09 | 49–66 (66 inbox completed by 08) | FR-24–32; safety/settings/privacy/emergency, iOS fallback |
| 10 | all 01–66 verify, P0 release gate | all FR/NFR/AT; demo/release evidence and remaining scope |

This is ownership, not a claim all screens are P0. P1/P2 and partner-dependent features may be deferred explicitly; SRS Appendix A defines each frame. Screen 36 demo-only, number resolution P2 unavailable fallback, practice P2 optional, background monitoring P1 optional. Do not implement placeholders as false functional features. Each task updates manifest and evidence, including remaining routes. `docs/test_matrix.md` lists AT-01–14; SRS is normative for NFR-01–12. Task 10 reconciles each FR and screen status (implemented/tested/demo/deferred/blocked) without inflating coverage.
