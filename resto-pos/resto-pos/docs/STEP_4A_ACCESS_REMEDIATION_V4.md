# Reztro 4A-ACCESS systematic remediation V4

5 December 2026. This remediation addresses the remaining A05 operation-outcome blocker in Restaurant Admin Access Management. The independent V3 report remains the record of its original FAIL verdict. A04 had already passed. [Independent V3 reacceptance](STEP_4A_ACCESS_INDEPENDENT_REACCEPTANCE_V3.md) · [V3 remediation](STEP_4A_ACCESS_REMEDIATION_V3.md)

## Original failure and corrected result

The unchanged independent probe reproduced the blocker before any runtime edits. The employee started as a Waiter at membership version 1. The owner's Cashier request was interrupted before reaching the server. A separately authorized manager then applied Cashier, advancing the persisted membership to version 2. The owner refreshed the roster and explicitly saved the reviewed Cashier proposal again. The roster matched and the application sent no additional write. The sole department-change audit entry belonged to the manager and the owner had no audit entry. On V3 the **Verified no change** outcome closed the editor and erased the earlier **Unconfirmed** reminder even though the saved roster and audit could not establish the owner's outcome. The browser probe exited 1 as expected. [Unchanged baseline probe](../backend/node_modules/.cache/reztro-4a-access-v4-20261205/red.log)

V4 stores the submitted attempt independently of the draft, current roster and latest result. The corrected browser run observed the same final role and membership version, the same sole manager audit entry and zero owner audit entries. **Verified no change** described the current observation while the earlier Cashier attempt and its access-history guidance remained visible. [Original failure assertion on V4](../backend/node_modules/.cache/reztro-4a-access-v4-20261205/independent-outcomes-retry1.log) · [Corrected screenshot](evidence/step-4a-access-remediation-v4/individual-unconfirmed-after-no-change.png)

## Operation lifecycle and reconciliation

The existing editor owns the original snapshot, latest authorized snapshot, explicit role and delegation choices, draft and reason. Existing version checks and preflight still determine when fresh review is required. Every actual write gets its own local reference before dispatch. The recovery record holds the action, employee identifiers, reviewed versions, department and delegation changes, and the submission time. The recovery panel displays records independently of the open editor, roster filters or latest bulk results. When present, the employee name and login come from the authorized roster. Credentials, authentication tokens and reasons stay outside the recovery record. [Preimplementation transition matrix](../backend/node_modules/.cache/reztro-4a-access-v4-20261205/operation-transitions.md) · [Operation model](../frontend/src/pages/admin/sub-pages/StaffManagement/employeeAccessOperations.ts) · [Access Management](../frontend/src/pages/admin/sub-pages/StaffManagement/EmployeeAccess.tsx)

| Event or result | Operation status and recovery | Effect on the current workflow |
| --- | --- | --- |
| Open, edit, switch, reset, cancel or close an editor | Existing attempts retain their status and target. | The draft follows the existing V3 editor rules. |
| Authorized roster read succeeds or fails | All earlier outcomes stay as recorded. | Show the latest verified state or explain that the read failed. |
| Verified no change | No attempt is created or resolved. | Report a match at the time of the roster check. No write, audit event or session invalidation. |
| Fresh review required | No attempt is created or resolved by the warning. | Retain explicit owner choices and require reconfirmation after material change. |
| Submit an eligible write | Register a distinct **Pending** attempt before dispatch. | Individual writes and each bulk target use the same tracking. |
| Exact successful acknowledgement | Resolve and remove only that attempt from recovery. | Report **Updated** for the acknowledged request. |
| Definitive request rejection | Resolve and remove only that attempt from recovery. | Report **Rejected** for that request and preserve applicable review guidance. |
| Transport error or ambiguous acknowledgement | Mark only that attempt **Unconfirmed**. | Show roster and access-history guidance. Further writes require a deliberate operator action. |
| Successful later write or peer update | Other unresolved attempts remain recoverable. | Report the new result independently and preserve attribution in the existing audit. |
| Navigate within the tab | Keep matching records. An in-flight request can still settle its own record. | Returning restores recovery independently of draft state. |
| Reload or reauthenticate in the same tab | A stored **Pending** attempt without its live request becomes **Unconfirmed**. | Render recovery only for the current authorized Admin actor and restaurant. |
| Dismiss an unresolved notice | Remove the selected notice and leave the outcome unknown. | The action changes neither employee permissions nor audit history. |
| Recovery storage unavailable or full | Decline the next write before dispatch, without evicting earlier notices. | Explain the problem. Read-only review and genuine no-change checks remain available. |

