# Reztro 4A-AUTH independent acceptance

4 December 2026. **FAIL.** An existing Restaurant Admin tab adopted a replacement account from a second tab. The first tab received HTTP 200 for the replacement restaurant’s protected profile and displayed the replacement owner’s identity. This fails the mandatory same-application tab isolation requirement. QA-001 remains open. [Guarded browser log](../backend/node_modules/.cache/reztro-4a-auth-independent-20261204/stale-tab.log) · [Independent assertion](../backend/test/phase4a-auth-independent-browser.cjs)

## Submitted source and accepted baseline

All 185 entries in the submitted 4A-AUTH manifest and all 51 protected design and candidate files matched before and after the review. The 178-entry V2 manifest matched the archived pre-authentication fingerprint. Comparison of the current source against that V2 fingerprint found 24 changed paths. The accepted ordering, payments, kitchen preparation, outbox and order-history modules matched their V2 hashes. The original suite files and acceptance reports retain their submitted bytes. The review added a standalone guarded test and this report. [Submitted manifest](STEP_4A_AUTH_IMPLEMENTATION.sha256) · [V2 acceptance](STEP_4A_INDEPENDENT_REACCEPTANCE_V2.md) · [V2 remediation](STEP_4A_REMEDIATION_V2.md) · [Fingerprint comparison](../backend/node_modules/.cache/reztro-4a-auth-independent-20261204/baseline.json)

## Mandatory blocker

**The first Admin tab silently adopted a different restaurant’s replacement account.** Two authorized synthetic owners from different restaurants used one ordinary Chrome context. The first tab had already authenticated and read the original restaurant profile before the second tab signed in. The persisted sessions established the following facts.

| Check | Independent observation |
| --- | --- |
| Initial Admin tab | Original owner and original restaurant matched the authenticated session. Initial protected profile read succeeded. |
| Replacement credential | Explicit sign-in in the second tab returned HTTP 200 for a different synthetic owner and restaurant. The replacement cookie differed from the original cookie. |
| Firestore session state | The original session had a revocation timestamp. The replacement row was scoped to Admin and matched the second owner and restaurant. |
| Original tab after focus | The original tab received HTTP 200 for the replacement restaurant’s protected profile. The response contained the replacement owner’s synthetic name and the tab displayed that owner’s avatar initial. |
| Expected result | The original tab should retain its explicitly verified identity or return to sign-in on session replacement, withholding the replacement account’s protected data. |

The case exercised ordinary sign-in and focus behavior over the actual built Admin entry, authenticated HTTP and disposable Firestore. The guarded test failed its identity-continuity assertion after verifying the successful profile response and rendered marker. The probe exercised reads. The effect on stale mutations remains unverified. [Browser probe](../backend/test/phase4a-auth-independent-browser.cjs) · [Exact command and outcome](../backend/node_modules/.cache/reztro-4a-auth-independent-20261204/verification.json)

