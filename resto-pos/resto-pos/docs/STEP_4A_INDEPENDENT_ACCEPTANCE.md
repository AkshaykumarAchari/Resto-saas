# Phase 4A independent acceptance

**Verdict — FAIL.** 3 December 2026. All standard suites passed, including the guarded browser and complete Firestore regressions. Independent probes reproduced three mandatory acceptance failures in transient notification recovery, ambiguous historical data and lifecycle timestamps. The assessment resumed from the existing runner and the reviewed inputs remained unchanged.

## Reviewed inputs and continuity

The developer's `source-final.sha256` has SHA-256 `4cd2c9258b79d2792e228ebce92fe5cbf4e2616969518ff51985a15da1b931df`. The original audit and the resume both matched all 170 inputs. The prior B1 159-file manifest has SHA-256 `68cfae685c431d22bb3ab4192384ad5328abddb34993f46d2fe0f2deddb50d88`. Its 19 differing paths are the B2 platform-matrix append and the 18 documented 4A modifications. The ordering, settlement, table-session, identity and platform services remained equal to the accepted bytes.

At resume, Java PID 7596 held ports 8085 and 9150 and the original guarded Firestore log was advancing. The same runner retained its Firestore, platform and Chrome queue. Complete suite logs and exit codes were reused on matching source. The independent probes use a separate disposable run after that queue and after both listeners shut down.

Evidence, command files, exit codes and the copied `source-reviewed.sha256` are in `backend/node_modules/.cache/reztro-4a-independent-20261203`. Developer results are preserved separately in `backend/node_modules/.cache/reztro-kds-4a-20261203`. The review also matched the original B2 matrix prefix and all 51 approved reference and Candidate V2/V3 files. The test launcher uses `demo-reztro-test`, loopback, existing Firebase CLI artifacts and the repository's network and credential guard. [Developer checkpoint](STEP_4A_KDS_ACCEPTANCE.md) · [Implementation plan](STEP_4_KDS_IMPLEMENTATION_PLAN.md) · [Feature matrix](STEP_4_KDS_FEATURE_PRESERVATION_MATRIX.md) · [Design specification](STEP_4_KDS_DESIGN_SPEC.md) · [B1](B1_INDEPENDENT_REACCEPTANCE_V3_2026-12-02.md) · [B2](B2_FINAL_PLATFORM_ACCEPTANCE_2026-12-03.md)

## Fresh suite checkpoints

The following commands completed during the interrupted turn. Their exit files and logs were checked again after resuming.

| Command | Checkpoint |
|---|---|
| `npm.cmd --prefix backend run check:syntax` | Exit 0, backend syntax passed. |
| `npm.cmd --prefix backend test` | 60/60, exit 0, no skips or cancellations. |
| `npm.cmd --prefix frontend test` | 33/33, exit 0, no skips or cancellations. |
| `npm.cmd --prefix frontend run typecheck:baseline` | Exit 0, the 36 accepted existing diagnostics matched. |
| `npm.cmd --prefix frontend run build:verify` | Exit 0 after the approved retry, verified all five entries and their asset references. The restricted run exited 1 when esbuild was denied a parent-directory read. The Admin chunk-size warning remains. |
| `npm.cmd --prefix backend run inventory:check` | Exit 0, 132 active registrations and 130 unique routes, with 25 event names. |
| `npm.cmd --prefix backend run test:emulator` | 373/373, exit 0, zero failures, skips or cancellations. The original resumed runner recorded shutdown before the standalone platform suite. |
| `npm.cmd --prefix backend run test:emulator -- --platform` | 46/46, exit 0, zero failures, skips or cancellations. The original resumed runner recorded shutdown before Chrome. |
| `npm.cmd --prefix backend run test:browser` | 42/42, exit 0, zero failures, skips or cancellations. Chrome exercised KOT, two authenticated kitchen displays, lost start response and exact receipt recovery after reload, shared clearing, history and print restrictions, guest and staff notification delivery, and the cross-application security and payment suites. The runner recorded shutdown before the independent probes. |
| `node backend/test/phase4a-independent.cjs` | Four scenarios evaluated. One passed and three failed. Node also counts the failed parent group, for 1 pass and 4 failures out of 5 reported. Exit 1, zero skips or cancellations. Firestore and the emulator WebSocket listener shut down. |

