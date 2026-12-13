# Reztro 4A-ACCESS final independent reacceptance

5 December 2026. **FAIL.** The original A04 filtered-selection defect is resolved. A05 remains blocked because the Admin bulk results can report **No change** after an authorized concurrent update removed the access the owner reviewed. The fresh preflight already had the current permissions. Phase 4B remains gated. [Remediation submission](STEP_4A_ACCESS_REMEDIATION.md) · [Original independent acceptance](STEP_4A_ACCESS_INDEPENDENT_ACCEPTANCE.md)

## Confirmed A05 blocker

1. The owner selected the synthetic employee `ALLOC-ONE` and reviewed keeping the Kitchen employee role. The display showed the existing Kitchen grant and **No change** at membership version 1.
2. A separately authenticated manager with delegated Access Management authority removed Kitchen access for the same employee through the normal authorized department update. The transaction returned HTTP 200. The audited actor was that manager, the membership advanced to version 2, and the Staff Waiter grant stayed in place.
3. The owner confirmed the open review. Its fresh roster response returned HTTP 200 with version 2 and no Kitchen grant. The browser sent zero mutations from the owner for this confirmation. The UI cleared the selection and reported **No change** without directing the owner to review the changed permission. A subsequent authoritative read still showed no Kitchen access. Both employee records remained intact.

