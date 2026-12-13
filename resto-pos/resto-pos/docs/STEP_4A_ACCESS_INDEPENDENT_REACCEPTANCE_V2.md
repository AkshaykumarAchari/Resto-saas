# Reztro 4A-ACCESS final independent reacceptance V2

5 December 2026. **FAIL.** A04 passes, and the original A05 stale bulk **No change** defect is resolved. A05 remains blocked because successive authoritative reviews can replace a role the owner explicitly selected in the individual editor. The focused browser confirmed the change to the draft. Phase 4B remains gated. [V2 remediation](STEP_4A_ACCESS_REMEDIATION_V2.md) · [Previous independent reacceptance](STEP_4A_ACCESS_INDEPENDENT_REACCEPTANCE.md)

## Confirmed A05 blocker in the individual editor

| Stage | Authoritative Staff role | Owner's proposed role shown in the editor |
| --- | --- | --- |
| The owner opened the editor and selected Cashier | Waiter | Cashier |
| A separately signed-in delegated manager set Cashier before the first save | Cashier, membership version 4 | Cashier, with **Fresh review required** |
| The manager set Helper before the second save | Helper, membership version 5 | **Helper**, with **Fresh review required** |

The owner never selected Helper. The second review showed the correct current role, but it also replaced the proposed Cashier role with Helper while keeping the original change reason. Both preflights sent zero owner mutations. The persisted role was the manager's Helper assignment, the unrelated Kitchen grant and employee profile remained intact, and the audit history attributed both changes to the manager. The owner's reason had no audit entry.

On the first refresh, the editor advances its reviewed baseline with `setEmployee(current)`. On the second refresh, the rebase compares the chosen Cashier value with that newer baseline. Because they match, the helper treats the Cashier choice as untouched and copies the latest Helper value into the draft. A refreshed current state and the owner's explicit changes must remain distinct across re-reviews. The owner should see Helper as current and Cashier as proposed until they change or cancel that proposal. [Individual preflight](../frontend/src/pages/admin/sub-pages/StaffManagement/EmployeeAccess.tsx#L113) · [Draft rebase](../frontend/src/pages/admin/sub-pages/StaffManagement/employeeBulkAccess.ts#L42) · [Independent scenario and assertion](../backend/node_modules/.cache/reztro-4a-access-independent-v2-20261205/independent-extra.cjs#L195) · [Observed versions and results](../backend/node_modules/.cache/reztro-4a-access-independent-v2-20261205/independent-extra.log)

The screenshots use synthetic fixtures. The connection banner in the individual screenshots remained visible after the preceding simulated roster-read failure. Both individual preflights obtained live roster responses. [Owner selected Cashier](evidence/step-4a-access-independent-reacceptance-v2/individual-explicit-choice.png) · [First refreshed review](evidence/step-4a-access-independent-reacceptance-v2/individual-first-review.png) · [Second refreshed review showing Helper](evidence/step-4a-access-independent-reacceptance-v2/individual-second-review.png)

## Bulk and adjacent findings

| Case | Fresh independent finding |
| --- | --- |
| Original stale bulk no-change defect | **PASS.** The unchanged original assertion observed a version 2 roster with Kitchen absent, zero owner mutations and no stale **No change** result. The durable suite showed the named employee, the new proposed **Grant**, the original reason and the retained selection. Only a second explicit confirmation made the grant and recorded its audit. |
| Cancellation after material change | **PASS.** Cancelling the renewed Kitchen review sent zero mutations and preserved the manager's removal, versions and audit history. |
| Genuine unchanged bulk row | **PASS.** The UI limited the result to the roster-check time. Only read operations occurred for the unchanged row, and its account versions and audit history matched afterwards. |
| Mixed batch after an intervening change | **PASS.** The post-write roster detected loss of access on a previously unchanged row. The row was named as requiring fresh review. The other employee's committed grant was acknowledged. |
| Mixed batch with unavailable final roster | **PASS.** A simulated read failure after a real commit yielded **Fresh review required** for the unverifiable row and **Updated** for the other employee. The operation sent one write, and audit history and unrelated access were checked. |
| Partial rejection after preflight | **PASS.** The timing adapter introduces the same credential reset as the submitted employee's actual POST is about to reach the server. The server rejected that employee's stale version and the other reviewed removal persisted. The original partial-result count, named rejection, unaffected permissions and preserved profile assertions all remained intact. |
| Lost mutation acknowledgement | **Partly verified.** Fresh focused units passed the outcome classifier. The developer's prior full Chrome case verified a real commit with a lost acknowledgement and one attempt. That case was not run in a fresh full browser suite after the early-stop gate triggered. |
| Reviewed-state comparisons | **Verified in focused units.** Identity, account linkage and eligibility, activation, both versions, department grants, delegation, ambiguous links and invalid role choices were checked. The full Employee Access integration suite still requires a fresh run. |
| Individual editor, single change | **PASS in the durable case.** The first stale save sent zero mutations. The editor displayed current permissions, kept the explicit Staff change and preserved the concurrent Kitchen grant on the second save. The repeated-change case above prevents acceptance of the complete contract. Individual no-change, cancellation and the full eligibility and version-conflict matrix were not independently completed. |

