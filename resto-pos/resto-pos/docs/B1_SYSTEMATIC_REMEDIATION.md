# B1 systematic remediation verification

## A - Recipient queue synchronization

The previous untagged broadcast could satisfy a later wait on the same recipient. The test harness now marks each barrier after the real packet, checks its unique broadcast identifier on the recipient connection, and verifies that probe cleanup completed. Production delivery was unchanged in this phase. Backend baseline 20/20 and two fresh guarded socket runs 25/25 each, all exit 0. Remaining work: checkout binding, financial markers, reconciliation scope, realtime authorization, invariant inventory and full verification.

## B - Exact checkout confirmation

The staff form and both transports carry the reviewed hold identity. The transaction matches the live hold and recomputes its server-stored bill fingerprint after authorized replay lookup. Direct attested settlement remains available without a stored hold. Expired, missing and superseded IDs were rejected with zero payments. The current cash hold settled 2,000 paise and replayed across transports. Backend 21/21, frontend 29/29, guarded socket 26/26, exit 0 throughout. Remaining work: C, D, E and full verification.

## C - Historical payment evidence

Shared bill eligibility rejects surviving settlement markers, including paidAt. The focused fixture preserved the original timestamp, created a single review and zero payments. Backend unit 21/21 and guarded socket/financial integration 27/27, exit 0. Remaining work is D, E and final verification.

## D - Reconciliation read authority

The read-only review transaction checks current payment.settle, restaurant ownership, physical sitting scope and each exposed order through the shared stable order reader. Tenant-wide review of label-only records remains available. The real HTTP regression checks denial after reassignment or capability loss and for a foreign tenant or reused label. Backend 21/21 and guarded integration 28/28, exit 0. Remaining work is E, invariant review and full verification.

Cross-check after D: A dangling sitting.paymentId and a prior tenant/sitting payment with missing order IDs now also require reconciliation. Checkout and settlement share this check. Backend 21/21, guarded integration 28/28, exit 0.

## E - Snapshot authorization for realtime recipients

All enabled broadcasts now project the payload from one read-only transaction per recipient. The focused suite passed 34/34 with the new cash, sitting, service and payment-notification race tests. Backend baseline passed 21/21 at implementation and 22/22 after the physical-scope unit test. Browser transport unit tests passed 30/30 after preserving the original recovery command ID across a replaced checkout. All exited 0. Final focused rerun and the two full runs are pending.

## Invariant and audience coverage

| Endpoint or event | Shared decision and transaction boundary | Permanent behavioral evidence |
|---|---|---|
| Order history, sitting bill and active floor | Read-only snapshot of principal, tenant and applicable physical assignments. Historical order-to-sitting relationships use stable IDs. Bill and floor projections use billRowKind. | Renamed and reused tables, conflicting parents, legacy sitting-only orders, filtered history pagination, early payment with unfinished preparation |
| Checkout hold, release and UPI verification | Staff capability, sitting and live checkout in a write transaction. The stored billVersion represents order and adjustment fields. Publishing UPI also binds integer paise and payee version. | Changed total with identical order IDs, expired hold, verified UPI, payee changes, discounts and redeemed points |
| Guest UPI initiation | Read-only guest/sitting/physical table, active verified hold, inspectBill, revision and payee. | Legacy 1,600-paise UPI, missing verification, historical paidAt, malformed ownership, expired or foreign capability |
| POST payments and staff_confirm_payment | Same settlement transaction. Current staff authority, committed-command lookup, inspectBill, exact hold and revision, staff-attested amount and atomic receipt/order/sitting/outbox writes. | Cross-transport replay, expired and superseded cash checkout, orphaned payment evidence, unique receipt and kitchen continuity |
| Staff command recovery and guest receipt | Read-only actor-bound command or original guest capability plus closed sitting and matching settlement. | Lost response, reconnect, repeat retrieval, private fields withheld |
| Payment review GET | One read-only transaction for current payment.settle, owned review and referenced resources. Restricted staff must prove each physical assignment. | Owner and assigned cashier positive cases, reused label, reassignment, withdrawn grant and foreign restaurant denials |
| new_order, order_updated and item_ready | Per-recipient read-only snapshot. Current order reader or own guest sitting, physical order scope and role-specific projection. | Actual authorized and denied recipients under concurrent revocation and assignment, failed read and kitchen redaction |
| payment_pending and payment_confirmed | Same recipient snapshot as sitting, table, assignment and validated order/payment state. Cashiers receive authorized order references. Confirmed guests receive only their own projection. | Concurrent financial delivery, committed receipt, foreign order denial, failed transaction, guest redaction |
| cash_payment_request and waiter_call | Same snapshot as current floor/service permission, owned sitting and applicable physical assignment. Staff see only sitting and table fields. | Per-event revocation plus reassignment, normal delivery, exact projected fields, empty kitchen and foreign queues |
| session_started, session_participant_joined and session_closed | Same snapshot for authorized staff or the guest's own sitting and table. | Per-event concurrent reassignment; exact payloads; closed-sitting guest delivery |
| new_notification | A current notification manager and a tenant-owned, nondeleted notification in one snapshot. Payload is rebuilt from allowed persisted fields. | Payment metadata with simultaneous management downgrade and ownership change, normal delivery, suppressed transaction failure |
| menu_updated, layout_updated, staff_updated and analytics_update | Capability-filtered invalidations carry no resource payload. Disabled events remain suppressed. | Audience and leave/rejoin checks, tagged same-connection queue barriers |

The integration tests exercise local Firestore and actual Socket.IO clients. They do not measure production query cost, confirm physical-device LAN reachability, or prove credential rotation. Packet authorization is evaluated at the transaction snapshot; a packet already delivered cannot be recalled. D05 remains the settlement authority. D06 remains pending.

## First full regression

The final socket selection passed 34/34 for a second time. The first full guarded run passed 356/358, exit 1, zero skipped or cancelled. The checkout confirmation in the 120-order regression omitted the hold ID issued just before the request. It returned CHECKOUT_CHANGED. Node counted the assertion and its enclosing suite. This execution does not count toward the two consecutive clean runs.

Syntax, the frontend 30/30, the five-entry build, the 37-diagnostic TypeScript baseline, and the route/event inventory passed. A follow-up canonical payment consistency check and the corrected capacity fixture require fresh backend checks, two full runs and Chrome.

Checkout and settlement now distinguish a coherent committed payment from an inconsistent document at the canonical payment ID. Guest receipt recovery and payment-confirmed delivery use the same committed-payment predicate. The capacity fixture submits the exact issued hold ID. The backend baseline passed 23/23, exit 0. Guarded lifecycle verification is in progress. Remaining acceptance gates are two consecutive fresh full Firestore runs and guarded Chrome on the final source.

