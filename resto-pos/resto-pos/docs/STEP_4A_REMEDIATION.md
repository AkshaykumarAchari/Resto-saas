# Phase 4A targeted remediation

3 December 2026. **Developer verification passed. Independent reacceptance is pending.** This assignment corrected the three regressions recorded during independent acceptance. D05 remains active and D06 remains pending. [Independent findings](STEP_4A_INDEPENDENT_ACCEPTANCE.md) · [Phase 4A developer checkpoint](STEP_4A_KDS_ACCEPTANCE.md) · [Step 4 plan](STEP_4_KDS_IMPLEMENTATION_PLAN.md) · [Feature-preservation matrix](STEP_4_KDS_FEATURE_PRESERVATION_MATRIX.md) · [Pending 4A-AUTH](STEP_4_PENDING_WORK.md)

## Blocker 1 — Readiness notification recovery

The realtime facade returned as soon as it queued recipient projection. The worker marked the event sent before an authorized recipient's Firestore read failed. The original guarded probe reproduced a disconnected recipient, `sent=true`, no retry and zero `item_ready` packets.

Kitchen dispatch now awaits projection outcomes from the existing socket queue. Retryable faults keep the kitchen outbox entry eligible for another lease. Scope denials are filtered through the existing current-principal checks. Missing or invalid authoritative evidence moves the entry to reconciliation. For an active sitting, current unrevoked guest capabilities issued before the event remain eligible after a disconnect. The same outbox entry tracks which guest capabilities have already been projected and when the staff projections succeeded. Each attempt rechecks guest scope and expiry. An emitted packet records a transport attempt and keeps the same event ID for client deduplication across retries.

In the first isolated remediation run, the original probe recorded `sent=false` after the injected failure, a retry after restart and one recovered `item_ready` packet. The other two original independent probes continued to fail at this checkpoint. [Original probe](../backend/test/phase4a-independent.cjs) · [Outbox worker](../backend/kitchen-preparation.js)

The expanded probe let one guest receive the event, failed another guest's projection and left a third authorized guest offline. After restart, the worker reclaimed an expired lease, omitted the now-revoked guest, delivered the same event ID once to the reconnected guest and excluded another sitting. A repeated preparation command added no outbox row. A deliberately invalid completion was flagged for reconciliation. [Recovery probes](../backend/test/phase4a-independent.cjs)

## Blocker 2 — Historical Clear

Clear passed through the ordinary preparation transition, which reconstructed line progress from a legacy order-level Ready status and wrote the resulting kitchen state. The original probe recorded persisted quantities `[1, 3]` for an ambiguous historical record.

Clear now checks the persisted preparation status and revision, then updates only `kitchen.revision` and `kitchen.clearedAt` on the order. It still records the command receipt, audit entry and outbox event for the first successful Clear. History keeps the review indicator when individual line quantities or readiness are ambiguous. The Kitchen display allows authorized Clear on a Ready ticket flagged for review.

The original probe now finds no stored progress quantities and still sees the review indicator. A second probe cleared a historical paid ticket with duplicate names, a missing quantity and existing kitchen metadata. It compared the whole order and payment document before and after Clear, verified that missing readiness time stayed missing and exercised both exact receipt replay and a second Clear with a different command ID. [Preparation service](../backend/kitchen-preparation.js) · [Kitchen display](../frontend/src/pages/kitchen/KitchenApp.tsx) · [Historical tests](../backend/test/kitchen-preparation.test.cjs)

## Blocker 3 — Lifecycle timestamp ordering

The server sampled time before admission to the Firestore transaction. A delayed Clear kept that earlier value after it read the later committed Ready state. The original probe reproduced a one-second inversion.

The server now samples time within each transaction attempt after checking current authorization, the order, any existing command receipt and applicable acceptance evidence. Each new lifecycle timestamp is at least as late as the valid lifecycle timestamps already persisted and the authoritative receipt time for a modern order. Exact command replay preserves the first committed result. Existing preparation timestamps and financial fields keep their stored values. Historical fields that were missing remain missing.

The original probe held Clear while Ready committed. The final order recorded both timestamps at `2026-12-03T09:58:42.799Z`, one second after Clear was admitted. The expanded probe forced the first SDK transaction attempt to abort. The second attempt supplied the committed Ready timestamp and produced one Ready event, one audit entry and a recoverable receipt. A subsequent clock rollback preserved the Ready-to-Clear order, and unit coverage verified monotonic times across Start, both line completions, Ready and Clear. [Transaction and transition](../backend/kitchen-preparation.js) · [Deterministic probes](../backend/test/phase4a-independent.cjs)

## Changed files

