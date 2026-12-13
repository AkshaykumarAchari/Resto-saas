# Reztro 4A-ACCESS V5 bounded acknowledgement remediation

5 December 2026. The change addresses A05 acknowledgement and recovery-persistence consistency in Restaurant Admin Access Management. The prior V4 FAIL verdict remains the historical independent acceptance decision. [V4 independent review](STEP_4A_ACCESS_INDEPENDENT_REACCEPTANCE_V4.md) · [V4 remediation](STEP_4A_ACCESS_REMEDIATION_V4.md) · [Approved A01–A12 requirements](STEP_4A_ACCESS_ACCEPTANCE_MATRIX.md)

## Reproduced before the correction

The owner submitted one Cashier change. Chrome received HTTP 200 with `{ ok: true }` and reported the update. The authorized roster showed membership version 2, up from 1, and history contained one owner audit with the exact reason. An injected browser storage error blocked removal of the target's Pending recovery record. V4 deleted its live request marker and then displayed **Unconfirmed** for the already acknowledged attempt. The unrelated password-reset notice remained. The unchanged guarded browser fixture exited 1, with three tests passing and the failing scenario and its parent failing. [Original unchanged fixture](../backend/node_modules/.cache/reztro-4a-access-independent-v4-20261205/independent-storage.cjs) · [V5 intake reproduction](../backend/node_modules/.cache/reztro-4a-access-v5-20261205/capacity.log)

Six deterministic source cases reproduced all four downgrades before the edit. Both Updated and Rejected became Unconfirmed after a failed sole-record removal or a failed write with an unrelated notice present. Genuine uncertainty correctly remained Unconfirmed in the other two cases. The same six cases passed after the change. [Before, exit 1](../backend/node_modules/.cache/reztro-4a-access-v5-20261205/red-model.log) · [After, exit 0](../backend/node_modules/.cache/reztro-4a-access-v5-20261205/green-model.log)

## Managed operation and persistence states

The existing scoped storage key and persisted record format are retained. In the live document, a bounded registry retains each operation's outcome by the existing restaurant and actor scope and exact attempt ID. The acknowledgement is recorded before any browser storage read or write that could fail. The effective view overlays the known outcome on persisted or last-known records. Confirmed outcomes appear beside a separate storage warning until reconciliation succeeds. Only genuine uncertainty appears in the unresolved notices.

| Operation or persistence transition | Effective behavior |
| --- | --- |
| Reserve an authorized write | Read and validate current storage, then persist a Pending record before dispatch. A failed reservation leaves business writes blocked and previous records intact. A cached snapshot cannot admit a write. |
| Pending | Keep the exact pending target visible while its originating request remains live. |
| Updated | Retain the validated `ok: true` outcome in memory before cleanup. If cleanup fails, display the known update with the independent recovery warning. |
| Rejected | Retain the definitive server result using the existing error classification. If cleanup fails, display the known rejection with the independent recovery warning. |
| Unconfirmed | Keep the attempt distinct until it can be persisted or explicitly dismissed. A matching roster or audit observation supplies no receipt. |
| Synchronized | Browser storage agrees with recovery state. Clear only the bookkeeping for each successfully reconciled attempt. |
| Reconciliation required | The visible attempt state uses the live outcome, with a separate local-storage warning. **Retry recovery storage** applies only pending storage bookkeeping. |
| Unavailable | Keep the authorized last-known snapshot where available and overlay live results. Indicate that browser storage could not be read. Preserve fresh storage and live session checks before write admission. |
| Dismissal | Report success only after persisting removal of the chosen unresolved record. A failed dismissal retains the notice. A later storage retry can synchronize bookkeeping. Dismissal remains an explicit choice and the unknown outcome remains unknown. |

Recovery state survives ordinary navigation within the live document. The warning has its own scoped state and remains visible after roster refresh errors, later success messages and editor closure. Retry reads current local storage, edits only the identified settled records and preserves unrelated Pending or Unconfirmed records. The retry dispatches no API mutation. A later operation cannot replace an earlier acknowledgement.

Persistent recovery retains the existing 64 records per scope. The document keeps up to eight live scopes, each with up to 64 live attempts and a bounded snapshot. A synchronized scope's cache can be released while its persisted records remain. Pending or unsynchronized outcomes are retained. If all scope slots are needed by live activity or unresolved storage faults, a new scope that cannot reserve a tracked write receives the storage-unavailable state until a scope can be released.

