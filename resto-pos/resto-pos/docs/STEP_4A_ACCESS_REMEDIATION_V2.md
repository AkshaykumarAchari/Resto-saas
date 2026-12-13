# Reztro 4A-ACCESS systematic remediation V2

5 December 2026. **Developer verification PASS.** Bulk and individual department edits now require fresh review when material account state changes. The corrected A04 named selection and the existing authentication model remain in place. Independent reacceptance is pending. [Independent reacceptance failure](STEP_4A_ACCESS_INDEPENDENT_REACCEPTANCE.md) · [Prior remediation](STEP_4A_ACCESS_REMEDIATION.md)

## Reproduction and root cause

The unchanged independent fixture reproduced the failure before runtime edits. A delegated manager removed Kitchen access and advanced the employee from membership version 1 to 2. The owner's fresh roster response already showed version 2 with no Kitchen grant. The earlier review still generated a **No change** result, and the browser sent zero mutations. The negative assertion failed with exit 1, and guarded teardown completed. [Fresh failing run](../backend/node_modules/.cache/reztro-4a-access-v2-20261205/red.log) · [Original failure screenshot](evidence/step-4a-access-reacceptance/stale-after.png)

The preflight compared eligibility and display identity, then evaluated outcomes from the earlier review. That skipped the server transaction for a previously unchanged row without comparing the current grants and versions. Individual editing had a related issue. Its draft could originate from an older roster while its submission took versions from the current roster. The fix pins the individual draft to the account it was reviewed against and compares it with a new server roster before sending any department update. [Admin Access Management](../frontend/src/pages/admin/sub-pages/StaffManagement/EmployeeAccess.tsx) · [Reviewed-state rules](../frontend/src/pages/admin/sub-pages/StaffManagement/employeeBulkAccess.ts)

## Confirmation contract

| Stage | Behavior in V2 |
| --- | --- |
| Review | The named list keeps IDs, individual logins, hidden counts, account status, current access and the intended department action. The owner can remove hidden employees or cancel. The reason and requested role belong to the reviewed operation. |
| Preflight | Each reviewed account is matched to the authoritative roster. The comparison covers identity, eligibility, activation, membership and credential versions, every department grant, delegation and the access model. The server-provided allowable role and the projected action and grants are checked against the review. |
| Material difference before writes | The batch sends zero mutations. Current roster data and named change notices appear while the selection, intended role and reason remain available. The owner must explicitly confirm the updated review. If an account can no longer be resolved or updated, the affected row remains visible and confirmation is unavailable until the selection is eligible. |
| Transaction and partial results | Each actual write uses the reviewed versions and existing transactional authorization. When an update lands after preflight, the server can reject that employee's stale write while an unaffected employee's transaction commits. An acknowledgement is required for **Updated**. Results keep the affected employee's name, ID and login. |
| Genuine no change | In an unchanged-only batch the fresh preflight establishes the outcome. Mixed batches use another authoritative roster read after the writes. **Verified no change** means the requested permissions matched at the time of that read. It produces zero writes, audit events and session invalidations for the unchanged employee. If the account changed or the read fails, the row instead requires fresh review. |
| Lost acknowledgement | **Unconfirmed** preserves the distinction between observing an error and knowing whether a write committed. The interface directs the owner to review the roster and access history. The client sends no automatic retry. |
| Individual department editor | Preflight compares the pinned account and both versions. If permissions drift, the editor shows the fresh current grants and carries forward only the explicit edits the owner made. Other departments follow their latest authoritative values. Saving requires another explicit action, and unchanged permission sets produce zero writes. |

The existing roster is a read-only Firestore transaction, so it supplies the point-in-time evidence needed for an unchanged result. A new server endpoint or a no-op write would add no value to that result. An authorized administrator may change permissions after any roster read. The existing per-employee server transaction remains the authority for actual writes. [Roster and version enforcement](../backend/employee-access.js)

## Adjacent cases and browser evidence

- Focused tests exercise grant, removal, reassignment, an unrelated department change, identity, activation in both directions, membership and credential versions, delegation, availability, ambiguous links and permitted role changes.
- The fresh browser reproduction shows that a delegated removal makes an old no-change review stale. The owner receives an updated **Grant** review, the first confirmation issues zero requests to mutate access, and only the second explicit confirmation commits and records the owner's audit reason.
- In the mixed browser case, another manager removes one employee's Kitchen grant while the owner updates a different employee. The first row reports **Fresh review required** and the second reports **Updated**. A separate genuine no-change operation verifies unchanged versions and audit history. The individual editor also rejects a stale initial save, then applies the separately confirmed Staff choice while retaining the concurrent Kitchen grant.

