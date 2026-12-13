# Step 4A KDS implementation and verification

3 December 2026. Owner approval covers Phase 4A and shared Clear display. The existing KDS retains its board, type lists, search, sound, sign-in, account and KOT workflows. This phase adds only the controls needed to prove the lifecycle. The full History and operational work in 4B and the Adaptive Bento redesign in 4C remain separate.

## Implementation checkpoints

| Slice | Implemented | Checkpoint evidence |
|---|---|---|
| Preparation state machine | Explicit start, frozen line validation, revision, per-line cumulative quantities, Ready eligibility, server times and display-only Clear. | `unit-kitchen.log`, 5 passed, exit 0. |
| Protected transport and compatibility | Transactional scoped HTTP commands and receipt lookup, legacy status/name adapters, audit and durable outbox. Dedicated kitchen projection isolates Clear from Staff/Guest and financial workflows. | `socket-focused.log`, 38 passed, exit 0 and emulator shutdown. |
| Existing KDS functional controls | Start, full-line and +1 preparation, Mark ready, shared Clear, recent History and a session-scoped pending-command receipt lookup. Ready and History details remain view-only. | `type-baseline.log`, exit 0, with the accepted 36 existing diagnostics. Browser verification is tracked in the final ledger. |

Runner logs, exit files and the final `source-final.sha256` manifest are in `backend/node_modules/.cache/reztro-kds-4a-20261203`. This is disposable local evidence. The integration and browser tests used only the guarded `demo-reztro-test` project.

## Source footprint

| Area | Files |
|---|---|
| New lifecycle service, tests and checkpoint | `backend/kitchen-preparation.js`, `backend/test/kitchen-preparation.test.cjs`, `docs/STEP_4A_KDS_ACCEPTANCE.md` |
| Backend, scoped projections and index | `backend/server.js`, `backend/order-history.js`, `backend/security-policy.js`, `backend/security-realtime.js`, `firestore.indexes.json` |
| Existing Kitchen controls and scoped consumer deduplication | `frontend/src/pages/kitchen/KitchenApp.tsx`, `frontend/src/pages/kitchen/kitchen.css`, `frontend/src/pages/menu/MenuApp.tsx`, `frontend/src/pages/staff-dashboard/StaffApp.tsx` |
| Harness and regressions | `backend/scripts/run-tests.cjs`, `backend/test/baseline.test.cjs`, `backend/test/ordering.test.cjs`, `backend/test/socket-security.test.cjs`, `backend/test/write-suspension-audit.test.cjs`, `backend/test/frontend-security.test.cjs` |
| Inventories | `scripts/route-inventory.py`, `P0_ROUTE_EVENT_INVENTORY.md`, `docs/route-event-inventory.json` |

The Step 3 payment, ordering, table-session, identity, platform, and entitlements services retain their accepted bytes. The approved images and both candidate folders also match their original hashes.

## Verification ledger

| Command or evidence | Observed result |
|---|---|
| `node --test backend/test/kitchen-preparation.test.cjs` | 5 passed, exit 0. |
| `npm.cmd --prefix backend run check:syntax` | Passed, exit 0. |
| `npm.cmd --prefix backend test` | 60 passed, exit 0. The baseline initially found stale inventory and eager database access at factory construction. The inventory and exact route counts were updated, and outbox references now initialize lazily. The inert-factory assertion remains. |
| `npm.cmd --prefix frontend test` | 33 passed, exit 0. |
| `npm.cmd --prefix frontend run typecheck:baseline` | Exit 0, matching the 36 existing diagnostics. |
| `npm.cmd --prefix frontend run build:verify` | Exit 0 after an approved local retry. Restricted esbuild access to a parent directory stopped the initial command. All five production entries and referenced assets verified. The existing Admin chunk-size warning remains. |
| `npm.cmd --prefix backend run inventory:check` | Exit 0. 132 route registrations, 130 unique, and 25 emitted event names. |
| `npm.cmd --prefix backend run test:emulator -- --socket` | 38 passed, exit 0 and Firestore shutdown. |
| `npm.cmd --prefix backend run test:emulator` | 373 passed, exit 0, zero failures, cancellations or skips. The runner verified shutdown before starting the standalone platform suite. Final evidence is in `firestore-final.log`. |
| `npm.cmd --prefix backend run test:emulator -- --platform` | 46 passed, exit 0, zero failures, cancellations or skips. The runner verified shutdown before starting Chrome. |
| `npm.cmd --prefix backend run test:browser` | 42 passed, exit 0, zero failures, cancellations or skips. Two authenticated kitchen browsers verified KOT preview and print invocation, exact recovery after a dropped reply and reload, preserved Guest/Staff notifications, shared clearing, view-only Ready and History details, and session-storage isolation. The complete platform and POS browser cases passed. Chrome version and evidence directory are recorded in `chrome.log`. The runner verified Firestore shutdown. |

