# PLATFORM-01 acceptance matrix

## PLATFORM-01A — authorized 2026-10-08

This is PLATFORM-01A only. P0-02/P0-03A/P0-03B remain accepted; do not edit their acceptance trackers. Whole PLATFORM-01 is not accepted. Status vocabulary: PENDING, IN PROGRESS, IMPLEMENTED, VERIFIED, BLOCKED; VERIFIED requires actual evidence. No Git staging/commit/reset or production access. Pre-slice SHA-256 manifest: `/private/tmp/reztro-platform01a-before.json`.

Read/reuse findings: current authUsers has one membershipId per normalized login; memberships link an admins/staff profile to restaurantId. Reuse the existing security factory/password/session/CSRF/rate limit helpers with explicitly separate platform identity/session collections and cookie; no restaurant bypass. Reuse controlled stdin CLI and registration policy. Employee profile routes already reject foreign tenant claims; make persisted tenant explicitly principal-derived. Reuse Firestore transaction/receipt conventions, not the sitting-specific order service. No tenant/platform/subscription/plan service or platform test suite exists after filename/content search. A new `backend/platform.js` is justified to contain platform onboarding, plans, tenant status and transactional audits outside POS logic/security primitives. A dedicated `backend/test/platform.test.cjs` isolates real onboarding/concurrency fixtures. This tracker is explicitly requested. No other new file is planned.

Batches: (1) shared security realm/bootstrap and tenant-status boundary; (2) platform drafts/approval/subscription/entitlements/routes; (3) actual platform and preserved regressions; (4) verified documentation/report. Preserve each completed batch and update this matrix. No portal or full setup UI.

| ID | Requirement | Status | Modules | Required test/evidence | Remaining issue |
|---|---|---|---|---|---|
| A01 | Recover accepted state and isolated harness; preserve all prior work | VERIFIED | docs; runtime; launchers | Pre-slice hash manifest; recovered only tracker; accepted emulator89/89 on isolated8086; preserved guards. | No reset/staging/commit or production access. |
| A02 | Separate platform identity, capability and cookie-session realm | VERIFIED | security.js; security-policy.js | Actual platform login/session/cookie tampering and POS cross-realm denial; expiry/role/version/logout tests pass. | Only platform_admin active; future roles need their own policy. |
| A03 | Controlled platform bootstrap; preserve owner reset CLI | VERIFIED | security.js; provision-account.cjs | Real stdin CLI first-bootstrap success; repeat/password-argument failure; existing owner-reset emulator regression passes. | No platform administrator recovery or additional-admin management in01A. |
| A04 | Bounded pending-client/contact/subscription draft; no restaurantId | VERIFIED | platform.js; platform API | Real bounded draft fields, retry result and durable absence of restaurantId/tenant before approval. | Draft management UI/edits are later work. |
| A05 | Permanent opaque backend tenant identity independent of profile | VERIFIED | platform.js; profile route | Generated rst_128-bit ID; payload ID rejected; profile/registry rename preserves identity and membership. | No outlet model or legacy rewrite. |
| A06 | Atomic approval creates tenant, owner profile/user/member, subscription, setup, audit and receipt | VERIFIED | platform.js; security.js | Durable tenant/user/member/admin/subscription counts=1; setup incomplete; four creation audits and one receipt. | Production Firestore IAM/index/load not exercised. |
| A07 | Idempotency, conflicting reuse, entity-level concurrent approval and lost-response recovery | VERIFIED | platform.js | 12 concurrent HTTP approvals one201/11 replays; two command IDs one tenant; conflict409; cancelled response body+factory restart recovery. | Receipt retention and signing-key rotation need an operator policy. |
| A08 | Existing-login ambiguity fails closed; membership-derived owner login | VERIFIED | platform.js; security.js | Normalized existing identity and case-insensitive legacy profile fail409; two drafts/same login produce201+409 and one membership. | Legacy ambiguity needs explicit reconciliation; scan cost grows with legacy profiles. |
| A09 | Safe first-login setup contract; profile never changes tenant identity | VERIFIED | security.js; profile route; apiFetch Principal type | New owner login/session resolves tenant and incomplete setup; stable rename; setupStatus tampering400. | No complete-setup API/UI in01A; legacy state omitted. |
| A10 | Employee creation/provisioning inherits principal tenant; roles preserved | VERIFIED | staff route; security policy | Owner employee profile+membership inherit principal tenant; foreign body/path denied; existing manager permissions retained. | Managers without staff.manage/access.manage remain denied. |
| A11 | Controlled SaaS subscription metadata separate from POS finance | VERIFIED | platform.js | Subscription fields/validation and one deterministic tenant subscription; no POS payments/orders/config/stock writes from approval. | Configured is not paid; no billing automation/currency settlement engine. |
| A12 | Central plans and future entitlements intersect implementation gates | VERIFIED | platform.js; existing FEATURES | All three plans evaluated centrally; true overrides cannot enable inventory/promotions/AI/multiOutlet; actual inventory API remains FEATURE_DISABLED. | Tier-specific commercial allocations/override management are not approved. |
| A13 | Non-destructive tenant suspension/reactivation gates current staff/guest/session/socket authority | VERIFIED | platform.js; security.js; policy | Suspension denies login/current owner+guest/new enrollment/privileged write and disconnects real sockets; order/staff/sitting unchanged; reactivation same scope/reconnect. | Already-admitted legacy writes may finish; idle socket recheck15s+DB latency. |
| A14 | Safe atomic platform audit for all implemented actions | VERIFIED | platform.js; security.js | Required audit events and actor recorded; serialized audits/draft/tenant responses contain no password/hash/token/CSRF/fingerprint. | Audit/command retention and external audit archival unconfigured. |
| A15 | Dedicated classified platform API, default deny, CSRF/Origin and bounded requests | VERIFIED | security-policy.js; platform.js; server.js | Every platform management route denies owner/manager/waiter/kitchen/guest/unauth; Origin/CSRF/unknown privileged fields/unknown endpoint tests pass. | Portal frontend is deferred; shared deployment origins require operational review. |
| A16 | Legacy compatibility without automatic ambiguous migration | VERIFIED | security.js; existing suites | All89 predecessor emulator tests pass; one-membership model/owner reset unchanged; no automatic legacy migration. | Reserved rst_ tenants require registry; ambiguous legacy accounts remain reconciliation cases. |
| A17 | Complete mandatory tests, inventory, build, whitespace | VERIFIED | test/platform.test.cjs; existing suites | Syntax/backend13/emulator107/frontend23/type37 known/four builds/Chrome20/inventory100-98-11-24/whitespace PASS. | No production or physical-device deployment claim. |
| A18 | Documentation/operator workflows/sequence and stop | VERIFIED | new tracker; context/ADR/product/roadmap/test docs | Tracker, context, product, ADR, decision register, roadmap and test strategy updated; complete inventory below. | Stop after01A;01B requires separate authorization. |

Original section map: §1→A01; §2→A05; §3→A02; §4→A03; §5→A04; §6→A06/A07; §7→A08; §8→A09; §9→A10; §10→A11; §11→A12; §12→A13; §13→A14; §14→A15; §15→A16; §16/19→A17 and tests per row; §17/18/20→A18. All required tests are mapped, not replaced by build-only acceptance.

Design decisions within this slice: only platform_admin is active; future platform roles remain denied until explicitly defined. PLATFORM and restaurant sessions cannot substitute for each other even if login text matches. Platform approval accepts an initial owner password through its protected body (never CLI arguments/logs/response); secure out-of-band delivery remains the operator's responsibility, with invitation/reset UX later. Password hashing is reused; duplicate in-flight preparations coalesce, while Firestore supplies durable concurrency guarantees. A keyed private request fingerprint permits conflict detection without persisting the approval password or exposing it in audit. Reused command recovery across signing-key rotation is a documented reconciliation case.

Plan catalog names are STANDARD/PREMIUM/ELITE. Commercial feature allocation was not specified, so no higher-tier rights are invented: preserve implemented QR/KDS core, keep other future features unallocated/disabled until an approved plan definition. Entitlement is always separate from implementation gates. Explicit agreed price/currency/dates are configuration, never a POS payment/invoice or subscription payment success. Legacy tenants without the new tenant registry remain explicit unmanaged compatibility cases; new rst_ identities require their registry and fail closed if it is missing. No legacy record is rewritten automatically.

Recovery checkpoint: only this tracker existed from the interrupted run. Existing Java PID10326 owned8085; it was not killed or reused. The launcher now accepts an explicitly validated alternate loopback endpoint through FIRESTORE_EMULATOR_HOST and writes only temporary emulator config. Original firebase.json is unchanged. Accepted precondition89/89 passed on127.0.0.1:8086 (122622ms), log `/private/tmp/reztro-platform01a-precondition-2.log`. Original8085 attempt failed before tests; no application behavior was blamed. Security realm/bootstrap and platform service/routes were then implemented and verified by the final results below. No VERIFIED status is inferred from module existence.

## Verification recovery checkpoint

The first expanded emulator run found two concrete issues. A profile request containing only setupStatus reached the existing empty-update path and returned500; tenant lifecycle fields are now rejected at the existing validation boundary with400, without advancing setup. All other new onboarding/suspension assertions passed. The later Socket.IO fixture received429 because the new suite's legitimate restaurant logins exhausted the shared loopback IP quota before that independent suite began. The platform fixture now restores its added IP-counter state in teardown, preserving its original value and leaving the production limiter unchanged. Rate limits remain exercised during all requests; no auth bypass, elevated quota or retry workaround was added. Complete final regression passed after both corrections; results are recorded below.

## Implemented contracts and operator workflows

### Identity, tenant and setup

`platformUsers` and `platformSessions` are separate from `authUsers`/`authSessions`/`memberships`. Only `platform_admin` and its explicit `platform.clients.read`, `platform.clients.manage`, `platform.tenants.manage` capabilities are implemented; unknown future platform roles fail closed. Both realms reuse `createSecurity`, scrypt, opaque hashed sessions, four-hour expiry, version revocation, exact Origin, CSRF and cookie protections. Platform local cookie is `reztro_platform`; cloud is `__Host-reztro_platform` with Secure/HttpOnly/SameSite=Strict/path=/. Restaurant cookies retain their accepted names. A platform identity has no restaurant membership or wildcard tenant authority. There is no platform bypass in POS routes/sockets.

Pending `platformClients` records contain bounded restaurant/brand/owner/contact/address fields, subscription intent, notes, status, revision, createdAt/createdBy, but no restaurantId. Approval generates `rst_` plus128 random bits on the backend, outside transaction retry callbacks. `restaurantTenants/{restaurantId}` holds permanent identity, profile/location, ownerUserId, status=active, setupStatus=incomplete, version and timestamps. No outletId is introduced. Existing admin profile remains the restaurant-facing profile, linked by the same ID and owner membership. Profile rename atomically updates that registry name and profile without changing identity; tenant lifecycle fields cannot be supplied through profile updates.

Owner login uses the existing restaurant login endpoint and resolves the generated tenant through its server membership; the owner does not enter restaurantId. Safe principal projection adds optional `setupStatus: incomplete|complete` for managed tenants. Legacy unmanaged principals omit it rather than being falsely declared setup-complete. No setup-completion API or UI is implemented in01A. New approved owners can authenticate while incomplete;01B must implement the approved setup flow and any setup readiness rules.

Employee profile creation persists the authenticated principal's restaurantId after validation. Foreign body/path/query claims are rejected. Credential provisioning defaults omitted restaurantId to the owner principal and rejects mismatching supplied values. Existing membership roles/capabilities remain: the current manager has staff.read/assignment.manage, not staff.manage/access.manage;01A does not grant new managerial permissions. Operational display roles remain separate from identity roles.

### Approval, retries and audits

Draft creation also accepts a commandId and has an actor-scoped durable receipt. Approval input is `{commandId, ownerPassword, reason}` at the draft ID. Approval checks current platform session/user inside the transaction, pending draft state, normalized login uniqueness and legacy profile-email ambiguity. One transaction creates tenant, owner admin profile, authUser, owner membership, SaaS subscription, four platform audit events and command result; it updates the draft to approved. Existing authUsers/logins are never attached to a second tenant. A case-insensitive scan of existing admins detects unmanaged legacy email ambiguity without rewriting it; this conservative reconciliation scan is an onboarding-scale deployment consideration.

`platformCommands` uses operation+platform actor+commandId identity, separate from tenant sitting/order receipts but reusing their transaction/fingerprint pattern. A keyed private fingerprint includes the target draft, reason and credential intent; raw passwords and scrypt hashes are never stored in command receipts/audit or returned. Same input replays the original result; conflicting input409. The approved draft provides an entity-level fence so two different commandIds cannot create two restaurants. Identical concurrent approval preparations share in-flight scrypt work; only Firestore supplies the durable guarantee. Retry/restart reads stored results and does not reset owner credentials. Never delete command receipts casually. Signing-key rotation can invalidate old request fingerprints and requires an explicit recovery procedure; it does not silently create a second tenant.

Audit events: platform_admin_bootstrapped, client_draft_created, client_approved, tenant_generated, owner_created, subscription_created, tenant_suspended/reactivated, and shared auth allow/deny/logout events. Business audits commit with state; fields include event, actor ID/kind, restaurantId (when one exists), createdAt, client reference/reason and old/new status where relevant. No credential/token/hash/CSRF material is logged or included in audit/API draft/tenant projections.

### Three separate operator workflows

1. **First platform admin:** existing operator script, `node backend/scripts/provision-account.cjs --bootstrap-platform local`, reads JSON on stdin: login, password, name, reason. Use the explicit validated runtime environment; the CLI does not load application `.env`. Never pass passwords in arguments, commit an input file or paste real credentials into logs. `platformControl/bootstrap` and the platform-user collection check allow only the first bootstrap; repeated invocation fails closed and cannot reset an existing platform admin. Additional platform-user management/recovery UI is not implemented.
2. **Emergency restaurant owner bootstrap/reset:** retain `node backend/scripts/provision-account.cjs --bootstrap-owner local`, stdin fields login, password, restaurantId, role=owner, adminId, reason. The referenced owned admin profile must already exist. This operator-only workflow preserves history and revokes prior sessions through versions; it neither generates a SaaS tenant nor substitutes for normal onboarding. A reset does not reactivate a suspended tenant.
3. **Normal SaaS onboarding:** authenticate at POST `/api/platform/auth/login`; create draft with a stable commandId; explicitly approve the returned client ID with a stable approval commandId, initial owner password and reason. Deliver that credential through the operator's approved secure out-of-band process. The generated owner uses the existing restaurant login without a tenant field. No public bootstrap/signup, password email, invitation service, payment gateway or setup/portal UI was added.

For local operator use, set REZTRO_ENV=local, an explicit demo-reztro-* FIREBASE_PROJECT_ID, loopback FIRESTORE_EMULATOR_HOST, a securely supplied JWT_SECRET and exact ALLOWED_ORIGINS. For another authorized deployment use its explicit mode/credentials; no cloud bootstrap/deployment was performed here. The test bootstrap creates only a disposable emulator account.

### Platform HTTP contract

All paths are explicit entries in the existing default-deny policy. Login is an Origin/rate-protected AUTH_ENTRY; every other endpoint requires the separate platform cookie. Send `X-Reztro-Client: platform`; session GET returns the matching CSRF token, and mutations require `X-Reztro-CSRF` plus exact allowed Origin. Browser callers must use credentials=include. Restaurant/guest cookies do not authenticate these routes; platform cookies do not authenticate POS routes. Platform login/session/logout can coexist with restaurant cookies.

| Method/path | Contract |
|---|---|
| POST /api/platform/auth/login | login/password; server-derived platform principal and matching CSRF; no tenant claim. |
| GET /api/platform/auth/session | Safe current principal/CSRF; no password or session token in JSON. |
| POST /api/platform/auth/logout | Revoke this platform session only. |
| POST /api/platform/auth/logout-all | Version-revoke this platform user's sessions only. |
| GET /api/platform/plans | Central plan definitions and implementation availability, platform capability required. |
| POST /api/platform/clients | commandId; restaurantName; optional brandName; ownerName/ownerEmail/ownerPhone; country/state/city/address; subscription; optional notes.201 new/200 replay. |
| GET /api/platform/clients/:clientId | Safe draft/approval metadata, excluding private approval fingerprint. |
| POST /api/platform/clients/:clientId/approve | commandId/ownerPassword/reason;201 committed/200 recovered;409 conflict/reconciliation. |
| GET /api/platform/tenants/:restaurantId | Managed tenant, SaaS subscription and derived entitlements, platform capability required. |
| POST /api/platform/tenants/:restaurantId/status | commandId; active or suspended; expectedVersion; reason. Atomic audit/receipt; stale version409. |

Strict input allowlists, string bounds, identifier checks, object-only bodies and existing100KB Express JSON limit apply. Password policy is the existing12–256-byte bound (minimum12 characters). No generic arbitrary tenant/role/plan mutation endpoint exists. Unknown platform endpoints404; public restaurant signup remains server-disabled.

### Subscription, entitlement and suspension boundaries

`tenantSubscriptions/{restaurantId}` stores plan/version, billingCycle, explicit agreedPrice/currency, startDate, renewalDate, optional trialEnd, subscriptionStatus=configured, and createdAt/updatedAt. Names: STANDARD/PREMIUM/ELITE; cycles monthly/quarterly/annual. Dates are validated calendar dates and ordered explicitly; no monthly/quarterly pricing or renewal date is invented. Agreed price is nonnegative, at most two decimal places; currency is an explicit three-uppercase-letter code. This is recorded agreement metadata, not currency settlement/invoice/tax logic. configured does NOT mean paid, collected or automatically activated/expired by dates. POS orders/payments/billingConfig/inventory never receive subscription revenue.

`PLANS` centralizes entitlements; every tier preserves the current QR/KDS core. Inventory/promotions/advancedAnalytics/aiAnalytics/multiOutlet allocations remain false pending commercial approval. Pure entitlement evaluation supports validated future per-tenant overrides, intersected with existing implementation availability; true entitlement cannot turn on disabled backend features. No override management API or existing-business plan branch was added. Existing global deferred-feature policy remains authoritative.

Suspension changes only registry status/version/timestamp plus platform audit/receipt. It never deletes staff, sittings, orders, identity, subscription or history. Current restaurant/guest authentication and socket revalidation read tenant status; new guest enrollment is denied. Order transaction credential revalidation reads the same registry, so suspension participates in its transaction fence. Existing sessions are denied while suspended, then regain their original scope on reactivation if otherwise valid/unexpired; no membership is reassigned. Idle socket polling still has the accepted15-second interval plus DB latency; subsequent commands/delivery recheck immediately. Already-admitted nontransactional legacy handlers are not converted into a global atomic suspension barrier. Public catalog/QR discovery remains public metadata, not authentication.

Legacy records without restaurantTenants retain the accepted unmanaged compatibility path and are not automatically migrated. The new reserved rst_ namespace requires its registry; a missing/malformed registry fails closed. Legacy ambiguity, retention/TTL, normal platform admin recovery/multiple administrators, approved commercial feature allocation, secure credential delivery/invitation, production IAM/index/load/backups and deployed HTTPS/physical browser checks remain explicit later operational work.01A is not a production/pilot launch claim.

## Required-test acceptance mapping

| Original test numbers | Actual evidence in platform.test.cjs / preserved suites |
|---|---|
| 1–4 | Platform session/plans succeeds; every platform management route rejects owner/manager/waiter/kitchen/guest/unauthenticated callers. |
| 5–7 | Pending draft and retry; no restaurantId before approval; generated rst_ ID; registry/profile rename retains identity. |
| 8–12 | One durable tenant/admin/authUser/membership/subscription; setup=incomplete; atomic four-event audit and command receipt. |
| 13–16 |12 identical concurrent approvals; conflicting credential/reason/target409; different commands converge; real committed response body cancelled then factory restart/retry. |
| 17–19 | Normalized/legacy email collision and simultaneous draft collision fail closed; owner login derives tenant; safe setup state and edit denial. |
| 20–21 | Owner creates employee and login membership under principal tenant; foreign path/body injection rejected; manager rights unchanged. |
| 22–24 | Suspension preserves order/staff/sitting snapshots, rejects current/login/guest/write access and disconnects real sockets; versioned reactivation preserves scope and allows reconnect. |
| 25 | SaaS subscription metadata creates no POS orders/payments/billingConfig/inventory logs; deferred inventory endpoint remains disabled. |
| 26–28 | Complete preserved P0-02 security, P0-03A lifecycle and P0-03B ordering suites included in107/107 final emulator pass. |