The guarded lifecycle run passed 129/132, exit 1, zero skipped or cancelled. The capacity regression passed. A terminal payment event waiter had started its six-second delivery timeout before the competing REST and Socket.IO writes had returned. Its failure left the next dependent test without a payment ID, and Node counted the enclosing suite. The fixture now retains the actual guest queue from before submission, bounds the competing operation separately and checks terminal delivery after the ack. All persisted-state, audience and redaction assertions remain in place. Focused and full re-verification pending.

## Files in the five-phase change

Compared with the preserved pre-remediation verification copy, the changes are confined to these files.

| Area | Files |
|---|---|
| Payment eligibility, confirmation and physical ownership | `backend/order-history.js`, `backend/payments.js`, `backend/security-policy.js` |
| Realtime recipient authorization | `backend/security-realtime.js` |
| Checkout and uncertain response recovery | `frontend/src/pages/staff-dashboard/StaffApp.tsx`, `frontend/src/utils/apiFetch.ts` |
| Guarded test selection | `backend/scripts/run-emulator.cjs`, `backend/scripts/run-tests.cjs` |
| Permanent regressions and existing checkout fixtures | `backend/test/baseline.test.cjs`, `backend/test/socket-security.test.cjs`, `backend/test/ordering.test.cjs`, `backend/test/write-suspension-audit.test.cjs`, `frontend/test/security-transport.test.cjs` |
| Canonical inventory and phase evidence | `docs/route-event-inventory.json`, `P0_ROUTE_EVENT_INVENTORY.md`, `docs/B1_SYSTEMATIC_REMEDIATION.md` |

The corrected settlement race passed the final guarded socket selection 34/34, exit 0. The backend baseline after that fixture change passed 23/23, exit 0. The capacity test also passed individually in the lifecycle execution above. The two full Firestore runs verify the combination.
finalFull1 on the final source. tests 358, pass 358, fail 0, cancelled 0, skipped 0, exit 0. Verified matching SHA-256 across 124 source, test and configuration paths before and after this execution.
finalFull2 on the final source. tests 358, pass 358, fail 0, cancelled 0, skipped 0, exit 0. Verified matching SHA-256 across 124 source, test and configuration paths before and after this execution.

## Final verification

**READY for independent B1 security re-acceptance.** B1 acceptance remains a separate review.

| Final check | Result | Exit |
|---|---|---:|
| Backend syntax and unit/baseline | Syntax passed, 23/23 tests passed | 0 |
| Focused guarded Socket.IO, checkout, history and reconciliation | 34/34 passed | 0 |
| Full guarded Firestore, consecutive fresh instances | 358/358 followed by 358/358 | 0, 0 |
| Frontend unit and transport tests | 30/30 passed | 0 |
| TypeScript baseline | 37 existing unused-declaration diagnostics, zero new | 0 |
| Production frontend build | Five HTML entries and their local asset references verified | 0 |
| Guarded Chrome, following both final Firestore runs | 42/42 passed | 0 |
| Canonical route/event inventory | 129 active registrations, 127 unique method/path pairs, 13 dormant registrations, 11 commands, 24 event names | 0 |

Each passing test execution above recorded zero failed, skipped or cancelled tests. The earlier failure counts and corrections are recorded above. The build warned about the size of the admin bundle. The guarded suites covered account and assignment fencing, physical order history, QR lifecycle, order capacity, payment idempotency and recovery, advance payment and KDS continuity, upload reconciliation and notification writes. Production credential rotation or revocation, QA-001 through QA-005 and history-reader performance remain open. No production service or data was used.

## Root-cause remediation, Phase A — physical table identity (26 November 2026)

### Resumed implementation and evidence

The previous section records the earlier five-phase remediation. Its 358/358 results predate this change. Phase A recovered the physical assignment writer and reader, table rename and archival transactions, Admin and staff UI changes, and permanent integration fixtures. No terminal count or exit was recoverable for the interrupted Phase A emulator command. Its emulator debug output is insufficient to certify completion.

The reader uses the tenant, dated staff membership and current physical layout. An older individual grant containing a reliable table document ID remains usable for that active physical table. Label-only grants, including legacy All, grant no access. Typed table and area grants require a current owned area; an area grant applies only to active tables linked by area ID. A manager can explicitly choose the physical table and area, with layout.manage as well as assignment.manage required to repair missing or deleted area links. The UI confirms the effect on area-wide access before submitting. The server reads the old and selected records in the assignment transaction, prevents transfer from another existing area, audits the binding, and preserves the former legacy grant on rebind. No background conversion or production data access occurs.

The scoped consumers include table listing and joining, sitting participation and replay, guarded order and settlement commands, history, bills, active floor, restricted reconciliation and recipient-specific order, payment and service events. Disabled helper commands continue to be gated. Table IDs and QR capabilities survive rename. Archival uses a permanent tombstone, clears QR access, and preserves individual grant records as history. Active sittings, outstanding checkout and unpaid history fence archival. Rename history lets archival find unresolved label-only orders recorded before a managed rename; historical names do not grant access. Recreated tables get fresh IDs and capabilities. The Admin QR preview directly encodes the capability URL for all display names.

Implementation inventory across both sessions:
- Backend: backend/security-policy.js, backend/server.js, backend/table-sessions.js.
- Restaurant UI: frontend/src/pages/admin/sub-pages/StaffManagement/StaffManagementApp.tsx, frontend/src/pages/admin/sub-pages/TableManagement/TableManagement.tsx, frontend/src/pages/staff-dashboard/StaffApp.tsx.
- Backend regressions: backend/test/baseline.test.cjs, backend/test/security.test.cjs, backend/test/session-lifecycle.test.cjs, backend/test/ordering.test.cjs, backend/test/socket-security.test.cjs, backend/test/write-suspension-audit.test.cjs, backend/test/frontend-security.test.cjs.
- Focused test selection: backend/scripts/run-emulator.cjs and backend/scripts/run-tests.cjs. Explicit --tables and --tables-browser selections retain the demo-project, loopback, network, credential and TLS guards. The full acceptance commands retain their normal selections.
- Evidence and inventory: frontend/test/typecheck-baseline.json, docs/route-event-inventory.json, P0_ROUTE_EVENT_INVENTORY.md and this document.

Prior Phase A unit history: backend 23/23, then 21/23 (two inventory expectations after adding the rename route), then 23/23 and 23/23 after regeneration and fixture updates. Frontend 30/30. Passing exits 0, failing exit 1. Two other terminal outcomes from the interruption (baseline after the final new HTTP case and TypeScript) could not be recovered.
Resume unit history: after explicit legacy area binding, backend 22/23 exit 1 (source-line inventory moved) and frontend 30/30 exit 0. After regenerating the inventory, backend 23/23 exit 0. QR and focused-launcher changes: backend 23/23 and frontend 30/30. Grant-shape, UI archive feedback and workflow tests: backend 23/23 and frontend 30/30. Rename history and checkout fences: backend 23/23. Each completed passing suite exited 0. These runs had zero skipped or cancelled tests. TypeScript comparison passed with 36 existing diagnostics and zero new, after removal of the unused name encoding. Canonical inventory has 130 active registrations (128 unique), 13 dormant registrations, 11 commands and 24 event names. Git tracked and staged whitespace checks passed.

