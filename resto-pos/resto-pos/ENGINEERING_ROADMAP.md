# Reztro Engineering Roadmap

## Owner-approved 11-step roadmap

Approved 3 December 2026. This is the current development sequence. Steps 1 and 2 are complete. Step 3 is complete within its accepted local scope. Step 4 is in progress. Steps 5–11 are planned and each requires separate authorization before implementation. The owner-approved sequence and current scope are recorded in the [decision register](DECISION_REGISTER.md#owner-approved-11-step-development-sequence--2026-12-03).

### Step 1 — Core foundation

**Complete.** Retain the verified repository, build and disposable development foundations. [Foundation evidence](P0_01_COMPLETION_REPORT.md)

### Step 2 — Customer QR ordering

**Complete.** Preserve the accepted QR discovery, customer ordering, authoritative order and sitting workflows. [Ordering and sitting evidence](P0_03_ACCEPTANCE_MATRIX.md)

### Step 3 — Company Portal and security

**Complete within the accepted local scope.** Preserve B1 security, B2 Company Portal and the existing D05 settlement contract. Production qualification and the open QA observations remain separate gates. [B1 acceptance](docs/B1_INDEPENDENT_REACCEPTANCE_V3_2026-12-02.md) · [B2 acceptance](docs/B2_FINAL_PLATFORM_ACCEPTANCE_2026-12-03.md)

### Step 4 — Kitchen Display System and all-application authentication correction

**In progress.** Follow the owner-approved order.

1. **4A** delivered the durable kitchen lifecycle and passed independent reacceptance.
2. **4A-AUTH** passed independent reacceptance across all five application sessions. QA-001 is closed in that scope.
3. **4A-ACCESS** passed independent V5 reacceptance on 6 December 2026. **4A-F1** additive public identifiers passed independent Remediation V2 reacceptance on 11 December 2026. **4A-F2** is limited to employee presence synchronization and passed developer verification on 11 December 2026. Preserve existing authentication and authorization, including individual email/password sign-in and the fixed four-hour employee session limit. Individual PINs, shared department credentials and mandatory Staff/Kitchen device authorization are outside the approved scope. Restaurant Admin device authentication, device management, device revocation and device recovery are deferred to Step 6A. [V5 verdict](docs/STEP_4A_ACCESS_INDEPENDENT_REACCEPTANCE_V5.md) · [F1 verdict](docs/STEP_4A_F1_INDEPENDENT_REACCEPTANCE_V2.md) · [F2 developer verification](docs/STEP_4A_F2_EMPLOYEE_PRESENCE_IMPLEMENTATION.md)
4. **4A-F3** is independent acceptance of employee presence and preservation of the existing authentication, authorization and session requirements. The owner authorized 4A-F3 after successful 4A-F2 developer verification. Step 4 is closed to additional authentication features.
5. **4B** delivers the approved operational KDS enhancements, including the timer preservation requirements below.
6. **4C** delivers the premium light and dark experience, followed by the owner's rendered usability review. The timer preservation requirements apply to both views.
7. **4D** independently accepts all Step 4 scope and gates Step 5.

**4B and 4C timer preservation.** Preserve the editable preparation timer with seconds and minutes. Default the customer-facing ETA to 20 minutes and synchronize the estimate with Customer QR. Timer expiry leaves the order's preparation status unchanged. Marking an order Ready remains an explicit authorized action.

[Step 4 implementation plan](docs/STEP_4_KDS_IMPLEMENTATION_PLAN.md) · [4A remediation](docs/STEP_4A_REMEDIATION.md) · [4A-AUTH pending work](docs/STEP_4_PENDING_WORK.md)

### Step 5 — Billing and invoicing

Deliver authoritative billing, tax calculations, rounding, invoice generation and financial integrity. Apply D06 only after owner/accountant approval of unresolved tax and billing rules. Use immutable, versioned financial snapshots and preserve settled history. [D06](DECISION_REGISTER.md#d06--billing-tax-charge-and-invoice-policy)

### Step 6 — Remaining dashboard UI/UX and functional enhancements

6A Restaurant Admin, 6B Staff Dashboard, 6C Customer QR Menu, 6D Company Portal, 6E cross-application design consistency and 6F independent functional and visual acceptance.

**Step 6A** includes Restaurant Admin device authentication, device management, device revocation and device recovery. [Owner scope decision](DECISION_REGISTER.md#owner-approved-4a-f2-increment-1--11-december-2026)

Consolidate Staff Management and Access Management into one Restaurant Admin module. Preserve employee onboarding, profiles, IDs, department permissions, account controls, password recovery, assignments and logs, with all existing permissions and security boundaries. Review how employee presence is presented and keep account activation and live presence distinct.

For each application, research international competitors, inventory every existing feature, identify high-value additions and obtain owner approval of visual references. Preserve working functionality and fit the responsive design to the application's operational needs. Verify actual rendered screenshots and obtain independent acceptance. Share design conventions where appropriate and let each layout fit its workflows.

### Step 7 — Cross-application integration QA

Exercise all five applications as one restaurant system using real authenticated workflows and disposable database state. Verify onboarding, subscription controls, menu creation, tables and QR generation, guest and staff ordering, KDS preparation, notifications, Admin visibility, billing and invoicing, D05 payments, authorization, concurrency, restart recovery and historical integrity. Assert durable state as well as observed responses. Continuous integration tests remain required throughout Steps 1–6 and all later development.

### Step 8 — Remaining payment functionality

Implement approved payment enhancements, reconciliation, transaction recovery and applicable security and compliance requirements. Retain existing D05 behavior until explicitly superseded by approved requirements. Run a complete targeted order-to-invoice-to-payment integration acceptance after the changes.

### Step 9 — Production infrastructure and readiness

Multi-instance employee presence support is a deployment dependency for any topology that distributes employee Socket.IO connections and Admin reads across API instances. Qualify shared presence and recovery before enabling verified presence in that topology.

Prepare secure deployment, credential security, CI/CD, monitoring, performance, database indexes, infrastructure, backups and disaster recovery. Verify those preparations and revalidate them after Step 10. Commercial release requires separate approval after qualification and a controlled restaurant pilot.

### Step 10 — Full offline functionality and third-party integrations

| Proposed subphase | Scope |
| --- | --- |
| 10A | Offline architecture and local restaurant server. |
| 10B | Eligible offline Restaurant Admin, Staff, KDS and Customer QR operations. |
| 10C | Local database, durable sync, conflict resolution and recovery. |
| 10D | Third-party integration architecture. |
| 10E | Swiggy integration, subject to authorized access. |
| 10F | Zomato integration, subject to authorized access. |
| 10G | Combined offline, integration and financial-integrity acceptance. |

Provider targets include authorized external order ingestion, duplicate webhook prevention, menu and item availability sync, kitchen routing and KOT, supported acceptance and preparation updates, outlet mapping, channel reporting, and settlement, commission and reconciliation records. Capabilities depend on official provider contracts, commercial eligibility, authorized API access and technical documentation. Use authorized provider interfaces only. Exclude unofficial APIs, scraping and unauthorized access. Record authorized middleware alternatives if direct access is unavailable. New Swiggy or Zomato order ingestion and online payment verification require external connectivity. Keep current domain contracts compatible with offline sync and integrations. Implementation is deferred to Step 10.

### Step 11 — Final comprehensive QA

Plan a minimum five-day qualification cycle and extend it while unresolved defects remain.

| Day | Qualification scope |
| --- | --- |
| 1 | All applications, features and UI/UX. |
| 2 | Complete interconnected workflows. |
| 3 | Security, authorization and financial integrity. |
| 4 | Offline operations, synchronization and third-party integrations. |
| 5 | Performance, concurrency, physical devices and release qualification. |

Revalidate production readiness after offline and third-party integration work. Complete professional human security review before commercial release. A controlled restaurant pilot and commercial release are separate approval gates after Step 11. [Continuous verification and evidence](TEST_STRATEGY.md#continuous-verification-and-milestone-gates)

## Previous-to-revised milestone mapping

The original Step 1–4 labels and technical milestone IDs in historical evidence retain their meaning. The table maps recorded earlier scopes to current milestones. The available record identifies the later original work by scope and historical IDs.

| Previous milestone or workstream | Revised roadmap |
| --- | --- |
| Step 1 foundation, P0-01 | Step 1, same label and accepted local evidence. |
| Step 2 QR ordering, P0-03A/B | Step 2, same label and sitting/ordering evidence. |
| Step 3 security and Company Portal, P0-02, PLATFORM-01, B1/B2 | Step 3, same label and accepted local scope. The separately tracked all-app session correction is 4A-AUTH. |
| Step 4 KDS and P0-03C preparation | Step 4, with 4A reacceptance, 4A-AUTH, operations, Adaptive Bento, owner review and independent 4D in order. |
| Authoritative billing and tax, P0-04 and D06 | Step 5. |
| Remaining dashboard modernization, Phase 0.7/P2 UI/UX work | Step 6, with five application/design slices and independent acceptance. |
| End-to-end regression and reconciliation, P1-01/P1-03 and prior acceptance gates | Continuous testing plus Step 7 integration QA, Step 8 payment acceptance and Step 11 final qualification as applicable. |
| Remaining payment and reconciliation, P0-05/P1-02 and provider payment scope in P3-01 | Step 8. The accepted D05 flow stays in service. |
| Deployment and operations, P1-03/P2-01 | Step 9, revalidated in Step 11. |
| Offline and delivery integration, P2-02/P2-03 and delivery scope in P3-01 | Step 10, including Swiggy and Zomato. |
| Prior final five-day QA and release gates | Step 11, followed by separately approved controlled pilot and commercial release. |

Earlier timelines and P0–P5 priorities below preserve the original planning and acceptance record. Their dated authorization statements apply to those checkpoints. Existing business decisions and deferred feature classifications retain their recorded status.

## Earlier milestones and planning record

## PLATFORM-01C-A review checkpoint — 2026-10-09

The owner authorized only the backend foundation: configuration read/preview, controlled versioned subscription and tenant-exception mutations, audited account controls and real regression evidence. The existing Company Portal remains unchanged. Exact status, commands and limitations are in PLATFORM_01_ACCEPTANCE_MATRIX.md.

PLATFORM-01C-B owns full editable controls UI;01C-C and P0-03C require separate authorization. No automatic next phase. Production rollout/index/IAM/load/backup/retention, commercial allocation policy and a universal legacy-write suspension barrier remain explicit follow-ups; no payment gateway, POS billing or settlement work is part of this checkpoint.


## Current checkpoint — PLATFORM-01B (2026-10-09)

P0-03A, P0-03B and PLATFORM-01A are accepted. PLATFORM-01B implements the separate responsive Company Portal, secure owner activation and first-login setup; its final acceptance evidence is in [PLATFORM_01_ACCEPTANCE_MATRIX.md](PLATFORM_01_ACCEPTANCE_MATRIX.md). Whole PLATFORM-01 is not complete.

Sequence: accepted P0-03A → accepted P0-03B → accepted PLATFORM-01A → PLATFORM-01B review → separately authorized PLATFORM-01C → separately authorized P0-03C. Do not automatically begin either later phase. Platform revenue remains configured SaaS agreement metadata, independent of POS sales; payment collection/invoicing and commercial entitlements remain later explicit decisions. Staff checkout stays restricted pending P0-05. No KDS, billing, settlement or payment redesign.

## Historical checkpoint — PLATFORM-01A (2026-10-08)

Owner-authorized sequence:

1. P0-03A — accepted table/sitting lifecycle.
2. P0-03B — accepted authoritative/idempotent ordering.
3. PLATFORM-01A — current platform auth, automatic tenant approval and owner onboarding foundation; see [requirement/evidence tracker](PLATFORM_01_ACCEPTANCE_MATRIX.md).
4. PLATFORM-01B — next, only after review and separate authorization; portal/owner setup UI remains deferred.
5. PLATFORM-01C — later platform work.
6. P0-03C — resumes afterward, separately authorized KDS lifecycle.

01A implements no billing/settlement/KDS lifecycle or subscription payments. It preserves all33 feature classifications and restricted staff checkout. Tenant status affects authorization, not financial history. Normal SaaS approval is distinct from first-platform bootstrap and emergency restaurant owner reset. Legacy reconciliation, approved tier allocations, platform admin management/recovery, retention/key rotation and production deployment gates remain tracked limitations. Stop after01A; do not automatically begin01B or claim whole PLATFORM-01/production/pilot acceptance.

## Historical checkpoint — P0-03B (2026-10-08)

Authoritative/idempotent ordering is acceptance-ready for review: B01–B18 verified in [P0_03_ACCEPTANCE_MATRIX.md](P0_03_ACCEPTANCE_MATRIX.md). Owned catalog snapshots/server subtotal, scoped atomic receipts, current sitting/assignment admission, four lifecycle races, uncertain customer/staff retry and durable authorized projection pass actual emulator89/browser20, preserving accepted security/lifecycle behavior. Local worker failures were traced to absent emulator8085; safe readiness/single-flight/backoff/recovery tests pass.

P0-03 remains incomplete. P0-03C KDS, P0-04 final billing and P0-05 settlement require separate authorization; none was started. Existing KDS process-local timer and financial/deployment gates remain. No GST/tax policy, settlement rewrite or production/pilot readiness is claimed. Staff drawer checkout remains disabled, all33 feature classifications preserved. Stop after B for review; C may be separately authorized with its own acceptance criteria.

## Historical checkpoint — P0-03A (2026-10-08)

Authoritative table/sitting/session slice A is acceptance-ready for review with emulator 68/browser 20 and preserved P0-02 controls; see [P0_03_ACCEPTANCE_MATRIX.md](P0_03_ACCEPTANCE_MATRIX.md). Transactional active sitting, scoped participants/retries, normal/force closure/audit, empty expiry, QR rotation/history, recovery and current-sitting floor projection are verified locally.

P0-03 as a whole remains incomplete. P0-03B ordering, P0-03C KDS, P0-04 billing and P0-05 settlement require separate authorization and their own acceptance work. No order/financial idempotency or production/pilot readiness is claimed. Existing drawer checkout stays restricted and all 33 feature classifications remain unchanged. Stop after slice A; B may be separately authorized after review of the documented migration/deployment limitations.

## Current authorized checkpoint — 2026-10-07

The owner subsequently authorized P0-02 B–F. **P0-02 is complete for its approved application security scope and ready for owner review**, supported by [P0_02_ACCEPTANCE_MATRIX.md](P0_02_ACCEPTANCE_MATRIX.md): 421 verified original requirements and one explicitly approved later durability dependency, no mandatory current-scope security blocker. Backend12/emulator46/frontend20/browser16, known-debt typecheck, four-entry build, inventories and whitespace pass. This supersedes the historical P0-01-only authorization statements below, without changing their original dates or product decisions.

P0-03 is NOT started or automatically authorized. Reztro is not production/pilot/financially ready. Session uniqueness/server pricing/KDS durability remain P0-03; authoritative billing remains P0-04/D06; unified idempotent settlement and staff drawer checkout remain P0-05. Deployment/physical-device/TTL/load/backup gates and unchanged future UI modernization remain required. Owner review and separate P0-03 authorization are the next gate.

Phase 0.6 update (2026-09-19): the owner approved the V1 defaults recorded in [DECISION_REGISTER.md](DECISION_REGISTER.md), with D06 engineering principles approved but exact tax/billing fixtures pending. ONLY P0-01 is authorized. Remaining operational details may be finalized as delegated before related tests/pilot acceptance. Preserve all deferred capabilities using [FEATURE_PRESERVATION_MATRIX.md](FEATURE_PRESERVATION_MATRIX.md); later-phase recommendations below are not implementation authorization.

Status reviewed 2026-09-21: P0-01 local baseline is complete with documented issues. Owner defaults remain dated 2026-09-19. P0-02 and later items below are planned work awaiting separate authorization. See [product specification](PRODUCT_SPEC.md), [architecture decisions](ARCHITECTURE_DECISIONS.md), [test strategy](TEST_STRATEGY.md) and [current codebase](CODEBASE_CONTEXT.md).

## Execution rules and priority meaning

Build complete business flows, not a succession of redesigned pages. Each item includes UI/input validation → API/auth/policy → domain service → Firestore → realtime → all dependent interfaces → errors/recovery → tests. Security infrastructure may be shared, but no flow is accepted until its consumers and failure paths work together.

| Priority | Gate |
|---|---|
| P0 | Blockers before any real restaurant use; required even for a small pilot |
| P1 | Readiness of the selected pilot flows; optional modules become mandatory here if D01 selects them |
| P2 | Commercial SaaS operations, broader frontend modernization/design system and complete offline productization |
| P3 | Scale and growth integrations |
| P4 | AI using verified operational data |
| P5 | AR/3D after adoption and product-market validation |

Priority is not a claim that everything in P1 fits 20 days. The narrow pilot includes P0-01–05 and the defined pilot portions of P1-01–03. P1-04–06 are conditional modules; disable their unsafe write paths and downstream effects if deferred. Product decisions Dxx refer to PRODUCT_SPEC.md; tests Txx refer to TEST_STRATEGY.md. File paths below are existing unless explicitly marked proposed. No estimates include waiting for owner decisions, provider approval or hardware procurement.

Before implementing each item, confirm caller → route/event → engine → collections → emitted event → all subscribers. Record exact contracts and migrations in the implementation change. Risk is impact if implemented incorrectly, not confidence that the work is small.

## UI/UX workstream placement — Phase 0.7

The owner-approved direction in PRODUCT_SPEC.md covers all four interfaces; current screens are not the final design. Preserve every business capability and existing matrix classification while modernizing its presentation.

| Stage | UI/UX scope |
|---|---|
| P0 | Functional correctness, security, billing/payment correctness and essential operational UX required by those flows. No broad redesign in P0-02–05 unless needed for security, correctness or recovery. |
| P1 | Pilot UX hardening, recovery states and usability fixes found during pilot preparation. |
| P2 | Broader frontend modernization and reusable Reztro design system; reframe customer menu, staff and kitchen/KDS; major admin dashboard modernization. |
| Later | AI interfaces, advanced intelligence and optional AR/3D progressive experiences; ordinary ordering remains independent. |

Customer is mobile-first (iPhone/Android); staff is mobile/tablet-first with desktop support; KDS is tablet/desktop operational-display-first; admin is desktop-management-first with excellent tablet and high-quality mobile/iPhone support. Never remove essential functions to fit smaller screens. A separately authorized dedicated design/frontend workstream may start earlier only if it does not destabilize P0 correctness work. P0 remains the critical path; this requirement does not expand the 20-day pilot budget or authorize P0-02.

## P0 — blockers before any real restaurant use

### P0-01: Establish a safe, reproducible implementation and deployment baseline

**Current status:** local baseline complete; the problem statement below records its original motivation. Git checkpoint, safe template tracking, local admin diagnosis and LAN/QR follow-ups are recorded in P0_01_COMPLETION_REPORT.md and the linked runbooks. Deployment/restore and business security remain later gates.

- **Problem:** no automated test harness/CI or deployment definition; local dependencies contain wrong-platform esbuild; staff build entry is absent; CSS import case fails on case-sensitive systems; unsafe TLS/secrets defaults exist.
- **Affected flow:** install/start → all four production interfaces → API connection → deployment/recovery.
- **Relevant files:** `backend/package.json`, `backend/server.js`, `backend/test.js` (do not execute as test), `frontend/package.json`, `frontend/vite.config.ts`, `frontend/tsconfig.json`, `frontend/src/config.ts`, `frontend/src/pages/kitchen/KitchenGatekeeper.tsx`, `frontend/src/pages/staff-dashboard/StaffGatekeeper.tsx`, admin `sub-pages/Calender/CalenderApp.tsx` and `sub-pages/Inventory/Inventory.tsx`; secret-file deployment references without copying values.
- **Database impact:** isolated emulator/staging configuration, rules/index inventory, pre-migration backup and baseline counts; no live schema mutation during harness setup.
- **API impact:** environment validation, safe boot without test-triggered timers, readiness/liveness distinction, bounded requests and exact origins.
- **Realtime impact:** one configured HTTPS/WSS origin; startup/readiness behavior documented.
- **Frontend impact:** four build entries, corrected import casing, centralized URLs, typecheck baseline; no redesign.
- **Risk:** critical, because a mistaken test/deployment target can affect live data.
- **Dependencies:** D01/D13 deployment/data inventory; infrastructure access and credential-exposure assessment. Rotate/revoke exposed credentials through the authorized infrastructure process before public use.
- **Tests required:** T18, T21, T22; clean platform install, all-entry build, startup missing-config rejection, no production test access.
- **Implementation sequence:** inventory environments and preserve baseline → isolate test boot/emulator → repair install/build/typecheck issues → safe configuration/TLS/secrets handling → CI smoke and runbook. Establish this before running business tests; finish deployment proof with P1-03.

### P0-02: Secure every HTTP and socket boundary

**Current status (2026-10-07):** application security acceptance complete; see current checkpoint and requirement-level evidence. Historical problem statement below remains the motivation; deployment and later domain guarantees are not claimed.

- **Problem:** caller-supplied tenant IDs/localStorage gates; plaintext passwords; unused staff JWT protection; public mutation routes and restaurant-wide customer socket data.
- **Affected flow:** provisioning/login → session/role verification → every read/write/event → logout/revocation.
- **Relevant files:** `backend/server.js` all routes/socket handlers, `backend/notificationEngine.js`; frontend `pages/admin/main.tsx`, `LoginPage/Login.tsx`, `AdminApp.tsx`, `ProfileSidebar.tsx`, both staff/kitchen gatekeepers, `MenuApp.tsx`, `utils/apiFetch.ts`, all direct fetch/socket callers; proposed auth/policy/repository modules.
- **Database impact:** additive users/memberships/auth sessions/customer capabilities; controlled credential migration; ownership validation on existing documents; no plaintext fallback.
- **API impact:** default-deny middleware, role/tenant/reference checks, CSRF/session controls, explicit public allowlist, schema/response conventions, server flags closing deferred endpoints, upload limits and login rate limits.
- **Realtime impact:** authenticated handshake, derived rooms, scoped/redacted payloads, command authorization and revocation.
- **Frontend impact:** common authenticated transport and real session checks across four apps; forbidden/expired recovery; scoped guest enrollment.
- **Risk:** critical; partial coverage leaves the application insecure.
- **Dependencies:** P0-01 harness, D02/D03 role/provisioning choices, ADR-02 selection. Restrict incomplete endpoints before extending them.
- **Tests required:** T01–T03, T04, T17, T21; inventory every active HTTP method/path and socket command, including disabled/legacy routes.
- **Implementation sequence:** enumerate access matrix → implement principal/membership/session and provisioning migration → protect all routes/rooms → migrate clients → adversarial cross-tenant/role tests → prove legacy bypasses closed. Do not secure only the visible happy paths.

### P0-03: Make table sessions, orders and kitchen progress authoritative

- **Problem:** duplicate sessions, client-priced orders, null-session staff orders, table-name links, missing close handling, inconsistent status transitions and volatile auto-start timers.
- **Affected flow:** QR/staff table selection → shared sitting → accepted order → KDS preparation → staff/customer updates.
- **Relevant files:** `backend/server.js` table/session/order/status/item-ready handlers and timers; `frontend/src/pages/menu/MenuApp.tsx`, `pages/staff-dashboard/StaffApp.tsx`, `pages/kitchen/KitchenApp.tsx`, admin `sub-pages/TableManagement/TableManagement.tsx` and `sub-pages/OrdersManagement/OrdersManagement.tsx`.
- **Database impact:** transactional active-session pointer, stable references, line/price snapshots, revisions and idempotency receipts; legacy session mapping with ambiguity report.
- **API impact:** schemas, server menu lookup/pricing, participant scope, enforced transition commands, stale/closed-session conflicts; complete session bill queries rather than arbitrary active caps.
- **Realtime impact:** committed events with line/session IDs and revision; all dependents handle menu/session changes; no raw customer PII broadcast.
- **Frontend impact:** reject stale/unavailable cart items safely, block manual ordering after join failure, distinct preparation/financial state, stable KDS line identity, safe namespaced cart cleanup.
- **Risk:** critical; lost/duplicated food or mixed sittings directly disrupt service.
- **Dependencies:** P0-02, D01/D04/D08, shared idempotency/outbox foundation from ADR-05/06/08; can build alongside settlement contracts but not bypass them.
- **Tests required:** T04–T08, T17, T18, T20, T23.
- **Implementation sequence:** approve lifecycle → migrate table/session references → atomic join → authoritative idempotent order service → kitchen transitions → dependent UI/reconnect paths → concurrent/scenario tests. Remove automatic advancement unless approved and durably implemented.

### P0-04: Unify quotes, taxes and receipts

- **Problem:** multiple contradictory calculators, ignored receipt discounts, zero GST becoming 5, ambiguous charge applicability and client-controlled totals.
- **Affected flow:** session lines → approved adjustments → bill quote → checkout review → final receipt/print/export.
- **Relevant files:** `frontend/src/utils/billingMath.ts`, `pages/menu/PaymentModal.tsx`, `pages/menu/MenuApp.tsx`, `pages/staff-dashboard/StaffApp.tsx`, admin `sub-pages/BillingAndTax/` files; `backend/server.js` billing-config/payment/order handlers; proposed pure billing module.
- **Database impact:** currency minor units, policy versions, quote revision and final immutable bill snapshots; conversion/migration validation for string menu prices.
- **API impact:** server quote contract, explicit supported charge/discount fields, config validation and stale-quote conflict.
- **Realtime impact:** bill invalidation/revision events; receipts depend on durable snapshot IDs, not recalculated socket totals.
- **Frontend impact:** one displayed server result across menu/staff/receipt; preserve valid zero values; safely render print data; show policy/price conflicts.
- **Risk:** critical financial correctness; business formula must not be guessed.
- **Dependencies:** D05/D06 examples approved, P0-02, P0-03 order/session contract; pairs with P0-05 before release.
- **Tests required:** T09/T10, T21; approved calculation vectors, invoice parity, XSS-safe print and complete large-session bills within agreed bounds.
- **Implementation sequence:** obtain signed fixtures → pure calculator tests → versioned quote/snapshot service → replace all client calculators → receipt/export parity → stale-config and rounding regressions.

### P0-05: Replace all settlement paths with one idempotent command

- **Problem:** staff checkout Paid PATCHes plus payment POST duplicate stock/rewards; socket confirmation repeats logic; independent writes can partially succeed; customer claims resemble payment proof.
- **Affected flow:** payment request → staff verification → settlement → paid bill/session → receipt → audit/secondary effects.
- **Relevant files:** `backend/server.js` order-status/payment/socket handlers, `inventoryEngine.js`, `rewardsEngine.js`, `notificationEngine.js`; `frontend/src/pages/staff-dashboard/StaffApp.tsx`, `pages/menu/MenuApp.tsx`, `pages/menu/PaymentModal.tsx`; proposed settlement/outbox repositories.
- **Database impact:** durable pending requests, bills/payment references, transactional command receipts/audit/outbox, payment uniqueness by bill, immutable confirmation; safe disabling of legacy stock/reward callbacks if deferred.
- **API impact:** one authorized full-settlement command with expected revision/idempotency key; reject or delegate all direct Paid paths; lookup command result after timeout; reject unsupported splits and tampered amount.
- **Realtime impact:** confirmed only after commit; pending request persists; event retry cannot repeat payment; all socket writes use the same service.
- **Frontend impact:** one checkout request, explicit manual verification, pending/unknown/conflict states, durable acknowledgements before removing tasks, same snapshot receipt.
- **Risk:** critical; highest financial/data-integrity risk in the existing source.
- **Dependencies:** P0-02–04, D05/D07/D08, ADR-06; enabled inventory/loyalty require P1-04/05 before settlement acceptance with those flags on.
- **Tests required:** T11, T13, T17/T18, T21/T23; same-key replay, different-key double cashier, crash boundaries, rollback, repeated events and disabled side-effect tests.
- **Implementation sequence:** enumerate existing effects → implement transaction and durable result → centralize/close old paths → migrate both UIs → introduce dispatcher/reconciliation state → concurrency/fault injection. Do not add gateways before this invariant holds.

## P1 — pilot readiness

### P1-01: Recover service after disconnects and restarts

- **Problem:** missed sockets, volatile pending payments/timers and false-success UI can lose operational work.
- **Affected flow:** accepted order/payment request → disconnection/reload/restart → restored staff/KDS/customer state.
- **Relevant files:** `backend/server.js`, `notificationEngine.js`, all four app entry components and `Notificationicon/NotificationBell.tsx`, `frontend/src/utils/apiFetch.ts`; proposed outbox dispatcher and pending-command storage.
- **Database impact:** durable critical task/outbox records, leases/retries and revisioned snapshots; command retention consistent with recovery window.
- **API impact:** authoritative active state/pending request and command-status reads; safe retries and classified failures.
- **Realtime impact:** authenticated reconnect/rejoin + snapshot reconciliation, deduplication, visible stale state; restart scans committed pending work.
- **Frontend impact:** retain command identity across reload, never report unacknowledged success, actionable retry and service status, preserve pending input.
- **Risk:** high; duplicate payment or invisible food order if recovery is wrong.
- **Dependencies:** P0-02/03/05, D12 outage assumptions, ADR-08/10 stage 1.
- **Tests required:** T17, T18, T20 critical-task cases and T11 timeout cases. T19 autonomous offline tests belong to P2-02/03 unless D12 explicitly pulls them into a re-estimated pilot.
- **Implementation sequence:** durable outbox/pending requests → command outcome recovery → reconnect snapshots in every app → restart/fault injection → approved manual outage runbook. Required for the narrow pilot.

### P1-02: Ship minimum corrections and trustworthy reconciliation

- **Problem:** no consistent void/refund workflow; dashboard invents expenses/ratings and uses order subtotals as revenue.
- **Affected flow:** manager correction → payment/refund trail → daily collections/outstanding balances → drill-down receipt.
- **Relevant files:** `backend/server.js` payments/dashboard/history, `frontend/src/pages/staff-dashboard/StaffApp.tsx`, admin `sub-pages/HomePage/HomePage.tsx`, `sub-pages/OrdersManagement/OrdersManagement.tsx`, billing receipt components.
- **Database impact:** linked correction/refund records, audit reasons/permissions, reconciled financial read model; historical anomalies flagged, not silently “fixed.”
- **API impact:** restricted correction and reconciliation commands, ordered/paginated reports using payment/bill records, business-day boundaries.
- **Realtime impact:** correction/task/report invalidation events; original confirmed history retained.
- **Frontend impact:** manager reason/confirmation flow, clear externally processed vs system-recorded refund status if that limited option is approved, honest report labels and source drill-down.
- **Risk:** high financial/accountability risk.
- **Dependencies:** P0-04/05, D06/D07/D13. Full in-app partial refunds require additional approved allocation policies and time.
- **Tests required:** T13/T16/T21; over-refund rejection, repeat correction, source total reconciliation and midnight boundaries.
- **Implementation sequence:** approve minimal correction policy → implement permitted compensation/reconciliation record → daily payment report → remove unsupported metrics → audit/report fixtures. Required pilot minimum; defer advanced analytics, not basic accountability.

### P1-03: Validate the pilot release and recovery operation

- **Problem:** no supplied deployment, backup/restore proof, operational ownership or four-interface production verification.
- **Affected flow:** deploy/migrate → onboard restaurant → operate shift → incident/restore → reconciliation.
- **Relevant files:** `backend/package.json`, `backend/server.js`, frontend build/config/gatekeepers and relevant flow UIs; proposed deployment/CI/emulator/index/runbook files. Infrastructure is to be inspected, not presumed present.
- **Database impact:** validated migration and isolated restore, approved retention/RPO/RTO, reconciliation queries and feature-flag initialization.
- **API impact:** readiness, telemetry, maintenance/drain behavior, no debug/data leakage and tested deployed origins.
- **Realtime impact:** reverse-proxy/WSS configuration, restart/reconnect and outbox health.
- **Frontend impact:** actual pilot tablet/phone/browser checks, loading/error/empty states, touch/keyboard access, safe print/reprint and trained recovery controls.
- **Risk:** high; passing unit tests alone does not establish restaurant readiness.
- **Dependencies:** all P0, P1-01/02, D01/D12/D13 and deployment access. Selected optional modules must also pass before flags enable.
- **Tests required:** T01–T11, T13, T16–T18, T20–T23 for enabled pilot scope; restore drill and supervised simulated shift.
- **Implementation sequence:** staging deployment → migration/backup drill → all-entry/device smoke → failure/restart exercise → operator training and named incident owner → launch checklist evidence. No launch with unresolved critical failures.

### P1-04: Make inventory movements reliable, if included in the pilot

- **Problem:** mixed-unit arithmetic, mutable name-based recipes, duplicate consumption, lost restocks and no explicit waste/reversal policy.
- **Affected flow:** ingredient/recipe setup → inward receipt → approved consumption trigger → balance/log → correction/report.
- **Relevant files:** `backend/inventoryEngine.js`, `backend/server.js` inventory/menu/settlement handlers, admin `sub-pages/Inventory/Inventory.tsx`, `sub-pages/MenuManagement/MenuManagement.tsx`, `StaffApp.tsx` for failure visibility.
- **Database impact:** stable ingredient IDs, versioned recipe snapshots, canonical units, unique source movements and transactional balances; reconcile existing stock and ambiguous names.
- **API impact:** validated units/quantities, idempotent inward/adjustment/consumption, explicit insufficient-stock policy and permission checks.
- **Realtime impact:** stock/movement revision events and pending-effect alerts; no silent failed deductions.
- **Frontend impact:** unit clarity, reconciliation/count adjustments and reason fields, no fabricated success after failure.
- **Risk:** high; operational stock/cost can drift unnoticed.
- **Dependencies:** P0-02/03/05, D09 and D07 reversal policy; ADR-05/06. Deferred in the default 20-day scope.
- **Tests required:** T12/T13/T18/T23; mixed units, rename/snapshot stability, concurrent inward, duplicate trigger, crash and negative-stock cases.
- **Implementation sequence:** approve trigger/units → reconcile IDs/opening balances → transaction/movement engine → wire one durable trigger → UI/log/report validation → enable flag only after reconciliation.

### P1-05: Make loyalty and promotions consistent, if included in the pilot

- **Problem:** concurrent overspend/reuse, ambiguous recipient, ignored item applicability, lost source breakdown and misleading Unlock behavior.
- **Affected flow:** customer identity → quote eligibility → redemption/promo reservation → settlement earning/consumption → expiry/reversal/history.
- **Relevant files:** `backend/rewardsEngine.js`, `backend/server.js` loyalty/promo/order/payment handlers, `frontend/src/pages/menu/MenuApp.tsx`, admin `sub-pages/PromotionPage/PromotionApp.tsx`, `pages/staff-dashboard/StaffApp.tsx`.
- **Database impact:** explicit customer/rule versions, movement/reservation ledger and source breakdown, transactional usage identities, reconciled opening balances; separate adjustments from food orders.
- **API impact:** authoritative eligibility, idempotent reserve/consume/release, approved stacking/attribution and schedule rules; fail closed on unavailable eligibility.
- **Realtime impact:** session adjustment and balance invalidations refresh every checkout consumer, including staff selected table.
- **Frontend impact:** accurate reward-item semantics, clear unavailable/expired reasons, server-derived quote and explainable history.
- **Risk:** high; monetary discounts and customer balances can be exploited or corrupted.
- **Dependencies:** P0-02–05, D03/D07/D10/D11; approved identity and migration policy. Deferred in default 20-day scope.
- **Tests required:** T14/T15/T10/T11/T13/T23; parallel redemption, identity isolation, schedule bounds, earning/consumption order and refund compensation.
- **Implementation sequence:** settle owner policies → reconcile opening ledger → transactional eligibility/movements → unified quote/settlement integration → all dependent UIs/events → race/reversal tests → gated enablement.

### P1-06: Complete reservations, assignments and reminders where required

- **Problem:** calendar is not a conflict-aware reservation system; helper logs disappear with deleted assignments; reminder success can be recorded despite failure.
- **Affected flow:** reserve → remind → seat/no-show/cancel; assign/help → serve → handover/history.
- **Relevant files:** `backend/server.js` calendar/staff/helper/timer handlers, `notificationEngine.js`, admin `sub-pages/Calender/CalenderApp.tsx`, `sub-pages/StaffManagement/StaffManagementApp.tsx`, `StaffApp.tsx`, `NotificationBell.tsx`.
- **Database impact:** reservation lifecycle/resource identity, retained assignment history, durable reminder jobs/delivery status and timezone fields.
- **API impact:** scoped transitions, overlap/capacity rules if approved, idempotent helper acceptance/end and durable task acknowledgement.
- **Realtime impact:** authorized assignment/reservation/task updates, retryable reminders and reconnect reconstruction.
- **Frontend impact:** distinguish calendar note from confirmed booking; show no-show/seat/conflict states and retained working history.
- **Risk:** medium/high; missed bookings or unintended staff privileges.
- **Dependencies:** P0-02/03, P1-01, D02/D14. Not in default 20-day scope beyond critical order/payment tasks.
- **Tests required:** T03/T06/T18/T20/T23; concurrent helper accept, reservation overlap, timezone reminders and restart replay.
- **Implementation sequence:** choose calendar vs booking scope → domain records/transitions → durable scheduling → UI/handover → time/failure/authorization tests.

## P2 — commercial SaaS readiness

This phase also owns the broader four-interface modernization and reusable design system described above and in PRODUCT_SPEC.md. Scope and estimate that work before implementation; reuse existing React/Vite components where suitable and preserve all business flows, permissions and failure/recovery states. Existing P2 offline work remains on the roadmap.

### P2-01: Productize tenant administration, security operations and support

- **Problem:** controlled pilot onboarding is insufficient for commercial account lifecycle, support, privacy and repeatable deployments.
- **Affected flow:** onboard tenant/users → configure → operate/support → export/retention/offboard → restore.
- **Relevant files:** `backend/server.js` auth/profile/staff/config, admin login/profile/staff screens, `backend/package.json`, `frontend/package.json`; proposed identity administration, migration, CI and deployment assets.
- **Database impact:** auditable invitations/recovery/access grants, tenant lifecycle, retention/export/deletion jobs and tested migration history; backup isolation.
- **API impact:** hardened recovery/invite flows, self-service only when approved, abuse/resource limits, support access controls and export/offboarding contracts.
- **Realtime impact:** membership/version revocation and tenant suspension across active connections.
- **Frontend impact:** real account recovery/onboarding, permission-aware admin, accessible settings and support status; no cosmetic security gates.
- **Risk:** high; cross-tenant support access, data loss and account takeover.
- **Dependencies:** proven pilot, P0/P1 evidence, D03/D13, infrastructure ownership and jurisdiction-specific policy review where needed.
- **Tests required:** T01–T03/T21–T23 plus tenant offboarding/restore, credential recovery abuse and migration compatibility.
- **Implementation sequence:** document support/service objectives → lifecycle/security hardening → automated deployment/migration/restore → controlled second/third tenant rollout → commercial readiness review.

### P2-02: Deliver single-device offline critical operations

- **Problem:** retries and cached pages alone do not support continued order/bill/KOT work offline.
- **Affected flow:** enrolled device loses network → local session/order/kitchen/bill/payment intent → queued journal → reconnect reconciliation.
- **Relevant files:** `frontend/src/pages/staff-dashboard/StaffApp.tsx`, `pages/kitchen/KitchenApp.tsx`, `pages/menu/MenuApp.tsx`, `utils/apiFetch.ts`, `config.ts`, `frontend/vite.config.ts`; `backend/server.js` command services; proposed service-worker/IndexedDB/sync modules.
- **Database impact:** device leases, local-to-server identity mapping, durable sync receipts/conflict records; same business records after reconciliation.
- **API impact:** replay/batch synchronization with per-command outcomes/dependencies, device scope, revision conflicts and approved offline policy versions.
- **Realtime impact:** server accepted results propagate after sync; offline UI explicitly lacks remote-device authority.
- **Frontend impact:** install/cache readiness, durable journal, pending/provisional labels, storage-pressure handling, conflict review and export/recovery procedure.
- **Risk:** high; device loss, duplicate sync, stale pricing or unauthorized offline use.
- **Dependencies:** P0/P1, ADR-10 stage 2, D12 duration/topology/conflicts and D06 numbering. Pull forward only by re-estimating the pilot, not absorbing silently into 20 days.
- **Tests required:** T19 plus T06–T14/T17/T18 for replayed commands, storage exhaustion, refresh/device loss and lease expiry.
- **Implementation sequence:** approve topology/lease/policy → journal + cached assets → order/session commands → KOT/bill/payment intents → sync/conflict UI → offline shift and crash drill.

### P2-03: Deliver shared offline restaurant operation

- **Problem:** separate offline browsers cannot coordinate the kitchen, tables and payment state during cloud failure.
- **Affected flow:** cloud outage → local multi-device order/service authority → local KDS → recovery to cloud without duplicate service/settlement.
- **Relevant files:** same flow consumers as P2-02, backend services and contracts; proposed local authority/relay, deployment/device-enrollment and synchronization code (not currently present).
- **Database impact:** local durable authority and event journal, authority epochs/fencing, reconciliation checkpoints and local backup strategy; datastore chosen after onsite evaluation.
- **API impact:** explicit authority routing/discovery, local authentication/trust, cloud handover and split-brain rejection.
- **Realtime impact:** authenticated LAN channels plus deterministic cloud reconciliation; sockets alone are not durable storage.
- **Frontend impact:** clear active authority/connectivity, consistent shared session/KDS views and degraded fallback when LAN also fails.
- **Risk:** critical architectural/operational complexity: two authorities must not independently finalize one bill.
- **Dependencies:** P2-02, D12 hardware/network/power/security, onsite ownership and separate design review; not a commitment to any particular appliance or database.
- **Tests required:** T19/T11/T18 with internet-only outage, LAN partition, local server restart, cloud/local overlap, clock skew and authority handover.
- **Implementation sequence:** onsite topology proof → select single-authority/fencing model → local persistence/security → LAN vertical slice → cloud sync → destructive-failure/recovery drills → staged deployment.

## P3 — scale/growth

### P3-01: Integrate payments, messaging and delivery providers deliberately

- **Problem:** UPI is manual and WhatsApp is a deep link; aggregator router is dormant with incomplete signatures/routing/deduplication/provider behavior.
- **Affected flow:** payment intent/provider confirmation/refund; opted-in campaign/message; delivery webhook → accepted kitchen order → provider status.
- **Relevant files:** `backend/routes/integrations.js`, `backend/server.js`, frontend admin `sub-pages/Integrations/`, `PromotionPage/PromotionApp.tsx`, menu `PaymentModal.tsx`, staff/kitchen consumers; proposed provider adapters/workers.
- **Database impact:** external IDs, durable ingestion/outbound intents, provider credential references, mappings, consent/preferences and reconciliation records.
- **API impact:** verified raw-body webhooks, provider contracts, callback amount/currency/tenant checks, stable idempotency, real connection health and retry/admin APIs.
- **Realtime impact:** scoped provider progress after durable ingest, delayed/duplicate callback handling and visible reconciliation exceptions.
- **Frontend impact:** distinguish initiated/pending/provider-confirmed/failed states; real integration health; opt-in and campaign approval controls.
- **Risk:** high financial/external side effects and provider reliability.
- **Dependencies:** P0-05, P1 reporting/recovery, D15 provider access and consent, completed contract/security review. Mounting existing router alone is not completion.
- **Tests required:** T11/T13/T18/T21/T24; signatures on exact bytes, callback replay/order inversion, mapping, queue outage, provider timeout and reconciliation.
- **Implementation sequence:** one provider/use case at a time → signed contract fixtures/sandbox → durable ingest/outbox → adapter/UI → replay/failure tests → limited tenant rollout.

### P3-02: Scale outlets, analytics and CRM from measured demand

- **Problem:** single-tenant/outlet assumptions, unbounded queries and weak customer identity cannot support group operations or trustworthy advanced CRM.
- **Affected flow:** group/outlet access → operational aggregation → customer consent/segmentation → cross-outlet reporting.
- **Relevant files:** backend repositories/`server.js`, `rewardsEngine.js`, `notificationEngine.js`, admin `HomePage`, `PromotionPage`, `StaffManagement`, `OrdersManagement` and configuration screens.
- **Database impact:** additive outlet IDs/memberships, consent-aware customer identities, materialized reporting views/indexes and reconciliation; no redefinition of old restaurantId.
- **API impact:** explicit tenant/outlet filters and capabilities, bounded reports/exports and measured caching; global versus outlet loyalty policy if approved.
- **Realtime impact:** outlet-specific rooms, multi-instance fan-out/worker coordination with shared infrastructure when needed.
- **Frontend impact:** clear outlet context, comparison periods and data freshness; prevent accidental cross-outlet actions.
- **Risk:** high tenant scope/migration/cost risk.
- **Dependencies:** stable commercial operations, owner-approved group/loyalty/CRM policies, actual performance/load evidence, D13/D15.
- **Tests required:** T02/T03/T14/T16/T18/T23 plus outlet matrix, aggregate reconciliation and measured load/cost budgets.
- **Implementation sequence:** measure bottlenecks → approve outlet/customer model → migrate/backfill/verify → scope every read/write/event → reports/CRM → scale infrastructure only where measurements justify it.

## P4 — AI

### P4-01: Introduce governed restaurant intelligence

- **Problem:** recommendations are unsafe or misleading while source sales, stock, staffing and customer data are incomplete or fabricated.
- **Affected flow:** authorized analytical question → governed data retrieval → attributable analysis/recommendation → human review; later approved campaign draft.
- **Relevant files:** current backend dashboard/report paths and future reconciled read models; frontend `HomePage`, `Inventory`, `PromotionPage`; proposed AI query/evaluation service, no existing model backend assumed.
- **Database impact:** tenant-scoped curated views, provenance/freshness and evaluation/audit metadata; no model writes to authoritative financial/stock/auth records.
- **API impact:** read-only analytical tools with policy/budget controls, verified query plans, explicit insufficient-data responses and human approval for external actions.
- **Realtime impact:** optional progress/completion notifications, never model-generated authoritative settlement events.
- **Frontend impact:** source period, evidence/freshness, limitations and reviewable suggestions; separate draft campaign from send action.
- **Risk:** high privacy/decision-quality risk; hallucinations and prompt injection.
- **Dependencies:** reconciled P1/P2/P3 data appropriate to each use case, D15 demand/consent, evaluation and cost targets.
- **Tests required:** T02/T03/T16/T21/T25; groundedness, tenant leakage, adversarial inputs, missing/stale data and attempted write/tool escalation.
- **Implementation sequence:** choose one measurable read-only insight → curated fixtures → baseline/evals → guarded retrieval → pilot feedback → expand to trends/menu/waste/staffing/retention/feedback only with reliable inputs. No 20-day implementation.

## P5 — AR/3D

### P5-01: Validate optional immersive menu media

- **Problem:** AR/media complexity could distract from service reliability without evidence of customer value; existing modelUrl is not proof of an AR pipeline.
- **Affected flow:** curated/generated media → review/publish → optional menu preview → ordinary order flow.
- **Relevant files:** `frontend/src/pages/menu/MenuApp.tsx`, admin `sub-pages/MenuManagement/MenuManagement.tsx`, `backend/server.js` media/menu handlers; proposed asset pipeline/viewer.
- **Database impact:** versioned asset metadata, provenance/rights/review state, supported-format and fallback references.
- **API impact:** validated size/type-limited media workflow, authorized publish and asset lifecycle; no change to financial authority.
- **Realtime impact:** catalog/media invalidation only; failure cannot block order events.
- **Frontend impact:** progressive loading, device capability detection, accessible image fallback and measured performance budget.
- **Risk:** medium; performance, asset cost and content-rights/review obligations.
- **Dependencies:** product-market validation/adoption, D15 success measure, stable catalog/media security and budget.
- **Tests required:** T04/T21/T22/T26; unsupported-device fallback, asset failure/size, low-bandwidth ordering and catalog permission tests.
- **Implementation sequence:** validate demand → prototype one item/device set → measure benefit/performance → asset governance → optional rollout. No 20-day implementation.

## 20-DAY EXECUTION PLAN

### Capacity, scope and feasibility

Plan for **100 engineering hours: 88 planned implementation/verification hours plus 12 contingency hours**, one primary developer assisted by AI. Hours include review, migrations and tests, not just code generation. This is an aggressive conditional target, not a guarantee for the entire codebase. The authentication surface and live-data quality are the largest estimation uncertainties.

At **65 hours**, target a secured, tested staging candidate for the core order-to-settlement flow; do not promise a restaurant launch by dropping security/recovery tests. At **85–100 hours**, a narrow supervised pilot may be achievable if policy decisions are immediate, no substantial legacy-data cleanup is needed, infrastructure is available and optional features are disabled. At **105 hours**, use the extra five for blockers/verification, not new scope. If required gates exceed capacity, extend time or revise the pilot's operating requirements; do not relabel incomplete work as ready.

**Committed scope proposal:** controlled single-outlet onboarding; all exposed endpoints/events secure or closed; QR/session + staff orders + KDS; approved one-bill/full-payment calculation; cash/staff-verified UPI settlement; durable requests/idempotency/reconnect/restart recovery; minimal approved corrections; daily collections/outstanding reconciliation; four-entry deployment and restore/shift drill. Existing inventory, loyalty, promo, reservation/helper and integration paths remain server-disabled unless explicitly selected and separately estimated. Essential menu/table/config operations still need secured functional admin access.

**Phase 0.6 authorization:** V1 defaults and P0-01 are approved; D06 exact policy fixtures remain pending. Establish disposable local test boundaries and record unverified deployment/production facts during P0-01. Do not wait for production credentials or access production to set up a local harness. Remaining load limits, D07 eligibility and D13 numerical targets gate later tests/release. Stop for review after P0-01; neither the schedule nor approved defaults authorize P0-02 yet. Re-estimate if actual migration/security scope exceeds the conditional budget.

The sequence remains P0-01 → P0-02 → P0-03 → P0-04 → P0-05 → P1-01–03. Route/event inventory starts on day 1 so isolation work cannot accidentally boot live paths. Shared command receipts, audit/outbox writes and minimal dispatch/recovery arrive with the first mutating P0-03 slice; P0-05 reuses them. P1 hardens and validates recovery rather than introducing durability only after orders/payments are implemented. Preserve deferred feature code/data; use server-enforced flags to close unsafe mutations and callbacks during implementation.

| Day | Hours | Complete-flow objective and evidence |
|---|---:|---|
| 1 | 4 | P0-01: map every route/event and pilot dependency; capture baseline; isolate emulator/test boot; freeze policies/scope. Evidence: no automated path reaches production. |
| 2 | 4 | P0-01: platform-correct install, all-entry build/typecheck/origin fixes, safe environment/TLS configuration and deployment outline. Evidence: reproducible smoke build. |
| 3 | 6 | P0-02: identity/membership/session service, controlled provisioning/reset migration and authentication tests. |
| 4 | 6 | P0-02: default-deny route/document/reference policies, CSRF/origins and disabled-feature boundaries; tenant A/B regression coverage. |
| 5 | 5 | P0-02: all frontend session/transport callers, socket auth/rooms/redaction and revocation. Gate A: no unprotected business path; re-estimate if incomplete. |
| 6 | 5 | P0-03: atomic table/session join and scoped participants; legacy QR/session migration; concurrent join/close tests. |
| 7 | 5 | P0-03: idempotent server-priced QR/staff order command with snapshots and durable acknowledgement; tampering/retry tests. |
| 8 | 6 | P0-03: kitchen transitions/line identity and all dependent UI updates; rejected/closed-session paths and order-to-KDS scenario. |
| 9 | 6 | P0-04: approved billing fixtures, pure server calculator, quote/version/config validation and immutable snapshot contract. |
| 10 | 5 | P0-04: menu/staff/receipt parity, zero/rounding/charge cases, safe printing. Gate B: authoritative orders and quotes demonstrated end-to-end. |
| 11 | 5 | P0-05: single atomic settlement/command result/audit/outbox; close old Paid mutation paths; disable deferred stock/reward effects. |
| 12 | 5 | P0-05: both payment UIs, persisted pending requests, duplicate cashier/retry/tamper and crash-before/after-commit tests. |
| 13 | 4 | P1-01: dispatcher restart recovery, command outcome lookup, authenticated reconnect snapshots across all interfaces. |
| 14 | 4 | P1-01: uncertain-state UX, refresh recovery and outage simulation. Gate C: no duplicate collections or lost accepted orders under tested failures. |
| 15 | 4 | P1-02: approved manager void/correction or external-refund reconciliation workflow with reasons and replay protection. |
| 16 | 4 | P1-02: daily collections/outstanding/refund reconciliation and source drill-down; remove unsupported financial metrics. |
| 17 | 5 | P1-03: staging deployment, migration rehearsal, isolated backup restore and production-origin/case-sensitive build checks. |
| 18 | 5 | P1-03: actual-device simulated shift, operator handover/outage runbook, full enabled-scope regression and release evidence. Gate D: go/no-go against TEST_STRATEGY. |
| 19 | 6 | Contingency: fix defects or unresolved security/financial/migration/recovery issues found at gates; rerun affected tests. No added feature scope. |
| 20 | 6 | Contingency: finish verification, reconcile data and obtain operational acceptance. Launch only if all mandatory gates pass; otherwise document blockers and extend. |
| **Total** | **100** | **88 planned + 12 contingency** |

### Explicit postponements

- Autonomous single-device and shared multi-device offline operation; pilot includes network recovery and an approved manual fallback only. If D12 requires full offline on day one, this schedule must change.
- Split/partial payments, tips, table transfers/merges and complex partial refunds unless D01 makes them essential; even a minimal pilot needs approved correction/reconciliation handling.
- Automatic inventory consumption and loyalty/promotions until policies, ledger migrations and concurrency tests are complete; disable their callbacks, not just their pages.
- Advanced reservations/deposits, helper scheduling automation, full CRM/analytics and comprehensive commercial self-service onboarding.
- Payment gateways, messaging automation, aggregators, multi-outlet scale, AI and AR/3D.
- Cosmetic redesigns, broad component rewrites, datastore replacement and microservices.

### Largest risks and mitigation

| Risk | Why it threatens 20 days | Mitigation / stop condition |
|---|---|---|
| Security surface | About 81 method/path pairs plus sockets and direct client calls; securing only checkout leaves exposed legacy features | Default deny; complete route/event matrix; close deferred paths; Gate A cannot be waived |
| Financial coupling | Paid PATCH, REST and socket settlement each trigger effects; current amounts/receipts disagree | One settlement authority and fixtures; disabled downstream engines until tested; fault/replay tests |
| Unknown live data | Duplicate sessions/payments, ambiguous names and invalid balances may predate migration | Backup and dry-run anomaly report; owner-reviewed reconciliation; extend estimate if repair is substantial |
| Product-policy delay | Tax, refund, roles, points and offline behavior cannot be inferred safely | Answer decision register early; disable optional unresolved features; block mandatory policy-dependent work |
| Offline expectations | Real multi-device offline requires an authority and onsite operational design | Explicit D12 scope; re-estimate instead of presenting retries as offline service |
| Environment/deployment | Wrong-platform binaries, no supplied CI/indexes/deployment/restore configuration | Day 1–2 baseline and staged restore/deployment gates; do not count a failed local build as verified |

## Next implementation gate

P0-01 has established the isolated test/build baseline and complete route/event access matrix, with the documented TypeScript debt and deployment limits. **Stop for owner review; do not begin P0-02 without explicit authorization.** After that authorization, the next slice is P0-02's authenticated principal and default-deny tenant boundary, using the existing harness and preservation checklist. Do not substitute dashboard styling, inventory features or integration mounting for that authorized security slice.
