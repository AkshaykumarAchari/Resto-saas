# Reztro 4A-ACCESS final independent reacceptance V5

6 December 2026. **PASS.** The V5 acknowledgement and recovery-persistence correction satisfies the approved A01–A12 requirements. All 17 fresh independent regression categories passed. The V4 FAIL report remains the historical record of the original acknowledgement defect. Phase 4B awaits owner authorization. [Submitted V5 remediation](STEP_4A_ACCESS_REMEDIATION_V5.md) · [V4 independent verdict](STEP_4A_ACCESS_INDEPENDENT_REACCEPTANCE_V4.md) · [Approved requirements](STEP_4A_ACCESS_ACCEPTANCE_MATRIX.md)

## Source review and intake

Independent SHA-256 verification matched all 287 submitted files and 51 protected files. Comparison with the V4 manifest found three changed paths, fifteen additions and zero removals. The changed runtime files are the Admin Access Management component and its local operation model. The third changed file extends the operation tests. Backend employment and audit logic, authentication, ordering, preparation and payment sources matched the submitted and applicable prior hashes. The V4 acceptance report and eight captures, the V3 evidence and the historical independent fixture hashes matched. This acceptance review made no application runtime changes. [V5 manifest](STEP_4A_ACCESS_REMEDIATION_V5.sha256) · [V4 manifest](STEP_4A_ACCESS_REMEDIATION_V4.sha256) · [Independent intake](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/intake.json)

The implementation records the outcome before attempting to change browser storage. When the same operation remains Pending in storage because cleanup could not complete, the live view reports the observed result for that exact attempt. A separate storage warning describes the failed cleanup. The read path uses an authorized, scope-matched last-known snapshot during read failures. Write admission still requires current authorization and a newly persisted Pending reservation. The bookkeeping retry works on local records and has no path to the employee mutation API. [Local operation model](../frontend/src/pages/admin/sub-pages/StaffManagement/employeeAccessOperations.ts) · [Access Management](../frontend/src/pages/admin/sub-pages/StaffManagement/EmployeeAccess.tsx)

## Original V4 acknowledgement defect

The unchanged independent fixture passed all five tests on rerun. The owner issued one department update, Chrome received HTTP 200 with `{ ok: true }`, membership advanced from 1 to 2, and access history showed one attributed owner audit with the exact reason. An injected storage exception left the same attempt Pending in browser storage. The live page displayed the update and its separate recovery-storage warning. It kept the unrelated unresolved reset notice and displayed no Unconfirmed card for the acknowledged employee. The other subtests covered the 64-record admission cap, mixed bulk results, malformed storage and a committed reset with an interrupted acknowledgement.

The first invocation passed two substantive cases before the parent timed out. Its process checkpoint records an interrupted run and clean emulator shutdown. The acknowledgement assertion did not execute in that attempt. The successful rerun used the same fixture bytes and assertions. [Interrupted attempt](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/capacity.log) · [Unchanged fixture](../backend/node_modules/.cache/reztro-4a-access-independent-v4-20261205/independent-storage.cjs) · [Successful independent rerun](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/capacity-retry1.log)

The additional guarded acknowledgement suite independently passed both outcomes. In the HTTP 200 case, one owner POST produced version 2 and one authorized audit. Chrome kept **Updated** visible through a failed roster refresh, navigation and a failed local retry. In the definitive HTTP 409 case, the manager's concurrent authorized update advanced the membership to 2. The owner sent one POST, received `VERSION_CONFLICT`, and had no attributed change audit. Chrome kept **Rejected** visible through cancellation. Each case matched the exact local attempt ID, preserved the unrelated unresolved notice, and retried storage without sending any additional mutation. [Fresh acknowledgement suite](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/storage-browser.log) · [Original scenario on V5](evidence/step-4a-access-independent-reacceptance-v5/acknowledged-write-storage-failure.png) · [Updated with storage warning](evidence/step-4a-access-independent-reacceptance-v5/updated-with-recovery-storage-warning.png) · [Rejected with storage warning](evidence/step-4a-access-independent-reacceptance-v5/rejected-with-recovery-storage-warning.png)

## Deterministic storage checks