Checkpoint: focused guarded Firestore is running. Pending terminal counts, separate targeted Chrome, final whitespace/source checks and Phase A disposition. Later financial, checkout and replay remediations remain open.

Focused Firestore attempt 1 (--tables) reported 301 tests, 288 passed, 13 failed, zero skipped or cancelled, exit 1. The area-deletion fixture referenced floor.id before initialization. The assignment fixture that needed floor.id did not set it on its local table. The affected request therefore failed scope admission before reaching its concurrency barrier. Corrected the fixtures to use their respective area references. Production authentication, authorization and assertions stayed enabled. The matching positive legacy case now covers an omitted or null area on an untyped, explicitly table-ID-bound grant; a typed or area-bound grant still needs its physical area. Both read modes exclude archived tables.

Admin selection distinguishes duplicate labels, and the live waiter dashboard refreshes its server-filtered layout on grant changes. Scoped staff use the server's restaurant-local date for their My Tables view. The browser workflow checks that the original waiter sees a table appear on authorized assignment and disappear on removal. Frontend regression after duplicate-label UI, live refresh and browser fixture cleanup passed 30/30 on each execution (all exits 0, zero failed/skipped/cancelled). The TypeScript baseline remained 36 diagnostics. After Chrome, rerun --tables and record the terminal evidence.

Targeted guarded Chrome (--tables-browser) completed on Chrome 158.0.8127.37, demo-reztro-test on loopback: 5/5 including its parent, zero failed/skipped/cancelled, exit 0. It exercised real Admin login, Unicode rename and QR rendering, assignment create/edit/delete, manager-confirmed legacy area binding, area-wide selection and the live waiter view. Both the backend baseline after correcting the two fixtures and the backend baseline after tightening the ambiguous-debt archival check passed 23/23 (zero failed/skipped/cancelled, exit 0). Backend syntax also exited 0. A dangling sitting reference on an unpaid row with a known table label now blocks archival; a proven different physical table can reuse that label without blocking the original table. Only archival reads this extra evidence.

A fresh --tables run started after guarded Chrome shut down. The SHA-256 aggregate for the 18 paths listed above (excluding this checkpoint), measured during this run, was 1913a9ef4a8724bfcf7cda145b903b53a716584a0099b737ba69e495d3b5716b. Pending final guarded integration counts and final Git checks.

### Phase A verification complete

| Final command | Result | Exit |
|---|---|---:|
| npm.cmd --prefix backend run check:syntax | Backend syntax passed | 0 |
| npm.cmd --prefix backend test | 23 passed | 0 |
| npm.cmd --prefix backend run test:emulator -- --tables | 304 passed, fresh disposable Firestore; 397727.4271 ms | 0 |
| npm.cmd --prefix frontend test | 30 passed | 0 |
| npm.cmd --prefix frontend run typecheck:baseline | 36 known, zero new | 0 |
| npm.cmd --prefix backend run test:emulator -- --tables-browser | 5 passed, including the enclosing browser test | 0 |
| Canonical inventory check | 130 active, 128 unique, 13 dormant, 11 commands, 24 events | 0 |

Each final counted run had zero failures, skips and cancellations. The first Firestore attempt stopped three child cases from registering after their parent failed its positive setup. The clean execution ran those cases. The recorded 18-path digest matched after final emulator shutdown. The three later-phase financial/command blockers remain open. Production credential rotation or revocation, historical-reader performance and QA-001 through QA-005 remain separate release items. Existing label-only data without trustworthy provenance needs operator review; current storage and retained sitting/rename history define which legacy debts can be associated with a table. No production records were inspected or migrated.

PHASE A — VERIFIED

## Root-cause remediation, Phase B — payment and receipt consistency (26 November 2026)

The interrupted implementation survived in `backend/payments.js` and `backend/security-realtime.js`. The previous guest reader accepted a payment header, staff replay trusted a cached command response, and confirmed realtime delivery separately checked the orders. A stored rupee amount could disagree with the authoritative integer paise. The three paths could give different answers about the same payment.

The shared validator accepts a snapshot reader. It reads the canonical tenant/sitting payment, the physical table and at most 120 unique order documents. It checks the closed sitting, payment and order relationships, staff verification, method, paid state and timestamps, and requires a stored rupee amount to agree with integer paise. A legacy order can establish its table through its sitting. Missing optional historical fields are accepted only alongside corroborating evidence. Kitchen preparation remains independent of paid state. The external full bill remains authoritative under D05.

Guest receipts, staff recovery, command replay, existing-settlement classification and confirmed realtime projection use this proof. Staff replay also checks the command's actor, current scope, fingerprint and cached result against canonical evidence. Guest and staff recovery are read-only. On inconsistent evidence a guest receives a null receipt and the confirmed event is suppressed. An authorized settlement attempt records the existing tenant/sitting review and returns a conflict after commit. Repeated attempts preserve the original payment, orders, sitting and command.

Phase B source and test inventory:

- `backend/payments.js` — storage-independent validation, Firestore snapshot adapter, recovery, replay and settlement classification.
- `backend/security-realtime.js` — confirmed projection and physical-resource/assignment read order in the recipient transaction.
- `backend/test/baseline.test.cjs` — integrity boundaries, missing versus malformed fields, 120-order ceiling and a guest transaction with only a read API.
- `backend/test/socket-security.test.cjs` — actual HTTP receipt, staff recovery, Socket.IO replay and recipient queue against the same historical evidence, with persisted financial records and review counts checked.
- `docs/B1_SYSTEMATIC_REMEDIATION.md` — checkpoint. The generated artifacts `P0_ROUTE_EVENT_INVENTORY.md` and `docs/route-event-inventory.json` were regenerated as line numbers moved. The final confirmed-event change restored the original inventory location and totals.

### Phase B verification checkpoint

Node 26.13.1 and Java 21.0.13, using disposable loopback Firestore. Each counted run below recorded zero skips and zero cancellations.

| Stage | Passed | Failed | Exit |
|---|---:|---:|---:|
| Immediate backend baseline on resuming | 21 | 2 | 1 |
| Baseline after migrating the header-only test and regenerating inventory | 23 | 0 | 0 |
| Initial guarded financial/Socket.IO integration | 32 | 2 | 1 |
| Baseline after restoring physical evidence reads before the assignment decision | 23 | 0 | 0 |
| Guarded Socket.IO rerun, existing suite | 34 | 0 | 0 |
| Baseline after adding permanent guest read-only and cross-consumer regressions | 24 | 0 | 0 |
| Final guarded financial/Socket.IO suite | 35 | 0 | 0 |
| Final guarded write audit including disconnected guest recovery and suspended staff recovery | 173 | 0 | 0 |

