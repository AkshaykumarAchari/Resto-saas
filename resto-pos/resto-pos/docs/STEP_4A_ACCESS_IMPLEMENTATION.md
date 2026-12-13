# Reztro 4A-ACCESS implementation

4 December 2026. **Developer verification PASS.** The owner authorized the approved 12-requirement Employee & Department Access Management scope after 4A-AUTH independent reacceptance. [Approved assessment](STEP_4A_ACCESS_ASSESSMENT.md) · [4A-AUTH reacceptance](STEP_4A_AUTH_INDEPENDENT_REACCEPTANCE.md) · [Acceptance matrix](STEP_4A_ACCESS_ACCEPTANCE_MATRIX.md)

## Architecture and permission matrix

The existing profile stays in `staff`. A linked `authUsers` record supplies individual credentials and points to `memberships`. Explicit managed department grants are stored on that existing membership, preserving the stable user and staff IDs. Login and authenticated requests derive authority from the currently selected server-issued application session and the corresponding department role. Business APIs and Socket.IO continue checking the current actor, role, physical service scope, restaurant and applicable features. App-specific cookies, CSRF, origin and tab continuity remain in force. [Employee account service](../backend/employee-access.js) · [Session and role service](../backend/security.js) · [HTTP policy](../backend/security-policy.js)

| Role or entitlement | Explicit department | Functional authority |
| --- | --- | --- |
| Restaurant owner | Existing Admin, Staff and Kitchen eligibility retained | Existing owner capabilities, including access and administrative grant management. Existing operational and tenant restrictions apply. |
| Restaurant manager | Restaurant Admin | Existing manager administration, reporting, catalog, table, assignment and restaurant business authority. Access management requires explicit owner delegation. A delegate can manage eligible operational accounts within the restaurant and cannot modify administrative accounts or delegate further. |
| Restaurant manager | Staff Dashboard | Existing floor and management service capability for Staff operations, including authorized order, payment and closure actions. Admin and Kitchen capabilities require the corresponding app scope. |
| Waiter | Staff Dashboard | Existing assigned table scope, order creation and read, bill read and payment request. Payment settlement requires the explicit waiter cashier permission. |
| Cashier | Staff Dashboard | Existing bill/order reads, payment requests and settlement. |
| Helper | Staff Dashboard | Existing assigned table scope, order read and service capabilities. |
| Cleaner | Staff Dashboard | Existing assigned table scope and service capability. |
| Kitchen employee | Kitchen Dashboard | Existing kitchen order reads and explicit preparation capability. |
| Guest and Company Platform | Existing separate realms | Existing guest sitting capability and platform identity. Restaurant employee grants do not establish either realm. |

Legacy memberships remain on their accepted role-derived eligibility unless an authorized operator saves explicit access. New staff profiles receive no account and no implicit grant. New individual accounts can be active with zero eligible dashboards. Multiple approved roles may coexist across different dashboards without adding a parallel identity. The role label in Staff Management remains operational display data. Editable department roles and optional Admin manager delegation derive server capability, while existing floor and shift restrictions retain their own checks.

## Account lifecycle and data integrity

- Provisioning selects an existing verified profile and creates the credential and membership in one Firestore transaction with its audit event. Preexisting or ambiguous links and reused login conflicts require operator review. The guarded synthetic concurrency test confirmed only one of two new logins can link to the same profile. The implementation introduces no live-data migration or historical edits.
- Password setup and reset use the existing scrypt policy. The owner creates the individual password and hands it to the employee privately. The owner also manages deactivation and reactivation. Access audit records carry actor and target identifiers, a reason and safe changed state. Passwords and hashes stay out of history and responses. The legacy disable path requires a viable alternative before disabling an owner.
- Account actions recheck the admitted principal and the target in the write transaction. Optimistic account and membership versions prevent stale edits. Department updates advance membership version, and password/status changes advance user version. This can require new sign-in across the individual's sessions. The granted capabilities of an unaffected department remain available after reauthentication. Revocation applies to current server checks and future Socket.IO reconnects.
- A multi-employee update applies the one selected department independently per person. The screen reports how many completed and lists individual problems so an operator can resolve a partial bulk outcome. Every successful update is transactional and separately audited.

## Workflow comparison

