# Reztro 4A-AUTH implementation and developer verification

4 December 2026. QA-001 remains pending independent acceptance. D05 remains active, and D06 awaits owner and accountant approval. Phase 4A independent acceptance V2 is the baseline for this work. [Assessment](STEP_4A_AUTH_ASSESSMENT.md) ? [Accepted V2](STEP_4A_INDEPENDENT_REACCEPTANCE_V2.md) ? [QA register](QA_DEFECT_REGISTER.md)

## Reproduction and implementation

Before authentication changes, all 178 reviewed source hashes, 51 protected hashes and two additions from independent V2 matched. The guarded reproduction logged an Admin login setting `reztro_auth`. The shared selector used by the old Admin, Staff and Kitchen entries authenticated that cookie with HTTP 200. The new explicit Kitchen selector was unsupported by the old server. The independent-session assertion failed with exit 1, and the emulator closed.

One centralized issuer and identity store now binds restaurant sessions to the explicitly chosen application before persisting the opaque token's digest. Company Portal retains its separate platform realm, and Customer QR Menu retains its independently issued sitting capability. HTTP and Socket.IO verify the selected cookie against server-side application, expiry and current authority. The assessment gives the admission and session matrices. [Authentication service](../backend/security.js) ? [HTTP authorization](../backend/security-policy.js) ? [Realtime authorization](../backend/security-realtime.js) ? [Role and session matrices](STEP_4A_AUTH_ASSESSMENT.md#account-eligibility)

Logout revokes the exact application session. An inert cookie can remain until expiry or replacement, which keeps a delayed logout response from deleting a replacement cookie. Credential changes and account-wide revocation retain the identity-version fence. Legacy restaurant sessions without application scope require explicit reauthentication. Existing platform and QR cookies remain valid within their authorities. Hosted cookies retain their existing Secure, HttpOnly and SameSite protections. CSRF remains bound to the selected opaque credential and the request origin.

Shared order and financial APIs retain capability, tenant and resource checks. Admin manages QR proof and backfill under the layout capability. Staff can open a sitting for an assigned or otherwise authorized table using its server-resolved identity. The Kitchen authority stays within its approved preparation and order read surface. Kitchen order, quantity, outbox and payment domain implementations retain their accepted behavior.

## Durable work checkpoints

The evidence directory is `backend/node_modules/.cache/reztro-4a-auth-20261203`. Each completed run records command, output and exit code in separate files, with timestamp and listener checks for guarded suites. During resumption, the original socket run had no completion marker and no remaining Firestore or Node process. The corrected socket fixture explicitly supplied the application when checking malformed CSRF and independently checked the missing application. The initial five-entry build stopped under the Windows sandbox. The approved local retry verified the five entries and their assets.

The first full Firestore run exhausted the shared synthetic loopback login quota between serial fixtures. The authentication and ordering fixtures now restore their pre-suite quota record. The multipart and parser fixture also sends the explicit Admin selector so it still exercises the original tenant and validation checks. The final write-audit fixtures now sign the waiter into Staff for the logout-all race and sign the kitchen employee into Kitchen for the profile-deletion race. These changes are confined to the tests.

The first Chrome run reached the five-app isolation case and later failed the global page-error assertion. The force-close setup had injected an order with no order type, and the new Kitchen sign-in rendered that fixture. The force-close fixture now identifies its dine-in order type. The separate historical quantity fixture still exercises incomplete quantities and compares stored values.

All mandatory developer suites passed. The Firestore and browser process checkpoints confirm the guarded services shut down. QA-001 remains pending independent acceptance.

