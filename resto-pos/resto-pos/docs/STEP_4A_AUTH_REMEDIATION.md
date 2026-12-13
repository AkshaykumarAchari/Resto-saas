# Reztro 4A-AUTH systematic session continuity remediation

4 December 2026. Developer verification passed. QA-001 remains open pending independent reacceptance. The independent failure report and its browser assertion remain preserved. [Independent acceptance](STEP_4A_AUTH_INDEPENDENT_ACCEPTANCE.md) · [Original assessment](STEP_4A_AUTH_ASSESSMENT.md)

## Original blocker and cause

The unchanged independent assertion was rerun on the submitted source in guarded Chrome and disposable Firestore. The first Admin tab was authenticated as an authorized owner. An explicit sign-in by an owner of a second restaurant replaced the first cookie in the shared browser context. Firestore recorded revocation of the old session. The first tab nevertheless refreshed, received the second owner’s protected profile and rendered that owner’s identity. The run exited 1 with one failed assertion and its failed parent. The emulator shut down. [Red run](../backend/node_modules/.cache/reztro-4a-auth-remediation-20261204/red.log) · [Independent assertion](../backend/test/phase4a-auth-independent-browser.cjs)

The old shared transport validated application, type and CSRF shape when it published a session. It had no per-tab expectation for the particular credential. Admin, Staff, Kitchen and Portal all used this transport for initial checks and focus refresh. Realtime reconnect also refreshed through that transport. QR refresh scoped by sitting but could adopt a different capability for that sitting. Protected reads used the browser’s current application cookie, and a mutation could use the session returned by automatic CSRF refresh. The missing distinction was between the credential already established by this tab and the cookie the browser would currently present for its application. [HTTP transport](../frontend/src/utils/apiFetch.ts) · [Focus lifecycle](../frontend/src/utils/sessionUI.tsx) · [Realtime lifecycle](../frontend/src/utils/secureSocket.ts)

## Session continuity contract

The auth issuer returns a non-secret binding derived from the actual opaque credential using a separate HMAC label. The tab stores the binding in sessionStorage by application and, for guests, by sitting. It sends the binding in the HTTP request header or the Socket.IO handshake. The server compares the expectation with the cookie before authorizing protected reads, mutations and logout. Cookie validation, current account scope, authorization, origin and mutation CSRF still apply. An authenticated binding proves continuity only.

A new tab can establish its initial context through the verified session endpoint. The explicit unbound marker is permitted for that bootstrap and the scoped legacy guest receipt entry. Existing direct consumers that omit the header retain the cookie-authenticated contract. Tab continuity applies to the updated browser transport, so rollout must refresh older assets and tabs. The expected binding survives reload and session invalidation. Only explicit account sign-in or QR enrollment can replace an established binding in that tab.

Each request generation has an abort controller. A stale generation cannot publish a session, finish CSRF recovery and submit a mutation, or publish a delayed response. A scoped cross-tab message announces revocation of the previously presented binding after an explicit sign-in or confirmed logout. An unrelated or delayed message for another binding leaves the current tab alone. The server check remains authoritative for replacements made by direct clients and for tabs that miss the message. A Socket.IO instance keeps its original session binding through refresh and reconnect while the server continues checking the admitted session and recipient scope. Protected views leave their authenticated state when the tab loses authority. A guest with a pinned capability can recover an authorized receipt or explicitly restart the QR flow.

Existing order and payment commands retain their authorized recovery keys and payloads. A lost response or canceled old request does not cause the transport to retry the operation using a replacement account. Work already admitted under the original authority remains subject to the existing transaction checks and command recovery.

| Entry | Verification design |
| --- | --- |
| Restaurant Admin | Persistent tab binding on profile and business requests, explicit replacement, and guarded independent two-owner case |
| Staff Dashboard | Shared read and mutation fence, independent application scope and socket continuity |
| Kitchen Dashboard | Shared read and preparation fence, independent application scope and socket continuity |
| Company Portal | The same binding contract over the separate platform realm and its existing cookie |
| Customer QR Menu | Per-sitting binding, stale-capability rejection, preserved receipt recovery and explicit QR restart |

## Changed source

- Shared HTTP, session persistence and realtime client in `frontend/src/utils/apiFetch.ts` and `frontend/src/utils/secureSocket.ts`.
- Guest session restart and protected view handling in `frontend/src/pages/menu/MenuApp.tsx`.
- Cookie-derived binding, HTTP session responses, CORS and Socket.IO admission in `backend/security.js`, `backend/security-policy.js`, `backend/security-realtime.js` and `backend/server.js`.
- Regression and suite coverage in `frontend/test/security-transport.test.cjs`, `backend/test/frontend-security.test.cjs`, `backend/test/session-continuity.test.cjs` and `backend/scripts/run-tests.cjs`.

## Verification checkpoints

The durable suite directory is `backend/node_modules/.cache/reztro-4a-auth-remediation-20261204`. Each guarded suite records the command, input hashes, output, exit code and Firestore listener shutdown. The guarded authentication tests verified cross-tenant, same-tenant and same-account replacement, denied stale reads, writes, logout and reconnect, compared Firestore category, table, sitting, order and Platform client records, and preserved the unaffected application and guest sitting. The frontend continuity check covered rejected automatic CSRF refresh in each entry. The final Chrome run includes the unchanged original assertion and the reload scenario across all five entries. The earlier Chrome run hit a Playwright response-body race during reload. The retry checks live HTTP status and binding data inside the reloaded page, retains the original assertions and confirms the blocked UI. Resume reused the finished Chrome, Socket.IO, build, inventory and original Phase 4A probe checkpoints after verifying their runtime inputs. The later fixture edits affect only targeted authentication, frontend unit and syntax checks, which were rerun.