[Filtered selection](evidence/step-4a-access-remediation-v2/selected-under-filter.png) · [Fresh bulk review](evidence/step-4a-access-remediation-v2/stale-after.png) · [Mixed results](evidence/step-4a-access-remediation-v2/mixed-result.png) · [Verified no change](evidence/step-4a-access-remediation-v2/verified-no-change.png) · [Fresh individual review](evidence/step-4a-access-remediation-v2/individual-review.png) · [Kitchen sign-in](evidence/step-4a-access-remediation-v2/kitchen-initial.png)

## A01–A12 and application preservation

| ID | Implementation and evidence |
| --- | --- |
| A01 | Dedicated Access Management remains available to the owner and the authorized delegate in guarded Chrome. |
| A02 | Existing Staff profiles are reused. Browser assertions verify the original profile fields after permission and conflict scenarios. |
| A03 | Individual account provisioning and owner-controlled credentials remain on the existing authorized contract. |
| A04 | Named filter-aware selection, hidden target removal, four draft actions, current and proposed permissions, and cancellation without writes are verified. |
| A05 | Bulk and individual access review block stale submissions, preserve untouched grants and report version conflicts and uncertain acknowledgements independently. |
| A06 | Individual credentials and the globally unique normalized login policy are verified with two synthetic restaurants. |
| A07 | Application admission, current department roles and owner/delegate boundaries remain governed by the existing server policy. |
| A08 | Separate Staff and Kitchen grants remain supported on one employee identity. Staff entitlement survives Kitchen removal. |
| A09 | Existing credential reset, owner-assisted recovery, activation and deactivation remain in place. The review compares account-version and active-state changes. |
| A10 | Existing version-based HTTP and Socket.IO revocation and independent dashboard sessions retain their accepted contracts. |
| A11 | Actual grants and removals keep transactional audit attribution. Verified unchanged access produces no audit write. |
| A12 | Restaurant-specific Kitchen and Staff entry, individual credentials and authorized profile display remain in place. Chrome preserves quiet initial Kitchen sign-in and genuine error feedback. |

Company Platform, Restaurant Admin, Staff Dashboard, Kitchen Dashboard and Customer QR Menu remain within the feature preservation gate. Their application entry points, session and tenant model, explicit preparation lifecycle, orders, settlement, notifications and receipt recovery retain the accepted source and regression contracts. The earlier roadmap, guardrails and commercial workflow requirements remain authoritative. D05 remains active. D06 awaits owner and accountant approval. QA-001 retains its accepted application-session closure. [Approved requirements](STEP_4A_ACCESS_ACCEPTANCE_MATRIX.md) · [Roadmap](../ENGINEERING_ROADMAP.md) · [Permanent guardrails](../IMPLEMENTATION_GUARDRAILS.md) · [Feature preservation](../FEATURE_PRESERVATION_MATRIX.md)

## Verification checkpoints

The new durable browser fixture retains the independent stale no-change assertion and verifies explicit fresh confirmation, a race during mixed completion and the individual editor. The original broader A04/A05 assertions remain preserved. The V2 test adapter moves the old credential-reset conflict until the affected employee's actual mutation request, after the preflight has returned. This tests the same named partial rejection and persisted state without requiring the V2 application to accept a stale batch at preflight. [Durable regression](../backend/test/employee-access-review-browser.cjs) · [Original probe timing delta](../backend/node_modules/.cache/reztro-4a-access-v2-20261205/original-probe-timing.diff)

| Check | Result | Exit |
| --- | --- | --- |
| [Original A05 reproduction on the submitted baseline](../backend/node_modules/.cache/reztro-4a-access-v2-20261205/red.log) | Expected failure reproduced. 2/4 passed, with the stale case and its parent failing. | 1 |
| [Focused review and classification units](../backend/node_modules/.cache/reztro-4a-access-v2-20261205/focused-first.log) | 7/7 | 0 |
| [Durable guarded reviewed-state cases](../backend/node_modules/.cache/reztro-4a-access-v2-20261205/review-v2.log) | 6/6 | 0 |
| [Historical A04/A05 assertions and two-restaurant probe](../backend/node_modules/.cache/reztro-4a-access-v2-20261205/review-access.log) | 3/3 | 0 |