## Exact verification commands and evidence

All commands run from repository root. Integration suites run sequentially, use the actual Firestore emulator and leave the preexisting8085 listener untouched. Java21.0.12.1 remains at the restored temporary path; it may need restoration after environment cleanup.

```bash
npm --prefix backend run check:syntax
npm --prefix backend test
FIRESTORE_EMULATOR_HOST=127.0.0.1:8086 PATH='/private/tmp/reztro-java21-zulu/zulu21.52.203-ca-jre21.0.12.1-macosx_x64/Contents/Home/bin':"$PATH" npm --prefix backend run test:emulator
npm --prefix frontend test
npm --prefix frontend run typecheck:baseline
npm --prefix frontend run build:verify
FIRESTORE_EMULATOR_HOST=127.0.0.1:8086 PATH='/private/tmp/reztro-java21-zulu/zulu21.52.203-ca-jre21.0.12.1-macosx_x64/Contents/Home/bin':"$PATH" npm --prefix backend run test:browser
python3 scripts/route-inventory.py
python3 scripts/route-inventory.py --check
git -c core.whitespace=cr-at-eol diff --check
```

- Backend syntax PASS (parse only, no backend/test.js execution); baseline13/13, no skips/failures. Logs `/private/tmp/reztro-platform01a-syntax.log`, `reztro-platform01a-baseline.log`.
- Final complete emulator **107/107**, no skips/failures,169707.83ms;17 new platform subtests+parent and all89 predecessor tests. `/private/tmp/reztro-platform01a-emulator-final-2.log`. Previous recovered run107/107 also passed; final run strengthens actual response-body loss and real deferred-feature denial evidence.
- Initial expanded run92 tests/89 pass/3 failed (profile subtest+its parent, later socket parent before its subtests). The two concrete causes and fixes are recorded above; neither is concealed. Original8085 precondition attempt ran no tests because of the occupied port; alternate8086 precondition89 passed.
- Frontend23/23, no skips/failures (`reztro-platform01a-frontend.log`); known-debt typecheck37 existing unused diagnostics/no new (`reztro-platform01a-types.log`); all four production HTML entries/assets verified (`reztro-platform01a-build.log`). Existing large-bundle warning remains.
- Reviewed HTTP inventory100 active registrations/98 unique pairs/13 dormant; socket11 commands/24 event names. Added ten platform routes: one AUTH_ENTRY and nine PROTECTED with explicit platform realm. Existing classifications are unchanged. Counts:59 protected,30 deferred-disabled,5 auth entries,3 public,1 health. Source-line movement and documented platform scope are the only generated inventory changes.
- Frontend behavior is unchanged apart from the optional Principal.setupStatus type contract. Existing real Chrome workflow regression is separately recorded below; platform UI is deferred and not falsely counted as a tested UI.

## Final browser and preservation evidence

Actual Chrome150.0.7871.125, isolated profile/contexts and loopback-only HTTP/WebSockets: **20/20** (19 workflows+parent), zero failures/skips,79780.24ms. `/private/tmp/reztro-platform01a-browser.log`. Real built customer/staff/kitchen/admin entries preserve server login, role denial, QR enrollment, customer/staff authoritative order retries, cooking/readiness, notifications/replay, reconnect, scoped bill and final closure receipt, profile/table rename, audited force-close/QR rotation, expiry/revocation and coexisting session logout. No authentication/CSRF/cookie/socket protection was weakened and no platform UI was claimed implemented.

P0-02 and P0-03 acceptance trackers are byte-identical to the pre01A checkpoint. Ordering service, sitting lifecycle service, secure Socket.IO dispatcher, all four application components, optional business engines, feature preservation matrix, guardrails, package/lockfiles, styles and firebase.json are unchanged by01A. The optional frontend setupStatus type is additive. No original file was removed. Existing modifications/untracked work remain; no Git index/commit/tag/reset operation occurred. Exact21-file slice inventory below uses the pre01A SHA-256 manifest instead of Git HEAD, which contains older uncommitted accepted work.

No POS revenue/subtotal/tax/bill/settlement/payment or KDS state/timer logic changed. SaaS subscriptions remain separate configured agreement records. Staff checkout remains restricted pending P0-05. All33 feature classifications and UI modernization requirements are preserved. No production access/credential inspection, live data migration or backend/test.js execution occurred. The user's8085 emulator was left running; disposable tests used8086 and shut down normally.

## Final acceptance and next gate

A01–A18 VERIFIED with specific implementation/test evidence; no mandatory01A requirement remains pending/blocked. PLATFORM-01A is **ACCEPTANCE-READY FOR REVIEW**, not whole PLATFORM-01 or production/pilot acceptance. PLATFORM-01B may be separately authorized after owner review, using the safe setup/session/API contracts and operational limitations above. PLATFORM-01B,01C,P0-03C,billing and settlement implementation were NOT started. Stop for review.

## Complete PLATFORM-01A changed-file inventory

21 paths; three new files, each justified below. All other files extend existing boundaries.

| File | Purpose / reuse justification |
|---|---|
| `ARCHITECTURE_DECISIONS.md` | Platform/restaurant realm, transactional approval, SaaS/entitlement/status architecture and limits. |
| `CODEBASE_CONTEXT.md` | Verified current platform foundation and preserved accepted checkpoints. |
| `DECISION_REGISTER.md` | Record only the new owner authorization and sequencing; no invented commercial/tax policy. |
| `ENGINEERING_ROADMAP.md` | P0-03A/B accepted;01A current;01B next;01C later; resume03C afterward. |
| `P0_ROUTE_EVENT_INVENTORY.md` | Reviewed generated ten-route platform addition and source positions. |
| `PLATFORM_01_ACCEPTANCE_MATRIX.md` | NEW, explicitly requested tracker; no existing platform tracker.18 meaningful requirements, all28 required tests mapped, API/operator contracts and evidence. |
| `PRODUCT_SPEC.md` | Authorized platform/tenant hierarchy, setup/subscription boundary and deferred UI scope. |
| `TEST_STRATEGY.md` | Actual107 emulator/20 browser evidence and safe8086 replay commands/limitations. |
| `backend/platform.js` | NEW domain boundary: no existing platform/tenant/subscription service. Reuses security and transaction/receipt patterns; keeps onboarding/plans/status/audit separate from POS ordering/security primitives. |
| `backend/scripts/provision-account.cjs` | Extend existing stdin-only operator CLI with first-platform bootstrap; owner bootstrap/reset preserved. |
| `backend/scripts/run-emulator.cjs` | Explicit validated alternate loopback endpoint and temporary emulator config, avoiding the occupied dev port. |
| `backend/scripts/run-tests.cjs` | Include dedicated platform suite in existing guarded serial emulator runner. |
| `backend/security-policy.js` | Explicit separate platform route realm/capabilities; protected setup fields; suspended guest enrollment; preserve POS policies. |
| `backend/security.js` | Reuse security factory across separate identity/session realms; first-admin bootstrap; current tenant/setup checks; principal-derived account provisioning. |
| `backend/server.js` | Register dedicated platform routes; tenant-preserving profile rename; principal-derived employee profile. |
| `backend/test/baseline.test.cjs` | Reviewed100/98 inert registration assertions, preserving default-deny checks. |
| `backend/test/platform.test.cjs` | NEW real emulator platform fixtures; no existing onboarding/concurrency suite. Reuses factory, runtime and actual HTTP/Socket.IO rather than mocks. |
| `backend/test/security.test.cjs` | Keep restaurant foreign-reference iteration scoped to restaurant policies; new platform suite covers every platform management route across denied restaurant roles. |
| `docs/route-event-inventory.json` | Reviewed generated route/event inventory; ten additions, socket surface unchanged. |
| `frontend/src/utils/apiFetch.ts` | Optional safe Principal.setupStatus type for01B; no UI/auth transport behavior changed. |
| `scripts/route-inventory.py` | Document platform-specific authority/classification and reviewed contract additions. |

## PLATFORM-01B — authorized 2026-10-09, final verification complete

Recovery: compared the complete working tree with `/private/tmp/reztro-platform01b-before.json`; no 01B source changes existed. Prior precondition failed on sandbox localhost bind EPERM, not an application assertion. The authorized rerun outside that restriction passed; final results are recorded below. Preserve all accepted 01A/P0 changes; no Git mutation or production access.

Reuse inspection: extend platform.js transactions, security.js hash/session helpers, security-policy route classification, apiFetch/sessionUI, existing Vite multi-entry and browser harness. No platform UI, owner activation or platform reporting implementation exists. New platform UI/stylesheet/entry are justified by the explicitly separate application; a reporting module separates bounded queries and SaaS metrics from approval writes. A dedicated owner onboarding component separates setup/activation from the existing restaurant dashboard. Extend existing platform and browser tests rather than duplicating harnesses.

| ID | Requirement | Status | Files/modules | Verification evidence | Remaining issues / limits |
|---|---|---|---|---|---|
| B01 | Accepted baseline and preservation | VERIFIED | existing harness; hash manifest | Accepted emulator107/107; final114/114; pre-slice manifest comparison. | Older accepted changes remain uncommitted and preserved. |
| B02 | Separate portal entry and secure platform session transport | VERIFIED | Vite; apiFetch; platform UI | Real Chrome platform login/session, owner denial/tampered-state denial and version revocation; frontend platform-cookie/CSRF tests pass. | Production HTTPS/proxy deployment not exercised. |
| B03 | Secure expiring single-use owner activation | VERIFIED | platform.js; security-policy; onboarding UI | Emulator expiry/replay/rotation/concurrent consumption/suspended-tenant rejection; safe projections; Chrome activation and login pass. | Private operator delivery; no email service. |
| B04 | Approval uniqueness across command IDs | VERIFIED | existing approve; platform tests | Twelve concurrent distinct commands create one tenant/identity/member/subscription; conflicting intent denied; legacy approval preserved. | Existing receipt retention/key-rotation policy remains operational. |
| B05 | Server dashboard KPIs, recent activity and alerts | VERIFIED | platform reporting; dashboard | Real database counts/empty states and Chrome dashboard; actual audit/account alerts. | Explicit10000-client capacity limit; production load unverified. |
| B06 | Currency-separated configured MRR/ARR/bookings, no collected-cash claim | VERIFIED | reporting; dashboard | Monthly/quarterly/annual, trial/date/currency regressions; POS payment decoy does not affect metrics; collected cash unavailable. | No payment evidence, FX or accounting revenue-recognition service. |
| B07 | Revenue1M/3M/6M/1Y, growth, plans charts | VERIFIED | reporting; platform UI | Real Chrome switches all ranges; backend metric/series assertions pass. | Configured agreement values, not collected payments. |
| B08 | Add Client and separate explicit approval | VERIFIED | platform UI; existing API | Actual Chrome pending draft withoutID, explicit approval, generated permanentID; emulator validation/concurrency. | No draft editing/advanced management added. |
| B09 | Bounded server search/filter/cursor pagination | VERIFIED | reporting; client list | Emulator all required search fields/combined filters; Chrome search/filter/page2 with three rendered rows. | Bounded200-record scan can yield sparse pages requiring Next. |
| B10 | Client Overview/Subscription/Users/Activity/History | VERIFIED | reporting; client details | Chrome all nested tabs; emulator safe users, combined client/tenant history, descending chronology, complete unique pages, foreign cursor denial. | Cloud composite index deployment not performed. |
| B11 | Owner setup persists sameID and gates normal Admin entry | VERIFIED | platform setup; Admin onboarding | Real Chrome activation→login→setup→Admin with sameID; emulator owner-only writes and session-derived tenant. | Optional external logo upload not included; no tax policy. |
| B12 | Plans from backend; Control/Audit/Settings scope | VERIFIED | platform UI; reporting | Chrome backend entitlement/availability rendering; safe bounded audit; current session controls; later controls read-only. | Commercial allocations and advanced management remain01C. |
| B13 | Responsive1440/1024/390/430, accessible states | VERIFIED | portal/setup CSS and UI | Actual Chrome four widths, navigation/forms/no page overflow; real offline error and retry recovery pass. | Physical devices/Safari not tested. |
| B14 | Security/tenant/feature/financial preservation | VERIFIED | existing security and all consumers | Full emulator114/114 preserves P0-02/03A/03B/01A; real browser owner/platform isolation; manifest confirms unchanged business services. | Prior documented operational limitations remain. |
| B15 | Final syntax/tests/type/build/browser/inventories/whitespace | VERIFIED | existing tools/tests | Backend13/13; emulator114/114; frontend25/25; Chrome28/28; five builds; type baseline37; inventories and whitespace pass. | Known37 diagnostics and large admin bundle warning persist. |
| B16 | Documentation and stop before01C/03C | VERIFIED | matrix/context/ADR/roadmap/test docs | Requirement evidence, exact commands, complete27-file inventory, new-file reasons and limitations recorded below. | Whole PLATFORM-01 is not accepted; stop for review. |

Implementation batches: backend activation/setup/reporting; separate frontend and setup integration; actual emulator/browser/responsive regression; final evidence. No requirement is VERIFIED until its actual checks pass.

### 01B implementation checkpoint

Accepted precondition107/107 passed outside the sandbox, using demo-reztro-test/127.0.0.1:8086, Java21; `/private/tmp/reztro-platform01b-precondition-2.log`. First sandbox run failed EPERM before tests. No existing process was killed.

Backend activation/setup/reporting endpoints and separate platform entry/components are implemented and have passed the final integrated verification recorded below. Ten HTTP additions are explicitly classified: six platform reporting reads, protected activation issuance, single-use activation entry, owner setup read/write. HTTP110/108; sockets11/24 unchanged. Existing browser harness now builds all five actual entries and adds portal/setup/responsive workflows. Frontend transport extends the existing realm selector; no anonymous socket or restaurant bypass added.

First expanded emulator run found a test expectation mismatch: restaurant transport rejects the platform selector with400, while the new setup test expected403. This prematurely skipped setup and caused its dependent renamed-search/history assertions to fail. The assertion was corrected to the existing contract; authentication was not weakened. The subsequent full reruns passed, including the final114/114 run below. One new unsupported replaceAll TypeScript use was corrected to a regular expression;37 baseline diagnostics now match. Initial frontend23, backend13 and five-entry build passed; the final frontend25/25 includes the added transport regressions.

Metrics: configured MRR includes active, started, non-trial approved agreements before their explicit renewal date; monthly price, quarterly/3, annual/12. Integer twelfths of minor units aggregate before rounding; ARR is12×unroundedMRR. Each currency is separate. Bookings count the initial agreed amount at subscription start, never assumed renewal receipts. Collected cash is null/unavailable, never synthesized from POS/payment records. Queries cap individual client scans at200 and return continuation cursors (including sparse pages); dashboard uses100-record pages with an explicit10000-client capacity error instead of partial totals. Production scale/index validation remains an operational limit.

Owner activation: portal approves with activation=true and no password, creating a disabled pending owner with no hash. Protected link issuance stores only digest/expiry/owner binding and rotates old links;30-minute single-use capability in URL fragment, removed from history before rendering. Request retries can recover the same unconsumed link via a private keyed derivation; no raw token in receipts/audit/storage. Owner submits their chosen password through Origin/rate-protected activation; transactional checks bind active tenant/current membership/current capability and consume it once. Existing01A password-provisioned accounts remain compatible. No email delivery provider is added; operator privately delivers the short-lived link. Activation does not issue a login session. Setup uses authenticated owner membership, records profile metadata and completes the same tenant, then refreshes the existing session.

### 01B final-verification recovery — 2026-10-09

Recovered the exact interrupted patch. No literal `row\.exists`, `row\.data()` or `\_\_name\_\_` artifacts exist in platform-reporting.js, platform.test.cjs or firestore.indexes.json. Syntax and JSON parsing pass; both explicit `__name__` index fields are correct. No application source correction was required in this final continuation.

Observed prior results: `/private/tmp/reztro-platform01b-emulator-final.log` is114/114 (174700.171436ms). That run predates the latest combined-history query and strengthened activation suspension checks, so it was not used as final proof of those changes. The earlier browser run was27/27, but did not include the final network-recovery/revocation test. The usage-limit approval-review failure prevented the subsequent command from executing; it was not an application test result. The newly authorized final commands actually executed.

Final history contract: pending clients query their clientId. Approved clients query `(clientId == selected client) OR (restaurantId == selected tenant)`, so the initial draft event and later01A tenant-only suspension/reactivation events remain visible. Firestore supplies unique union results, descending createdAt/document-ID ordering, bounded pages and stable continuation. Cursor validation requires the same client or tenant binding. Tests now verify preapproval history, postapproval events, chronological ordering, complete pagination without repeats, no overlap with another client's history, rejection of a foreign cursor, and pending-client history. No existing audit record was migrated or rewritten.

The first browser failure was an accessible-label mismatch on a nested select; explicit aria-labels fixed it. No auth response was mocked or weakened. Visual review of the real1440/390 screenshots found cramped long currency labels; compact chart labels preserve full precise values in KPI cards. All four responsive widths are rerun. Plan options and feature availability come from the backend; no optional feature is enabled by UI state.

### 01B routes, workflows and financial definitions

- Entry: `/platform.html`, React/Vite multi-entry, hash navigation `#/dashboard`, `#/clients`, `#/clients/new`, `#/clients/:id/{overview,subscription,users,activity,history}`, `#/plans`, `#/control`, `#/audit`, `#/settings`. No restaurant Admin merge. The platform app selects its own cookie/session realm through existing apiFetch/sessionUI. Browser credentials and matching CSRF remain required for protected mutations.
- Dashboard uses GET `/api/platform/dashboard?range=1M|3M|6M|1Y`. Counts include all client drafts; active/suspended/trial/setup/plan figures derive from approved tenants/subscriptions. New-client/growth counts use draft creation dates. Renewals due means explicit renewalDate within the next30 days. Recent onboardings, actual audit activity and account alerts use backend records.
- Currency groups are never added together. Configured MRR uses active, started, non-trial, not-yet-renewal agreements: price/1, /3 or /12. Integer twelfths of minor units aggregate before rounding; ARR is12×unroundedMRR. Initial booked/configured amount is attributed to subscription startDate, with no assumed renewal booking or payment. Verified collected revenue is unavailable/null until a separately authorized payment-evidence source exists. This is configured agreement reporting, not accounting revenue recognition. A large POS payment decoy leaves all SaaS metrics unchanged in the real emulator regression.
- Add Client sends a stable commandId through accepted draft creation. Pending drafts receive no restaurantId. Explicit confirmation/reason approves with activation=true; the server generates the permanent ID. Twelve concurrent distinct command IDs converge on one tenant/identity/membership/subscription; changed intent still conflicts. Existing01A approval/password-account compatibility remains tested.
- GET `/api/platform/clients` accepts bounded limit/cursor, substring search over restaurant/owner/email/phone/restaurantId, plan/account/subscription/setup filters and renewal date bounds. Each request scans at most200 records and returns continuation even for sparse pages. The UI does not download an unlimited list. Current tenant names/status/setup override historical draft snapshots in projections.
- GET `/api/platform/clients/:id/detail`, `/users`, `/activity` supply safe account detail, bounded member pages/counts and chronological history. No password/hash/token/CSRF or order/customer PII projection. GET `/api/platform/audit` is a bounded platform audit view. Plans & Features renders the backend catalog and independently displays plan inclusion versus implementation availability. Platform Control and advanced Settings are explicitly read-only/deferred; current session/logout-all controls reuse01A endpoints.
- POST `/api/platform/clients/:id/activation` requires current platform authority and CSRF. It issues/reissues a30-minute single-use capability; new issuance rotates previous authority. The raw token is never stored in command/audit/user records; the capability record is addressed by its digest. Issuance retry recovers the same valid link without resetting credentials. The portal keeps it in memory and explicitly advises private delivery to the verified owner.
- Owner opens `/admin.html#activate=…`; the fragment is removed before rendering and referrer policy is no-referrer. POST `/api/auth/activate-owner` requires exact Origin, rate enforcement and the high-entropy single-use capability rather than an existing login session. It validates current tenant/user/membership and consumes the capability in the password-hash transaction; expired, rotated, reused, suspended-tenant or foreign-field attempts fail. No session is issued by activation; owner then uses existing restaurant login.
- GET/POST `/api/admin/setup` derives the owner and tenant from the restaurant session; mutations use existing CSRF/Origin plus transaction revalidation. Required profile/contact/location/timezone/opening-hours metadata completes the same tenant and refreshes the session. Restaurant Admin gates incomplete managed owners into this screen. Existing unmanaged accounts continue normally. No tax calculation policy or upload/provider dependency was introduced.