The preflight computes the latest review, then uses it to compare eligibility, name, Employee ID and login. The outcome loop walks the earlier review. It skips versioned writes for old **No change** rows without checking whether the latest row still satisfies the intent. Consequently, the optimistic version check that protects real writes cannot catch this case. Correct handling must surface the changed permission and let the owner review it before any new grant. A genuine no-change row can still complete without a write. [Preflight and result handling](../frontend/src/pages/admin/sub-pages/StaffManagement/EmployeeAccess.tsx#L119) · [Independent concurrency assertion](../backend/node_modules/.cache/reztro-4a-access-reacceptance-20261205/review-adjacent-confirm.cjs#L157) · [Live result and version evidence](../backend/node_modules/.cache/reztro-4a-access-reacceptance-20261205/review-adjacent-confirm.log)

The first capture shows the intended access before the other manager acts. The second shows the outcome when it first appears, before the roster refresh settles. The fresh preflight response and final server read establish the actual permission independently of the screenshot. [Reviewed intent](evidence/step-4a-access-reacceptance/stale-before.png) · [Incorrect no-change result](evidence/step-4a-access-reacceptance/stale-after.png)

## A01–A12 acceptance results

Earlier independent results remain part of the accepted baseline. Each row identifies the evidence obtained during this review and the outstanding coverage. [Approved requirement matrix](STEP_4A_ACCESS_ACCEPTANCE_MATRIX.md) · [Earlier independent results](STEP_4A_ACCESS_INDEPENDENT_ACCEPTANCE.md)

| ID | Requirement | Independent result |
| --- | --- | --- |
| A01 | Dedicated Restaurant Admin Access Management | **Verified in scope.** The owner opened the dedicated page and a separately signed-in, explicitly delegated manager operated under its own authority. The earlier independent suite also tested denial for an ordinary manager. |
| A02 | Reuse existing employee records | **Verified in scope.** Actual account provisioning linked existing Staff records, and batch grants, cancellation and the concurrent removal preserved the relevant profiles. The broader linkage and history regression remains pending a fresh run. |
| A03 | Owner-controlled individual accounts and credentials | **Verified in scope.** The owner provisioned individual logins and controlled the setup of delegated access. The unchanged probe exercised an authorized credential reset. |
| A04 | Department-wise employee selection | **PASS.** The unchanged original assertion passed. The focused check independently saw both employees hidden by department and account-status filters, and one hidden by search. The review still showed names, IDs, logins, current grants and proposed changes. Removal from the hidden selection and cancellation worked. |
| A05 | Grant and remove authorized employees | **FAIL.** Fresh checks verified persisted grants, removal, unchanged unrelated permissions and a named partial result on a version conflict. A concurrent removal caused a stale **No change** outcome despite authoritative evidence to the contrary. |
| A06 | Individual credentials | **Verified in scope.** The unchanged two-restaurant probe used regular individual credentials with equal employee IDs and fixture passwords across tenants. It confirmed the normalized global-login conflict and wrong-restaurant denial. |
| A07 | Explicit dashboard and role-specific authorization | **Verified in scope.** The browser exercised distinct Admin, Staff and Kitchen roles in their authorized places. The full role, capability, assignment and realtime regression remains pending a fresh run. |
| A08 | Multiple departments | **Verified in scope.** The original probe exercised independent app entry and verified that the unaffected Staff grant survived a Kitchen removal. |
| A09 | Credential reset, recovery and account status | **Partly verified.** A credential reset produced the expected stale-write conflict. The earlier independent evidence covers owner-assisted reset, activation and deactivation. Their full regression remains pending a fresh run. |
| A10 | Revocation on access change | **Partly verified.** A Kitchen tab displayed the expiry and replacement failures and its valid Admin session stayed available separately. The full membership revocation, HTTP and Socket.IO reconnect checks remain pending a fresh run. |
| A11 | Attribution and audit | **Verified in scope.** The unchanged probe verified audit records for both reviewed employees. The focused run attributed the concurrent grant removal to the separately authenticated manager. |
| A12 | Restaurant-specific login and authorized profile | **Verified in scope.** Correct tenant entry and wrong-restaurant denial passed. Actual Kitchen sign-in displayed the employee's authorized profile. The focused probe also confirmed clear feedback for invalid credentials, network loss, expiration and session replacement. |

## Adjacent cases and tenant preservation

The browser distinguished grant, reassignment, removal and unchanged drafts, mapped target names to distinct IDs and individual logins, kept the reason and current grants visible, and sent zero writes on cancellation. The original probe committed both reviewed grants, recorded their audit reasons, and later reported one acknowledged removal plus one named version rejection. Staff entitlements and employee records were preserved. [Filtered selection capture](evidence/step-4a-access-reacceptance/selected-under-filter.png) · [Original named-selection capture](evidence/step-4a-access-reacceptance/independent-bulk-hidden-selection.png) · [Actual partial result](evidence/step-4a-access-reacceptance/independent-bulk-partial-result.png)

The targeted units independently passed the selection, unavailable or ambiguous-account review, and response classification cases. Source tracing found that mismatched identity and ineligible accounts are checked before writes, and that transport failure maps to an unconfirmed outcome with a roster and access-history prompt. The developer's real-browser loss of a committed acknowledgement and unavailable-profile preflight are prior evidence. Fresh browser checks for those cases and for a concurrent identity edit remain outstanding. [Focused units](../backend/node_modules/.cache/reztro-4a-access-reacceptance-20261205/focused-bulk.log) · [Outcome rules](../frontend/src/pages/admin/sub-pages/StaffManagement/employeeBulkAccess.ts) · [Developer guarded regression](../backend/node_modules/.cache/reztro-4a-access-remediation-20261205/review-browser-retry1.log)

Two synthetic restaurants shared employee names, employee IDs and fixture passwords. Own-restaurant entry succeeded, a mismatched restaurant returned HTTP 401 and a normalized duplicate login returned HTTP 409. The globally unique username model, immutable Restaurant ID, verified membership and department roles remain in force. Restaurant-scoped duplicate usernames remain an owner decision. [Fresh original probe](../backend/node_modules/.cache/reztro-4a-access-reacceptance-20261205/review-access.log) · [Original username policy review](STEP_4A_ACCESS_INDEPENDENT_ACCEPTANCE.md)

Kitchen displayed no alert on an unbound initial visit, retained restaurant-specific entry, displayed authorized own-account details, and showed genuine failures for invalid credentials, a simulated network outage, expired authority and a replaced session. Independent Admin sessions remained valid. The pink areas in the captures are test masks on password fields. [Initial sign-in](evidence/step-4a-access-reacceptance/kitchen-initial.png) · [Authorized profile](evidence/step-4a-access-reacceptance/kitchen-profile.png) · [Expired session](evidence/step-4a-access-reacceptance/kitchen-expired.png) · [Changed session](evidence/step-4a-access-reacceptance/kitchen-changed.png)

## Five-application preservation and production gates

| Application | Evidence and coverage |
| --- | --- |
| Company Platform | The separate platform security and business modules retain their accepted source. Independent platform and integrated browser regressions remain pending a fresh run. |
| Restaurant Admin | Dedicated access management, valid account operations, audit and partial outcomes ran in Chrome. The stale A05 result blocks approval. Fresh general Admin and financial regressions remain pending. |
| Staff Dashboard | Restaurant-specific login, individual session scope and survival of the unaffected Staff grant were verified in the focused browser probes. Fresh general service, billing, payment and print regressions remain pending. |
| Kitchen Dashboard | Restaurant-specific sign-in, profile and session feedback verified. Accepted order preparation, projection, notification and history source hashes matched. Fresh lifecycle and realtime preservation runs remain pending. |
| Customer QR Menu | Accepted per-sitting capability, ordering, financial settlement and receipt-recovery source hashes matched. Fresh guarded customer and complete Firestore regressions remain pending. |

The permanent five-application preservation and commercial assessment rules, the eleven-step roadmap and accepted 4A and 4A-AUTH workstreams remain in effect. D05 stays active. D06 awaits owner and accountant approval. QA-001 retains its accepted application-session closure. Coordinated frontend/API rollout, shared-origin Step 9 security review, deployment, credentials, physical device/printer checks, professional security review and the controlled pilot remain production gates. [Feature preservation matrix](../FEATURE_PRESERVATION_MATRIX.md) · [Guardrails](../IMPLEMENTATION_GUARDRAILS.md) · [Test strategy](../TEST_STRATEGY.md) · [Roadmap](../ENGINEERING_ROADMAP.md) · [Decision register](../DECISION_REGISTER.md) · [QA register](QA_DEFECT_REGISTER.md) · [4A-AUTH production boundaries](STEP_4A_AUTH_INDEPENDENT_REACCEPTANCE.md)

## Executed checks and integrity

| Fresh check | Result | Exit |
| --- | --- | --- |
| [Unchanged original browser probe](../backend/node_modules/.cache/reztro-4a-access-reacceptance-20261205/review-access.log) | 3/3 passed, including its parent test. | 0 |
| [First focused browser attempt](../backend/node_modules/.cache/reztro-4a-access-reacceptance-20261205/review-adjacent.log) | 0/4. Playwright selectors and the replacement-tab fixture stopped the operational assertions. The fixture-only retry retained the checks. | 1 |
| [Corrected independent focused browser run](../backend/node_modules/.cache/reztro-4a-access-reacceptance-20261205/review-adjacent-confirm.log) | 2/4 reported. Selection and Kitchen passed. The stale result failed its case and the parent. | 1 |
| [Focused review and outcome units](../backend/node_modules/.cache/reztro-4a-access-reacceptance-20261205/focused-bulk.log) | 4/4 passed. | 0 |

The confirmed functional blocker triggered the early-stop instruction. All 17 baseline categories remain pending fresh execution for final acceptance, including the complete five-app Chrome, access/authentication, Socket.IO, Firestore, financial and Platform runs. For provenance, all 61 applicable consumed input hashes matched for each of nine backend suites previously reused by the developer. Those historical results did not count as fresh verification here. Commands, input hashes, counts, exit codes and teardown are recorded in the durable ledger. [Independent verification ledger](../backend/node_modules/.cache/reztro-4a-access-reacceptance-20261205/verification.json)

All 215 submitted entries and 51 protected files matched at intake and close. Against the 205-entry implementation baseline, six existing paths differ, ten were added and zero were removed. The original independent browser assertions, prior reports and manifests retained their bytes. This review added the report, sanitized screenshots and local test evidence. All guarded tests used synthetic data in loopback Firestore project `demo-reztro-test`. Teardown verified zero guarded Chrome processes, zero guarded Firestore processes and zero listeners on the four checked ports. [Submitted manifest](STEP_4A_ACCESS_REMEDIATION.sha256) · [Intake integrity and provenance](../backend/node_modules/.cache/reztro-4a-access-reacceptance-20261205/intake.json) · [Final integrity](../backend/node_modules/.cache/reztro-4a-access-reacceptance-20261205/final.json) · [Shutdown](../backend/node_modules/.cache/reztro-4a-access-reacceptance-20261205/shutdown.json)

## Verdict and progression

**4A-ACCESS — INDEPENDENT REACCEPTANCE FAIL**

A05 remains open on stale no-change outcomes. The A04 correction passes independent review. Resolve A05 and complete the mandatory fresh regressions before accepting 4A-ACCESS. 4B, 4C, 4D and Step 5 remain gated.

STOP FOR REVIEW.
