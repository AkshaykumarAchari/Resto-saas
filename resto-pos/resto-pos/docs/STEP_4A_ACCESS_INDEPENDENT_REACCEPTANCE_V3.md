# Reztro 4A-ACCESS final independent reacceptance V3

5 December 2026. **FAIL.** A04 passes. V3 preserves the owner's explicitly selected role across successive reviews, resolving the original individual A05 defect. A05 still fails the outcome requirement because a later **Verified no change** result clears an unresolved earlier write and its recovery guidance. Phase 4B remains gated. [V3 remediation](STEP_4A_ACCESS_REMEDIATION_V3.md) · [Previous independent V2 finding](STEP_4A_ACCESS_INDEPENDENT_REACCEPTANCE_V2.md)

## Confirmed A05 blocker in the follow-up result

| Step | Authority and observed result |
| --- | --- |
| Owner submits the Cashier proposal | The employee was a Waiter at membership version 1. A simulated connection failure stopped the owner's request before it reached the server. The editor correctly showed **Unconfirmed** and advised checking the roster and access history. |
| Delegated manager assigns Cashier separately | The manager's authenticated request returned HTTP 200 and advanced membership version to 2. Firestore attributed the sole department update to the manager. There was no audit entry for the owner's proposal. |
| Owner refreshes the roster | The display correctly showed Cashier as current, retained the original Cashier proposal and reason, and displayed **Fresh review required** alongside the earlier unconfirmed-save reminder. No owner retry occurred. |
| Owner explicitly saves the reviewed proposal again | The roster still matched. The application correctly sent no new mutation and displayed **Verified no change** for that check. It closed the editor and removed the earlier uncertainty notice and its access-history guidance. |