| Suite | Exact command | Result | Checkpoint |
| --- | --- | --- | --- |
| Backend syntax | `npm.cmd --prefix backend run check:syntax` | Syntax passed, exit 0 | [Log](../backend/node_modules/.cache/reztro-4a-auth-20261203/syntax-retry3.log) |
| Backend unit and baseline | `npm.cmd --prefix backend test` | 63/63, exit 0 | [Log](../backend/node_modules/.cache/reztro-4a-auth-20261203/backend-retry.log) |
| Frontend unit and baseline | `npm.cmd --prefix frontend test` | 33/33, exit 0 | [Log](../backend/node_modules/.cache/reztro-4a-auth-20261203/frontend-retry.log) |
| TypeScript baseline | `npm.cmd --prefix frontend run typecheck:baseline` | 36 existing TypeScript diagnostics matched, exit 0 | [Log](../backend/node_modules/.cache/reztro-4a-auth-20261203/types-retry.log) |
| Five production entries | `npm.cmd --prefix frontend run build:verify` | Five HTML entries and their local assets verified, exit 0 | [Log](../backend/node_modules/.cache/reztro-4a-auth-20261203/build-retry2.log) |
| Route/event inventory | `npm.cmd --prefix backend run inventory:check` | 132 active registrations, 130 unique, 13 dormant, 11 Socket.IO commands and 25 event names, exit 0 | [Log](../backend/node_modules/.cache/reztro-4a-auth-20261203/inventory-retry.log) |
| Targeted application authentication | `npm.cmd --prefix backend run test:emulator -- --auth` | 4/4, exit 0, Firestore shut down | [Log](../backend/node_modules/.cache/reztro-4a-auth-20261203/auth-retry4.log) |
| Targeted Socket.IO | `npm.cmd --prefix backend run test:emulator -- --socket` | 38/38, exit 0, Firestore shut down | [Log](../backend/node_modules/.cache/reztro-4a-auth-20261203/socket-retry.log) |
| Original guarded Phase 4A probes | `node backend/test/phase4a-independent.cjs` | 8/8, exit 0, Firestore shut down | [Log](../backend/node_modules/.cache/reztro-4a-auth-20261203/probes-retry.log) |
| Expanded guarded Phase 4A probes | `node backend/test/phase4a-reacceptance.cjs` | 7/7, exit 0, Firestore shut down | [Log](../backend/node_modules/.cache/reztro-4a-auth-20261203/extra-retry.log) |
| Independent V2 failure-class probes | `node backend/test/phase4a-reacceptance-v2.cjs` | 4/4, exit 0, Firestore shut down | [Log](../backend/node_modules/.cache/reztro-4a-auth-20261203/adjacent-retry.log) |
| Guarded Chrome | `npm.cmd --prefix backend run test:browser` | 44/44, exit 0, Firestore shut down | [Log](../backend/node_modules/.cache/reztro-4a-auth-20261203/chrome-retry.log) |
| Standalone platform | `npm.cmd --prefix backend run test:emulator -- --platform` | 46/46, exit 0, Firestore shut down | [Log](../backend/node_modules/.cache/reztro-4a-auth-20261203/platform-retry.log) |
| Targeted write suspension and financial integrity | `npm.cmd --prefix backend run test:emulator -- --write-audit` | 175/175, exit 0, Firestore shut down | [Log](../backend/node_modules/.cache/reztro-4a-auth-20261203/write-audit.log) |
| Complete Firestore regression | `npm.cmd --prefix backend run test:emulator` | 377/377, exit 0, Firestore shut down | [Log](../backend/node_modules/.cache/reztro-4a-auth-20261203/firestore-retry2.log) |

Guarded Chrome 158.0.8127.89 verified all five built entries in a single browser context with separate signed-in accounts, two QR sittings, a stale restaurant cookie and a second Staff tab. Refresh retained each identity. Staff logout and relogin left the Portal, Admin, Kitchen and QR sessions authorized. The follow-up process check found zero Playwright Chrome processes.

Suite inputs and timestamps are saved alongside the logs. The source manifest covers current reviewed source, authentication fixtures and the deliverable documents. The independent V2 acceptance report and the 51 external protected files matched their original digests. [Verification ledger](../backend/node_modules/.cache/reztro-4a-auth-20261203/verification.json) · [Browser shutdown](../backend/node_modules/.cache/reztro-4a-auth-20261203/chrome-retry.shutdown-processes.json) · [Source fingerprints](STEP_4A_AUTH_IMPLEMENTATION.sha256)

## Authentication and preservation coverage

| Failure class | Guarded coverage |
| --- | --- |
| Cookie and selector confusion | The actual HTTP issuer issues distinct HttpOnly cookies and scopes. Shared-jar reads compare application and identity. Swapped names, stale cookies, legacy rows, unsupported selectors, wrong-role logins and foreign application CSRF are rejected. Admin retains table QR authority. Staff uses normal table views and opens authorized sittings without a QR credential. Kitchen cannot use its session to open a sitting. |
| Current authorization and replay | Scoped sign-out and replacement, exact-token revocation, account-wide invalidation, expiry, disabled memberships, changes in ownership, role and assignments, suspension, and authorization during Firestore transaction retry. |
| Socket.IO and guest scope | Scope-bound handshake and CSRF, concurrent Staff and Kitchen sockets, rejected foreign rooms, revoked and expired reconnect, current recipient checks, guest sitting isolation, authoritative lifecycle and financial projections. |
| Actual browser behavior | Company login and explicit restaurant application login in one context. Admin and Kitchen use the same owner and Staff uses a different owner in a separate tenant. Two QR sittings coexist. Negative navigation, stale legacy credentials, a second Staff tab, reload and Staff-only sign-out/relogin use the built application and guarded HTTP endpoints. |
| Accepted business paths | Guest and Staff ordering and recovery, partial cooking and command recovery, Ready/Clear and KOT quantity presentation, notification recovery, historical integrity, D05 settlement, guest/staff receipt recovery, paid-order preparation, table and sitting lifecycle, Company Portal provisioning and tenant controls. |