Original brief mapping: §1→B01; §2→B02; §3→B10/B12; §4→B05/B07; §5→B06; §6→B08; §7→B09; §8→B10; §9→B11; §10/11→B13; §12→B14; §13→B12; §14/16→B15; §15/17→B16. Additional activation/approval requirements→B03/B04. No mandatory section is replaced by a build-only check.

### 01B exact final commands

Run from repository root; emulator and browser suites run sequentially. No backend/test.js execution, production credentials, real Firebase project or live cloud access.

```bash
npm --prefix backend run check:syntax
npm --prefix backend test
FIRESTORE_EMULATOR_HOST=127.0.0.1:8086 PATH='/private/tmp/reztro-java21-zulu/zulu21.52.203-ca-jre21.0.12.1-macosx_x64/Contents/Home/bin':"$PATH" npm --prefix backend run test:emulator
npm --prefix frontend test
npm --prefix frontend run typecheck:baseline
npm --prefix frontend run build:verify
FIRESTORE_EMULATOR_HOST=127.0.0.1:8086 PATH='/private/tmp/reztro-java21-zulu/zulu21.52.203-ca-jre21.0.12.1-macosx_x64/Contents/Home/bin':"$PATH" npm --prefix backend run test:browser
python3 scripts/route-inventory.py --check
git -c core.whitespace=cr-at-eol diff --check
```

Observed final results: syntax PASS; backend13/13; frontend25/25; TypeScript37 known diagnostics/no new (raw typecheck is not clean); all five production HTML entries/assets verified; HTTP110 registrations/108 unique/13 dormant and sockets11 commands/24 event names; whitespace PASS including separately checked new/untracked files. Full final emulator114/114, zero failures/skips,174544.98881ms in `/private/tmp/reztro-platform01b-emulator-final-2.log`, including all107 predecessors and seven new grouped01B subtests. It includes the current OR history, foreign cursor and pending-history assertions, activation suspension and single-use race. Final actual Chrome150.0.7871.125 passed28/28 (27 subtests plus parent), zero failures/skips,90660.738468ms; `/private/tmp/reztro-platform01b-browser-final-2.log`. The process exited0 and the disposable emulator shut down normally. This includes all five interfaces, network failure/retry, platform version revocation, owner/platform denial, activation/setup, client pagination and all four responsive widths.

### 01B remaining limits and preserved scope

- No subscription payment gateway/evidence, automatic invoice/renewal/trial charging, currency conversion or collected-cash claim. Agreed prices use the accepted two-decimal contract. Trial/end dates affect configured reporting, not automatic account suspension. Commercial tier allocations remain unapproved; deferred features remain disabled.
- Client search uses bounded server scans, not a full-text search service; sparse results may require Next. Dashboard capacity is10000 clients and fails explicitly beyond it. Concurrent dashboard reads are an as-of operational view, not an atomic accounting ledger. Production read cost/load/index provisioning remains unverified.
- Activation links require secure private operator delivery; no email provider was requested or accessed. Links expire after30 minutes, are unusable after consumption/rotation, and a reload before submission requires reopening the original link. Additional platform-admin management, recovery, plan changes and advanced control UI remain01C. Existing owner emergency CLI remains available under its accepted operator contract.
- Retention/TTL, signing-key rotation recovery and external archival remain operational decisions. Activation and command/audit records are not automatically deleted. Production HTTPS/proxy/IAM/backup/index deployment and physical iOS/Safari/mobile testing were not performed. Real Chrome viewport verification is not a physical-device deployment claim.
- Owner setup omits logo upload because the existing external Cloudinary pipeline was not verified in this local slice; GST/tax policy is not added. Business email is profile metadata and does not change the authenticated login. No outlet model, automated legacy reconciliation or identity migration was introduced.
- The37 preexisting TypeScript diagnostics and existing large admin bundle warning remain. Complete P0-02/03A/03B and01A application regressions are preserved. Staff checkout stays restricted pending P0-05. security.js/security-realtime.js/ordering.js/table-sessions.js/notificationEngine.js, P0 trackers, feature preservation matrix, package/lockfiles and prior application components remain byte-identical to the pre01B manifest except the explicitly integrated Admin entry and shared API transport. No POS pricing, KDS lifecycle, billing, payment or settlement code was changed.
- No existing file was removed. No Git staging, commit, reset or clean; accepted uncommitted/untracked work is preserved. No production access occurred. PLATFORM-01C and P0-03C were not begun.

### Complete01B changed-file inventory

27 files relative to `/private/tmp/reztro-platform01b-before.json`; six new files after reuse inspection. Earlier accepted changes remain in the working tree and are not falsely attributed to01B.

| File | Change / reuse justification |
|---|---|
| `ARCHITECTURE_DECISIONS.md` | Record activation, separate portal, SaaS metrics and compatible history-query decisions. |
| `CODEBASE_CONTEXT.md` | Current01B contracts, scope preservation and limitations. |
| `ENGINEERING_ROADMAP.md` | 01A accepted;01B review;01C/03C remain separately authorized. |
| `P0_ROUTE_EVENT_INVENTORY.md` | Reviewed generated ten-route addition; event surface unchanged. |
| `PLATFORM_01_ACCEPTANCE_MATRIX.md` | Extend requested tracker with all01B requirements, evidence and limitations. |
| `TEST_STRATEGY.md` | Document actual portal/activation/history/security/browser coverage and safe harness. |
| `backend/platform-reporting.js` | NEW: no existing SaaS reporting module; keeps bounded read projections and metrics separate from onboarding writes/POS. |
| `backend/platform.js` | Extend existing approval with pending activation, protected link issuance, single-use activation and owner setup. |
| `backend/security-policy.js` | Classify new routes; preserve separate platform authority and existing restaurant policies. |
| `backend/server.js` | Register ten new endpoints through shared security and existing service boundaries. |
| `backend/test/baseline.test.cjs` | Reviewed110/108 route counts; preserve registration/security assertions. |
| `backend/test/frontend-security.test.cjs` | Extend existing real Chrome harness to five entries and portal/setup/responsive/recovery flows; await rendered pagination rows. |
| `backend/test/platform.test.cjs` | Extend existing real emulator suite; no new duplicate harness. Approval/activation/setup/reporting/history assertions. |
| `docs/route-event-inventory.json` | Reviewed generated route inventory; no new socket command/event. |
| `firestore.indexes.json` | Two chronological audit indexes for clientId and restaurantId union branches. |
| `frontend/admin.html` | No-referrer policy for one-time owner activation entry. |
| `frontend/platform.html` | NEW: explicitly separate fifth Company Portal entry, following existing Vite multi-entry convention. |
| `frontend/scripts/verify-build.cjs` | Verify all five production entries and local asset references. |
| `frontend/src/pages/admin/OwnerOnboarding.tsx` | NEW: activation/setup responsibility distinct from existing restaurant operations; reuses shared API/session helpers. |
| `frontend/src/pages/admin/main.tsx` | Route activation fragment and incomplete managed-owner setup before normal Admin. |
| `frontend/src/pages/platform/PlatformApp.tsx` | NEW: separate Company Portal domain; reuses existing transport/session and icon library instead of duplicating auth. |
| `frontend/src/pages/platform/main.tsx` | NEW: explicit platform realm bootstrap and React root matching existing entry conventions. |
| `frontend/src/pages/platform/platform.css` | NEW: scoped responsive Company Portal styles, avoiding restaurant UI redesign. |
| `frontend/src/utils/apiFetch.ts` | Extend existing secure client selector/login/session/logout with platform realm and one-time activation entry. |
| `frontend/test/security-transport.test.cjs` | Add platform realm/CSRF/no-fallback and activation-without-session unit regressions. |
| `frontend/vite.config.ts` | Add platform production entry; retain all four existing entries. |
| `scripts/route-inventory.py` | Document reviewed additional platform/report/setup classifications. |

Final continuation changed only tests and documentation: strengthened history isolation/pending/cursor assertions, corrected a browser pagination wait after a captured valid three-row response, and finalized evidence. The inspected JavaScript/index patch contained no escaping artifacts.

### Final browser recovery evidence and acceptance

The first final browser attempt failed the pagination assertion because the Page2 label changed before its response rows rendered. Its failure screenshot showed the correct three rows. The existing test now awaits those three rendered rows before reading them; no application behavior or security response changed. The complete rerun passed28/28, including real offline network failure with successful Retry, platform session version revocation returning to login, and restaurant-owner rejection on the platform entry/API. Expected401/403 and the deliberately injected offline failure are asserted outcomes, not concealed application failures.

Responsive screenshot evidence from actual Chrome: `/private/tmp/reztro-platform01b-dashboard-1440.png`, `/private/tmp/reztro-platform01b-dashboard-1024.png`, `/private/tmp/reztro-platform01b-dashboard-390.png`, `/private/tmp/reztro-platform01b-dashboard-430.png`. Tests verify viewport overflow and drawer/desktop navigation. Browser contexts are isolated and HTTP/WebSocket traffic is limited to approved local test endpoints. No mocked authorization response is used.

Final logs: `/private/tmp/reztro-platform01b-syntax.log`, `reztro-platform01b-baseline.log` (13/13), `reztro-platform01b-frontend.log` (25/25), `reztro-platform01b-types.log` (37 known/no new), `reztro-platform01b-build.log` (five entries), and the emulator/browser final-2 logs above, all under `/private/tmp`. Local logs/screenshots are disposable evidence, not committed artifacts.

B01–B16 are VERIFIED with the evidence above; no mandatory01B implementation or local acceptance test remains pending. PLATFORM-01B is **ACCEPTANCE-READY FOR REVIEW**. This is not whole PLATFORM-01 or production-deployment acceptance. PLATFORM-01C and P0-03C require separate authorization and were not started. Stop for review.


## PLATFORM-01C-A — backend controls (authorized 2026-10-09)

Only01C-A is authorized. Earlier01A/01B evidence is preserved. Pre-slice manifest: `/private/tmp/reztro-platform01ca-before.json`. No Git mutation or production access. Status PARTIAL means work/verification remains; VERIFIED requires observed tests. DEFERRED is used only for explicitly later scope, not omitted mandatory work.

Reuse search: platform.js has existing validators, receipts, audits, approval and tenant status; platform-reporting.js has projections/metrics/history; security.js supplies server roles/session revalidation; security-policy.js supplies feature gates. Extend these boundaries. A new platform-configuration.js is justified for shared inert feature/subscription resolution between authentication, onboarding, reporting and controls without a circular dependency. A new platform-controls.js isolates versioned administrative changes from onboarding/activation; it receives existing command/validation helpers rather than duplicating them. Extend the existing platform emulator suite; no new test harness or frontend controls.

| ID | Requirement | Status | Implementation files | Observed verification evidence | Known limitation |
|---|---|---|---|---|---|
| CA01 | Recover baseline and preserve accepted state | VERIFIED | tracker; manifest; existing launchers | Accepted precondition114/114 exit0; backend13/13; pre-slice manifest/current file inspection; frontend25/type37/five builds observed. | Production deployment excluded |
| CA02 | Separate read/change permissions, current platform auth/CSRF/Origin | VERIFIED | security.js; security-policy.js; controls | Every protected platform route denies restaurant roles/guest/unauthenticated; Origin/CSRF, disabled/revoked platform and cached-principal mutation/replay denial pass in final125/125. | No new platform-role management |
| CA03 | Central implemented/operational/plan/override/effective registry | VERIFIED | platform-configuration.js; platform.js | Real registry/effective reads and preview; every unavailable feature true override denied; plan defaults unchanged; invalid identifiers/types rejected. | Global operational gates remain code-controlled |
| CA04 | Plan/entitlement reads, preview, set/revoke exceptions | VERIFIED | platform-controls.js; server/policy | Actual HTTP preview changes no state/audit; setting/revoking exceptions and retries pass; current HTTP/socket principals enforce restrictions and restore after revocation. | Full edit UI is01C-B |
| CA05 | Validated versioned subscription amendments/state transitions | VERIFIED | platform-controls.js; configuration | Final real twelve-duplicate and distinct-command races, stale/invalid versions and typed fields, scheduling, configured/paused/cancelled transitions, metadata compatibility pass. | No charging/invoices/settlement |
| CA06 | Preserve original bookings, currency-separated current MRR/ARR | VERIFIED | platform-reporting.js; controls | Immutable revision1 after amendments; currency change alters MRR/ARR with identical original bookings;1200.01 annual yields10000 MRR minor/120001 ARR minor; POS decoy unchanged. | Collected cash unavailable |
| CA07 | Account status confirmation/retry/audit and auth/socket enforcement | VERIFIED | platform.js; security.js | Suspension/reconnect predecessors plus expected-status mismatch, concurrent conflicts, no-op retry and delayed legacy-write residual test pass; new write401, admitted write201. | Already-admitted legacy writes evaluated explicitly |
| CA08 | Atomic safe before/after audits and complete bounded history | VERIFIED | controls; platform.js; reporting | Real audit collision rolls back all three mutation types; stable event/command/result IDs; safe before/after; full client+tenant chronological pagination and foreign cursor denial pass. | No retention/deployment claim |
| CA09 | Failure, lost response, concurrency, revoked authority, target isolation | VERIFIED | platform.test.cjs | Real response cancellation/restart replay, repeated and conflicting commands, actual Firestore contention, disabled/revoked actor and ambiguous tenant binding denial pass. | No mocked authentication |
| CA10 | Preserve01B frontend, POS/KDS and deferred source | VERIFIED | hash manifest; existing browser tests | Hash manifest: all frontend, POS/KDS domain services, dependencies, P0 trackers and feature classifications preserved; final real Chrome28/28. |01C-B/C and03C not begun |
| CA11 | Complete syntax/baseline/emulator/frontend/type/build/browser/inventory/whitespace | VERIFIED | existing tests/scripts | Final syntax/backend13/emulator125/frontend25/type37 known/five builds/Chrome28/inventory115-113-11-24/whitespace PASS; command exit statuses observed. | Known37 diagnostics remain |
| CA12 | Documentation, file inventory, limitations and stop | VERIFIED | matrix/context/ADR/roadmap/test docs | Complete16-file inventory, two new-file reasons, exact commands/counts, operational contracts and host-sleep diagnosis recorded; stop for review. | Whole PLATFORM-01C not complete |

Design to verify: keep accepted STANDARD/PREMIUM/ELITE defaults. Add read-only configuration permission distinct from subscription/exception mutation permissions. Preview is authenticated and nonmutating, with expected versions checked again at commit. Subscription terms are append-only revisions; the original agreement remains the sole booking source. A future effective amendment is explicit and bounded to one outstanding scheduled change, resolved by server time without a charging worker. Suspended accounts preserve all data. Residual in-flight legacy write risk is not claimed resolved.


### 01C-A recovery checkpoint and contract review

The interrupted expanded run did finish with exit1:123 tests,117 pass,3 fail,3 cancelled,1981005.437353ms (`/private/tmp/reztro-platform01ca-emulator-1.log`). All nine new01C-A subtests passed. An unchanged sitting suite exceeded120s after one race took80.7s, cancelling its remaining subtests; the unchanged idle-socket timer took1714.5s before timing out. The recovery later confirmed the timing cause with macOS power logs: Clamshell Sleep at10:36:24,75-second Maintenance Sleep at10:37:01, then1709-second Maintenance Sleep from10:38:48 to11:07:17 (+0530). The failed run finished at11:07:18. These intervals match the80.7-second race and1714.5-second idle-socket test. This was host sleep, not a demonstrated business assertion regression. No timeout, production protection or accepted lifecycle code was weakened. The required full reruns passed as recorded below. Recovered frontend25/25, type37/no new and five-entry build passed; their process exited0.

Controls passed the expanded and final125-test emulator suites and final28-test Chrome suite; final acceptance evidence is recorded below. Scope review found implicit JavaScript coercion could admit array-valued subscription fields/feature identifiers. New control validation now rejects those types; new regressions exercise them. A controlled actual-HTTP/Firestore write barrier tests the admitted legacy-write residual, and a real Socket.IO ordered-delivery test checks kitchen feature denial/restoration without altering stored orders.

### 01C-A backend contracts

- New GET `/api/platform/features` and existing GET `/api/platform/plans` require `platform.configuration.read`. GET `/api/platform/tenants/:restaurantId/controls` returns a transactionally consistent managed-tenant status/version, subscription/version, original agreement, pending amendment, controlled overrides and effective entitlements.
- POST `/api/platform/tenants/:restaurantId/controls/preview` requires configuration read plus existing Origin/CSRF. Input `{operation: subscription|exceptions, change: ...}` is validated using the same proposal builder as commit. It writes neither state, command receipts nor business audits. Preview is advisory; versions, policy and current authority are rechecked during mutation. Read capability is distinct from `platform.subscriptions.manage`, `platform.entitlements.manage` and existing `platform.tenants.manage`; only the already-approved platform_admin currently receives these permissions. No new platform role or frontend-granted permission is introduced.
- POST `/api/platform/tenants/:restaurantId/subscription`: commandId, expectedVersion (subscription), expectedTenantVersion, effectiveDate YYYY-MM-DD, reason8–500 characters, changes. Allowed changes: plan, monthly/quarterly/annual cycle, nonnegative agreedPrice with at most2 decimals, uppercase3-letter currency, renewalDate, trialEnd/null and subscriptionStatus. Original startDate is not editable. Unknown fields/types/tenant claims fail. Renewal/trial consistency reuses the accepted subscription validator. Configured terms require renewal after effectiveDate. Backdating is rejected.
- Lifecycle: configured→configured/paused/cancelled; paused→paused/configured/cancelled; cancelled is terminal. A same-state change must still change contractual terms. This is administrative metadata, not an inferred payment or automatic delinquency policy. No background subscription charging/expiration worker exists.
- Today-effective amendments replace the current terms; a future amendment stores one explicit pending terms snapshot. Server-date resolution applies that snapshot at its effective date in controls, dashboard/client projections and current restaurant authority. Another amendment is rejected while one is pending; replacement/cancellation of a pending amendment is not supplied through hidden overwrites. After maturity, a later amendment materializes those effective terms before recording the next revision.
- Each amendment writes a new immutable `tenantSubscriptions/{restaurantId}/revisions/{version}` with terms, previous terms, effectiveDate, actor, reason, timestamp and command correlation. First amendment captures the original agreement/revision1 atomically for accepted01A/01B records; no bulk migration is performed. Subsequent revisions cannot mutate it. Current root carries the latest command version independently of whether its scheduled terms are effective yet.
- POST `/api/platform/tenants/:restaurantId/exceptions`: commandId, expectedVersion (tenant), expectedSubscriptionVersion, feature, value boolean/null, reason. Null revokes the exception; boolean sets one controlled key. Both tenant and subscription are read/fenced in the transaction. Unknown identifiers and true grants for unfinished/unavailable/security-restricted features fail closed. All three plan defaults remain unchanged.
- Existing POST `/api/platform/tenants/:restaurantId/status` retains required expectedVersion/reason/idempotency and adds optional expectedStatus (active|suspended) for explicit confirmation. Version remains required for compatibility with01A callers. Repeating the same status under a new current command records a no-op audit/receipt without advancing tenant version. Replaying a command returns its original receipt even after later state changes; it never reapplies that state. All retries still revalidate platform identity/session inside the transaction.

### 01C-A feature, reporting and audit semantics

`platform-configuration.js` is the shared inert registry/resolver. Existing seven platform feature identifiers and STANDARD/PREMIUM/ELITE allocations are retained. Each result exposes implemented, operational, securityApproved, included, override, entitled and enabled/effective. The last value intersects every gate and current account/subscription eligibility. No endpoint edits global gates or plan defaults. Optional source/data and security-policy's unchanged false inventory/loyalty/promotions/reservations/helper flags remain preserved.

Managed restaurant authentication rereads current subscription and tenant overrides. Disabled QR ordering denies new guest enrollment and removes guest order.create while retaining authorized own-session bills/service/history. Disabled KDS removes kitchen.update and kitchen-role order.read; incoming commands and outgoing order delivery reuse their existing refreshed principal checks. Other roles retain only their previously authorized operational/historical access. Plan changes cannot grant RBAC capabilities. Legacy unmanaged restaurants retain their accepted behavior. None of this changes prices, KDS transitions, payment confirmation or settlement algorithms.