| File | Change |
| --- | --- |
| [backend/kitchen-preparation.js](../backend/kitchen-preparation.js) | Display-only Clear and historical projection, transaction-local time, outbox validation and durable delivery progress. |
| [backend/security-realtime.js](../backend/security-realtime.js) | Optional audience and per-recipient completion outcomes in the existing scoped projection queue. |
| [backend/server.js](../backend/server.js) | Kitchen dispatch awaits projection outcomes and exposes the existing worker through the app's background handles. |
| [frontend/src/pages/kitchen/KitchenApp.tsx](../frontend/src/pages/kitchen/KitchenApp.tsx) | Eligible Ready tickets can be cleared while their ambiguous preparation remains under review. |
| [backend/test/kitchen-preparation.test.cjs](../backend/test/kitchen-preparation.test.cjs) | Historical Clear and backward-clock tests. |
| [backend/test/phase4a-independent.cjs](../backend/test/phase4a-independent.cjs) | Original assertions retained, with the real restart worker used for retry and expanded deterministic coverage. |
| [backend/test/write-suspension-audit.test.cjs](../backend/test/write-suspension-audit.test.cjs) | Test observer forwards the kitchen audience and returns the original emitter's results. |
| [P0_ROUTE_EVENT_INVENTORY.md](../P0_ROUTE_EVENT_INVENTORY.md) and [docs/route-event-inventory.json](route-event-inventory.json) | Regenerated source locations. |
| `docs/STEP_4A_REMEDIATION.md` and [docs/STEP_4A_REMEDIATION.sha256](STEP_4A_REMEDIATION.sha256) | Remediation report and source manifest. |

The owner-approved roadmap update changed these additional files during the resume. The tested runtime, tests, inventories and existing acceptance reports matched the last checkpoint.

| File | Change |
| --- | --- |
| [ENGINEERING_ROADMAP.md](../ENGINEERING_ROADMAP.md) | Current 11-step sequence, historical milestone crosswalk, provider dependencies and release gates. |
| [DECISION_REGISTER.md](../DECISION_REGISTER.md) | Dated owner approval and implementation limits. |
| [PRODUCT_SPEC.md](../PRODUCT_SPEC.md) | Product scope and current milestone references. |
| [ARCHITECTURE_DECISIONS.md](../ARCHITECTURE_DECISIONS.md) | Session, financial, offline and provider constraints for authorized future work. |
| [IMPLEMENTATION_GUARDRAILS.md](../IMPLEMENTATION_GUARDRAILS.md) | Permanent engineering and security standards. |
| [TEST_STRATEGY.md](../TEST_STRATEGY.md) | Continuous testing, checkpoint and independent acceptance standards, including Steps 7, 8 and 11. |
| [CODEBASE_CONTEXT.md](../CODEBASE_CONTEXT.md) | Current accepted baseline and verification scope. |
| [docs/STEP_4_KDS_IMPLEMENTATION_PLAN.md](STEP_4_KDS_IMPLEMENTATION_PLAN.md) | Step 4 sequence and progression gates. |
| [docs/STEP_4_PENDING_WORK.md](STEP_4_PENDING_WORK.md) | Required all-app session and authorization acceptance. |
| [docs/QA_DEFECT_REGISTER.md](QA_DEFECT_REGISTER.md) | Open defects linked to 4A-AUTH and Step 11. |
| [.agents/skills/reztro-kds-development/SKILL.md](../.agents/skills/reztro-kds-development/SKILL.md) | Approved phase order, security and continuous verification, and instructions for resuming from durable checkpoints. |

## Verification checkpoints

Runner output, command, exit code and emulator shutdown files are in `backend/node_modules/.cache/reztro-4a-remediation-20261203`. Each guarded run uses the disposable `demo-reztro-test` project. The independent probes and the three standard guarded suites run sequentially.