The exact acknowledgement belongs to the live document until local cleanup persists. A full reload loses that in-memory evidence. If a stale Pending record remains in storage, the new document reports it as Unconfirmed and directs the operator to the authoritative roster and access history. Clearing storage or closing the tab may end local recovery. The local reference is independent of server receipts and recovery is limited to the tab. [Operation and storage model](../frontend/src/pages/admin/sub-pages/StaffManagement/employeeAccessOperations.ts) · [Scoped recovery and acknowledgement presentation](../frontend/src/pages/admin/sub-pages/StaffManagement/EmployeeAccess.tsx)

## Fault matrix and bounded change inventory

| Fault or workflow | Executed focused evidence |
| --- | --- |
| Successful acknowledgement and healthy persistence | Prior exact-attempt and navigation assertions retained. The delayed acknowledgement test verifies canonical cleanup while another unresolved attempt remains. |
| Failed `setItem` and `removeItem` for Updated and Rejected | Table-driven tests check raw Pending bytes, the effective known result, unrelated notice retention, two consecutive cleanup failures and eventual reconciliation. |
| Failed persistence after genuine uncertainty | Both sole and mixed cases retain Unconfirmed in the effective view. Retry persists that status and preserves unrelated notices. |
| Failed `getItem` before and after acknowledgement | The snapshot retains the correct pending and unresolved targets and surfaces the known terminal result and storage-unavailable state. Recovery succeeds when reading becomes possible. |
| Admission and capacity | Failed reads and writes prevent reservation without creating live Pending entries. Existing 64-record cap, mixed batch cap handling, true no-change, damaged storage preservation, and global scope retention were exercised. |
| Mixed outcomes, delayed responses and repeated attempts | Independently acknowledge Updated, Rejected and Unconfirmed results for the same employee while preserving a separate Pending request. Reconcile exact IDs and retain all other state. |
| Dismissal failure | A failed dismissal preserves the raw record and effective Unconfirmed notice. Storage reconciliation retains the notice until a later explicit dismissal succeeds. |
| Navigation, account scope and restaurant scope | Same-document navigation preserves live states. The immutable scope key isolates warnings and snapshots by restaurant and authorized actor. Reload restores the documented browser-local recovery behavior. |

Runtime changes are confined to `employeeAccessOperations.ts` and `EmployeeAccess.tsx`. The existing frontend operation harness now injects failures into `getItem`, `setItem` and `removeItem`. A separate guarded Chrome fixture checks genuine server acknowledgements with local persistence faults. The previous guarded files and independent assertions are preserved. Server authorization, session-generation handling, response classification, employee roles, transactional audit, payments, orders and Kitchen preparation retain their accepted code. [Focused tests](../frontend/test/employee-access-operations.test.cjs) · [Guarded acknowledgement regression](../backend/test/employee-access-acknowledgement-browser.cjs)

## Corrected browser evidence

The unchanged V4 acceptance fixture verified one POST, one correctly attributed audit, membership version 2 and no Unconfirmed notice for the acknowledged attempt. The raw record remained Pending during the injected fault and the separate unresolved password-reset record survived. [Unchanged fixture on V5](../backend/node_modules/.cache/reztro-4a-access-v5-20261205/capacity-retry1.log) · [Corrected original case](evidence/step-4a-access-remediation-v5/acknowledged-write-storage-failure.png)

The additional guarded cases exercised real HTTP outcomes with a known local-record failure. In the successful case, Chrome received HTTP 200, showed the exact attempt as **Updated**, then retained the warning through a failed roster refresh, navigation and a failed local retry. In the rejection case, an authorized manager advanced the version, the owner's one request returned HTTP 409, and only the manager's change and audit persisted. Chrome retained **Rejected** through cancellation. Each case matched the local attempt ID to the UI, retained the unrelated unresolved record and completed local reconciliation without an additional POST. [New guarded regression log](../backend/node_modules/.cache/reztro-4a-access-v5-20261205/storage-browser.log) · [Updated with storage warning](evidence/step-4a-access-remediation-v5/updated-with-recovery-storage-warning.png) · [Rejected with storage warning](evidence/step-4a-access-remediation-v5/rejected-with-recovery-storage-warning.png)

## Previous failure classes and approved scope

