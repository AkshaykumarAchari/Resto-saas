# Reztro Product Specification

## Employee and department access

Restaurant Admin provides Access Management alongside Staff Management. Owners work from the existing roster to provision individual accounts, manage credentials and active status, assign department roles for selected employees, and review individual access history. Owners can explicitly delegate operational access management to a Restaurant Admin manager. Profiles, historical activity and operational assignments survive grant removal.

Staff and Kitchen use independent sessions. A restaurant-specific link or ID provides the sign-in context. The individual's username or email and password establish identity. The account panel uses authorized restaurant and employee details. [Approved requirements](docs/STEP_4A_ACCESS_ASSESSMENT.md)

## Current delivery scope — 3 December 2026

The product owner approved the 11-step roadmap. Reztro's five applications are Company Portal, Restaurant Admin, Staff Dashboard, Kitchen Dashboard and Customer QR Menu. Step 4 delivers KDS and the mandatory all-application authentication correction. Step 5 delivers billing and invoicing after D06 approval of unresolved tax and billing policy. Step 6 delivers the remaining dashboard enhancements with application-specific workflows, shared design conventions and independent functional and visual review. Step 7 verifies the integrated product, and Step 8 delivers approved remaining payments while retaining D05 until explicitly superseded.

Step 9 prepares production infrastructure. Step 10 targets eligible offline restaurant workflows and authorized Swiggy and Zomato integration. External order and payment verification depend on network access and provider authorization. Step 11 qualifies the complete product for separately approved controlled pilot and release gates. Earlier product references to P0–P5 preserve planning history and traceability. [Owner-approved sequence and mapping](ENGINEERING_ROADMAP.md#owner-approved-11-step-roadmap)

## Authorized platform foundation — PLATFORM-01A (2026-10-08)

The owner authorizes the Reztro platform → restaurant tenant → permanent restaurantId → owner membership → employees hierarchy. This does not turn restaurantId into an outlet ID. PLATFORM-01A establishes separate server-derived platform_admin authority, controlled first-admin bootstrap, pending client/contact/address/subscription intent, explicit idempotent approval, generated tenant/owner/subscription/audit, safe incomplete setup state, employee tenant inheritance and non-destructive suspension. Restaurant owner/staff/guest authority cannot administer the platform.

Normal client onboarding uses platform approval. Existing restaurant owner provisioning/reset is an operator emergency/legacy workflow; public restaurant signup remains disabled. Existing owner login identities cannot silently be reused for another tenant. Approved owner login derives the tenant from membership and does not require typing restaurantId. Profile edits retain that identity. No portal or full owner setup UI is included in01A.

Subscription names STANDARD/PREMIUM/ELITE and monthly/quarterly/annual billing-cycle intent are supported as controlled SaaS metadata, separate from POS sales. Exact commercial feature allocations were not supplied: current QR/KDS core remains common, optional inventory/promotions/advancedAnalytics/aiAnalytics/multiOutlet allocations stay disabled pending approval. Entitlement cannot activate a deferred backend feature. No gateway, invoice, collection success or automatic subscription charging/expiry is claimed.

Sequence: accepted P0-03A → accepted P0-03B → PLATFORM-01A current → PLATFORM-01B next (separate authorization) → PLATFORM-01C later → P0-03C resumes afterward. Billing/settlement and all33 existing feature classifications/UI modernization requirements remain unchanged. Evidence and remaining limits: [PLATFORM_01_ACCEPTANCE_MATRIX.md](PLATFORM_01_ACCEPTANCE_MATRIX.md).

Phase 0.6 update (2026-09-19): the owner approved the V1 defaults recorded in [DECISION_REGISTER.md](DECISION_REGISTER.md), with D06 engineering principles approved but exact tax/billing fixtures pending. ONLY P0-01 is authorized. Remaining operational details may be finalized as delegated before related tests/pilot acceptance. Preserve all deferred capabilities using [FEATURE_PRESERVATION_MATRIX.md](FEATURE_PRESERVATION_MATRIX.md); later-phase recommendations below are not implementation authorization.

Status: Phase 0 specification, updated with owner-approved Phase 0.6 V1 defaults on 2026-09-19. Only P0-01 implementation is authorized.

Read with [engineering roadmap](ENGINEERING_ROADMAP.md), [architecture decisions](ARCHITECTURE_DECISIONS.md), [test strategy](TEST_STRATEGY.md), and the verified [codebase context](CODEBASE_CONTEXT.md).

## Purpose, customer, and release boundaries

Reztro will be a restaurant operating system connecting customer QR ordering, floor service, kitchen preparation, billing, payment tracking, and management. Its primary value is dependable service: an accepted order reaches the kitchen, every bill is explainable, and retries or outages do not create duplicate financial effects.

The owner-approved V1 default is one pilot tenant with one dine-in outlet and the four existing interfaces. This operating model is not evidence of product-market fit; actual pilot devices and operational load maxima remain to be established. Multi-outlet groups, delivery-heavy businesses, and complex split-payment operations require later capabilities.

The long-term scope is:

| Product phase | Outcome | Release dependency |
|---|---|---|
| A: reliable operations | Secure SaaS, QR/menu/orders, sessions, staff/KDS, billing/payments, inventory, loyalty/promotions, reservations, reporting, usable recovery | Financial correctness and tenant boundaries precede restaurant use |
| B: offline resilience | Critical order, kitchen, table, bill, pending-payment and synchronization flows survive temporary network failure | Agreed device/network topology and conflict policy; follows the same domain contracts as A |
| C: intelligence | Verified-data analysis, trends, recommendations, campaigns and natural-language analytics | Reliable reconciled operational data, access controls and evaluation |
| D: growth | Gateways, WhatsApp, aggregators, multi-outlet and advanced CRM | Provider contracts, idempotent processing, consent and support readiness |
| E: AR/3D | Optional immersive menu/media experience | Product-market validation and measurable customer benefit |

These product phases express direction. Roadmap priorities P0–P5 express implementation gates; selected growth infrastructure can precede AI without changing the product vision.

The proposed 20-day V1 is narrower: initially one pilot tenant with one outlet, controlled account provisioning, one active session per table, customer and staff orders, explicit kitchen progress, one full settlement per bill, manual staff-verified cash/UPI tracking, receipts, recovery, and an accurate basic payment report. The foundation remains tenant-aware and must pass two-tenant isolation tests; a single pilot customer is not a single-tenant authorization shortcut. Loyalty, stock automation and other unsafe optional features stay disabled on the server unless their complete flows pass acceptance. The P0 decision gate is D01–D08 and D12–D13; D09–D11/D14 require approval before their related features are built/enabled. See [DECISION_REGISTER.md](DECISION_REGISTER.md) for pending answers and approval scope. Preserve deferred source and data; deferral is not permission to delete them.

## CORE PARITY PRINCIPLE

Reztro should mature into a complete restaurant operating system. The intentionally narrow pilot is a safety boundary, not the final feature ceiling. Long-term core areas include reliable menu/catalog, table/session operations, customer/staff orders, kitchen/KDS, billing/payment, inventory, staff operations, loyalty/promotions, CRM, reservations, reporting/analytics, integrations, offline/resilience and multi-outlet operations. Preserve existing source where practical, historical data and documented intent unless the owner explicitly authorizes permanent removal. Deferred capabilities must have controlled server access/flags and documented re-enable dependencies; hidden UI alone is not protection.

## DIFFERENTIATION PRINCIPLE

Reztro should later differentiate through simpler high-quality UX, operational reliability, offline resilience, integrated restaurant intelligence, AI-assisted sales/menu/inventory/customer analysis, actionable recommendations, assisted campaigns, feedback intelligence, automated retention and future AR/3D experiences. AI never replaces deterministic financial/security/stock logic. AR/3D is progressive enhancement; ordinary ordering must work without it. Do not add features solely for checkbox parity: validate a restaurant problem and meet reliability standards for every addition.

## UI/UX modernization direction — Phase 0.7 (2026-09-21)

Owner-approved direction: preserve current and planned frontend capabilities while systematically modernizing all four interfaces. The existing UI is not the final product design. Smaller screens must retain access to essential functionality; responsive layout is never permission to delete a capability or bypass its access policy.

| Interface | Device priority | Required modernization |
|---|---|---|
| Customer QR menu | Mobile-first; prioritize iPhone and Android browsers | High-quality responsive menu/category navigation, food/product cards, cart, table/session context, ordering, permitted shared bill, assistance/payment requests, loading/error/reconnect states, touch-friendly interactions, accessibility, performance and clear visual hierarchy. Preserve current/planned ordering capabilities; ordinary ordering works independently of AR/3D. |
| Kitchen / KDS | Tablet and large-screen/desktop operational displays first | Preserve kitchen operations with fast full-screen use, clear order priority and status transitions, quantity-aware lines, high readability/contrast, large touch targets, pending/recovery/failure indicators and reconnect/restart awareness. Operational speed takes priority over decoration. |
| Staff | Mobile/tablet-first with desktop support | Preserve table, assignment, order, helper/service and payment-handling capabilities. Provide fast table/session access, visible assignments, manual order entry, customer request/payment handling, pending/recovery indicators, strong error feedback and minimal actions for frequent tasks. |
| Admin dashboard | Desktop management first; excellent tablet responsiveness and high-quality mobile/iPhone support | Major visual/product redesign toward a modern SaaS dashboard: consistent navigation, cards, tables, filters, forms, drawers, modals, chart/analytics hierarchy, loading/empty/error states, responsive data presentation, typography/spacing and reusable visual components. |

Admin design/product reference: [Stayflow](https://stayflow-sepia.vercel.app/). Inspection attempted on 2026-09-21; the browsing tool could not access it reliably. No exact layout, component or mobile behavior is claimed as observed. Use the reference only as inspiration for cleanliness, information hierarchy, dashboard composition, spacing, navigation, responsiveness, mobile behavior and modern SaaS presentation. Do not copy proprietary source, branding or copyrighted assets, or blindly reproduce components. Screenshots may be supplied later to define precise design expectations.

The future reusable **Reztro design system** should cover typography, spacing, responsive breakpoints, border radius, elevation/shadows, buttons, inputs, forms, cards, tables, status indicators, badges, modals, drawers, navigation, loading/empty/error states, confirmation patterns and operational alerts. Search and extend suitable existing frontend code before introducing new visual abstractions. Retain React/Vite; visual modernization alone does not justify a framework rewrite. Any architecture change requires a future explicitly approved ADR.

Sequence: P0 delivers correctness, security, billing/payment correctness and essential operational UX needed by those flows; P1 hardens pilot usability and recovery states; P2 delivers broader modernization, the reusable design system, customer/staff/KDS reframing and major admin modernization. Later work introduces AI/intelligence interfaces and AR/3D progressive experiences. Do not broadly redesign screens during P0-02 through P0-05 unless a change is required for security, correctness or recovery. A separately authorized dedicated design/frontend workstream may begin earlier if it does not destabilize P0; P0 remains the critical path. This direction lock authorizes documentation/checkpoint work only, not implementation or P0-02.

## Evidence and terminology

**Verified current** means observed in the supplied source, not validated in a live restaurant. **Proposed** means a target recommendation unless explicitly adopted by the owner. **Decision Dxx** refers to DECISION_REGISTER.md, which distinguishes approved defaults, pending details and deferred policies; a recommendation alone is not an approved rule.

Current source already contains four interfaces and most of the broad product surface. However, business APIs and sockets lack effective authentication/tenant authorization, settlement is duplicated, receipt calculations differ, and several integrations or displays are incomplete. Existing screens are not evidence of release readiness.

- A **tenant** is the restaurant business's security boundary. Existing `restaurantId` remains that key for the pilot. An outlet is a future subdivision, not a new meaning for that key.
- A **table** has a stable document ID, independent of its display name and QR token.
- A **session** is one sitting at a table. Multiple participants and orders belong to it; the next sitting receives a different ID.
- An **order** records accepted line items and their price snapshots. Kitchen progress and financial settlement are separate dimensions.
- A **bill** is a server-calculated, versioned collection of payable order lines, adjustments, taxes and charges.
- A **payment request** is a request or claim; a **confirmed payment** is an authorized durable record. A UPI app opening or customer assertion does not prove receipt of funds.
- An **audit event** records actor, operation, target, time, reason and outcome. It is not an editable activity label.

## Roles and permissions

Verified current: administrator access relies on local browser tenant state; staff roles are mainly UI labels. There is no effective server permission matrix. The following is the target least-privilege baseline under the owner-approved D02/D03 defaults, not a claim of current enforcement. Implementation remains gated on separate P0-02 authorization.

| Capability | Customer participant | Floor staff | Kitchen operator | Manager | Tenant owner |
|---|---|---|---|---|---|
| View public menu | Yes | Yes | Yes | Yes | Yes |
| View current shared bill | Own authorized session, redacted identities | Assigned service scope | No customer bill | Outlet scope | Tenant scope |
| Submit food orders | Own authorized session | Assigned service scope | No | Yes | Yes |
| Accept/start/ready kitchen lines | No | No by default | Assigned kitchen scope | Yes | Yes |
| Request payment/help | Own session | Yes | Kitchen incident only | Yes | Yes |
| Confirm full payment | No | Only with explicit cashier capability | No | Yes | Yes |
| Discount, void, refund, force-close | Request only | Request only | Report preparation/waste | Authorized actions with reason | Authorized actions with reason |
| Inventory adjustments/configuration | No | No by default | Optional counted-stock capability | Explicit capability | Yes |
| Manage menu/tables/staff | No | No | Availability only if granted | Explicit management capabilities | Yes |
| Tax/payment configuration and access grants | No | No | No | Only delegated capabilities | Yes |
| Customer exports, financial reports, audit | No | Minimum receipt data | No | Scoped reporting capabilities | Tenant scope |

Cleaner and helper are service assignments, not automatic billing privileges. Existing Main Manager/Ground Manager/Waiter labels require an explicit migration map. Platform support has no implicit cross-tenant business access; any later support access must be time-bound, approved and audited. Restaurant membership and active employment are checked server-side, not inferred from browser storage.

## Main workflows and acceptance contracts

Every workflow below includes UI, validation, authenticated/scoped API, domain rules, durable storage, realtime projection, dependent interfaces, recovery and tests. A page alone is never a completed feature. Test IDs refer to TEST_STRATEGY.md.

### 1. Table setup, QR access and sitting lifecycle

Verified current: opaque QR tokens resolve tables; joining is query-then-create and can create multiple active sessions. Legacy QR links and table-name associations bypass consistent session identity.

Proposed flow: authorized manager creates a table; QR exposes a restricted menu/join entry point; server validates table/token generation; concurrent joins resolve to the same active session; each participant receives session-scoped access. Name/phone entry is contact information, not proof of identity. The shared bill omits other participants' contact details.

Proposed session states: `open → checkout_locked → closed`; an empty session may expire. A lock has a durable, recoverable owner/version and timeout policy. Closing requires no unresolved payable balance; exceptional closure requires D08 policy, manager permission, reason, and a visible reconciliation record. A stale client cannot add to a closed sitting. Table deletion/QR rotation cannot erase historical references. QR rotation must specify treatment of existing participants (D08).

Acceptance: simultaneous scans create one sitting; copied IDs do not grant another table's access; later sittings do not inherit carts, discounts or payments; all clients react to closure and rejoin appropriately. Tests T04–T06, T17.

### 2. Customer menu and ordering

Verified current: customers send item prices and totals; server accepts them. Order creation can proceed without valid session ownership; carts are table-scoped and stale item references can fail.

Proposed flow: choose available items → review cart → submit menu IDs, quantities and stable command ID → server verifies access, session revision, item availability and current prices → customer accepts any price change → atomic accepted order and event → durable acknowledgement → KDS/staff display. Server stores item/price snapshots. Unavailable or deleted items produce actionable errors without losing the rest of the cart.

An uncertain network outcome is shown as “Checking order status”; retry uses the original command ID. “Accepted” requires durable server acceptance, while offline-created intent is visibly pending synchronization. Do not show success because a socket message was sent. Rules for amendments and cancellations depend on D04/D07.

Acceptance: price tampering fails; rapid taps/retries create one order; all accepted lines reach staff/KDS after reconnect; customers can only affect their permitted sitting. Tests T04, T06, T07, T17.

### 3. Staff service

Staff authenticate, select their authorized table/session, enter an order for a walk-in guest, track kitchen progress, handle help/payment requests, and hand over unresolved work. Failed session creation must block order submission. Anonymous walk-ins must not be recorded as a shared fake customer phone for loyalty.

Assignments scope service views according to D02. Helpers receive only explicit temporary service scope; acceptance/end are durable and historical assignment logs remain available. Shifts and handovers show unresolved orders and payments. The pilot may omit helper automation while retaining manual assignments; this must be visible in release scope.

Acceptance: inactive or out-of-scope staff cannot mutate service records; manual and QR orders use the same pricing/session/order service; pending tasks survive reload. Tests T01–T03, T07, T20.

### 4. Kitchen and KOT

Verified current: a local 30-second timer moves orders into preparation; readiness is tracked by item name. Restart loses timers and repeated names cannot represent distinct line quantities reliably.

Approved V1 preparation states: `accepted → preparing → ready`; served tracking is deferred until later pilot validation. Use stable order-line IDs with quantity-aware progress. Explicit kitchen acknowledgement is approved; the automatic 30-second advancement is to be disabled in P0-03, not changed during P0-01. Payment is not a kitchen state and must not falsely mark food ready.

KDS fetches an authoritative active snapshot on entry/reconnect, then applies authorized events by revision. New-order sound supplements a visible unacknowledged queue. KOT printing must expose pending/failed print state; reprints carry the same order reference and a reprint indication. Printer automation is included only if D01 makes it a pilot requirement.

Acceptance: repeated item names remain separate where required; duplicate events do not duplicate tickets; restart cannot permanently hide accepted orders; illegal transitions fail clearly. Tests T07, T08, T17, T18.

### 5. Billing lifecycle

Verified current: checkout and receipts use different formulas. A probe with subtotal 1000, discount 100, exclusive GST 5% and service 10% produced checkout 1040 and receipt 1150. This proves disagreement, not the correct tax policy.

Proposed flow: load all payable lines for session → calculate a versioned server quote → show adjustments/tax/charges and total → approve permitted discount → lock the quoted bill for settlement → issue immutable final snapshot/receipt. New orders during checkout either invalidate the quote or are blocked according to D05. No arbitrary query cap may truncate a bill.

Prices and amounts use integer currency minor units; rate/rounding rules and charge applicability require D06. Every client, printout, export and report displays the same accepted snapshot. Zero rates remain zero. Configuration changes apply prospectively; they do not rewrite paid bills. Human invoice numbering, fiscal sequence, required fields and correction documents need owner/accountant approval before issuance.

Acceptance: quote and receipt agree exactly; stale quotes cannot be settled; discounts cannot create negative payable amounts; malformed or incomplete bills fail closed. Tests T09, T10, T11.

### 6. Payment lifecycle

Proposed states: `requested → awaiting_confirmation → confirmed`, with `rejected/cancelled/expired` outcomes for unresolved requests. A confirmed payment may later have linked refund records; history is never overwritten to hide the original receipt. Provider-specific states are deferred until a gateway contract is selected.

The proposed pilot supports full-bill cash or staff-verified UPI only (D05). Customer confirmation creates a durable request, not a paid order. Authorized staff verify receipt externally and confirm with method, amount, bill revision and idempotency key. One settlement service atomically records payment, settles the bill, advances session financial state and records audit/outbox work. Existing direct `Paid` patches and socket confirmation paths must delegate to this service or be rejected.

Conflicting amounts, already-settled bills, pending changes and mixed-tenant order IDs are rejected. An ambiguous timeout is resolved by looking up the command/payment; staff must not create a fresh payment to “try again.” Session closes only when the approved balance policy is satisfied, not because one order changed status.

Acceptance: two cashiers and repeated HTTP/socket commands produce one financial effect; pending requests survive restart; no success is broadcast before durable settlement. Tests T11, T17, T18.

### 7. Cancellations, voids and refunds

Verified current: scattered cancellation status names exist, but no consistent operational/refund workflow is implemented.

Proposed distinctions: cancel a requested/unprepared item; void an accepted charge before settlement with permission/reason; refund a confirmed payment through a linked compensating record. Actual eligibility, manager thresholds, partial quantities, inventory disposition and loyalty reversal are D07/D09/D10. A refund does not inherently return cooked food to usable stock.

If in-app refunds are outside the narrow pilot, provide an explicit authorized reconciliation workflow for externally processed refunds, with payment reference, amount, actor, reason and reconciliation status. This alternative needs D07 approval and tests; otherwise refund capability is a launch dependency. Never substitute deleting a paid order or editing the original amount.

Acceptance: unauthorized corrections fail; refund totals cannot exceed the refundable balance; retries have one effect; historical receipts remain reproducible. Test T13.

### 8. Inventory lifecycle

Verified current: paid-order callbacks deduct recipes using names and current recipe values; mixed units can be added incorrectly, repeated settlement can deduct repeatedly, and restocks can race.

Proposed flow: ingredient catalog with stable IDs/base units → versioned recipes → inward receipts/adjustments with reasons → approved consumption trigger → immutable movements → reconciled balance → stock count/waste adjustments. Convert each quantity into its base unit before aggregation. Keep an order/preparation recipe snapshot so renames and edits do not change historical consumption. D09 selects the consumption trigger and negative-stock/waste policy.

If enabled, each source event produces at most one movement per effect ID; balance and movement commit together. Failures show “stock update pending/failed” for reconciliation rather than disappearing. Disable all automatic callbacks in the pilot if this slice is deferred; hiding Inventory UI is insufficient.

Acceptance: 100 g + 1 kg yields 1.1 kg; replay does not rededuct; concurrent inward entries preserve all quantities; void/refund treatment follows approved policy. Test T12.

### 9. Loyalty lifecycle

Verified current: earned/consumed points live on orders; redemption can overspend concurrently, source breakdown is discarded, and shared-table earning attribution is ambiguous.

Proposed flow: explicit eligible customer identity → versioned earn/redeem rules → transactional reservation/consumption of points → settlement earning → expiry and compensating reversals → explainable balance/history. D10 defines recipient, verification, expiry, stacking, and reward-item meaning. An anonymous walk-in never accidentally shares another guest's account.

Use an explicit ledger; migrate existing balances only with reconciliation and owner-approved opening balances. Preserve the existing earning-before-discount-consumption dependency until the new ledger deliberately replaces it. No silent recalculation of past points. Deferred loyalty must block redeem/apply/earn operations server-side and disclose unavailability.

Acceptance: parallel redemptions cannot overspend; failures cannot grant free discounts; earning and expiry are replay-safe; balance has attributable entries. Test T14.

### 10. Promotions lifecycle

Manager defines a versioned promotion → validates dates, eligibility, item scope, limits and discount bounds → publishes → server quotes eligible benefit → reserves/consumes according to D11 → records use/reversal. Customers see clear rejection reasons without exposing other customers' data.

Current `scheduledDate` acts as expiry and item scope is ignored by apply; neither is an approved target contract. D11 decides stacking, quantity limits, schedule/timezone, usage identity and cancellation restoration. Promotions become bill adjustments, not pseudo-food orders that inflate reports.

Acceptance: applicable-item and minimum-spend rules hold server-side; one-use promotions cannot be consumed twice concurrently; scheduled and expired offers are unambiguous. Test T15.

### 11. Reservations and operational notifications

Reservation flow: record guest/contact/party/time → check resource availability → confirm → seat into a session or cancel/no-show. Current calendar entries do not establish conflict prevention or a reservation state machine. D14 defines time windows, overlap, deposits and how seating affects an occupied table. A simple calendar may remain available only if clearly described as a calendar.

Operational notifications include unacknowledged orders, waiter calls, payment requests, failures requiring reconciliation and reservation reminders. Persist critical tasks; track acknowledgement separately from business completion. Socket delivery and sound are convenience channels. Retry durable reminders, and do not mark sent after a failed persist/delivery. D14 decides recipients and timing; pilot needs order/payment failure visibility even if automated reservation reminders are postponed. Tests T18, T20.

### 12. Reporting and audit

Report definitions must distinguish ordered value, net billed sales, confirmed collections, refunds, outstanding balances, discounts and taxes. Paid collections derive from confirmed payment/refund records; sales derive from bill snapshots. These are not interchangeable. Remove fabricated expense percentages/ratings from production views. Profit is unavailable until a supported cost basis exists.

Start with a daily reconciliation report by restaurant timezone and payment method; include unresolved payments and correction records. D13 fixes timezone, business-day cutoff, reporting permissions and retention. Drill-down totals must match source records. Later reports add menu performance, inventory/waste, staffing, customer retention and feedback when their source data is trustworthy.

Audit all access changes, price/tax/config edits, accepted orders, state transitions, payment confirmation, discount/void/refund, force-close, QR rotation, stock movements, loyalty changes and manual reconciliation. Record tenant, stable entity IDs, actor/device, command/correlation ID, server time, reason, revision and safe change summary. No credentials, full payment secrets or unnecessary customer contact details in logs. Audit history is append-only to ordinary users. Tests T16, T21.

## Offline and degraded operation

Full critical offline operation is a Phase B requirement, not a claim about the current application. Browser storage cannot make separate customer, staff and kitchen devices communicate during a cloud outage.

| Condition | Proposed behavior | Boundary |
|---|---|---|
| Brief disconnect with unknown submission outcome | Retain command ID; show uncertainty; query/retry same command on recovery | Included in narrow pilot |
| Backend restarts/missed sockets | Refetch scoped state and pending requests; reconcile revisions | Included in narrow pilot |
| One designated staff device offline | Later: cached menu/config, local session/order intents, provisional bill, pending payment observations, durable queue | Needs approved offline lease, storage/recovery and conflict policy |
| Multiple devices, internet unavailable but LAN working | Local authority/relay required for shared KDS and session coordination | Separate Phase B design and onsite validation; not implied by a PWA |
| LAN also unavailable | Single-device service plus approved paper/verbal KOT fallback; visibly unshared state | Restaurant must approve fallback; no claim of synchronized KDS |
| Customer phone offline | Retain cart, show not submitted, direct customer to staff | No false “order accepted” |

Offline intent and provisional receipts are visibly distinct from server-finalized orders/invoices. A payment observation is not provider-confirmed. No offline loyalty redemption, administrative config changes or invented payment success. Queue entries retain UUIDs, ordered dependencies, actor/device identity, base revision and payload hash. Reconnect revalidates authorization and policy; financial/session conflicts require resolution, never silent last-write-wins. Device cache cleanup must not discard unsynchronized work. D12 is a launch gate if the pilot requires autonomous offline service rather than a documented manual fallback. Tests T17–T19.

## Usability and release acceptance

Each enabled slice has visible loading, empty, success, rejected and uncertain states; forms preserve useful input on failure; disabled controls explain why; retry does not duplicate effects. Kitchen/staff layouts must be usable on the actual pilot devices. Critical actions work without hover, labels are readable, focus/keyboard behavior is usable, and receipt print failures are recoverable. Storage is namespaced by identity/session; logout does not indiscriminately clear unrelated interfaces.

Release requires the TEST_STRATEGY gates, a trained restaurant operator, approved policy fixtures, a verified restore procedure, and a named person able to reconcile uncertain payments. No open critical security/financial defect may be waived merely to meet day 20.

## DECISIONS REQUIRED FROM PRODUCT OWNER

The questions below retain the original decision context. DECISION_REGISTER.md records the actual 2026-09-19 approval: D01–D05, D07–D08 and D12–D13 defaults approved; D06 engineering principles approved with exact tax/billing fixtures pending; D09–D11/D14/D15 deferred and preserved. Earlier recommendations do not override those answers or engineering choices explicitly delegated by the owner. Remaining policy examples and operational targets must be resolved before their dependent tests/pilot gates; server disabling belongs to the separately authorized security/feature slices.

| ID | Precise question | Sensible options and technical implications | Recommended starting point / gate |
|---|---|---|---|
| D01 | Which restaurant/service model, devices, printers and maximum simultaneous tables/orders define the pilot? Which existing features are mandatory on its first day? | One outlet/dine-in narrows scope; takeaway/delivery, printer guarantees and large bills add lifecycle and hardware tests. Existing live data adds migration work. | One named dine-in pilot, explicit device/load envelope and must-have list before estimating commitment |
| D02 | Which current job roles may view all tables, change kitchen state, settle, discount, refund, edit stock, export customers or grant permissions? | Assignment-scoped vs outlet-wide floor service; separate cashier capability vs all waiters; delegated manager vs owner-only high-risk actions. Each changes policy tests and UI access. | Approve the matrix above with explicit exceptions before P0-02 |
| D03 | How are staff accounts provisioned and recovered, and is customer phone verification required? | Controlled account invites/reset; manager-issued credentials; external identity. Guest phone is unverified contact; verified customer accounts require OTP/provider budget and privacy handling. | Controlled staff provisioning; guest session capability without pretending phone ownership, subject to loyalty restrictions |
| D04 | Does kitchen preparation begin on explicit acceptance or automatically, and when can customers amend/cancel? Is served confirmation required? | Manual acceptance is durable and observable; timer automation requires persisted due work. Per-line vs whole-order readiness changes data/UI. | Explicit acceptance and line identity; approve cutoffs and readiness granularity before P0-03 |
| D05 | Are partial/split payments, tips, credit balances, post-payment additions and new orders during checkout required? | Full-bill settlement permits one bill/payment invariant; splits require allocation/remaining-balance ledger; checkout lock vs quote invalidation affects table service. | Full-bill cash/staff-verified UPI, short recoverable checkout lock, additions become a new bill/session according to approved service policy |
| D06 | What exact GST inclusion, service-charge base/tax treatment, discount order, packing/delivery applicability, rounding and invoice numbering rules apply? | Line vs bill rounding; inclusive/exclusive tax; service optional/mandatory; charges by order type. All change calculation fixtures and receipt fields. | Owner/accountant provides signed examples including zero rates, discounts and refunds before P0-04; no legal rule inferred here |
| D07 | Who can cancel/void/refund at each preparation/payment stage, for what amount/quantity, with what approval and stock/loyalty reversal? | In-app refunds vs externally executed refunds with audited reconciliation; pre-preparation cancellation vs manager exception. Both need durable correction records. | Restricted manager corrections; approve minimal external-refund reconciliation if full refund automation is postponed |
| D08 | What happens to unpaid work on force-close, QR rotation, idle timeout, table deletion/rename and the next sitting? | Block closure while owing; supervisor override creates incident; rotate discovery token only vs revoke all participant access. Transfer/merge requires separate ledger behavior. | Block unpaid destructive closure; new session per sitting; no table transfer/merge in pilot unless mandatory |
| D09 | When does inventory deplete, can stock be negative, and how are cooked cancellations, waste and recipe changes accounted for? | On acceptance/preparation/payment; block insufficient stock vs warn; explicit waste vs reversal. Determines event trigger, reservations and compensation. | Disable automation in narrow pilot unless mandatory; implement approved movements as a complete P1 slice |
| D10 | Who earns shared-table points, how is identity verified, what expires, and what does “Unlock” mean? | Host/payer/each participant; unverified phone vs account; free-item exchange vs discount vs visibility. Requires allocation and ledger choices. | Defer loyalty until identity, attribution, stacking and migration opening balances are approved |
| D11 | Can offers and points stack, when is a promo used, what items/quantities qualify, and does cancellation restore eligibility? | Reserve at quote vs consume at settlement; customer/session/bill limits; inclusive/exclusive date windows. Requires concurrency and timezone fixtures. | One explicit nonstacking policy only if approved; otherwise disable offers, not silently reinterpret them |
| D12 | Must day-one service continue digitally without internet, across how many devices, for how long, and with what acceptable fallback? | Online retry plus manual fallback; one offline authority device; LAN server/relay. The latter two materially change delivery scope and hardware/support needs. | Pilot uses recovery plus approved manual fallback; if autonomous offline is mandatory, revise 20-day scope/date before commitment |
| D13 | What are the restaurant timezone/business-day cutoff, required reports, personal-data retention, backup recovery-point and recovery-time targets? | Calendar vs trading day; net sales vs collections; short vs long retention; tighter recovery targets increase backup/operations cost. | Agree before report fixtures and restore drill; infrastructure owner supplies deployment/credential and existing-data inventory |
| D14 | Are reservations, deposits, overlap prevention, helper scheduling and automated reminders required in the pilot? Who receives which alerts? | Calendar only vs capacity-managed reservations; manual vs durable automatic reminders; individual vs shared acknowledgements. | Critical order/payment tasks first; calendar clearly limited, advanced booking/helper automation deferred unless mandatory |
| D15 | Which growth/AI/AR outcomes have measurable demand, available provider contracts and approved data use? | Gateways/aggregators/WhatsApp require verified contracts and consent; AI requires governed data/evals; AR requires content and performance budgets. | Decide after pilot evidence; none enters the 20-day critical path |

Approval of this specification should record the narrow pilot scope and answered decisions. Unanswered policy is a tracked dependency, not permission for implementation to invent restaurant behavior.
