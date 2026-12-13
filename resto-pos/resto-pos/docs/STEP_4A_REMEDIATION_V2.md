# Phase 4A systematic remediation V2

3 December 2026. **Developer verification passed. Independent reacceptance is pending.** This update addresses the two independently reproduced durability failures and incorporates the additional source review of queue selection, historical quantities, recipient ordering and shared restaurant authentication. The earlier remediation and independent verdict remain part of the acceptance record. [Independent reacceptance](STEP_4A_INDEPENDENT_REACCEPTANCE.md) · [Initial remediation](STEP_4A_REMEDIATION.md) · [Step 4 plan](STEP_4_KDS_IMPLEMENTATION_PLAN.md)

## Outbox validation and isolation

The kitchen drain previously allowed numeric strings to reach JavaScript's scheduling comparisons. A future-looking string could skip the row before the dispatcher checked it. Inside the claim transaction, a malformed `deliveredGuests` object threw on `.includes()`. The prior independent reproduction recorded `sent=false`, attempts 0, an unchanged due time and an absent reconciliation flag after two worker instances.

The kitchen drain now applies the same delivery-state classification as the claim transaction. Malformed scheduling and recipient metadata are passed to the transaction, reread there and marked for reconciliation before any delivery. Valid future schedules and leases remain deferred. Rows with genuinely absent scheduling fields are eligible, and missing attempts start from zero. Reconciliation retires the row from active delivery without publishing its contents. The existing order and payment drains keep their default scheduling behavior. [Shared drain](../backend/outbox.js) · [Kitchen classification and claim](../backend/kitchen-preparation.js)

The guarded probe uses two workers against the same disposable Firestore. Future-looking string `dueAt` and `leaseUntil` fixtures enter reconciliation without emitting. A valid completion on another sitting with its scheduling fields absent is claimed and delivered once. The original malformed recipient fixture now enters review with zero attempts. Expired guest capabilities still fail authentication, and an offline guest's pending work does not block an unrelated sitting. [Guarded cases](../backend/test/phase4a-reacceptance.cjs)

## Historical quantity integrity

The repository's pre-Step 4 snapshot at `b863cad` used a one-portion display fallback in Kitchen details and cards. Its normal menu and staff clients supplied quantities, and its legacy integration adapter materialized a numeric `quantity` when building a line. The current authoritative order service requires and freezes explicit quantities. The existing Phase 4A unit test encoded the display fallback in preparation state. The inspected evidence identifies no stored line format where omitting `quantity` proves one ordered portion. The approved D04 plan requires a provable ordered bound and reserves ambiguous historical data for review. [D04](../DECISION_REGISTER.md#d04--kitchen-acceptance-and-amendment-cutoff) · [Step 4 authority](STEP_4_KDS_IMPLEMENTATION_PLAN.md#4a--durable-kitchen-lifecycle-foundation) · [Frozen order writer](../backend/ordering.js)

The preparation and readiness projection paths require an explicit valid quantity. Historical lines with an actual stored quantity of one remain supported. With a missing value, the original record and any readiness flags remain intact, and the ticket requires review. Eligible Ready records still support display-only Clear. The card displays `Qty unknown`, the details/KOT row shows `Unknown`, and the total is shown as `Unknown` if any row cannot contribute an authoritative quantity. The known-quantity KOT and print behavior remain in the Chrome checks. No business-rule exception for implied-one legacy orders was adopted. Recognizing a specific historical format as implied-one would require evidence of its authoritative writer and owner approval before allowing it to alter preparation state. [Kitchen state tests](../backend/test/kitchen-preparation.test.cjs) · [Kitchen display](../frontend/src/pages/kitchen/KitchenApp.tsx) · [Chrome cases](../backend/test/frontend-security.test.cjs)

The focused regression first failed against the one-portion behavior, then passed after the correction. The adjusted compatibility fixture supplies an explicit one-portion line and keeps its original stable-ID and unambiguous-readiness assertions. A separate fixture checks unknown quantity on Start, line completion, the legacy item adapter and Ready.

## Authoritative recipient cutoff