### Interrupted or failed attempts

| Evidence | Result and correction |
|---|---|
| `backend-baseline-first.log` | 59/60, exit 1. The inert-factory check caught an eager database reference. The first inventory check also identified route drift before regeneration. |
| `firestore-full.log` | 212/226, exit 1. The ordering lifecycle cases passed. New write-audit setup shared the sign-in rate limit and tried to prepare a fixture after tenant suspension. The fixtures now use the isolated credential helper and seed a valid Preparing order before exercising Ready. |
| `write-audit.log` | 173/175, exit 1. The assigned waiter's read fixture lacked the restaurant timezone required by the accepted assignment policy. The test now sets UTC only for that check and then restores the original fixture. The corrected write-audit case and complete write-audit suite passed within `firestore-final.log`. |
| `chrome-first.log`, `chrome-recovery-first.log`, `chrome-view-first.log` | Each 12/14, exit 1. Corrected the KOT label and Ready button test selectors. Fixed a UI race where recovery exposed the next action before the authoritative ticket refresh finished. The browser now asserts the subsequent action commits. |
| `chrome-path-first.log` | 29/31, exit 1. The KDS case passed. An existing Company Portal screenshot used a macOS-only path. The harness now uses a fresh system temp directory. |
| `chrome-peer-first.log` | 40/42, exit 1. The new peer browser was closed before the final credential-storage audit inspected every test page. Shared teardown now closes it after the existing assertions have run. |

## Contract and data preservation

- A kitchen command writes the order, exact receipt, safe audit and outbox intent in one transaction. Current tenant, session, profile, role and order scope are checked for both mutation and recovery. Identical command replay returns the original result. Conflicting revisions and changed intent require reconciliation.
- Start removes the 30-second advancement. It records explicit acceptance and preparation start. The default remains 20 minutes. New commands accept whole-minute targets from 1 to 1,440, and preparation target edits leave the original timestamps intact. Each forward update identifies a frozen line, and Mark ready requires full completed quantities for all lines. Prepared quantity is monotonic.
- Existing paid order fields remain authoritative for payment and settlement. Kitchen writes apply to preparation independently, leaving the original bill, receipt, order items, table and sitting untouched. Clear sets the first server `clearedAt`, removes Ready from active screens and preserves its status and read-only details. The KDS History read adds the 150 most recent cleared tickets to the existing result. The scoped History API can also read an authorized ticket by stable ID.
- Existing schema v2 lines retain their original IDs. Historical valid lines lacking an ID use a stable positional key. One historical full-line readiness flag carries over only when exactly one immutable line matches. Ambiguous active records require review and preserve their original data. Older paid Ready records stay in history without inferring a new active ticket or missing timestamps.
- The accepted app has no order-line amendment or cancellation write endpoint. Phase 4A keeps these operations unavailable through customer or staff transports. The Start transaction rereads current status and validates frozen modern line intent against its original order receipt. Manager correction scope and eligibility remain subject to D07.
- Existing pre-D04 test fixtures that jumped directly to Ready or flagged an item on New now explicitly start and finish prerequisite quantities. Their original tenant, authorization, receipt and side-effect assertions remain. New negative checks reject the former shortcuts. The two live route additions account for the exact change to the baseline registration count.

## Remaining release scope

D05 remains active and D06 remains pending. The B2 credential, manual-QA, performance, TypeScript and deployment gates remain open. Physical kitchen-printer and device qualification is part of the release process. [Step 4 plan](STEP_4_KDS_IMPLEMENTATION_PLAN.md) · [B2 release requirements](B2_FINAL_PLATFORM_ACCEPTANCE_2026-12-03.md#production-readiness-requirements)

**PHASE 4A — IMPLEMENTATION COMPLETE**

**PHASE 4A — READY FOR INDEPENDENT ACCEPTANCE**

Stopped at the Phase 4A review gate. Phases 4B and 4C remain at their planning checkpoints.
