# Independent B1 final security re-acceptance, 25 November 2026

## Checkpoint 1 — Source and recovered independent verification

The 124-path SHA-256 aggregate is `9ccb94be97a93017c4d1aa79d890cf7c1c60054e7c75362afd90e551b3c04a63`. It matches the recorded digest before and after both developer Firestore runs and after Chrome. Those earlier runs passed 358/358 each. The worktree at audit admission had 55 modified tracked files and 38 untracked files. This document holds audit evidence.

Independent commands already completed on the matching source, all with exit 0:

- Backend syntax and backend baseline (23/23).
- Focused guarded Socket.IO and financial integration (34/34).
- Frontend units (30/30), TypeScript comparison (37 known diagnostics, zero new), five production HTML entries and local assets verified.
- Canonical inventory (129 active registrations, 127 distinct method/path pairs, 13 dormant registrations, 11 commands, 24 event names). Tracked and staged whitespace checks passed.

All counted suites above had zero failures, skips and cancellations. Node was 26.13.1 and Java was 21.0.13. The ongoing independent full emulator run is followed by guarded Chrome. Record their terminal counts and process exits before issuing a decision.

## Checkpoint 2 — Independent invariant review

### Single-table assignment identity (High, B1 blocker)

Assignment creation validates a unique table in the area, then persists its label in tableId (backend/server.js:2575, :2584 and :2594). The reader recomputes the assignment from current labels (backend/security-policy.js:164). A grant for one physical table therefore follows a reused name in the same area even when the grant itself was never changed. The historical-order and reconciliation projections correctly check physical IDs downstream, but their allowed ID set has already changed. This can disclose the replacement table's orders, contact data, financial reviews and scoped realtime events to the previous table's staff. The risk is within a tenant. The older acceptance matrix explicitly required updating legacy grants after rename (P0_03_ACCEPTANCE_MATRIX.md:86). The current writer still creates these name-only grants.

Two independent source observations establish the issue. The history regression renames the table and explicitly edits the grant (backend/test/socket-security.test.cjs:488), so it cannot establish safety with an unchanged grant. Separately, the assignment selector gives an individual physical table its literal name as the option value; the area-wide option uses the literal All (frontend/src/pages/admin/sub-pages/StaffManagement/StaffManagementApp.tsx:197). The server accepts that table name (backend/server.js:2084) and treats that persisted value as the entire area. No external service or live customer data was used to establish these control-flow facts.

Persist the selected table's document ID and distinguish individual and whole-area grants explicitly. Preserve authorized area-wide assignments. Rebind legacy individual grants only with trustworthy provenance or authorized staff confirmation. Test unchanged grants through rename and label reuse, a real table named All versus an explicit whole-area grant, authorized reassignment, and exact HTTP and socket results including absence of sensitive fields.

### Financial receipt evidence (Medium, B1 blocker)

The committed-payment predicate verifies header fields and order-ID syntax (backend/payments.js:45). The guest recovery path reads the sitting and canonical payment, then returns paidAt immediately on that predicate (backend/payments.js:119). The already-settled decision uses the same header test ahead of the bill review (backend/payments.js:167). Financial realtime additionally reads each referenced order, checks ownership and requires matching settlement markers (backend/security-realtime.js:171). Consequently a closed sitting and matching canonical header with a syntactically valid but missing or unrelated order can yield a guest success and an ALREADY_SETTLED response while realtime suppresses confirmation. The missing order is never read by the first two paths. This is false confirmation and missing reconciliation for inconsistent historical data; this branch does block a second payment.

The baseline fixture in backend/test/baseline.test.cjs:96 explicitly accepts the header without order rows. The integration fixture in backend/test/socket-security.test.cjs:640 covers a malformed header, not an otherwise valid header referencing an invalid order. Use one bounded transaction reader for applicable payment, sitting and order evidence. Preserve authorized replay without relying on it to resolve contradictory ledger evidence. Test missing, unrelated, unpaid and coherently paid referenced orders, including prepaid unfinished KDS work. Require consistent receipt/event outcomes, one tenant-scoped staff review on repeated ambiguous attempts, zero replacement payments and unchanged source records.

### Checkout release (Medium, D05 reliability)

