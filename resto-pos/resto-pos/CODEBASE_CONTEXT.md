# Codebase Context — Reztro / Resto-POS

## Current development checkpoint — 3 December 2026

The approved local baseline covers core foundation, customer QR ordering, and accepted Step 3 Company Portal and security. The active scope is Step 4. Kitchen preparation uses the existing Express, Firestore, React and Socket.IO paths. 4A remediation addresses retryable realtime projection, display-only Clear for historical Ready orders and lifecycle timestamp ordering. Independent reacceptance is the next gate. [B1 acceptance](docs/B1_INDEPENDENT_REACCEPTANCE_V3_2026-12-02.md) · [B2 acceptance](docs/B2_FINAL_PLATFORM_ACCEPTANCE_2026-12-03.md) · [4A remediation evidence](docs/STEP_4A_REMEDIATION.md)

QA-001 remains open. The separate 4A-AUTH slice requires all five applications after 4A independently passes. The owner-approved 11-step roadmap governs future work. Existing P0/PLATFORM/B1/B2 references below describe earlier evidence and retain their original IDs. [Current roadmap](ENGINEERING_ROADMAP.md#owner-approved-11-step-roadmap) · [4A-AUTH pending work](docs/STEP_4_PENDING_WORK.md)

## Current checkpoint — PLATFORM-01C-A (2026-10-09)

Backend platform controls extend the accepted01A/01B model without a portal redesign. `platform-configuration.js` centralizes inert plan/feature gates and effective subscription resolution; `platform-controls.js` reuses platform.js validators, transactional current authority, receipts and audits. Configuration read, subscription mutation and entitlement mutation permissions are distinct server capabilities. Five new protected platform routes bring the inventory to115 registrations/113 unique; sockets remain11/24. Final backend13/emulator125/frontend25/Chrome28, type37 known/no new, five builds and inventories/whitespace pass. See PLATFORM_01_ACCEPTANCE_MATRIX.md for exact observed commands and per-requirement status;01C-A is acceptance-ready for review, not whole-platform or production acceptance.

Subscription amendments require expected subscription and tenant versions, a stable commandId, effective date and reason. Atomic immutable revisions preserve the original agreement; current/scheduled terms change MRR/ARR, never historical bookings or collected-cash evidence. One pending future amendment is supported; another is rejected until maturity. Configured/paused/cancelled transitions are explicit; cancelled is terminal. No automated charging, invoice, delinquency or settlement policy is introduced.

Feature overrides set one known boolean or revoke with null; unavailable/unfinished features cannot be enabled. Server principal revalidation enforces current QR/KDS restrictions without granting roles or changing business transitions. Disabling QR retains own-session bills/service; disabling KDS removes kitchen mutation and kitchen-role order delivery while authorized owners retain history. Administrative subscription pauses restrict these registry capabilities, not all restaurant operations; account suspension remains the separate complete tenant-access control. Legacy unmanaged tenants retain compatibility.

Suspension has version fencing and optional expectedStatus confirmation, safe before/after audits, idempotent retries and data preservation. An actual delayed legacy-area-write regression confirms the known residual: already-admitted nontransactional writes may finish after suspension, while new requests fail. No claim of an instantaneous global write barrier or future-domain rewrite. Ordering/table lifecycle/payment/KDS services and all frontend sources remain unchanged. PLATFORM-01C-B/C and P0-03C are not begun.


## Historical checkpoint — PLATFORM-01B (2026-10-09)

PLATFORM-01A is owner-accepted. PLATFORM-01B adds `/platform.html`, a separate React/Vite Company Portal with server-verified platform login, dashboard, client onboarding/list/details, backend plan display, read-only future controls, audit and session settings. Existing shared apiFetch/sessionUI handle the platform realm; no restaurant identity becomes a platform administrator. See [PLATFORM_01_ACCEPTANCE_MATRIX.md](PLATFORM_01_ACCEPTANCE_MATRIX.md) for the final requirement matrix and exact observed results.

Portal approvals request activation without a password; disabled pending owners have no password hash. Protected issuance returns a30-minute single-use link; only its digest is stored. Owner activation validates Origin/rate limits and transactionally binds current capability, owner membership and active tenant before hashing the owner-selected password and consuming the capability. Link fragments are removed from browser history and never saved in browser storage. Operators privately deliver links; no email provider or default password exists. Accepted01A operator-password accounts/provisioning remain compatible.

Managed owners with incomplete setup see setup before the restaurant Admin dashboard. Validated business profile/timezone/opening-hours metadata updates the existing permanent tenant ID and refreshes the authenticated session. Logo upload is omitted because the existing pipeline depends on external Cloudinary configuration, which is not verified here; no tax calculation policy is introduced.

`platform-reporting.js` owns read-only SaaS projections. Configured MRR/ARR normalize monthly/quarterly/annual agreements per currency; booked value records initial subscription agreement amounts at start date. Collected cash is explicitly unavailable. No POS financial collection is read. Client filtering scans at most200 records per request and returns a continuation cursor; dashboard aggregation has an explicit10000-client capacity limit. Approved history combines preapproval clientId and postapproval restaurantId through a bounded chronological OR query with stable document-ID ties; both composite index definitions are versioned.

Preserved services include security.js, security-realtime.js, ordering.js, table-sessions.js and notificationEngine.js. Neither P0 acceptance tracker, feature classifications nor financial/KDS business logic is changed. PLATFORM-01C and P0-03C remain unstarted. Deployment/index/load/physical-browser, invitation delivery/retention/key rotation and commercial plan-allocation limits remain separate from local acceptance evidence.

## Historical checkpoint — PLATFORM-01A (2026-10-08)

PLATFORM-01A adds separate platform authentication and approved SaaS onboarding on the accepted P0-02/P0-03A/P0-03B foundation. [PLATFORM_01_ACCEPTANCE_MATRIX.md](PLATFORM_01_ACCEPTANCE_MATRIX.md) contains requirement-level evidence, operator/API contracts and limitations. Platform portal/setup UI remains01B; platform expansion01C and P0-03C/04/05 are not started.

`createSecurity` now has explicit restaurant/platform realms, reusing scrypt, opaque sessions, Origin/CSRF, expiry/rate/revocation protections. Platform users/sessions/cookie are separate; platform_admin has only platform capabilities, no restaurant membership/wildcard bypass. Existing operator CLI adds first-platform bootstrap and retains restaurant emergency reset. Unknown platform roles and cross-realm cookies fail closed.

`backend/platform.js` owns bounded pending clients, explicit atomic approval, immutable backend-generated rst_ identity, owner admin/authUser/membership, tenant subscription, setup=incomplete, platform audits and scoped idempotent command results.12 duplicate approvals and concurrent distinct command IDs produce one tenant. Existing normalized owner logins or case-insensitive legacy profile-email ambiguity require reconciliation; never attach an existing account to another tenant. Owner login resolves the tenant from membership; session adds safe optional setupStatus. Employee tenant is principal-derived. Profile rename updates the same registry identity.

Plans STANDARD/PREMIUM/ELITE centrally describe current QR/KDS core; unapproved optional allocations stay false and implementation gates remain independent. SaaS agreement records are subscriptionStatus=configured, never POS revenue or fake payment. No payment gateway/invoice/automatic renewal/trial charging is added. Tenant active/suspended status preserves history and gates current restaurant/guest/socket authority; versioned reactivation restores the original scope. Legacy unmanaged restaurants remain compatible without migration; new rst_ records require a registry.

Actual emulator107/107 (89 preserved+17 platform subtests/parent), backend baseline13, frontend23, known type37/no new, all four production builds, HTTP100 registrations/98 unique and socket11/24 pass. Existing actual Chrome workflows20/20 also pass; detailed evidence is in the platform tracker. The existing developer emulator on8085 was left untouched; tests explicitly use demo-reztro-test on8086 through temporary isolated CLI config. No production access, Git mutation or accepted P0 trackers rewrite.

Limits: bootstrap is first-admin-only; normal invitation/secure credential delivery, platform-admin recovery/management, plan allocation, full setup and registry reconciliation remain later work. Retention, key-rotation recovery, legacy email scan cost, production IAM/index/load/backup and deployed/physical browser checks remain unverified. Suspension is enforced at request/current socket checks and transactional order admission, not an instant global barrier for already-admitted legacy handlers. All33 feature classifications and financial/KDS boundaries remain.

## Historical checkpoint — P0-03B (2026-10-08)

Authoritative/idempotent order creation is implemented and locally verified, ready for review. [P0_03_ACCEPTANCE_MATRIX.md](P0_03_ACCEPTANCE_MATRIX.md) records B01–B18, complete slice inventory and exact evidence; P0-03 as a whole remains incomplete. This supersedes older unstarted ordering/outbox statements without rewriting historical checkpoints.

`backend/ordering.js` reuses transactional sitting predicates, credential/membership revalidation, assignment readers and notification record construction. Owned available catalog records determine immutable public line snapshots and integer-paise subtotal. Existing rupee price/totalAmount and New status remain; no final-bill policy. Scoped command receipts atomically commit order/sitting activity/audit/notification/outbox; same semantic retry recovers one order, conflicting reuse fails409. Customer/staff retain uncertain commands across refresh. Secure Socket.IO remains an authorized durable-state projection; leased outbox retries are not exactly-once browser delivery. Admin notification invalidations refetch durable unread state.

Local-runtime diagnosis: absent loopback emulator8085 returned ECONNREFUSED while HTTP5000 stayed live. SDK construction is lazy; both recovery/idle workers depend on Firestore. Existing worker guards now preflight local availability, prevent overlap, back off and log safe causes/recovery. Tests prove absent-port failure and actual emulator recovery; they stop their emulator afterward. The old user-owned backend was not restarted. Normal dev needs a separately running demo emulator and backend restart. No production fallback/access.

Final evidence: backend syntax/baseline13; actual emulator89 including preserved security/lifecycle and18 order subtests+parent; frontend23; type37 known/no new; all four builds; actual Chrome20 including committed-response-loss/reload retries and duplicate-notification replay; HTTP90/88 and socket11/24; whitespace pass. See tracker for temporary Java21 path and commands.

No final billing/tax/settlement/payment/KDS lifecycle implementation; drawer checkout remains restricted. All33 feature classifications remain. Receipt/outbox retention, catalog remediation, production indexes/IAM/load/backup, physical browser/LAN/HTTPS and earlier query-window limits remain. The unchanged process-local KDS timer is a P0-03C concern. No OS-crash/exactly-once/offline or production readiness claim. P0-03C/04/05 require separate authorization and have not begun.

## Historical checkpoint — P0-03A (2026-10-08)

P0-03A authoritative sitting lifecycle is implemented and locally verified, ready for review; P0-03 as a whole is NOT complete. Evidence and complete23-file slice inventory: [P0_03_ACCEPTANCE_MATRIX.md](P0_03_ACCEPTANCE_MATRIX.md). This supersedes older unstarted lifecycle statements while preserving historical checkpoints below.

`backend/table-sessions.js` centralizes transactional open/adoption, participant registration, normal/force close, empty expiry, QR rotation and table deactivation. `tables.activeSessionId` plus stable session/table IDs serializes simultaneous opens. Retried open/rotation commands have durable receipts; guest enrollment/participant identity is retry-stable and phone remains contact only. Close/rotation audit commits with state. Paid/Completed are the existing resolved order states; all other persisted states block normal close. Existing order persistence touches the sitting atomically to fence close/expiry races, without changing prices, settlement or KDS states.

Current floor rows/card selection use stable physical-table/sitting identity, excluding force-closed earlier debt while retaining it in owner history. Session bills keep authorized assigned-staff reads after table rename. Ordinary closure and scoped snapshot add two protected routes:90 registrations/88 unique; 11 socket commands/24 events remain. Customer/staff/admin open/rotation callers send commandId. Deletion tombstones preserve historical references; single legacy active sitting is adopted, ambiguous legacy duplicates fail closed and require reconciliation.

Final actual evidence: backend syntax/baseline 12, disposable emulator 68 (46 preserved security plus 22 lifecycle including parent), frontend 21, typecheck 37 known only, all four builds, actual Chrome browser 20 including parent, inventories and CRLF-aware whitespace passed. Java 21.0.12.1 restored under `/private/tmp/reztro-java21-zulu`; exact PATH/replay commands are in the tracker. No production access, credential read, Git staging/reset/commit or history deletion occurred.

Staff drawer checkout remains disabled pending P0-05. All 33 feature classifications and optional source remain unchanged. Existing 100-order floor query limit, large-history/load/index/migration checks, command-receipt retention, physical Safari/LAN/HTTPS and earlier P0-02 deployment gates remain. Legacy dated assignments still need explicit mapping after rename. No offline authority, outbox/replay, financial idempotency or production readiness is claimed. Only P0-03A is ready for review; no B/C/04/05 implementation was started.

## Historical checkpoint — P0-02 Batch F (2026-10-07)

P0-02 application security acceptance audit passed, ready for owner review. This current checkpoint supersedes historical unstarted/in-progress statements below; earlier dated evidence is preserved. The original 422 requirements are reconciled in [P0_02_ACCEPTANCE_MATRIX.md](P0_02_ACCEPTANCE_MATRIX.md): 421 VERIFIED and one explicitly deferred durability portion (R13.17, P0-03/P0-05), no pending/in-progress/unverified mandatory current-scope security behavior.

Final local evidence: backend syntax and 12 baseline tests; 46 actual disposable Firestore tests (including C/D); 20 frontend tests; 37 known TypeScript diagnostics with none new; four-entry production build; 16 real Chrome browser tests including parent; HTTP/socket inventories (88 registrations/86 unique/13 dormant, 11 commands/24 events); whitespace checks. No production access or migration occurred.

Batch F reproduced and fixed receipt-title HTML injection using the existing DOM/text builder, and QR regeneration bypassing the force-close reason/audit boundary. Both QR regeneration and explicit force-close require authorized capability, owned scope, a reason and recorded actor/audit intent; their admin/staff callers send the reason. Real tests preserve unpaid order/history data. Closure/settlement algorithms, receipt calculations/layout and KDS lifecycle were not redesigned. CLI reset, rate-limit expiry, manager/helper/cleaner and expired-assignment tests now pass.

Staff drawer checkout remains disabled pending P0-05. All 33 feature classifications and UI modernization intent remain. Secure frontend/socket integration is verified in local Chrome, not physical Safari/LAN or deployed HTTPS. Provisioning/legacy credential cleanup, TTL/retention, proxy/IAM/index/backup validation and load remain deployment gates. Current single-instance Socket.IO authorization is not cluster fanout/instant revocation or durable outbox/replay. Server pricing, financial idempotency and authoritative billing are P0-03/04/05 dependencies. Not production-ready or pilot-ready. P0-03 has NOT started; stop for owner review.

Original review: 2026-09-18. P0-01 verified baseline update: 2026-09-20; documentation and baseline checks reviewed again 2026-09-21. This document describes the supplied source, not a verified production deployment. Re-check implementation before changing behavior. Never copy credentials from `.env` or the Firebase service-account file into documentation, logs, or client code.

## Historical implementation checkpoint — P0-02 Batch E (2026-10-04)

This section supersedes historical statements below that P0-02 is unstarted or that all routes/sockets lack authentication. Historical P0-01 findings remain preserved for comparison. P0-02 as a whole is **NOT ACCEPTANCE-READY**; Batch F has not begun. See `P0_02_ACCEPTANCE_MATRIX.md` for requirement-level verification and current limitations.

- B/C/D implementation is present: scrypt credentials, controlled provisioning, opaque cookie sessions, explicit HTTP policies, tenant/resource/capability checks, and authenticated/authorized Socket.IO handshakes, commands and outgoing projections. These are application controls, not a verified production deployment.
- Batch E extends the existing `utils/apiFetch.ts` for credentialed requests and CSRF. Shared `sessionUI.tsx` verifies server sessions; `secureSocket.ts` obtains current CSRF/client/guest-session context, reconnects and cleans up listeners. All four entries use this boundary. Browser storage is not authentication authority.
- Customers enroll through opaque `?t=` QR tokens and scoped guest cookies. Required catalog loading is independent of disabled promotions. Own-session ordering/bills/help and terminal receipt delivery are integrated; closure prevents further commands. Guest logout preserves coexisting staff/admin authentication.
- Staff/kitchen/admin use server-verified credentials and capabilities. Staff ordering/assignments/service remain enabled. Legacy drawer checkout is visibly disabled pending P0-05; its original source is preserved and not redirected to another payment endpoint. Existing cashier confirmation of customer payment requests is a separate, preserved workflow. Billing formulas, pricing and KDS lifecycle were not redesigned.
- Browser sockets use WebSocket transport: native same-origin polling GET lacks the Origin required by Batch D and remains denied. Deployment must forward WebSocket Upgrade and the original allowed Origin. Use same-origin HTTPS in production; local/LAN development must use a consistent hostname for UI and API. No weakened cookie or Origin policy was introduced.
- Admin table-list GET is read-only. Legacy tables without a token use the existing explicit Regenerate QR action (which warns that active sittings close); no automatic mutating GET backfill. Legacy identity-only QR links need reprinting with opaque tokens.
- The inventory now records 88 active registrations / 86 unique method-path pairs / 13 dormant integrations, 11 incoming commands and 24 outgoing event names. Five authentication/session-management routes were added in Batch C; Batch E adds no backend routes or event names.
- Verification uses actual disposable Firestore and isolated Chrome, not production. Chrome success does not certify iPhone/Safari, physical LAN, production TLS/proxy, provider uploads or payment providers. The 37 pre-existing TypeScript diagnostics and large admin bundle remain. Durable financial idempotency, replay/outbox and multi-instance deployment remain outside Batch E.

## Historical P0-01 verified update (2026-09-20)

Owner defaults are recorded in DECISION_REGISTER.md; all 33 capabilities remain in FEATURE_PRESERVATION_MATRIX.md. Final P0-01 status: COMPLETE WITH KNOWN BASELINE ISSUES; final artifact/inventory/preservation checks passed without additional application edits. ONLY P0-01 was implemented; P0-02 is not started. See P0_BASELINE_RUNBOOK.md, P0_ROUTE_EVENT_INVENTORY.md and P0_01_COMPLETION_REPORT.md for commands/evidence and remaining limits.

- `server.js` exports `createApplication({db, config, backgroundTasks:false})`. Import does not load dotenv/Firebase/credentials, listen or schedule work. Tests register all routes with an injected DB that throws on access, without timers/listeners. Explicit `npm start` boot validates config, initializes DB and starts normal background work outside test mode.
- `backend/config/runtime.js` requires explicit demo-reztro-* plus loopback emulator for local/test; rejects cloud credentials/targets in ordinary tests; cloud mode requires explicit external credential configuration. Automatic service-account-file loading, forced TLS-disable and fallback JWT secret are removed. The existing credential file is preserved, unused by bootstrap and not rotated by this task.
- Exact configured CORS origins replace permissive matching. This is NOT authentication, tenant isolation or WebSocket authorization. All previously insecure business access remains a P0-02 blocker.
- All four production HTML entries build and local asset references verify. Kitchen CSS import case is repaired; exact-case import tests pass. Calendar, Inventory (including sockets) and StaffGatekeeper now use central origins. Production defaults to same-origin API/socket proxy; local dev derives hostname/port or explicit overrides. update-ip.cjs prints settings without rewriting source.
- Node test harness: 11 backend baseline tests and 7 frontend origin/case/LAN tests passed on 2026-09-21, together with backend syntax, inventory drift, known-debt typecheck and four-entry build verification. The real Firestore emulator transaction/read/delete test passed during the earlier P0-01 verification; it was not rerun in this documentation review. CLI is pinned as development-only firebase-tools 15.30.2. The emulator uses local gRPC; cloud retains preferRest/TLS. Java 21 was provided temporarily for local verification, not installed system-wide.
- Raw `npm run typecheck` still fails with the same 37 unused-declaration diagnostics. A separately named known-debt baseline check passes; strict compiler settings are unchanged. The admin production chunk remains large. No clean typecheck or full business-flow E2E is claimed.
- HTTP inventory: 83 active registrations / 81 unique pairs; 13 unmounted integration registrations. Target policies: 4 PUBLIC, 5 AUTH ENTRY, 40 PROTECTED, 31 DEFERRED, 1 INTERNAL/HEALTH. These are targets, not implemented protection. Socket inventory: 11 incoming commands and 24 distinct outgoing event names including dormant integration outputs.
- Billing/settlement/order policy, inventory/rewards/promo business behavior and integration mounting are unchanged. No source baseline files/collections/data were deleted. SHA-256 manifests support the original preservation checks. Git was subsequently initialized: local `main` and `p0-01-baseline` point to `3a75feddccdefaf6800aed8d1e0757e7c709cec5`, with no remote. Both safe `.env.example` templates are tracked; real environment files remain ignored. Cloud deployment, credentials/IAM, live data, restore, session/auth correctness and full browser E2E remain unverified.

Subsequent local follow-ups are documented in P0_01_COMPLETION_REPORT.md and LAN_DEVELOPMENT.md. The admin-login 500 was traced to an unavailable local emulator; empty admin data returned a controlled invalid-credentials response once the emulator was running. The opt-in LAN launcher supplies matching QR/API/socket origins without rewriting source or `.env`; Firestore stays on loopback. These existing follow-ups are preserved. The 2026-09-21 review changes documentation only and does not start P0-02.

## Original purpose and state (historical Phase 0.7)

Phase 0.7 (2026-09-21) records the owner's future four-interface UI/UX direction in PRODUCT_SPEC.md, roadmap, ADR-01, test strategy, decision register, guardrails and preservation matrix. This is documentation only: no screens, application contracts or runtime behavior changed. P0-02 remains unstarted. The pending documentation checkpoint is staged/uncommitted because Git author name/email are not configured; the existing `p0-01-baseline` tag remains unchanged.

Reztro is a restaurant POS and operations application with four browser interfaces: customer QR menu, kitchen display, staff floor/billing dashboard, and restaurant administration. It manages menu/catalog media, table sessions, orders, manual payment confirmation, loyalty, promotions, inventory, reservations, staff assignments, and analytics.

The source contains substantial functioning business workflows, but it is not production-ready: business APIs and Socket.IO events have no authentication/authorization boundary, admin passwords are plaintext, settlement is not idempotent, and some advertised functionality is disconnected or mocked. Treat "secure", "production", and "atomic" comments as claims to verify, not guarantees.

The original snapshot had no repository metadata, README, deployment manifests, CI, Docker configuration, Firestore rules/index definitions, migrations or automated suite. P0-01 adds a local runbook, test harness, baseline CI workflow and emulator-only rules/index configuration; deployment/backup/migrations are still not verified. `.agents/rules/dev.md` and `qa.md` describe an unrelated Known.RN/NestJS/PostgreSQL application. Their product/stack claims do not describe this codebase. Do not migrate the stack to match them without an explicit new requirement.

## Technology and entry points

| Layer | Implementation |
|---|---|
| Frontend | React 18, TypeScript, Vite 4; four HTML entry pages; no React Router or shared state library |
| Styling | Feature CSS, inline styles, Tailwind 3/PostCSS; Lucide and inline SVG icons; custom SVG charts |
| Backend | Node CommonJS, Express 5, `http` server, Socket.IO 4 |
| Database | Firebase Admin SDK / Firestore, configured with `preferRest: true` for cloud; explicit loopback gRPC for the local emulator |
| Media | Multer memory buffers uploaded to Cloudinary; some client image compression; banners stored as data URLs in Firestore |
| Authentication | Plaintext admin lookup; Google access-token tokeninfo lookup; four-hour staff JWTs used only by gatekeeper verification |
| Reports | XLSX for order exports; ExcelJS for inventory exports; print HTML and CDN html2pdf for receipts |
| Unmounted subsystem | BullMQ + ioredis delivery webhook/integration router |

Versions above describe the repository, not a recommendation to use those versions. Lockfiles resolve React 18.3.1, TypeScript 5.9.3, Vite 4.5.14, Express 5.2.1, Firebase Admin 13.9.0, Socket.IO 4.8.3. Both package-lock files use format version 2.

## Actual architecture

```text
menu.html             kitchen.html          staff-dashboard.html       admin.html
MenuApp               KitchenGatekeeper     StaffGatekeeper            MainRouter/Login
                      -> KitchenApp         -> StaffApp                -> AdminApp/sub-pages
        |                     |                   |                          |
        +---------------------+-------------------+--------------------------+
                              fetch JSON / multipart + Socket.IO
                                             |
                           backend/server.js (Express + HTTP + Socket.IO)
                              |            |              |
                           Firestore   Cloudinary    Google tokeninfo
                              |
                  inventoryEngine / rewardsEngine / notificationEngine

backend/routes/integrations.js -- NOT imported or mounted by server.js
  Intended: signed webhook -> Redis/BullMQ -> worker -> Firestore orders -> sockets
```

There is no controller/repository layering, ORM, server-rendering, or browser Firestore data path. The unused Firestore imports in PromotionApp do not establish a client-side Firebase connection. Most logic lives in route callbacks and large TSX components. Engines receive `db` (and optionally `io`) as arguments.

## Directory responsibilities and important files

| Path | Responsibility / dependencies |
|---|---|
| `backend/server.js` | Exported inert application factory plus explicit runtime entry; injected Firestore, Cloudinary setup, 81 unique HTTP method/path pairs, sockets and opt-in timers |
| `backend/rewardsEngine.js` | Tiered earning/redemption calculations, expiry-ordered ledger reads, table discounts and settlement earning; called by server |
| `backend/inventoryEngine.js` | Paid-order recipe deductions and usage analytics; called by all three settlement paths |
| `backend/notificationEngine.js` | Notification persistence, restaurant-room events, unread/read operations |
| `backend/routes/integrations.js` | Unmounted router factory; Swiggy/Zomato normalization, credentials, queue, throttling, mappings, failed-job retry |
| `backend/test.js` | Live Firestore write probe, NOT an automated test; do not run as a harmless check |
| `backend/scripts/findBadMenuItems.js` | Reads all tenants' menu data to find malformed records; requires cloud credentials |
| `frontend/*.html` | Four independent browser entry points; menu.html loads html2pdf from CDN |
| `frontend/src/config.ts` | API/socket/QR origins: explicit build overrides, same-origin production default and hostname-based local dev default |
| `frontend/src/utils/billingMath.ts` | Checkout total calculation used by MenuApp and StaffApp |
| `frontend/src/utils/apiFetch.ts` | Unused fetch wrapper adding tunnel header; no auth/retry/error handling |
| `frontend/src/pages/menu/` | QR resolution, shared bill, local cart, identity form, promos, rewards, payment modal, PDF |
| `frontend/src/pages/kitchen/` | Staff gatekeeper, KDS order columns, item readiness, audio and print token |
| `frontend/src/pages/staff-dashboard/` | Staff gatekeeper, layout/assignments, manual orders, helper sessions, payment confirmation and receipts |
| `frontend/src/pages/admin/main.tsx` | Google provider and localStorage restaurantId gate |
| `frontend/src/pages/admin/AdminApp.tsx` | Sidebar layout and string-based `activeView` switching; imports every admin feature eagerly |
| `frontend/src/pages/admin/ProfileSidebar.tsx` | Admin profile edit/photo upload and local logout |
| `frontend/src/pages/admin/LoginPage/` | Login/signup plus UI-only password-reset screens |
| `frontend/src/pages/admin/Notificationicon/` | Independent socket connection, notification bell, read actions and navigation |
| `frontend/src/pages/admin/sub-pages/` | HomePage analytics; OrdersManagement export/filtering; MenuManagement; TableManagement; PromotionPage/CRM; Calender; StaffManagement; Inventory; BillingAndTax; Integrations |
| `frontend/src/pages/admin/sub-pages/BillingAndTax/InvoicePreview.tsx` | Receipt component reused by admin, staff and menu; has a separate calculation engine |
| `frontend/scripts/update-ip.cjs` | Retained compatibility utility now prints suggested LAN environment settings without modifying files |
| `scripts/dev-network.cjs` | Shared LAN discovery, configuration preview and opt-in development launcher; injects child-process origins without rewriting source or environment files |

There are no shared hooks/types directories. Menu media hooks and most interfaces are defined inline. Styles are global imports despite feature-oriented class prefixes. Preserve existing filename casing, including `Calender`, `Notificationicon`, and `Staffmanagement.css`; P0-01 fixed the kitchen CSS import to match `Kitchengatekeeper.css`.

## Data model and relationships

Firestore document IDs are primary identifiers. Relationships are application-maintained strings/arrays, without foreign-key constraints or a versioned schema. Most times are ISO strings, while scheduling uses date/time strings. Customer identity is generally a last-ten-digit phone string, not a verified account.

| Collection | Main fields / relationships |
|---|---|
| `admins` | email, plaintext password, restaurantId, restaurantName, profile fields; effectively also the tenant record |
| `areas` | restaurantId, name; tables refer to the area NAME |
| `tables` | restaurantId, tableName, capacity, area, opaque qrToken |
| `tableSessions` | restaurantId, tableDocId, tableName, qrToken, status, hostName/hostPhone, participants, createdAt/lastOrderAt/closedAt/paymentPhone; legacy records instead use tableNumber and omit lifecycle fields |
| `categories` | restaurantId, name, icon, priority |
| `menuItems` | restaurantId, category document ID, name, currency-formatted price string, isVeg, inStock, imageUrl, modelUrl, recipe ingredients `{name, weight}` |
| `orders` | restaurantId, tableNumber (table NAME), sessionId, display orderNumber, item snapshots `{id,name,price,quantity}`, totalAmount, customer identity, status, prepTime, readyItemNames, receivedAt; also loyalty fields and zero-value redemption/promo records |
| `payments` | restaurantId, orderIds, method, amount, tableNumber, orderNumber, paidAt; REST path additionally stores paymentMode/discountPercent |
| `marketing` | deterministic document `${restaurantId}_loyalty`: earnRules, redeemRules, unlockRules |
| `promos` | restaurantId, code, percent, minOrder, scheduledDate (expiry), applicableItemId, usedByPhones |
| `banners` | restaurantId, image data URL, linkedItemId, expiryDate |
| `staff` | restaurantId, employeeId, name/phone and personal details, role, isActive, lastLogin |
| `staffAssignments` | restaurantId, staffId, duplicated staffName/role, area NAME, tableId (actually table NAME or `All`), date/time, isHelper, helper sessionId |
| `helperSessions` | restaurantId, requesterStaffId, acceptorStaffDocId, names, status, startTime/endedAt |
| `inventory` | restaurantId, name, unit, currentStock, totalReceived, unitCost, parLevel, duration, isPerishable |
| `inventoryLogs` | restaurantId, itemId/name/unit, INWARD or USAGE, quantity, unitCost, date, optional orderId |
| `billingConfig` | document ID restaurantId; header, footer, taxSettings, extraCharges |
| `notifications` | restaurantId, type/title/message, navigation link, metadata, read, createdAt |
| `reviews` | read by dashboard only; no creation UI/API found |
| `integrations` (dormant) | deterministic restaurant/provider ID, provider credentials, status, metrics, itemMappings |
| `integration_logs` (dormant) | job/provider outcome, sanitized summary, timestamp and expiresAt strings; no deployed TTL policy supplied |
| `test-probe` | used only by the live write probe |

```text
Tenant/admin -- restaurantId --> operational documents
Area.name --> Table.area
Table document --> many TableSessions --> many Orders
Order items --> MenuItem.id; MenuItem.category --> Category document
Menu recipe ingredient NAME --> Inventory.name
Payment.orderIds --> many Orders
Staff document --> many StaffAssignments <-- HelperSession
Customer phone --> earned points on Orders <-- redemption source increments
```

No soft deletion, generalized audit trail, schema migrations, explicit uniqueness constraints or cascade cleanup are implemented. Document IDs and human-readable order/employee IDs are different concepts. Display order numbers use a small random space and are not unique database keys.

## API conventions and inventory

All active business routes are unauthenticated. Path/body restaurantId values are supplied by callers, not derived from a verified principal. `/auth/verify-session` verifies a token provided in its body, but it is not middleware protecting any other route. This is a known defect, not a convention to extend.

Except `/health`, prefixes below are `/api`. Reads usually return `{ok:true, <resource>:...}`; order creation/status return raw order objects. Errors vary between `{error}` and `{ok:false,error}`; several leak `err.message`. Many list endpoints are unbounded and client-side paginated. JSON is parsed globally; media routes use Multer multipart.

| Group | Methods and paths | Input / behavior / caller |
|---|---|---|
| Admin auth | POST `/auth/admin-login`, `/auth/admin-signup`, `/auth/google-login`; GET `/auth/verify-tenant/:restaurantId` | email/password; restaurantName; Google credential; tenant lookup. LoginPage/gatekeepers. Login returns restaurantId, no admin session |
| Staff auth | POST `/auth/staff-login`, `/auth/staff-verify`, `/auth/verify-session` | phone-only legacy login; restaurant/name/phone/employeeId match; token verification. Gatekeepers use latter two |
| Profile | GET/PUT `/admin/profile/:restaurantId` | profile fields; updates use a field allowlist; AdminApp/ProfileSidebar |
| QR/layout | GET `/tables/resolve/:qrToken`, `/tables/all/:restId`; POST `/tables/:restId`, `/tables/:restId/:tableId/regenerate-qr`; DELETE `/tables/:restId/:tableId`; GET/POST `/areas/:restId`; DELETE `/areas/:restId/:areaId` | table/area names, capacity; QR token generated server-side; all-tables GET also backfills missing tokens. TableManagement, menu, staff |
| Sessions | POST `/sessions/join`, `/sessions/:sessionId/login`, `/sessions/:sessionId/force-close`; GET `/sessions/:sessionId/bill`; legacy POST `/auth/table-login` | join: restaurantId/tableDocId/tableName/qrToken; login: name/phone. Participant login uses a transaction; joining does not. Customer menu/staff |
| Orders | POST `/orders`; PATCH `/orders/:id/status`; GET `/tables/active/:restId`, `/orders/history/:restId`, `/orders/:restId` | item snapshots and client total, optional session/loyalty fields; status/prepTime. Active groups capped at 100 orders; history at 150 before sorting; admin order list is a lossy projection |
| Analytics | GET `/dashboard-stats/:restId`, `/analytics/item/:restId/:itemName` | period query parameters; scans orders and aggregates in memory; HomePage/MenuManagement |
| Media/catalog | POST `/upload/image/:restId`; GET/POST `/menu/:restId`; PUT/DELETE `/menu/:restId/:itemId`; GET/POST `/categories/:restId`; PUT/DELETE `/categories/:restId/:categoryId` | multipart image/model plus menu fields and JSON-stringified ingredients; category name/icon/priority; menu, staff and admin |
| Marketing | GET/POST `/banners/:restId`, PUT/DELETE `/banners/:id`; GET/POST `/promos/:restId`, DELETE `/promos/:id`, POST `/promos/apply` | banner data URL/link/expiry; promo definition; apply takes phone/code/orderAmount/tableNumber, checks expiry/minimum/previous use, writes a Redeemed order |
| Loyalty | GET/PUT `/loyalty/:restId`; GET `/loyalty/history/:restId/:phone`, `/loyalty/balance/:restId/:phone`, `/loyalty/crm-balances/:restId`, `/tables/discount/:restId/:tableName`; POST `/loyalty/redeem-preview`, `/loyalty/redeem` | rules; phone; pointsToRedeem and tableNumber; rewardsEngine calculation and batches; menu/PromotionApp/staff |
| Staff/schedules | GET/POST `/staff/:restId`, PUT/DELETE `/staff/:id`; GET/POST `/staff-assignments/:restId`, PUT/DELETE `/staff-assignments/:id`; GET `/helper-sessions/:restId/:staffId` | directory and assignment objects; admin/staff; helpers otherwise use sockets |
| Calendar | GET/POST `/calendar/:restId`; DELETE `/calendar/:id` | event title/date/start/end, guest/contact/table fields; CalenderApp |
| Inventory | GET/POST `/inventory/:restId`; PUT/DELETE `/inventory/:id`; POST `/inventory/inward/:restId`; GET `/inventory-logs/:restId`, `/inventory/analytics/top-used/:restId` | create quantities/cost; restock itemId/quantityReceived/unitCost; edits addOnQuantity/addOnDuration; Inventory |
| Billing/payment | GET/PUT `/billing-config/:restId`; POST `/payments/:restaurantId` | header/footer/tax/charges; orderIds/method/amount/tableNumber/orderNumber/paymentMode/discountPercent; billing settings, staff, menu |
| Notifications | GET `/notifications/:restId?limit=30`; PUT `/notifications/:id/read`, `/notifications/:restId/mark-all-read`; DELETE `/notifications/:id` | NotificationBell; read status is shared per restaurant |
| Health | GET `/health` | constant success response; does not probe dependency readiness |

The unmounted `/api/integrations` router defines POST `/connect`, `/toggle`, `/webhook/:provider?rid=...`; GET `/:restaurantId`, `/catalog/:restaurantId/:provider`, `/menu-items/:restId`, `/failed-jobs?restId=...`; GET/POST/DELETE `/throttle/:restId`; GET/POST `/mapping/:restId/:provider`; POST `/retry-job/:jobId`. It cannot currently serve these requests. Before mounting, fix authorization, raw-body handling, route ordering, idempotency and real provider contracts. Do not treat mounting alone as completing integrations.

## Authentication, roles and state

- Admin: email/password equality query or Google access-token tokeninfo email lookup, then localStorage `restaurantId`. No admin JWT/cookie, expiry, refresh, revocation or verified session. Signup stores plaintext password and checks duplicate email with a nontransactional query.
- Staff/kitchen: four matching fields issue a JWT expiring in four hours. Browser saves `staff_user` or `kds_staff_session`, rechecks `/auth/verify-session` on load, and schedules local logout. Network failures allow local resume. Returned decoded JWT identity is not bound back to the saved profile. Business requests do not send/enforce the token.
- Customer: table-session name/phone registration and localStorage `menu_session_*`; no phone verification or customer token.
- UI roles offered in staff directory: Waiter, Ground Manager, Main Manager, Cleaner; helper assignments use Helper. No server RBAC matrix or chef-only gate.
- React state is component-local; server data is manually fetched and refreshed on socket events. No query cache or common error/retry layer. Admin navigation is in-memory string state, not URL routes.
- Cart key: `cart_${restaurantId}_${tableId}` (not session-scoped). Customer logout calls `localStorage.clear()`, affecting other interfaces on the same origin.

## Core flows and business contracts

1. **QR / shared table bill:** TableManagement generates `/menu.html?t=<opaque token>`. Menu resolves token, joins/creates active session, registers participant, stores identity locally, fetches menu/config and session bill. Legacy `q` base64 restaurant/table links are also accepted. First participant becomes host in a Firestore transaction.
2. **Customer order:** local cart -> POST `/orders` -> order document -> `new_order` in `restaurant:<id>` room -> kitchen/staff update; menu refetches shared bill. A process-local 30-second timer changes New to In-Progress with prepTime 20.
3. **Kitchen:** gatekeeper -> history fetch -> socket updates -> PATCH status or `item_ready` event -> Firestore -> restaurant broadcast. `readyItemNames` tracks names, not distinct line/quantity completion.
4. **Staff manual order:** selected table/staged cart -> join session -> POST `/orders` using Walk-in Guest and a sentinel phone -> same downstream order flow. Session join failure does not block creation.
5. **Customer payment:** UPI URI or cash request -> customer claims payment -> `payment_confirmation_request` -> staff receives `payment_pending` -> emits `staff_confirm_payment` -> payment document, Paid orders, stock deduction, loyalty earning, redemption consumption, session closure, `payment_confirmed`. No payment gateway confirmation exists. "Net Banking" uses the same UPI URI.
6. **Staff checkout:** currently PATCHes every order Paid, then POSTs `/payments/:restaurantId`. Both paths perform settlement side effects; this is a confirmed duplication bug.
7. **Rewards:** earning is computed at settlement from summed order totals minus pending table discounts. Highest spend tiers are consumed first; result/expiry/rule snapshot is written on the last order in the batch. Redemption reads unexpired earned-minus-consumed batches sorted by earliest expiry and increments source consumption, while adding a zero-value Redeemed order. Preserve earning-before-redemption-consumption ordering when fixing settlement.
8. **Inventory:** settlement looks up current recipes by menu NAME, combines ingredient quantities by ingredient NAME, finds inventory by case-insensitive name, then batches decrements and USAGE logs. Recipe units support basic g/kg and ml/l conversions. This does not reserve stock or prevent negative balances.
9. **Admin edits:** feature form -> direct REST callback -> Firestore -> refetch and sometimes a socket event. Menu/profile/invoice media use Cloudinary; banners use data URLs. CRUD deletes generally do not clean up related records/media.
10. **Reservations/helpers:** calendar events are persisted, with a browser 15-minute reminder and server 24-hour/30-minute reminder sweeps. Helper accept creates a session and temporary assignments; end deletes assignments. These are not durable employee work logs.

Order active statuses: `New`, `In-Progress`, `Ready`. Manual status allowlist: `In-Progress`, `Ready`, `Paid`. Other code recognizes `Completed`, cancellation spellings, and `Redeemed`, without a consistent state machine. Preserve redemption records' exclusion from live food-order views.

## Realtime and background work

- Clients join `restaurant:<restaurantId>` without identity checks. Customers receive restaurant-wide payloads, including other tables' full orders. Filtering in the UI is not authorization.
- Events include new_order/order_updated/item_ready, menu_updated/offers_updated/layout_updated/staff_updated, waiter_call/cash_payment_request, payment_pending/payment_confirmed, helper lifecycle, session lifecycle, analytics_update and new_notification.
- MenuApp does not listen to menu_updated or session_closed. Staff does not refresh selected-table discounts on offers_updated. Some admin components join once outside `connect`, so reconnect does not restore room membership. Kitchen joins on reconnect but does not refetch missed orders there.
- Core process timers: 30-second order advancement; eight-hour helper expiry; ten-minute idle-session sweep expiring sessions older than 90 minutes with no orders; five-minute calendar reminder sweep. Timers are not durable/leader-elected.
- No active general cache or queue. Staff auth limiting uses a process-local Map. Redis/BullMQ code is dormant; if mounted, its worker runs inside the same Node process, not an explicitly separate worker service.

## Integrations and failure behavior

- Firestore is essential for nearly all operations. P0-01 requires explicit environment targeting; cloud credentials are externally configured, never automatically loaded from the packaged service-account file. Local emulator configuration is supplied and isolated tests passed.
- Cloudinary failures block media uploads; there is no upload/Firestore transaction or asset deletion workflow.
- Google failures block Google login; tokeninfo request has no explicit timeout or audience/email-verification check. The constructed OAuth2Client is unused.
- UPI/WhatsApp are browser deep links. WhatsApp opens a composed message; it is not a server messaging service. Normalized ten-digit customer phones are passed to wa.me without restoring a country code.
- Google fonts, remote fallback images and html2pdf CDN affect presentation/PDF availability. No asset integrity/CSP configuration was found.
- Delivery integrations: catalog is hardcoded with random latency, outbound provider pause is a TODO, credentials are marked connected without a provider handshake, and saved item mappings are not consumed during ingestion.

## Configuration and operation

| Variable | Purpose / supplied configuration |
|---|---|
| `PORT` | Backend listener, default 5000; name present in backend .env |
| `GOOGLE_CLIENT_ID` | OAuth client construction; present; actual login uses tokeninfo directly |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Backend media configuration; names present |
| `JWT_SECRET` | Staff JWT signing; required explicitly with no fallback; absent supplied configuration now fails closed |
| `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD` | Dormant integration module; names absent from supplied backend .env |
| `VITE_GOOGLE_CLIENT_ID` | Public OAuth client ID; present in frontend .env |
| `VITE_BACKEND_URL`, `VITE_FRONTEND_URL` | Build-time API/socket and QR origins; absent from supplied frontend .env; same-origin production/current-host local defaults apply unless injected |
| `NODE_TLS_REJECT_UNAUTHORIZED` | P0-01 removed the override; startup rejects an externally supplied value of `0` |

Frontend commands now include raw typecheck, explicit known-debt check, origin/casing tests and four-entry build verification. Backend main/start point to server.js; test runs the isolated Node harness and check:syntax only parses files. P0-01 restored platform-correct dependencies and added pinned emulator CLI tooling; see runbook for exact commands.

Vite production input now includes all four entries. TypeScript remains a separate explicit command; raw typecheck has 37 known unused diagnostics. Calendar, Inventory and StaffGatekeeper use centralized origins; production artifact and origin/casing tests passed.

A baseline CI workflow is now supplied but has not run on a remote CI host. No actual hosting target, reverse proxy, TLS termination, process manager, backups or production resource limits are verified. Inspect deployment infrastructure separately before making production claims.

## Known issues requiring special care

Severity reflects impact in the supplied source; exploitability in a deployment depends on reachability and infrastructure.

| Severity | Finding and evidence | Recommended direction |
|---|---|---|
| CRITICAL | server.js business APIs/socket handlers lack auth, role and ownership checks; arbitrary doc IDs and tenant IDs are trusted; customer sockets receive restaurant-wide PII | Authenticate principals, derive tenant scope, enforce per-action roles/ownership and restrict customer rooms |
| CRITICAL | Plaintext admin passwords and populated private-key file remain; P0-01 fixed TLS-disable/JWT fallback but did not implement auth or rotate credentials | Implement proper password hashing/migration and authorization; preserve verified TLS/secret startup guards; assess credential exposure and rotate where needed |
| CRITICAL | StaffApp handleCheckout triggers Paid PATCH and payment POST; both deduct stock/earn loyalty/close session; other settlement paths also lack replay guards | One idempotent settlement operation with transactional invariants and durable side effects |
| HIGH | Orders/payment amounts, item prices and discounts are client-controlled; order/session ownership and valid lifecycle not checked | Validate schemas and recompute prices/discounts/settlement totals server-side |
| HIGH | Payment record is written before independent order updates; failures are swallowed and success is broadcast; repeated settlement rewrites points/expiry | Atomic settlement or explicit recoverable state machine; acknowledgement only after durable success |
| HIGH | Three billing calculations disagree; receipts ignore discounts and differ on service-charge taxation; zero GST saves as 5 because of `|| 5` | One tested authoritative billing calculation, immutable bill snapshot, explicit zero handling |
| HIGH | Session join is query-then-add, permits duplicate active sessions; discounts/staff bill remain table-name scoped; closed sessions can receive new orders | Transactional session identity, verified QR membership, session-scoped orders/discounts/payment and close handling |
| HIGH | Redemption and promo eligibility reads happen outside batches; concurrent requests can overspend/reuse; order creation catches redemption-read failure and continues | Transactional eligibility and consumption, idempotency, fail closed |
| HIGH | rewardsEngine writes all earning to last order regardless of payer; phone checked from first nonempty order; mixed-customer/manual orders ambiguous | Define payer/host/split attribution and write explicit customer ledger identity |
| HIGH | inventoryEngine aggregates different units before conversion; 100g + 1kg becomes 0.101kg; restock read-modify-write races and separate log writes | Convert each recipe quantity to canonical units before summing; transactional restock/logs; stable ingredient IDs |
| HIGH | Multer uses unbounded in-memory uploads with no server type validation; generic upload is public | Authentication, ownership, byte/count/type limits and controlled media formats |
| HIGH | Active tables/history/notifications limit before chronological ordering; 100-order active cap can silently omit part of an unpaid bill | Indexed ordered pagination; complete active-session billing queries |
| HIGH | Integrations router unmounted; if mounted as suggested, `/:restaurantId` shadows `/failed-jobs`, global JSON parser loses raw webhook bytes, and queue/worker writes have no dedupe | Complete subsystem deliberately with provider contract tests and correct middleware/route order |
| FIXED P0-01 | Four entries build; kitchen CSS exact case and centralized feature origins verified | Deployed HTTPS/WSS and browser business E2E still require staging tests |
| HIGH | Staff receipt HTML interpolates selectedTable directly into a title passed to document.write | Escape interpolated data or construct print document with safe DOM operations |
| MEDIUM | Reward-store Unlock adds normal full-price cart item; promo applicableItemId is ignored by apply endpoint; no server unlock redemption operation | Define and implement actual reward-item and item-specific promo rules |
| MEDIUM | Dashboard expense is income * 0.65; trending rating hardcoded; revenue uses order subtotal rather than recorded payments; Redeemed records inflate order counts/lists | Define metrics, label/remove placeholders, aggregate settled financial records |
| MEDIUM | Customer menu lacks session/menu change listeners; stale cart item lookup can throw before order try/catch; local logout clears other apps' keys | Reconcile lifecycle events, validate restored cart, namespace storage cleanup |
| MEDIUM | False-success frontend mutations often ignore response.ok; socket payment requests exist only in memory; reconnect resync incomplete | Shared response handling, rollback/refetch, persisted pending actions and acknowledgements |
| MEDIUM | In-process timers lose work on restart; calendar flags can be marked sent after notification failure; timezone logic mixes UTC/local date keys | Durable scheduled jobs, retryable delivery records and explicit restaurant timezone |
| MEDIUM | Per-item menu lookups and per-ingredient full inventory reads; unbounded reports; heavy eager imports including dynamic Lucide namespace | Stable lookup maps, indexed bounded queries, code splitting and measured bundle optimization |
| MEDIUM | Raw TypeScript still fails with 37 unused declarations; P0-01 baseline safety tests exist but business regressions do not yet | Explicit known-debt check prevents new diagnostics; add P0-02+ auth/settlement/concurrency/billing coverage |
| LOW | Duplicate staff-verify/calendar-delete routes, large commented-out AdminApp, unused apiFetch/packages/constants, misleading variable names | Remove dead paths after coverage; clarify contracts and names |

Further details: source consumption breakdown is calculated but stored as an empty array by `/loyalty/redeem`; some body spreads allow overwriting restaurantId. Category/area/staff/table deletions leave dangling references. Inventory usage depends on current recipes/names rather than an order-time recipe snapshot. Notifications advertise more event types than the backend creates (new order, REST payment and calendar reminders are wired). Helper assignment deletion erases rows used by the working-logs UI.

## Historical validation performed during original analysis (2026-09-18)

- No application source, configuration, dependency, schema or live data was modified. Only this file was created.
- Node syntax checks passed for server.js, integrations.js and the three engines.
- `node node_modules/typescript/bin/tsc --noEmit --pretty false` in frontend failed with 37 unused-declaration diagnostics. It does not validate CSS import casing.
- In-memory Vite build (`write:false`, equivalent three-entry configuration, no config-file bundling) failed on the existing esbuild installation: Windows x64 binary present, macOS x64 required. No dependency repair was attempted. This is an environment failure, not proof of a successful production build.
- Isolated in-memory calculation probes: subtotal 1000, discount 100, exclusive GST 5%, service 10%, no extras gives checkout 1040 versus receipt 1150; mocked inventory deduction gives 0.101kg for 100g + 1kg rather than 1.1kg.
- No live API calls, credential validation, database reads/writes, security exploitation, browser E2E, provider contract tests, or current vulnerability audit were performed.

At original analysis, backend npm test exited with "no test specified" and no tests existed. P0-01 replaced that script with the isolated baseline harness described above. Business-flow auth/settlement/rewards/stock/concurrency/E2E coverage is still future work, not implied by baseline tests.

## Unresolved business and deployment questions

1. Is this a deployed application's exact source or a transferred development snapshot? Where are deployment, backups, Firestore rules/indexes and monitoring maintained?
2. Who earns shared-table points: host, payer, each participant, or last ordering customer? How should staff-entered guest orders participate?
3. Are staff-entered reduced payments discounts or partial settlements? Should a single Paid order close a session with other unpaid orders?
4. Can promos and loyalty stack or exceed subtotal? Does item-specific promotion apply only to that item's quantity? When is a promo consumed/refunded?
5. Is reward Unlock meant to exchange points for a free item, a discount, or merely reveal an item?
6. Should inventory deplete at preparation, delivery, or payment? How are voids, refunds, wastage, recipe changes and negative stock handled?
7. Which staff roles may settle, change stock, see customer data, and use KDS? Is phone-only legacy login still needed?
8. What is the agreed billing formula, tax/service-charge treatment, rounding rule, extra-charge applicability and invoice numbering policy? This review assesses consistency, not tax-law compliance.
9. What happens to unpaid orders and discounts on force-close, QR rotation, table deletion or the next sitting? Should legacy QR links remain valid after rotation?
10. Are real aggregator partner APIs/credentials available? Where are verified webhook schemas and the intended audit/TTL policies?
11. Which Node version/platform and API/frontend origins are supported? Should the unrelated Known.RN rules be replaced?

## Conventions and future-change guardrails

- Follow the existing React/Express/Firestore architecture unless the user authorizes a migration. Do not infer MongoDB/Appwrite usage from unused dependencies.
- Backend engines are CommonJS with dependency injection through arguments. Frontend is TSX/ES modules; prefer shared validated domain types over extending pervasive `any`.
- Existing `_id` versus `id` response shapes differ: KDS/session order consumers expect `_id`; most CRUD consumers expect `id`; admin order `id` is a display number. Preserve or migrate consumers together.
- Keep canonical menu price/quantity snapshots, payment totals, receipts and loyalty basis aligned; changing one affects menu, staff, admin analytics and inventory.
- Preserve earning-before-consume sequencing until replaced by a transactional design. Do not silently reinterpret existing points or expiry snapshots.
- Validate every affected tenant/session relationship. Public menu discovery must never grant administrative access or restaurant-wide customer visibility.
- Coordinate socket payloads and consumers when changing endpoints or statuses. Reconnect/refetch behavior is part of correctness.
- QR rotation should invalidate the intended access paths and isolate subsequent sittings; legacy QR fallback and table-name grouping need explicit migration decisions.
- Introduce durable idempotency before adding more payment/provider retry paths. Existing batch writes alone do not prevent concurrent eligibility races.
- Do not run backend/test.js, server.js timers, or cloud diagnostic scripts as read-only verification. The retained update-ip.cjs helper now only previews LAN settings; starting the LAN launcher is a separate explicit operation.
- Keep secrets out of frontend VITE variables and this document. Update this context when architecture or verified behavior changes; remove resolved issues instead of accumulating stale claims.