The boundary is the browser tab's session storage, with a separate namespace for each authenticated Admin account and immutable restaurant ID. Rendering, write admission and dismissal use the current authorized principal and access-management capability. Within a scope, the store allows up to 64 records and preserves existing notices when the limit is reached. Browser storage or tab-session loss ends this local recovery capability. Recovery does not synchronize across devices or tabs. The existing server audit provides attribution for committed operations and supplies no receipt keyed to these local references. The application therefore resolves automatically only on reliable acknowledgement of that specific request. A matching permission, timestamp or audit entry does not clear a notice. The operator can review the roster and access history and explicitly dismiss the notice when finished.

## Failure-class coverage

| Workflow | Evidence |
| --- | --- |
| Individual failure before dispatch reaches the server, peer convergence and a later no-change result | The exact independent assertion is preserved in the new durable fixture. It checks final permissions, version, original request count, absence of an owner audit and the manager's sole attribution. |
| Definitive rejection and peer divergence | A post-preflight change receives the expected version rejection. The proposed role and reason survive. The existing repeated-review case also covers divergent and convergent permissions across multiple reviews and one explicitly approved final update. |
| A committed write with lost acknowledgement | Guarded individual and bulk coverage checks committed state and audit evidence while retaining **Unconfirmed** for the browser attempt. The browser sends no automatic retry. |
| Successful or failed follow-up reads, repeated attempts and partial bulk completion | Guarded cases retain multiple attempts for the same employee. Other targets can receive confirmed outcomes. A failed final read leaves earlier evidence available, and a later roster read, filters and outcome replacements leave unrelated attempts intact. |
| Cancellation, reopening, another target, navigation and late acknowledgement | Guarded checks cover cancellation without mutation, switching employees without inherited draft choices, and leaving and reopening Access Management during a pending write. The acknowledgement settles exactly its own record. |
| Dismissal, reload and session isolation | Browser coverage shows that dismissal affects one attempt and explains that the outcome remains unknown. Reload restores unresolved attempts. Switching the restaurant or account in the same tab hides the previous scope. Reauthenticating into that scope restores it. |
| Adjacent account writes | Provisioning, activation, deactivation and credential reset now use the same tracking as department grants. Confirmed workflow behavior remains covered by guarded Employee Access integration. Units cover which fields are retained, distinct identities, unavailable storage, the cap and invalid stored data. |

Screenshots from disposable loopback Chrome show the recovery panel after a mixed bulk result, during a pending request after navigation and following a page reload. [Mixed bulk result](evidence/step-4a-access-remediation-v4/bulk-mixed-recovery.png) · [Pending after navigation](evidence/step-4a-access-remediation-v4/pending-after-navigation.png) · [Recovery after reload](evidence/step-4a-access-remediation-v4/unresolved-after-reload.png) · [Durable browser regression](../backend/test/employee-access-outcomes-browser.cjs) · [Focused operation units](../frontend/test/employee-access-operations.test.cjs)

## A01–A12 preservation

| ID | Verification scope |
| --- | --- |
| A01 | The owner and authorized delegate retain their dedicated Access Management entry. |
| A02 | Account association and employee identity stay intact through grant changes, review, cancellation and recovery. |
| A03 | Owner-controlled provisioning and password reset keep their accepted request and authorization contracts. Recovery excludes credential material. |
| A04 | The named bulk selection preserves hidden employees, employee and login identity, current and proposed roles, target removal and cancellation without mutation. |
| A05 | Repeated reviews preserve explicitly chosen roles, delegation and reason. Untouched roles follow current permissions. **Keep this role** and **Use current** remain available. Current-state verification and later updates leave earlier uncertain outcomes identifiable. |
| A06 | Individual credentials and the globally unique, normalized username requirement retain their accepted behavior. |
| A07 | Membership, department authorization and owner/delegate restrictions retain server enforcement. |
| A08 | Independent Staff and Kitchen grants remain supported. Untouched departments retain later authorized changes. |
| A09 | Activation, deactivation and credential recovery retain existing version checks and explicit actions. |
| A10 | Membership and credential versions continue to revoke prior HTTP and Socket.IO authority after access or credential changes. |
| A11 | Real writes retain their attributed audit events and reasons. Genuine no-change checks create no mutation or audit event. |
| A12 | Restaurant-specific Staff and Kitchen sign-in remain available. Initial Kitchen sign-in and genuine authentication errors retain their accepted presentation. |

