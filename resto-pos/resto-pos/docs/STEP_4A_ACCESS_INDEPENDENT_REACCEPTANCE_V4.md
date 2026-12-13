# Reztro 4A-ACCESS final independent reacceptance V4

5 December 2026. **FAIL.** A04 remains passed. The original A05 case passes on V4. A05 remains blocked because a recovery-storage error can cause the live browser to mark a successfully acknowledged update **Unconfirmed**. Phase 4B remains gated. [V4 remediation](STEP_4A_ACCESS_REMEDIATION_V4.md) · [Independent V3 verdict](STEP_4A_ACCESS_INDEPENDENT_REACCEPTANCE_V3.md) · [Approved requirements](STEP_4A_ACCESS_ACCEPTANCE_MATRIX.md)

## Confirmed A05 blocker during acknowledgement persistence

| Evidence | Observed result |
| --- | --- |
| Initial state | The authorized owner opened a synthetic Waiter account at membership version 1 and explicitly proposed Cashier. A different employee already had a genuinely unconfirmed password-reset notice. |
| Successful authoritative write | The browser sent one POST, received HTTP 200 with `{ ok: true }`, and showed the target as updated. Firestore advanced the target to version 2 and recorded exactly one audit event with the owner's identity and the exact reason. |
| Local storage fault | Chrome accepted the initial Pending record. The test injected one browser storage exception during removal of the confirmed record. The previously unresolved reset entry remained intact. |
| Incorrect recovery state | The live page warned that it could not update the recovery notice and also displayed **Unconfirmed save** and unknown-outcome guidance for the same acknowledged Cashier attempt. The record still read **Pending** in session storage. |