[Fresh bulk review](evidence/step-4a-access-independent-reacceptance-v2/stale-after.png) · [Cancellation](evidence/step-4a-access-independent-reacceptance-v2/stale-cancelled.png) · [Verified no change](evidence/step-4a-access-independent-reacceptance-v2/verified-no-change.png) · [Unverifiable mixed outcome](evidence/step-4a-access-independent-reacceptance-v2/mixed-unverifiable.png) · [Named partial result](evidence/step-4a-access-independent-reacceptance-v2/independent-bulk-partial-result.png)

The original A04/A05 fixture remains byte-identical. Review of the adapter found one timing-only change around the same peer credential reset and its HTTP 200 assertion. Before preflight, a material change must now block the batch. After preflight, the server must still handle a partial transaction conflict. The fresh focused tests demonstrated those separate behaviors. [Timing-only delta](../backend/node_modules/.cache/reztro-4a-access-v2-20261205/original-probe-timing.diff) · [Fresh partial conflict and two-restaurant log](../backend/node_modules/.cache/reztro-4a-access-independent-v2-20261205/review-access.log)

## A01–A12 acceptance status

| ID | Requirement | Independent finding on V2 |
| --- | --- | --- |
| A01 | Dedicated Restaurant Admin Access Management | **Verified in focused scope.** The owner opened the page and the separately signed-in delegate performed permitted access operations. Fresh complete authorization coverage remains pending. |
| A02 | Reuse employee records | **Verified in focused scope.** The original employee records retained their values after grants, conflicts and cancellation. Fresh linkage integration remains pending. |
| A03 | Owner-controlled individual accounts and credentials | **Verified in focused scope.** Synthetic accounts were provisioned by the owner, and an authorized credential reset produced the expected version conflict. |
| A04 | Department-wise employee selection | **PASS.** Complete named selection stayed visible under search, department and status filters. IDs and logins distinguished similar names. Removal of hidden targets, current and proposed roles, reason and cancellation were checked. |
| A05 | Grant and remove authorized employees | **FAIL.** Original bulk blocker is resolved and real grants, removal, partial outcomes and unchanged semantics passed. The individual editor loses an explicit role choice across two fresh reviews. |
| A06 | Individual credentials | **Verified in focused scope.** Correct restaurant credentials worked, the mismatched restaurant was denied and normalized duplicate username handling followed the global policy. |
| A07 | Explicit dashboard and role-specific authorization | **Partly verified.** Restaurant membership, authorized department entry and delegated Admin operations ran. The full role, capability and socket regressions remain pending. |
| A08 | Multiple departments | **Verified in focused scope.** Staff and Kitchen access coexisted. Removing Kitchen preserved Staff access and profiles. |
| A09 | Reset, recovery, deactivation and reactivation | **Partly verified.** The real credential reset conflicted as expected, and focused units checked active-state drift. Full lifecycle regression remains pending. |
| A10 | Revocation on access change | **Partly verified.** Kitchen rejected expired and replaced sessions, while independent Admin sessions remained valid. Fresh HTTP and Socket.IO revocation suites remain pending. |
| A11 | Individual attribution and audit | **Verified in focused scope.** Actual permission changes were audited to their actors and genuine unchanged operations produced no audit entry. |
| A12 | Restaurant-specific login and authorized profile | **Verified in focused scope.** Tenant-specific Staff and Kitchen sign-in and authorized profile display ran. Kitchen rendered normal initial entry and surfaced invalid credentials, connection failure, expiry and changed sessions. |

[Approved A01–A12 matrix](STEP_4A_ACCESS_ACCEPTANCE_MATRIX.md) · [Implementation and established baseline](STEP_4A_ACCESS_IMPLEMENTATION.md) · [Filtered review](evidence/step-4a-access-independent-reacceptance-v2/selected-under-filter.png) · [Quiet Kitchen sign-in](evidence/step-4a-access-independent-reacceptance-v2/kitchen-initial.png)

## Tenant and five-application preservation

The fresh two-restaurant probe passed with similar employee names, identical Employee IDs and shared synthetic fixture passwords. Own-restaurant sessions succeeded, a mismatched restaurant returned HTTP 401 and a normalized duplicate login returned HTTP 409 under the existing global policy. Immutable Restaurant IDs, current tenant membership, individual credentials, department authorization and separate dashboard sessions retain their accepted model. Restaurant-scoped username changes require separate owner approval. [Two-restaurant log](../backend/node_modules/.cache/reztro-4a-access-independent-v2-20261205/review-access.log)

