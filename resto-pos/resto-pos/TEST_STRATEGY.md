# Reztro Test Strategy

## 4A-ACCESS verification

Verify ten-employee selection, multi-department and restricted functions, safe linkage, tenant and manager boundaries, password reset, activation, stale HTTP and Socket.IO authorization, and historical and unaffected entitlement retention. Exercise Admin actions and actual Staff and Kitchen sign-in and own-profile panels in guarded Chrome. Run targeted checks before complete five-application regressions and require independent acceptance before 4B.

## Continuous verification and milestone gates

The owner-approved 11-step plan requires continuous testing throughout development. Step 7 cross-application integration QA, Step 8 order-to-invoice-to-payment acceptance and Step 11 final qualification add system-wide gates. [Approved roadmap](ENGINEERING_ROADMAP.md#owner-approved-11-step-roadmap) · [Engineering standards](IMPLEMENTATION_GUARDRAILS.md#permanent-engineering-standards)

- For critical business rules, reproduce a failing case first wherever practical. Run relevant units immediately after each bounded change. Use actual authenticated browser and API workflows, guarded disposable data, and real Socket.IO when validating interconnected behavior. Inspect committed records and side effects as well as client results.
- At each milestone, run applicable complete regressions and verify isolation, authorization at commit, tenant scope, transaction and command replay, restart recovery, historical data preservation and performance on affected paths. Record evidence for independent acceptance before progression. Add these checks to CI/CD progressively.
- Use a formally scoped OWASP ASVS Level 2 verification target, dependency and vulnerability scans, and professional human security review before commercial release. Track applicability and actual findings. Qualification and compliance claims depend on evidence and applicable review.
- Save a checkpoint for each completed suite with the exact command, environment, source manifest, output and exit status. For guarded suites, keep them sequential and record process shutdown. On resume, inspect processes and existing evidence before starting incomplete work.

Step 11 covers at least five days. Day 1 verifies applications, features and UI/UX. Day 2 verifies interconnected workflows. Day 3 verifies authorization, security and financial integrity. Day 4 verifies offline, synchronization and integrations. Day 5 verifies performance, concurrency, physical devices and release qualification. Extend the cycle for unresolved defects and revalidate Step 9 after Step 10. Controlled pilot and commercial release follow separate approval gates.

The test IDs and dated results below retain their historical scope and numbering.

## PLATFORM-01C-A controls verification — 2026-10-09

Reuse the complete disposable emulator and actual Chrome harnesses. The accepted114-test precondition passed before integration. The interrupted expanded run returned exit1 after sitting/socket timeouts; all new control assertions passed but this was not accepted as a full pass. The subsequent125/125 run passed with unchanged sitting/socket test deadlines. Final compatibility-reviewed emulator125/125 and actual Chrome28/28 both passed with exit0; exact evidence is in PLATFORM_01_ACCEPTANCE_MATRIX.md. Read-only macOS power logs confirm the interrupted run spanned a1709-second host sleep.

New real HTTP/Firestore assertions cover read-only previews, server roles/CSRF/Origin, strict typed fields, all-route restaurant/guest denial, duplicate and distinct-command races, stale versions, lost real response/restart, immutable initial agreement and amendment history, effective scheduling/lifecycle, separate currency groups and unchanged bookings, feature denial/revocation, current socket audience, invalid/revoked platform identity and audit-collision rollback. No mocked authentication response is used. A deterministic DB write barrier demonstrates the admitted legacy-write suspension residual; this is evidence of a documented limitation, not its elimination.

All prior frontend tests,37-diagnostic baseline,five-entry builds and real Chrome workflows remain required. Route change is five protected endpoints only;11 socket commands/24 events remain. Compare to the pre01C-A hash manifest rather than Git HEAD to preserve earlier uncommitted accepted work. No production or backend/test.js execution.


## PLATFORM-01B verification — 2026-10-09

The final requirement-level evidence and commands are in [PLATFORM_01_ACCEPTANCE_MATRIX.md](PLATFORM_01_ACCEPTANCE_MATRIX.md). Extend existing platform and Chrome suites; no duplicate test harness, mocked authorization or production connection. The accepted107-test baseline was rerun before implementation. New platform regressions cover12 distinct concurrent approval command IDs, passwordless pending identities, protected/recoverable/rotated/expired activation links, one-use races, suspension, safe same-ID setup, bounded client search/pagination, safe user/history projections and independent SaaS normalization/POS-decoy assertions.

History regression must include the preapproval clientId event and later restaurantId suspension/reactivation/setup events, verify chronological pagination without duplicates, and deny a different client's cursor. Literal JavaScript/JSON escaping checks and backend syntax confirm row.exists/row.data()/__name__ are unescaped valid code/index names.

The actual Chrome harness now builds five entries with environment loading disabled and local test API constants, uses isolated contexts and blocks off-origin HTTP/WebSockets. It exercises the existing restaurant flows plus Company Portal login, empty dashboard, Add Client, approval, activation, owner setup/ID preservation, nested tabs, search/filters/pagination, all revenue ranges, owner denial, network recovery and platform revocation. Responsive viewport widths1440/1024/390/430 assert no page-level overflow; screenshots are local temporary artifacts. Browser test ports and actual Firestore use only the explicit disposable project. Production IAM/index enforcement, HTTPS/proxy, load and physical Safari/mobile testing remain unverified.

## PLATFORM-01A evidence — 2026-10-08

[PLATFORM_01_ACCEPTANCE_MATRIX.md](PLATFORM_01_ACCEPTANCE_MATRIX.md) maps every brief section and all28 required tests. Actual full Firestore suite107/107 includes all89 preserved security/lifecycle/ordering checks and17 platform subtests+parent. Coverage includes stdin first-admin bootstrap, cookie/role separation, every platform management route denied to restaurant roles/guest/unauthenticated callers, CSRF/Origin, bounded drafts,12 concurrent approvals, different command IDs, conflicting input, cancelled real approval response body and factory restart, login collisions, generated-ID rename, owner setup/employee inheritance, subscription/POS separation, deferred gates, data-preserving suspension/reactivation and actual socket disconnect/reconnect, safe audits and revocation/expiry.

Backend baseline13 and syntax pass. Frontend23/type37 known/no new, all four builds and HTTP100/98/socket11/24 pass; existing actual Chrome20/20 also passes (isolated contexts, real APIs/sockets); exact result is in the tracker. No platform UI was created or claimed tested. Run existing guarded npm commands with FIRESTORE_EMULATOR_HOST=127.0.0.1:8086 and the restored Java21 PATH while the user's separate dev emulator owns8085. Temporary emulator config preserves project/rules/indexes and never changes firebase.json or kills/reuses the dev process. Tests still require demo-reztro-* plus loopback and reject credentials/cloud fallback.

The expanded fixture initially exhausted the shared localhost login quota for a later independent socket suite. Restore only the fixture's added IP-counter state in teardown; production rate enforcement remains unchanged and its accepted denial/expiry tests still run. SetupStatus profile tampering now fails400 before a database empty-update500. Recovered107/107 evidence follows both fixes, with an additional full107/107 after stronger response-loss and feature-gate assertions. Exact commands/logs and deployment limitations are recorded in the tracker.

## Implemented P0-03B evidence — 2026-10-08

[Slice B tracker](P0_03_ACCEPTANCE_MATRIX.md) contains exact commands,18 verified requirements and changed-file inventory. Backend syntax/baseline13, disposable emulator89 (all68 predecessor tests+18 order subtests/parent+2 real worker/connectivity tests), frontend23, known type baseline37/no new, four builds, actual Chrome20 including parent, inventory90/88 and11/24, CRLF-aware whitespace PASS.

New actual database tests cover two HTTP submissions,12 concurrent retries, semantic conflict/scoped identity, distinct legitimate orders, trusted snapshots/tampering/menu edits/unavailability, four order-close/expiry/rotation races, current guest revocation/staff assignment, factory restart and leased delivery recovery. Assertions inspect durable records/revisions. Run emulator suites sequentially against one shared emulator; explicit within-suite races remain concurrent. This avoids an observed6-second socket deadline failure due to competing suites without changing payment/security behavior.

Chrome tests abort real responses only after committed orders, reload customer/staff UI, verify same command and HTTP200 replay without duplicate records, and preserve all security/sitting/KDS/receipt regressions. Duplicate admin notification replay after read cannot inflate unread badge. Last frontend change was followed by another full browser20, frontend23/type37/build/syntax/inventory check. Emulator89 applies to unchanged final backend sources. Real absent-port ECONNREFUSED and actual SDK worker-query recovery pass; synthetic SDK14 is logging-unit coverage, not a claimed production/original exception.

Use the existing guarded scripts, temporary Java21 PATH and loopback demo project recorded in the tracker. Never run backend/test.js, access production or run the dev/test/browser emulators concurrently on8085. Deployment/index/load, physical browser coverage and final financial/KDS acceptance remain future gates.

## Implemented P0-03A evidence — 2026-10-08

[The slice A tracker](P0_03_ACCEPTANCE_MATRIX.md) records exact commands, current 23-file inventory and limitations. Final evidence: backend syntax and 12 baseline tests; 68 actual disposable Firestore tests (46 preserved P0-02 plus 21 lifecycle subtests and parent); 21 frontend tests; known baseline 37 TypeScript diagnostics with none new; four production entries; 20 actual Chrome browser tests including parent; HTTP/socket inventory90/88, 11/24 and CRLF-aware whitespace pass.

The lifecycle suite uses explicit start barriers and asserts durable valid serializable outcomes for simultaneous QR/staff joins, independent tables, duplicate enrollment/registration/close, close/order and expiry/order races, participant/closure revision ordering, stable rename/history, same-name physical table isolation, guest/tenant scope, force audit, rotation retries, tombstone deletion and legacy ambiguity. It also stops/recreates the backend factory over the same emulator to test snapshot/session recovery. No OS-crash or full offline claim.

Browser regressions use real built entries, isolated Chrome and guarded local requests. Added refresh, ordinary close/stale/new sitting, renamed active ordering/floor history separation, force-close/rotation/audit and new-QR cases pass. The scan helper waits for actual registration completion, not menu visibility behind an overlay. No authentication/security mocks or weakened policies.

Use the existing npm commands documented in the tracker. Java 21.0.12.1 is temporarily restored under `/private/tmp/reztro-java21-zulu`; restore its exact PATH or another validated21+ runtime before repeating. Project stays demo-reztro-test on127.0.0.1:8085. Never run emulator and browser launchers concurrently or backend/test.js. Production indexes/load/migration, physical supported browsers and later financial acceptance remain separate gates.

## Implemented P0-02 evidence — 2026-10-07

This checkpoint supersedes historical statements below about unimplemented security/browser tests. T01–T03 security and the security portions of T04/T17/T21/T22 now have actual tests; later financial/concurrency/recovery specifications remain future acceptance work.

Run `npm --prefix backend run check:syntax`, `npm --prefix backend test` (12/12), `npm --prefix backend run test:emulator` (46/46), `python3 scripts/route-inventory.py --check` (HTTP and socket), `npm --prefix frontend test` (20/20), `npm --prefix frontend run typecheck:baseline` (37 known diagnostics only), `npm --prefix frontend run build:verify` (all four entries), and `npm --prefix backend run test:browser` (16/16 including parent). Emulator/browser require Java21+ (the temporary runtime was removed by the environment refresh and must be restored for a new run); the previously used PATH, actual recorded results and replay prerequisites are in the F-COMMANDS section of [P0_02_ACCEPTANCE_MATRIX.md](P0_02_ACCEPTANCE_MATRIX.md). Do not run those two emulator launchers concurrently or execute backend/test.js.

The harness starts actual Firestore at loopback:8085 under demo-reztro-test. Missing emulator/project, cloud credentials/targets, disabled TLS and production .env/credential reads fail closed. Browser tests use actual four-entry Vite output with env-file loading disabled and explicit test origin; isolated Chrome contexts block external HTTP/WebSocket requests. Backend safeguards remain NODE_ENV=test. No production/provider data is used.

Coverage includes controlled CLI/service reset and history preservation, scrypt/session/cookie/CSRF/rate expiry, every protected/deferred HTTP registration, secondary tenant/session/menu/staff ownership, recipe/bill/display-role regressions, manager/helper/cleaner/assignment expiry, all socket command/event families and non-delivery, revocation/reconnect, real four-interface ordering/preparation/notifications/receipt, QR rotation reason/audit and staff force-close, and actual-browser receipt-title injection. Negative socket assertions use queue barriers. The final receipt regression executes the actual builder, not a copied implementation.

A failed new force-close browser fixture used non-active Pending status; changing its synthetic status to existing New fixed the harness. Red security reproductions preceded the receipt/QR fixes. The final suites pass. Physical Safari/iPhone, LAN, production TLS/proxy, multi-instance/load/provider and TTL/retention deployment are not certified; outbox/replay and financial idempotency remain later scope. Whitespace checks include tracked CRLF-aware git diff and untracked source checks. All results/limitations and 422 original requirement dispositions are recorded in the acceptance matrix.

Phase 0.6 update (2026-09-19): the owner approved the V1 defaults recorded in [DECISION_REGISTER.md](DECISION_REGISTER.md), with D06 engineering principles approved but exact tax/billing fixtures pending. ONLY P0-01 is authorized. Remaining operational details may be finalized as delegated before related tests/pilot acceptance. Preserve all deferred capabilities using [FEATURE_PRESERVATION_MATRIX.md](FEATURE_PRESERVATION_MATRIX.md); later-phase recommendations below are not implementation authorization.

Status: acceptance strategy originally proposed 2026-09-18; P0-01 baseline implemented and rechecked 2026-09-21. Later business-flow acceptance specifications remain proposed. Read with [PRODUCT_SPEC.md](PRODUCT_SPEC.md), [ENGINEERING_ROADMAP.md](ENGINEERING_ROADMAP.md), [ARCHITECTURE_DECISIONS.md](ARCHITECTURE_DECISIONS.md), and [CODEBASE_CONTEXT.md](CODEBASE_CONTEXT.md).

## Baseline and purpose

At the original Phase-0 review the repository had no automated regression suite. The existing baseline now supplies 11 backend safety/import tests and 7 frontend origin/case/LAN tests, all rerun successfully on 2026-09-21. The disposable Firestore emulator test passed during the earlier P0-01 verification and was not rerun during this documentation review. Raw typecheck still has 37 known unused diagnostics. See P0_BASELINE_RUNBOOK.md for executable commands and P0_01_COMPLETION_REPORT.md for limits. T01–T26 below remain acceptance specifications, not claims of implemented business-flow coverage. `backend/test.js` writes to live Firestore and is **not** a test harness. The original backend test script failed with “no test specified”; it now runs only the safe baseline harness. Prior read-only analysis found 37 TypeScript unused-declaration diagnostics and a build blocked by a Windows esbuild binary on macOS. Node syntax checks passed, but do not establish functional correctness. P0-01 repaired the staff build entry and kitchen CSS casing; the four-entry build and case tests now pass.

Two isolated probes found meaningful regression seeds: checkout 1040 versus receipt 1150 for the same sample inputs, and inventory deduction 0.101 kg instead of 1.1 kg for 100 g + 1 kg. The first is a consistency defect; the correct tax total still depends on approved policy D06. Do not turn an existing wrong formula into an expected result merely to make tests pass.

The aim is to prove business invariants across the entire vertical slice, including denied actions, concurrency, unknown outcomes and recovery. A successful component render or happy-path API response is insufficient.

## Isolation, fixtures and test layers

### Safe environments

- Unit tests run pure calculation/transition functions with injected dependencies and deterministic clocks/IDs.
- API/service integration tests use a Firestore emulator and disposable seeded project/namespace. Assert emulator host and an explicit test project before initialization; refuse production project IDs and service-account credentials. Import application factories without starting live timers/listeners or production Firebase initialization.
- Use a local HTTP/Socket.IO server against the same emulator for authorization, transaction and reconnect tests. Fake Cloudinary, Google and payment providers until dedicated sandbox contract tests are authorized.
- Planned browser E2E uses four real production entry pages against the disposable backend. A browser automation runner such as Playwright remains a proposed choice for a separately authorized slice. P0-01 uses the existing toolchain and Node test runner; it does not supply full business-flow browser coverage.
- Staging uses separate credentials/data and verifies real deployment IAM/rules, indexes, HTTPS/proxy, browser origins and backup/restore behavior. Emulator success alone does not prove deployed infrastructure is correct.
- Never run `backend/test.js`, `findBadMenuItems.js`, or `server.js` with live credentials as a harmless verification step. The existing `update-ip.cjs` helper now only previews LAN configuration without rewriting files. No production reads/writes are needed for ordinary regression tests.

### Standard fixtures

Seed tenants A and B, each with owner, manager, floor worker, kitchen worker, inactive worker and a user whose membership can be revoked. Include two tables with identical display names across tenants, duplicate item/ingredient names with different IDs, two current sessions plus a closed prior sitting, two guest participants and an anonymous walk-in. Include a QR generation that has been rotated.

Catalog fixtures cover zero/positive prices where allowed, unavailable/deleted items, quantity bounds, duplicate line names, string-price legacy records and a price revision. Billing fixtures use owner-approved policy versions, zero tax, inclusive/exclusive cases, service-charge variants, discounts, extras and rounding boundaries. Inventory uses g/kg and ml/l, missing/ambiguous ingredients and recipe revisions. Loyalty/promos use expiring points, competing redemptions, mixed participants, item scope and overlapping time windows.

Every financial fixture has independent expected values reviewed from D06 examples; never compute expected totals by invoking the same calculator under test. Use controlled server and restaurant clocks, including business-day boundaries. Retain sanitized legacy migration fixtures and malformed records. Never copy real credentials or customer data into fixtures.

### Evidence required

Unit tests prove calculations/transitions; emulator integration tests prove durable invariants and tenant relationships; browser tests prove dependent interfaces and failure UX. Concurrency tests use barriers to align competing eligibility reads/commands, not arbitrary sleeps. Fault injection uses named boundaries before/after commits and external sends. Query final durable state, not only response codes.

For each implemented roadmap item attach: approved policy version, relevant test IDs, command/run instructions, environment, pass/fail output, migration/rollback evidence if applicable, and any explicitly unsupported behavior. Screenshots are supplementary; they do not prove a payment was recorded once.

## Acceptance catalog

“Pilot” below means mandatory for the enabled narrow pilot. “Conditional” means mandatory before enabling that module, not an optional quality check. “Later” marks explicitly deferred architecture. Tests that disable unsafe features are themselves mandatory for the pilot.

### T01 — Authentication, expiry and revocation (Pilot; P0-02)

Exercise valid and invalid admin/staff credentials, controlled provisioning/reset, inactive membership, expiry, logout, replayed old session and revoked membership. Tamper localStorage restaurant/profile/role and attempt direct requests. Assert no access is granted from client state, errors do not disclose account secrets, and plaintext credentials are no longer compared/stored after migration.

Verify secure cookie/session configuration, CSRF rejection, exact origin handling and rate limits. Authenticate all four apps, then revoke the user and confirm HTTP and existing sockets lose privileges. Closed legacy phone/token routes must not bypass the new mechanism. If Google is enabled, wrong issuer/audience/expiry/unverified/linking cases fail; if deferred, its insecure route is disabled.

### T02 — Tenant isolation and ownership (Pilot; every exposed slice)

For every active route/event, authenticate as tenant A and substitute tenant B in path, body, query, document ID, nested order IDs, menu IDs, table/session IDs and socket room requests. Include body spreads attempting to overwrite `restaurantId`. Assert no B data is returned, mutated, emitted or included in error detail; verify B's stored state is unchanged.

Repeat against ID-based mutations, uploads, exports, notifications, inventory, rewards, staff and disabled features. Seed shared display names and test stable-ID scoping. Record every route/event in the coverage matrix; a few representative endpoints are not enough to prove default-deny coverage.

### T03 — Capability and assignment authorization (Pilot; conditional modules when enabled)

For each approved D02 matrix cell, test allowed and denied action. Customer cannot settle or mark ready; kitchen cannot grant roles/export customer contacts; staff cannot self-upgrade or act outside approved assignment scope; manager actions require their actual capability. Inactive/helper-expired assignments cannot preserve privilege. Tampering saved profile or passing a foreign staff ID has no effect.

Verify manager-only adjustments require reason and actor identity; grant/revoke itself is authorized/audited. UI hiding is checked for usability but server denial is the security assertion.

### T04 — QR access and customer ordering entry (Pilot; P0-02/03)

Scan valid, unknown, rotated and malformed QR links; exercise approved legacy-link migration behavior. Public discovery returns only allowed menu/table metadata, never staff/guest contacts or all QR tokens. Participant capability can read/order only for its permitted session; session ID and phone alone cannot authorize.

Restore stale carts with changed prices, removed items and closed sessions. Assert actionable refresh/review, preserved valid input and no unhandled crash. Customer logout must not clear staff/admin state on the same origin. Media failure must not block ordinary menu/order use.

### T05 — Atomic table/session lifecycle (Pilot; P0-03)

Launch two or more joins simultaneously against a table without an active session. Assert one canonical open session and a correct table pointer; all successful participants refer to it. Retry joins and register the first participant concurrently; host/participant outcome follows approved policy without duplicate memberships.

Test close versus new order, stale participant after close, next sitting, empty expiry, QR rotation, table rename/delete and attempted unpaid force-close. No order/discount/payment crosses sitting boundaries. Test checkout-lock crash/expiry and authorized recovery; a dead client must not lock a table forever.

### T06 — Multiple customers and shared session concurrency (Pilot; P0-03/04/05)

Two guest browser contexts plus staff order concurrently. Assert unique accepted orders with one session, complete shared bill and no duplicate on retry. Simultaneously request checkout and submit another order: either the new order invalidates the quote or is rejected by the approved lock policy, never silently omitted from settlement.

Verify participant identity redaction, different prices for historical lines of the same menu item, and no cart/bill contamination between tabs/tables. Test the agreed maximum active bill size and a session exceeding it: complete correct behavior within support, explicit safe failure beyond it, never truncation.

Test D05/D08's approved relationship between settlement/session closure and unfinished kitchen work. Either checkout is blocked at the approved stage or remaining preparation stays visible and actionable after payment; closing guest access must never silently drop an accepted kitchen obligation.

### T07 — Authoritative order lifecycle (Pilot; P0-03)

Submit forged prices/totals/discounts, nonfinite numbers, negative/zero/oversized quantities, foreign/unavailable items, missing/closed session and stale revision. Assert server-computed accepted prices or explicit rejection, never caller authority. Staff join failure prevents order creation.

Replay identical command; resend same key with changed payload; send two distinct commands intentionally. Expect one order for replay, conflict for key reuse, and two for genuinely distinct valid orders. Test permitted/forbidden preparation transitions and ensure general status PATCH cannot settle. Exclude legacy `Redeemed` records from food queues/counts.

### T08 — Kitchen/KOT completeness (Pilot; P0-03/P1-01)

Accept/start/ready approved lines and quantities, including identical names on separate lines. Assert consistent kitchen, staff and customer views by revision. Duplicate/out-of-order events cannot rewind state or create another ticket. Payment does not imply food preparation.

Drop a new-order event, reconnect KDS and verify authoritative refetch restores the order. Restart with unacknowledged orders present. If automatic preparation remains, restart before due time and prove durable execution; otherwise assert no hidden auto-timer advances food. Test print failure/reprint labeling if printing is in D01 scope; sound alone is never the acceptance oracle.

### T09 — Billing integrity and immutable snapshots (Pilot; P0-04)

Calculate complete session bills from accepted line snapshots, not current menu prices or capped unordered lists. Change menu/tax/config after quote and after payment. Assert stale quote conflict before settlement, unchanged final receipt afterward and agreed future applicability.

Compare every displayed amount in menu, staff, PaymentModal, InvoicePreview, print/PDF where supported, and report export to the same snapshot. Test discount bounds, free/zero items if permitted, large bills, malformed legacy prices, concurrent quote updates and random display-number collision. Invoice references follow approved uniqueness/numbering policy.

### T10 — GST, service charges and rounding (Pilot; P0-04)

Build a table of independently approved expected outputs for: zero GST preserved; inclusive and exclusive modes; service on/off and allowed rates; approved discount order; extra packing/delivery applicability; mixed eligible/ineligible lines where supported; fractional-rate/quantity rounding; zero payable and maximum discount; configuration edits.

Assert line components, taxable bases, tax/charge totals, rounding adjustment and payable minor units, not just grand total. Include the previous 1000/100/5%/10% disagreement as a parity regression using the D06-approved result. Unsupported tax/mixed-rate policies must reject or be unavailable rather than compute a plausible number.

### T11 — Payments, duplicates and atomic settlement (Pilot; P0-05)

Submit a customer cash/UPI claim; verify only a pending request exists until authorized verification. Opening a UPI URL does not confirm payment. Test wrong amount/method/bill revision, mixed-session/tenant orders, partial tender when unsupported, and already-settled bill.

Run concurrent confirmations with the same command key, then different keys for the same bill, then through legacy HTTP/socket paths. Assert one confirmed full settlement, one immutable final snapshot, correct session closure, one audit business effect and stable returned result. Closed legacy paths cannot mutate Paid or invoke engines. Different-key conflict should expose the authorized existing payment reference, not create another receipt.

Inject failure before transaction commit, after commit before response, after commit before event delivery, and during dispatcher acknowledgement. Query authoritative state and retry: no partial financial writes, no duplicate collection, recoverable outbox and correct command lookup. With inventory/loyalty disabled, assert zero engine effects despite legacy inputs; when enabled, effects are each idempotent and any pending state is visible.

### T12 — Inventory movements and unit conversion (Conditional; P1-04)

Assert 100 g + 1 kg deducts 1.1 kg and equivalent ml/l cases; reject incompatible units. Test stable ingredient IDs with duplicate/renamed names, old recipe snapshots after edits, missing ingredients, quantity scaling and approved insufficient-stock handling.

Race two inward receipts and concurrent consumption. Assert sum of movements equals balance delta, each movement has a unique source, retry cannot rededuct and inward/log commit together. Inject failure before/after effect commit. Validate waste/cooked cancellation/refund treatment independently; a refund does not automatically restore stock unless the approved movement policy says so.

### T13 — Cancellations, voids, refunds and corrections (Pilot minimum; extended allocations Conditional)

Use approved D07 examples for unprepared cancellation, prepared-food rejection, pre-settlement void and post-settlement correction/refund. Assert role, reason, eligible quantity/value and state transition; original paid record/receipt remains intact. Retry the command and race refunds; cumulative refunded amount cannot exceed refundable balance.

If the pilot uses external-refund reconciliation, test pending versus externally verified completion and prevent it appearing as a provider-executed refund. Reports expose unresolved corrections. If inventory/loyalty is enabled, verify approved reversal/waste/points entries exactly once. Unsupported partial/split cases must fail clearly.

### T14 — Loyalty identity, earning, expiry and concurrency (Conditional; P1-05)

Use approved recipient policy for shared table, mixed participants, payer/host distinction and anonymous walk-in. Attempt to access/redeem another identity's balance by supplying its phone. Assert identity requirements and no use of sentinel guest phone as a shared wallet.

Race redemptions against the same expiring point lots; assert no overspend and retained source breakdown. Inject eligibility-read failure: no discount/order succeeds by swallowing it. Replay settlement and assert one earning entry with original rule/expiry snapshot. Verify rule changes, expiry clock boundary, stacking, refund reversal and approved reward-item exchange. Reconcile migrated balances with explicit opening entries rather than recomputing historical points silently.

### T15 — Promotion eligibility and usage (Conditional; P1-05)

Test minimum spend, item-specific quantities, percentage bounds, time window/timezone, used identity, stacking and expiry using D11 fixtures. Race two applications and settlement retries; usage cannot exceed the approved limit. Reject client-supplied eligible totals and ignored item constraints.

Test reserved-but-abandoned quote, cancellation, failed payment and successful settlement against approved release/consume policy. Menu and staff selected bill refresh on adjustment events. Promotional adjustments do not become food-order counts or fake revenue.

### T16 — Reporting and reconciliation (Pilot basic; advanced Conditional)

Seed accepted/unpaid orders, confirmed cash/UPI, voids, refunds, discounts, taxes and failed/pending payments across a business-day boundary. Assert billed sales, collections, refund totals and outstanding balances are separately defined and reconcile to underlying snapshots/records. Drill-down/export totals must agree with displayed totals.

Verify no fabricated expense/ratings/profit claim and no `Redeemed` order inflation. Check tenant filter, sorting before pagination, timezone and supported report size. Historical anomalies appear as reconciliation exceptions, not silently adjusted revenue.

### T17 — Socket.IO reconnect and uncertain client outcomes (Pilot; P1-01)

For menu, kitchen, staff and admin: disconnect; mutate permitted state from another client; reconnect; assert reauthentication, room membership, authoritative refetch and correct revision. Exercise event arriving during snapshot fetch, old event after newer snapshot, repeated event and missed session-close/menu change.

Drop an HTTP response after successful order/settlement; reload the browser and recover by original command ID. Pending tasks are removed only on durable acknowledgement. Guest sockets never receive other tables' raw orders/contact data. Expired/revoked session cannot rejoin just because a room name is stored locally.

### T18 — Server restart and dependency failure (Pilot; P0/P1)

Terminate the test process at controlled transaction/outbox boundaries, restart against the same emulator data and verify accepted orders/pending payments remain visible. Durable work retries after restart; duplicate worker delivery has no duplicate financial/stock/reward effect. Test job lease expiry and two competing dispatchers where supported.

Simulate Firestore unavailable before commit, restored after an ambiguous timeout, media failure and notification failure. Financial audit failure prevents commit; optional notification delivery failure leaves recoverable durable work. Readiness reports dependency failure; UI does not falsely claim order/payment success. Unsupported automatic timers must not resurrect on restart.

### T19 — Offline operation and synchronization (Later; P2-02/03, mandatory if pulled into pilot)

Run a controlled outage for the D12-approved duration and topology. For single-device offline: load cached app/menu, create local session/order, progress local KOT, calculate provisional bill and capture pending payment observation. Refresh/restart browser before reconnect and assert journal/dependencies survive. Offline UPI observation never becomes provider confirmation.

Reconnect and replay the journal twice, lose acknowledgements, interrupt sync and resume. Assert one canonical effect per command, stable ID mapping and dependency ordering. Introduce changed prices/tax, closed session, revoked staff, expired device lease, depleted stock and an already-settled bill. Each conflict follows approved manager resolution; no silent financial last-write-wins or unauthorized replay.

Test storage quota/full disk behavior, cache eviction, logout with unsynced commands, local clock skew and lost device recovery. Do not report queued work as cloud-safe. For multi-device mode, additionally isolate internet while LAN works, partition LAN, restart local authority, restore cloud concurrently and test fencing/handover: one authority finalizes a bill and local KDS receives every accepted local order. Until these pass, the release may claim reconnect recovery only, not complete offline operation.

### T20 — Staff tasks, reservations and notification usability (Pilot critical tasks; booking/helpers Conditional)

Pilot: order/help/payment task persists until correct acknowledgement, visible without sound, survives reload/restart, and is available only to permitted actors. Simulate failed response and ensure task does not vanish. Exercise loading/empty/rejected/unknown states on actual devices; critical service actions work with touch and keyboard and preserve useful form input.

If enabled: race helper acceptance, end/expiry and assignment revocation; retained history remains attributable. Reservations test overlap, capacity, seating into an occupied table, cancellation/no-show and timezone boundaries. Reminder failure must not mark sent; replay sends/records according to the chosen delivery guarantee without duplicate business task creation.

### T21 — Audit, security configuration, flags and restore (Pilot)

Assert sensitive actions have immutable actor/tenant/reason/request/revision audit references; ordinary users cannot rewrite/delete audit history. Sanitize logs/errors for tokens, secrets and unnecessary contact data. Test JSON/upload limits, MIME/type validation, unsafe print labels and startup missing-secret/invalid-origin failure. Restored flags must default safe.

Exercise each deferred feature through its UI, HTTP, sockets and downstream callbacks: none may mutate merely because the UI is hidden. Disabling a flag with in-flight obligations must preserve/drain/reconcile them explicitly.

Run a staging backup and isolated restore with record counts, referenced documents, bills/payment totals, command/effect receipts, pending outbox and audit checked. Measure recovery time/data gap against approved D13 targets. Replaying pending work after restore must not duplicate effects. Document credentials/indexes/media coverage and reconciliation of transactions newer than the restored snapshot; an old data restore is not a lossless rollback.

### T22 — Frontend production build and deployed smoke (Pilot)

On a clean supported platform and case-sensitive CI filesystem: deterministic dependency install, TypeScript check and real production build. Verify `menu.html`, `kitchen.html`, `staff-dashboard.html`, `admin.html` and all referenced assets exist and load. Check CSS import casing and route/config compatibility; use platform-appropriate esbuild rather than accepting the current installation failure.

Serve the built artifacts against staging HTTPS API/WSS and exercise login, QR join, order, kitchen progress, bill, payment and receipt. No mixed-content/hardcoded port failures, missing entry chunks or secret VITE values. Include mobile/tablet viewport, refresh, denied access and console/runtime failures. Build success alone does not prove the backend or application flow.

Phase 0.7 future UX acceptance extends this coverage when its workstream is authorized: customer menu on iPhone/Android browsers; staff on mobile/tablet with desktop support; KDS on tablet/large displays; admin on desktop, tablet and mobile/iPhone. Verify essential capabilities remain accessible at every size, readable hierarchy/contrast, touch targets, keyboard/focus accessibility, responsive navigation/data/forms/dialogs, and loading/empty/error/pending/reconnect/restart states. Exercise complete ordering, staff service, kitchen and permitted payment flows; ordinary ordering must work without AR/3D. Check performance and consistent design-system patterns during P2 modernization. These are future acceptance requirements, not tests implemented or passed in this documentation phase; P0 UI work remains limited to security/correctness/recovery needs.

### T23 — Migration, bounds and concurrency endurance (Pilot bounds; extended load Later)

Dry-run migration on sanitized legacy fixtures with duplicate active sessions, missing tenant/session fields, renamed/duplicate items, string timestamps/prices and existing duplicate payments. Assert ambiguous mappings are reported and never guessed; rerun migration without duplicate changes. Compare before/after counts, financial totals and approved exceptions. Verify rollback-compatible readers or documented forward repair.

Use the D01 restaurant envelope for simultaneous guests, tables, KDS devices and peak order/bill size. Measure acceptance/settlement latency, error rate, transaction contention and outbox age; owner/engineering approve numerical service targets before calling the load test a pass. Exceed configured bounds and assert explicit safe rejection, not partial billing. Longer soak and multi-instance load follow at P2/P3.

### T24 — External provider contracts (Later; P3-01)

Use sandbox/captured approved fixtures for exact raw-body signature, invalid signature/tenant/provider reference, duplicate webhook, out-of-order status, callback timeout and amount/currency mismatch. Test worker retry, queue outage, stable external order ID, catalog mapping and outbound idempotency. Reconcile provider records to local intents/confirmations. Messaging tests include consent, human campaign approval, duplicate-send prevention and opt-out. No live customer messages or financial transactions in ordinary CI.

### T25 — AI trust and isolation (Later; P4-01)

Evaluate answers against independently verified report fixtures with source period/freshness. Test tenant leakage, fabricated metrics, insufficient data, adversarial feedback/menu text, tool escalation and unauthorized campaign sends. The model cannot modify authentication, bills, stock or settlement. Measure usefulness, accuracy and cost against approved thresholds before release; human approval remains required for external actions.

### T26 — AR/media fallback (Later; P5-01)

Test unsupported devices, denied camera permission, oversized/malformed asset, CDN failure and low bandwidth. Ordering remains usable without AR. Validate publish permissions, review/provenance and fallback images. Measure memory/load time against agreed budgets and the actual device set before broad rollout.

## Critical concurrency and crash matrix

Use the following as deterministic scenario schedules, not timing-dependent smoke tests:

| Race/failure point | Durable invariant | User-visible outcome |
|---|---|---|
| Two first joins before active pointer exists | One active session for table | Both join same sitting |
| Two order retries with one command ID | One accepted order | Same order reference |
| Order submission versus checkout lock | Bill revision/lock includes or rejects order consistently | Refresh quote or clear order rejection |
| Two cashiers, different command IDs | One full settlement per bill | Original result or already-settled conflict |
| Commit succeeds; HTTP response lost | Business result and receipt remain discoverable | Checking → recovered confirmation |
| Commit succeeds; dispatcher dies before send | Outbox remains retryable | Snapshot recovers immediately; event follows |
| Event sent; worker dies before marking delivery | Duplicate projection harmless | No duplicate ticket/payment/task |
| Stock/reward effect commits; worker retries | Movement/effect receipt commits with balance | One balance change |
| Two redemptions/one-use promos | Eligibility and consumption protected together | One eligible outcome, other rejected if exhausted |
| Restart with pending payment/lock/task | Durable pending work and recoverable lock | Staff can resume without inventing payment |
| Offline replay after online settlement | Entity financial invariant wins | Conflict for review, no second settlement |

## Test execution and release gates

### During each vertical slice

1. Obtain approved product examples and contract/state transition table.
2. Add a meaningful regression for the failing invariant, then implement the smallest complete flow.
3. Run relevant pure/service/API tests, concurrency/fault tests and browser scenario across affected interfaces.
4. Verify tenant/role denials and flag-off paths; inspect durable records and events.
5. Record migration/deployment constraints and update acceptance evidence. Do not substitute broad reruns for missing failure assertions.

The existing P0-01 workflow and P0_BASELINE_RUNBOOK.md specify exact baseline commands using Node's test runner, the emulator probe, syntax/inventory checks, the explicit known-debt typecheck and the four-entry build. Remote CI execution is not yet verified. Future authorized slices must add API/security, critical browser-flow and fault coverage before release; scheduled/staging runs must cover restores, migration rehearsals, load and platform behavior. These future suites are not implied by the current baseline passes.

### Pilot go/no-go

- All P0 items complete, with every exposed route/event covered by an explicit access decision. No known unauthenticated business write or cross-tenant disclosure remains.
- T01–T11, T13 pilot correction scope, T16–T18, T20 critical tasks, T21–T23 pass for the agreed support envelope. Conditional feature tests pass before corresponding server flags enable.
- D06 calculation fixtures and D07 correction policy approved; zero discrepancies between bill/receipt/payment/report records under tested scenarios.
- Duplicate/concurrent/restarted settlement produces one financial effect. Accepted food orders remain discoverable after event loss and restart.
- Four actual built interfaces work against staging on the chosen devices. Deployment, migration and isolated restore have evidence; no unverified assumption that backup exists.
- D12 outage behavior is disclosed and approved. If digital autonomous offline is required, T19 becomes a mandatory launch gate and the schedule must reflect it.
- No unresolved critical/high defect affecting an enabled financial, authorization or service-critical flow. Lower-risk exceptions need an explicit owner, workaround and due date.
- Restaurant operator completes a simulated shift and knows how to recover unknown payments, reconnect devices, use the approved outage fallback and contact the incident owner.

Day 20 is not an exception to these gates. If they do not pass, deliver the tested staging candidate and a concrete remaining-work estimate; do not launch an unsafe pilot.
