# Reztro 4A-ACCESS systematic remediation V3

5 December 2026. **Developer verification PASS.** V3 addresses the A05 defect in the individual department editor. The editor retains explicit owner choices across authoritative reviews and requires another deliberate save when account state changes. Independent reacceptance remains pending. [Independent V2 finding](STEP_4A_ACCESS_INDEPENDENT_REACCEPTANCE_V2.md) · [Prior remediation](STEP_4A_ACCESS_REMEDIATION_V2.md)

## Original failure and architectural correction

Before runtime edits, the unchanged supplemental probe reproduced the failure in guarded Chrome. The owner selected Cashier while the employee was a Waiter. A delegated manager changed the role to Cashier and then to Helper. The second review replaced the owner's Cashier proposal with Helper even though the owner retained the same reason and had sent zero mutations. The original assertion failed, exit 1, and the guarded environment shut down. The previous implementation inferred intent from differences against a baseline that it replaced on every refresh. A temporary match with the server erased the evidence of a deliberate edit. [Fresh failing probe](../backend/node_modules/.cache/reztro-4a-access-v3-20261205/red.log) · [Historical failure capture](evidence/step-4a-access-independent-reacceptance-v2/individual-second-review.png)

The new editor session keeps the original employee snapshot and a separate latest authoritative snapshot, including account eligibility, membership version and credential version. Explicit role and delegation choices live in their own fields. The displayed proposal combines those choices with current values for fields the owner has left untouched. The reason belongs to that editor session. A review notice and unresolved acknowledgement can coexist while the draft remains open. [Preimplementation transition model](../backend/node_modules/.cache/reztro-4a-access-v3-20261205/state-model.md) · [State transitions](../frontend/src/pages/admin/sub-pages/StaffManagement/employeeBulkAccess.ts) · [Editor integration](../frontend/src/pages/admin/sub-pages/StaffManagement/EmployeeAccess.tsx)

## State transitions and invariants

| Event or state | Contract |
| --- | --- |
| Open employee | Capture the original identity and current authoritative snapshot with an empty choice map and reason. A new employee edit starts independently. |
| Leave a field untouched | Read its latest authoritative value. Changes by another administrator in that department stay in place. |
| Select a role or keep the displayed role | Record an explicit field value, including the original role. **Keep this role** makes the displayed value explicit without first switching the selector. A matching server value leaves that intent in place. |
| Remove access | Record an explicit removal. An untouched field with no current access continues following the server. |
| Use current role or delegation | Reset that field by removing its explicit override. The authoritative value now follows future refreshes. The operation requires a separate save. |
| Delegation | Preserve an explicit yes or no across refreshes. Explicit yes with absent Restaurant Admin access blocks saving until the operator chooses an eligible role or resets delegation. Removing Admin with untouched delegation clears its effective delegation under the existing server rule. |
| Authoritative review | Update current identity, status, roles and versions. Preserve all explicit fields and the reason. The notice identifies changed departments, delegation or relevant account state. Missing or ineligible accounts retain the visible draft and cannot be saved. |
| Explicit save | Capture the current editor snapshot and preflight the authoritative roster. A material discrepancy sends zero mutations and prompts another save. A matching eligible snapshot supplies the exact submitted permissions and optimistic versions. The existing server enforces transactional authorization and version fences. |
| Verified no change | Complete the session with a point-in-time result when the fresh roster already satisfies the proposal. There is no mutation or audit entry, so the existing session version remains valid. |
| Updated, rejected or unconfirmed | Acknowledged completion closes the draft. Rejected or unconfirmed writes retain it and show recovery guidance. Uncertainty stays visible through a later review or explicit switch. No request is retried automatically. |
| Cancel or switch editor | Cancellation drops the draft without mutation. An explicit switch closes the previous edit with a status message if it had entered changes. The next employee starts with a clean choice map and reason. |