The previous boundary compared the two application `createdAt` fields. A clock rollback could move the event timestamp before a known earlier guest, and the worker could mark the event sent while that guest was offline. The cutoff now compares the Firestore-created timestamps attached to the guest capability and outbox document snapshots with seconds and nanoseconds intact. Only capability documents created before the event document qualify for that entitlement. The transaction still checks the active sitting, physical table, tenant, current QR proof, expiry and revocation. The realtime projection retains its own current authorization check. [Firestore document metadata](https://firebase.google.com/docs/firestore/reference/rest/v1/projects.databases.documents) · [Recipient selection](../backend/kitchen-preparation.js) · [Realtime authorization](../backend/security-realtime.js)

The guarded probes use actual transactions. They check a capability issued before completion, one raced against the command, and another issued after commit but before dispatch. Removing the older app-written timestamps and backdating the later guest's field did not reorder receipt. The rollback probe preserved the same event across worker restart, with `sent=false` while offline and one authorized delivery on reconnect. The sent marker records server-side projection and emission. Network delivery may repeat around a worker failure. Previously sent rows preserve their recorded state.

## Authentication and release boundaries

The restaurant realm still uses `reztro_auth` locally and `__Host-reztro_auth` in the hosted cookie configuration. QA-001 remains open. Company Portal, Restaurant Admin, Staff Dashboard, Kitchen Dashboard and Customer QR Menu require the separately authorized 4A-AUTH assessment and correction after independent Phase 4A acceptance. This remediation is confined to Phase 4A. D05 remains active and D06 remains pending owner/accountant approval. Historical repair and deployment remain outside this work. [Cookie configuration](../backend/security.js#L96) · [Pending work](STEP_4_PENDING_WORK.md) · [B2 release gates](B2_FINAL_PLATFORM_ACCEPTANCE_2026-12-03.md#production-readiness-requirements)

## Verification checkpoints

Commands, logs, exit codes and Firestore shutdown checks for this pass are under `backend/node_modules/.cache/reztro-4a-remediation-v2-20261203`. One original-probe attempt elapsed more than 1,720 seconds and had already reported the failed parent without individual case results. The timed-out, identified test child was stopped and its Firebase launcher shut down before reuse of the loopback ports. The failed log remains in the checkpoint directory.

| Verification | Checkpoint |
| --- | --- |
| Focused kitchen logic | 8/8, exit 0. The preceding red test failed on missing quantity as expected. |
| Backend syntax | Passed, exit 0. |
| Backend unit and baseline | 63/63, exit 0. |
| Frontend unit and baseline | 33/33, exit 0. |
| TypeScript baseline | The 36 existing unused-declaration diagnostics matched, exit 0. |
| Five-entry Vite build | All production entries and local assets verified, exit 0. The first sandboxed launch could not read an esbuild parent path. The approved retry passed and still reports the existing Admin chunk-size warning. |
| Routes and socket events | Exit 0 after refreshing source line references. 132 active registrations, 130 unique, 13 dormant, 11 socket commands and 25 event names. |
| Original guarded reproducers, `probes-retry.log` | 8/8, exit 0, emulator shutdown verified. |
| Expanded guarded reproducers, `extra-retry.log` | 7/7, exit 0, emulator shutdown verified. The rollback case recorded `sent=false`, attempts 1 to 2 and one delivery after reconnect. |
| Full Firestore regression | 373/373, exit 0, emulator shutdown verified. |
| Standalone platform | 46/46, exit 0, emulator shutdown verified. |
| Guarded Chrome | 43/43, exit 0. Chrome 158.0.8127.89 rendered the unknown card quantity and KOT row and total, preserved the explicit quantity in the other row and left the historical data intact. |

The full Firestore run passed D05 settlement before and during cooking, current kitchen authorization and exact receipt recovery, age and scope checks for payment projections, durable order replay after a leased delivery failure, and checkout recovery after a lost response despite notification failure. Payment and ordering retain their accepted modules and default scheduling rules.

The final suites reported zero failures, skips or cancellations. The guarded runs used sequential emulator lifetimes. Both loopback listeners closed. A Chrome PID that appeared at suite exit had ended by the process-tree check. [Verification ledger](../backend/node_modules/.cache/reztro-4a-remediation-v2-20261203/verification.json) · [Chrome shutdown check](../backend/node_modules/.cache/reztro-4a-remediation-v2-20261203/chrome-shutdown-process-tree.json)

## Source footprint

| Files | Scope |
| --- | --- |
| [backend/kitchen-preparation.js](../backend/kitchen-preparation.js) and [backend/outbox.js](../backend/outbox.js) | Kitchen classification, transactional claims, recipient cutoff and verified ordered quantities. |
| [backend/security-realtime.js](../backend/security-realtime.js) | Readiness projection requires actual quantity and completion evidence. |
| [KitchenApp.tsx](../frontend/src/pages/kitchen/KitchenApp.tsx) | Unknown historical quantities and incomplete totals. |
| [Focused unit](../backend/test/kitchen-preparation.test.cjs), [guarded probes](../backend/test/phase4a-reacceptance.cjs) and [Chrome harness](../backend/test/frontend-security.test.cjs) | Regression coverage. |
| [Route/event inventory](../P0_ROUTE_EVENT_INVENTORY.md) and [JSON inventory](route-event-inventory.json) | Updated source line references. |
| This report and the [V2 source manifest](STEP_4A_REMEDIATION_V2.sha256) | Remediation and verification record. The manifest covers 178 files. |

The prior accepted payment and ordering services, authorization and routing policy, the older acceptance reports and the 51 protected design-reference and candidate files match their earlier fingerprints. [Pre-regression source snapshot](../backend/node_modules/.cache/reztro-4a-remediation-v2-20261203/source-tested.sha256)
