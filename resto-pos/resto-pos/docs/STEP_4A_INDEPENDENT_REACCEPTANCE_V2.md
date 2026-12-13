# Phase 4A independent reacceptance V2

3 December 2026. **Verdict — PASS.** All five prior blockers, additional independent probes and requested regressions passed. This review covers the approved 4A lifecycle, historical preservation and reliable notification scope. [V2 remediation](STEP_4A_REMEDIATION_V2.md) · [Previous independent reacceptance](STEP_4A_INDEPENDENT_REACCEPTANCE.md) · [Original independent acceptance](STEP_4A_INDEPENDENT_ACCEPTANCE.md) · [Original remediation](STEP_4A_REMEDIATION.md) · [4A implementation evidence](STEP_4A_KDS_ACCEPTANCE.md)

## Review inputs

All 178 manifest entries and 51 protected design and candidate files matched. The V2 source manifest hashes to `e1606eb99e5751c3ee8cce22b6f1f096eec924e93c574d35a800a0232665587d`. Comparison to the earlier review found nine updated paths across the kitchen service, shared drain, realtime projection, kitchen display, three test paths and two inventories. The two V2 remediation artifacts filled out the current source set. All historical acceptance reports retain their earlier bytes. Across the compared manifests, ordering, payments, table sessions, restaurant identity, resource policy, the platform service and Firestore rules and indexes matched. The 12 developer V2 log hashes and exit codes also matched. [V2 source manifest](STEP_4A_REMEDIATION_V2.sha256) · [Phase plan](STEP_4_KDS_IMPLEMENTATION_PLAN.md) · [Preservation matrix](STEP_4_KDS_FEATURE_PRESERVATION_MATRIX.md)

The supplied external review confirmed the source scope, syntax and inventory. Its isolated environment recorded 62/63 backend checks because Express was unavailable for one test. The fresh local baseline with the installed runtime dependencies passed all 63.

## Previously confirmed blockers

| Prior blocker | Independent V2 result |
| --- | --- |
| Transient readiness notification loss | **Passed.** The injected read error disconnected the recipient. The committed row stayed `sent=false`; a restarted worker retried the same event and the authorized guest received one `item_ready` packet. |
| Historical Clear altered preparation evidence | **Passed.** The original duplicate-name fixture acquired no new line quantities and remained under review. The paid and unpaid historical cases compared stored items, preparation, payment and replay outcomes. Concurrent Clear wrote one event and preserved the prior valid Ready timestamp. |
| Delayed Clear recorded time earlier than Ready | **Passed.** In the admitted-delay case, both Ready and Clear persisted at `2026-12-03T15:19:12.711Z`, one second after Clear admission. A retry resampled the transaction clock and committed one Ready event. A backward clock left the accepted Ready and Clear times ordered. |
| Backward clock excluded an authorized guest | **Passed.** With the command clock 60 seconds behind guest enrollment, the offline event remained pending. Attempts advanced from 1 to 2 after restart and reconnect, with one observed packet for the original event ID. |
| Malformed recipient data remained permanently due | **Passed.** Two worker instances observed the malformed row in reconciliation with attempts 0 and no successful send. Future-looking numeric-string schedule fields, malformed delivery fields and an invalid recipient identifier were separately checked. |

[Original guarded reproducers](../backend/test/phase4a-independent.cjs) · [Expanded guarded reproducers](../backend/test/phase4a-reacceptance.cjs)

## Systematic findings and additional probes