The busy controls freeze the active form and employee switches during the request. Before applying an asynchronous review or acknowledgement, the editor checks that the captured snapshot is still current. Its cleanup invalidates pending reviews when the editor leaves the page. [Editor request and save guards](../frontend/src/pages/admin/sub-pages/StaffManagement/EmployeeAccess.tsx)

## Adjacent workflow assessment

| Area | Verification |
| --- | --- |
| Repeated convergence and divergence | The exact original assertions remain intact. The durable Chrome case adds four server changes from Cashier to Helper to Cashier to Cleaner. Every stale preflight retains Cashier, the reason and the current unrelated Kitchen value, and sends zero writes. The final explicit save changes the role once, preserves the profile and records the owner's audit reason. |
| Original value, multiple departments and reset | Chrome pins the initial Staff role and separately removes Kitchen in the draft. After a concurrent role update the pinned role remains until **Use current** is selected. Cancellation preserves the authoritative permissions, and reopening resets the editor session. |
| Administrative delegation | Units exercise explicit delegation through convergence, loss of Admin access, and reset. Chrome verifies the incompatible choice remains visible and the save stays disabled until the choice is resolved. The existing owner and delegate checks remain authoritative. |
| Eligibility, status and versions | Focused units cover unavailable and ambiguous records, activation in both directions, credential and membership drift, invalid roles and delegation. Current company and restaurant authorization, linkage and transactions retain their accepted contracts. |
| Pending requests and lost acknowledgement | The browser delays preflight and checks the role selector, cancellation and employee switch remain disabled during that request. A separate actual write commits while its acknowledgement is dropped. The editor shows **Unconfirmed**, keeps the reason and explicit choices and makes one attempt. The next employee opens with its own access and no inherited choices. |
| Genuine no-change and partial results | The individual no-change case keeps versions, permissions and audit history intact. Prior independent bulk cases cover stale no-change, post-write verification, cancellation after drift, a failed final roster read, a named post-preflight partial rejection and a real commit with a lost response. |

The browser uses synthetic fixtures. [Retained Cashier proposal with current Helper role](evidence/step-4a-access-remediation-v3/individual-successive-review.png) · [Resetting to current access](evidence/step-4a-access-remediation-v3/individual-reset.png) · [Individual verified no change](evidence/step-4a-access-remediation-v3/individual-verified-no-change.png) · [Unconfirmed individual save](evidence/step-4a-access-remediation-v3/individual-unconfirmed.png)

## A01–A12 and five-application preservation

| ID | Preservation evidence |
| --- | --- |
| A01 | The owner and authorized delegate retain the dedicated Admin Access Management entry. |
| A02 | Existing Staff profiles and employee identity were preserved through grants, stale reviews and cancellation. |
| A03 | Owner-controlled account provisioning, credentials and authorized password reset retain their existing contracts. |
| A04 | The named bulk selection retains filtered-out employees, IDs, individual login, current and proposed access, hidden target removal and cancellation. |
| A05 | Individual explicit intent persists across successive reviews, while bulk stale review, per-target transactional and uncertain outcomes retain their established behavior. |
| A06 | Individual credentials and the normalized globally unique username policy remain in force. |
| A07 | Department authorization, owner and delegated-manager restrictions, and route and application admission retain their server enforcement. |
| A08 | Independent Staff and Kitchen grants remain supported. Concurrent changes to an untouched department are preserved. |
| A09 | Account activation, deactivation and owner-assisted credential recovery retain their existing flows. Versions and status are compared before submitting. |
| A10 | Accepted HTTP and Socket.IO authority checks and independent session behavior continue to use current credentials and membership. |
| A11 | Real writes keep their attributed audit entries and reasons. Verified unchanged operations write no audit entry. |
| A12 | Restaurant-specific Staff and Kitchen login and authorized profile information are preserved. Initial Kitchen sign-in stays quiet and genuine authentication errors remain visible. |