All six original storage-fault cases and all 29 draft and storage units passed independently. The matrix covered failed `getItem`, `setItem` and `removeItem`, admission refusal, all acknowledgement states, repeated retries, successful local reconciliation, dismissal failure, mixed attempts and preservation of the unrelated records. Exact known results survived failure while genuinely uncertain attempts stayed visible. Tests exercised the 64-record limit per scope and the eight-scope live registry, including refusal to reserve a new scope when all live slots were needed. Clean cached scopes may release their in-memory snapshot while their persisted notices remain. [Six-case replay](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/model-replay.log) · [Focused units](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/focused-review-all.log)

## Approved same-tab boundary

The additional independent browser probe blocked removal of the sole recovery record after a real HTTP 200 acknowledgement. It then injected a scoped storage read error. The current document still showed **Updated** and the storage-unavailable warning. An attempted update to a second employee was refused before dispatch, with no membership or audit change for that employee. After a full reload, the same original local attempt reference appeared under **Unconfirmed save**, with guidance to consult the roster and access history. The browser retrieved the attributed history. Direct Firestore reads verified the one owner audit, version 2 and the unchanged Kitchen grant. The browser sent one department POST in the entire scenario.

The first supplemental invocation used the roster-only refresh to trigger a storage read and timed out at the expected storage indication. The retry exercised the actual recovery read through **Retry recovery storage**. It retained the substantive acknowledgement, reservation, reload and audit assertions. The fixtures and logs retain both attempts. [Initial supplemental fixture](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/independent-boundary.cjs) · [Initial diagnostic log](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/boundary.log) · [Final fixture](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/independent-boundary-retry.cjs) · [Successful independent run](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/boundary-retry1.log) · [Known outcome during a storage read failure](evidence/step-4a-access-independent-reacceptance-v5/known-outcome-during-storage-unavailability.png) · [Reload guidance](evidence/step-4a-access-independent-reacceptance-v5/unconfirmed-with-guidance-after-full-reload.png)

Recovery evidence is local to the authorized browser tab and keyed by restaurant and actor. After a full reload, failed cleanup can leave a record whose outcome the new document cannot establish locally. The authoritative roster and history provide separate state and attribution. The local reference conveys no server-issued receipt and does not synchronize across devices. Server receipts or cross-device handoff would be separate optional work requiring owner approval.

## Historical A04 and A05 corrections

The original V3 outcome probe passed. The owner's interrupted request did not reach the server. A separate manager's update advanced the target once and supplied the only attributed audit. The owner later verified no change without another POST. The earlier Unconfirmed notice stayed visible. Reviewed-state Chrome preserved **Keep this role**, **Use current**, explicit role and delegation choices, the change reason, and untouched departments through successive authoritative reads. It also preserved the editor's recovery notice on cancellation and exercised mixed and partial results and stale review refusal. The V4 continuation suite independently checked multiple attempts, account and restaurant scoping, same-document navigation and reload behavior. [V3 outcome trace](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/independent-outcomes.log) · [Reviewed-state cases](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/review-v2.log) · [V4 continuation cases](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/review-recovery.log) · [Original repeated-review assertions](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/independent-extra.log)

The established bulk probe began with two selected employees and one visible row. The confirmation named both. Both intended grants and audits persisted on the first save. In the later stale batch, one employee updated and the declined employee remained named. Staff grants and original profiles stayed intact. The retained tests also cover individual target removal and cancellation without a mutation. [Original stale no-change assertions](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/original-recheck.log) · [Bulk and tenant trace](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/review-access.log) · [Named selection with a hidden target](evidence/step-4a-access-independent-reacceptance-v5/independent-bulk-hidden-selection.png)

## Multi-tenant authentication

The two-restaurant probe used separate restaurant and employee accounts with matching synthetic employee names, Employee IDs and fixture passwords. Each employee authenticated in their own restaurant with a distinct individual login. A normalized duplicate returned HTTP 409 and a mismatched restaurant returned HTTP 401. The Staff and Kitchen roles stayed department specific. The Admin recovery scope used the same restaurant and actor boundary. Kitchen displayed the linked restaurant context and kept its initial sign-in quiet. [Two-restaurant evidence](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/review-access.log) · [Scoped recovery cases](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/review-recovery.log) · [Initial Kitchen sign-in](evidence/step-4a-access-independent-reacceptance-v5/independent-kds-before-sign-in.png)

## Fresh focused execution