The test dismissed the generic connection banner before the follow-up. The employee-specific reminder remained visible during refresh, then disappeared only when the no-change result closed the editor. The check verified that the employee's profile, unrelated Kitchen grant and version 2 remained intact. There was one browser attempt, zero owner commits and one attributed manager audit event. The blocker concerns what the owner can know from the outcome. **Verified no change** establishes current access, while a matching role alone provides no evidence about the earlier attempt's result or actor. [Independent assertion](../backend/node_modules/.cache/reztro-4a-access-independent-v3-20261205/independent-outcomes.cjs#L195) · [Observed results and audit counts](../backend/node_modules/.cache/reztro-4a-access-independent-v3-20261205/independent-outcomes.log)

The editor keeps `unconfirmed` in its active department-edit state and renders a reminder during review. When preflight finds the proposal already satisfied, `closeEmployee()` clears that state and the status message reports only the roster observation. The completed result needs to keep the previous unresolved outcome distinct from the current verified result. [No-change completion](../frontend/src/pages/admin/sub-pages/StaffManagement/EmployeeAccess.tsx#L173) · [Active-edit reminder](../frontend/src/pages/admin/sub-pages/StaffManagement/EmployeeAccess.tsx#L346)

[Initial unconfirmed result](evidence/step-4a-access-independent-reacceptance-v3/individual-unconfirmed-before-roster.png) · [Both facts visible during review](evidence/step-4a-access-independent-reacceptance-v3/individual-unconfirmed-during-review.png) · [Earlier uncertainty missing after follow-up](evidence/step-4a-access-independent-reacceptance-v3/individual-unconfirmed-after-no-change.png)

## Original fixes and explicit-intent state

| Case | Independent result on V3 |
| --- | --- |
| Original Waiter, Cashier, Helper failure class | The unchanged probe passed. On the second review, Helper was current, Cashier remained proposed, the reason was retained, and the owner had sent zero mutations. The durable suite added two further reviews and verified one final explicit write with the owner's audit reason, the preserved Kitchen grant and the original employee record. |
| Source state separation | The immutable original snapshot, latest account and both versions, explicit role and delegation choices, derived proposal, reason, review notice and unconfirmed flag have distinct representations. The projection uses server values for untouched grants. The failing terminal path clears the reminder while closing the edit. |
| Original value, reset and multiple edited departments | Fresh Chrome exercised **Keep this role**, an explicit removal in another department, adoption of a concurrent change via **Use current**, cancellation and clean reopening. Focused units exercised selecting the initial value after a different choice, along with successive convergence and divergence. |
| Delegation and roster eligibility | Chrome confirmed the editor retained explicit delegation when Admin access disappeared and blocked an incompatible save. Focused units verified suspension or activation drift, account eligibility and linkage, ambiguous records, both version counters, delegation and forbidden role choices. Full access and auth integration coverage remains pending. |
| Pending save, cancellation and switching | Chrome observed disabled edits and employee switching while preflight was pending. The original uncertain-save flow retained choices and the reason, and switching opened a clean employee draft. The independent supplemental cancellation case made no extra request after a separate write committed with its acknowledgement withheld. |
| Rejected write after preflight | A separately authorized manager updated the employee as the owner's real POST was about to reach the server. The server returned HTTP 409, the editor showed **Rejected** and retained the role and reason, and only the manager's change and audit persisted. |
| Genuine no change and uncertain follow-up | An ordinary no-change case passed with unchanged versions, access and audit history. The new test found that the no-change completion removed the earlier unresolved outcome. No automatic retry or false successful update attribution was observed. |
| Original A04 and bulk A05 | Named selection through filters, individual target removal and cancellation, stale no-change refusal, a mixed batch and a failed post-write read all passed in focused Chrome. The timing adapter preserved the existing partial result and audit assertions with the peer version change arriving after preflight. The fresh full Chrome loss-of-acknowledgement regression remains pending. |

[Retained Cashier proposal](evidence/step-4a-access-independent-reacceptance-v3/individual-successive-review.png) · [Use current](evidence/step-4a-access-independent-reacceptance-v3/individual-reset.png) · [Ordinary individual no change](evidence/step-4a-access-independent-reacceptance-v3/individual-verified-no-change.png) · [Post-preflight rejection](evidence/step-4a-access-independent-reacceptance-v3/individual-post-preflight-rejected.png) · [Partial bulk result](evidence/step-4a-access-independent-reacceptance-v3/independent-bulk-partial-result.png)

## A01–A12 acceptance status

| ID | Requirement | Independent finding |
| --- | --- | --- |
| A01 | Dedicated Restaurant Admin Access Management | **Verified in focused scope.** The owner opened the dedicated page, and a separately authenticated authorized delegate performed its permitted updates. |
| A02 | Reuse employee records | **Verified in focused scope.** Existing employee profiles and identifiers remained intact through grants, cancellations, version conflicts and lost acknowledgements. |
| A03 | Owner-controlled individual accounts and credentials | **Verified in focused scope.** The owner provisioned individual accounts and an authorized credential reset exercised the expected version guard. The full lifecycle suite remains pending. |
| A04 | Department-wise employee selection | **PASS.** Selected names, IDs and logins stayed visible when hidden by filters. The current and proposed roles, reason, removal of one hidden selection and cancellation passed. |
| A05 | Grant and remove authorized employees | **FAIL.** Prior selection and stale no-change fixes passed, as did preserving explicit choices across successive individual reviews. A follow-up no-change result discards the earlier unconfirmed write notice. |
| A06 | Individual credentials | **Verified in focused scope.** The two-restaurant browser check exercised separate individual credentials and the existing global normalized username policy. |
| A07 | Explicit dashboard and role-specific authorization | **Partly verified.** Restaurant-specific Staff and Kitchen entry and delegated Admin operations passed. Fresh complete capability, route and socket suites remain pending. |
| A08 | Multiple departments | **Verified in focused scope.** Staff and Kitchen grants coexisted, and concurrent changes to untouched departments survived reviewed operations. |
| A09 | Reset, recovery, deactivation and reactivation | **Partly verified.** The reset and version-conflict case and active-status unit cases passed. Fresh full recovery and status integration remains pending. |
| A10 | Revocation on access change | **Partly verified.** Isolated Kitchen expiry and replacement feedback and continued Admin authority passed. Fresh revocation and reconnect suites remain pending. |
| A11 | Individual attribution and audit | **Verified in focused scope.** Real transactions carried their actor and change reason. The new test verified exactly one manager audit for the matching grant and zero owner audit events. Confirmed no-change actions created none. |
| A12 | Restaurant-specific sign-in and authorized profile | **Verified in focused scope.** Staff and Kitchen used restaurant-specific entry. Kitchen showed the authorized employee profile, quiet initial login and meaningful login and session errors. |

[Approved requirements](STEP_4A_ACCESS_ACCEPTANCE_MATRIX.md) · [Original implementation](STEP_4A_ACCESS_IMPLEMENTATION.md) · [Filtered review](evidence/step-4a-access-independent-reacceptance-v3/selected-under-filter.png) · [Kitchen sign-in](evidence/step-4a-access-independent-reacceptance-v3/kitchen-initial.png)

## Multi-tenant authentication and five-application preservation

The two-restaurant probe passed with similar employee names, identical synthetic Employee IDs and matching fixture passwords. Own-restaurant sessions succeeded, the mismatched restaurant returned HTTP 401 and normalized duplicate username handling returned HTTP 409. The existing unique Restaurant ID, individual credential, verified membership and department scopes remain authoritative. The restaurant-scoped username proposal remains outside the accepted model. [Two-restaurant probe](../backend/node_modules/.cache/reztro-4a-access-independent-v3-20261205/review-access.log)

| Application | Evidence in this independent review |
| --- | --- |
| Company Platform | Separate platform identity and accepted onboarding, entitlement and operational source matched. Fresh standalone and five-app browser suites remain pending. |
| Restaurant Admin | Access Management, individual and bulk workflows, authorized operations and outcomes ran in focused Chrome. The earlier unconfirmed notice remains the blocker. Fresh broad Admin and financial execution remains pending. |
| Staff Dashboard | Focused restaurant-specific sign-in and continued independent Staff authority passed. Broader service, ordering, payments, receipts and printer verification remain pending. |
| Kitchen Dashboard | Focused Kitchen sign-in, error feedback and authorized profile passed. Station information, navigation and search, preparation states, Dine-In, Online and History, connection and refresh, sounds, quantities, KOT, sign-out and recovery retain the submitted source. Fresh full lifecycle and guarded browser regression remain pending. |
| Customer QR Menu | The accepted per-sitting authorization, ordering, notification, payment and receipt recovery modules matched. Fresh full QR and Firestore execution remains pending. |

The eleven-step roadmap and permanent commercial workflow and feature-preservation rules remain authoritative. D05 remains active. D06 awaits owner and accountant approval. QA-001 retains its accepted application-session closure. Coordinated frontend and API rollout, shared-origin security review, physical device and printer checks, professional security review and a controlled pilot remain release gates. [Roadmap](../ENGINEERING_ROADMAP.md) · [Guardrails](../IMPLEMENTATION_GUARDRAILS.md) · [Feature preservation](../FEATURE_PRESERVATION_MATRIX.md) · [Test strategy](../TEST_STRATEGY.md) · [Decisions](../DECISION_REGISTER.md) · [QA register](QA_DEFECT_REGISTER.md) · [4A-AUTH production limits](STEP_4A_AUTH_INDEPENDENT_REACCEPTANCE.md)

## Fresh verification and integrity

| Fresh focused check | Result | Exit |
| --- | --- | --- |
| [Draft-state units](../backend/node_modules/.cache/reztro-4a-access-independent-v3-20261205/focused-review.log) | 11/11 | 0 |
| [Unchanged repeated-review probe](../backend/node_modules/.cache/reztro-4a-access-independent-v3-20261205/independent-extra.log) | 4/4 | 0 |
| [Durable reviewed-state browser suite](../backend/node_modules/.cache/reztro-4a-access-independent-v3-20261205/review-v2.log) | 9/9 | 0 |
| [Unchanged stale bulk no-change probe](../backend/node_modules/.cache/reztro-4a-access-independent-v3-20261205/original-recheck.log) | 4/4 | 0 |
| [Historical A04/A05 and two-restaurant assertions](../backend/node_modules/.cache/reztro-4a-access-independent-v3-20261205/review-access.log) | 3/3 | 0 |
| [Independent transition and outcome checks](../backend/node_modules/.cache/reztro-4a-access-independent-v3-20261205/independent-outcomes.log) | 2/4. Post-preflight rejection and cancellation passed. Follow-up outcome continuity and its parent failed. | 1 |

The confirmed A05 blocker triggered the early-stop rule. All 17 full categories remain pending fresh independent execution. This includes the complete frontend, backend and Kitchen suites, TypeScript baseline, build and route inventory, Employee Access, auth continuity, Socket.IO, full five-app Chrome, all three Phase 4A probes, financial and write integrity, standalone Platform and full Firestore. Prior passes did not count as fresh execution. [Commands, fingerprints, results, exits and pending categories](../backend/node_modules/.cache/reztro-4a-access-independent-v3-20261205/verification.json)

All 252 submitted entries and 51 protected files matched at intake and close. The 234-entry V2 comparison found exactly four changed files, eighteen additions and zero removals. Historical acceptance artifacts, original independent assertions and accepted backend business modules matched. The review made no application runtime changes and used only disposable synthetic loopback Firestore. Final teardown found zero guarded Chrome processes, zero guarded Firestore processes and zero listeners on the four checked ports. [Submitted manifest](STEP_4A_ACCESS_REMEDIATION_V3.sha256) · [Intake](../backend/node_modules/.cache/reztro-4a-access-independent-v3-20261205/intake.json) · [Final integrity](../backend/node_modules/.cache/reztro-4a-access-independent-v3-20261205/final.json) · [Shutdown](../backend/node_modules/.cache/reztro-4a-access-independent-v3-20261205/shutdown.json)

## Verdict and progression

**4A-ACCESS — INDEPENDENT REACCEPTANCE V3 FAIL**

A05 remains open on the distinction between an earlier unconfirmed write and a later verified current-state result. Full independent regression remains pending. Phase 4B, 4C, 4D and Step 5 remain gated.

STOP FOR REVIEW.