The initial baseline failures were a removed helper used by the old test and a stale inventory line. The initial Socket.IO failure was the confirmed-payment reassignment test and its enclosing suite: the assignment denial returned before the test could observe the physical table read. The implementation now loads the physical evidence before checking assignment in the same snapshot. The existing race and redaction assertions passed unchanged.

Final commands were `npm.cmd --prefix backend test`, `npm.cmd --prefix backend run test:emulator -- --socket`, `npm.cmd --prefix backend run test:emulator -- --write-audit`, `npm.cmd --prefix backend run check:syntax` and `npm.cmd --prefix backend run inventory:check`. Syntax and inventory both exited 0. Inventory counted 130 active registrations, 128 unique registrations, 13 dormant registrations, 11 commands and 24 event names. Tracked, staged and Phase B untracked whitespace checks passed, exit 0.

The legacy UPI workflow settled the staff-verified 1,600 paise against a ₹20 meal with its redemption history intact. REST-to-socket replay returned the original payment. The cross-consumer test exercised ten inconsistent historical variants. Positive confirmation was withheld in each, repeated authorized attempts produced one review, and the test compared the persisted payment, sitting, order and original command. Advance payment retained unfinished kitchen work. Production records were never accessed. Contradictory historical records require authorized manual review.

There were no frontend edits in this phase. The double full Firestore regression and guarded Chrome acceptance remain scheduled after all four phases. Checkout cancellation and order-command replay remain separate remediation work.

PHASE B — VERIFIED

## Phase C — exact checkout cancellation identity (26 November 2026)

The live cash checkout branch allowed the acting cashier to omit the hold ID and clear the current checkout. The staff dashboard already sends the ID captured when checkout opens. The change is confined to the release comparison in the existing transaction. Every attempt, including an SDK retry, compares the supplied ID with the current live hold after actor, tenant, sitting and assignment authorization. Missing and stale IDs return `409 CHECKOUT_CHANGED`; malformed supplied IDs return `400 INVALID_INPUT`. The existing holder check still rejects a different staff identity. On an authorized active sitting, releasing an absent or expired hold remains a successful no-op for an omitted or well-formed ID.

Phase C files:

- `backend/payments.js` — exact identity on live release for both cash and UPI.
- `backend/test/baseline.test.cjs` — successful, denied and no-op release, including malformed stored or supplied identity.
- `backend/test/write-suspension-audit.test.cjs` — order-admission, historical payment, replacement, expiry, lost-response and concurrent release regressions.
- `docs/B1_SYSTEMATIC_REMEDIATION.md` — resumable checkpoint and results.

| Verification on Node 26.13.1 and Java 21.0.13 | Passed | Failed | Skipped | Cancelled | Exit |
|---|---:|---:|---:|---:|---:|
| Backend baseline with the new regression, before correction | 24 | 1 | 0 | 0 | 1 |
| Backend baseline immediately after the transactional correction | 25 | 0 | 0 | 0 | 0 |
| Backend baseline after expanding the emulator regressions | 25 | 0 | 0 | 0 | 0 |
| Guarded financial and Socket.IO regression (`--socket`) | 35 | 0 | 0 | 0 | 0 |
| Guarded checkout and payment write audit (`--write-audit`) | 173 | 0 | 0 | 0 | 0 |
| Backend baseline after making the historical-payment fixture independent | 25 | 0 | 0 | 0 | 0 |
| Final guarded write audit with the independent payment fixture | 173 | 0 | 0 | 0 | 0 |

The initial failure was the missing rejection on the live cash hold. Backend syntax and canonical inventory passed (exit 0). The inventory still has 130 active registrations, 128 unique registrations, 13 dormant registrations, 11 commands and 24 event names. The staff dashboard already sends the captured ID, so this backend-only change does not require a frontend test run. Full double-Firestore and Chrome acceptance remain scheduled after all four phases.

Both guarded write audits passed. The retry test observed two SDK transaction attempts. An authorized cancellation was aborted, another request released the original and opened a replacement, then the retried cancellation returned 409. The replacement retained its exact ID and data. The admission test checked the replacement blocked a new order, then settled once. Replaying the committed command returned the same result. The independent fixture committed a prior cash payment through the authorized API and compared payment document IDs, data and update times through cancellation, settlement and replay.

Verification commands were `npm.cmd --prefix backend test`, `npm.cmd --prefix backend run check:syntax`, `npm.cmd --prefix backend run test:emulator -- --socket`, `npm.cmd --prefix backend run test:emulator -- --write-audit` and `npm.cmd --prefix backend run inventory:check`. The Git diff review found a single changed runtime condition. Tracked, staged and phase-specific whitespace checks passed (exit 0). Phase A physical-table authorization and Phase B payment/receipt validation remain in place. The guarded runs used disposable local data. This checkpoint covers Phase C only.

PHASE C — VERIFIED

## Phase D — order-command replay ownership

The original replay branch checked the command fingerprint, restaurant and sitting. A stored order with a contradictory physical table ID could still be returned. The new baseline regression failed on that case before the implementation changed.

In `backend/ordering.js`, replay reads the original order and calls the existing `orderInSitting` rule with the revalidated restaurant, the sitting document ID, the sitting data and the physical table document ID from the same transaction. A verifiable sitting-only order can still be returned after a label change. Missing or inconsistent evidence returns the existing generic 409 reconciliation error before formatting or dispatch.

The guest menu and staff dashboard both use `submitOrder` and `POST /api/orders`. Socket.IO delivers committed orders; its command registry has no order-creation command. The handler authorizes order creation and checks for disabled redemption at admission. On replay the ordering transaction rechecks the actor, sitting, capability, assignment and command fingerprint before returning an order.

Files in this phase: `backend/ordering.js`, `backend/test/baseline.test.cjs`, `backend/test/socket-security.test.cjs`, and this checkpoint. The shared rule in `backend/order-history.js` required no changes.

| Stage | Passed | Failed | Skipped | Cancelled | Exit |
|---|---:|---:|---:|---:|---:|
| Backend baseline, new regression against original replay | 25 | 1 | 0 | 0 | 1 |
| Backend baseline immediately after enforcing physical ownership | 26 | 0 | 0 | 0 | 0 |
| Backend baseline after permanent guest/staff transport regression additions | 26 | 0 | 0 | 0 | 0 |
| Backend baseline after adding live-checkout and waiter-reassignment assertions | 26 | 0 | 0 | 0 | 0 |
| Guarded write audit, including checkout and receipt recovery | 173 | 0 | 0 | 0 | 0 |
| Guarded lifecycle selection, including ordering and actual Socket.IO delivery | 137 | 0 | 0 | 0 | 0 |

The guarded write audit exited 0 on disposable local Firestore. Backend syntax, route/event inventory and tracked/staged whitespace checks also exited 0. The source diff against the start of Phase D confirms only the replay branch and its import changed in the application.