| Check | Tests passed | Exit |
| --- | --- | --- |
| [Draft and storage fault units](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/focused-review-all.log) | 29/29 | 0 |
| [Six original storage-fault cases](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/model-replay.log) | 6/6 | 0 |
| [Unchanged V4 independent storage fixture](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/capacity-retry1.log) | 5/5 | 0 |
| [Guarded acknowledgement consistency](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/storage-browser.log) | 3/3 | 0 |
| [Independent read fault and reload boundary](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/boundary-retry1.log) | 2/2 | 0 |
| [Original V3 outcome continuity](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/independent-outcomes.log) | 4/4 | 0 |
| [V4 operation continuity](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/review-recovery.log) | 7/7 | 0 |
| [V3 reviewed-state Chrome](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/review-v2.log) | 9/9 | 0 |
| [Original repeated review](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/independent-extra.log) | 4/4 | 0 |
| [Original stale bulk no-change](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/original-recheck.log) | 4/4 | 0 |
| [Historical A04/A05 and two restaurants](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/review-access.log) | 3/3 | 0 |

## A01–A12 independent results

Each of the twelve requirements passed within the approved acceptance scope.

| ID | Approved requirement | Independent evidence |
| --- | --- | --- |
| A01 | Dedicated Admin Access Management | The owner and specifically delegated manager exercised the dedicated page and authorized workflows. The ordinary manager lacked Access Management authority. |
| A02 | Reuse existing employee records | Ten existing profiles started without implicit authorization. Concurrent provisioning linked one account to the existing profile. Ambiguous historical links required review. |
| A03 | Owner-controlled individual accounts and credentials | Authorized owner provisioning and reset succeeded under the existing individual credential policy. Duplicate normalized login and unauthorized administration were rejected. |
| A04 | Department-wise employee selection | Named bulk targets remained visible in confirmation under filtering. The reviewer exercised one-target removal and cancellation, and verified the intended writes. |
| A05 | Grant and remove authorized employee access | The selected five employees gained Kitchen access. Removal fenced old authority while preserving other grants. Stale review, genuine no-change, partial results, explicit intent and all acknowledgement consistency cases passed. |
| A06 | Individual credentials | Individual accounts authenticated separately. Reset revoked the prior credential and kept the employee history. |
| A07 | Explicit dashboard and functional authorization | Delegation retained its tenant and role limits. An authorized Cleaner signed in without order-creation capability. Affected routes and sockets enforced selected department authority. |
| A08 | Multiple departments | The two-restaurant and integration cases verified separate Staff and Kitchen grants and preservation of unaffected access during removal. |
| A09 | Reset, recovery and account status | Credential reset, deactivation and reactivation revoked the appropriate existing sessions and preserved staff records. |
| A10 | Revocation on access change | Department removal invalidated old HTTP and Socket.IO authority. Old sessions remained fenced after membership and credential changes. |
| A11 | Attribution and audit | Verified grants, the interrupted reset, positive acknowledgement, rejection and no-change cases used the expected actors, versions and audit counts. |
| A12 | Restaurant-specific sign-in and authorized profile | Own restaurant sessions and wrong-restaurant rejection passed. The linked Staff and Kitchen flows showed real employee and restaurant context. |

[Employee Access integration](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/access.log) · [Approved requirements](STEP_4A_ACCESS_ACCEPTANCE_MATRIX.md) · [Two-restaurant verification](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/review-access.log)

## Five-application preservation

The five production entry points built successfully. Guarded Chrome independently exercised all five in one browser with separate sign-in, refresh, logout and replacement-session behavior. The original Admin continuity assertion passed. [Build verification](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/build.log) · [Five-application Chrome](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/review-browser.log) · [Feature preservation policy](../FEATURE_PRESERVATION_MATRIX.md)

| Application | Fresh browser evidence |
| --- | --- |
| Company Platform | Separate identity, client approval and immutable restaurant ID, owner activation, entitlements, subscription previews, suspension and reactivation, administrator recovery, revenue and audit. |
| Restaurant Admin | Employee directory and provisioning, selected department updates, assignments, menu and table operations, QR regeneration with audit and protected profile continuity. |
| Staff Dashboard | Individual linked sign-in and profile, assigned orders and assistance, cashier verification, receipt handling and authorized force-close with unpaid history retained. |
| Kitchen Dashboard | Restaurant-linked profile and current authorization, explicit item and order preparation, KOT historical quantities, historical order-type rendering and authorized notifications. Station, navigation, search, states, filters, refresh, sounds, KOT and recovery sources matched the submitted baseline. |
| Customer QR Menu | Scoped enrollment, authoritative order creation, realtime updates, D05 payment verification, terminal receipt recovery and reconnect without reopening the sitting. |