Configured MRR/ARR use current effective configured, active-account, started, nontrial, before-renewal terms, monthly/quarterly/annual normalization and integer twelfths before rounding. Booked totals/monthly series use only the original agreement amount/currency/startDate; plan, price, currency, date or lifecycle amendments do not create new bookings or rewrite old ones. Current MRR may move to a different currency group while the original booking remains in its original group. Collected cash stays null/unavailable. No POS financial collection is read by reporting.

Every new control/status command atomically writes state, actor-scoped command receipt and a stable platformAudit document/eventId. Safe before/after values, actor, tenant/client, timestamp, reason, result and command correlation are included. Audit document collision deliberately fails the real Firestore transaction and must leave state/receipt unchanged. Existing approved-client history still unions clientId and restaurantId, orders by timestamp/document ID, paginates without duplicates and rejects foreign cursors. Subscription amendment revisions are separate immutable records; audit history presents their safe trace without exposing credentials.


### 01C-A exact verification commands

Run sequential emulator/browser commands from repository root. Their existing launchers select demo-reztro-test, refuse real credentials/production targets, and use temporary isolated Firebase CLI config. Existing developer services are not killed or reused.

```bash
npm --prefix backend run check:syntax
npm --prefix backend test
FIRESTORE_EMULATOR_HOST=127.0.0.1:8086 PATH='/private/tmp/reztro-java21-zulu/zulu21.52.203-ca-jre21.0.12.1-macosx_x64/Contents/Home/bin':"$PATH" npm --prefix backend run test:emulator
npm --prefix frontend test
npm --prefix frontend run typecheck:baseline
npm --prefix frontend run build:verify
FIRESTORE_EMULATOR_HOST=127.0.0.1:8086 PATH='/private/tmp/reztro-java21-zulu/zulu21.52.203-ca-jre21.0.12.1-macosx_x64/Contents/Home/bin':"$PATH" npm --prefix backend run test:browser
python3 scripts/route-inventory.py --check
git -c core.whitespace=cr-at-eol diff --check
```

Observed precondition114/114, exit0,160654.062307ms: `/private/tmp/reztro-platform01ca-precondition.log`. Recovered interrupted expanded run exit1 is described above. Expanded rerun125/125, exit0,177262.148309ms: `/private/tmp/reztro-platform01ca-emulator-2.log`; previously timed-out sitting and socket tests passed without changing their deadlines. Final compatibility review preserves original subscription metadata on the accepted tenant GET and rejects ambiguous stored tenant bindings before status changes; both have regression assertions. Final emulator125/125, zero failures/cancellations/skips, exit0,174461.952754ms: `/private/tmp/reztro-platform01ca-emulator-final.log`. This includes the final metadata-preservation and inconsistent-binding assertions. Chrome final results are recorded below only after completion.

### 01C-A limitations and scope preservation

- Existing suspended-tenant auth/socket checks and transactionally admitted orders remain enforced. A real delayed nontransactional area write admitted before suspension completed afterward; the next request was denied401. Complete prevention requires protected writes to revalidate in their own commit transaction, a later domain effort. Subscription/exception/status commands introduced here already do this. Idle socket enforcement retains its existing15-second recheck plus database latency, not instantaneous cluster revocation.
- One future amendment may be outstanding; scheduling another/replacing/cancelling that pending amendment is rejected rather than rewriting history. Past effective dates are rejected; cancelled subscriptions cannot be reopened through these APIs. These are deliberately bounded control contracts, not an automatic charging/renewal/correction engine. No hidden retry changes a command's intent.
- Core feature restriction controls QR enrollment/new guest ordering and KDS authorization, while previously authorized historical bill/service/management access remains. Subscription paused/cancelled is distinct from tenant suspension; it does not invent a blanket staff/POS lockout. Deferred modules and all approved plan allocations remain unchanged.
- Currency codes follow the accepted uppercase3-letter contract and are never converted/combined. Contract amounts retain the accepted2-decimal model. Booked revenue is initial configured agreement value only; amendments/renewals do not create implicit bookings or collected cash. No payment evidence source, gateway, invoice or POS financial calculation is added.
- Historical records are preserved lazily on first administrative amendment, without a live migration. Direct database/IAM tampering, production composite-index enforcement/deployment, load/read cost, backups/restore, TTL/retention, key-rotation recovery and physical Safari/mobile/HTTPS/proxy tests remain unverified deployment concerns. Existing01B bounded search/dashboard capacity and manual activation-link delivery limits remain.
- No new platform role-management UI, global feature/plan editor or commercial allocation policy. Full editable frontend controls belong to01C-B;01C-C/P0-03C not started.37 existing TypeScript unused-declaration diagnostics and the large admin bundle warning remain.
- No production access, packaged credential read, backend/test.js execution, Git staging/commit/reset/clean, accepted tracker rewrite or removed file. No frontend, KDS lifecycle, order calculation, restaurant billing/payment/settlement, optional-engine or dependency change. Security changes are limited to current platform permissions and shared entitlement-derived authorization.


### 01C-A complete changed-file inventory

16 files relative to `/private/tmp/reztro-platform01ca-before.json`; two new files. Older accepted modifications/untracked files are preserved and not attributed to this slice.

| File | Change / reuse justification |
|---|---|
| `backend/platform-configuration.js` | NEW: shared inert feature registry, approved plans and current subscription resolver avoids cycles between authentication/onboarding/reporting; no existing shared module fit that boundary. |
| `backend/platform-controls.js` | NEW: dedicated administrative amendment/exception/read-preview transactions; extends existing platform infrastructure through injected helpers rather than duplicating auth/receipts/validators. |
| `backend/platform.js` | Reuse registry; compose controls; preserve effective tenant-read metadata; extend account status confirmation, binding validation, no-op/version behavior and safe audits. |
| `backend/platform-reporting.js` | Read effective terms, preserve original bookings/currencies, expose safe amendment audit details, recognize controlled lifecycle filters. |
| `backend/security.js` | Separate platform read/change capabilities; current subscription/feature-derived restaurant permissions and transactional guest revalidation. |
| `backend/security-policy.js` | Classify five routes and configuration reads; reuse unchanged deferred flags; deny new QR enrollment when restricted. |
| `backend/server.js` | Exactly five new protected route registrations; every preexisting line byte-preserved. |
| `backend/test/platform.test.cjs` | Extend actual emulator/HTTP/Socket.IO regressions; no duplicate harness or mocked authentication. |
| `backend/test/baseline.test.cjs` | Reviewed115/113 route-count assertions only. |
| `docs/route-event-inventory.json` | Regenerate reviewed five-route addition/current line locations; no socket surface change. |
| `P0_ROUTE_EVENT_INVENTORY.md` | Matching generated inventory and caller evidence. |
| `PLATFORM_01_ACCEPTANCE_MATRIX.md` | CA01–CA12 status/evidence, contracts, commands, limitations and full inventory; preserve01A/01B records. |
| `CODEBASE_CONTEXT.md` | Current backend-control boundary and verified residual; keep prior checkpoints historical. |
| `ARCHITECTURE_DECISIONS.md` | Versioned amendment/booking/preview/entitlement decisions and residual scope. |
| `ENGINEERING_ROADMAP.md` |01C-A review checkpoint;01C-B/C/03C remain separately authorized. |
| `TEST_STRATEGY.md` | Actual control/concurrency/audit/history/security regression coverage and failure recovery. |

Preservation check: all frontend files, ordering.js, table-sessions.js, security-realtime.js, notificationEngine.js, package/lockfiles, P0_02/P0_03 trackers, FEATURE_PRESERVATION_MATRIX.md, PRODUCT_SPEC.md and DECISION_REGISTER.md match their pre-slice SHA-256 hashes. Removing just the five added route-registration lines restores server.js's exact original hash. No original file is missing; Git index remains empty.


### 01C-A host-sleep diagnosis

Read-only diagnostic: `pmset -g log | rg '^2026-10-09 (10|11):.*(Entering Sleep state|Wake from|DarkWake from)'`; log timestamp: `stat -f '%Sm' -t '%Y-%m-%d %H:%M:%S %z' /private/tmp/reztro-platform01ca-emulator-1.log`. Observed sleep1709s ended11:07:17; failed emulator log completed11:07:18. The sitting race also spanned the preceding75s sleep. The original interrupted run is accurately retained as a failed run, while two subsequent full125/125 passes establish current behavior. No OS power setting or timeout was changed. Keep the host awake while reproducing timed emulator/browser suites.


### 01C-A final observed verification and acceptance

| Check | Observed final result | Evidence under `/private/tmp` |
|---|---|---|
| Backend syntax | PASS, exit0; no application execution | `reztro-platform01ca-syntax-final.log` |
| Backend baseline |13/13, zero failed/skipped,1194.16949ms; exit0 | `reztro-platform01ca-baseline-final.log` |
| Complete actual emulator |125/125, zero failed/cancelled/skipped,174461.952754ms; exit0 | `reztro-platform01ca-emulator-final.log` |
| Frontend automated tests |25/25, zero failed/skipped,2724.763112ms | `reztro-platform01ca-frontend.log` |
| TypeScript baseline |37 known unused-declaration diagnostics, no new; raw typecheck is not clean | `reztro-platform01ca-types.log` |
| Production build | All five HTML entries and local assets verified;14.16s; existing large admin chunk warning | `reztro-platform01ca-build.log` |
| Actual Chrome150.0.7871.125 |28/28 (27 workflows+parent), zero failed/skipped/cancelled,90782.687878ms; exit0 | `reztro-platform01ca-browser-final.log` |
| HTTP inventory |115 active registrations/113 unique,13 dormant:73 PROTECTED,30 DEFERRED_DISABLED,6 AUTH_ENTRY,3 PUBLIC,1 HEALTH | Existing inventory `--check` exit0 |
| Socket inventory |11 incoming commands/24 event names, unchanged | Existing inventory `--check` exit0 |
| Whitespace / preservation | Tracked CRLF-aware diff and all untracked text whitespace pass; manifest preservation checks pass; Git index empty | Read-only checks, exit0 |

The final emulator count is114 preserved tests plus11 new grouped01C-A subtests. PLATFORM-01A/01B, P0-02 HTTP/socket, P0-03A lifecycle and P0-03B ordering regressions all pass. The final emulator and browser chain exited0; each launcher reported script exit0 and orderly emulator shutdown. The frontend test/type/build chain also exited0 and each log reports its successful check. No test result is inferred from a build alone.

Real Chrome uses isolated browser contexts, production-built entries and only approved localhost HTTP/WebSocket endpoints against demo-reztro-test on127.0.0.1:8086. Preserved flows include platform login/empty dashboard, pending client/explicit approval/permanentID, owner activation/setup, nested details/history/plans, search/filter/pagination, all revenue ranges,1440/1024/390/430 responsive navigation/no page overflow, actual offline/retry recovery, platform revocation and restaurant-owner denial. Restaurant ordering, authorized KDS notifications/reconnect, scoped bills/final receipt, force-close/QR history and staff checkout restriction remain passing. Expected401/403 and injected network failure are asserted behavior, not hidden failures.

CA01–CA12 are VERIFIED within the authorized backend foundation, with known operational limits stated per requirement and above. PLATFORM-01A/01B baseline is preserved. No mandatory current-scope requirement remains PARTIAL/BLOCKED; full editable controls UI, additional platform expansion and P0-03C are explicitly later authorization, not silent omissions. Whole PLATFORM-01C and production/pilot deployment are not declared complete.

**PLATFORM-01C-A ACCEPTANCE-READY FOR REVIEW.** Stop for review; do not begin01C-B,01C-C or P0-03C.

## PLATFORM-01C-B — management UI and controlled platform identity operations

Status: VERIFIED for local acceptance review (2026-10-23). Production readiness remains blocked by the credential incident below. Earlier acceptance evidence above is preserved. Scope excludes 01C-C/P0-03C and restaurant financial/lifecycle changes. Pre-edit source manifest: `/private/tmp/reztro-platform01cb-before.json`.

| ID | Mandatory requirement | Status | Implementation / verification target |
|---|---|---|---|
| CB-01 | Preserve foundation and confirm baseline | VERIFIED | Existing syntax/baseline/frontend/type/inventories; fresh complete emulator suite |
| CB-02 | Authoritative plan comparison, availability and reasons | VERIFIED | platform-configuration.js, platform.js, Company Portal; browser |
| CB-03 | Versioned tenant exception preview/confirmation/commit/revoke/history | VERIFIED | Existing platform-controls.js contracts; client controls UI; emulator/browser |
| CB-04 | Subscription terms/revisions/schedule, preview/edit/conflicts | VERIFIED | Existing controls/reporting, subscription UI; emulator/browser |
| CB-05 | Account suspension/reactivation, reasons/impact/retry | VERIFIED | Existing status contract, controls UI; emulator/browser |
| CB-06 | Least-privilege directory/invite/capability/deactivate/recovery/audit authority | VERIFIED | security.js, platform administrator service, policy/routes; real integration |
| CB-07 | Transactional final recovery administrator, concurrency/version/idempotency/audit | VERIFIED | Administrator service; concurrency and rollback integration tests |
| CB-08 | Specific-identity random digest-only expiring single-use invitation | VERIFIED | Administrator service + capability acceptance route/UI; replay/expiry/duplicate/concurrent tests |
| CB-09 | Authorized recovery, scope preservation, disabled-account denial, session revocation | VERIFIED | Administrator service + acceptance UI; replay/expiry/revocation tests |
| CB-10 | Separate controlled operator recovery boundary | VERIFIED | Existing provisioning CLI; no public HTTP bypass; documented operator identity verification |
| CB-11 | Settings directory/actions/history/private handoff | VERIFIED | Existing portal design and secure transport; real Chrome |
| CB-12 | Filtered/paginated authorized audit/detail with complete client/tenant history | VERIFIED | platform-reporting.js, routes/policy, audit UI; cursor/authorization/browser tests |
| CB-13 | Operational profile/capabilities/read-only configuration | VERIFIED | Settings and Platform Control UI; browser |
| CB-14 | Accessible responsive navigation/forms/dialogs/states at 1440/1024/390/430 | VERIFIED | Portal CSS/components; real Chrome |
| CB-15 | All 26 requested security/recovery cases | VERIFIED | platform.test.cjs; disposable real sessions/Firestore; no mocked authorization |
| CB-16 | Full regression, five builds, type baseline, inventories and preservation | VERIFIED | Existing safe test launchers; actual exit statuses |
| CB-17 | Final evidence/changed files/limitations and stop | VERIFIED | This section; no acceptance of whole PLATFORM-01C |

Reuse decision: existing platform receipt, fingerprint, audit, validation, secure-session, password and rate-limit helpers will be extended/reused. A dedicated platform-administrator module is justified because privileged identity lifecycle is separate from tenant onboarding/subscription control. Frontend management components may be separated from the already dense PlatformApp while sharing its transport/data-state helpers. No duplicate authentication architecture is authorized.

Known carried limitation: a nontransactional legacy restaurant write admitted before suspension can finish after suspension. This task does not claim cancellation of already-admitted writes; follow-up remains 01C-C. Collected subscription cash remains unavailable; no POS revenue or payment processing is introduced.

### 01C-B final continuation — 2026-10-22

The prior temporary logs, Java runtime and pre-01C-B hash manifest were removed by environment cleanup. They cannot establish a completed interrupted Chrome run. Current source and the corrected503 audit-failure assertion were recovered intact. Fresh verification below supersedes incomplete runs. No Git changes were reset, staged or committed. Continuation-only hashes are recorded in `/private/tmp/reztro-platform01cb-final-before.json`; these are not a substitute for the missing pre-phase manifest.

**Credential incident / deployment gate:** treat the shared Firebase service-account key as exposed. The credential remains ignored and is never used by this phase. Production readiness is BLOCKED until an authorized operator confirms revocation/rotation of the exposed key and reviews its use. No automatic rotation, production login, deployment or history rewrite is authorized. Prior inspection found no private-key marker or service-account path in reachable local Git history; that does not prove an externally shared key was never copied elsewhere.

### Operator authority and recovery procedure

Legacy `platform_admin` records without explicit assignments retain exactly the original six tenant/client/configuration capabilities. `platformCapabilities` validates explicit assignments against the server catalog; neither a role string nor browser state grants new administrator privileges. Fresh controlled first-admin bootstrap explicitly assigns the full server catalog. No public signup or operator-recovery route exists.

For an existing installation with **no enabled recovery-capable administrator**, a trusted host operator must first verify the intended identity through the organization's approved private identity-verification channel, approve the explicit capability scope, record a review/ticket reference, and inspect the current identity version. A browser claimant, email string or an invitation alone is not operator identity verification. Stop if verification or authorization cannot be established. Only then run the existing stdin-only provisioning tool with `--authorize-platform <explicit REZTRO_ENV>`. Input fields are `login`, `password`, `expectedVersion`, `capabilities`, `reason`, `verificationReference`; a recovery capability is required, and only reviewed catalog capabilities may be assigned. The transaction refuses if another enabled recovery-capable identity already exists, if the target is disabled/pending, or if its version changed. It records audit, increments version and invalidates existing sessions. This is an explicit one-time authority adoption, not an automatic legacy upgrade.

If all administrator credentials are lost but an existing identity is still intentionally enabled, use the same trusted-host verification process and `--recover-platform <explicit REZTRO_ENV>`, with `login`, `password`, `expectedVersion`, `reason`, `verificationReference`. This preserves capabilities and cannot reactivate disabled identities. Do not provide `capabilities` to credential-only recovery. Both operations accept bounded JSON on stdin, never password arguments; supply secrets through the operator's protected input mechanism, not a checked-in file or shell-history literal. Both use the established environment safeguards and scrypt policy. Do not run either against production until the credential-incident gate is cleared and the production action is separately authorized.

“Recovery-capable” is explicitly the server-assigned `platform.admins.recover` capability. Administrator changes serialize through `platformControl/administrators`; deactivation/capability changes cannot leave zero enabled recovery-capable identities. Administrative authority never exceeds the actor's existing capability scope. Self capability changes and self-service privileged recovery initiation are denied; another suitably scoped administrator or the separately controlled operator procedure must review them. Removing all other administrative capabilities is not an implicit grant of those capabilities to a recovery-only identity.

Normal invitation/recovery uses a verified private handoff, not automated email. Invitations expire after30minutes; recovery after15minutes. Random256-bit tokens are stored only as SHA256 digests, consumed transactionally once, bound to intended identity/current version/current issuer scope. Issuer revocation or version changes invalidate outstanding links. Recovery initiation and completion each revoke affected sessions through user-version changes. Disabled identities cannot be recovered. Successful command replay returns the durable receipt without a fresh/raw replacement token; if the original response is lost, explicitly reissue a pending invitation or issue another authorized recovery after refreshing the version. The old link is invalidated. Password reset/acceptance does not create a login session.

### New HTTP contracts and capability mapping

| Method / route | Required authority |
|---|---|
| GET `/api/platform/administrators` | `platform.admins.read` |
| POST `/api/platform/administrators/invite` | `platform.admins.invite`; assigned capabilities must be a subset of actor scope |
| POST `/api/platform/administrators/:userId/reinvite` | `platform.admins.invite`; pending identity, expected version, reason |
| POST `/api/platform/administrators/:userId/capabilities` | `platform.admins.capabilities`; current/new scopes bounded by actor; no self-change |
| POST `/api/platform/administrators/:userId/deactivate` | `platform.admins.deactivate`; expected version, final-admin invariant |
| POST `/api/platform/administrators/:userId/recovery` | `platform.admins.recover`; enabled target, bounded scope, expected version; no self-initiation |
| POST `/api/platform/auth/accept-invitation` | Allowed Origin + rate limit + valid unexpired single-use invitation; no unrestricted registration |
| POST `/api/platform/auth/complete-recovery` | Allowed Origin + rate limit + valid unexpired single-use recovery; no public recovery initiation |
| GET `/api/platform/audit/:eventId` | `platform.audit.read` |