| Baseline category | Evidence | Result | Exit |
| --- | --- | --- | --- |
| Backend syntax | [Fresh](../backend/node_modules/.cache/reztro-4a-access-v2-20261205/syntax.log) | Pass | 0 |
| Backend units | [Fresh](../backend/node_modules/.cache/reztro-4a-access-v2-20261205/backend.log) | 63/63 | 0 |
| Frontend units | [Fresh](../backend/node_modules/.cache/reztro-4a-access-v2-20261205/frontend.log) | 44/44 | 0 |
| Focused Kitchen preparation | [Fresh](../backend/node_modules/.cache/reztro-4a-access-v2-20261205/focused.log) | 8/8 | 0 |
| TypeScript baseline | [Fresh](../backend/node_modules/.cache/reztro-4a-access-v2-20261205/types.log) | 35 existing unused-declaration diagnostics, zero new | 0 |
| Route and event inventory | [Fresh](../backend/node_modules/.cache/reztro-4a-access-v2-20261205/inventory.log) | 135 registrations, 133 unique | 0 |
| Production build | [Fresh](../backend/node_modules/.cache/reztro-4a-access-v2-20261205/build.log) | All five production entries and local assets verified. Existing bundle-size warning. | 0 |
| Authentication and continuity | [Reused](../backend/node_modules/.cache/reztro-4a-access-independent-20261204/auth.log) | 9/9 | 0 |
| Socket.IO authorization and recovery | [Reused](../backend/node_modules/.cache/reztro-4a-access-independent-20261204/socket.log) | 38/38 | 0 |
| Original Phase 4A probes | [Reused](../backend/node_modules/.cache/reztro-4a-access-independent-20261204/probes.log) | 8/8 | 0 |
| Phase 4A reacceptance probes | [Reused](../backend/node_modules/.cache/reztro-4a-access-independent-20261204/extra.log) | 7/7 | 0 |
| Phase 4A V2 probes | [Reused](../backend/node_modules/.cache/reztro-4a-access-independent-20261204/adjacent.log) | 4/4 | 0 |
| Financial and write integrity | [Reused](../backend/node_modules/.cache/reztro-4a-access-independent-20261204/write-audit.log) | 175/175 | 0 |
| Company Platform | [Reused](../backend/node_modules/.cache/reztro-4a-access-independent-20261204/platform.log) | 46/46 | 0 |
| Full Firestore | [Reused](../backend/node_modules/.cache/reztro-4a-access-independent-20261204/firestore.log) | 389/389 | 0 |
| Employee Access | [Fresh](../backend/node_modules/.cache/reztro-4a-access-v2-20261205/access.log) | 7/7 | 0 |
| Five-application Chrome with original Admin continuity assertion | [Fresh](../backend/node_modules/.cache/reztro-4a-access-v2-20261205/review-browser.log) | 49/49 | 0 |

The reused category logs already passed independently against the same 61 applicable inputs each. Those inputs include backend runtime and suites, lockfile, test scripts, Firestore configuration and route inventory. The affected React sources and the standalone browser fixture are outside those backend-only execution paths. The ledger records exact commands, input fingerprints, counts, exits and guarded teardown for each applicable category. Independent reacceptance requires fresh full regressions. [Durable verification ledger](../backend/node_modules/.cache/reztro-4a-access-v2-20261205/verification.json)

The 17 baseline categories and all additional developer checks passed. Guarded Chrome verified lost acknowledgement after a real commit with one mutation attempt, an unavailable profile before confirmation, all five independent sessions, historical Kitchen rendering and preparation, QR ordering, and the existing payment and receipt recovery paths. All guarded suites used synthetic data in the disposable loopback Firestore project. Teardown confirmed zero guarded Chrome and Firestore processes and zero listeners on the four checked ports. [Full Chrome log](../backend/node_modules/.cache/reztro-4a-access-v2-20261205/review-browser.log) · [Shutdown](../backend/node_modules/.cache/reztro-4a-access-v2-20261205/shutdown.json)

## Integrity and release limits

Intake matched all 215 prior manifest entries and all 51 protected files. The V2 manifest verifies 234 entries. The baseline delta consists of two Admin runtime files and their frontend unit fixture. The manifest also includes the new durable browser test, the prior manifest, both reports and their screenshot evidence. The original independent stale-case fixture, original A04/A05 probe and Admin continuity assertion retain their original hashes. [Intake](../backend/node_modules/.cache/reztro-4a-access-v2-20261205/intake.json) · [V2 manifest](STEP_4A_ACCESS_REMEDIATION_V2.sha256) · [Final source integrity](../backend/node_modules/.cache/reztro-4a-access-v2-20261205/manifest-verification.json)

The two-restaurant browser run verified the current global-login policy, restaurant context and department admission. A restaurant-scoped username migration remains a separate owner decision. Coordinated frontend/API rollout, shared-origin production security review, physical device and printer verification and the controlled pilot remain production gates. Independent 4A-ACCESS reacceptance still gates 4B, 4C, 4D and Step 5. [Authentication reacceptance and production boundaries](STEP_4A_AUTH_INDEPENDENT_REACCEPTANCE.md) · [Eleven-step roadmap](../ENGINEERING_ROADMAP.md)

4A-ACCESS — A05 SYSTEMATIC REMEDIATION COMPLETE

4A-ACCESS — REVIEWED-STATE CONSISTENCY VERIFIED

4A-ACCESS — DEVELOPER VERIFICATION PASS

MULTI-TENANT AUTHENTICATION — EXISTING MODEL PRESERVED

FIVE-APPLICATION FEATURE PRESERVATION VERIFIED

4A-ACCESS — READY FOR INDEPENDENT REACCEPTANCE

STOP FOR REVIEW.