[Company Platform](evidence/step-4a-access-independent-reacceptance-v5/reztro-platform01b-dashboard-1440.png) · [Authorized Staff profile](evidence/step-4a-access-independent-reacceptance-v5/reztro-4a-access-staff-profile.png) · [Authorized Kitchen profile](evidence/step-4a-access-independent-reacceptance-v5/reztro-4a-access-kitchen-profile.png)

## Fresh independent regression

| Category | Result | Exit |
| --- | --- | --- |
| [Backend syntax](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/syntax.log) | Pass | 0 |
| [Backend unit and baseline tests](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/backend.log) | 63/63 | 0 |
| [Frontend units](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/frontend.log) | 66/66 | 0 |
| [Focused Kitchen preparation](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/focused.log) | 8/8 | 0 |
| [TypeScript baseline](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/types.log) | 35 existing unused-declaration diagnostics, zero new | 0 |
| [Five-entry production build](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/build.log) | All five HTML entries and local assets verified | 0 |
| [Route and event inventory](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/inventory.log) | 135 active registrations and 133 unique registrations | 0 |
| [Employee Access integration](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/access.log) | 7/7 | 0 |
| [Application authentication and continuity](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/auth.log) | 9/9 | 0 |
| [Socket.IO](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/socket.log) | 38/38 | 0 |
| [Five-application Chrome with original Admin continuity assertion](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/review-browser.log) | 49/49 | 0 |
| [Original Phase 4A probes](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/probes.log) | 8/8 | 0 |
| [Expanded Phase 4A failure-class probes](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/extra.log) | 7/7 | 0 |
| [Phase 4A V2 recipient and dispatch probes](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/adjacent.log) | 4/4 | 0 |
| [Financial and write integrity](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/write-audit.log) | 175/175 | 0 |
| [Standalone Company Platform](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/platform.log) | 46/46 | 0 |
| [Complete Firestore regression](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/firestore.log) | 389/389 | 0 |

The ledger records the fresh command, input fingerprints, count, exit and teardown for each executed suite. All 17 full categories and all 11 focused categories passed with no cancelled or skipped cases in the successful runs. Prior developer execution contributed zero categories. [Independent verification ledger](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/verification.json)

## Final integrity, shutdown and authorization gate

Final integrity rechecked all 287 submitted entries and all 51 protected files. Every guarded suite used the disposable loopback project and synthetic data. Final teardown found zero guarded Chrome processes, zero guarded Firestore processes and zero listeners on the four monitored ports. [Final integrity](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/final.json) · [Final guarded shutdown](../backend/node_modules/.cache/reztro-4a-access-independent-v5-20261206/shutdown.json)

The eleven-step roadmap and permanent five-application preservation standards remain in force. D05 remains active. D06 awaits owner and accountant approval. QA-001 retains its accepted application-session closure. Production readiness still requires coordinated rollout, shared-origin security review, physical device and printer checks, professional security review and the controlled pilot. Phase 4B is ready for separate owner authorization. Phase 4C, 4D and Step 5 remain gated. [Roadmap](../ENGINEERING_ROADMAP.md) · [Decision register](../DECISION_REGISTER.md) · [Guardrails](../IMPLEMENTATION_GUARDRAILS.md) · [QA register](QA_DEFECT_REGISTER.md)

4A-ACCESS — INDEPENDENT REACCEPTANCE V5 PASS

4A-ACCESS — ALL 12 REQUIREMENTS VERIFIED

4A-ACCESS — ALL PREVIOUS FAILURE CLASSES VERIFIED

4A-ACCESS — ACKNOWLEDGEMENT AND PERSISTENCE CONSISTENCY VERIFIED

MULTI-TENANT AUTHENTICATION — EXISTING MODEL VERIFIED

FIVE-APPLICATION FEATURE PRESERVATION VERIFIED

4A-ACCESS — COMPLETE

READY FOR PHASE 4B — AWAITING OWNER AUTHORIZATION

STOP FOR REVIEW.