Authenticated mutations retain cookie session, Origin and CSRF checks and revalidate authority inside the transaction. Administrator command receipts use the operation's capability, not client-management permission. Global audit now requires privileged audit permission to include identity-management events; tenant/client history and dashboard remain available under existing client-read authority with privileged events excluded. Audit query supports action/category/client/restaurant/target-user/date filters, bounded scanning and authorized chronological cursors. Added Firestore indexes cover client/restaurant/target-user filtered chronology; emulator testing does not certify production index deployment.

UI remains `/platform.html` with hash routes: Plans; Clients `features`, `subscription`, `account`; Settings directory/actions; Audit filters/detail. Private invitation/recovery fragments are removed immediately and are never stored as session authority. New native dialogs supply keyboard focus containment/Escape handling. Existing transport/data-state helpers are reused through `portalData.tsx`; `PlatformManagement.tsx` separates management UI from the existing dashboard/onboarding component. `backend/platform-administrators.js` separates privileged identity lifecycle from tenant onboarding. These three new modules are the only new source-file boundaries introduced for01C-B.

### Fresh security acceptance coverage

All entries below are supported by the133/133 real-emulator run (exit0) in this continuation. Group names refer to actual `backend/test/platform.test.cjs` subtests; the preserved HTTP/socket suites additionally cover all registered protected routes and current authorization.

| Required case | Observed evidence |
|---|---|
| 1–2 Directory allow/deny | Explicit-capability test: authorized200, restaurant403, anonymous401, legacy403 |
| 3–4 Invitation allow/deny | Controlled invitation; limited inviter cannot grant outside scope; restaurant denied |
| 5–8 Invitation replay/expiry/concurrency/duplicate identity | Replay410, expired410, two concurrent acceptances exactly200/410, duplicate identity409 |
| 9–11 Escalation/unauthorized mutation/self escalation | Subset validation, missing-capability403, SELF_CHANGE_DENIED |
| 12–13 Last administrator and concurrent deactivation | FINAL_ADMINISTRATOR; simultaneous cross-deactivations exactly one success; survivor cannot deactivate final recovery identity |
| 14 Revoked sessions | Capability changes, deactivation, logout and reset invalidate current cookies |
| 15–18 Recovery replay/expiry/revocation/capability preservation | Replay/expired410; both pre-initiation and pre-consumption sessions denied; exact capability array preserved |
| 19 Restaurant/cross-tenant denial | Every platform registration rejects restaurant identities and guests; preserved tenant isolation suite passes |
| 20 Audit atomicity | Injected audit collision returns503, identity and command receipt unchanged; retry after removing collision commits |
| 21 Version conflict | Stale administrator revision rejected409; preserved subscription/tenant version conflict tests pass |
| 22 Durable command retry | Two identical concurrent commands yield one mutation and one replay; invite replay never returns a newly generated replacement token |
| 23 Audit/history pagination | Privileged category/target/detail; chronological clientId OR restaurantId coverage, no duplicate IDs, foreign scoped cursor denied |
| 24 Feature preview/commit | Read-only preview, server gates, versioned exception changes/revocation and current HTTP/socket enforcement |
| 25 Subscription edit/conflict | Atomic revision/audit, concurrent retries, stale previews, future effective terms, original agreement/booked value preserved |
| 26 Suspension/reactivation | Version/state/reason/idempotent control plus current session/socket restrictions; documented admitted-write residual preserved |

These results do not certify production identity verification, key revocation, index deployment or physical-device/browser coverage. Those operational gates remain distinct from emulator evidence.

### Verification recovery findings

The first fresh Chrome attempt exited1:8 passed /2 failed including the parent. Its preserved customer notification test found the correct cooked-item text already in the DOM but hidden in the existing auto-collapsed status dock. The existing handler closes notifications after five seconds and the dock supports reopening. The test now separately requires the authorized `item_ready` event, waits for the actual rendered text, uses the existing dock control if collapsed, and requires visible text. No customer notification, restaurant UI or KDS code was changed. This is documented harness recovery, not a claim that all legacy notification timers were redesigned or audited.

The second Chrome attempt exited1 (24 passed /2 failed including parent) at the new Features select. The screenshot confirmed the form and server-loaded state were present; the exact accessible label included the nested option text. Management selects now have explicit `aria-label` values matching their visible labels, as existing portal selects already do. This is a narrow01C-B accessibility correction in `PlatformManagement.tsx`; no security or financial policy changed. A fresh full browser run is required after this source change.

### 01C-B implementation footprint and preservation

Recovered implementation files (not a claim that all existing Git changes originated in01C-B): `backend/security.js`, `backend/platform-administrators.js`, `backend/platform.js`, `backend/platform-configuration.js`, `backend/platform-reporting.js`, `backend/security-policy.js`, `backend/server.js`, `backend/scripts/provision-account.cjs`, `backend/test/platform.test.cjs`, `backend/test/frontend-security.test.cjs`, `backend/test/baseline.test.cjs`, `firestore.indexes.json`, `frontend/src/pages/platform/PlatformApp.tsx`, `frontend/src/pages/platform/PlatformManagement.tsx`, `frontend/src/pages/platform/portalData.tsx`, `frontend/src/pages/platform/platform.css`, `frontend/src/utils/apiFetch.ts`, `frontend/platform.html`, `frontend/test/security-transport.test.cjs`, `docs/route-event-inventory.json`, `P0_ROUTE_EVENT_INVENTORY.md`, and this matrix. New modules and their reuse rationale are documented above.

Final-continuation edits are confined to this matrix, `backend/test/frontend-security.test.cjs` (browser harness recovery and explicit navigation/refresh assertions), `frontend/src/pages/platform/PlatformManagement.tsx` (accessible select labels), and `frontend/src/pages/platform/PlatformApp.tsx` (same-document private-link capture). The continuation manifest confirms unchanged restaurant UI, ordering, table/session lifecycle, notification engine, realtime security and platform financial/control services. All preexisting uncommitted work remains in place; the Git index remains empty. Missing pre-phase temporary hashes prevent a fresh bit-for-bit comparison to the pre01C-B filesystem; no such comparison is claimed.

The third Chrome attempt exited1 (28 passed /2 failed including parent). Feature/subscription/status workflows and private invitation lost-response/reissue/acceptance passed. The next test tried to edit a newly accepted identity using the inviter's earlier “invited” directory snapshot. The harness now uses the existing Refresh administrators control after acceptance/recovery in the other browser before editing with a current version. No optimistic activation, stale-version bypass, server auto-refresh policy or authentication weakening was introduced.

The fourth Chrome attempt exited1 (29 passed /2 failed including parent). Invitation lost-response handling and capability editing/session revocation passed. Recovery revealed an application defect: the existing entry captured identity fragments only during module initialization, so same-document navigation to a recovery link stayed on the login/session UI. `PlatformApp.tsx` now reuses the same strict fragment parser on `hashchange`, immediately removes a valid fragment, retains the token only in component memory, and remounts the password form for a different token. The browser regression explicitly opens recovery in an already loaded portal and verifies the fragment is cleared. Backend token/session policy is unchanged. This adds `PlatformApp.tsx` to the final-continuation changed-file list.

### Fresh executed commands and observed results

All commands ran from the project root. The emulator/browser launchers use only `demo-reztro-test` at `127.0.0.1:8086`, with credential/network guards and isolated browser contexts. They run sequentially; no unknown process was killed and no dev/production data was reused.

```bash
npm --prefix backend run check:syntax
npm --prefix backend test
FIRESTORE_EMULATOR_HOST=127.0.0.1:8086 PATH='/private/tmp/reztro-java21-zulu/zulu21.52.203-ca-jre21.0.12.1-macosx_x64/Contents/Home/bin':"$PATH" npm --prefix backend run test:emulator
npm --prefix frontend test
npm --prefix frontend run typecheck:baseline
npm --prefix frontend run build:verify
FIRESTORE_EMULATOR_HOST=127.0.0.1:8086 PATH='/private/tmp/reztro-java21-zulu/zulu21.52.203-ca-jre21.0.12.1-macosx_x64/Contents/Home/bin':"$PATH" npm --prefix backend run test:browser
python3 scripts/route-inventory.py --check
git -c core.whitespace=cr-at-eol diff --check
node --check backend/test/frontend-security.test.cjs
```

| Check | Fresh observed result | Evidence |
|---|---|---|
| Backend syntax | PASS, exit0 | Full check script; final changed browser test also parsed/executed |
| Backend baseline | 13/13, exit0 | 2322.885229ms; guards, inert factory and124 registrations |
| Complete emulator | 133/133, exit0 | `/private/tmp/reztro-platform01cb-final-emulator.log`,205750.472236ms;125 preserved +8 grouped01C-B tests |
| Frontend automated tests | 27/27, exit0 | `/private/tmp/reztro-platform01cb-final-frontend.log`;25 preserved +2 transport regressions |
| TypeScript comparison | Exactly37 pre-existing diagnostics, no new diagnostics, exit0 | `/private/tmp/reztro-platform01cb-final-types.log`; raw typecheck is not clean |
| Production builds | All5 entries and local asset references verified, exit0 | `/private/tmp/reztro-platform01cb-final-build.log`,27.67s; existing large-admin-chunk warning remains |
| Actual Chrome, after application fixes | 36/36, exit0 | `/private/tmp/reztro-platform01cb-final-browser-5.log`,125913.062252ms; Chrome150.0.7871.125;35 workflows +parent |
| Final responsive evidence strengthening | 36/36, exit0 | `/private/tmp/reztro-platform01cb-final-browser-6.log`,117908.413994ms; final heading/table/loading synchronization passed at1440/1024/390/430; same application source as run5 |
| HTTP/socket inventories | PASS, exit0 |124 registrations /122 unique /13 dormant;11 incoming commands /24 outgoing event names |
| Whitespace and preservation | PASS | Tracked diff check plus untracked-source whitespace inspection; final snapshot check recorded below |

Inventory changes from accepted01C-A are the nine explicitly listed administrator/audit/capability-consumption routes:115→124 registrations and113→122 unique. Classifications:8 AUTH_ENTRY,80 PROTECTED,30 DEFERRED_DISABLED,3 PUBLIC,1 HEALTH. Socket inventory is unchanged. No unexplained route/event drift was accepted.

The passed Chrome run includes preserved onboarding/approval/owner activation/setup, management access, all revenue ranges, client search/filter/pagination, and restaurant operational/realtime workflows. Added workflows cover feature preview/commit/revoke and deferred-product403; subscription409/review/retry and immutable original booking; suspend/reactivate; private invitation response loss with identical retry command and explicit replacement; intended-user single-use acceptance; capability edits and session invalidation; same-document recovery with cleared URL fragment and exact scope preservation; administrator revocation; audit category filtering/paging/detail; all four viewport widths and dialog keyboard/Escape behavior. Network fault tests execute the real backend before dropping the response; no security response is mocked.

### Final QA closure — 2026-10-23

The interrupted run6 **completed successfully**. Its retained log explicitly records36 tests,36 passed,0 failed/cancelled/skipped,117908.413994ms and script exit0, followed by orderly emulator shutdown. This is recovered executed evidence, not a newly rerun browser suite. The exact `test:browser` command is recorded above. It uses Chrome150.0.7871.125, an isolated browser profile and disposable `demo-reztro-test` Firestore at127.0.0.1:8086. No authentication response is mocked. Run6 includes the final responsive assertions; run5 already covered the same application code. No further application change was necessary.

Responsive measurement now waits for the exact destination heading, its visible table body and the absence of the loading state. All six management destinations (plans, tenant features, subscription, account, settings, audit) passed page-overflow checks at1440,1024,390 and430. Native dialogs passed focus-containment, overflow and Escape checks at every width. Preserved browser coverage also verifies dashboard cards/charts, desktop/mobile navigation, client tables and Add Client layout. Screenshots: `/private/tmp/reztro-platform01cb-settings-{1440,1024,390,430}.png`. These are emulated desktop-Chrome viewports, not physical mobile-device certification.

The completed suite verifies initial invitation capture and recovery navigation in an already loaded portal, prompt removal of sensitive fragments, no persistent credential storage, and successful session invalidation. The retained emulator suite verifies expired/invalid/replayed tokens, transactional consumption and scope preservation. Explicit directory refresh after acceptance/recovery retrieves the authoritative current version before capability editing; stale versions remain rejected. Feature controls have explicit accessible labels, while previews, commits, deferred-feature denials and capability enforcement remain server-authoritative.

Fresh checks executed during this final QA turn:

- `python3 scripts/route-inventory.py --check`: exit0;124 registrations,122 unique,13 dormant,11 commands,24 events; no unexplained drift.
- `git -c core.whitespace=cr-at-eol diff --check`: exit0.
- `node --check backend/test/frontend-security.test.cjs`: exit0.
- Read-only Git working-tree/index inspection and SHA256 comparison with `/private/tmp/reztro-platform01cb-final-before.json`: exactly the four final-continuation files listed above differ; backend implementation/emulator tests and preserved restaurant modules are unchanged. Index remains empty; no Git mutation occurred.

Reused executed evidence: backend syntax passed; backend baseline13/13; complete emulator133/133 exit0; frontend27/27; TypeScript exactly37 known diagnostics with no new errors; all five production builds verified; final Chrome36/36 exit0. Available emulator/frontend/type/build/browser logs were inspected again. The full emulator was intentionally not rerun because its backend implementation, contracts and emulator test files did not change. The only backend-directory change during the final continuation was the separately executed browser harness. The current QA closure modifies **only this acceptance matrix** and creates no files.

Requirement evidence closure: CB-01 and CB-16 use the preserved full regression/build/inventory results and current preservation checks; CB-02–05 use feature/subscription/status emulator and actual-browser workflows; CB-06–10 and CB-15 use the26-case security coverage above; CB-11–13 use administrator, audit filter/pagination/detail and operational-settings browser coverage; CB-14 uses the final four-width synchronized run6; CB-17 is this completed evidence and limitation record. VERIFIED denotes this local phase's implementation and tested acceptance scope, not production deployment approval or completion of all PLATFORM-01C.

Remaining limitations: operator confirmation of exposed Firebase-key revocation/rotation is still required before any production work; production indexes/deployment and operational identity verification are not certified by emulator tests;37 pre-existing TypeScript diagnostics and the legacy large-admin-bundle warning remain; physical devices and non-Chrome browsers were not tested. The previously documented already-admitted legacy-write suspension race remains deferred to01C-C. Private invitation/recovery handoff remains an operator responsibility; collected cash is not inferred from booked subscription value. No POS revenue mixing, restaurant ordering/KDS/billing/payment modification, deferred-feature activation, production access or legacy `backend/test.js` execution occurred in this continuation. Earlier accepted phases and all existing working-tree changes are preserved. Neither01C-C norP0-03C was started.

**PLATFORM-01C-B ACCEPTANCE-READY FOR REVIEW.** Stop for review; production readiness remains blocked as described above.


## PLATFORM-01C-C-A — final SaaS security audit, Batch A (2026-10-23)

Status: VERIFIED for this bounded local audit and correction; ACCEPTANCE-READY FOR REVIEW. Production readiness remains blocked. Accepted prior results (133 emulator,36 Chrome,27 frontend,13 baseline, five builds,37 known TypeScript diagnostics) are historical evidence, not fresh executions. No authorization for01C-C-B orP0-03C.

| Requirement | Status | Evidence / remaining work |
|---|---|---|
| Recover foundation, preserve changes | VERIFIED | Current Git inventory inspected; accepted matrix and architecture/security checkpoints reviewed; no Git mutation |
| Authentication and platform authorization | VERIFIED | Shared security, HTTP policy and administrator lifecycle reviewed; operation-specific receipt mismatch reproduced in service trace; API regression passes in final134/134 run |
| Invitation/recovery and concurrency | VERIFIED | Digest-only random tokens, transaction guards, issuer/target versions and explicit replay receipts inspected; final134/134 real suite passed |
| Tenant isolation | VERIFIED | Onboarding/setup and HTTP/socket scope review; existing synthetic two-tenant regressions passed in final134/134 run |
| Subscription/entitlement integrity | VERIFIED | Original agreement/revision/scheduling and currency-separated reporting reviewed; existing regressions passed in final134/134 run |
| Suspension limitation | VERIFIED | Expanded source map below; existing deterministic admitted-area test passed in final134/134 run |
| Configuration/deployment | VERIFIED | Local isolation, credential loading, HTTPS cookies, rates, retention and logging reviewed; deployment blockers below |
| Verification/documentation | VERIFIED | Exact commands and observed results recorded below |

### Audit findings and disposition

**CCA-01 — Medium, confirmed over-restrictive receipt authorization.** `platform.js:receipt` defaults to `platform.clients.read`. Draft/approval/activation/status and `platform-controls.js:change` already check their own management capability, but implicitly add unrelated read authority. A synthetic service call to tenant status with only `platform.tenants.manage` returns FORBIDDEN403 before entering the transaction. This is an availability/least-privilege contract defect, not a privilege-escalation bypass. New real-API regression covers management-only approval, status, subscription, exceptions, successful same-command recovery and denial after removing the operation capability. Corrected all platform receipt call sites to pass their operation capability explicitly; removed the implicit client-read default. Receipt identity, fingerprints, transactional authority checks and response contracts are unchanged. The pre-fix API run observed403 instead of201; final regression passed (134/134 exit0).

**CCA-02 — High operational residual, suspension is not a universal commit barrier.** Existing deterministic emulator test delays `areas.add` after actual middleware authorization, suspends the tenant, confirms a new request returns401, then releases the admitted write and observes201 plus persisted data. This is prior demonstrated evidence; fresh deterministic reproduction passed in both runs. A second pre-write check alone still races. No claim that suspension cancels already-admitted work.

| Affected path / source | Transaction boundary and status check | Possible consequence / safe disposition |
|---|---|---|
| `server.js` menu/category/area/table creation; staff/profile assignment CRUD; notification read/delete | Direct writes or batches after HTTP `fromRequest` tenant check; no tenant read coupled to commit | Admitted catalog/layout/staff/notification changes may persist after suspension; external uploads may also complete. Per-domain transaction integration is required; do not wrap external uploads in retryable transactions |
| `server.js` order-status, payments, billing configuration and asynchronous KDS callbacks | Legacy updates/batches and callbacks; admission authorization is separate from durable writes | Already-admitted operational/financial changes may finish; do not rewrite KDS/payment/settlement in this audit |
| `table-sessions.js` open/participate/close/rotate/deactivate | Transactions protect table/sitting invariants, but do not read tenant status or fresh identity inside the transaction | Transactional does not imply suspension-safe: admitted session/QR lifecycle changes can still commit. Requires an explicit lifecycle security integration and concurrent tests, not a generic middleware claim |
| `security.js` restaurant provision/disable | Provision reads tenant status transactionally, but actor authority was established outside; disable does not recheck tenant inside | Provision is fenced against tenant suspension but not all actor revocation races; admitted disable can finish. Treat actor-revocation fencing as follow-up hardening, not a newly tested guarantee |
| `ordering.js` order acceptance | `security.revalidate(tx, actor, sitting, table)` reads current identity/tenant/subscription in the same transaction | Protected order admission conflicts/retries against status changes; durable projection recovery after commit is not a new order and must not erase accepted history |
| `platform.js` setup/status; `platform-controls.js`; administrator mutations | Current authority/version/state read in transaction with mutation/audit/receipt | Preserved atomic authority and state checks; preview transactions write nothing |
| `security-realtime.js` | Rechecks per command and protected delivery; idle recheck15s; no universal business commit fence | Suspended recipients denied on recheck; already delivered bytes cannot be recalled |

The safe current mitigation is fail-closed new request/event authorization plus accurate operational disclosure. Removing the residual across all paths requires separately tested domain boundaries, including forbidden KDS/payment/lifecycle changes. No broad write-wrapper or rollback of accepted records is introduced.

**CCA-03 — Critical deployment blocker, exposed credential.** Operator-confirmed revocation/rotation remains mandatory. This audit neither reads nor uses the key and cannot certify production readiness. Do not deploy using it.

**CCA-04 — Deployment limitations, not newly reproduced exploits.** Local/test guards require explicit demo project/loopback and reject credential environment variables; cloud mode requires explicit credentials and HTTPS origins. Secure HttpOnly SameSite=Strict __Host cookies apply outside local mode. Real proxy/TLS/IAM/index deployment remains unverified. Firestore client rules deny all access; Admin SDK security relies on server policy/IAM. Rate limits are Firestore-backed with bounded concurrent password hashing, but reverse-proxy IP policy/load resilience needs deployment testing. Session/token expiry is enforced independently of cleanup; define TTL for disposable expired records separately from audit/command retention. Do not prune receipts before the supported retry window or TTL audit history. Legacy server handlers log raw caught SDK/provider errors; response sanitization does not prove all provider logs secret-free. Provider error redaction and controlled log access require separate review; no live provider error was triggered.