Source inspection found that the tab’s focus handler refreshes the session. Session acceptance validates application, principal kind, expiry and CSRF shape, then publishes the returned principal without checking continuity with the tab’s previous user or tenant. The Admin root keys the protected application by the newly published user, and the new instance requests that user’s restaurant profile. Business reads use the current browser cookie and the transport’s generation check tracks local session resets. Mutation setup can also ask the same refresh function for a current token. The accepted scope requires these paths to handle an identity change before displaying or acting under the replacement authority. [Focus lifecycle](../frontend/src/utils/sessionUI.tsx#L11) · [HTTP session acceptance](../frontend/src/utils/apiFetch.ts#L35) · [Mutation setup](../frontend/src/utils/apiFetch.ts#L93) · [Admin root](../frontend/src/pages/admin/main.tsx#L22) · [Profile consumer](../frontend/src/pages/admin/AdminApp.tsx#L333)

## Five-application session matrix

Cookie names shown are the loopback names. Hosted configuration adds the `__Host-` prefix. HttpOnly, Strict SameSite and hosted Secure flags are present in the cookie issuance configuration.

| Application | Server authority observed in source | Independent status |
| --- | --- | --- |
| Company Portal | `reztro_platform`, platform session store and platform principal | Realm separation inspected. Fresh Portal browser cases were deferred under fail-fast. |
| Restaurant Admin | `reztro_admin`, `authSessions` row scoped to `admin`, existing management authorization | Issuance and replacement revocation observed. Same-app tab isolation failed. |
| Staff Dashboard | `reztro_staff`, restaurant row scoped to `staff-dashboard`, current role and assignment | Selection and authorization inspected. Fresh Staff interaction cases were deferred. |
| Kitchen Dashboard | `reztro_kitchen`, restaurant row scoped to `kitchen`, current kitchen capability | Selection and authorization inspected. Fresh Kitchen rendering and interaction cases were deferred. |
| Customer QR Menu | `reztro_guest_<sitting>`, guest capability bound to current restaurant, table and sitting | Selection and sitting checks inspected. Fresh two-sitting cases were deferred. |

Source uses distinct restaurant cookie names, checks the persisted scope against the selected application, rejects unscoped restaurant session rows and binds mutation CSRF to the selected opaque credential. Current principals derive their authority from live role, membership, profile and tenant checks. Guest capabilities take their scope from the authorized sitting and physical table. Account-wide logout advances the identity version and protected transaction code can revalidate its admitted principal. The independent run confirmed only the observed Admin issuance and replacement facts above. Wrong role, cross-app cookies and CSRF, foreign scope, expiry, account-wide logout, concurrent writes and transaction-retry behavior still need fresh acceptance after the blocker. [Server authentication and revocation](../backend/security.js) · [HTTP resource policy](../backend/security-policy.js)

## Realtime and historical preservation

Socket.IO source binds handshakes to an application cookie and matching CSRF. Revalidation uses the socket’s original token and compares application, tenant and identity. The browser transport can fetch a new session on reconnect through the same refresh function involved in the blocker. The independent probe observed real connections during the Admin case. Fresh wrong-app handshakes, foreign subscriptions, expired or revoked reconnect, and recipient delivery checks were deferred. [Server realtime authorization](../backend/security-realtime.js#L35) · [Browser reconnect](../frontend/src/utils/secureSocket.ts#L48)

The Kitchen card guards the raw type before looking up its label. The dedicated browser fixture exercises missing, null, numeric, object and unsupported string types, normal labels, explicit historical delivery, takeaway and pickup, live-board visibility, Dine-In and Online filter scopes, Ready History and Firestore record equality. Table and KOT use available table information. The adjacent quantity fixture checks the KOT detail path, and the force-close fixture continues to compare its saved order. The cooking-start check waits for actual notice content, reopens the dock when collapsed, then requires the notice to be visible. These assertions were inspected. The follow-up’s 45/45 run is developer evidence and the historical browser checks were deferred in this independent run. [Kitchen display](../frontend/src/pages/kitchen/KitchenApp.tsx#L41) · [Notification check](../backend/test/frontend-security.test.cjs#L497) · [Historical fixtures](../backend/test/frontend-security.test.cjs#L539)

## Test integrity and regression evidence

Current fixture review confirmed that explicit application selection exercises the server’s normal login and authorization. The synthetic rate quota restoration snapshots and restores specific disposable loopback rate documents at test teardown. Real login still charges both IP and identity limits inside the suite, using the production rate-limiter code. The reviewed guarded fixtures retain assertions for account and tenant boundaries, preparation receipts, settlement and guest receipt integrity, outbox delivery and reconciliation. The archived checksums establish the footprint against V2. A full line-by-line comparison for every changed fixture was unavailable from the baseline hashes and was not completed before the fail-fast gate. [Quota fixture](../backend/test/application-auth.test.cjs#L13) · [Rate limiting](../backend/security.js#L148) · [Financial and revocation assertions](../backend/test/write-suspension-audit.test.cjs) · [V2 guarded reproducers](../backend/test/phase4a-reacceptance-v2.cjs)

| Suite | Fresh independent result | Prior developer evidence |
| --- | --- | --- |
| Bounded Admin tab continuity | **FAIL**, one failing assertion and failing parent, exit 1 | New independent case |
| Backend syntax and inventory | Deferred | Exit 0 for both |
| Backend, frontend and focused kitchen units | Deferred | 63/63, 33/33 and 8/8, exit 0 |
| TypeScript baseline and five-entry build | Deferred | 36 known diagnostics matched and five entries verified, exit 0 |
| Scoped authentication and Socket.IO | Deferred | 4/4 and 38/38, exit 0 |
| Original, expanded and V2 Phase 4A probes | Deferred | 8/8, 7/7 and 4/4, exit 0 |
| Write audit, full Firestore and standalone Platform | Deferred | 175/175, 377/377 and 46/46, exit 0 |
| Full Chrome and all-five-app coexistence | Deferred | 45/45, exit 0 |

The expected failing standalone browser assertion stopped the inherited browser suite before its existing cases. No additional guarded suite was launched after this mandatory blocker. Prior developer results establish useful preservation evidence and do not supply the missing independent regression run. [Developer evidence](STEP_4A_AUTH_IMPLEMENTATION.md) · [Prior developer ledger](../backend/node_modules/.cache/reztro-4a-auth-20261203/verification.json) · [External review follow-up ledger](../backend/node_modules/.cache/reztro-4a-auth-followup-20261204/verification.json)

## Release gates and durable evidence

The apps use a shared trusted browser origin. Application-scoped cookies and session records support application selection. Arbitrary script execution on that origin requires separate production security review. The confirmed blocker arose from the normal application session refresh and remains within the acceptance scope. D05 stays active. D06 remains pending owner and accountant approval. The approved eleven-step roadmap and the existing manual QA, credential, deployment, performance, device and printer, human security, pilot and release gates still apply. [QA register](QA_DEFECT_REGISTER.md) · [Decisions](../DECISION_REGISTER.md) · [Roadmap](../ENGINEERING_ROADMAP.md) · [Architecture](../ARCHITECTURE_DECISIONS.md) · [Guardrails](../IMPLEMENTATION_GUARDRAILS.md) · [Test strategy](../TEST_STRATEGY.md)

The independent run used Chrome 158.0.8127.89 and loopback Firestore under `demo-reztro-test`. The exact command, source digests, failure output, exit and shutdown checkpoints are saved in `backend/node_modules/.cache/reztro-4a-auth-independent-20261204`. The final process check found zero guarded Chrome processes and zero Firestore listeners. [Verification ledger](../backend/node_modules/.cache/reztro-4a-auth-independent-20261204/verification.json) · [Shutdown](../backend/node_modules/.cache/reztro-4a-auth-independent-20261204/shutdown.json)

**4A-AUTH — INDEPENDENT ACCEPTANCE FAIL**

**Blocker — an existing Admin tab displays a replacement account’s protected profile after a different owner signs in in another tab of the same browser.**

STOP FOR REVIEW.