| Command or checkpoint | Result |
| --- | --- |
| Original guarded probes before remediation, `before.log` | Exit 1. One scenario passed and all three blockers reproduced. Node also counted the failed parent group. |
| Isolated notification correction, `notification-fixed.log` | Notification recovered. Exit 1 while the original historical Clear and timestamp probes still failed. |
| Expanded notification fixture, `notification-expanded.log` | The first expanded run treated a valid HTTP 200 for reusing an active sitting as an error. The fixture was corrected to accept both existing success statuses, and the expanded probe passed in the next checkpoint. |
| Isolated historical correction, `history-unit.log` and `history-fixed.log` | Six unit tests passed, exit 0. Both earlier blockers passed the guarded run, exit 1 for the remaining timestamp inversion. |
| Timestamp and expanded units, `chronology-unit.log` and `chronology-expanded-unit.log` | Six and seven passed respectively, both exit 0. |
| `node backend/test/phase4a-independent.cjs`, `after.log` | Eight passed, including the parent group, exit 0. All original probes and expanded cases passed. Firestore and its WebSocket listener shut down. |
| `npm.cmd --prefix backend run check:syntax`, `syntax.log` | Backend syntax passed, exit 0. |
| `npm.cmd --prefix backend test`, `backend.log` | 62 passed, exit 0. |
| `npm.cmd --prefix frontend test`, `frontend.log` | 33 passed, exit 0. |
| `npm.cmd --prefix frontend run typecheck:baseline`, `types.log` | Exit 0 against the existing 36 unused-declaration diagnostics. |
| `npm.cmd --prefix frontend run build:verify`, `build-retry.log` | Verified all five production HTML entries and their referenced assets, exit 0. The first attempt was denied a Windows parent-directory read by the sandbox. The build passed on the approved local retry and still reports the Admin chunk-size warning. |
| `npm.cmd --prefix backend run inventory:check`, `inventory.log` | Exit 0. 132 active registrations, 130 unique routes, 13 dormant registrations, 11 socket commands and 25 event names. |
| `npm.cmd --prefix backend run test:emulator`, `firestore.log` | 373 passed, exit 0. The run finished after the interruption, with clean emulator shutdown. |
| `npm.cmd --prefix backend run test:emulator -- --platform`, `platform-retry.log` | 46 passed, exit 0 and clean shutdown. The earlier launcher in `platform.log` exited 1 when its loopback startup timed out before any platform test ran. The confirmed pending suite was retried on its own. |
| `npm.cmd --prefix backend run test:browser`, `chrome.log` | 42 passed, exit 0 and clean shutdown. Actual Chrome 158.0.8127.89 exercised the five built entries in isolated contexts. |

The final test runs reported zero failures, cancellations or skips. The platform retry and Chrome ran sequentially after the already completed Firestore run. The post-suite process check found neither Firestore listener open, no Java process and no remaining Chrome process that first appeared by the suite's exit. The runner recorded an additional transient Chrome PID which had exited by the final process check. [Final shutdown checkpoint](../backend/node_modules/.cache/reztro-4a-remediation-20261203/shutdown-final.json)

## Source manifest

The 174-file final repository manifest includes this report and the updated roadmap files. The pre-regression snapshot matched 164 of the 173 paths covered by the independent manifests. The nine remediation changes and eleven resume-only documentation or skill changes are listed above. The final comparison confirms identical runtime, test and inventory inputs to the pre-regression checkpoint. During remediation, all 51 approved light/dark reference and Candidate V2/V3 files matched their earlier SHA-256 fingerprints. [Final source manifest](STEP_4A_REMEDIATION.sha256)

## Preservation and remaining limits

The two-principal probe raced preparation and settlement, tested stale and mismatched commands and peer receipt denial, and verified that the paid order's frozen lines, payment record, closed sitting and table state survived preparation, Clear and restart. The projection recovery probes excluded another sitting and a revoked guest. Firestore passed D05 settlement before and during cooking, coherent payment notice projection, guest receipt scoping and write-time revalidation. Platform tests preserved Company Portal and tenant controls. Chrome verified authorized guest and staff cooking notifications, shared Clear, KOT preview and print invocation, and recovery from a dropped preparation reply.

The kitchen outbox provides retryable delivery with stable event IDs. A successful server emit does not confirm browser receipt. An interruption before the outbox update can lead to another transport attempt. Older rows already marked sent were left as recorded. No production data or historical records were repaired.

The mandatory QA-001 authentication and session isolation correction covers Company Portal, Restaurant Admin, Staff Dashboard, Kitchen Dashboard and Customer QR Menu. It remains scheduled for 4A-AUTH after independent Phase 4A acceptance. The separate Step 4 visual review, open QA-001–QA-005, credential rotation and revocation, operational readiness, performance, and physical-device and printer qualification remain release gates. The updated roadmap adds post-integration qualification, professional human security review and distinct pilot and commercial release approvals. D06 requires owner/accountant approval of unresolved rules. Swiggy and Zomato depend on official contracts, commercial eligibility, authorized API access and technical documentation. [Pending work](STEP_4_PENDING_WORK.md) · [B2 release requirements](B2_FINAL_PLATFORM_ACCEPTANCE_2026-12-03.md#production-readiness-requirements) · [Approved roadmap](../ENGINEERING_ROADMAP.md#owner-approved-11-step-roadmap)

**PHASE 4A — ALL THREE BLOCKERS REMEDIATED**

**PHASE 4A — READY FOR INDEPENDENT REACCEPTANCE**

**REVISED 11-STEP ROADMAP — DOCUMENTED**