Ordinary confirmations from the current staff UI carry the hold ID and both transports share the settlement transaction. However, backend/payments.js:195 accepts an omitted release ID for a live non-UPI hold owned by the same cashier. A delayed cancellation can clear a newer checkout from that cashier, allowing order admission again. The current browser sends the correct ID; this is a server-side compatibility-path defect, not evidence that a stale confirmation carrying its old ID can settle. Require an exact ID to clear any live hold and retain idempotent release when no hold exists. Test a delayed ID-less or superseded cancellation against the replacement cash hold, including continued order blocking and successful settlement of the current hold.

### Recovered failure analysis

The prior full run recorded 356/358, exit 1, with CHECKOUT_CHANGED. The current capacity test explicitly presents the server-issued hold and retains the exact amount, 120 state transitions and unchanged foreign order. The prior lifecycle run recorded 129/132, exit 1, including a payment_confirmed timeout. The corrected fixture records the actual guest queue before both competing requests and gives delivery its own deadline after settlement. It still checks exactly one successful writer, ALREADY_SETTLED for the other writer, persisted payment and KDS state, exact recipient and redaction. This addresses a real timing ambiguity. The historical timeout alone cannot establish the precise emulator scheduling sequence. No retry-to-pass was used in this audit.

## Checkpoint 3 — Coverage against the original B1 gates

| Gate | Independent assessment |
|---|---|
| B1-A, area creation | The write revalidates the actor and tenant inside the area transaction; the existing concurrent suspension tests check persisted state. The area-create gate is supported. |
| B1-B, sitting lifecycle | Open, join, close, expiry and QR rotation reread current authority and current sitting/table relationships. Suspension fencing and QR lifecycle hold for the tested grants. The table-specific assignment defect carries into staff sitting scope. |
| B1-C, remaining surface review | Staff/account, assignment, table, catalog, history, bill/floor, notification and socket boundaries were traced. Stable parent checks on order records cannot compensate for a grant that changes physical identity. |
| B1-D, protected local mutations | Area deletion, menu metadata and manual preparation updates use their guarded transactions. The verified account and staff-profile changes retain current role, session and tenant checks. No regression in the writer's own authority check was identified. |
| B1-E, financial and media integrity | Settlement and order/sitting writes are atomic; duplicate-command handling, staff-verified paise, advance payment and KDS continuity have positive coverage. Media reservation, provider calls, guarded attachment, shared-reference review and notification mutation paths remain separated. Financial proof and checkout cancellation still have the findings above. |

**Five remediation phases.** A's tagged, same-connection barrier and cleanup assertions are supported. B's two confirmation transports bind the issued hold and recomputed bill revision; the cash release exception is open. C rejects the tested historic paidAt, dangling-pointer and malformed-header cases; cross-record confirmation is incomplete. D enforces tenant and payment.settle in the review snapshot but inherits name-derived grants. E builds the recipient payload in a read-only transaction and emits only after it resolves; its per-table audience inherits the same grant issue.

**Event coverage.** The order family reconstructs orders and applies guest, kitchen and floor projections. Pending and confirmed payment events resolve cashier or guest scope, sitting and physical table; confirmed events also corroborate order records. Cash requests, waiter calls and the three sitting events expose sitting/table fields only. New notifications require current notification management and an owned, nondeleted notice. Catalog, layout, staff and report invalidations contain no resource payload; disabled helpers remain excluded. The actual server producers and menu, staff, kitchen and admin consumers agree with these event families. A consistent snapshot fixes read races; it cannot repair a grant recorded against the wrong identifier.

**Release items.** Credential rotation/revocation requires operator evidence. Keep QA-001 through QA-005, the large admin bundle, production TLS, IAM, reverse proxy and indexes, runtime/dependency qualification, and history-reader performance open. The proposed 32-table/150-row history target is at most 750 document reads, 15 batched requests and warm p95 at most two seconds, including validation under concurrency (PLATFORM_01_ACCEPTANCE_MATRIX.md:992). D05 remains in force and D06 remains pending. No production system or customer data was inspected.