Company Platform identity and entitlements, Restaurant Admin management, Staff service and settlement, Kitchen preparation and realtime projection, and Customer QR ordering and receipt recovery remain covered. The two-restaurant browser probe covers globally unique normalized logins, verified membership, department authorization and restaurant data separation. The approved eleven-step roadmap, engineering standards and five-application feature-preservation policy remain authoritative. D05 remains active. D06 awaits owner and accountant approval. QA-001 retains its accepted application-session closure. [Approved requirements](STEP_4A_ACCESS_ACCEPTANCE_MATRIX.md) · [Roadmap](../ENGINEERING_ROADMAP.md) · [Implementation guardrails](../IMPLEMENTATION_GUARDRAILS.md) · [Feature preservation](../FEATURE_PRESERVATION_MATRIX.md) · [Test strategy](../TEST_STRATEGY.md)

## Verification and checkpoints

| Additional focused check | Result | Exit | Evidence |
| --- | --- | --- | --- |
| Original independent outcome probe on V3 | Original A05 loss of recovery reproduced | 1 | [Baseline failure](../backend/node_modules/.cache/reztro-4a-access-v4-20261205/red.log) |
| Original independent outcome probe on final V4 | 4/4 | 0 | [Unchanged probe](../backend/node_modules/.cache/reztro-4a-access-v4-20261205/independent-outcomes-retry1.log) |
| Final focused draft and operation units | 17/17 | 0 | [Focused units](../backend/node_modules/.cache/reztro-4a-access-v4-20261205/focused-final.log) |
| Durable operation continuity Chrome | 7/7 | 0 | [Continuity regression](../backend/node_modules/.cache/reztro-4a-access-v4-20261205/review-recovery-retry1.log) |
| V3 reviewed-state Chrome | 9/9 | 0 | [Reviewed-state regression](../backend/node_modules/.cache/reztro-4a-access-v4-20261205/review-v2.log) |
| Original repeated individual review Chrome | 4/4 | 0 | [Repeated review](../backend/node_modules/.cache/reztro-4a-access-v4-20261205/independent-extra.log) |
| Original stale bulk no-change Chrome | 4/4 | 0 | [Original bulk assertions](../backend/node_modules/.cache/reztro-4a-access-v4-20261205/original-recheck.log) |
| Historical A04/A05 and the two-restaurant account model | 3/3 | 0 | [Two-restaurant and prior assertions](../backend/node_modules/.cache/reztro-4a-access-v4-20261205/review-access.log) |

An initial run of the additional continuity fixture passed four checks and exposed a locator timeout on a collapsed navigation label. Its cleanup overlapped the next case, which had counted a pending notice with the unresolved ones. The retry changed only the new fixture's navigation locator and unresolved selector. All substantive assertions passed on the retry. [Initial fixture attempt](../backend/node_modules/.cache/reztro-4a-access-v4-20261205/review-recovery.log) · [Final fixture attempt](../backend/node_modules/.cache/reztro-4a-access-v4-20261205/review-recovery-retry1.log)

