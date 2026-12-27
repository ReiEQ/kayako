# Phase 5A — Clinical safety and privacy audit

**Date:** December 27, 2026 (PHT)
**Baseline reviewed:** GitHub main `d2b6d415f3d91cf06fc58469b8d1023e93960753`.
**Scope:** Master spec section 0 and Phase 5A. All tests use invented cases only. This is a prototype engineering audit, not a clinical certification.

## Findings and remediation

| Gate | Baseline finding | Phase 5A patch / disposition |
| --- | --- | --- |
| No demo meta-labels in ordinary UI | Source UI strings contain no “Fictional” or “Synthetic” labels; live Carlo and Doctor View use plain labels. The deliberately stamped sample PNG is a phase 1B safety requirement, not routine UI copy. | Preserve the sample watermark. |
| Original instruction fidelity | Rule engine and shared cards preserve the confirmed instruction; however both sample fallback copies differed from the PNG, including extra timing/detail. Text fallback stripped leading digits, and AI text extraction accepted unsourced text. | Match sample fallback text to the PNG in page and API; stop stripping numeric prefixes; reject AI pasted instructions not appearing verbatim and fall back to source text. Known sample AI output checked against its three source lines. Arbitrary image OCR requires human review; substring checks cannot guarantee completeness of extraction. |
| No autonomous medical advice | Baseline draft sanitizer accepted arbitrary model text with an approval phrase. | Allow only a vetted English/Taglish greeting and closing around the exact deterministic questions/context. Reject added, omitted or altered lines and preserve the offline draft on failure. AI considerations remain limited to grounded known candidates, maximum two, private until selected. |
| Anti-hiya consent | `buildDoctorBrief` filters unchecked conflicts and exact budget/shift fields. Step 3 sends only matching approved items to draft endpoint; endpoint filters again. | Live test with Metformin unchecked, exact shift unchecked and budget unchecked: only lab and follow-up in clinician view, budget “Not shared,” no exact shift. Regression tests cover both languages. Optional note and manually edited message are intentional sharing; the prototype cannot infer private information embedded in free text or revoke an already sent brief. |
| Calendar | Doctor reply builder requires an explicitly confirmed, valid follow-up/lab event; patient sees buttons only after a reply with event. | Live test: send disabled before confirmation; confirmed clinic follow-up Jan 5, 2027 at 09:00 PHT returned calendar links with correct Asia/Manila URL, 60-minute default. Regression tests cover .ics and Google Calendar for both appointment types. No medication-schedule export. |
| Emergency and async extraction | Red flag banner appeared after extraction; malformed null request/model output and reset during in-flight extraction were additional risks. | Show recognized pasted red flags before extraction completes; reject null body, fall back for invalid shape and ignore extraction UI responses after Reset or replacement. Keyword matching is not comprehensive emergency triage. |
| Prototype privacy | Same-browser localStorage, no authentication; Gemini extraction receives submitted input and draft polish receives the consent-filtered subset + optional note. | Document limits in README; never use real records. No claim of production regulatory compliance. |

## Evidence and open gates

- Local production build and standalone TypeScript check after the build: passed. Existing ESLint rule violation (session hydration calls setState inside an effect in page.tsx) predates the patch; not suppressed.
- Local API handler checks with GEMINI_API_KEY unset: null extract request returned 400, numeric-leading text instruction and the three sample lines were preserved, and bilingual draft fallback excluded the withheld conflict and exact shift/budget.
- Local deterministic Phase 1C tests: all 8 suites passed, including EN/TL, verbatim rules, privacy and red flags.
- Phase 5A regression tests: approved-draft allowlist, private budget/shift/unchecked conflict isolation, calendar data in both appointment types.
- Live desktop Vercel: Carlo output 1 fits / 1 schedule / 2 cost-access; withheld item and exact context did not appear in Doctor View; clinician-confirmed appointment loop worked. The live AI attempt returned the unavailable/fallback notice and preserved the current draft. This does **not** prove a missing key or permanently broken Gemini; successful live Vision and Polish should be retested after deploying the patch.
- Desktop screenshots captured from deployed baseline: patient reply and shared clinician brief. A real mobile viewport screenshot is still required (browser used for this audit did not expose viewport resizing).
- Previous stale feasibility navigation fix remains in source. Edited discussion-card restoration across reload/view remount is still a UX follow-up; do not confuse this with the tested AI-failure draft preservation.
- Phase 5B remains a separate joint gate: incognito desktop + physical phone, Carlo and Nanay Rosa, sample e-Rx, Taglish text, emergency warning, verify successful Gemini calls and simulated failure, both calendar event types, and no application console/API errors. Verify screenshots on the deployed revision after merge.

**Decision:** Proceed to Phase 5B after applying, testing and merging these safety changes; do not mark the final production gate passed until the live checks and mobile capture are complete.