The first custom probe run used the staff join branch for three QR fixtures because its guest selector header was missing. Those 401 responses were fixture setup failures. The corrected test sent the existing guest selector to the real entry route. It reproduced the historical-data failure and reached all remaining assertions. Both attempts are retained as `adversarial-setup-first.log` and `adversarial.log`. [Independent probes](../backend/test/phase4a-independent.cjs)

## Source inspection

- New orders use the accepted ordering writer. The HTTP creation path publishes the original order without the former 30-second transition. Explicit acceptance checks the original order proof for schema v2, and line updates enforce distinct IDs, integer cumulative quantities, non-reversal, completeness before Ready and optimistic revisions. The fresh Firestore run independently exercised inactivity past 30 seconds and persisted results. [Order entry](../backend/server.js#L1103) · [Preparation transitions](../backend/kitchen-preparation.js#L115)
- The HTTP mutation and receipt endpoints use the existing Origin/CSRF and capability checks. Inside the Firestore transaction they both revalidate the current principal, tenant, resource and physical order scope. The legacy HTTP and Socket.IO actions still run through those preparation rules. The fresh suite rejected suspended or reassigned actors, cross-tenant scope, foreign receipts, stale revisions and recycled IDs with different intent. The app exposes no order amendment or cancellation route. The fresh race check confirmed there was no write through those paths and that acceptance rejects changed frozen intent. D07 eligibility remains a release decision. [HTTP policy](../backend/security-policy.js#L65) · [Command and receipt transactions](../backend/kitchen-preparation.js#L184) · [D04–D07](../DECISION_REGISTER.md#d04--kitchen-acceptance-and-amendment-cutoff)
- Clear sets display metadata on an eligible Ready record. Kitchen and non-kitchen projections use separate events for visibility versus lifecycle notifications. A cleared ticket stays accessible through scoped History and retains its original order, settlement and sitting status. The bounded history result includes the 150 most recent clears and allows an exact authorized order lookup. Existing print policy still permits Kitchen Order Ticket preview and printing on eligible New and Preparing tickets. Ready and History only offer order detail. [Publisher](../backend/server.js#L1127) · [History queries](../backend/order-history.js#L47) · [Print control](../frontend/src/pages/kitchen/KitchenApp.tsx#L911)
- The Step 3 guards and runners still select the accepted suites. Fixture updates establish legal Preparing prerequisites for former direct Ready/name-only cases and retain the authorization, financial and emission assertions. The browser harness uses a portable temporary evidence path. The inventory output and index definitions describe the additive preparation routes, visibility event and bounded History query. [Runner](../backend/scripts/run-tests.cjs#L47) · [Route and event inventory](../P0_ROUTE_EVENT_INVENTORY.md) · [History index](../firestore.indexes.json#L40)

## Independent probes and blockers

The positive probe used two separately provisioned kitchen principals and a real QR order with two independently identified lines of the same dish. It confirmed a revision conflict between concurrent writes, exact prior result recovery, rejection of different payloads with a recycled command ID, denial of receipt access to the peer, rejection of invalid and decreasing quantities, and target editing without a start-time reset. A cash settlement and quantity update both committed. After preparation and Clear, an app restart and repeat Clear preserved the first timestamp, Ready in History, original line data, the payment record, closed sitting and table document. The standard Firestore suite separately verified payment before preparation. D05 remains active and D06 remains pending.

| ID and severity | Smallest reproducible case and observed result | Expected behavior and remediation required |
|---|---|---|
| 4A-IA-01 — High. A failed readiness projection is permanently retired. | Open an authorized guest socket, complete a line and fail the recipient's Firestore order read once after the preparation commit. The recipient disconnected and the exact command receipt remained recoverable. The outbox row already had `sent=true`. After an app restart and guest reconnect, a drain past the retry window skipped the row and delivered zero `item_ready` notifications. The publisher queues the asynchronous per-recipient work and returns before that read completes. [Publisher](../backend/server.js#L1127) · [Socket queue](../backend/security-realtime.js#L242) · [Sent marker](../backend/kitchen-preparation.js#L245) · [Probe](../backend/test/phase4a-independent.cjs#L251) | Distinguish a transient projection failure from a successful dispatch or a legitimate scope denial before retiring the outbox row. Keep recoverable work eligible for retry with current authorization and a stable deduplication identity. Reverify exactly one readiness notification after recovery. |
| 4A-IA-02 — High. Clear fabricates item-level history on ambiguous legacy tickets. | Create a historical Ready order with quantities 1 and 3 on two same-name lines, one name-only readiness flag and no item-level completion evidence. The Preparing control case correctly rejected ambiguity and retained its bytes. Clear on the Ready case succeeded, preserved the top-level historical row and hid the ticket, but persisted completed quantities `[1, 3]` in `kitchen.progress`. The Ready hydration branch bypasses ambiguity checks and seeds every line as complete. [Legacy hydration](../backend/kitchen-preparation.js#L44) · [Clear write](../backend/kitchen-preparation.js#L169) · [Probe](../backend/test/phase4a-independent.cjs#L228) | Preserve the historical Ready state and allow an eligible display-only Clear while keeping unproven item-level progress unknown. Preserve the original flags and line data, and surface ambiguous data for review. |
| 4A-IA-03 — Medium. A delayed Clear can predate Ready. | Finish a ticket's quantities, admit a Clear request for the next revision, and pause it before the Firestore transaction. Commit Ready using the later server clock, then let Clear run against that revision. Both valid revisions committed, but the persisted `clearedAt` was one second earlier than `readyAt`. The command takes its timestamp before reading the order in the transaction. [Timestamp selection](../backend/kitchen-preparation.js#L204) · [Ready and Clear transitions](../backend/kitchen-preparation.js#L161) · [Probe](../backend/test/phase4a-independent.cjs#L287) | Record transition time after validating the current state, with chronology consistent across retries and predecessor timestamps. Reverify the delayed-command interleaving and that subsequent replays retain the first valid Clear timestamp. |

### Acceptance disposition

| Area | Result |
|---|---|
| Kitchen lifecycle | Explicit acceptance and inactivity, independent lines, quantity limits, monotonic progress, revision conflicts, target edits and durable receipt recovery passed. Temporal ordering under concurrent admission failed. |
| Shared Clear | Normal-path eligibility, shared removal, exact receipt replay, restart durability, Ready, History and print policy passed. Ambiguous historical data and timestamp ordering failed. |
| Financial and historical integrity | D05 prepayment and in-flight settlement, closed-sitting scope and financial preservation passed. Historical Ready Clear writes inferred line quantities and is blocked. |
| Realtime and command recovery | Exact command recovery, authorized scope and normal notification delivery passed. The independent recipient failure case could not recover the event. |
| Step 3 preservation | Full guarded Firestore, standalone platform and Chrome passed, covering existing Company Portal, Admin, Staff, Guest QR, authentication/revocation, tenant and assignment scope, table/sitting, order recovery, financial and background paths. The new Kitchen projection failure is separately recorded. |

## Feature preservation, K01–K26

This review compares the 26 preserved features with the prior KDS, the approved Phase 4A changes and the intentionally deferred Step 4 scope.

| Entry | Independent assessment |
|---|---|
| K01 | Dashboard navigation, operational badge and base shell are retained. Reference-led layout is Phase 4C. |
| K02 | Dine-In and Online navigation, pre-booked inclusion and type-specific lists are retained. |
| K03 | Order list, raw status, empty state and view-only details are retained. The bounded History view is a Phase 4A addition. |
| K04 | Basic order, table and permitted customer-name search is retained. Expanded filter and sort experience is Phase 4B/4C. |
| K05 | New, Preparing and Ready lanes and counts are retained. The existing 15-ticket Ready display cap is a Phase 4B limitation. |
| K06 | Ticket identity, type and table fallbacks, receive time, status and quantity labels are retained. Current progress uses line identity. |
| K07 | Numeric minute target and Start Cooking are retained with validated limits and explicit acceptance. A target change preserves `startedAt`. |
| K08 | One-way readiness and Mark Ready are retained with stable-line progress and complete-quantity gating. Phase 4A adds one-unit preparation. |
| K09 | View More is retained. Normal shared Clear is durable. Historical data and transition chronology fail under 4A-IA-02 and 4A-IA-03. |
| K10 | Print preview remains reachable from eligible tickets. Ready, list and History details keep their view-only policy. |
| K11 | KOT content, quantities, total, close controls and native print invocation are retained. Hardware printer qualification remains open. |
| K12 | All eight sound options, preview, gesture-based unlock and mute are present. New order alerts remain scoped to live New tickets. |
| K13 | Connected/offline status and hard reload are retained. Phase 4A adds the required action confirmation and uncertain-result path. Last-successful-sync reporting is Phase 4B. |
| K14 | Unpair/Sign Out and confirmation remain reachable and use the current shared session contract. QA-001 remains open. |
| K15 | Avatar, account drawer, permitted fields and close affordances are retained. |
| K16 | Kitchen gatekeeper and current capability check are retained. Expanded 4A-AUTH isolation remains pending. |
| K17 | Existing keyboard behavior is retained and the new line controls use native buttons. Full responsive and focus-management acceptance is Phase 4C. |
| K18 | Guest QR and assigned Staff ordering, stable line IDs, order receipts and original order creation effects are retained. |
| K19 | Scoped History reads and stable physical identity checks are retained. Phase 4A adds the authorized cleared-ticket and targeted lookup paths. |
| K20 | Legacy preparation commands remain available for valid, representable transitions. The named legacy command rejects ambiguous lines. Revisioned HTTP commands and receipts implement approved D04 protections. |
| K21 | Secure Socket.IO joining, role scope, reconnect, snapshot and redaction are retained. KDS visibility uses the new scoped event. The new projection recovery fails under 4A-IA-01. |
| K22 | Guest and Staff readiness and Admin notifications retain normal delivery. Kitchen events carry stable deduplication IDs. The confirmed transient failure loses the affected guest notification under 4A-IA-01. |
| K23 | D05 payment and continued preparation after settlement passed. Original money, orders, receipts, and sitting membership remain authoritative. D06 remains pending. |
| K24 | Admin provisioning, assignments, tenant suspension and Company Portal feature gates passed in the guarded suites. |
| K25 | Restaurant session transport and revocation are retained. The existing shared browser session is QA-001 and remains queued in 4A-AUTH. |
| K26 | Accepted order and payment workers and notifications retain their existing source and regression coverage. The new Kitchen outbox retires a failed projection under 4A-IA-01. |

## Pending authentication correction

QA-001 remains open. The owner requires session isolation across Company Portal, Restaurant Admin, Staff Dashboard, Kitchen Dashboard and Customer QR Menu. 4A-AUTH is a separate assessment and correction after Phase 4A independent acceptance and before Phase 4B. Any newly reproduced authorization failure is assessed against the current acceptance criteria. [4A-AUTH pending work](STEP_4_PENDING_WORK.md) · [QA register](QA_DEFECT_REGISTER.md)

The existing B2 release gates remain open, including credential rotation/revocation, QA-001 through QA-005, history and financial-read performance, TypeScript and Admin bundle debt, and deployment, backup, restore and physical-device/print qualification. Visual acceptance belongs to later phases. The reviewed runtime inputs remain identical. This review added the independent probe and two evidence documents. [B2 release requirements](B2_FINAL_PLATFORM_ACCEPTANCE_2026-12-03.md#production-readiness-requirements)

**PHASE 4A — INDEPENDENT ACCEPTANCE FAIL**

The three findings above block formal completion. Stopped for review before 4A-AUTH, 4B or 4C.