| Baseline category | Evidence | Result | Exit |
| --- | --- | --- | --- |
| Backend syntax | [Fresh](../backend/node_modules/.cache/reztro-4a-access-v4-20261205/syntax.log) | Pass | 0 |
| Backend units | [Fresh](../backend/node_modules/.cache/reztro-4a-access-v4-20261205/backend.log) | 63/63 | 0 |
| Frontend units | [Fresh](../backend/node_modules/.cache/reztro-4a-access-v4-20261205/frontend-retry1.log) | 54/54 | 0 |
| Focused Kitchen preparation | [Fresh](../backend/node_modules/.cache/reztro-4a-access-v4-20261205/focused.log) | 8/8 | 0 |
| TypeScript baseline | [Fresh](../backend/node_modules/.cache/reztro-4a-access-v4-20261205/types-retry1.log) | 35 existing unused-declaration diagnostics, zero new | 0 |
| Route and event inventory | [Fresh](../backend/node_modules/.cache/reztro-4a-access-v4-20261205/inventory.log) | 135 registrations, 133 unique | 0 |
| Production build | [Fresh](../backend/node_modules/.cache/reztro-4a-access-v4-20261205/build.log) | Five production HTML entries and local assets verified. Existing chunk-size warning. | 0 |
| Authentication and continuity | [Reused](../backend/node_modules/.cache/reztro-4a-access-independent-20261204/auth.log) | 9/9 | 0 |
| Socket.IO authorization and recovery | [Reused](../backend/node_modules/.cache/reztro-4a-access-independent-20261204/socket.log) | 38/38 | 0 |
| Original Phase 4A probes | [Reused](../backend/node_modules/.cache/reztro-4a-access-independent-20261204/probes.log) | 8/8 | 0 |
| Phase 4A reacceptance probes | [Reused](../backend/node_modules/.cache/reztro-4a-access-independent-20261204/extra.log) | 7/7 | 0 |
| Phase 4A V2 probes | [Reused](../backend/node_modules/.cache/reztro-4a-access-independent-20261204/adjacent.log) | 4/4 | 0 |
| Financial and write integrity | [Reused](../backend/node_modules/.cache/reztro-4a-access-independent-20261204/write-audit.log) | 175/175 | 0 |
| Company Platform | [Reused](../backend/node_modules/.cache/reztro-4a-access-independent-20261204/platform.log) | 46/46 | 0 |
| Full Firestore regression | [Reused](../backend/node_modules/.cache/reztro-4a-access-independent-20261204/firestore.log) | 389/389 | 0 |
| Employee Access integration | [Fresh](../backend/node_modules/.cache/reztro-4a-access-v4-20261205/access.log) | 7/7 | 0 |
| Full five-application Chrome and original Admin continuity assertion | [Fresh](../backend/node_modules/.cache/reztro-4a-access-v4-20261205/review-browser.log) | 49/49 | 0 |

The eight reused suites passed independently. Each reuse check matched all 61 backend, lockfile, inventory, fixture, launcher and emulator inputs against the original fingerprint and exit and shutdown checkpoints. The new Admin editor logic and standalone browser fixture are outside those suites' execution paths. Fresh developer checkpoints record commands, complete source fingerprints, test counts, exit codes and applicable teardown. TypeScript's raw typecheck continues to report the 35 existing diagnostics. [Verification ledger](../backend/node_modules/.cache/reztro-4a-access-v4-20261205/verification.json)

The full guarded Chrome suite also exercised Staff ordering and settlement, historical Kitchen rendering and preparation, customer ordering, payment verification and receipt recovery. The separate two-restaurant probe verified correct and mismatched restaurant sign-ins, normalized duplicate rejection and quiet initial Kitchen sign-in. [Five-application Chrome](../backend/node_modules/.cache/reztro-4a-access-v4-20261205/review-browser.log) · [Two-restaurant verification](../backend/node_modules/.cache/reztro-4a-access-v4-20261205/review-access.log)

## Source integrity and release gate

All 252 submitted V3 entries and 51 protected files matched at intake. The V4 source delta is limited to three modified paths and three added source or test paths. The manifest also carries forward the prior V3 manifest, the independent report and its ten screenshots, and includes this report and the four corrected screenshots. Final integrity verified all 272 manifest entries and all 51 protected files. [Intake](../backend/node_modules/.cache/reztro-4a-access-v4-20261205/intake.json) · [V4 source manifest](STEP_4A_ACCESS_REMEDIATION_V4.sha256) · [Final integrity](../backend/node_modules/.cache/reztro-4a-access-v4-20261205/manifest-verification.json)

All 17 applicable developer categories and the additional focused checks passed. Guarded work used synthetic fixtures in disposable loopback Firestore. Final shutdown found zero guarded Chrome processes, zero guarded Firestore processes and zero listeners on the four checked ports. All 17 categories remain due for fresh independent verification. Phase 4B, 4C, 4D and Step 5 remain gated. Production still requires coordinated rollout, shared-origin security review, physical device and printer verification, professional security review and the controlled pilot. [Guarded shutdown](../backend/node_modules/.cache/reztro-4a-access-v4-20261205/shutdown.json) · [Accepted application-session boundary](STEP_4A_AUTH_INDEPENDENT_REACCEPTANCE.md)

4A-ACCESS — A05 SYSTEMATIC REMEDIATION V4 COMPLETE

4A-ACCESS — OPERATION OUTCOME CONTINUITY VERIFIED

4A-ACCESS — EXPLICIT OWNER INTENT PRESERVED

4A-ACCESS — DEVELOPER VERIFICATION PASS

MULTI-TENANT AUTHENTICATION — EXISTING MODEL PRESERVED

FIVE-APPLICATION FEATURE PRESERVATION VERIFIED

4A-ACCESS — READY FOR INDEPENDENT REACCEPTANCE

STOP FOR REVIEW.