| Requirement | Preservation evidence |
| --- | --- |
| A01, A02 and A03 | Dedicated access management, existing staff profile linkage and owner-controlled provisioning and credentials retain the established workflow. |
| A04 and A05 | Named selection, hidden targets, individual removal, cancellation, current and proposed roles, explicit owner role and delegation, successive reviews, fresh review, stale and genuine no-change, and partial and uncertain outcomes passed. |
| A06, A07 and A08 | Individual credentials, globally unique normalized usernames, immutable Restaurant IDs, current membership, department authorization and independent cross-dashboard sessions retain their approved model. The two-restaurant probe passed. |
| A09, A10, A11 and A12 | Password reset, deactivation and activation continue to use the accepted version and revocation rules. Correct audit attribution was verified for ordinary changes and rejected writes. Actual restaurant-specific Staff and Kitchen sign-in and real Kitchen sign-in error presentation remained covered. |

Company Platform, Restaurant Admin, Staff Dashboard, Kitchen Dashboard and Customer QR Menu retain the approved commercial workflows. The relevant runtime change is inside Restaurant Admin recovery. The accepted access, session, preparation, notifications, payment, ordering and receipt logic remains protected by the full developer verification and historical source fingerprints. [Acceptance matrix](STEP_4A_ACCESS_ACCEPTANCE_MATRIX.md) · [Feature preservation policy](../FEATURE_PRESERVATION_MATRIX.md) · [Permanent engineering standards](../IMPLEMENTATION_GUARDRAILS.md)

## Verification and durable checkpoints

| Additional check | Result | Exit |
| --- | --- | --- |
| [Six-case reproduction on V4](../backend/node_modules/.cache/reztro-4a-access-v5-20261205/red-model.log) | 2/6. Four expected contradictory terminal outcomes. | 1 |
| [Same six cases on V5](../backend/node_modules/.cache/reztro-4a-access-v5-20261205/green-model.log) | 6/6 | 0 |
| [V4 independent browser reproduction on V4](../backend/node_modules/.cache/reztro-4a-access-v5-20261205/capacity.log) | 3/5. Expected original assertion failure and its parent. | 1 |
| [Unchanged V4 independent browser fixture on V5](../backend/node_modules/.cache/reztro-4a-access-v5-20261205/capacity-retry1.log) | 5/5 | 0 |
| [Focused draft and storage fault units](../backend/node_modules/.cache/reztro-4a-access-v5-20261205/focused-review-all.log) | 29/29 | 0 |
| [Durable guarded acknowledgement cases](../backend/node_modules/.cache/reztro-4a-access-v5-20261205/storage-browser.log) | 3/3 | 0 |
| [Historical V3 outcome probe](../backend/node_modules/.cache/reztro-4a-access-v5-20261205/independent-outcomes.log) | 4/4 | 0 |
| [V4 operation continuity](../backend/node_modules/.cache/reztro-4a-access-v5-20261205/review-recovery.log) | 7/7 | 0 |
| [V3 reviewed state](../backend/node_modules/.cache/reztro-4a-access-v5-20261205/review-v2.log) | 9/9 | 0 |
| [Original repeated review](../backend/node_modules/.cache/reztro-4a-access-v5-20261205/independent-extra.log) | 4/4 | 0 |
| [Original stale bulk no-change](../backend/node_modules/.cache/reztro-4a-access-v5-20261205/original-recheck.log) | 4/4 | 0 |
| [Historical A04/A05 and two-restaurant probe](../backend/node_modules/.cache/reztro-4a-access-v5-20261205/review-access.log) | 3/3 | 0 |