On Node 26.13.1 and Java 21.0.13 the two emulator selections ran sequentially on fresh disposable Firestore. The new cases checked both guest and assigned-staff HTTP responses and drained the ordered Socket.IO queues for the guest, owner, kitchen and assigned waiter. A valid retry returned the original order while checkout blocked a new command. A reassigned waiter lost replay access. An absent table field on a legacy order with an obsolete display label remained recoverable. Contradictory parents, malformed table fields and a missing order produced a generic 409 with zero additional orders, success notifications, audit successes or delivery events. The stored command, order state, sitting and deliberately pending delivery record survived each denial.

Commands executed: `npm.cmd --prefix backend test` (four runs as listed), `npm.cmd --prefix backend run test:emulator -- --write-audit` and `npm.cmd --prefix backend run test:emulator -- --lifecycle` (one run each), and `npm.cmd --prefix backend run check:syntax` and `npm.cmd --prefix backend run inventory:check` (two runs each, all exit 0). Inventory reported 130 active registrations, 128 unique, 13 dormant, 11 commands and 24 event names. Git tracked, staged and phase-specific whitespace checks passed, exit 0. The 120-order boundary, full settlement, committed-payment recovery, exact checkout cancellation and kitchen delivery passed in the guarded suites. Inconsistent historical orders still require staff review. The two full Firestore runs, guarded Chrome and independent B1 acceptance remain separate.

PHASE D — VERIFIED

## Complete B1 regression verification after Phases A–D

Resumed on Node 26.13.1, npm 11.20.0 and Java 21.0.13. The prior complete-verification directory was empty. The earlier 358-test runs predate these phases. Source inspection confirmed the four new controls and their permanent tests. This execution fingerprints all 155 tracked and nonignored untracked files except this evolving checkpoint. SHA-256 covers each file’s raw bytes and the ordinally sorted repository-relative paths. Initial manifest digest: `a56a78a1e8a9f980c8eff88a57b6adf6c83bf8882cfede03c9899e52873ffa3e`. The manifests and suite evidence are in `C:\Users\Akshay\AppData\Local\Temp\reztro-b1-complete-9aebc849-51b2-4581-b8e7-abaf1b9b06cb`. Checks below are recorded only after process exit.

- **Backend syntax** — > backend@1.0.0 check:syntax > node scripts/check-syntax.cjs  Backend syntax passed (no application execution).. Exit 0. Evidence: `01-backend-syntax.log`.
- Backend baseline capture was interrupted by a local evidence-writer quoting error before its exit and counts were saved. This is an unverified attempt. The application and test launcher were untouched. The corrected capture will use a separate log.
- **Backend baseline** — tests 26, passed 26, failed 0, skipped 0, cancelled 0. Exit 0. Evidence: `02b-backend-baseline.log`.
- **Full Firestore run 1** — tests 364, passed 364, failed 0, skipped 0, cancelled 0. Exit 0. Evidence: `03-firestore-1.log`.
- **Fingerprint between full Firestore runs** — matched the initial manifest: 155 files a56a78a1e8a9f980c8eff88a57b6adf6c83bf8882cfede03c9899e52873ffa3e. File `between.sha256`.
- Run 2 recovery: the original log ended mid-suite, the execution cell was unavailable, no Node/Java test process remained, and no suite summary or exit code was recoverable. This was an interrupted attempt with unknown terminal counts and exit, not a recorded application failure. Run 1's complete 364/364 exit-0 evidence was retained.
- **Resume fingerprint before replacement run 2** — matched the initial manifest: 155 files a56a78a1e8a9f980c8eff88a57b6adf6c83bf8882cfede03c9899e52873ffa3e. File `resume-before-run2.sha256`.
- **Full Firestore run 2, fresh instance after interruption** — tests 364, passed 364, failed 0, skipped 0, cancelled 0. Exit 0. Evidence: `04b-firestore-2.log`.
- **Fingerprint after full Firestore run 2** — matched the initial manifest: 155 files a56a78a1e8a9f980c8eff88a57b6adf6c83bf8882cfede03c9899e52873ffa3e. File `after-run2.sha256`.
- **Frontend unit tests** — tests 30, passed 30, failed 0, skipped 0, cancelled 0. Exit 0. Evidence: `05-frontend-unit.log`.
- **TypeScript baseline comparison** — > resto-pos-frontend@0.0.0 typecheck:baseline > node scripts/check-type-baseline.cjs  Known-debt baseline matched: 36 existing unused-declaration diagnostics. Raw typecheck is NOT clean; no new diagnostics allowed.. Exit 0. Evidence: `06-typescript.log`.
- **Production build and local assets** — - Use build.rollupOptions.output.manualChunks to improve chunking: https://rollupjs.org/configuration-options/#output-manualchunks - Adjust chunk size limit for this warning via build.chunkSizeWarningLimit. ✓ built in 6.75s Verified all five production HTML entries and their local asset references.. Exit 0. Evidence: `07-build.log`.
- **Complete guarded Chrome** — tests 42, passed 42, failed 0, skipped 0, cancelled 0. Exit 0. Evidence: `08-chrome.log`.
- **Canonical route/event inventory** — > node ../scripts/run-route-inventory.cjs --check  Inventory: 130 active registrations, 128 unique; 13 dormant; 11 commands; 24 event names {'AUTH_ENTRY': 8, 'PROTECTED': 86, 'DEFERRED_DISABLED': 30, 'PUBLIC': 3, 'HEALTH': 1}. Exit 0. Evidence: `09-inventory.log`.
- **Final source, test and configuration fingerprint** — matched the initial manifest: 155 files a56a78a1e8a9f980c8eff88a57b6adf6c83bf8882cfede03c9899e52873ffa3e. File `final.sha256`.
- **Final Git whitespace verification** — Tracked and staged whitespace checks passed. Untracked files examined: 39. Files with whitespace diagnostics: 0. Exit 0. Evidence: `10-git.log`.

### Complete regression disposition

The two verified full Firestore executions each passed 364/364 on fresh disposable databases. The interrupted attempt between them supplied no terminal result. Both completed runs and the final Chrome and build checks used the same 155 fingerprinted files. Backend baseline passed 26/26, frontend unit tests 30/30, and complete guarded Chrome 42/42. Each counted suite had zero failures, skips and cancellations and exited 0. The five built entries were menu, kitchen, staff-dashboard, admin and platform. TypeScript matched all 36 known diagnostics. Syntax, build, inventory and whitespace checks exited 0.

All four phase corrections and their permanent tests were present. The guarded regressions exercised Company Portal onboarding, tenant and staff authority, physical table assignments and archival, QR ordering, floor and history reads, KDS continuity, D05 settlement, redemption history, guest receipts, command replay, media reconciliation and notifications. The verification added evidence to this checkpoint. Application, test and configuration files matched the original manifest byte for byte. Production records were never accessed.

Separate release work remains for QA-001 through QA-005, historical Firebase credential rotation or revocation evidence, history-reader performance at scale, the admin bundle size warning, runtime and dependency qualification, and production TLS, IAM, reverse proxy and indexes. D06 remains pending. Independent B1 security re-acceptance is the next gate.