The original V2 acceptance report and historical checkpoints remain in place. The executable probes use the current application selectors and appropriate issued cookies. The kitchen, ordering, outbox and payment domain code and all 51 protected references and candidates retain their baseline hashes.

## Changed source and verification files

| Scope | Files |
| --- | --- |
| Server session and authorization | `backend/security.js`, `backend/security-policy.js`, `backend/security-realtime.js` |
| Browser entry and credential selection | `frontend/src/utils/apiFetch.ts`, `frontend/src/pages/admin/main.tsx`, `frontend/src/pages/kitchen/main.tsx`, `frontend/src/pages/staff-dashboard/main.tsx`, `frontend/src/pages/staff-dashboard/StaffApp.tsx` |
| Probe and shared fixture | `backend/test/application-auth.test.cjs`, `backend/test/application-fixture.cjs` |
| Guarded mode | `backend/scripts/run-emulator.cjs`, `backend/scripts/run-tests.cjs` |
| Updated HTTP, financial and realtime fixtures | `backend/test/area-suspension.test.cjs`, `backend/test/ordering.test.cjs`, `backend/test/platform.test.cjs`, `backend/test/security.test.cjs`, `backend/test/session-lifecycle.test.cjs`, `backend/test/socket-security.test.cjs`, `backend/test/write-suspension-audit.test.cjs` |
| Phase 4A probes and browser harness | `backend/test/phase4a-independent.cjs`, `backend/test/phase4a-reacceptance.cjs`, `backend/test/phase4a-reacceptance-v2.cjs`, `backend/test/frontend-security.test.cjs`, `frontend/test/security-transport.test.cjs` |
| Inventory and deliverables | `P0_ROUTE_EVENT_INVENTORY.md`, `docs/route-event-inventory.json`, `docs/STEP_4A_AUTH_ASSESSMENT.md`, `docs/STEP_4A_AUTH_IMPLEMENTATION.md`, `docs/STEP_4A_AUTH_IMPLEMENTATION.sha256` |

## Release gates and boundaries

The browser applications use a shared trusted origin. Separate application cookies and server session scope prevent implicit authentication and credential selection across application contexts. Arbitrary JavaScript running with authority on that shared origin is outside the containment of this design. Hosted rollout must update server and browser entries together. Old unscoped restaurant sessions require an explicit sign-in per application after rollout. Existing manual, device and printer checks, financial-read performance, credential and deployment reviews, professional security review, pilot and commercial release gates remain. Phase 4B and Phase 4C remain outside this work. [Guardrails](../IMPLEMENTATION_GUARDRAILS.md) ? [Release decisions](STEP_4_PENDING_WORK.md)

**4A-AUTH — ALL-FIVE-APPLICATION SESSION ISOLATION IMPLEMENTED**

**4A-AUTH — DEVELOPER VERIFICATION PASS**

**QA-001 — REMEDIATED, PENDING INDEPENDENT ACCEPTANCE**

**4A-AUTH — READY FOR INDEPENDENT ACCEPTANCE**

## External source review follow-up

4 December 2026. The external reviewer reported a match for all 185 files in the 4A-AUTH archive and all 178 files in the separate Phase 4A V2 archive. The reviewer reported 33 frontend and eight focused kitchen tests passing, plus syntax and inventory checks. The reviewer could execute 62 of 63 backend checks in isolation because Express was unavailable for one check. The earlier local guarded backend run recorded 63/63. The external review identified no confirmed authentication blocker within the reviewed changes and independently reproduced the historical Kitchen crash.

`projectKitchenOrder` can deliver active tickets whose stored `orderType` is absent or invalid. The old card called `toUpperCase()` directly on the projected field. The dedicated regression demonstrated both a missing field and a non-string value crashing the actual guarded browser before the correction. The card now uses the neutral UNKNOWN badge for missing, null and malformed types and retains DINE-IN, DELIVERY and PRE-BOOKED for the existing Kitchen types. It also preserves explicit historical delivery, takeaway and pickup labels recognized in the existing order data. The live board includes otherwise eligible unknown tickets. Dine-In and Online lists retain their exact type scopes, and eligible Ready tickets retain History visibility. Table and KOT presentation continue to use available table information. The change is limited to Kitchen card presentation and the guarded regression.

