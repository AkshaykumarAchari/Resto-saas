# Reztro 4A-ACCESS bounded remediation

5 December 2026. **Developer verification PASS.** Admin shows every selected employee before a department change and reports the outcome for each employee. Normal Kitchen sign-in opens without the redundant warning. The original independent failure evidence remains available for reacceptance. [Original independent FAIL](STEP_4A_ACCESS_INDEPENDENT_ACCEPTANCE.md)

## Before and after

| Workflow | Before | Remediation |
| --- | --- | --- |
| Select employees and filter the roster | The selected count included hidden employees, while the confirmation form showed no names. | The review lists every selected employee by name, Employee ID and individual login. It shows the total and hidden counts. Search, department and account-status filters affect the roster display. Selected records remain visible in the confirmation and can be removed individually. |
| Review the department change | The operator chose a department and role without seeing each employee’s current or proposed access. | Each row shows current access and the proposed grant, reassignment, removal or no change. The review identifies when removing Admin also removes Access Management delegation, and explains that other grants remain in place. A change reason is required. Cancellation clears the selection and reason without submitting a write. |
| Confirm the operation | The submit handler walked the selected identifiers directly. | The displayed review supplies the submitted employee targets, grants and optimistic versions. Before any write, one fresh roster read verifies that all selected accounts remain identifiable and eligible. A failed preflight keeps the selection for review. A version change on an otherwise eligible account is handled per employee by the existing transaction. No-op rows produce a result without a write or a session reset. |
| Resolve partial updates | The UI showed an updated count and error text. | Results name each employee and distinguish updated, rejected, unconfirmed and no-change outcomes. A successful write requires an acknowledgement. When a response is lost, the operator is directed to the roster and access history. The client never retries the mutation automatically. |
| Open Kitchen sign-in | A normal first visit could show an authentication-required banner before any sign-in attempt. | Kitchen suppresses the expected unauthenticated response when the tab has no session binding. Invalid credentials, expired or changed sessions and other genuine errors keep their feedback. |

[Access Management](../frontend/src/pages/admin/sub-pages/StaffManagement/EmployeeAccess.tsx) · [Review and outcome rules](../frontend/src/pages/admin/sub-pages/StaffManagement/employeeBulkAccess.ts) · [Kitchen authentication presentation](../frontend/src/utils/sessionUI.tsx)

## Reproduction and source integrity

The unchanged independent browser probe reproduced the missing complete selection on the submitted source before runtime edits. It exercised a real grant for the hidden employee and verified the persisted partial conflict, then failed the named-selection assertion with exit 1. The original repro file, assertion, screenshots, logs, historical report and implementation manifest are preserved. The submitted 205-entry source and all 51 protected files matched before implementation. [Before screenshot](../backend/node_modules/.cache/reztro-4a-access-independent-20261204/independent-bulk-hidden-selection.png) · [Fresh red run](../backend/node_modules/.cache/reztro-4a-access-remediation-20261205/red.log) · [Baseline intake](../backend/node_modules/.cache/reztro-4a-access-remediation-20261205/baseline.json)

## Scope and five-application preservation

The existing globally unique username policy, immutable Restaurant ID, verified tenant membership, role-based department authorization, independently scoped application sessions, account recovery, audit and database transactions remain authoritative. The two-restaurant probe exercises tenant scoping and the accepted global-login conflict. The restaurant-scoped username proposal remains a future option subject to separate owner approval. Coordinated rollout and the Step 9 shared-origin production security review remain required. [4A-AUTH independent reacceptance](STEP_4A_AUTH_INDEPENDENT_REACCEPTANCE.md) · [Original username proposal](STEP_4A_ACCESS_INDEPENDENT_ACCEPTANCE.md)

The Company Platform, Restaurant Admin, Staff Dashboard, Kitchen Dashboard and Customer QR Menu remain in the preservation scope. The guarded browser covers actual account and department workflows, the original Admin tab-continuity assertion, timezone feedback, Kitchen preparation and historical screens, QR ordering and receipt recovery, and platform and financial interactions. The original requirements A01–A12 and independent gate govern this change. D05 remains active and D06 awaits owner and accountant approval. [Approved requirements](STEP_4A_ACCESS_ACCEPTANCE_MATRIX.md) · [Feature preservation matrix](../FEATURE_PRESERVATION_MATRIX.md) · [Engineering guardrails](../IMPLEMENTATION_GUARDRAILS.md) · [Step 4 gates](STEP_4_PENDING_WORK.md)

