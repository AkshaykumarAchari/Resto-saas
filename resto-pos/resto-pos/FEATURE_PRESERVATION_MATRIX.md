# Reztro Feature Preservation Matrix

## Five-application preservation gate

Preserve Company Platform controls and platform identity, Restaurant Admin operations, Staff service and payment duties, Kitchen navigation and explicit preparation, and QR ordering, payment and receipt recovery. Inventory cross-application dependencies and missing commercial requirements before editing. Record justification, impact and owner approval for removal or material replacement. [4A-ACCESS preservation inventory](docs/STEP_4A_ACCESS_ASSESSMENT.md#permanent-feature-preservation)

## Security enforcement checkpoint — P0-02, 2026-10-07

All **33 original feature entries and V1 classifications below are unchanged**. This status supplement supersedes historical statements that their security controls are not yet implemented; it does not reclassify a feature or declare pilot readiness.

Shared server identity, tenant/resource/capability checks and scoped realtime now protect approved QR/customer, staff, KDS, admin, assignment, catalog and notification flows; actual emulator/browser regression evidence is in P0_02_ACCEPTANCE_MATRIX.md. Inventory/loyalty/promotions/reservations/helpers remain server-disabled including callbacks/timers, and integrations remain unmounted. Their source, historical data, media references and future intent are preserved; original re-enable dependencies still apply.

Table-list reads are read-only in the frontend; explicit QR regeneration now requires a reason and audited authorized force-close intent. Unpaid order/history records are preserved. Staff force-close sends its required reason. Receipt-title HTML injection is fixed without changing layout/calculations. Drawer checkout remains visibly disabled pending P0-05; separate authorized cashier request confirmation was preserved, not connected as a replacement drawer flow. No billing/pricing/settlement/KDS/inventory/loyalty/promotion calculation redesign or UI modernization was performed. Session/financial durability and all physical/deployment/provider gates remain separate.

Owner requirement, 2026-09-19. Mandatory checklist before every major implementation change. Read with DECISION_REGISTER.md and IMPLEMENTATION_GUARDRAILS.md.

**Status means approved target V1 exposure after its slice passes, NOT current server enforcement or production readiness.** ENABLED = core pilot flow to harden; LIMITED = explicitly bounded pilot subset; SERVER-DISABLED = preserve existing feature but close unsafe mutations/callbacks in the authorized security/feature slice; FUTURE = no complete operational capability today. P0-01 inventories these decisions and preserves behavior; it does NOT implement flags or change inventory/loyalty/promo business behavior. Existing unsecured routes remain a P0-02 blocker. No collection/data/feature deletion is authorized.

Paths abbreviated below: frontend page names are under `frontend/src/pages/`; backend engine/server names are under `backend/`. Current details are verified source observations from CODEBASE_CONTEXT.md, not live deployment claims. Future record names are proposals. For every entry preserve source where practical, historical data, external media references and product intent; re-enable only with listed policy/dependencies and complete vertical-slice tests. Tests Txx refer to TEST_STRATEGY.md.

## QR menu

| Field | Requirement |
|---|---|
| UI modernization | **UI MODERNIZATION REQUIRED = YES — Customer Menu.** Mobile-first iPhone/Android UX; preserve menu/category navigation, cards, cart, session context, ordering, permitted shared bill and assistance/payment requests. Include accessible touch interactions, hierarchy, performance and loading/error/reconnect states. Ordinary ordering remains independent of AR/3D. Full direction: PRODUCT_SPEC.md Phase 0.7; broader work in P2. |
| Current implementation / known defects and risks | Working opaque QR/menu; legacy links and participant access unsafe |
| V1 pilot status | **LIMITED** (target, not current enforcement) |
| Files/modules | pages/menu/MenuApp.tsx; backend/server.js |
| Collections/data | tables, menuItems, categories, tableSessions |
| Preservation requirement | Preserve source, history and documented capability; no permanent removal or silent redesign. Keep existing records and references readable through authorized scoped paths. |
| Dependencies before production enablement | Scope guest access; rotate legacy links; preserve browse/cart flow |
| Roadmap phase | P0-02/03 |
| Tests required | T02/T04/T05 |
| Cross-refactor preservation note | A build/auth/contract refactor must retain this feature’s source/data contracts or provide an approved compatible migration. Unsafe behavior is to be explicitly gated/replaced in its authorized slice, not silently retained as secure. |

## Table management

| Field | Requirement |
|---|---|
| Current implementation / known defects and risks | CRUD/QR implemented; name links/deletion can orphan history |
| V1 pilot status | **ENABLED** (target, not current enforcement) |
| Files/modules | admin/sub-pages/TableManagement/TableManagement.tsx; server.js |
| Collections/data | tables, areas |
| Preservation requirement | Preserve source, history and documented capability; no permanent removal or silent redesign. Keep existing records and references readable through authorized scoped paths. |
| Dependencies before production enablement | Stable IDs, authorized CRUD, historical references and rotation policy |
| Roadmap phase | P0-02/03 |
| Tests required | T02/T05/T23 |
| Cross-refactor preservation note | A build/auth/contract refactor must retain this feature’s source/data contracts or provide an approved compatible migration. Unsafe behavior is to be explicitly gated/replaced in its authorized slice, not silently retained as secure. |

## Table sessions

| Field | Requirement |
|---|---|
| Current implementation / known defects and risks | Join/login/bill/close; concurrent joins can duplicate sitting |
| V1 pilot status | **ENABLED** (target, not current enforcement) |
| Files/modules | MenuApp.tsx; StaffApp.tsx; server.js |
| Collections/data | tableSessions, tables, orders |
| Preservation requirement | Preserve source, history and documented capability; no permanent removal or silent redesign. Keep existing records and references readable through authorized scoped paths. |
| Dependencies before production enablement | Transactional active pointer, scoped participant and stale-session checks |
| Roadmap phase | P0-03 |
| Tests required | T04–T06 |
| Cross-refactor preservation note | A build/auth/contract refactor must retain this feature’s source/data contracts or provide an approved compatible migration. Unsafe behavior is to be explicitly gated/replaced in its authorized slice, not silently retained as secure. |

## Customer ordering

| Field | Requirement |
|---|---|
| Current implementation / known defects and risks | Cart/order implemented; client prices and arbitrary session trusted |
| V1 pilot status | **ENABLED** (target, not current enforcement) |
| Files/modules | MenuApp.tsx; server.js |
| Collections/data | orders, menuItems, tableSessions |
| Preservation requirement | Preserve source, history and documented capability; no permanent removal or silent redesign. Keep existing records and references readable through authorized scoped paths. |
| Dependencies before production enablement | Server price snapshot, auth scope and idempotent command; preserve cart/restoration intent |
| Roadmap phase | P0-03 |
| Tests required | T04/T06/T07 |
| Cross-refactor preservation note | A build/auth/contract refactor must retain this feature’s source/data contracts or provide an approved compatible migration. Unsafe behavior is to be explicitly gated/replaced in its authorized slice, not silently retained as secure. |

## Staff ordering

| Field | Requirement |
|---|---|
| UI modernization | **UI MODERNIZATION REQUIRED = YES — Staff Dashboard.** Covers the whole staff interface: tables/sessions, assignments, manual orders, helpers/service, customer requests and permitted payment handling. Mobile/tablet-first with desktop support; fast access, minimal actions, clear errors and pending/recovery states. Preserve related capability entries and their exposure classifications. Full direction: PRODUCT_SPEC.md Phase 0.7; broader work in P2. |
| Current implementation / known defects and risks | Manual orders work; session failure may still create order |
| V1 pilot status | **ENABLED** (target, not current enforcement) |
| Files/modules | pages/staff-dashboard/StaffApp.tsx; server.js |
| Collections/data | orders, staffAssignments, tableSessions |
| Preservation requirement | Preserve source, history and documented capability; no permanent removal or silent redesign. Keep existing records and references readable through authorized scoped paths. |
| Dependencies before production enablement | Assigned capability, common order service, block failed joins |
| Roadmap phase | P0-02/03 |
| Tests required | T03/T06/T07 |
| Cross-refactor preservation note | A build/auth/contract refactor must retain this feature’s source/data contracts or provide an approved compatible migration. Unsafe behavior is to be explicitly gated/replaced in its authorized slice, not silently retained as secure. |

## KDS / KOT

| Field | Requirement |
|---|---|
| UI modernization | **UI MODERNIZATION REQUIRED = YES — Kitchen/KDS.** Tablet/desktop operational display first; preserve kitchen functionality with readable priority/status and quantity-aware lines, high contrast, large targets, pending/recovery/failure and reconnect/restart awareness. Efficient full-screen operation takes priority over decoration. Full direction: PRODUCT_SPEC.md Phase 0.7; broader work in P2. |
| Current implementation / known defects and risks | Kitchen display/item readiness/print token; names ambiguous, volatile auto-start |
| V1 pilot status | **LIMITED** (target, not current enforcement) |
| Files/modules | pages/kitchen/KitchenApp.tsx; server.js |
| Collections/data | orders |
| Preservation requirement | Preserve source, history and documented capability; no permanent removal or silent redesign. Keep existing records and references readable through authorized scoped paths. |
| Dependencies before production enablement | Explicit line/quantity lifecycle; preserve queued accepted work after settlement; automatic printers deferred |
| Roadmap phase | P0-03/P1-01 |
| Tests required | T08/T17/T18 |
| Cross-refactor preservation note | A build/auth/contract refactor must retain this feature’s source/data contracts or provide an approved compatible migration. Unsafe behavior is to be explicitly gated/replaced in its authorized slice, not silently retained as secure. |

## Billing

| Field | Requirement |
|---|---|
| Current implementation / known defects and risks | Shared checkout calculator differs from receipts; client totals trusted |
| V1 pilot status | **ENABLED** (target, not current enforcement) |
| Files/modules | utils/billingMath.ts; BillingAndTax/*; server.js |
| Collections/data | billingConfig, orders; proposed bills |
| Preservation requirement | Preserve source, history and documented capability; no permanent removal or silent redesign. Keep existing records and references readable through authorized scoped paths. |
| Dependencies before production enablement | D06 owner/accountant fixtures, canonical versioned server snapshot; do not change formula in P0-01 |
| Roadmap phase | P0-04 |
| Tests required | T09/T10 |
| Cross-refactor preservation note | A build/auth/contract refactor must retain this feature’s source/data contracts or provide an approved compatible migration. Unsafe behavior is to be explicitly gated/replaced in its authorized slice, not silently retained as secure. |

## Payments

| Field | Requirement |
|---|---|
| Current implementation / known defects and risks | Cash/UPI claims and three settlement paths; duplicates/partial writes |
| V1 pilot status | **LIMITED** (target, not current enforcement) |
| Files/modules | StaffApp.tsx; PaymentModal.tsx; server.js |
| Collections/data | payments, orders, tableSessions |
| Preservation requirement | Preserve source, history and documented capability; no permanent removal or silent redesign. Keep existing records and references readable through authorized scoped paths. |
| Dependencies before production enablement | One idempotent full settlement, explicit cashier, durable pending; preserve evidence/history |
| Roadmap phase | P0-05 |
| Tests required | T11/T18 |
| Cross-refactor preservation note | A build/auth/contract refactor must retain this feature’s source/data contracts or provide an approved compatible migration. Unsafe behavior is to be explicitly gated/replaced in its authorized slice, not silently retained as secure. |

## Receipts

| Field | Requirement |
|---|---|
| Current implementation / known defects and risks | Preview/print/PDF; separate formulas, unsafe print interpolation |
| V1 pilot status | **LIMITED** (target, not current enforcement) |
| Files/modules | menu/PaymentModal.tsx; BillingAndTax/InvoicePreview.tsx; StaffApp.tsx |
| Collections/data | billingConfig, payments, orders |
| Preservation requirement | Preserve source, history and documented capability; no permanent removal or silent redesign. Keep existing records and references readable through authorized scoped paths. |
| Dependencies before production enablement | One immutable snapshot and escaped print; browser printing approved; automatic printers deferred |
| Roadmap phase | P0-04/P1-03 |
| Tests required | T09/T10/T22 |
| Cross-refactor preservation note | A build/auth/contract refactor must retain this feature’s source/data contracts or provide an approved compatible migration. Unsafe behavior is to be explicitly gated/replaced in its authorized slice, not silently retained as secure. |

## Menu management

| Field | Requirement |
|---|---|
| Current implementation / known defects and risks | Catalog CRUD/media/recipes exist; string prices and weak validation |
| V1 pilot status | **ENABLED** (target, not current enforcement) |
| Files/modules | MenuManagement/MenuManagement.tsx; server.js |
| Collections/data | menuItems |
| Preservation requirement | Preserve source, history and documented capability; no permanent removal or silent redesign. Keep existing records and references readable through authorized scoped paths. |
| Dependencies before production enablement | Secure CRUD/schema; preserve recipes/media fields even while stock automation off |
| Roadmap phase | P0-02/03 |
| Tests required | T02/T04/T07/T21 |
| Cross-refactor preservation note | A build/auth/contract refactor must retain this feature’s source/data contracts or provide an approved compatible migration. Unsafe behavior is to be explicitly gated/replaced in its authorized slice, not silently retained as secure. |

## Category management

| Field | Requirement |
|---|---|
| Current implementation / known defects and risks | CRUD/order/icon; dangling references possible |
| V1 pilot status | **ENABLED** (target, not current enforcement) |
| Files/modules | MenuManagement/MenuManagement.tsx; server.js |
| Collections/data | categories, menuItems |
| Preservation requirement | Preserve source, history and documented capability; no permanent removal or silent redesign. Keep existing records and references readable through authorized scoped paths. |
| Dependencies before production enablement | Authorize IDs and preserve valid catalog/category relationships |
| Roadmap phase | P0-02/03 |
| Tests required | T02/T04/T23 |
| Cross-refactor preservation note | A build/auth/contract refactor must retain this feature’s source/data contracts or provide an approved compatible migration. Unsafe behavior is to be explicitly gated/replaced in its authorized slice, not silently retained as secure. |

## Admin/staff/kitchen identity

| Field | Requirement |
|---|---|
| Current implementation / known defects and risks | Admin localStorage/plaintext, gatekeeper JWT not enforced on business routes |
| V1 pilot status | **ENABLED** (target, not current enforcement) |
| Files/modules | admin/main.tsx; LoginPage/Login.tsx; both Gatekeepers; server.js |
| Collections/data | admins, staff; proposed users/memberships/authSessions |
| Preservation requirement | Preserve source, history and documented capability; no permanent removal or silent redesign. Keep existing records and references readable through authorized scoped paths. |
| Dependencies before production enablement | P0-02 revocable sessions, credential migration; insecure Google deferred, preserve profiles |
| Roadmap phase | P0-02 |
| Tests required | T01–T03 |
| Cross-refactor preservation note | A build/auth/contract refactor must retain this feature’s source/data contracts or provide an approved compatible migration. Unsafe behavior is to be explicitly gated/replaced in its authorized slice, not silently retained as secure. |

## Staff management

| Field | Requirement |
|---|---|
| Current implementation / known defects and risks | Directory CRUD/job labels; no effective server RBAC |
| V1 pilot status | **LIMITED** (target, not current enforcement) |
| Files/modules | StaffManagement/StaffManagementApp.tsx; server.js |
| Collections/data | staff |
| Preservation requirement | Preserve source, history and documented capability; no permanent removal or silent redesign. Keep existing records and references readable through authorized scoped paths. |
| Dependencies before production enablement | Controlled provisioning/access management, active membership and role migration |
| Roadmap phase | P0-02 |
| Tests required | T01/T03/T23 |
| Cross-refactor preservation note | A build/auth/contract refactor must retain this feature’s source/data contracts or provide an approved compatible migration. Unsafe behavior is to be explicitly gated/replaced in its authorized slice, not silently retained as secure. |

## Assignments / helpers

| Field | Requirement |
|---|---|
| Current implementation / known defects and risks | Assignments/helper events/timers exist; helpers/log history unsafe |
| V1 pilot status | **LIMITED** (target, not current enforcement) |
| Files/modules | StaffManagementApp.tsx; StaffApp.tsx; server.js |
| Collections/data | staffAssignments, helperSessions |
| Preservation requirement | Preserve source, history and documented capability; no permanent removal or silent redesign. Keep existing records and references readable through authorized scoped paths. |
| Dependencies before production enablement | Manual assignment scope retained for floor authorization; helper automation server-disabled later until D14/history/races fixed |
| Roadmap phase | P0-02; P1-06 conditional |
| Tests required | T03/T20 |
| Cross-refactor preservation note | A build/auth/contract refactor must retain this feature’s source/data contracts or provide an approved compatible migration. Unsafe behavior is to be explicitly gated/replaced in its authorized slice, not silently retained as secure. |

## Inventory

| Field | Requirement |
|---|---|
| Current implementation / known defects and risks | Stock/recipes/inward/logs; mixed units, name links, duplicated settlement deductions |
| V1 pilot status | **SERVER-DISABLED** (target, not current enforcement) |
| Files/modules | inventoryEngine.js; server.js; Inventory/Inventory.tsx |
| Collections/data | inventory, inventoryLogs, menuItems.ingredients |
| Preservation requirement | Preserve source, history and documented capability; no permanent removal or silent redesign. Keep existing records and references readable through authorized scoped paths. |
| Dependencies before production enablement | D09, canonical units/IDs/snapshots, atomic unique movements and opening reconciliation; preserve every historical movement |
| Roadmap phase | P1-04 conditional |
| Tests required | T12/T13/T21 |
| Cross-refactor preservation note | A build/auth/contract refactor must retain this feature’s source/data contracts or provide an approved compatible migration. Unsafe behavior is to be explicitly gated/replaced in its authorized slice, not silently retained as secure. |

## Loyalty

| Field | Requirement |
|---|---|
| Current implementation / known defects and risks | Earn/redeem/expiry/CRM; race overspend, ambiguous recipient, lost breakdown |
| V1 pilot status | **SERVER-DISABLED** (target, not current enforcement) |
| Files/modules | rewardsEngine.js; server.js; PromotionApp.tsx; MenuApp.tsx |
| Collections/data | orders loyalty fields, marketing |
| Preservation requirement | Preserve source, history and documented capability; no permanent removal or silent redesign. Keep existing records and references readable through authorized scoped paths. |
| Dependencies before production enablement | D10 verified identity/attribution/expiry, ledger opening reconciliation; preserve point history and rule snapshots |
| Roadmap phase | P1-05 conditional |
| Tests required | T14/T13/T21 |
| Cross-refactor preservation note | A build/auth/contract refactor must retain this feature’s source/data contracts or provide an approved compatible migration. Unsafe behavior is to be explicitly gated/replaced in its authorized slice, not silently retained as secure. |

## Promotions

| Field | Requirement |
|---|---|
| Current implementation / known defects and risks | Apply/CRUD exist; ignores item scope, concurrent reuse, unclear dates |
| V1 pilot status | **SERVER-DISABLED** (target, not current enforcement) |
| Files/modules | server.js; PromotionApp.tsx; MenuApp.tsx |
| Collections/data | promos, orders redemption records |
| Preservation requirement | Preserve source, history and documented capability; no permanent removal or silent redesign. Keep existing records and references readable through authorized scoped paths. |
| Dependencies before production enablement | D11 stacking/schedule/usage/reversal, atomic eligibility; preserve codes/history/intent |
| Roadmap phase | P1-05 conditional |
| Tests required | T15/T10/T21 |
| Cross-refactor preservation note | A build/auth/contract refactor must retain this feature’s source/data contracts or provide an approved compatible migration. Unsafe behavior is to be explicitly gated/replaced in its authorized slice, not silently retained as secure. |

## Banners

| Field | Requirement |
|---|---|
| Current implementation / known defects and risks | Image data-URL CRUD/expiry/linked item; public mutation and unbounded payload risk |
| V1 pilot status | **SERVER-DISABLED** (target, not current enforcement) |
| Files/modules | server.js; PromotionApp.tsx; MenuApp.tsx |
| Collections/data | banners |
| Preservation requirement | Preserve source, history and documented capability; no permanent removal or silent redesign. Keep existing records and references readable through authorized scoped paths. |
| Dependencies before production enablement | Preserve media/links/expiry; authorized bounded CRUD and safe rendering before enabling marketing module |
| Roadmap phase | P0-02 gating; P1-05 conditional |
| Tests required | T02/T04/T15/T21 |
| Cross-refactor preservation note | A build/auth/contract refactor must retain this feature’s source/data contracts or provide an approved compatible migration. Unsafe behavior is to be explicitly gated/replaced in its authorized slice, not silently retained as secure. |

## Reservations / calendar

| Field | Requirement |
|---|---|
| Current implementation / known defects and risks | Calendar CRUD/reminders, no complete conflict-aware reservation model |
| V1 pilot status | **SERVER-DISABLED** (target, not current enforcement) |
| Files/modules | Calender/CalenderApp.tsx; server.js |
| Collections/data | calendar, notifications |
| Preservation requirement | Preserve source, history and documented capability; no permanent removal or silent redesign. Keep existing records and references readable through authorized scoped paths. |
| Dependencies before production enablement | D14 states/capacity/timezone/durable reminders; preserve event/contact/history, do not call notes confirmed bookings |
| Roadmap phase | P1-06 conditional |
| Tests required | T20/T18 |
| Cross-refactor preservation note | A build/auth/contract refactor must retain this feature’s source/data contracts or provide an approved compatible migration. Unsafe behavior is to be explicitly gated/replaced in its authorized slice, not silently retained as secure. |

## Notifications / assistance

| Field | Requirement |
|---|---|
| Current implementation / known defects and risks | Order/payment/calendar notifications plus waiter calls; volatile requests/shared read flag |
| V1 pilot status | **LIMITED** (target, not current enforcement) |
| Files/modules | notificationEngine.js; NotificationBell.tsx; server.js; StaffApp.tsx |
| Collections/data | notifications; proposed task/outbox records |
| Preservation requirement | Preserve source, history and documented capability; no permanent removal or silent redesign. Keep existing records and references readable through authorized scoped paths. |
| Dependencies before production enablement | Persist critical order/help/payment tasks, scope recipients and acknowledgement; reservation reminders deferred |
| Roadmap phase | P0-03/05; P1-01 |
| Tests required | T17/T18/T20 |
| Cross-refactor preservation note | A build/auth/contract refactor must retain this feature’s source/data contracts or provide an approved compatible migration. Unsafe behavior is to be explicitly gated/replaced in its authorized slice, not silently retained as secure. |

## CRM / customer data

| Field | Requirement |
|---|---|
| Current implementation / known defects and risks | Phone-based history/loyalty balances/exports; not verified identity or full CRM |
| V1 pilot status | **LIMITED** (target, not current enforcement) |
| Files/modules | PromotionApp.tsx; MenuApp.tsx; rewardsEngine.js; server.js |
| Collections/data | orders, tableSessions, loyalty fields |
| Preservation requirement | Preserve source, history and documented capability; no permanent removal or silent redesign. Keep existing records and references readable through authorized scoped paths. |
| Dependencies before production enablement | Only necessary guest contact in scoped service views; advanced CRM/export deferred; preserve history and minimize leakage |
| Roadmap phase | P0-02; P3-02 |
| Tests required | T02/T03/T14/T21 |
| Cross-refactor preservation note | A build/auth/contract refactor must retain this feature’s source/data contracts or provide an approved compatible migration. Unsafe behavior is to be explicitly gated/replaced in its authorized slice, not silently retained as secure. |

## Analytics / dashboard

| Field | Requirement |
|---|---|
| UI modernization | **UI MODERNIZATION REQUIRED = YES — MAJOR REDESIGN — Admin Dashboard.** Covers the entire admin management interface, not only analytics. Desktop-first, excellent tablet responsiveness and high-quality mobile/iPhone support; modern SaaS navigation, cards/tables/filters/forms/drawers/modals, chart hierarchy, responsive data, typography/spacing, reusable components and loading/empty/error states. Preserve every admin business capability and its own exposure classification. Full direction: PRODUCT_SPEC.md Phase 0.7; broader work in P2. |
| Design reference | https://stayflow-sepia.vercel.app/ — inspiration only; inspection was not reliable on 2026-09-21, so no exact visual details are claimed. No proprietary source, branding or copyrighted asset copying; no blind component reproduction. Screenshots may follow. |
| Current implementation / known defects and risks | Sales/item aggregates; fabricated expenses/ratings and subtotal revenue |
| V1 pilot status | **LIMITED** (target, not current enforcement) |
| Files/modules | HomePage/HomePage.tsx; server.js |
| Collections/data | orders, payments, reviews |
| Preservation requirement | Preserve source, history and documented capability; no permanent removal or silent redesign. Keep existing records and references readable through authorized scoped paths. |
| Dependencies before production enablement | Trustworthy payment/bill sources; suppress unsupported claims during related slice; preserve advanced analytical intent |
| Roadmap phase | P1-02; P3-02 |
| Tests required | T16/T23 |
| Cross-refactor preservation note | A build/auth/contract refactor must retain this feature’s source/data contracts or provide an approved compatible migration. Unsafe behavior is to be explicitly gated/replaced in its authorized slice, not silently retained as secure. |

## Reports / export

| Field | Requirement |
|---|---|
| Current implementation / known defects and risks | Order XLSX and inventory ExcelJS exports, client pagination/data issues |
| V1 pilot status | **LIMITED** (target, not current enforcement) |
| Files/modules | OrdersManagement/OrdersManagement.tsx; Inventory.tsx; server.js |
| Collections/data | orders, payments, inventoryLogs |
| Preservation requirement | Preserve source, history and documented capability; no permanent removal or silent redesign. Keep existing records and references readable through authorized scoped paths. |
| Dependencies before production enablement | Financial report reconciliation and permissions; optional stock exports deferred; retain formats where safe |
| Roadmap phase | P1-02; P1-04 conditional |
| Tests required | T02/T16/T23 |
| Cross-refactor preservation note | A build/auth/contract refactor must retain this feature’s source/data contracts or provide an approved compatible migration. Unsafe behavior is to be explicitly gated/replaced in its authorized slice, not silently retained as secure. |

## Reviews / feedback

| Field | Requirement |
|---|---|
| Current implementation / known defects and risks | Dashboard reads reviews, no creation workflow; hardcoded ratings elsewhere |
| V1 pilot status | **FUTURE** (target, not current enforcement) |
| Files/modules | server.js dashboard; HomePage.tsx |
| Collections/data | reviews |
| Preservation requirement | Preserve source, history and documented capability; no permanent removal or silent redesign. No new business capability is implied by current placeholders. |
| Dependencies before production enablement | Preserve existing reviews; collect with approved identity/consent and moderation before real analytics/AI |
| Roadmap phase | P3-02/P4-01 |
| Tests required | T16/T21/T25 |
| Cross-refactor preservation note | A build/auth/contract refactor must retain this feature’s source/data contracts or provide an approved compatible migration. Unsafe behavior is to be explicitly gated/replaced in its authorized slice, not silently retained as secure. |

## Cloudinary / media

| Field | Requirement |
|---|---|
| Current implementation / known defects and risks | Uploads/catalog/profile images work; unbounded memory/type validation weak |
| V1 pilot status | **LIMITED** (target, not current enforcement) |
| Files/modules | server.js Multer/Cloudinary; MenuManagement.tsx; ProfileSidebar.tsx |
| Collections/data | menuItems, admins, billingConfig; Cloudinary assets |
| Preservation requirement | Preserve source, history and documented capability; no permanent removal or silent redesign. Keep existing records and references readable through authorized scoped paths. |
| Dependencies before production enablement | Authorized bounded type-checked upload; preserve external asset references; no cleanup deletion during refactors |
| Roadmap phase | P0-02; P1-03 |
| Tests required | T02/T04/T21 |
| Cross-refactor preservation note | A build/auth/contract refactor must retain this feature’s source/data contracts or provide an approved compatible migration. Unsafe behavior is to be explicitly gated/replaced in its authorized slice, not silently retained as secure. |

## Represented 3D/model menu asset field

| Field | Requirement |
|---|---|
| Current implementation / known defects and risks | modelUrl exists but presently used as video, not implemented AR pipeline |
| V1 pilot status | **LIMITED** (target, not current enforcement) |
| Files/modules | MenuApp.tsx; MenuManagement.tsx; server.js model upload |
| Collections/data | menuItems.modelUrl; Cloudinary assets |
| Preservation requirement | Preserve source, history and documented capability; no permanent removal or silent redesign. Keep existing records and references readable through authorized scoped paths. |
| Dependencies before production enablement | Preserve field/assets/video behavior through catalog/build changes; future validated formats/fallback required |
| Roadmap phase | P0-02 preservation; P5-01 |
| Tests required | T04/T21/T26 |
| Cross-refactor preservation note | A build/auth/contract refactor must retain this feature’s source/data contracts or provide an approved compatible migration. Unsafe behavior is to be explicitly gated/replaced in its authorized slice, not silently retained as secure. |

## Swiggy / Zomato subsystem

| Field | Requirement |
|---|---|
| Current implementation / known defects and risks | Integrations router exists but unmounted; mocks/incomplete signatures/mappings/dedupe |
| V1 pilot status | **SERVER-DISABLED** (target, not current enforcement) |
| Files/modules | backend/routes/integrations.js; admin/sub-pages/Integrations/* |
| Collections/data | integrations, integration_logs, orders; dormant Redis/BullMQ |
| Preservation requirement | Preserve source, history and documented capability; no permanent removal or silent redesign. Keep existing records and references readable through authorized scoped paths. |
| Dependencies before production enablement | Keep unmounted; preserve provider intent/code/data; real contracts/auth/raw bytes/dedupe/outbox required |
| Roadmap phase | P3-01 |
| Tests required | T24/T11/T18 |
| Cross-refactor preservation note | A build/auth/contract refactor must retain this feature’s source/data contracts or provide an approved compatible migration. Unsafe behavior is to be explicitly gated/replaced in its authorized slice, not silently retained as secure. |

## WhatsApp / customer messaging

| Field | Requirement |
|---|---|
| Current implementation / known defects and risks | Browser wa.me composed-message links, not server automation; phone formatting risk |
| V1 pilot status | **LIMITED** (target, not current enforcement) |
| Files/modules | PromotionApp.tsx; MenuApp.tsx / related UI callers |
| Collections/data | Customer contact derived from orders/sessions |
| Preservation requirement | Preserve source, history and documented capability; no permanent removal or silent redesign. Keep existing records and references readable through authorized scoped paths. |
| Dependencies before production enablement | Preserve manual-link intent/code, no automatic send; consent/identity/format verification before marketing enablement |
| Roadmap phase | P1-05 conditional; P3-01 |
| Tests required | T02/T21/T24 |
| Cross-refactor preservation note | A build/auth/contract refactor must retain this feature’s source/data contracts or provide an approved compatible migration. Unsafe behavior is to be explicitly gated/replaced in its authorized slice, not silently retained as secure. |

## Offline / recovery

| Field | Requirement |
|---|---|
| Current implementation / known defects and risks | Current reconnect incomplete; no durable offline service or command journal |
| V1 pilot status | **LIMITED** (target, not current enforcement) |
| Files/modules | four app clients; server.js; future sync modules |
| Collections/data | orders, payments, tableSessions; proposed commandReceipts/outbox |
| Preservation requirement | Preserve source, history and documented capability; no permanent removal or silent redesign. Keep existing records and references readable through authorized scoped paths. |
| Dependencies before production enablement | V1 Stage 1 recovery only; preserve future Stage 2 journal and Stage 3 LAN authority roadmap |
| Roadmap phase | P1-01; P2-02/03 |
| Tests required | T17/T18; later T19 |
| Cross-refactor preservation note | A build/auth/contract refactor must retain this feature’s source/data contracts or provide an approved compatible migration. Unsafe behavior is to be explicitly gated/replaced in its authorized slice, not silently retained as secure. |

## Multi-outlet

| Field | Requirement |
|---|---|
| Current implementation / known defects and risks | restaurantId namespace exists, no explicit outlet authority model |
| V1 pilot status | **FUTURE** (target, not current enforcement) |
| Files/modules | server.js queries; future repositories; admin interfaces |
| Collections/data | all tenant collections; proposed outlets/memberships |
| Preservation requirement | Preserve source, history and documented capability; no permanent removal or silent redesign. No new business capability is implied by current placeholders. |
| Dependencies before production enablement | Keep tenant isolation now; additive outlet model later; do not redefine restaurantId as outlet |
| Roadmap phase | P3-02 |
| Tests required | T02/T03/T16/T23 |
| Cross-refactor preservation note | A build/auth/contract refactor must retain this feature’s source/data contracts or provide an approved compatible migration. Unsafe behavior is to be explicitly gated/replaced in its authorized slice, not silently retained as secure. |

## AI restaurant intelligence

| Field | Requirement |
|---|---|
| Current implementation / known defects and risks | No implemented AI backend; current source data unreliable |
| V1 pilot status | **FUTURE** (target, not current enforcement) |
| Files/modules | future governed analytics/evaluation service; HomePage/Inventory/CRM views |
| Collections/data | future reconciled read models/provenance |
| Preservation requirement | Preserve source, history and documented capability; no permanent removal or silent redesign. No new business capability is implied by current placeholders. |
| Dependencies before production enablement | Preserve data lineage/intent; validated demand, access/evals and human review; no model-authoritative finance/security/stock |
| Roadmap phase | P4-01 |
| Tests required | T25/T02/T16 |
| Cross-refactor preservation note | A build/auth/contract refactor must retain this feature’s source/data contracts or provide an approved compatible migration. Unsafe behavior is to be explicitly gated/replaced in its authorized slice, not silently retained as secure. |

## Automated marketing / CRM

| Field | Requirement |
|---|---|
| Current implementation / known defects and risks | Promotions/manual WhatsApp links are not a campaign automation service |
| V1 pilot status | **FUTURE** (target, not current enforcement) |
| Files/modules | future adapters/workers; PromotionApp.tsx; reporting services |
| Collections/data | future consent/campaign/task records; existing customer/promo history |
| Preservation requirement | Preserve source, history and documented capability; no permanent removal or silent redesign. No new business capability is implied by current placeholders. |
| Dependencies before production enablement | Validated retention use case, consent, approval/dedupe/provider contracts and trustworthy segments |
| Roadmap phase | P3-01/02; P4-01 assistance |
| Tests required | T24/T25/T21 |
| Cross-refactor preservation note | A build/auth/contract refactor must retain this feature’s source/data contracts or provide an approved compatible migration. Unsafe behavior is to be explicitly gated/replaced in its authorized slice, not silently retained as secure. |

## AR / 3D customer experience

| Field | Requirement |
|---|---|
| Current implementation / known defects and risks | No full AR experience; modelUrl/video is only a media representation |
| V1 pilot status | **FUTURE** (target, not current enforcement) |
| Files/modules | future viewer/asset pipeline; MenuApp.tsx; MenuManagement.tsx |
| Collections/data | future versioned asset/provenance metadata; menuItems |
| Preservation requirement | Preserve source, history and documented capability; no permanent removal or silent redesign. No new business capability is implied by current placeholders. |
| Dependencies before production enablement | Validate benefit, rights/review/performance; ordinary ordering always works without AR |
| Roadmap phase | P5-01 |
| Tests required | T26/T04/T22 |
| Cross-refactor preservation note | A build/auth/contract refactor must retain this feature’s source/data contracts or provide an approved compatible migration. Unsafe behavior is to be explicitly gated/replaced in its authorized slice, not silently retained as secure. |

## P0-01 preservation review

Phase 0.7 adds interface modernization fields to the existing Customer Menu, Staff, KDS and Admin-related entries rather than duplicating the feature inventory. All 33 entries and their ENABLED/LIMITED/SERVER-DISABLED/FUTURE classifications remain preserved. UI modernization never permits removal of business capabilities, including on smaller screens, or re-enablement of deferred features. Shared design-system scope and P0/P1/P2 sequencing are recorded in PRODUCT_SPEC.md and ENGINEERING_ROADMAP.md.

Rechecked 2026-09-21 against the repeated Phase 0.6 instruction: all 33 entries retain every required field and their existing target statuses. This review changes documentation only; it does not implement flags, remove features or mutate data. The existing matrix is reused rather than recreated.

Checked before implementation: all 33 entries above. Intended code changes affect boot/environment wiring, origin configuration, build input/import casing, test/typecheck tooling and inventory generation only. Financial calculators/settlement, engines, optional feature behavior, dormant integration mounting, collections and external assets must remain unchanged. Existing code for the 30-second kitchen timer is preserved during P0-01; its removal is approved for the later P0-03 lifecycle slice. Existing Google auth is classified for deferral but not reimplemented here. No actual SERVER-DISABLED status is claimed until server gating is implemented and tested in an authorized later slice.