READY FOR INDEPENDENT B1 FINAL SECURITY RE-ACCEPTANCE

## Consolidated business integrity — 2 December 2026

Resumed from the 26–27 November independent audit. All seven existing candidate input files match the supplied original SHA-256 fingerprints. The eighth file is a new test. All eight reference outputs match the candidate manifest. No prior consolidated runtime edits were present. The two independent fail-closed assertions remain the starting findings. Candidate Node 22 results are supporting evidence. Local verification uses Node 26.13.1 and Java 21.0.13.

The original working tree and earlier checkpoints are retained. The candidate folder is read-only. The new verification covers original command identity on replay and dispatch, canonical payment evidence at notice creation, queue progress, legacy scheduling and recipient projection. D05 remains active and D06 pending.

- **Reviewed V2 service and fixture integration baseline** — exit 0. ℹ tests 44, ℹ pass 44, ℹ fail 0, ℹ cancelled 0, ℹ skipped 0

The reviewed order, payment, test-runner and fixture hunks are present in the original project. Their first local baseline passed 44/44. The initial focused emulator selection is in progress. The candidate's proposed composite payment index was withheld. Its due-time filter would omit records without dueAt, and the order worker would still scan all pending records. The planned bounded scan uses the existing sent field and document cursor for both queues. Financial review will reuse the existing role- and tenant-scoped reader when the sitting can be corroborated.

- **Initial guarded order, lifecycle, financial and socket integration** — exit 0. ℹ tests 309, ℹ pass 309, ℹ fail 0, ℹ cancelled 0, ℹ skipped 0

### Invariant-to-consumer matrix

| Invariant | HTTP and recovery | Deferred worker and Socket.IO |
|---|---|---|
| Original order command | POST orders revalidates the actor, tenant, assignment, sitting and table. The saved fingerprint, receipt, order and creator must identify the same command. Checkout blocks new admissions while valid replay remains possible. | The order-ID outbox verifies both directions and owned physical parents. The original creation audit can corroborate genuinely absent legacy metadata. Contradictory current fields require review. |
| Committed external payment | Guest receipt, cashier command lookup and REST/Socket.IO settlement replay use the canonical paid sitting, table, references, amount in paise and D05 verification. Recovery remains read-only. | Financial confirmations revalidate the recipient and committed proof in one snapshot. Staff and guest projections retain their existing redaction rules. |
| New order publication | Only a successful create or valid replay invokes the post-commit dispatcher. The atomic writer owns the order, command receipt, creation audit, notification and durable delivery intent. | Background and immediate dispatch share the same claim. New order and corresponding notification projections corroborate order-command identity before delivery. KDS status updates retain the existing ownership/preparation contract. |
| Affirmative payment notice | The original settlement transaction remains authoritative even if notification storage or transport fails. Staff review lookup checks current settlement authority, tenant and applicable physical assignment. | The worker verifies outbox ID and canonical settlement, creates a deduplicated notice and acquires its lease in one transaction. No external emission occurs inside a retryable transaction. Recipient-time projection rebuilds the financial notice in the manager's authorized snapshot. |

A held row stays unsent and keeps its original evidence. For a verifiable payment tenant/sitting the worker links a deterministic payment review. Staff may read it through the existing scoped review endpoint. Records with unproven ownership stay restricted to the existing privileged operator process. No public requeue operation exists. After authorized investigation, any operator retry must retain the same outbox document ID, clear its hold/scheduling fields only under existing operational authority, and pass the same proof again. An unresolved contradiction stays on hold. No automated change to a payment, order or past notification is part of this procedure.

- **Consolidated invariants and compatibility unit baseline** — exit 1. ℹ tests 51, ℹ pass 50, ℹ fail 1, ℹ cancelled 0, ℹ skipped 0
- **Backend baseline after regenerating inventory** — exit 0. ℹ tests 51, ℹ pass 51, ℹ fail 0, ℹ cancelled 0, ℹ skipped 0
- **final-source-before-focus fingerprint** — 158 verification inputs, SHA-256 aa848eedc54904c06f9c645a14c45af797d0d7fabef4f2e8f8be900670df2b23. Exit 0.
- **Backend syntax** — exit 0.  Backend syntax passed (no application execution).
- **Frontend units** — exit 0. ℹ tests 30, ℹ pass 30, ℹ fail 0, ℹ cancelled 0, ℹ skipped 0
- **TypeScript baseline** — exit 0.  Known-debt baseline matched: 36 existing unused-declaration diagnostics. Raw typecheck is NOT clean; no new diagnostics allowed.
- **Five-entry production build** — exit 0. ✓ built in 6.99s Verified all five production HTML entries and their local asset references.
- **Canonical inventory** — exit 0. Inventory: 130 active registrations, 128 unique; 13 dormant; 11 commands; 24 event names {'AUTH_ENTRY': 8, 'PROTECTED': 86, 'DEFERRED_DISABLED': 30, 'PUBLIC': 3, 'HEALTH': 1}

The intermediate 50/51 baseline failure was inventory line drift in backend/security-realtime.js (join_error and joined_restaurant registrations). Regenerating with the canonical launcher restored 51/51 without changing the event names or assertions. Both candidate integration cases passed in the 309-test port-stage run. Seven additional unit cases cover legacy creation-audit proof, page-boundary fairness, transient errors, notice history, authoritative labels, competing leases and stored command contents. Local suite logs and the sorted source manifests are under backend/node_modules/.cache/reztro-b1-consolidated-20261202. All queued work and lease tests use disposable data.

- **Final guarded focused order, lifecycle, payment, notification and Socket.IO** — exit 1. ℹ tests 310, ℹ pass 306, ℹ fail 4, ℹ cancelled 0, ℹ skipped 0
- **Final backend unit and baseline after fixture isolation and schema checks** — exit 0. ℹ tests 51, ℹ pass 51, ℹ fail 0, ℹ cancelled 0, ℹ skipped 0

The expanded focused emulator run recorded 306/310, exit 1, with two failing subtests and their two parents. Its notification test created an extra order in a shared history fixture, and a closed guest correctly returned 401 before the review capability check. The corrected fixture uses the already committed original order and restores its notice and payment fields. Separate assertions require 401 for the closed guest, 403 for a valid unprivileged guest and absence of review data from both. Review also added explicit rejection for a present malformed order schema version. Full baseline after these changes passed 51/51. The preceding frontend, TypeScript, five-entry build and inventory results remain valid for their unchanged inputs.

- **stable-before-focused fingerprint** — 158 verification inputs, SHA-256 9a51c9c78cca735cda2d3b15bd582f88f89e68295235af6760bb9ab4359f3fb3. Exit 0.
- **Final backend syntax** — exit 0.  Backend syntax passed (no application execution).
- **Final route and event inventory** — exit 0. Inventory: 130 active registrations, 128 unique; 13 dormant; 11 commands; 24 event names {'AUTH_ENTRY': 8, 'PROTECTED': 86, 'DEFERRED_DISABLED': 30, 'PUBLIC': 3, 'HEALTH': 1}
- **Tracked, staged and untracked whitespace checks** — exit 0. Tracked, staged and all 42 untracked files passed whitespace checks.