## A04 and A05 regression cases

| Case | Verification |
| --- | --- |
| A04 review under active filters | The unchanged independent assertion requires both names even when search hides one employee. The expanded browser case verifies both employees are hidden under department and account-status filters, then distinguishes similarly named employees by Employee ID and login. |
| A04 revised selection and cancellation | The expanded browser case verifies cancellation submits zero updates and allows removal of a hidden selection directly from the review. Changing the draft department and action updates the review. The resulting request targets the sole reviewed employee. |
| A05 grants, removals and collateral | The independent probe verifies both reviewed grants and their audit records in Firestore, then exercises removal and a concurrent version conflict. The expanded browser verifies the reviewed department and role in the exact request and unchanged grants and staff records outside that action. |
| A05 eligibility and outcomes | A fresh roster catches a selected profile disabled from another context before any update is sent. An optimistic conflict names the rejected employee and preserves the acknowledged update for the other employee. Loss of a committed response produces an unconfirmed result with a prompt to inspect roster and audit history. The browser observes exactly one mutation attempt for that employee. |

[Focused unit suite](../frontend/test/employee-bulk-access.test.cjs) · [Expanded browser fixture](../backend/test/frontend-security.test.cjs) · [Unchanged independent probe](../backend/node_modules/.cache/reztro-4a-access-independent-20261204/review-access-retry1.cjs)

## Verification and screenshots

The four new review and outcome tests passed in the focused run and are included in the frontend suite. The original independent browser fixture and assertions were preserved. During verification the older fixture exposed an unnecessary restriction on confirming an unchanged draft. The final review permits that confirmation and sends zero writes for the unchanged rows. Screenshot review also caught a summary that could overstate certainty after a response was lost. The final text counts confirmed updates and unconfirmed outcomes separately. [Focused run](../backend/node_modules/.cache/reztro-4a-access-remediation-20261205/focused-bulk.log) · [Original-probe fingerprint](../backend/node_modules/.cache/reztro-4a-access-remediation-20261205/original-probe.json)

The checkpoint ledger records the command, result, exit code and input comparison for each category. Nine backend-only categories draw on independent evidence from 4 December. Each original guarded run exited 0 and shut down. Its 61 applicable inputs matched final hashes, including backend code, test fixtures, scripts, lockfile, emulator and route configuration. The browser fixture and frontend changes are outside those suites' execution paths. [Checkpoint ledger](../backend/node_modules/.cache/reztro-4a-access-remediation-20261205/verification.json)

| Verification category | Source of evidence | Result | Exit |
| --- | --- | --- | --- |
| Backend syntax | [Fresh](../backend/node_modules/.cache/reztro-4a-access-remediation-20261205/syntax-retry2.log) | Pass | 0 |
| Backend unit tests | [Fresh](../backend/node_modules/.cache/reztro-4a-access-remediation-20261205/backend-retry2.log) | 63/63 | 0 |
| Frontend tests | [Fresh](../backend/node_modules/.cache/reztro-4a-access-remediation-20261205/frontend-retry2.log) | 41/41 | 0 |
| Kitchen preparation | [Fresh](../backend/node_modules/.cache/reztro-4a-access-remediation-20261205/focused-retry2.log) | 8/8 | 0 |
| TypeScript baseline | [Fresh](../backend/node_modules/.cache/reztro-4a-access-remediation-20261205/types-retry2.log) | 35 existing diagnostics, zero new | 0 |
| Route and event inventory | [Fresh](../backend/node_modules/.cache/reztro-4a-access-remediation-20261205/inventory-retry2.log) | 135 registrations, 133 unique | 0 |
| Production build | [Fresh](../backend/node_modules/.cache/reztro-4a-access-remediation-20261205/build-retry2.log) | All five HTML entries and assets verified. Existing bundle-size warning. | 0 |
| Employee Access | [Reused](../backend/node_modules/.cache/reztro-4a-access-independent-20261204/access.log) | 7/7 | 0 |
| Application authentication and continuity | [Reused](../backend/node_modules/.cache/reztro-4a-access-independent-20261204/auth.log) | 9/9 | 0 |
| Socket.IO authorization and recovery | [Reused](../backend/node_modules/.cache/reztro-4a-access-independent-20261204/socket.log) | 38/38 | 0 |
| Phase 4A independent preservation | [Reused](../backend/node_modules/.cache/reztro-4a-access-independent-20261204/probes.log) | 8/8 | 0 |
| Phase 4A reacceptance preservation | [Reused](../backend/node_modules/.cache/reztro-4a-access-independent-20261204/extra.log) | 7/7 | 0 |
| Phase 4A V2 preservation | [Reused](../backend/node_modules/.cache/reztro-4a-access-independent-20261204/adjacent.log) | 4/4 | 0 |
| Financial and write integrity | [Reused](../backend/node_modules/.cache/reztro-4a-access-independent-20261204/write-audit.log) | 175/175 | 0 |
| Company Platform | [Reused](../backend/node_modules/.cache/reztro-4a-access-independent-20261204/platform.log) | 46/46 | 0 |
| Full Firestore integration | [Reused](../backend/node_modules/.cache/reztro-4a-access-independent-20261204/firestore.log) | 389/389 | 0 |
| Guarded Chrome and original Admin session-continuity assertion | [Fresh](../backend/node_modules/.cache/reztro-4a-access-remediation-20261205/review-browser-retry1.log) | 49/49 | 0 |
| Original independent bulk failure and two-restaurant probe | [Fresh](../backend/node_modules/.cache/reztro-4a-access-remediation-20261205/review-access-retry2.log) | 3/3 | 0 |