### CCA verification record

Existing `platform.test.cjs` fixture/harness was extended instead of adding another test module. No new source module, dependency or UI abstraction was created. This batch changes only `backend/platform.js`, `backend/platform-controls.js`, `backend/test/platform.test.cjs` and this matrix.

Inspected source/contracts: `backend/security.js`, `security-policy.js`, `security-realtime.js`, `platform.js`, `platform-administrators.js`, `platform-controls.js`, `platform-configuration.js`, `platform-reporting.js`, `table-sessions.js`; order transaction/revalidation references in `ordering.js`; relevant HTTP registrations/legacy mutation handlers in `server.js`; `config/runtime.js`; `scripts/provision-account.cjs`, `run-tests.cjs`, `run-emulator.cjs`, `emulator-child.cjs`; `test/platform.test.cjs`; `frontend/src/pages/platform/PlatformApp.tsx` identity-link capture and `PlatformManagement.tsx` control callers; `firebase.json`, `firestore.rules`, `firestore.indexes.json`; current platform/P0-02/P0-03 matrices and relevant security checkpoints in context/architecture/roadmap/test strategy/guardrails. Existing ignore behavior was checked by filename only for both real.env files and the Firebase service-account path; all ignored. No credential contents were opened.

Commands executed from repository root:

```bash
npm --prefix backend run check:syntax
npm --prefix backend test
FIRESTORE_EMULATOR_HOST=127.0.0.1:8086 PATH='/private/tmp/reztro-java21-zulu/zulu21.52.203-ca-jre21.0.12.1-macosx_x64/Contents/Home/bin':"$PATH" npm --prefix backend run test:emulator
python3 scripts/route-inventory.py --check
node --check backend/test/platform.test.cjs
git -c core.whitespace=cr-at-eol diff --check
git check-ignore backend/.env frontend/.env backend/firebase-service-account.json
```

Initial sandbox emulator launch could not bind loopback (EPERM on8086 and auxiliary ports); this was not a demonstrated occupied-port conflict. Read-only lsof found no listener. Approved local-listener execution ran the actual emulator with demo-reztro-test; no unknown process was killed. Pre-fix real suite:134 total,132 passed,2 failed (new regression and its parent), exit1,215019.613769ms, `/private/tmp/reztro-01cca-before.log`. The failing assertion was403 versus201 for operation-only approval. Existing security/tenant/suspension/admin tests passed in that run. Post-fix complete suite: **134/134 passed,0 failed/cancelled/skipped, exit0**,223590.008154ms, `/private/tmp/reztro-01cca-after.log`. Both the launcher exit status and successful child status were observed, followed by orderly emulator shutdown.

Fresh backend syntax passed. Fresh baseline13/13 exit0 (`/private/tmp/reztro-01cca-baseline.log`,1286.211631ms). HTTP/socket inventory passed unchanged124 registrations/122 unique/13 dormant and11 commands/24 events. Index JSON parsed successfully with7 definitions; this is not a production index deployment test. Whitespace and new test syntax passed. No frontend behavior/build inputs changed, so accepted27 frontend/36 Chrome/five builds/type37 evidence is reused as historical only; expensive frontend/browser suites were not rerun.

### CCA final disposition

The final suite preserves all133 predecessor tests and adds one grouped operation-capability regression. It exercises real HTTP authorization: narrowly assigned client-management can create/approve/issue activation; tenant/subscription/entitlement grants can execute and replay their own commands without client-read access; removing the operation grant denies replay; unrelated client-list access remains403. No new capabilities are assigned automatically and legacy administrators retain their exact previous grants. Existing cross-realm and two-tenant tests, permanent-ID/owner setup, expiry/replay/revocation, concurrent final-admin protection, audit rollback, subscription schedules/currencies/immutable bookings, guest/session/HTTP/socket isolation all passed.

CCA-01 is fixed and verified. CCA-02 remains an explicitly mapped residual under the brief's permission to document domain-architecture risks rather than rewrite accepted ordering/billing/settlement. The additional transactional lifecycle and restaurant actor-revocation gaps are source-traced risks, not claimed newly reproduced races; only the area interleaving was deterministically reproduced. Address per-domain authorization/tenant reads coupled to commits in a separately reviewed follow-up, with synthetic suspend/revoke versus commit tests. This batch neither cancels already-admitted writes nor claims an exhaustive vulnerability-free system. CCA-03 remains a production blocker. CCA-04 remains deployment/operational work, including legacy raw-error logging review. None of these residuals was hidden by a passing build.

Final changed-file inventory: `backend/platform.js` (explicit receipt capabilities, no implicit unrelated default); `backend/platform-controls.js` (pass existing operation capability to receipt); `backend/test/platform.test.cjs` (one real API regression using existing fixtures); `PLATFORM_01_ACCEPTANCE_MATRIX.md` (this audit). No new files. Existing validations, receipt identity, data schemas, authority revalidation, transaction audit, financial calculations and frontend behavior are preserved. No restaurant source, KDS, billing, settlement or payment logic was edited. Existing Git changes were preserved without staging/committing/reset/clean. No production/provider access or exposed credential use occurred; `backend/test.js` was not executed. Neither01C-C-B norP0-03C began. Whole PLATFORM-01 is not marked complete.

**PLATFORM-01C-C-A ACCEPTANCE-READY FOR REVIEW.** Stop for review; this is not production deployment approval.

## PLATFORM-01C-C-B1 — Tenant Suspension Hardening

### B1-A area creation checkpoint — 2026-10-23

Scope narrowed by the owner to the confirmed area-write race only. **Overall B1 is NOT acceptance-ready; lifecycle and other legacy paths remain pending.** Earlier01C-C-A134/134 and other accepted results remain historical, not rerun evidence.

| Requirement | Status | Evidence |
|---|---|---|
| Recover/reproduce area race | VERIFIED | Pre-fix focused platform run45/45 exit0,89380.45307ms, `/private/tmp/reztro-b1-before.log`; its deterministic race intentionally demonstrates the defect |
| Atomic area creation and current authority | VERIFIED | `POST /api/areas/:restId`, shared security revalidation and capability check inside the same Firestore transaction as create |
| Delayed admission, retry, revocation, isolation/reactivation | VERIFIED | New focused area suite; final execution recorded below |
| Lifecycle hardening | PENDING | Prepared regression in platform.test.cjs preserved; no lifecycle implementation changed or passing result claimed |
| Other legacy mutations | PENDING | Existing CCA residual map remains; area deletion/catalog/staff/assignment/notification, legacy financial/KDS writes are not fixed by this checkpoint |

**Before:** Middleware authenticates/authorizes the owner and reads active tenant status. The handler later calls `areas.add` independently. The original test blocked that add, suspended the tenant through the real platform API, verified a new request401, then released the old add and observed201 plus one persisted area.

**Root cause/correction:** The authoritative tenant read was not part of the write's transaction. The handler now allocates one document reference outside the retry callback and calls existing `security.revalidate(tx, req.principal)` inside `db.runTransaction`. This checks current session expiration/revocation, identity/membership versions, owned profile and authoritative `restaurantTenants`/subscription state. It then checks current `layout.manage` and matching server-derived tenant before `tx.create`. All reads precede writes. No duplicate status flag, new authority store, pricing logic or lifecycle transition was added. Errors go to the existing sanitized error handler, preserving401/403 instead of flattening commit-time security denial into500. The existing201 response and `layout_updated` emission remain after successful commit only.

**Guarantee:** A successful area-create commit is serialized against suspension updates to the same tenant document. If suspension commits first, the transaction's current read/retry denies the write. If the area transaction has already acquired the relevant read lock and commits first, suspension can wait and acknowledge afterward; that prior committed area remains valid. This is not cancellation of every in-flight request or rollback of external effects. No write is undone merely because its HTTP response arrives late. Existing legacy-unmanaged tenant compatibility is preserved by reusing the same security helper.

**Focused verification:** `backend/test/area-suspension.test.cjs` is a new independent fixture because the existing platform parent depends on lengthy onboarding/subscription setup. It reuses the real application factory, runtime guards, security service and emulator launchers, not mocked authorization. The prepared original platform reproduction is updated to assert rejection/zero persistence with the new transaction boundary; its updated parent and the pending lifecycle regression are not claimed executed in this area-only checkpoint. The `--area` selector runs only the isolated new file; default full emulator selection includes it. Existing `--platform` selector from the preceding B1 work remains. No failing lifecycle assertion was removed or weakened.

The seven focused scenarios (plus parent) assert:

1. Active area creation201 and persistence before suspension.
2. Admitted request paused before transactional authority reads; suspension acknowledged; resumed request401 and zero writes.
3. Actual SDK retry after test-injected gRPC ABORTED10 following guarded reads and buffered create; second attempt rechecks suspension and persists nothing. The injected abort is retry-path evidence, not represented as a naturally occurring conflict.
4. Real concurrent suspension while the area transaction holds tenant reads; permitted serial outcomes only. When creation succeeds, Firestore area creation timestamp must precede/equal tenant suspension commit timestamp. A new subsequent request is denied with zero persistence.
5. Suspended tenant A denied while active managed tenant B persists normally; owner cannot use the platform API to reactivate itself.
6. Authorized platform reactivation restores201; foreign tenant claims remain403 with no foreign write.
7. A previously authenticated owner revoked while the area transaction is paused cannot commit;401 and zero persistence.

Barriers explicitly coordinate operations without sleep-based race timing. Test-only synthetic identities/data are used. Cleanup removes its synthetic platform identity and restores its added IP quota usage so a later first-admin-bootstrap suite is not polluted.

Commands:

```bash
# Prior B1 reproduction, before implementation:
FIRESTORE_EMULATOR_HOST=127.0.0.1:8086 PATH='/private/tmp/reztro-java21-zulu/zulu21.52.203-ca-jre21.0.12.1-macosx_x64/Contents/Home/bin':"$PATH" npm --prefix backend run test:emulator -- --platform
# Focused area verification:
FIRESTORE_EMULATOR_HOST=127.0.0.1:8086 PATH='/private/tmp/reztro-java21-zulu/zulu21.52.203-ca-jre21.0.12.1-macosx_x64/Contents/Home/bin':"$PATH" npm --prefix backend run test:emulator -- --area
npm --prefix backend run check:syntax
python3 scripts/route-inventory.py --check
git -c core.whitespace=cr-at-eol diff --check
```

All integration runs use `demo-reztro-test`, actual Firestore on127.0.0.1:8086 and loopback HTTP, with guarded credentials/network and approved local-listener execution. Preliminary focused runs passed7/7, then8/8 after adding concurrency, then8/8 after adding commit timestamps. Final fixture cleanup was followed by another focused execution; its actual final status is recorded below. No full backend, frontend, build or Chrome rerun was performed in this narrowed checkpoint. Syntax and inventory checks are inexpensive scope checks, not substitutes for emulator tests.

Changed files for this continued checkpoint: `backend/server.js`; new `backend/test/area-suspension.test.cjs`; `backend/test/platform.test.cjs` (updated area assertion and preserved previously prepared lifecycle test); `backend/scripts/run-emulator.cjs`; `backend/scripts/run-tests.cjs`; `docs/route-event-inventory.json`; `P0_ROUTE_EVENT_INVENTORY.md`; this matrix. Inventory comparison removed only `line` keys and asserted all other JSON data identical before regenerating.124 registrations/122 unique/13 dormant and11 commands/24 events are unchanged. Server CRLF formatting is preserved. No new application helper/module was needed; the sole new file isolates focused tests.

Remaining risks: area deletion is not included; lifecycle transactions and the other CCA legacy mutation paths still require their own authorization-at-commit remediation. The prepared lifecycle regression is not confirmed passing and full B1 must not be accepted. No KDS/ordering/billing/payment implementation changed. Exposed Firebase-key revocation/rotation confirmation and deployment validation still block production readiness. No key was loaded, production accessed, legacy backend/test.js executed or Git state reset/cleaned/staged/committed. Earlier application changes remain in place. No B1-B/B2/P0-03C work began.

**Final observed result:** focused area suite **8/8 passed,0 failed/cancelled/skipped, exit0**,9849.693703ms (`/private/tmp/reztro-b1-area-verified.log`). Child success and launcher exit0 were both observed. Backend syntax passed, inventory passed unchanged, and CRLF-aware whitespace check passed. These results cover the final area handler and isolated fixture; they do not certify the pending lifecycle work or overall B1.

**B1 AREA FIX VERIFIED — LIFECYCLE PENDING**

### B1-B lifecycle transaction hardening — 2026-10-23

Status: VERIFIED for the lifecycle checkpoint; final combined targeted run112/112 passed, exit0. This continues the area checkpoint; it does not accept overall B1 or authorize B1-C/B2/P0-03C.

**Recovery/reproduction:** Current lifecycle service and all factory callers were inspected, along with `security.tenantState`, `security.revalidate`, lifecycle HTTP handlers, internal close/expiry callers, realtime command/delivery guards, the prepared platform regression, area tests, launchers and generated inventories. No partial lifecycle fix existed. The prepared real-emulator platform run failed46 total/44 passed/2 failed (regression and parent), exit1,84415.839507ms (`/private/tmp/reztro-b1b-before.log`): an admitted `open` completed after suspension instead of returning TENANT_UNAVAILABLE. The callback had no tenant/status or fresh identity read. Existing table ownership/pointer checks did not establish current tenant authority.

**Implementation:** `createTableSessions` now requires the existing restaurant security service. A private helper in that same module reuses its transaction-aware methods; no new module, duplicate suspension flag, cached authority or data schema was introduced. Actor-driven operations revalidate current session, expiry/revocation, user/membership versions and profile/tenant binding; required capabilities come from the fresh principal. Actorless internal operations use the same authoritative tenant-status reader. All reads occur before the protected writes on every callback attempt, including receipt/no-op paths.

| Lifecycle operation | Transactional guard | Preserved behavior |
|---|---|---|
| Staff open/adopt/replay | Fresh identity, matching tenant and order.create | Existing sitting/pointer and receipt semantics |
| QR open/adopt/replay | Active authoritative tenant and QR feature eligibility, then existing owned-table/QR check | Guest bootstrapping does not require a preexisting session; guest capability issuance already independently checks tenant transactionally |
| Participate | Owned active sitting/table plus fresh actor and order.create | Participant identity, host choice, limits and retries |
| Ordinary/forced close | Fresh actor with session.close, or tenant check for trusted internal close | Existing unpaid/terminal/audit rules; forced close still needs reason |
| Idle expiry | Authoritative active tenant in close transaction | Empty-only eligibility unchanged; worker skips TENANT_UNAVAILABLE candidates so one suspended tenant does not block other candidates |
| QR rotation | Fresh identity, layout.manage and session.close | Existing token generation outside retry callback, command receipts and coupled closure/audit |
| Table deactivation | Fresh identity and layout.manage | Existing unpaid-history checks and tombstone behavior |
| Internal legacy recordOrder helper | Active authoritative tenant inside write transaction | Existing trusted internal payload and sitting predicates; no price/calculation changes; normal ordering service keeps its own stronger actor/assignment transaction checks |

`activeInTransaction` remains a read-only predicate used by ordering, whose enclosing acceptance transaction already performs security revalidation. Internal expiry/legacy close have no browser actor to revalidate; they are not public authentication bypass endpoints. Actorless recordOrder is an internal helper, not a mounted HTTP handler. Previously completed payment/provider effects are not rolled back if a later internal lifecycle close is denied.

**Precise guarantee:** Lifecycle mutations read the same restaurantTenants document that platform suspension updates. A suspension-first serialized transaction or retry rejects persistence. A lifecycle transaction that holds its read lock may commit first, with suspension acknowledging afterward; that earlier commit remains valid. This is not universal cancellation or a guarantee about other legacy business writes. Events remain after the awaited successful lifecycle result; a rejected transaction creates no lifecycle audit/receipt or success result. Existing realtime delivery independently rechecks current recipients.

**Tests:** The prepared platform regression now exercises staff/QR open, participate, close, force-close, expiry, rotate, deactivate, legacy recordOrder and an injected ABORTED retry. It checks unchanged table/sitting documents, zero orders and unchanged audit/receipt counts after suspension-first rejection; second-tenant operation, foreign-tenant denial, platform-only reactivation and successful post-reactivation open. It also checks revoked/expired sessions, disabled membership and a current role lacking session.close. Test fixtures now use actual server principals rather than the intentionally redacted public session projection for direct service calls. The existing lifecycle suite adds an actual overlapping close/suspension test with persisted commit timestamps and a denied subsequent call.

Initial post-fix focused execution:46 total/44 passed/2 failed, exit1,86302.132115ms (`/private/tmp/reztro-b1b-focused.log`). Lifecycle suspension scenarios passed, but new restaurant-session assertions had accidentally been inserted in an unrelated platform test, producing ReferenceError: lifecycle is not defined. The assertions were moved into the correct existing lifecycle fixture without weakening them. This run is not counted as a passing suite. The final combined selector includes area, platform, session-lifecycle, ordering compatibility and socket-security files, sequentially on one disposable emulator; no frontend or whole-emulator rerun is claimed.

Commands (project root):

```bash
FIRESTORE_EMULATOR_HOST=127.0.0.1:8086 PATH='/private/tmp/reztro-java21-zulu/zulu21.52.203-ca-jre21.0.12.1-macosx_x64/Contents/Home/bin':"$PATH" npm --prefix backend run test:emulator -- --platform
FIRESTORE_EMULATOR_HOST=127.0.0.1:8086 PATH='/private/tmp/reztro-java21-zulu/zulu21.52.203-ca-jre21.0.12.1-macosx_x64/Contents/Home/bin':"$PATH" npm --prefix backend run test:emulator -- --lifecycle
npm --prefix backend run check:syntax
npm --prefix backend test
python3 scripts/route-inventory.py --check
git -c core.whitespace=cr-at-eol diff --check
```

Fresh syntax passed; baseline13/13 exit0,1589.808144ms; inventories passed124 registrations/122 unique/13 dormant and11 commands/24 events; whitespace passed. Production configuration was not loaded. The existing safety checks apply unchanged to both new focused selectors: explicit disposable project, loopback emulator, credential rejection, isolated CLI configuration and network guard. Generated inventory files need no update in B1-B: only same-line factory injection/worker handling changed in server.js. B1-A's handler is unchanged.

B1-B changed files: `backend/table-sessions.js`, `backend/server.js`, `backend/test/platform.test.cjs`, `backend/test/session-lifecycle.test.cjs`, `backend/test/ordering.test.cjs` (dependency injection only), `backend/scripts/run-emulator.cjs`, `backend/scripts/run-tests.cjs`, this matrix. No new files. No changes to security.js, ordering implementation, KDS business transitions, restaurant prices, billing/payment/settlement logic, frontend or production settings. Existing uncommitted work is preserved; no Git reset/clean/stage/commit.

Remaining review items: area deletion, order-status writes, payment-related writes, external uploads and other legacy nontransactional mutations require separate commit-boundary assessment. These are not automatically confirmed vulnerabilities or claimed fixed by this lifecycle checkpoint. Previous CCA source-traced risks remain review leads, distinct from the reproduced area/lifecycle defects. Whole B1 acceptance remains withheld. Exposed Firebase credential revocation/rotation confirmation and production deployment validation remain required; no exposed key was read/used and no production or legacy backend/test.js execution occurred. Stop before B1-C.

**B1-B final executed evidence:** `--lifecycle` completed **112/112 passed,0 failed/cancelled/skipped, exit0**,189723.285096ms (`/private/tmp/reztro-b1b-final.log`). Child success and launcher exit0 were observed, followed by orderly emulator shutdown. Breakdown including each parent: area8/8, ordering19/19, platform46/46, sitting lifecycle23/23, Socket.IO16/16. The final source includes the corrected expiry/role/membership assertions and concurrent commit-timestamp test. The10-operation suspension matrix, real concurrent lifecycle commit ordering, actual ABORTED retry, persisted state/audit/receipt invariants and all preserved targeted workflows passed. Existing socket tests cover authorized closure/receipt delivery and rejected command/non-delivery boundaries; inspection confirms lifecycle handlers emit only after awaited successful results, not from retry callbacks.