The historical browser fixture reads back the actual authenticated projection, checks valid and unknown tickets together, verifies list and History behavior and compares every Firestore record before cleanup. The existing force-close and quantity fixtures retain their original purposes. [Mixed-type reproduction](../backend/node_modules/.cache/reztro-4a-auth-followup-20261204/chrome.log) · [Missing-type reproduction](../backend/node_modules/.cache/reztro-4a-auth-followup-20261204/chrome-retry.log)

The original backend unit run (63/63), full Firestore (377/377), standalone platform (46/46), write audit (175/175), scoped authentication (4/4), Socket.IO (38/38) and Phase 4A probe results (8/8, 7/7 and 4/4) apply to unchanged backend inputs. Their entry points do not use the changed browser test or Kitchen card. Backend syntax was rerun because it includes the modified browser test file. The earlier frontend, inventory, build and Chrome checkpoints describe the original snapshot. Two post-fix Chrome runs reached an existing cooking-start notification whose customer dock had auto-collapsed. That assertion now uses the same reopen-and-verify path as the cooked-item notice and still requires delivery and visible text. Syntax and Chrome were rerun after the fixture adjustment. The other follow-up suites had already verified the final application sources they consume. Fresh results for the follow-up are below. [First notice timeout](../backend/node_modules/.cache/reztro-4a-auth-followup-20261204/chrome-retry2.log) ? [Second notice timeout](../backend/node_modules/.cache/reztro-4a-auth-followup-20261204/chrome-retry4.log) [Original evidence ledger](../backend/node_modules/.cache/reztro-4a-auth-20261203/verification.json)

| Suite | Exact command | Result | Checkpoint |
| --- | --- | --- | --- |
| Kitchen preparation units | `node --test backend/test/kitchen-preparation.test.cjs` | 8/8, exit 0 | [Log](../backend/node_modules/.cache/reztro-4a-auth-followup-20261204/focused-retry.log) |
| Frontend unit and baseline | `npm.cmd --prefix frontend test` | 33/33, exit 0 | [Log](../backend/node_modules/.cache/reztro-4a-auth-followup-20261204/frontend-retry.log) |
| TypeScript baseline | `npm.cmd --prefix frontend run typecheck:baseline` | 36 existing diagnostics matched, exit 0 | [Log](../backend/node_modules/.cache/reztro-4a-auth-followup-20261204/types-retry.log) |
| Backend syntax, including the updated browser test | `npm.cmd --prefix backend run check:syntax` | Passed, exit 0 | [Log](../backend/node_modules/.cache/reztro-4a-auth-followup-20261204/syntax-retry2.log) |
| Route/event inventory | `npm.cmd --prefix backend run inventory:check` | 132 active registrations, 130 unique, 13 dormant, 11 socket commands and 25 event names, exit 0 | [Log](../backend/node_modules/.cache/reztro-4a-auth-followup-20261204/inventory-retry.log) |
| Five-entry production build | `npm.cmd --prefix frontend run build:verify` | All five entries and local assets verified, exit 0 | [Log](../backend/node_modules/.cache/reztro-4a-auth-followup-20261204/build-retry.log) |
| Guarded Chrome | `npm.cmd --prefix backend run test:browser` | 45/45, clean Firestore and Chrome shutdown, exit 0 | [Log](../backend/node_modules/.cache/reztro-4a-auth-followup-20261204/chrome-retry5.log) |

Chrome reverified Company Portal, Restaurant Admin, Staff Dashboard, Kitchen Dashboard and Customer QR Menu in one context, including two QR sittings and Staff logout isolation. The protected 51 files and original independent acceptance evidence matched their prior hashes. QA-001 remains pending independent acceptance. The trusted shared-origin limitation documented above remains a production-readiness review item. [Follow-up ledger](../backend/node_modules/.cache/reztro-4a-auth-followup-20261204/verification.json) · [Browser shutdown](../backend/node_modules/.cache/reztro-4a-auth-followup-20261204/chrome-retry5.shutdown-processes.json)

**4A-AUTH — EXTERNAL SOURCE REVIEW FOLLOW-UP COMPLETE**

**4A-AUTH — HISTORICAL KITCHEN RENDERING VERIFIED**

**4A-AUTH — READY FOR INDEPENDENT ACCEPTANCE**