### Candidate disposition and preservation

Accepted the bidirectional order/receipt check, validated snapshot publication, canonical payment/notice transaction, test-runner registration, corrected synthetic receipt and both real-Firestore cases. The permanent service tests retain all V2 assertions. Local additions cover proof from the original creation audit for legacy rows, original normalized v2 intent, recipient-time financial and order publication proof, idempotent tenant-scoped review and lease/restart behavior.

Replaced the proposed due-time range query and withheld its composite index. Each worker scans at most 50 documents per cycle using the existing single-field sent index and a document cursor. Later cycles continue past held, leased or delayed entries. Missing dueAt, leaseUntil and attempts are supported for older pending records. A transient error in one dispatch is reported after processing the rest of the page. The tradeoff is that a large backlog of retained review rows increases time to complete a scan. Transport delivery remains at least once across a crash or expired lease. Business rows and notifications retain their durable identities.

Changed runtime and launcher files: `backend/ordering.js`, `backend/payments.js`, `backend/outbox.js` (new), `backend/security-realtime.js`, `backend/scripts/run-tests.cjs`. Changed tests: `backend/test/baseline.test.cjs`, `backend/test/deferred-integrity.test.cjs` (new), `backend/test/ordering.test.cjs`, `backend/test/socket-security.test.cjs`, `backend/test/write-suspension-audit.test.cjs`. Updated evidence and inventories: `docs/B1_SYSTEMATIC_REMEDIATION.md`, `docs/route-event-inventory.json`, `P0_ROUTE_EVENT_INVENTORY.md`. The existing local `firestore.indexes.json` still matches its original supplied SHA-256. The eight candidate artifact hashes were rechecked unchanged after integration.

Separate release work remains for historical credential rotation/revocation evidence, QA-001 through QA-005, history-reader load measurements, admin bundle size, known TypeScript debt, supported deployment runtimes, TLS/proxy, IAM, indexes and tested backup/restore. These regressions exercise disposable local state. They do not certify production data or infrastructure.


### Verification resumed, 2 December 2026

The 158 verification inputs still match the final 51/51 baseline fingerprint. The interrupted focus-stable.log ends during notification deletion without a terminal summary or exit. No Node or Java test process remains. The existing browser processes were left alone. Reuse backend syntax, units, frontend units, type baseline, build and inventory evidence. Run the focused selection, two fresh complete Firestore suites and guarded Chrome sequentially. Save each exit and summary before advancing.
- Git whitespace rechecked with the repository's Windows CR-at-EOL convention. Tracked, staged, 42 untracked paths passed, exit 0. A plain diff check had reported CR line endings as whitespace. No source lines were rewritten. All eight supplied candidate output hashes still match.
- **Focused Firestore** — ℹ tests 310, ℹ pass 310, ℹ fail 0, ℹ cancelled 0, ℹ skipped 0. Exit 0. Log: resume-focus.log.
- Fingerprint verified after Focused Firestore. Matching 158 inputs 9a51c9c78cca735cda2d3b15bd582f88f89e68295235af6760bb9ab4359f3fb3.
- **Full Firestore 1** — ℹ tests 367, ℹ pass 367, ℹ fail 0, ℹ cancelled 0, ℹ skipped 0. Exit 0. Log: resume-full-1.log.
- Fingerprint verified after Full Firestore 1. Matching 158 inputs 9a51c9c78cca735cda2d3b15bd582f88f89e68295235af6760bb9ab4359f3fb3.
- **Full Firestore 2** — ℹ tests 367, ℹ pass 367, ℹ fail 0, ℹ cancelled 0, ℹ skipped 0. Exit 0. Log: resume-full-2.log.
- Fingerprint verified after Full Firestore 2. Matching 158 inputs 9a51c9c78cca735cda2d3b15bd582f88f89e68295235af6760bb9ab4359f3fb3.
- **Guarded Chrome** — ℹ tests 42, ℹ pass 42, ℹ fail 0, ℹ cancelled 0, ℹ skipped 0. Exit 0. Log: resume-chrome.log.

### Final consolidated verification outcome

Focused integration passed 310/310. The two complete Firestore runs each passed 367/367 on fresh disposable emulators, followed sequentially by guarded Chrome 42/42. For each of these four runs the process exited 0 with zero failures, skips or cancellations. All 158 verification inputs matched before focused integration, after each Firestore suite and after Chrome. Final SHA-256 manifest digest: `9a51c9c78cca735cda2d3b15bd582f88f89e68295235af6760bb9ab4359f3fb3`. Backend 51/51, frontend 30/30, syntax, TypeScript baseline, five-entry build and canonical inventory passed on their recorded inputs. The earlier interrupted log was retained. Chrome was launched after explicit confirmation of the second emulator's exit and shutdown.

The tenant-scoped review, notice history, competing worker, legacy queue, original-order and physical-history assertions passed. No application or test edits were necessary during this final resumption. The repository change during resumption is this checkpoint. Both original integrity findings are ready for independent reassessment. Production release items remain as recorded above.

READY FOR INDEPENDENT B1 RE-ACCEPTANCE

### Candidate V3 integration, 2 December 2026