Baseline13/13, syntax, inventory and final tracked/untracked whitespace checks passed. No frontend/build/browser or complete emulator-suite rerun is claimed. Earlier accepted results remain preserved as historical evidence. No lifecycle business-state transitions, pricing or financial policies were changed. Authoritative read dependencies—not an additional timer/cache/flag—provide the new guarantee. Suspension/revocation errors remain sanitized through existing HTTP boundaries.

**B1 LIFECYCLE FIX VERIFIED — REMAINING WRITES PENDING**

## PLATFORM-01C-C-B1-C — Consolidated Remaining Write-Path Audit

Date: 2026-10-24. Status: AUDIT COMPLETE; REMEDIATION REVIEW REQUIRED. This supersedes the interrupted, preliminary B1-C-A inspection only. It does **not** accept overall B1 or PLATFORM-01, and implements no security remediation. The earlier 134/134 CCA,8/8 B1-A and112/112 B1-B evidence above remains historical and unchanged.

### Scope, authority and evidence conventions

Inspected **40 operation groups** below. CRUD methods have separate rows; lifecycle, authentication aliases, platform controls and unreachable deferred handlers are explicitly grouped. This count is a bounded audit inventory, not the full124 HTTP registrations. All four priority categories were source-traced and exercised at selected boundaries. Unreproduced candidates remain unverified.

Production files inspected: `backend/server.js` (listed handlers, their callers, timers and emissions), `backend/security-policy.js` (registration, guard, validation, resource ownership and projection), `backend/security.js` (tenantState, authentication, revalidate, issuance, provisioning, disable/logout), `backend/security-realtime.js` (command authorization and delivery), `backend/table-sessions.js` (accepted lifecycle guard and callers), `backend/ordering.js` (create/dispatch/drain), `backend/notificationEngine.js`, `backend/platform.js` (status, activation and setup), `backend/platform-configuration.js` (disabled feature registry). No credential/environment file was read. Test/harness inspection: `backend/test/area-suspension.test.cjs`, `backend/test/platform.test.cjs`, `backend/test/session-lifecycle.test.cjs`, `backend/test/ordering.test.cjs`, `backend/test/security.test.cjs`, `backend/test/socket-security.test.cjs`, `backend/test/network-guard.cjs`, `backend/scripts/run-tests.cjs`, `backend/scripts/run-emulator.cjs`, `backend/scripts/emulator-child.cjs`, `backend/scripts/check-syntax.cjs`, `backend/package.json`. Existing acceptance evidence and route inventory were inspected.

Relevant UI callers/consumers traced without edits: `frontend/src/pages/admin/sub-pages/TableManagement/TableManagement.tsx`, `MenuManagement/MenuManagement.tsx`, `OrdersManagement/OrdersManagement.tsx`, `BillingAndTax/InvoiceDetailsTab.tsx` under the same sub-pages directory; `frontend/src/pages/kitchen/KitchenApp.tsx`, `frontend/src/pages/menu/PaymentModal.tsx`, `frontend/src/pages/staff-dashboard/StaffApp.tsx`. Kitchen status/readiness, catalog uploads, layout invalidations and receipt handling retain existing contracts. Staff drawer checkout remains gated pending P0-05; its retained source is not proof that the underlying authorized payment API/socket command is disabled.

**H boundary:** actual restaurant cookie/guest session, expiry/revocation, membership/profile and authoritative `restaurantTenants/{restaurantId}` active-state validation in `security.fromRequest`; mutation Origin/CSRF, server capability, tenant claims, owned documents and assigned-table scope in HTTP policy. Tenant identity comes from that principal; path/body IDs must match. H is preflight, not a commit fence. **S boundary:** real Socket.IO session/Origin/CSRF handshake plus fresh authority and owned-resource checks on each command; the handler receives normalized tenant/resource data. Outgoing delivery independently reauthenticates recipients and scopes resources. Neither H nor S alone makes a later write transactional.

**T boundary:** authoritative tenant status participates in the same transaction as protected writes, normally via `security.revalidate(tx, actor)`; retries reread it. Platform suspension updates that same tenant document transactionally with current platform authority, version, audit and command receipt. A previously committed write may legitimately precede suspension acknowledgement. The tests below deliberately pause **before** the legacy SDK write, suspend through the real platform API, then release; they do not infer concurrency from wall-clock sleeps.

### Consolidated write-path matrix

Classification abbreviations below are exact categories: **CONFIRMED VULNERABILITY**, **LIKELY RISK — UNVERIFIED**, **PROTECTED**, **POLICY DECISION REQUIRED**, **OUT OF SCOPE**. “Historical tests” means preserved evidence, not a rerun here. Unless specified, server.js contains the handler and H supplies the tenant/status check.

| # | Operation / source handler | Actor and final persistence boundary | Classification / evidence / next test |
|---|---|---|---|
| 01 | POST `/api/areas/:restId` | layout.manage; T revalidates current actor/capability/tenant then tx.create | **PROTECTED**: unchanged B1-A8/8; keep its admitted/retry/commit-order tests. |
| 02 | DELETE `/api/areas/:restId/:areaId` | layout.manage + owned area; direct areas.doc.delete after H; layout_updated afterward | **CONFIRMED VULNERABILITY**, medium: reproduction R1, deletion after suspension, HTTP200. Fence owned-area deletion and current authority in one transaction; low complexity. |
| 03 | POST `/api/orders` → ordering.create | order.create, owned sitting/catalog and assignment; T commits order/receipt/audit/notification/outbox | **PROTECTED** for new accepted-order commit: source T and historical ordering19/19 within B1-B112. Revocation/assignment/lifecycle concurrency covered; no new dedicated order-vs-suspension test claimed. |
| 04 | PATCH `/api/orders/:id/status` | kitchen.update for preparation; payment.settle for Paid and already-terminal records; owned order H; direct order.update, events, optional later close | **CONFIRMED VULNERABILITY**, high for manual preparation write: R2 persisted In-Progress after suspension. Paid branch is additionally **POLICY DECISION REQUIRED**. Transactionally revalidate actor, order tenant/scope and required capability before update; retain existing transitions. Medium complexity; test revoked actor and retry too. |
| 05 | Socket `item_ready`, server.js | S kitchen.update + owned order/item; get then direct readyItemNames update; item_ready after write | **LIKELY RISK — UNVERIFIED**, high: stale admitted command can outlive S. Historical socket16/16 verifies ordinary readiness/tenant scopes, not this commit race. Add SDK-update barrier with actual socket and fresh actor at commit. |
| 06 | POST-order30s auto-move callback, server.js | Trusted callback retains order ID/tenant; get New then direct In-Progress/prepTime update; no tenant read | **POLICY DECISION REQUIRED**: decide whether already-accepted kitchen work continues under suspension. Also source-level read/update race, not newly reproduced. Test controlled callback execution; no KDS rewrite authorized. |
| 07 | Socket `staff_confirm_payment`, server.js | S payment.settle, owned single sitting/table/orders; payments.add then individual order.update, optional loyalty, lifecycle close | **POLICY DECISION REQUIRED**, high consistency risk: same split boundary as HTTP but socket race not reproduced. Historical authorized settlement/delivery exists. Decide settlement obligations before fencing; test partial writes, retry and final notifications. |
| 08 | POST `/api/payments/:restaurantId` | H payment.settle (+billing.manage for discount), owned matching bill/orders; payments.add then each Paid update then notification and T close | **POLICY DECISION REQUIRED**, high: R3 confirms1 payment +Paid order persist after suspension, active sitting, HTTP500. No idempotent receipt or encompassing transaction. Partial failure is confirmed; whether recording an admitted settlement should be forbidden is not decided by this audit. |
| 09 | PUT `/api/billing-config/:restId` | H billing.manage; whitelisted billingConfig.doc.set(merge), no T | **LIKELY RISK — UNVERIFIED**, high configuration sensitivity. This is new configuration, not proof of a refund obligation. Test direct-set barrier; future guard must not alter financial formulas. |
| 10 | POST `/api/upload/image/:restId` | H catalog.manage before multer; byte/type validation; Cloudinary upload then URL response; no DB write | **POLICY DECISION REQUIRED** for already-started external completion; R4 demonstrates stale completion using a fake only. Provider cancellation/cleanup guarantees unverified. Do not claim Firestore can roll back an upload. |
| 11 | POST `/api/menu/:restId` | H catalog.manage; optional image/model upload followed by direct menuItems.add | **CONFIRMED VULNERABILITY**, medium: R5 uploaded synthetic asset while active, then new menu metadata committed after acknowledged suspension, HTTP201. Fence metadata transaction; separately authorize/reserve external work and define orphan compensation. Medium complexity plus external policy. |
| 12 | PUT `/api/menu/:restId/:itemId` | H catalog.manage + owned item/category; optional uploads, direct item.update; menu_updated | **LIKELY RISK — UNVERIFIED**, medium: same metadata boundary, but PUT not exercised. Test both no-upload and completed-upload barriers; retain recipes/price data unchanged. |
| 13 | DELETE `/api/menu/:restId/:itemId` | H catalog.manage + owned item; direct delete | **LIKELY RISK — UNVERIFIED**, medium; direct-delete barrier, scoped transaction proposed. |
| 14 | POST `/api/categories/:restId` | H catalog.manage; direct categories.add | **LIKELY RISK — UNVERIFIED**, medium; pause add, inspect tenant A/B. |
| 15 | PUT `/api/categories/:restId/:categoryId` | H catalog.manage + owned category; direct update | **LIKELY RISK — UNVERIFIED**, medium; pause update. |
| 16 | DELETE `/api/categories/:restId/:categoryId` | H catalog.manage + owned category; direct delete | **LIKELY RISK — UNVERIFIED**, medium; pause delete. |
| 17 | POST `/api/tables/:restId` | H layout.manage; direct tables.add incl QR token | **LIKELY RISK — UNVERIFIED**, medium; pause creation and inspect no unauthorized table/QR. |
| 18 | GET `/api/tables/all/:restId`, optional QR backfill | H order.read; writes only with layout.manage +valid CSRF header; missing-token rows direct update | **LIKELY RISK — UNVERIFIED**, medium when backfill enabled. Ordinary read-only request has no write. Test both modes and stale backfill; do not infer all GETs mutate. |
| 19 | table-sessions.js open/participate/close/force/expire/rotate/deactivate/legacy recordOrder; HTTP lifecycle routes and idle worker | Fresh actor + current required capability or trusted internal tenant check inside T; table/session/audit/receipt writes atomic | **PROTECTED** for accepted B1-B guarantee;112/112 historical. Suspended expiry skips candidate; events after success. Payment writes occurring before close are not rolled back. Internal recordOrder has no mounted direct endpoint. |
| 20 | POST `/api/staff/:restId` | H staff.manage; tenant overwritten from principal; direct staff.add | **LIKELY RISK — UNVERIFIED**, medium; barrier before add. Display profile is not an auth membership. |
| 21 | PUT `/api/staff/:id` | H staff.manage + owned profile, allowlisted fields; direct update | **LIKELY RISK — UNVERIFIED**, medium; barrier and revocation tests. Role display fields still cannot grant server authority. |
| 22 | DELETE `/api/staff/:id` | H staff.manage + owned profile; staff_updated attempted before direct delete | **LIKELY RISK — UNVERIFIED**, medium; test suspension and injected delete failure. Pre-persistence invalidation can mislead/refetch stale state; no failed-delete event-delivery reproduction claimed. |
| 23 | POST `/api/staff-assignments/:restId` | H assignment.manage + owned staff and matching tenant; direct add; event afterward | **LIKELY RISK — UNVERIFIED**, high service-scope sensitivity; transactionally validate referenced staff/tenant and current manager; pause add. |
| 24 | PUT `/api/staff-assignments/:id` | H assignment.manage + owned assignment/staff; direct update then event | **LIKELY RISK — UNVERIFIED**, high; current-scope/revocation and update barrier needed. |
| 25 | DELETE `/api/staff-assignments/:id` | H assignment.manage + owned assignment; staff_updated before delete | **LIKELY RISK — UNVERIFIED**, medium; denial/DB-failure event ordering not confirmed by new tests. |
| 26 | PUT `/api/notifications/:id/read` → notificationEngine.markAsRead | H notification.manage + owned notification; direct update | **LIKELY RISK — UNVERIFIED**, low; test admitted metadata write. |
| 27 | PUT `/api/notifications/:restId/mark-all-read` → markAllAsRead | H notification.manage; tenant query then batch.update/commit without tenant read conflict | **LIKELY RISK — UNVERIFIED**, low; a batch is atomic for its writes but not authority; pause commit and test large batches separately. |
| 28 | DELETE `/api/notifications/:id` → deleteNotification | H notification.manage + owned notification; direct delete | **LIKELY RISK — UNVERIFIED**, low; direct-delete barrier. |
| 29 | notificationEngine.createNotification, payment callback | Trusted caller tenant, no actor; direct add then new_notification through secure delivery | **POLICY DECISION REQUIRED**: an operational record of a real accepted/partially completed event may need retention. Payment notification is fire-and-forget; no new exact completion-race test. Order-created notification instead participates in row03 T. |
| 30 | ordering.dispatch/drain; orderProjectionTask | Internal durable order intent; transactions lease/attempt/sent state, not tenant status; secure emission facade | **POLICY DECISION REQUIRED**: recovery bookkeeping for previously accepted work is not automatically forbidden. Per-recipient rejection is distinct from outbox dispatch completion; historical delivery/retry test retained. Decide whether suspended projection stays pending before changing semantics. |
| 31 | POST `/api/auth/accounts` → security.provision | H access.manage; target tenant bound to actor; T reads tenant/profile/user/membership before credential/membership writes and audit | **PROTECTED** against tenant-suspension commit race by tenant read; **LIKELY RISK — UNVERIFIED** for actor revocation/capability change after preflight (actor not revalidated inside T). Historical provisioning tests do not establish that race. Add authority-revocation barrier before broad changes. |
| 32 | POST `/api/auth/accounts/:userId/disable` → security.disable | H access.manage; transaction owns target membership but no current actor/tenant read | **POLICY DECISION REQUIRED** for security-reducing disable while suspended; **LIKELY RISK — UNVERIFIED** for stale/revoked operator. Never conflate allowing emergency revocation with allowing arbitrary stale authority. |
| 33 | PUT `/api/admin/profile/:restaurantId` | H admin, selected own profile; T revalidates actor/tenant then profile/optional tenant-name update | **PROTECTED** for tenant read-conflict boundary (source + historical platform regressions), not a new dedicated race test. Current capability downgrade check merits separate review: T does not explicitly repeat requireCapability(admin). |
| 34 | POST `/api/admin/setup` → platform.setup | Owner H; T restaurant revalidate, owned tenant.ownerUserId/admin, profile+setup+audit | **PROTECTED** for suspension; historical01B setup tests and source T. No new setup-race execution claimed. |
| 35 | POST `/api/auth/activate-owner` → platform.activate | Origin/rate +digest-only expiring single-use token; T active tenant, owner/member/user checks before enabling account and token/audit writes | **PROTECTED** for suspension; historical activation regressions, source shared tenant read. No plaintext credential inspected. |
| 36 | Guest capability issuance → security.issueGuest after QR open | Valid QR +owned active table/sitting; T active tenant and qrOrdering before capability create/replay | **PROTECTED**: source T and historical guest/lifecycle coverage. Does not relax final-closed-session receipt rules. |
| 37 | Restaurant login aliases → security.login | Password, Origin/rate, current user/member; T active tenant before auth session and audit creation | **PROTECTED** for suspension; retained unsafe legacy login bodies are intercepted by policy and are not reachable writers. Historical security tests. |
| 38 | Logout/logout-all → security.logout | H current identity+CSRF; transaction revokes session or advances user version, audit; no tenant read in commit | **POLICY DECISION REQUIRED**: security-reducing revocation may reasonably continue, not an unauthorized business write. New requests currently fail if tenant already suspended. No policy change proposed automatically. |
| 39 | Platform suspension/reactivation and platform control commands | Separate platform session/capability; platform transaction revalidates authority/version/audit/receipt | **OUT OF SCOPE** for restaurant-actor suspension prohibition: authorized platform must manage suspended tenants. Real status API was exercised in every reproduction; prior control regressions preserved. |
| 40 | Deferred inventory/loyalty/promotions/reservations/helpers, legacy redemption batch and intercepted legacy auth bodies | HTTP deferred gates; disabled socket helper commands; FEATURES false on downstream hooks/reminder scheduling; current order validator rejects nonzero redemption | **OUT OF SCOPE** as unreachable under current configuration, not certified safe for later activation. No invocation of dormant provider/business code; enabling it requires its own review. |

### Fresh deterministic reproduction results

New **opt-in** `backend/test/write-suspension-audit.test.cjs` uses real injected application/security/platform status handlers, actual Firestore documents and SDK writes. It reuses the safe launcher, credential/network guard and the synthetic two-tenant/owner/platform-manager fixture pattern from area tests. The existing fixture is scoped inside a different parent and tests the repaired create path; a separate file keeps characterization of known failures out of accepted security assertions without extracting unrelated shared abstractions. No existing assertion was weakened. Default emulator suite selection is unchanged; `--write-audit` selects only this audit file. These passing tests intentionally assert current defects and must be changed to rejection assertions when remediation is authorized; they are not security acceptance gates.

| Reproduction | Controlled pause / observed result | Isolation and denial evidence |
|---|---|---|
| R1 area deletion | Pause SDK delete, platform suspension200 acknowledged, release; request200 and original area document absent | Foreign area403 and unchanged; new suspended delete401/TENANT_UNAVAILABLE; tenant B deletion200 and persisted |
| R2 manual order status | Pause SDK orders.update, suspend200, release; request200, actual status In-Progress | Foreign order403 and still New; new suspended PATCH401; tenant B update200 and persisted |
| R3 HTTP financial state | Pause payments.add, suspend200, release; payment document count1, order Paid, sitting active, HTTP500/SERVICE_UNAVAILABLE because subsequent T close throws TENANT_UNAVAILABLE | Foreign order payment403 and zero payment records; new suspended payment401; tenant B payment200, one record and closed sitting. No payment_confirmed emission attempted for failing tenant A request |
| R4 external completion | Pause fake Cloudinary adapter before recording its simulated effect, suspend200, release; request200, one synthetic upload completion to tenant A folder | Foreign tenant403 and no fake call; new suspended request401 with no added upload; tenant B completes. No real provider called, cancellation/irreversibility not measured |
| R5 menu upload metadata | Fake upload finishes while active; pause subsequent menuItems.add, suspend200, release; request201, owned metadata/imageUrl exists; Firestore createTime is at/after suspension updateTime | Foreign tenant403 without upload; fresh suspended request401 without upload; tenant B menu create201 and correct persisted tenant |

All five tests verify new suspended requests make no additional success-emission attempt through the real realtime facade and no added fake-upload effect. Observation wraps the real facade without mocking authentication or delivery. **No actual Socket.IO client was connected in this focused suite**: this establishes emission-attempt ordering, not new end-to-end recipient delivery evidence. Existing16/16 socket evidence remains historical. R1/R2 successful-but-unauthorized persistence can still attempt normal success events; downstream recipient revalidation does not undo database writes. R3 can emit order/notification updates reflecting partial persistence despite HTTP failure, but never attempts final payment_confirmed after rejected closure. Staff/assignment delete emissions before persistence remain a source-supported unverified issue.

R4's test title “CONFIRMED” refers specifically to demonstrated fake completion after acknowledgement. It does **not** establish a real provider cancellation defect or decide whether already-initiated uploads must be cancelled. Its policy classification above is intentional. The three confirmed prohibited persistence findings are R1, R2 and R5. R3's confirmed partial-state failure and R4's confirmed admission/completion gap are separate policy-dependent findings. No post-revocation, socket-write, batch-notification, natural SDK-conflict or background-timer race was newly run; do not extrapolate these five reproductions to every writer. B1-A/B tested real/injected retry paths for their protected transactions historically.

### Minimal remediation grouping for review only