The test observed the HTTP acknowledgement, the operator-facing update status, the stored membership and audit, and the incorrect recovery card for the exact employee. It also verified one mutation and one synthetic storage error. The application has reliable evidence for that attempt in the live tab. It needs to retain that outcome when the recovery record cannot be persisted, report the persistence fault separately and preserve genuinely unresolved records. This acceptance blocker does not require recovery across a lost browser tab or a server-side receipt. [Independent case](../backend/node_modules/.cache/reztro-4a-access-independent-v4-20261205/independent-storage.cjs#L220) · [Log and assertion](../backend/node_modules/.cache/reztro-4a-access-independent-v4-20261205/capacity.log) · [Recovery warning and incorrect card](evidence/step-4a-access-independent-reacceptance-v4/acknowledged-write-storage-failure.png)

`finishAccessAttempt()` tries to persist removal and unconditionally deletes the live request marker in `finally`. When persistence throws, the stored Pending record survives. The reader then treats that record as abandoned and relabels it Unconfirmed. The UI already has the positive acknowledgement and renders **Updated**, so the two parts of the same workflow conflict. [Live recovery read](../frontend/src/pages/admin/sub-pages/StaffManagement/employeeAccessOperations.ts#L94) · [Acknowledgement completion](../frontend/src/pages/admin/sub-pages/StaffManagement/employeeAccessOperations.ts#L120) · [Mutation and storage warning](../frontend/src/pages/admin/sub-pages/StaffManagement/EmployeeAccess.tsx#L160)

## Original A05 outcome-continuity result

The unchanged independent Chrome probe passed. The employee started as Waiter at membership version 1. The owner's Cashier request did not reach the server. A separately authorized manager assigned Cashier, advancing the membership to version 2. The owner refreshed and explicitly confirmed the reviewed proposal again. Chrome displayed **Verified no change**, sent no additional mutation and kept the targeted earlier **Unconfirmed save** and access-history guidance visible. The sole change audit belonged to the manager and zero owner change audits were recorded. [Original probe](../backend/node_modules/.cache/reztro-4a-access-independent-v3-20261205/independent-outcomes.cjs) · [Fresh log](../backend/node_modules/.cache/reztro-4a-access-independent-v4-20261205/independent-outcomes.log)

## Prior corrections and recovery scope

The durable V3 and V4 focused cases passed. Preflight and a stale transaction rejection preserve the proposed change and reason. Successive reviews retain explicit role and delegation choices, **Keep this role**, **Use current**, and current values for untouched departments. Named bulk selection retains employees hidden by filters, supports individual removal and cancellation, and shows current and proposed permissions. Stale no-change confirmation, post-write checks, failed roster reads, mixed results and partial rejection retain their distinct outcomes. The hashed original assertions remained unchanged. [V3 reviewed state](../backend/node_modules/.cache/reztro-4a-access-independent-v4-20261205/review-v2.log) · [Original repeated review](../backend/node_modules/.cache/reztro-4a-access-independent-v4-20261205/independent-extra.log) · [Original stale bulk](../backend/node_modules/.cache/reztro-4a-access-independent-v4-20261205/original-recheck.log)

The V4 cases exercised recovery after editor closure, cancellation, employee switching, search and filters, navigation, refresh, and subsequent writes. A delayed acknowledgement settled its own live attempt while separate records remained available. A same-tab account or restaurant switch hid the earlier scope. Returning to the authorized account restored matching notices. The abandoned-pending test verified that a record without its live request becomes Unconfirmed after reload. [Guarded recovery cases](../backend/node_modules/.cache/reztro-4a-access-independent-v4-20261205/review-recovery.log) · [Focused transition units](../backend/node_modules/.cache/reztro-4a-access-independent-v4-20261205/focused-review-all.log)

The browser stores scoped employee and action identifiers, reviewed versions, proposed role and delegation changes, time and a local reference. Current names and login details come from the authorized roster. Passwords, credential hashes, session tokens and the change reason are outside the recovery record. The recovery reference is local to the tab and has no corresponding server receipt. Clearing browser storage or closing the tab can end local recovery. Recovery has no cross-device synchronization. The server audit remains authoritative for attributed changes. [Recovery model](../frontend/src/pages/admin/sub-pages/StaffManagement/employeeAccessOperations.ts) · [Review scope and limits](STEP_4A_ACCESS_REMEDIATION_V4.md#operation-lifecycle-and-reconciliation)

[Unchanged V3 scenario corrected](evidence/step-4a-access-independent-reacceptance-v4/individual-unconfirmed-after-no-change.png) · [Pending during navigation](evidence/step-4a-access-independent-reacceptance-v4/pending-after-navigation.png) · [Recovery after reload](evidence/step-4a-access-independent-reacceptance-v4/unresolved-after-reload.png) · [Named selection under filters](evidence/step-4a-access-independent-reacceptance-v4/independent-bulk-hidden-selection.png)

## Capacity, storage and adjacent account operations

| Independent case | Finding |
| --- | --- |
| Mixed bulk reaches capacity mid-batch | At 63 stored notices, the first target committed and the second request was interrupted before delivery, filling the 64th slot. The third target was rejected before dispatch, with clear capacity guidance. Two requests were observed. Persisted versions, audit history and per-target outcomes matched. All 63 existing notices remained. |
| Roster, no change and dismissal at capacity | Roster refresh and a genuine no-change check remained available at 64 records. The check created no mutation, audit or version change. Dismissing one notice removed only its record and retained the explicit unknown-outcome explanation. |
| Damaged storage at admission | The browser exposed the unavailable-recovery warning, blocked the next affected write before dispatch and preserved the original corrupted bytes. The target's version, permissions and history stayed intact. |
| Storage fails after acknowledgement | **FAIL.** A confirmed request and its storage failure produced contradictory outcomes in the live tab. The existing unrelated unresolved notice remained. |
| Adjacent account reset | A guarded password reset committed while its acknowledgement was withheld. The panel identified the correct employee and action. The credential version advanced once, unrelated grants were unchanged, and one audit belonged to the owner. There was one request and no password, login, token or reason in the stored record. |
| Provisioning, activation and deactivation | The source routes these actions through the same tracked write path, and the underlying accepted server handlers matched. Focused fixtures provisioned individual accounts through the authorized endpoint. Fresh full account-status, lifecycle and revocation integration remains pending. |

[Independent capacity and account cases](../backend/node_modules/.cache/reztro-4a-access-independent-v4-20261205/independent-storage.cjs) · [Capacity guidance and mixed results](evidence/step-4a-access-independent-reacceptance-v4/mixed-capacity-rejection.png) · [Password reset with lost acknowledgement](evidence/step-4a-access-independent-reacceptance-v4/account-reset-missing-ack.png)

## A01–A12 independent results

| ID | Approved requirement | Result in this review |
| --- | --- | --- |
| A01 | Dedicated Admin Access Management | Focused pass. Actual owner and explicitly delegated workflows operated in the secured Admin application. Full route and capability regression is pending. |
| A02 | Reuse employee records | Focused pass. Existing profile linkage and unrelated data survived role changes, rejection, cancellation and uncertainty. Complete linkage and concurrency integration is pending. |
| A03 | Owner-controlled individual accounts and credentials | Focused pass. Authorized provisioning and password reset exercised current server contracts. Full fresh credential integration is pending. |
| A04 | Department-wise employee selection | **PASS.** Named selection, hidden targets, reviewed permissions, individual removal and cancellation remained intact. |
| A05 | Grant and remove authorized employees with truthful outcomes | **FAIL.** Prior stale-review, explicit-intent and follow-up no-change cases passed. Storage failure during an acknowledged write incorrectly relabels the exact attempt Unconfirmed. |
| A06 | Individual credentials | Focused pass. Normalized global usernames and independent credentials passed the two-restaurant case. Full authentication regression is pending. |
| A07 | Explicit dashboard and functional authorization | Focused pass. Restaurant-specific Staff and Kitchen access and delegated Admin scope passed. Comprehensive authorization and changed-capability checks are pending. |
| A08 | Multiple departments | Focused pass. Independent Staff and Kitchen grants coexisted. Reviewed changes preserved untouched grants. Full integration is pending. |
| A09 | Password reset, activation and deactivation | Partial. The reset with a lost acknowledgement committed with the correct target and audit. Full activation, deactivation and credential-recovery integration is pending. |
| A10 | Revocation on access change | Partial. Focused Kitchen expiry, account replacement and session-scope cases passed. Fresh version revocation and Socket.IO regression are pending. |
| A11 | Attribution and audit | Focused pass. Owner commits carried the exact reason, the original matching change belonged to the manager, and genuine no-change checks made no write or audit entry. Full integration and financial write audit are pending. |
| A12 | Restaurant-specific sign-in and authorized profile | Focused pass. Linked Staff and Kitchen sign-in, initial Kitchen feedback, authorized employee and restaurant presentation, and genuine errors passed. Full five-application Chrome is pending. |

## Multi-tenant authentication and five-application preservation

The established two-restaurant probe passed with matching synthetic Employee IDs, names and fixture passwords. Owned restaurant sessions succeeded, a wrong-restaurant sign-in returned HTTP 401 and a normalized duplicate username returned HTTP 409. The current immutable Restaurant ID, globally unique normalized login, individual credential and current membership model remains in place. The V4 recovery probe checked ordinary logout and reauthentication to two accounts and two restaurants in the same tab. No earlier notice appeared in the other scope. Fresh wider authorization coverage remains pending. [Two-restaurant probe](../backend/node_modules/.cache/reztro-4a-access-independent-v4-20261205/review-access.log) · [Scoped recovery](../backend/node_modules/.cache/reztro-4a-access-independent-v4-20261205/review-recovery.log)

| Application | Preservation evidence and pending checks |
| --- | --- |
| Company Platform | Source for independent identity, tenant onboarding, entitlement, subscription and audit matched. Fresh Platform and broad Chrome are pending. |
| Restaurant Admin | Focused employee access, tenant account scope and attributed writes passed apart from the A05 recovery fault. Broad Admin workflow and finance regressions are pending. |
| Staff Dashboard | Focused independent sign-in and restaurant membership passed. Service, assignment, order, settlement, receipts and sign-out retain their submitted source. Broad runtime verification is pending. |
| Kitchen Dashboard | Focused sign-in, profile, expiration and error feedback passed. The source retained station and account information, navigation, search, New/In Progress/Ready, Dine-In/Online/History, refresh and connection, alert sounds, quantities, KOT, sign-out, explicit preparation and command recovery. Fresh full lifecycle and browser regression are pending. |
| Customer QR Menu | Per-sitting authorization, ordering, notifications, payments and receipt recovery retain their accepted source. Fresh broad browser and Firestore exercise is pending. |

[Feature preservation policy](../FEATURE_PRESERVATION_MATRIX.md) · [KDS preservation inventory](STEP_4_KDS_FEATURE_PRESERVATION_MATRIX.md) · [Initial Kitchen sign-in](evidence/step-4a-access-independent-reacceptance-v4/independent-kds-before-sign-in.png)

## Fresh execution, fingerprints and shutdown

| Check | Tests passed | Exit |
| --- | --- | --- |
| [Focused draft and operation units](../backend/node_modules/.cache/reztro-4a-access-independent-v4-20261205/focused-review-all.log) | 17/17 | 0 |
| [Original V3 outcome probe](../backend/node_modules/.cache/reztro-4a-access-independent-v4-20261205/independent-outcomes.log) | 4/4 | 0 |
| [Submitted operation-continuity Chrome](../backend/node_modules/.cache/reztro-4a-access-independent-v4-20261205/review-recovery.log) | 7/7 | 0 |
| [V3 reviewed-state Chrome](../backend/node_modules/.cache/reztro-4a-access-independent-v4-20261205/review-v2.log) | 9/9 | 0 |
| [Original repeated-review probe](../backend/node_modules/.cache/reztro-4a-access-independent-v4-20261205/independent-extra.log) | 4/4 | 0 |
| [Original stale bulk probe](../backend/node_modules/.cache/reztro-4a-access-independent-v4-20261205/original-recheck.log) | 4/4 | 0 |
| [Historical A04/A05 and two-restaurant probe](../backend/node_modules/.cache/reztro-4a-access-independent-v4-20261205/review-access.log) | 3/3 | 0 |
| [Independent storage, capacity and account Chrome](../backend/node_modules/.cache/reztro-4a-access-independent-v4-20261205/capacity.log) | 3/5. One substantive case failed and its parent therefore failed. | 1 |

The confirmed blocker triggered the required early stop. All 17 full categories remain pending fresh independent execution. These are backend syntax and units, frontend units, focused Kitchen units, TypeScript baseline, production build, route and event inventory, Employee Access integration, authentication and continuity, Socket.IO, full five-application Chrome, all three Phase 4A probe sets, financial and write integrity, standalone Company Platform and complete Firestore regression. Prior developer and historical runs received no credit for these outstanding checks. [Commands, counts, exits, input fingerprints and pending categories](../backend/node_modules/.cache/reztro-4a-access-independent-v4-20261205/verification.json)

All 272 submitted entries and 51 protected files matched at intake and close. Compared with the 252-entry V3 baseline, three files changed, 20 paths were added and zero baseline paths were removed. The accepted backend business modules, historical report and screenshots, and the original independent adapters and probes matched their recorded hashes. The original A05 assertions remained intact. The fixture revision uses a collapsed-sidebar-safe locator and counts only actual Unconfirmed records in the scope case. It still asserts exact request and outcome identity and account and tenant isolation. The review made no application runtime changes. All guarded tests ran with synthetic data in disposable loopback Firestore. Final teardown found zero guarded Chrome processes, zero guarded Firestore processes and zero listeners on the four monitored ports. [Submitted manifest](STEP_4A_ACCESS_REMEDIATION_V4.sha256) · [Intake](../backend/node_modules/.cache/reztro-4a-access-independent-v4-20261205/intake.json) · [Final integrity](../backend/node_modules/.cache/reztro-4a-access-independent-v4-20261205/final.json) · [Fixture comparison](../backend/node_modules/.cache/reztro-4a-access-independent-v4-20261205/fixture-comparison.diff) · [Shutdown](../backend/node_modules/.cache/reztro-4a-access-independent-v4-20261205/shutdown.json)

## Verdict and progression

**4A-ACCESS — INDEPENDENT REACCEPTANCE V4 FAIL**

A05 requires truthful reporting when a live tab receives an exact acknowledgement and then encounters a recovery-storage failure. All fresh mandatory independent regression categories remain due. Phase 4B, 4C, 4D and Step 5 remain gated. The approved eleven-step roadmap and commercial workflow and preservation rules remain in force. D05 remains active. D06 awaits owner and accountant approval. QA-001 retains its accepted application-session closure. Coordinated rollout, shared-origin production security review, physical device and printer checks, professional security review and the controlled pilot remain release gates. [Roadmap](../ENGINEERING_ROADMAP.md) · [Guardrails](../IMPLEMENTATION_GUARDRAILS.md) · [Decision register](../DECISION_REGISTER.md) · [QA register](QA_DEFECT_REGISTER.md)

STOP FOR REVIEW.