Company Platform identity, tenant onboarding and entitlements, Restaurant Admin management, Staff service and settlement, Kitchen preparation and projection, and Customer QR ordering and receipt recovery remain in scope. The approved eleven-step roadmap, permanent commercial workflow assessment and feature-preservation policy remain authoritative. D05 remains active. D06 awaits owner and accountant approval. QA-001 retains its accepted application-session closure. [Approved requirements](STEP_4A_ACCESS_ACCEPTANCE_MATRIX.md) · [Roadmap](../ENGINEERING_ROADMAP.md) · [Guardrails](../IMPLEMENTATION_GUARDRAILS.md) · [Feature preservation](../FEATURE_PRESERVATION_MATRIX.md) · [Test strategy](../TEST_STRATEGY.md)

## Verification checkpoints

| Additional check | Result | Exit |
| --- | --- | --- |
| [Unchanged V2 supplemental probe on the submitted baseline](../backend/node_modules/.cache/reztro-4a-access-v3-20261205/red.log) | Expected failing Cashier preservation assertion. The other two substantive cases passed. | 1 |
| [Focused draft-state and outcome units](../backend/node_modules/.cache/reztro-4a-access-v3-20261205/focused-review.log) | 11/11 | 0 |
| [Unchanged repeated-review probe on V3](../backend/node_modules/.cache/reztro-4a-access-v3-20261205/independent-extra-retry1.log) | 4/4 | 0 |
| [Durable V3 reviewed-state browser regression](../backend/node_modules/.cache/reztro-4a-access-v3-20261205/review-v2-retry1.log) | 9/9 | 0 |
| [Unchanged stale bulk no-change probe](../backend/node_modules/.cache/reztro-4a-access-v3-20261205/original-recheck-retry1.log) | 4/4 | 0 |
| [Historical A04/A05 assertions with two-restaurant verification](../backend/node_modules/.cache/reztro-4a-access-v3-20261205/review-access-retry1.log) | 3/3 | 0 |

| Baseline category | Evidence | Result | Exit |
| --- | --- | --- | --- |
| Backend syntax | [Fresh](../backend/node_modules/.cache/reztro-4a-access-v3-20261205/syntax-retry1.log) | Pass | 0 |
| Backend units | [Fresh](../backend/node_modules/.cache/reztro-4a-access-v3-20261205/backend-retry1.log) | 63/63 | 0 |
| Frontend units | [Fresh](../backend/node_modules/.cache/reztro-4a-access-v3-20261205/frontend-retry1.log) | 48/48 | 0 |
| Focused Kitchen preparation | [Fresh](../backend/node_modules/.cache/reztro-4a-access-v3-20261205/focused-retry1.log) | 8/8 | 0 |
| TypeScript baseline | [Fresh](../backend/node_modules/.cache/reztro-4a-access-v3-20261205/types-retry1.log) | 35 existing unused-declaration diagnostics, zero new | 0 |
| Route and event inventory | [Fresh](../backend/node_modules/.cache/reztro-4a-access-v3-20261205/inventory-retry1.log) | 135 registrations, 133 unique | 0 |
| Production build | [Fresh](../backend/node_modules/.cache/reztro-4a-access-v3-20261205/build-retry1.log) | All five production entries and local assets verified. Existing chunk-size warning. | 0 |
| Authentication and continuity | [Reused](../backend/node_modules/.cache/reztro-4a-access-independent-20261204/auth.log) | 9/9 | 0 |
| Socket.IO authorization and recovery | [Reused](../backend/node_modules/.cache/reztro-4a-access-independent-20261204/socket.log) | 38/38 | 0 |
| Original Phase 4A probes | [Reused](../backend/node_modules/.cache/reztro-4a-access-independent-20261204/probes.log) | 8/8 | 0 |
| Phase 4A reacceptance probes | [Reused](../backend/node_modules/.cache/reztro-4a-access-independent-20261204/extra.log) | 7/7 | 0 |
| Phase 4A V2 probes | [Reused](../backend/node_modules/.cache/reztro-4a-access-independent-20261204/adjacent.log) | 4/4 | 0 |
| Financial and write integrity | [Reused](../backend/node_modules/.cache/reztro-4a-access-independent-20261204/write-audit.log) | 175/175 | 0 |
| Company Platform | [Reused](../backend/node_modules/.cache/reztro-4a-access-independent-20261204/platform.log) | 46/46 | 0 |
| Full Firestore regression | [Reused](../backend/node_modules/.cache/reztro-4a-access-independent-20261204/firestore.log) | 389/389 | 0 |
| Employee Access integration | [Fresh](../backend/node_modules/.cache/reztro-4a-access-v3-20261205/access.log) | 7/7 | 0 |
| Five-application Chrome and original Admin continuity assertion | [Fresh](../backend/node_modules/.cache/reztro-4a-access-v3-20261205/review-browser.log) | 49/49 | 0 |