| Workflow | Previous | 4A-ACCESS |
| --- | --- | --- |
| Staff profile and account setup | Staff Management created an employee profile. Existing protected account API and controlled operator paths handled credentials separately from the UI. | Access Management selects an existing employee, provisions an individual login and chooses the employee's authorized dashboard roles. Staff Management remains the employee directory and assignment workflow. |
| Employee sign-in | Earlier profile lookup collected the restaurant and employee identifiers, name and phone. Accepted 4A-AUTH replaced that lookup with provisioned login/password. | A restaurant launch link displays its Restaurant ID, or staff can enter the ID directly. Managed Staff and Kitchen accounts authenticate with that restaurant context and their own credentials. Existing compatible direct sign-in remains available for older memberships. The employee name is retrieved after sign-in. |
| Profile and access history | Staff and Kitchen profiles showed selected employee fields. A staff record could lack a restaurant display name and Kitchen did not forward the employee contact field. | Session projection uses the authorized restaurant record and permitted own-profile information. Staff and Kitchen keep their existing account panel and sign-out. Admin sees the individual's authorized account and access history. |

Employee ID remains a display identifier. The restaurant-specific link identifies the restaurant without establishing authentication or grant authority. Password recovery instructions direct employees to the restaurant owner. No employee record or unrelated contact data is needed before authentication.

## Owner observations, preservation and current risks