| Application | Preservation evidence in this review |
| --- | --- |
| Company Platform | Platform source retained the accepted hashes and separate identity scope. Fresh Platform and integrated browser suites remain pending. |
| Restaurant Admin | Access Management, named selection and persisted or partial outcomes were exercised in Chrome. The A05 individual-editor blocker remains open. Fresh broad Admin and financial regressions remain pending. |
| Staff Dashboard | Restaurant-specific sign-in and scope, and Staff entitlement after Kitchen removal, passed within the focused checks. Fresh operational, receipt and payment regression remains pending. |
| Kitchen Dashboard | Fresh sign-in and error feedback passed. Station information, navigation and search, preparation states and quantities, Dine-In, Online and History, connection and refresh, sound selection, KOT and account flows retain the submitted source. The full fresh lifecycle and recovery checks remain pending. |
| Customer QR Menu | QR capability, ordering, payment, notifications and receipt recovery retain the accepted domain inputs. Fresh guarded browser and Firestore verification remains pending. |

The approved eleven-step roadmap and permanent commercial workflow and feature-preservation rules remain in force. D05 remains active, D06 awaits owner and accountant approval, and QA-001 retains its accepted application-session closure. Coordinated frontend/API rollout, shared-origin production review, physical device and printer checks, professional security review and a controlled pilot remain release gates. [Roadmap](../ENGINEERING_ROADMAP.md) · [Guardrails](../IMPLEMENTATION_GUARDRAILS.md) · [Feature preservation](../FEATURE_PRESERVATION_MATRIX.md) · [Test strategy](../TEST_STRATEGY.md) · [Decisions](../DECISION_REGISTER.md) · [QA register](QA_DEFECT_REGISTER.md) · [4A-AUTH limitations](STEP_4A_AUTH_INDEPENDENT_REACCEPTANCE.md)

## Fresh verification and integrity

| Check | Result | Exit |
| --- | --- | --- |
| [Unchanged original A05 failure-class probe](../backend/node_modules/.cache/reztro-4a-access-independent-v2-20261205/original-recheck.log) | 4/4 | 0 |
| [Durable reviewed-state browser suite](../backend/node_modules/.cache/reztro-4a-access-independent-v2-20261205/review-v2.log) | 6/6 | 0 |
| [Historical A04/A05 assertions and two-restaurant probe](../backend/node_modules/.cache/reztro-4a-access-independent-v2-20261205/review-access.log) | 3/3 | 0 |
| [Focused reviewed-state units](../backend/node_modules/.cache/reztro-4a-access-independent-v2-20261205/focused-review.log) | 7/7 | 0 |
| [Supplemental independent browser probe](../backend/node_modules/.cache/reztro-4a-access-independent-v2-20261205/independent-extra.log) | 2/4. Cancellation and unverifiable mixed results passed. The individual repeated-review assertion and its parent failed. | 1 |

The confirmed A05 blocker triggered the early-stop instruction before full verification. All 17 mandatory baseline categories remain pending fresh independent execution, including the full frontend, backend and Kitchen suites, type baseline, build and inventory, guarded five-app Chrome, Employee Access, authentication, Socket.IO, all three Phase 4A probes, financial and write integrity, standalone Platform and complete Firestore. Developer or historical passes do not count as fresh independent execution. [Commands, fingerprints, outcomes and pending categories](../backend/node_modules/.cache/reztro-4a-access-independent-v2-20261205/verification.json)

All 234 manifest entries and 51 protected files matched at intake and close. The comparison to the prior 215-entry manifest found three changed files, nineteen additions and zero removals. Historical evidence, original independent assertions and accepted backend business modules matched. No application runtime changed during this review. Browser checks used only synthetic fixtures in the guarded loopback Firestore project. Final teardown found zero guarded Chrome or Firestore processes or listeners on the four checked ports. [Submitted manifest](STEP_4A_ACCESS_REMEDIATION_V2.sha256) · [Intake](../backend/node_modules/.cache/reztro-4a-access-independent-v2-20261205/intake.json) · [Final integrity](../backend/node_modules/.cache/reztro-4a-access-independent-v2-20261205/final.json) · [Guarded shutdown](../backend/node_modules/.cache/reztro-4a-access-independent-v2-20261205/shutdown.json)

## Verdict and progression

**4A-ACCESS — INDEPENDENT REACCEPTANCE V2 FAIL**

A05 requires preservation of explicit individual role changes across successive authoritative reviews. Independent reacceptance and its mandatory fresh regressions remain open. Phase 4B, 4C, 4D and Step 5 remain gated.

STOP FOR REVIEW.