- **Recipient eligibility.** The dispatcher compares Firestore-generated document creation times for the guest capability and atomic outbox write, retaining seconds and nanoseconds. The real Firestore probes covered capabilities created before Start, during preparation, contending with completion, and after completion. An independent case advanced the command clock by five minutes and retained that misleading value in storage. The eligible early and mid-preparation guests each received the original event. A guest created after the event, whose recorded wall time still preceded the skewed command time, received none. The earlier tests removed and backdated legacy wall-time fields without changing the creation-time result. They also exercised reconnect, expiry, revocation, and unrelated sitting scope. An independent QR-proof change kept the sitting active, rejected the old authenticated capability and retired its obligation. A later grant with the new proof received no old packet. [Kitchen recipient selection](../backend/kitchen-preparation.js) · [Independent probes](../backend/test/phase4a-reacceptance-v2.cjs)
- **Validation and recovery.** The kitchen cursor delegates scheduling to the same classification used again inside the claim transaction. Future-string due and lease fields and malformed recipient data reach reconciliation even if they appear deferred. Missing legacy schedule fields remain eligible. Two real workers claimed the unrelated valid event once, and the earlier fixtures demonstrated expired lease recovery and partial delivery across restart. The independent case verified that a corrupt recipient ID with a valid future due time still entered reconciliation with zero attempts. A fault before the canonical order read left the valid event pending and unquarantined. A subsequent actual worker delivered only the valid event. The untouched order and payment services retain the shared drain's original default scheduler. [Outbox drain](../backend/outbox.js) · [Kitchen claim](../backend/kitchen-preparation.js) · [Independent probes](../backend/test/phase4a-reacceptance-v2.cjs)
- **Historical quantity integrity.** The explicit one-portion legacy fixture still resolves a stable ID and known quantity. A truly missing ordered quantity requires review and fails the preparation and readiness writers. Readiness projection also requires actual ordered and completed quantity evidence. Clear applies two display metadata fields, and the tests compared the before/after order and immutable payment and sitting data. Chrome verified that a mixed historical ticket showed an unknown quantity on the card and KOT line, retained the other row's known quantity, displayed an unknown total and kept the stored items intact. Valid quantities, original KOT print invocation and view-only Ready and History remained supported. [Preparation units](../backend/test/kitchen-preparation.test.cjs) · [Realtime scope](../backend/security-realtime.js) · [Kitchen display](../frontend/src/pages/kitchen/KitchenApp.tsx) · [Chrome assertions](../backend/test/frontend-security.test.cjs)
- **Delivery boundaries.** A durable outbox entry tracks server-side projection and emission separately from the network and browser. Current authority is checked in recipient projection. A successful emit does not establish client receipt. Stable IDs support deduplication, and a retry around an emission/acknowledgment interruption can repeat a packet. Existing sent rows retain their recorded state. The approved offline and operational phases remain separate. [Kitchen publisher](../backend/server.js#L1127) · [Realtime facade](../backend/security-realtime.js)

## Fresh checkpoints

The guarded runs use disposable `demo-reztro-test`, loopback Firestore and the existing network and credential guards. Exact commands, timestamped checkpoints, output, exits and shutdown status are stored under `backend/node_modules/.cache/reztro-4a-reacceptance-v2-20261203`.

| Suite | Result |
| --- | --- |
| Original guarded reproducers | 8/8, exit 0 and clean emulator shutdown. |
| Expanded guarded reproducers | 7/7, exit 0 and clean emulator shutdown. |
| Additional independent probes | 4/4 including parent, exit 0 and clean emulator shutdown. |
| Focused kitchen unit | 8/8, exit 0. |
| Backend syntax | Passed, exit 0. |
| Complete backend unit and baseline | 63/63, exit 0. |
| Frontend unit and baseline | 33/33, exit 0. |
| TypeScript baseline | Exit 0, matching the 36 existing unused-declaration diagnostics. |
| Five-entry production build | All five HTML entries and local assets verified, exit 0 on the approved local retry. The first attempt exited 1 when sandboxed esbuild could not read a Windows parent directory. The existing Admin bundle-size warning remains. |
| Route/event inventory | Exit 0. 132 active registrations, 130 unique, 13 dormant, 11 socket commands and 25 event names. |
| Full Firestore regression | 373/373, exit 0 and clean emulator shutdown. |
| Standalone platform | 46/46, exit 0 and clean emulator shutdown. |
| Guarded Chrome | 43/43, exit 0. Chrome 158.0.8127.89 verified the five application entries, kitchen and KOT evidence, and committed payment recovery without reopening the sitting. Browser and emulator shutdown verified. |

The full Firestore run independently verified D05 settlement before and during cooking, tenant and assignment checks at kitchen commit and receipt recovery, payment projections based on current authority, canonical payment notice reconstruction, and checkout receipt recovery after an interrupted response and a failed notification. It also passed durable order recovery through a leased delivery failure and paging past deferred work to a legacy pending row. The Socket.IO cases verified genuine role, tenant and sitting isolation, current revocation and expiry, and authenticated reconnect.

All requested suites ran. Final runs reported zero failures, skips or cancellations. Both Firestore loopback listeners closed after the sequential guarded runs. The additional Chrome PID seen at runner exit had ended by the process-tree check. A final fingerprint pass matched the 178 reviewed inputs and all 51 protected files. This review added the report and independent probe. [Verification ledger](../backend/node_modules/.cache/reztro-4a-reacceptance-v2-20261203/verification.json) · [Shutdown evidence](../backend/node_modules/.cache/reztro-4a-reacceptance-v2-20261203/shutdown-verified.json)

## Release gates

The owner-approved eleven-step roadmap and continuous verification standards govern progression. D05 remains active and D06 remains pending owner/accountant approval. QA-001 remains open for the next authorized 4A-AUTH assessment and correction across Company Portal, Restaurant Admin, Staff Dashboard, Kitchen Dashboard and Customer QR Menu. Existing credential, remaining manual QA, financial-read performance, deployment, physical device/printer, human security review, pilot and commercial release gates remain in effect. [Roadmap](../ENGINEERING_ROADMAP.md) · [Decisions](../DECISION_REGISTER.md) · [Engineering guardrails](../IMPLEMENTATION_GUARDRAILS.md) · [Test strategy](../TEST_STRATEGY.md) · [4A-AUTH pending work](STEP_4_PENDING_WORK.md) · [B2 release requirements](B2_FINAL_PLATFORM_ACCEPTANCE_2026-12-03.md#production-readiness-requirements)

**PHASE 4A — INDEPENDENT REACCEPTANCE V2 PASS**

**PHASE 4A — FORMALLY COMPLETE**

**NEXT — 4A-AUTH ALL-FIVE-APPLICATION AUTHENTICATION AND SESSION ISOLATION**