- Existing guarded onboarding accepts `Asia/Kolkata`, persists it and rejects invalid timezone input. The owner's original input and response were unavailable for reproduction. Guarded Chrome also confirmed the invalid value shows the existing inline validation message and leaves the restaurant record unchanged, then completes onboarding with `Asia/Kolkata`. Normal staff profiles lacking their own restaurant name now resolve it through the authorized restaurant record. Unresolved restaurant names use a generic display label.
- Manual Firestore data persistence uses the separate `demo-reztro-local` snapshot workflow. Guarded verification uses disposable `demo-reztro-test` fixtures. [Local snapshot procedure](../LAN_DEVELOPMENT.md#persisting-disposable-manual-development-fixtures)
- The five-application preservation policy, all 12 requirements and the existing application boundaries are in the [acceptance matrix](STEP_4A_ACCESS_ACCEPTANCE_MATRIX.md). D05 remains active. D06 requires owner and accountant approval. 4B, 4C and Step 5 remain gated. The independent 4A-AUTH application-session acceptance and shared-origin production readiness limitation remain applicable.
- Active records updated for the approved requirements are the roadmap, product specification, architecture and decision registers, implementation guardrails, feature preservation matrices, test strategy, Step 4 plan and pending work, QA register, local runbooks, workspace skill and rules, and generated route inventory. Historical acceptance reports and manifests remain evidence.

For commercial operations, document how each restaurant hands off individual credentials privately, who verifies employee identity for resets, and how existing ambiguous links are reviewed without breaking employee history. Employee turnover and manager delegation require an owner handover process for access revocation and retained audit attribution. Production audit retention, independent owner recovery and shared-origin containment remain separate readiness decisions. Restaurant employees continue to use authoritative operational assignments for floor and time scope.

## Verification and durable evidence

All 17 mandatory checks passed with exit code 0. The baseline matched all 190 source entries at intake. Final verification matched all 51 protected files, preserved the prior acceptance reports and manifests, and recorded all authorized changes in the 205-entry manifest. Every guarded checkpoint recorded its inputs, command, count, exit and emulator shutdown. The final process check found zero remaining guarded Firestore or Chrome processes and zero listeners on the checked loopback emulator ports. [Updated source manifest](STEP_4A_ACCESS_IMPLEMENTATION.sha256) · [Integrity ledger](../backend/node_modules/.cache/reztro-4a-access-20261204/integrity.json) · [Suite ledger](../backend/node_modules/.cache/reztro-4a-access-20261204/verification.json) · [Final shutdown](../backend/node_modules/.cache/reztro-4a-access-20261204/shutdown.json)

| Fresh check | Exact command | Result and exit code |
| --- | --- | --- |
| Employee access integration | `npm.cmd --prefix backend run test:emulator -- --access` | 7/7, exit 0. [Log](../backend/node_modules/.cache/reztro-4a-access-20261204/access-retry2.log) |
| Targeted application authentication | `npm.cmd --prefix backend run test:emulator -- --auth` | 9/9, exit 0. [Log](../backend/node_modules/.cache/reztro-4a-access-20261204/auth-retry1.log) |
| Guarded Chrome and unchanged Admin assertion | `node backend/test/phase4a-auth-independent-browser.cjs` | 48/48, exit 0. [Log](../backend/node_modules/.cache/reztro-4a-access-20261204/review-browser-retry3.log) |
| Socket.IO authorization | `npm.cmd --prefix backend run test:emulator -- --socket` | 38/38, exit 0. [Log](../backend/node_modules/.cache/reztro-4a-access-20261204/socket.log) |
| Original Phase 4A probes | `node backend/test/phase4a-independent.cjs` | 8/8, exit 0. [Log](../backend/node_modules/.cache/reztro-4a-access-20261204/probes.log) |
| Expanded Phase 4A probes | `node backend/test/phase4a-reacceptance.cjs` | 7/7, exit 0. [Log](../backend/node_modules/.cache/reztro-4a-access-20261204/extra.log) |
| Independent V2 probes | `node backend/test/phase4a-reacceptance-v2.cjs` | 4/4, exit 0. [Log](../backend/node_modules/.cache/reztro-4a-access-20261204/adjacent.log) |
| Financial and write integrity | `npm.cmd --prefix backend run test:emulator -- --write-audit` | 175/175, exit 0. [Log](../backend/node_modules/.cache/reztro-4a-access-20261204/write-audit.log) |
| Standalone Platform | `npm.cmd --prefix backend run test:emulator -- --platform` | 46/46, exit 0. [Log](../backend/node_modules/.cache/reztro-4a-access-20261204/platform.log) |
| Full Firestore | `npm.cmd --prefix backend run test:emulator` | 389/389, exit 0. [Log](../backend/node_modules/.cache/reztro-4a-access-20261204/firestore.log) |
| Backend units | `npm.cmd --prefix backend test` | 63/63, exit 0. [Log](../backend/node_modules/.cache/reztro-4a-access-20261204/backend-retry3.log) |
| Frontend units | `npm.cmd --prefix frontend test` | 37/37, exit 0. [Log](../backend/node_modules/.cache/reztro-4a-access-20261204/frontend-retry2.log) |
| Focused Kitchen | `node --test backend/test/kitchen-preparation.test.cjs` | 8/8, exit 0. [Log](../backend/node_modules/.cache/reztro-4a-access-20261204/focused-retry1.log) |
| Backend syntax | `npm.cmd --prefix backend run check:syntax` | Passed, exit 0. [Log](../backend/node_modules/.cache/reztro-4a-access-20261204/syntax-retry6.log) |
| TypeScript baseline | `npm.cmd --prefix frontend run typecheck:baseline` | 35 known diagnostics matched, exit 0. [Log](../backend/node_modules/.cache/reztro-4a-access-20261204/types-retry2.log) |
| Route and event inventory | `npm.cmd --prefix backend run inventory:check` | 135 active, 133 unique, 13 dormant, 11 commands and 25 events, exit 0. [Log](../backend/node_modules/.cache/reztro-4a-access-20261204/inventory.log) |
| Five-entry production build | `npm.cmd --prefix frontend run build:verify` | All five HTML entries and local asset references verified, exit 0. [Log](../backend/node_modules/.cache/reztro-4a-access-20261204/build-retry3.log) |

### Actual guarded browser screenshots

The screenshots show synthetic data from the same guarded Chrome run. The Admin images show an active employee with Staff access retained after Kitchen removal and the separate editor and audit history. The Staff and Kitchen images show the signed-in employee's own details and the resolved restaurant. [Admin roster](evidence/step-4a-access/reztro-4a-access-admin-roster.png) · [Department editor and access history](evidence/step-4a-access/reztro-4a-access-admin-history.png) · [Kitchen restaurant-specific sign-in](evidence/step-4a-access/reztro-4a-access-kitchen-sign-in.png) · [Kitchen account panel](evidence/step-4a-access/reztro-4a-access-kitchen-profile.png) · [Staff account panel](evidence/step-4a-access/reztro-4a-access-staff-profile.png)

The first browser run found that the collapsed navigation hid the accessible button name. The navigation now has an explicit accessible name and the completed runs verified the actual account workflow. The expanded browser fixture checked timezone feedback and captured settled panels. The final run also verified the full Kitchen restaurant ID after the scoped layout correction. Browser, syntax, frontend units, type baseline and build ran again. The backend suites and route inventory kept the same consumed inputs. The TypeScript check removed one prior unused-field diagnostic because the Staff panel displays the authorized restaurant name. The remaining 35 existing diagnostics and the large frontend chunk warning are recorded as baseline debt.

The screenshot review found that long Kitchen profile identifiers were truncated. The Kitchen drawer now wraps employee and restaurant identifiers. Guarded Chrome verified the long restaurant ID has no horizontal overflow, and the final screenshots show the full text.

**4A-ACCESS — IMPLEMENTATION COMPLETE**

**4A-ACCESS — FIVE-APPLICATION FEATURE PRESERVATION VERIFIED**

**4A-ACCESS — DEVELOPER VERIFICATION PASS**

**4A-ACCESS — READY FOR INDEPENDENT ACCEPTANCE**

STOP FOR REVIEW.