**Alternate recovery reader (Medium, B1-C).** Order command replay authorizes the current actor and active sitting and compares the original command fingerprint. It then checks the stored order's restaurant and session ID and returns the stored row (backend/ordering.js:50-55; HTTP consumer backend/server.js:1111). It omits the physical parent corroboration used by history, bill and realtime reads. A previously accepted order whose tableDocId later contradicts its sitting is withheld by the stable reader but can still be returned to the original command holder on replay. This finding requires inconsistent stored data and an authorized original command; it does not imply arbitrary order enumeration. Reuse orderInSitting against the already-read sitting and physical table before returning the replay. Deny contradictory parents without returning order data; retain recovery for a legitimately omitted legacy tableDocId. Test both cases, exact response fields and unchanged stored records.

## Checkpoint 4 — Interrupted runner and financial observation

Windows Kernel-Power records show connected standby entry at 16:24:22 and exit at 21:02:02. The emulator log shows transaction lock timeouts across the interruption. A lifecycle worker had remained alive since 16:17, past the fixture's 120-second bound and the four-hour restaurant credential lifetime. Its identity and parent were verified before stopping only that worker. The other guarded tests were allowed to finish. A fresh uninterrupted full suite is required; this execution must remain in the results. The exact call blocked inside the worker was not instrumented.

A read-only Node observation with the project network guard also checked the two persisted amount representations at the payment header predicate. An otherwise matching canonical header with 1,600 paise and 16 rupees returned true; changing only the persisted rupee value to 20 also returned true. Exit 0 records successful execution of this observation. Both scalar fields are written by settlement. Include contradictory amounts in reconciliation regression coverage; this observation did not create a payment or demonstrate a duplicate debit.

Interrupted independent full run terminal result: 357 reported, 335 passed, 21 failed, one cancelled, zero skipped, exit 1. Guarded Chrome follows the shutdown of that emulator. The incomplete lifecycle worker accounts for the changed total; retain Node's reported counts.

Guarded Chrome finished 42/42, zero failures, cancellations or skips, exit 0. Its emulator shut down before the independent fresh full-suite run started.
The Node terminal summary identifies the lifecycle parent timeout at 120000 ms. Affected child cases report that their parent had already finished. This accounts for the cluster of lifecycle failures during the interrupted run. The log does not establish independent application assertion failures for those children.

## Checkpoint 5 — Completed independent verification and acceptance decision

| Independent test run | Passed | Failed | Skipped | Cancelled | Exit |
|---|---:|---:|---:|---:|---:|
| Backend baseline | 23 | 0 | 0 | 0 | 0 |
| Focused guarded financial and Socket.IO integration | 34 | 0 | 0 | 0 | 0 |
| Full Firestore spanning Windows standby | 335 | 21 | 0 | 1 | 1 |
| Guarded Chrome on a separate emulator | 42 | 0 | 0 | 0 | 0 |
| Fresh full Firestore after Chrome shutdown | 358 | 0 | 0 | 0 | 0 |
| Frontend unit and transport | 30 | 0 | 0 | 0 | 0 |

The fresh full run completed in 542725.4801 ms of Node test time. Backend syntax, the TypeScript baseline, five-entry asset verification, canonical inventory, and Git tracked/staged whitespace checks all exited 0. The 124-file digest still matched after the final emulator shutdown. The additional untracked file in this audit is this report. All product code, fixtures, acceptance matrices and the QA register were preserved.

Positive coverage includes account and staff-write fencing (HIGH-01, HIGH-02 and HIGH-04), staff-verified guest UPI (HIGH-03), both logout-all realms, QR lifecycle, the 120-order capacity boundary, the 1,600-paise legacy UPI flow, the 2,000-paise replacement checkout, REST/Socket.IO payment replay, guest receipt recovery, prepaid unfinished kitchen work, Cloudinary reference reconciliation and notification write authorization. These checks exercise the supported cases named above. They leave the four specific counterexamples in checkpoints 2 and 3 open.

**Disposition.** One High finding allows individual staff grants to change physical targets. Three Medium findings affect payment evidence, release of replacement cash holds, and the alternate order replay reader. All four require correction before B1 acceptance. Start with the physical assignment representation and its readers. Then align committed-payment proof, guard cancellation by exact hold identity, and use the existing physical-parent check on order replay. Add the permanent positive and denial regressions specified for each finding and repeat independent re-acceptance on the corrected source. Production-release items are tracked separately above.

B1 FINAL SECURITY ACCEPTANCE — FAIL