1. **Local document writes (low complexity for area deletion; medium for scoped groups):** first fix confirmed area deletion with an owned-document/current-principal/capability check inside the delete transaction, following the accepted area-create pattern. Group table/catalog/category metadata only after their exact required scopes are traced and tests added. For confirmed menu creation, allocate IDs outside retry callbacks and fence metadata after any external work; no external call inside retriable Firestore callbacks. Preserve response/event contracts; emit only after successful commit. Include suspended-first, active-first, conflict/retry, revocation, cross-tenant and active tenant B tests.
2. **Operational order commands (medium complexity):** fix confirmed manual preparation updates with current identity, owned order, current kitchen capability and tenant read in the update transaction. Verify socket readiness separately and share the boundary only when its authenticated principal can safely reach the service. Preserve status transitions, prices and KDS semantics. Handle payment-status transitions separately until the settlement policy is approved.
3. **Financial decision before implementation (medium/high):** decide whether admitted payments/settlements, cash already received, refunds, reconciliation and terminal notifications must finish while suspended, and which actor may do so. R3 proves a split-write/failed-response state; simply adding a final denial worsens ambiguity. A future authorized correction needs a stable idempotent operation receipt, atomic internal payment/order intent where appropriate, recoverable lifecycle completion and reliable result reporting. Do not blindly retry a500: it may already have recorded money. Provider payments/refunds would require independent evidence and reconciliation; none were invoked here. No money formula, settlement/refund semantics or P0-05 implementation is authorized by this audit.
4. **External uploads (medium plus provider policy):** define what acknowledgement means for already-issued requests. Use an authorized operation reservation and completion metadata transaction; retain asset identifiers privately for idempotent completion/compensation or orphan cleanup. A final tenant check cannot undo provider success, and even a new preflight cannot make network I/O atomic with tenant suspension. Decide whether to quarantine/delete or retain orphan assets and how retries recover uncertain outcomes. Test fake initiation/completion/provider failure plus metadata rejection; no real upload required.
5. **Remaining scope-sensitive metadata (medium) and policy cleanup:** prioritize assignment/account-authority races before low-risk notification flags; reproduce before claiming vulnerability. Move premature staff/assignment invalidations after confirmed commits when separately authorized. Decide permitted revocation/outbox/notification cleanup and already-accepted kitchen obligations explicitly; do not apply a blanket “every tenant write must stop” rule.

Immediate containment recommendation, **not applied**: treat tenant suspension as denying new access plus the specifically fenced writes, not as a universal stop-completion guarantee. Until remediation, restrict operator reliance on suspension as an instantaneous write cutoff, reconcile interrupted payment500 responses before retry, keep unsafe checkout disabled and do not enable deferred modules. None of these findings is grounds to remove source/features or expose an emergency bypass.

### Exact verification and preservation

Executed from project root:

```bash
node --check backend/test/write-suspension-audit.test.cjs
node --check backend/scripts/run-tests.cjs
node --check backend/scripts/run-emulator.cjs
FIRESTORE_EMULATOR_HOST=127.0.0.1:8086 PATH='/private/tmp/reztro-java21-zulu/zulu21.52.203-ca-jre21.0.12.1-macosx_x64/Contents/Home/bin':"$PATH" npm --prefix backend run test:emulator -- --write-audit > /private/tmp/reztro-b1c-audit.log 2>&1
npm --prefix backend run check:syntax
npm --prefix backend test
python3 scripts/route-inventory.py --check
git -c core.whitespace=cr-at-eol diff --check
```

Observed audit suite: **6/6 passed (5 scenarios +parent),0 failed/cancelled/skipped, exit0**,10229.391612ms. Actual emulator child success code0, launcher exit0 and orderly shutdown observed. Project `demo-reztro-test`, Firestore127.0.0.1:8086; local listener execution approved outside restrictive sandbox. Tests reject cloud targets/credential variables, isolate Firebase CLI cached configuration, and enforce loopback-only test networking and credential-file guards. Cloudinary adapter is fake and restored in finally; no external payment provider exists in the exercised synthetic cash-record route. No local dev emulator was killed or used.

Backend baseline **13/13 passed, exit0**,2473.715346ms; relevant because the opt-in launcher selector changed. Full backend syntax passed exit0. Inventory unchanged **124 registrations/122 unique/13 dormant;11 commands/24 event names**, exit0. Whitespace passed exit0. No full historical emulator, frontend, build or Chrome rerun; neither source behavior nor frontend changed. A before/after SHA-256 comparison of all8 inspected production modules saved in `/private/tmp/reztro-b1c-source-hashes.json` passed: server, security, security-policy, security-realtime, ordering, table-sessions, notificationEngine and platform remained byte-for-byte unchanged. This preserves server CRLF and prior accepted fixes.

Files changed **in this audit only**:

- `backend/test/write-suspension-audit.test.cjs` — new isolated opt-in characterization fixture; justification above.
- `backend/scripts/run-tests.cjs` — opt-in `--write-audit` selector; default acceptance suite unchanged.
- `backend/scripts/run-emulator.cjs` — forwards that selector through the existing safe actual-emulator launcher.
- `PLATFORM_01_ACCEPTANCE_MATRIX.md` — this consolidated evidence and remediation plan.

All previously staged/unstaged/untracked project changes remain preserved. No application handler, pricing/order/KDS/payment calculation, external-service contract or deployment setting changed. No production access, exposed key use, backend/test.js execution or Git reset/clean/stage/commit. Credential revocation/rotation confirmation and operational deployment checks remain production blockers. Overall B1 remains unaccepted; no B2/P0-03C or automatic remediation began.

**B1-C AUDIT COMPLETE — READY FOR FOCUSED REMEDIATION**

## PLATFORM-01C-C-B1-D — Confirmed Write Vulnerability Remediation

Date: 2026-10-24. Scope: the three confirmed local Firestore writes only. No overall B1/PLATFORM-01 acceptance or deployment authorization. Earlier evidence above is preserved as historical results. Status: VERIFIED for these three local-write fixes, with focused, related and complete backend verification observed below.

### Recovery and implementation

The B1-C audit fixture and complete three handlers, their HTTP/resource policy, security.revalidate, area-create transaction, lifecycle authorization helper, UI callers and realtime consumers were inspected before changes. Existing helpers support injected transactional reads. No new production module or test file was needed.

| Requirement | Implementation | Focused evidence |
|---|---|---|
| Manual order status (HIGH) | `backend/server.js` PATCH `/api/orders/:id/status`: transaction revalidates current session/user/membership/profile/tenant, matches original tenant, checks current kitchen/payment capabilities, rechecks owned order and full sitting/assignment scope, then updates. | Suspension, revocation, expiry, disabled membership, same-version role downgrade, cross-tenant denial, active/restore tests. |
| Area deletion (MEDIUM) | Same file DELETE `/api/areas/:restId/:areaId`: reuses B1-A pattern; current principal/layout.manage, matching path tenant and owned area read share transaction with delete. | Area retained on rejection, tenant B permitted, repeated missing-area deletion still403; tables retained unchanged. |
| Menu creation metadata (MEDIUM) | Same file POST `/api/menu/:restId`: uploads remain before transaction; allocate one document ID outside callback; current catalog.manage/tenant/category ownership checked before tx.create. | No metadata after suspension despite completed fake upload; active/restored creation persists; retry does not repeat upload. |
| Transaction-aware order scope reuse | `backend/security-policy.js` extends existing orderScope with optional read parameter, forwarding it to every owned/serviceScope read. Default callers retain existing behavior. | Related HTTP/socket/ordering tests and focused status regression; no duplicate ownership abstraction. |
| Failure responses and events | SecurityError forwarded through existing sanitized boundary as401/403; all success responses and emits occur after transaction success, never inside callback. Other handler error behavior retained. | Focused emission-attempt assertions; successful retry emits only once; no successful business audit on rejection. |

All transaction reads precede writes. Status write returns its own committed snapshot for formatting, preserving existing fields/status eligibility/prepTime and post-commit hooks. Existing Paid/Completed capability checks are repeated using the current order; no pricing, state-transition or financial formulas changed. The new status guard applies to the protected update including Paid, but does not make downstream financial/session effects atomic.

Area deletion previously performed one document deletion, without dependent-table writes, business audit or command receipt. Tables store area display names, not an enforced area-document foreign key; the existing UI explicitly warns that tables remain and need a new area. This checkpoint preserves that behavior and tests table retention. It introduces no cascading delete, reassignment or multi-document partial-delete mechanism. Existing stale area labels remain an acknowledged pre-existing limitation; this checkpoint does not claim a new relational-integrity policy. A repeated delete remains403 once ownership lookup finds no document. No new area/menu command-id contract is introduced.

SDK retries reuse the same menu document ID and upload result; repeated independent HTTP menu POSTs retain legacy non-idempotent semantics. Manual status repeats retain existing update behavior, rather than introducing new state transitions/receipts. The pre-existing three handlers had no successful business-mutation audit record: they still do not claim one. Existing auth/denial audits and platform suspension audit/receipt semantics are preserved; new tests reject false successful business audit effects. In-handler commit rejection follows existing SecurityError handling, without a newly introduced audit subsystem.

### Before/after evidence and test design

Before production edits, the original deterministic direct-write barriers were retained and the three assertions changed to require rejection/no unauthorized state. The actual disposable emulator run failed **6 total,2 passed,4 failed (three scenarios plus parent), exit1**,7366.583937ms (`/private/tmp/reztro-b1d-before.log`): area/status returned200 rather than401; menu returned201 rather than401. Policy-dependent payment/upload characterization remained passing. This is fresh failing security evidence, distinct from the historical6/6 characterization run.

After implementation, those races now pause the targeted business transaction before its callback; platform suspension is acknowledged through the real API before releasing it. The fixture preserves real HTTP auth, SDK transactions and state inspection. The new transaction boundary replaces the removed direct SDK write; required rejection and no-persistence assertions are retained. Fresh suspended requests are denied, tenant B remains operational, foreign path/document claims are denied and pre-suspension valid commits remain valid. Menu denial retains a completed synthetic upload but no metadata.

For each of the three operations, additional tests cover:

- Successful active mutation, unchanged accepted result after later suspension, denial during suspension and success after platform reactivation.
- Test-injected gRPC ABORTED10 after callback reads and buffered write, using the real SDK retry loop; second callback rechecks newly suspended tenant and writes nothing. This is explicitly injected retry evidence, not a claim of a naturally occurring conflict.
- Actual revocation/expiry of the authenticated session and disabled membership while the admitted request is paused;401 without write or success emission.
- Same-version membership role change to cashier while paused;403 from freshly derived capabilities independently of version invalidation.
- Subsequent successful SDK retry while active: exactly one metadata document or final mutation, one upload per request, and one post-commit event where the handler emits. No duplicate callback-side effects.
- No successful business audit added by rejected mutations; existing authorization-denial records are allowed.

The precise guarantee is serialization against authoritative tenant status. Suspension-first callback/retry rejects. A transaction that acquires tenant reads and commits before suspension remains legitimate; existing B1-A/B natural-lock/concurrent lifecycle tests remain related coverage. No claim is made that these new three tests independently force every natural Firestore conflict schedule. Session/capability changes participate in the same read dependencies.

The focused file remains named `write-suspension-audit.test.cjs` to reuse B1-C work. Its three repaired paths are now security regressions; the payment and fake generic-upload cases intentionally continue to assert unresolved policy findings. Default full emulator selection now includes this file. The existing `--write-audit` selector is retained; no new launcher or provider adapter module was created.

### Residual risks and scope preservation

- HTTP payment recording and socket payment settlement remain separate payment/order/lifecycle operations. The preserved HTTP characterization still observes a payment record and Paid order followed by500 and an active sitting. Retrying an uncertain result can duplicate payment records; reconciliation/idempotency and the policy for already-received money remain high-priority follow-up. No settlement/refund/payment-provider work was implemented.
- A status mutation may validly commit first and suspension may occur before later lifecycle closure/emissions. Guarding the status transaction cannot roll back its already-committed update or other effects. No claim of atomic final settlement/receipt delivery is made.
- Completed external uploads cannot be rolled back by a Firestore transaction. Rejected menu metadata can leave an orphan provider asset; no cancellation, deletion or compensation policy was introduced. The generic-upload admission/completion finding remains unchanged and is tested with a fake only.
- Socket item_ready writes, preparation timers, other catalog/layout/profile/assignment mutations and policy-dependent background work retain their B1-C classifications until separately verified/remediated. This checkpoint is not universal tenant-write safety.
- Exposed Firebase credential revocation/rotation confirmation, material financial integrity concerns and deployment validation continue to block production readiness. No production access, real upload/payment, legacy backend/test.js or Git reset/clean/stage/commit occurred. No B1 final acceptance, B2 or P0-03C began.

Changed files in B1-D: `backend/server.js`; `backend/security-policy.js`; `backend/test/write-suspension-audit.test.cjs`; `backend/scripts/run-tests.cjs`; `docs/route-event-inventory.json`; `P0_ROUTE_EVENT_INVENTORY.md`; this matrix. No new files. Server CRLF preserved. Generated inventory was reviewed against the checkpoint JSON with only `line` keys removed; all non-line metadata is identical.124 registrations/122 unique/13 dormant and11 commands/24 events remain unchanged.

### Verification ledger

Commands from project root (emulator commands use demo-reztro-test and127.0.0.1:8086 with isolated CLI config, existing credential/network guards and Java21):

```bash
FIRESTORE_EMULATOR_HOST=127.0.0.1:8086 PATH='/private/tmp/reztro-java21-zulu/zulu21.52.203-ca-jre21.0.12.1-macosx_x64/Contents/Home/bin':"$PATH" npm --prefix backend run test:emulator -- --write-audit
FIRESTORE_EMULATOR_HOST=127.0.0.1:8086 PATH='/private/tmp/reztro-java21-zulu/zulu21.52.203-ca-jre21.0.12.1-macosx_x64/Contents/Home/bin':"$PATH" npm --prefix backend run test:emulator -- --lifecycle
FIRESTORE_EMULATOR_HOST=127.0.0.1:8086 PATH='/private/tmp/reztro-java21-zulu/zulu21.52.203-ca-jre21.0.12.1-macosx_x64/Contents/Home/bin':"$PATH" npm --prefix backend run test:emulator
npm --prefix backend run check:syntax
npm --prefix backend test
python3 scripts/route-inventory.py
python3 scripts/route-inventory.py --check
git -c core.whitespace=cr-at-eol diff --check
```

Initial post-fix focused run **24/24 passed,0 failed/cancelled/skipped, exit0**,18469.015521ms (`/private/tmp/reztro-b1d-focused.log`). Additional successful-retry/audit assertions were subsequently added to the same scenarios; final execution evidence for those assertions is recorded below. Syntax passed at implementation time. Related and final verification results were recorded after observed completion below. No frontend source/interface changed, so no browser/frontend rerun is claimed.

Final focused execution **24/24 passed,0 failed/cancelled/skipped, exit0**,19453.065989ms (`/private/tmp/reztro-b1d-focused-final.log`), including the added active-retry and audit assertions. Both child and launcher exits were observed. Related selector **112/112 passed,0 failed/cancelled/skipped, exit0**,188402.118649ms (`/private/tmp/reztro-b1d-related.log`): area8, ordering19, platform46, lifecycle23 and Socket.IO16 including parents. This freshly verifies authorized order/readiness/receipt delivery, revocation, tenant non-delivery and existing natural lifecycle serialization. Final source syntax, backend baseline **13/13 exit0**,1991.194323ms, HTTP/socket inventory and tracked whitespace checks passed. Complete emulator execution is recorded below.

**Final full backend emulator result:168/168 passed,0 failed/cancelled/skipped, exit0**,228623.413655ms (`/private/tmp/reztro-b1d-full.log`). Actual child code0, launcher exit0 and orderly emulator shutdown observed. This includes the final24-test write fixture; the previous full selection contributes144 tests including parents. All three local-write requirements are VERIFIED with persisted-state, authority, retry and no-success-emission evidence. Protected earlier workflows passed the full selection; no assertion was weakened to obtain this result. The retained payment and generic-upload policy characterizations passed by reproducing unresolved findings, not by proving those boundaries fixed.

Final unintended-diff review compared server.js against the pre-B1-D checkpoint with only the three reviewed handler blocks removed: all remaining bytes were identical. Prior security.js, table-sessions.js, ordering.js, notificationEngine.js and platform.js hashes remained unchanged. Source is confined to the three handlers plus the existing orderScope read injection; inventory semantics unchanged. Final tracked and new-section/untracked-test whitespace checks passed. No frontend/browser tests were needed or claimed. Earlier source/data/features remain preserved. Final decision is approval for review of these local-write fixes only; overall B1, financial/external-service acceptance and production readiness remain withheld.

**B1-D LOCAL WRITE FIXES VERIFIED — FINANCIAL/EXTERNAL REVIEW PENDING**

### B1-C follow-up on assigned order history read cost

Open production-release risk. The guarded emulator returned the correct 150 order IDs for 32 assigned tables, 1,920 retained sittings and 3,840 orders. The history reader consumed 6,060 query documents across 68 queries in 27.80 seconds. Enumerating all retained sittings makes read cost grow with restaurant age. The bill/floor and realtime ownership corrections do not resolve this risk.

Proposed follow-up, subject to review. Prototype a tenant-owned history index keyed by resolved physical table and original order ID. Maintain it atomically with writes affecting order ownership or eligibility. Design an idempotent, resumable backfill for verifiable legacy references, with ambiguous rows retained for review. Establish and verify index completeness per tenant before switching reads. Keep original orders and settlement records intact. Review the composite index on restaurant, stable table ID and document ID. Query only currently assigned table IDs in supported chunks, merge the ordered streams by original ID and deduplicate before applying the existing 150-result window. Validate current authority and parent consistency in the same read snapshot. Prove that stale or missing index entries cannot grant access or silently truncate a page.

Proposed acceptance measurements for the follow-up:

- Use 2, 8 and 32 assigned tables, including the measured 1,920-sitting fixture and a second fixture with ten times the retained history. Include renames, reassignment, mixed legacy data and hostile-to-pagination row placement. Require exact ID, ordering, projection and sensitive-field parity with the authorization oracle.
- For 32 tables and a 150-row response, target at most 750 document reads and 15 batched read requests end to end, including current authority, parent checks and rejected candidates. Apply the same limits at ten times the history depth. Record index scans separately using query plans in an approved staging environment.
- On recorded reference hardware, measure cold and warm runs separately. Target warm p95 at or below 2 seconds across 100 requests, then repeat with 10 simultaneous readers and verify zero unauthorized rows and no incomplete successful pages. Treat these as proposed engineering targets until a representative deployment benchmark is approved.

## PLATFORM-01C-C-B2 — final Company Portal acceptance, 3 December 2026

The owner approved the existing platform rows plus the Step 3 brief as the B2 checklist. This dated decision closes local Step 3 acceptance. Earlier dated entries retain their original findings and evidence.

| Approved scope | Disposition | Evidence |
|---|---|---|
| 01A foundation and onboarding, A01–A18 | PASS | Fresh guarded platform run covered separate sessions, atomic tenant creation, scoped employee provisioning, suspension and durable recovery. |
| 01B Company Portal, B01–B16 | PASS | Accepted real Chrome exercised the portal entry, approval, owner setup, dashboard, currency-separated reports, search, pagination and responsive navigation. |
| 01C-A controls, CA01–CA12 | PASS | Fresh Firestore verified scoped permissions, versioned entitlements/subscription changes, retained bookings, transactional audits and authority after suspension. |
| 01C-B administration, CB-01–CB-17 | PASS | Fresh Firestore and accepted Chrome verified operator boundaries, invitations, recovery, final recovery-administrator protection, history and settings. |
| CCA security rows and B1 | PASS | The 3 December independent B1 decision stands. All 159 accepted verification inputs matched before the B2 documentation updates. |
| Restaurant Admin, Staff, Kitchen, Guest and recovery | PASS | Accepted Chrome and Firestore cover all four restaurant entries plus the platform portal, persisted history, guest receipts, D05 and command replay. |
| Build and local operational readiness | PASS | All five built entries and local assets and the canonical route/event inventory passed fresh checks. |
| Production release | INCOMPLETE | Credential rotation/revocation, QA-001 through QA-005, performance, admin bundle and deployment qualification remain open. |

The [dated B2 report](docs/B2_FINAL_PLATFORM_ACCEPTANCE_2026-12-03.md) records each original ID, security and preservation evidence, fresh versus reused test counts, and the outstanding release gates. B2's targeted Firestore run passed 46/46, with zero failed, skipped or cancelled, exit 0. D05 remains active. D06 remains pending.

**STEP 3 COMPLETE** within its approved local scope.

**B2 FINAL PLATFORM ACCEPTANCE — PASS**