Recovered the December 2 audit and candidate comparison. All 11 original input hashes and 11 reference output hashes matched. The compatibility check (`git apply --check`) exited 0. None of the 11 local files contained partial V3 changes. Candidate logs used Node 22 and supplied no emulator or Chrome results. Local verification uses Node 26.13.1 and Java 21.0.13. Evidence directory: `backend/node_modules/.cache/reztro-b1-v3-20261202`.
- backend-v3 — exit 0. ℹ tests 55, ℹ pass 55, ℹ fail 0, ℹ cancelled 0, ℹ skipped 0. Log: backend-v3.log.
- frontend-v3 — exit 0. ℹ tests 33, ℹ pass 33, ℹ fail 0, ℹ cancelled 0, ℹ skipped 0. Log: frontend-v3.log.
- backend-scoped-review — exit 0. ℹ tests 55, ℹ pass 55, ℹ fail 0, ℹ cancelled 0, ℹ skipped 0. Log: backend-scoped-review.log.
- Selected the V3 order replay, client recovery, complete bill, recipient projection and permanent regression hunks. Extended the socket case to assert confirmed amount, both order IDs, and review access by tenant. Initial integrated fingerprint: 159 inputs de14b2c9befafa0e64a88d803acaab65d59c474d7caefe82601ebcf39a6cf03d. The existing orders index covers the two equality predicates on restaurantId and sessionId. All membership reads use the consumer's Firestore transaction, bounded at 121 documents including the overflow sentinel and adjustments.
- Operator handling: for an uncertain submission keep the original tab and identity, reauthenticate if appropriate and retry the saved command only while authorized for the same physical table and active sitting. For a closed sitting, lost assignment or contradictory history, a currently authorized supervisor checks the recorded order, sitting and command evidence before considering further service. Preserve the original command and history. Re-entry from a new tab or replacement command is unsafe while the outcome is unresolved. Terminal cases require manual reconciliation. Browser storage remains tab-scoped.
- focus-lifecycle — exit 0. ℹ tests 140, ℹ pass 140, ℹ fail 0, ℹ cancelled 0, ℹ skipped 0. Log: focus-lifecycle.log.
- baseline-final — exit 0. ℹ tests 55, ℹ pass 55, ℹ fail 0, ℹ cancelled 0, ℹ skipped 0. Log: baseline-final.log.
- frontend-final — exit 0. ℹ tests 33, ℹ pass 33, ℹ fail 0, ℹ cancelled 0, ℹ skipped 0. Log: frontend-final.log.
- syntax-final — exit 0. Backend syntax passed (no application execution).. Log: syntax-final.log.
- Restored the original LF line endings in the 11 integrated files after Git applied the reviewed hunks with Windows line endings. No logic changed. The focused 140/140 run used identical source text. Final full-suite input fingerprint: 159 inputs 68cfae685c431d22bb3ab4192384ad5328abddb34993f46d2fe0f2deddb50d88.
- audit-pairs — exit 0. ℹ tests 4, ℹ pass 4, ℹ fail 0, ℹ cancelled 0, ℹ skipped 0. Log: audit-pairs.log.
- typescript — exit 0. Known-debt baseline matched: 36 existing unused-declaration diagnostics. Raw typecheck is NOT clean; no new diagnostics allowed.. Log: typescript.log.
- inventory — exit 0. Inventory: 130 active registrations, 128 unique; 13 dormant; 11 commands; 24 event names. Log: inventory.log.
- build — exit 0. Verified all five production HTML entries and their local asset references.. Log: build.log.

#### V3 changes and verified contracts

| Files | Change |
|---|---|
| `backend/ordering.js`, `backend/security-policy.js` | Current principal, tenant, sitting, physical table and assignment are checked before reading the receipt. Exact reciprocal command and order proof recovers the original result. Admission checks the display-label hint only when no receipt exists. |
| `frontend/src/utils/apiFetch.ts` | The scoped uncertain command keeps its ID and original semantic request across reload and recovery denial. Only its display-label hint can refresh. Definitive first-submission validation errors retain the prior retry contract. |
| `backend/payments.js`, `backend/security-realtime.js` | Canonical proof compares the exact set of paid food-order IDs with the header in one transaction snapshot. A valid adjustment is retained and excluded from food-order membership. An overflow, missing order, extra food row or contradictory owned row fails closed. All receipt and deferred/recipient projections consume that proof. The stored header order is preserved. |
| `backend/test/baseline.test.cjs`, `backend/test/deferred-integrity.test.cjs`, `frontend/test/security-transport.test.cjs` | Permanent unit coverage for the 120-row boundary and overflow, truncated and coherent bills, adjustments, and command identity across recovery denial. |
| `backend/test/ordering.test.cjs`, `backend/test/socket-security.test.cjs`, `backend/test/frontend-security.test.cjs` | Guarded HTTP authorization, actual realtime recipient queues and the production-entry staff browser workflow. The socket case additionally checks the payload and authorized/foreign-tenant review outcomes. |
| `docs/B1_SYSTEMATIC_REMEDIATION.md` | Resumable integration and verification checkpoints. |

Ten of the 11 final local source/test hashes equal V3 outputs byte for byte. The remaining file is the strengthened socket regression. The original December 2 audit probe file also matched its recorded hash and ran unchanged. Its control and rename cases now both return the original ID, one receipt, one order and 1,000 paise. With the truncated two-order header, guest/cashier confirmations and deferred publication are all withheld; the outbox requires review. Coherent two-order evidence still succeeds at 1,600 paise. The audit probe uses an in-memory store; the separate focused lifecycle suite exercised live disposable Firestore, HTTP and Socket.IO.

- All 158 inputs from the prior independent audit were accounted for. Exactly the 11 named source and test files changed. The dated independent report is an additional verification input. All V2 (8/8) and V3 (11/11) reference output hashes matched their respective manifests.
- Full guarded Firestore run 1: recovered the completed log and launcher exit file after interruption. 368 passed, 0 failed, 0 skipped, 0 cancelled, exit 0. The emulator shut down. Evidence: full-1.log and full-1.exit.
- after-full-1 — 159 inputs 68cfae685c431d22bb3ab4192384ad5328abddb34993f46d2fe0f2deddb50d88, matches final-before-full. Exit 0.
- Git CRLF-aware whitespace check passed for tracked and staged changes and all 43 nonignored untracked files, exit 0. The original 56 modified and 43 untracked paths remain present.
- full-2 — exit 0. ℹ tests 368, ℹ pass 368, ℹ fail 0, ℹ cancelled 0, ℹ skipped 0. Log: full-2.log.
- after-full-2 — 159 inputs 68cfae685c431d22bb3ab4192384ad5328abddb34993f46d2fe0f2deddb50d88, matches final-before-full. Exit 0.
- chrome — exit 0. ℹ tests 42, ℹ pass 42, ℹ fail 0, ℹ cancelled 0, ℹ skipped 0. Log: chrome.log.
- after-chrome — 159 inputs 68cfae685c431d22bb3ab4192384ad5328abddb34993f46d2fe0f2deddb50d88, matches final-before-full. Exit 0.

#### V3 final verification outcome

The real staff browser committed the order under Recovery B, lost its HTTP acknowledgement, reloaded after the second rename to Recovery C, and received the original result with the same command. The final persisted staff order count was one, linked command receipt count was one and original subtotal was 1,000 paise. The separate HTTP regression denied an obsolete label on new admission and denied replay after assignment revocation.

Backend syntax and baseline (55/55), unchanged December 2 correctness probes (4/4), focused lifecycle (140/140), fresh full Firestore runs (368/368 each), frontend units (33/33) and complete Chrome (42/42) all exited 0. Every counted suite recorded zero failed, skipped or cancelled. Chrome ran after both full Firestore processes exited. The TypeScript baseline had 36 existing diagnostics and zero new. The five production entries and their local assets passed. The inventory recorded 130 active registrations, 128 unique routes, 13 dormant registrations, 11 commands and 24 events. All 159 verification input hashes matched across both complete Firestore runs and Chrome: `68cfae685c431d22bb3ab4192384ad5328abddb34993f46d2fe0f2deddb50d88`.

Terminal order outcomes can require authorized manual review. Payment proof has a bounded read cost of up to 121 sitting rows per validation. D05 remains the staff-verified external full bill. D06 remains pending. Credential rotation/revocation evidence, QA-001 through QA-005, history-reader scale, admin bundle size, TypeScript debt and deployment qualification remain production gates. Independent B1 re-acceptance is the next decision.

READY FOR INDEPENDENT B1 RE-ACCEPTANCE