| Developer category | Evidence | Result | Exit |
| --- | --- | --- | --- |
| Backend syntax | [Fresh](../backend/node_modules/.cache/reztro-4a-access-v5-20261205/syntax.log) | Pass | 0 |
| Backend unit and baseline tests | [Fresh](../backend/node_modules/.cache/reztro-4a-access-v5-20261205/backend.log) | 63/63 | 0 |
| Frontend units | [Fresh](../backend/node_modules/.cache/reztro-4a-access-v5-20261205/frontend.log) | 66/66 | 0 |
| Focused Kitchen units | [Fresh](../backend/node_modules/.cache/reztro-4a-access-v5-20261205/focused.log) | 8/8 | 0 |
| TypeScript baseline | [Fresh](../backend/node_modules/.cache/reztro-4a-access-v5-20261205/types.log) | 35 existing unused-declaration diagnostics, zero new | 0 |
| Five-entry production build | [Fresh](../backend/node_modules/.cache/reztro-4a-access-v5-20261205/build.log) | All five entries and local assets verified. Existing bundle-size and Browserslist warnings. | 0 |
| Route and event inventory | [Fresh](../backend/node_modules/.cache/reztro-4a-access-v5-20261205/inventory.log) | 135 active registrations, 133 unique | 0 |
| Application authentication and continuity | [Reused](../backend/node_modules/.cache/reztro-4a-access-independent-20261204/auth.log) | 9/9 | 0 |
| Socket.IO authorization and recovery | [Reused](../backend/node_modules/.cache/reztro-4a-access-independent-20261204/socket.log) | 38/38 | 0 |
| Original Phase 4A probes | [Reused](../backend/node_modules/.cache/reztro-4a-access-independent-20261204/probes.log) | 8/8 | 0 |
| Expanded Phase 4A probes | [Reused](../backend/node_modules/.cache/reztro-4a-access-independent-20261204/extra.log) | 7/7 | 0 |
| Phase 4A V2 probes | [Reused](../backend/node_modules/.cache/reztro-4a-access-independent-20261204/adjacent.log) | 4/4 | 0 |
| Financial and write integrity | [Reused](../backend/node_modules/.cache/reztro-4a-access-independent-20261204/write-audit.log) | 175/175 | 0 |
| Standalone Company Platform | [Reused](../backend/node_modules/.cache/reztro-4a-access-independent-20261204/platform.log) | 46/46 | 0 |
| Complete Firestore regression | [Reused](../backend/node_modules/.cache/reztro-4a-access-independent-20261204/firestore.log) | 389/389 | 0 |
| Full five-application Chrome with original Admin continuity assertion | [Fresh](../backend/node_modules/.cache/reztro-4a-access-v5-20261205/review-browser.log) | 49/49 | 0 |
| Employee Access integration | [Fresh](../backend/node_modules/.cache/reztro-4a-access-v5-20261205/access.log) | 7/7 | 0 |

All 61 consumed backend, lockfile, inventory, fixture, launcher and emulator inputs in each reused category matched the original independent fingerprint. The prior logs, exits and shutdown records also matched. The V5 Admin recovery model, UI, frontend tests and new standalone browser fixture are outside those suites' execution paths. Raw TypeScript typecheck still has the existing 35 diagnostics. [Verification ledger with commands, counts, input fingerprints and guarded teardown](../backend/node_modules/.cache/reztro-4a-access-v5-20261205/verification.json)

## Integrity, shutdown and release gates

Intake matched 272 V4 entries and all 51 protected files. The three modified submitted paths are the two Admin runtime files and the existing frontend operation tests. The preserved historical evidence includes the unchanged V4 independent report and its eight captures. V5 adds the standalone browser test, this report and three corrected captures. [Intake](../backend/node_modules/.cache/reztro-4a-access-v5-20261205/intake.json) · [V4 baseline manifest](STEP_4A_ACCESS_REMEDIATION_V4.sha256)

The approved eleven-step roadmap and production gates remain in force. D05 remains active. D06 awaits owner and accountant approval. QA-001 retains its accepted application-session closure. Fresh independent acceptance is required before progressing to 4B. Phase 4C, 4D and Step 5 also remain gated. Coordinated rollout, shared-origin review, physical device and printer validation, professional security review and the controlled pilot remain release requirements. [Roadmap](../ENGINEERING_ROADMAP.md) · [Decision register](../DECISION_REGISTER.md) · [QA register](QA_DEFECT_REGISTER.md)

All 17 applicable developer verification categories and the additional focused cases passed. Final integrity checked 287 manifest entries and all 51 protected files. Guarded tests used disposable loopback Firestore and synthetic fixtures. Final teardown found zero guarded Chrome or Firestore workers and zero listeners on the four guarded ports. [V5 source manifest](STEP_4A_ACCESS_REMEDIATION_V5.sha256) · [Final integrity](../backend/node_modules/.cache/reztro-4a-access-v5-20261205/manifest-verification.json) · [Guarded shutdown](../backend/node_modules/.cache/reztro-4a-access-v5-20261205/shutdown.json)

4A-ACCESS — V5 BOUNDED REMEDIATION COMPLETE

4A-ACCESS — SUCCESSFUL AND REJECTED ACKNOWLEDGEMENT CONSISTENCY VERIFIED

4A-ACCESS — STORAGE FAILURE MATRIX VERIFIED

4A-ACCESS — ALL PREVIOUS FAILURE CLASSES PRESERVED

4A-ACCESS — DEVELOPER VERIFICATION PASS

4A-ACCESS — READY FOR INDEPENDENT REACCEPTANCE

STOP FOR REVIEW.