The reused suites previously passed independently. For each reused category, the 61 applicable backend, lockfile, fixture, launcher, emulator and inventory inputs matched the recorded fingerprint. The editor and its standalone browser fixture are outside those suites' execution paths. The ledger records commands, input hashes, test counts, outcomes and teardown. [Verification ledger](../backend/node_modules/.cache/reztro-4a-access-v3-20261205/verification.json)

The full Chrome run exercised the filtered selection, lost acknowledgement, five independently authenticated app entries and replacement-session checks. It also exercised historical Kitchen rendering, explicit preparation, QR ordering and payment and receipt recovery. The focused two-restaurant probe retained globally unique normalized logins, verified separate restaurant context and kept department-specific access. A restaurant-scoped username migration remains a separate owner decision. [Five-application Chrome](../backend/node_modules/.cache/reztro-4a-access-v3-20261205/review-browser.log) · [Two-restaurant probe](../backend/node_modules/.cache/reztro-4a-access-v3-20261205/review-access-retry1.log)

## Source integrity, shutdown and release gates

All 234 V2 manifest entries and 51 protected files matched at intake. The V3 delta changes two Admin runtime files and extends their frontend unit and guarded browser fixtures. The V3 manifest covers 252 entries and includes the previous manifest, independent V2 failure report and historical screenshots. All 51 protected files matched again. The original supplemental failure fixture was rerun byte-for-byte, and the earlier bulk and Admin continuity assertions remain preserved. [Intake](../backend/node_modules/.cache/reztro-4a-access-v3-20261205/intake.json) · [V3 manifest](STEP_4A_ACCESS_REMEDIATION_V3.sha256) · [Final source integrity](../backend/node_modules/.cache/reztro-4a-access-v3-20261205/manifest-verification.json)

All 17 applicable developer categories and the additional focused checks passed. Guarded tests used only synthetic data in disposable loopback Firestore. Final process checks found zero guarded Chrome processes, zero guarded Firestore processes and zero listeners on the four checked ports. Fresh full independent verification remains mandatory. Phase 4B, 4C, 4D and Step 5 remain gated. Coordinated frontend and API rollout, shared-origin production review, physical devices and printers, professional security review and the controlled pilot remain release gates. [Guarded shutdown](../backend/node_modules/.cache/reztro-4a-access-v3-20261205/shutdown.json) · [Accepted authentication boundary](STEP_4A_AUTH_INDEPENDENT_REACCEPTANCE.md)

4A-ACCESS — A05 SYSTEMATIC REMEDIATION V3 COMPLETE

4A-ACCESS — EXPLICIT OWNER INTENT PRESERVATION VERIFIED

4A-ACCESS — SUCCESSIVE REVIEW CONSISTENCY VERIFIED

4A-ACCESS — DEVELOPER VERIFICATION PASS

MULTI-TENANT AUTHENTICATION — EXISTING MODEL PRESERVED

FIVE-APPLICATION FEATURE PRESERVATION VERIFIED

4A-ACCESS — READY FOR INDEPENDENT REACCEPTANCE

STOP FOR REVIEW.