| Suite | Command | Result | Evidence |
| --- | --- | --- | --- |
| Backend syntax | `npm.cmd --prefix backend run check:syntax` | Syntax passed, exit 0 | [Log](../backend/node_modules/.cache/reztro-4a-auth-remediation-20261204/syntax-retry3.log) |
| Backend unit and baseline | `npm.cmd --prefix backend test` | 63/63, exit 0 | [Log](../backend/node_modules/.cache/reztro-4a-auth-remediation-20261204/backend.log) |
| Frontend unit and baseline | `npm.cmd --prefix frontend test` | 36/36, exit 0 | [Log](../backend/node_modules/.cache/reztro-4a-auth-remediation-20261204/frontend-retry2.log) |
| Focused kitchen units | `node --test backend/test/kitchen-preparation.test.cjs` | 8/8, exit 0 | [Log](../backend/node_modules/.cache/reztro-4a-auth-remediation-20261204/focused.log) |
| TypeScript baseline | `npm.cmd --prefix frontend run typecheck:baseline` | 36 existing diagnostics matched, exit 0 | [Log](../backend/node_modules/.cache/reztro-4a-auth-remediation-20261204/types.log) |
| Five-entry production build | `npm.cmd --prefix frontend run build:verify` | Five entries and local assets verified, exit 0 | [Log](../backend/node_modules/.cache/reztro-4a-auth-remediation-20261204/build.log) |
| Route and event inventory | `npm.cmd --prefix backend run inventory:check` | 132 registrations, 130 unique, 13 dormant, 11 socket commands and 25 event names, exit 0 | [Log](../backend/node_modules/.cache/reztro-4a-auth-remediation-20261204/inventory.log) |
| Application authentication and added continuity checks | `npm.cmd --prefix backend run test:emulator -- --auth` | 9/9, exit 0, Firestore shut down | [Log](../backend/node_modules/.cache/reztro-4a-auth-remediation-20261204/auth-retry.log) |
| Targeted Socket.IO | `npm.cmd --prefix backend run test:emulator -- --socket` | 38/38, exit 0, Firestore shut down | [Log](../backend/node_modules/.cache/reztro-4a-auth-remediation-20261204/socket.log) |
| Guarded Chrome and original independent check | `node backend/test/phase4a-auth-independent-browser.cjs` | 47/47, exit 0, Firestore shut down | [Log](../backend/node_modules/.cache/reztro-4a-auth-remediation-20261204/review-browser-retry.log) |
| Original Phase 4A guarded probes | `node backend/test/phase4a-independent.cjs` | 8/8, exit 0, Firestore shut down | [Log](../backend/node_modules/.cache/reztro-4a-auth-remediation-20261204/probes.log) |
| Expanded Phase 4A guarded probes | `node backend/test/phase4a-reacceptance.cjs` | 7/7, exit 0, Firestore shut down | [Log](../backend/node_modules/.cache/reztro-4a-auth-remediation-20261204/extra-retry.log) |
| Independent V2 failure-class probes | `node backend/test/phase4a-reacceptance-v2.cjs` | 4/4, exit 0, Firestore shut down | [Log](../backend/node_modules/.cache/reztro-4a-auth-remediation-20261204/adjacent.log) |
| Write suspension and financial integrity audit | `npm.cmd --prefix backend run test:emulator -- --write-audit` | 175/175, exit 0, Firestore shut down | [Log](../backend/node_modules/.cache/reztro-4a-auth-remediation-20261204/write-audit.log) |
| Standalone Company Portal | `npm.cmd --prefix backend run test:emulator -- --platform` | 46/46, exit 0, Firestore shut down | [Log](../backend/node_modules/.cache/reztro-4a-auth-remediation-20261204/platform.log) |
| Complete Firestore | `npm.cmd --prefix backend run test:emulator` | 382/382, exit 0, Firestore shut down | [Log](../backend/node_modules/.cache/reztro-4a-auth-remediation-20261204/firestore.log) |

All 185 baseline entries and the two independent review artifacts were verified before implementation. All 51 protected fingerprints matched at the end. The manifest lists the reviewed source, this report and the added independent and developer tests.

## Release boundaries

The shared-origin arbitrary-script containment limitation remains a Step 9 production security review item. Binding storage follows a browser tab’s sessionStorage, including any copy a browser opens as a duplicate tab. Production readiness requires deployment of the updated client and server together. D05 remains active. D06 remains pending owner and accountant approval. The approved eleven-step roadmap and 51 protected reference and candidate files remain in scope for preservation. [Roadmap](../ENGINEERING_ROADMAP.md) · [Pending work](STEP_4_PENDING_WORK.md)

**4A-AUTH — SYSTEMATIC SESSION CONTINUITY REMEDIATION COMPLETE**

**4A-AUTH — INDEPENDENT BLOCKER REMEDIATED**

**4A-AUTH — DEVELOPER VERIFICATION PASS**

**4A-AUTH — READY FOR INDEPENDENT REACCEPTANCE**

STOP FOR REVIEW.