The two-restaurant check used matching synthetic employee identifiers and passwords. Each restaurant's own sessions succeeded, a mismatched restaurant was rejected, and a normalized duplicate username produced the existing conflict. Kitchen showed no banner on normal first entry. The expanded Chrome suite confirmed invalid-credentials feedback, timezone validation during owner setup, independent sign-in and logout for all five applications, and correct treatment of historical Kitchen tickets. [Unchanged probe results](../backend/node_modules/.cache/reztro-4a-access-remediation-20261205/review-access-retry2.log) · [All-five Chrome results](../backend/node_modules/.cache/reztro-4a-access-remediation-20261205/review-browser-retry1.log)

The attached Chrome captures use synthetic fixture data. The final screenshot of a lost response shows zero confirmed updates and one unconfirmed outcome, while the browser verified the committed change directly in Firestore. [Batch confirmation](evidence/step-4a-access-remediation/bulk-confirmation.png) · [Unchanged independent selection probe](evidence/step-4a-access-remediation/independent-selection.png) · [Partial update](evidence/step-4a-access-remediation/bulk-partial.png) · [Unconfirmed outcome](evidence/step-4a-access-remediation/bulk-unconfirmed.png) · [Initial Kitchen sign-in](evidence/step-4a-access-remediation/kitchen-sign-in.png)

## Integrity, shutdown and review gate

All 205 submitted paths are present. The source delta covers six existing paths comprising the Admin review and stylesheet, three Kitchen sign-in presentation files and the Chrome fixture. The new review helper and unit fixture are included in the 215-entry manifest together with the report, screenshots and prior acceptance records. All 51 protected files match. The original independent bulk probe and Admin session assertion retain their original bytes. [Remediation manifest](STEP_4A_ACCESS_REMEDIATION.sha256) · [Source and protected-file verification](../backend/node_modules/.cache/reztro-4a-access-remediation-20261205/manifest-verification.json)

Both guarded browser runs used loopback Firestore project `demo-reztro-test`. Final teardown confirmed zero guarded Chrome or Firestore processes and zero listeners on the four checked emulator ports. All 17 baseline categories and the additional independent failure-class regression passed. The gate remains at independent 4A-ACCESS reacceptance before 4B, 4C, 4D or Step 5. [Shutdown record](../backend/node_modules/.cache/reztro-4a-access-remediation-20261205/shutdown.json)

4A-ACCESS — A04 AND A05 BLOCKERS REMEDIATED

4A-ACCESS — DEVELOPER VERIFICATION PASS

MULTI-TENANT AUTHENTICATION — EXISTING ACCEPTED MODEL PRESERVED

FIVE-APPLICATION FEATURE PRESERVATION VERIFIED

4A-ACCESS — READY FOR INDEPENDENT REACCEPTANCE

STOP FOR REVIEW.

