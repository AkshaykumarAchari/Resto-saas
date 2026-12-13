# Reztro Decision Register

## Owner-approved 4A-F2 Increment 1 · 11 December 2026

The owner limits 4A-F2 to employee presence synchronization in the Restaurant Admin Staff Directory and defers Restaurant Admin device authentication, device management, device revocation and device recovery to Step 6A. Individual PINs, shared department credentials and mandatory Staff/Kitchen device authorization remain outside the approved scope. Preserve existing authentication and authorization, including individual email/password sign-in and the fixed four-hour absolute employee session deadline. Step 4 is closed to additional authentication features.

After successful 4A-F2 developer verification and owner review, proceed to 4A-F3 for independent acceptance of employee presence and preservation of the existing security requirements. Developer verification passed on 11 December 2026, and the owner authorized 4A-F3. [Roadmap](ENGINEERING_ROADMAP.md#step-4--kitchen-display-system-and-all-application-authentication-correction) · [F2 developer verification](docs/STEP_4A_F2_EMPLOYEE_PRESENCE_IMPLEMENTATION.md)

The owner requires Step 6A to consolidate Staff Management and Access Management while preserving onboarding, profiles, IDs, department permissions, account controls, password recovery, assignments, logs and existing security boundaries. Step 6A also reviews live presence presentation separately from account activation and retains the approved Admin device scope. Multi-instance presence support is assigned to Step 9. The editable KDS timer requirements apply to both 4B and 4C. [Current roadmap](ENGINEERING_ROADMAP.md)

## Owner-approved 4A-ACCESS ? 4 December 2026

The owner authorized 4A-ACCESS after independent 4A-AUTH reacceptance. Approvals cover individual accounts and owner-controlled recovery, existing profiles, multiple explicit departments, restaurant-specific Staff and Kitchen sign-in, own employee profile display, revocation and attributed access history. Keep people, operational assignments, department access and financial authority distinct. Keep all five applications and historical data. Independent 4A-ACCESS acceptance gates 4B, 4C and independent 4D. D05 remains active and D06 awaits owner and accountant approval. [Assessment](docs/STEP_4A_ACCESS_ASSESSMENT.md)

## Owner-approved 11-step development sequence — 2026-12-03

**Approved by the product owner in the Phase 4A remediation resume brief.** The 11-step roadmap supersedes the earlier seven-step development sequence. Steps 1–3 retain their accepted scope and evidence, with Step 3 complete for the approved local scope. Step 4 is in progress. The approved order is 4A with independent reacceptance, 4A-AUTH, 4B, 4C, the owner's personal visual and usability review, and independent 4D.

The owner approved the revised sequence and permanent engineering standards. Current authorization is limited to completing 4A remediation verification and recording the roadmap. 4A-AUTH and every later development slice require their own authorization. QA-001 stays open until all five applications pass independent session-isolation acceptance. D05 remains active until explicitly superseded. D06 stays pending owner/accountant approval for unresolved policy. Existing feature classifications and historical acceptance reports retain their original scope and IDs.

Step 10 includes Swiggy and Zomato subject to official contracts, eligibility, authorized API access and technical documentation. Step 11 is a minimum five-day qualification cycle. A controlled restaurant pilot and commercial release each require distinct post-qualification approval. Applicable OWASP ASVS Level 2 verification is a target subject to formal scope assessment, with professional human security review before commercial release. [Approved roadmap and milestone mapping](ENGINEERING_ROADMAP.md#owner-approved-11-step-roadmap) · [Engineering standards](IMPLEMENTATION_GUARDRAILS.md#permanent-engineering-standards)

## Earlier approval record

## Subsequent owner authorization — PLATFORM-01A (2026-10-08)

The PLATFORM-01A brief and resume instruction authorize only separate platform auth, pending-client/explicit approval, backend-generated permanent tenant IDs, owner membership/setup contract, employee inheritance, subscription/entitlement/status/audit foundation and verification. Preserve the accepted one-membership-per-login model: duplicate identity requires reconciliation, not implicit cross-tenant linking. Platform portal and owner setup UI belong to01B;01C/P0-03C/billing/settlement are not authorized by this slice.

This expressly changes the immediate implementation sequence to P0-03A accepted → P0-03B accepted → PLATFORM-01A →01B →01C → resume P0-03C. Earlier dated sequencing statements remain historical. No D06 financial formula or deferred feature classification is changed. No commercial feature allocation among STANDARD/PREMIUM/ELITE was specified: preserve core, leave optional rights unallocated/disabled and record the later approval need. Implementation details/evidence are in [PLATFORM_01_ACCEPTANCE_MATRIX.md](PLATFORM_01_ACCEPTANCE_MATRIX.md).

Phase 0.6 owner decision lock, 2026-09-19. **V1 defaults below are approved; ONLY P0-01 implementation is authorized.** D06 exact tax/billing policy remains pending. Deferred features remain part of Reztro; they are not approved for deletion.

Rechecked against the repeated owner instruction on 2026-09-21: D01–D15 statuses and their original approval date remain unchanged. P0-01 is complete with documented baseline issues; the local `p0-01-baseline` tag points to `3a75feddccdefaf6800aed8d1e0757e7c709cec5`. Repeating P0-01 authorization does not authorize P0-02. See the dated review in P0_01_COMPLETION_REPORT.md.

Sources: [PRODUCT_SPEC.md](PRODUCT_SPEC.md), [ENGINEERING_ROADMAP.md](ENGINEERING_ROADMAP.md), [ARCHITECTURE_DECISIONS.md](ARCHITECTURE_DECISIONS.md), [TEST_STRATEGY.md](TEST_STRATEGY.md), [CODEBASE_CONTEXT.md](CODEBASE_CONTEXT.md). Later coding follows [IMPLEMENTATION_GUARDRAILS.md](IMPLEMENTATION_GUARDRAILS.md).

Record the owner's answer, approver/date, exceptions and concrete acceptance examples in each entry. Approval of a document's existence does not approve its recommendations. No response, elapsed time, an existing screen or an old code default constitutes a decision. A scope change requires updating affected contracts/tests and the estimate before implementation.

## Phase 0.7 — UI/UX direction and checkpoint (2026-09-21)

**Owner direction approved; documentation/checkpoint only.** P0-01 has been completed and reviewed. Preserve current/planned frontend functionality while modernizing customer QR, staff, kitchen/KDS and especially the admin dashboard. PRODUCT_SPEC.md records the complete requirements, responsive priorities, future Reztro design system and design-reference restrictions; ENGINEERING_ROADMAP.md places essential UX in P0, pilot hardening in P1 and broader modernization in P2, with AI/AR experiences later. Existing React/Vite remains unless a future ADR explicitly approves a change. Current UI is not the final design; modernization cannot delete capabilities or change feature exposure classifications.

The reference https://stayflow-sepia.vercel.app/ could not be inspected reliably; exact visual details remain unverified. A dedicated frontend/design workstream may be separately authorized earlier only if P0 correctness remains stable and on the critical path. No P0-02, screen redesign, auth/socket/business change or production mutation is authorized by Phase 0.7. D01–D15 decisions remain unchanged, including partial D06 and preserved deferred capabilities.

Checkpoint scope is the pending P0-01 documentation reconciliation plus Phase 0.7 documentation. Keep application changes out of this checkpoint, verify staged paths/content for secrets and generated/private files, preserve prior history and the existing baseline tag, and do not push. Git author name/email are not configured in the current environment; leave the verified documentation staged/uncommitted and report the explicit commit command for the owner rather than inventing an identity.

## Phase 0.5 review findings

All five files were read completely. The four Phase-0 deliverables contain their required sections, the complete 20-day table, ADRs and T01–T26 acceptance catalog. No missing or abruptly truncated content was found. The prior interruption left verification/handoff unfinished, not a missing major planning section.

| Check | Finding and action |
|---|---|
| Product ↔ roadmap | Corrected the product introduction's D01–D12 prerequisite range: it included deferred inventory/reward/promo decisions and omitted D13. P0 gate is D01–D08/D12/D13; optional modules remain conditional. |
| Roadmap ↔ tests | Corrected P1-01's T17–T20 range, which accidentally included T19 autonomous offline operation. Pilot recovery uses T17/T18/T20 and payment timeout cases. |
| Architecture ↔ access flow | Added approved credential/session issuance and recovery entry points to the explicit public allowlist; login cannot require an already authenticated session. They remain validated and rate-limited. |
| Architecture approval coverage | Added ADR-10 stage 1 (pilot recovery) to the pilot approval set; only stages 2–3 remain deferred. Replaced the obsolete four-document-only review wording. |
| Approval gate | Replaced “decisions or an available owner” with actual decision approval; documented the possible separately authorized, policy-neutral P0-01 baseline exception. |
| Tenant scope | Clarified one initial tenant/outlet deployment with a tenant-safe SaaS foundation and two-tenant tests. Multi-outlet/group administration is deferred; tenant isolation is not. |
| Durability timing | Clarified that P0-03 introduces shared command/audit/outbox infrastructure with its first accepted order; P0-05 reuses it and P1 completes recovery validation. No phase may claim a completed slice while postponing its basic durability. |
| Existing code | Read-only spot checks reconfirmed missing staff build input, client-controlled order amounts, staff Paid-PATCH-plus-payment-POST, independent payment writes/effects, public socket joining and unsafe TLS setup. Proposed fixes do not describe existing capabilities as already implemented. CODEBASE_CONTEXT.md remains unchanged. |
| Completeness/realism | All roadmap items include the requested impact/dependency/test fields. The schedule totals 100 hours (88 planned + 12 contingency). It is an aggressive conditional capacity budget, not a validated forecast or launch guarantee. Re-estimate after P0-01 and the security gate. |

No architecture rewrite or additional feature was added. Full offline, inventory automation, loyalty/promos, booking/helper automation, integrations, multi-outlet, AI and AR remain outside the default pilot. Existing source/data must be preserved, with unsafe mutations eventually closed by server flags rather than left publicly callable.

## A. MUST DECIDE BEFORE P0 IMPLEMENTATION

The owner approved D01–D05, D07–D08, D12–D13 as V1 defaults and D06 engineering principles on 2026-09-19. Only P0-01 is authorized now. Earlier “required before coding” dependencies below describe policy-dependent work, not a remaining prohibition on the approved baseline. Do not start P0-02 without review and approval.

### D01 — Pilot restaurant and operating envelope

- **Business question:** Which restaurant/service model, devices, printers and maximum simultaneous tables/orders define the pilot? Which existing features are mandatory on its first day?
- **Why it matters:** Determines whether the narrow pilot is usable and whether 65–105 hours is plausible.
- **Options:** One outlet/dine-in; dine-in plus takeaway/delivery; printer-dependent service; mandatory optional modules. Existing live data requires reconciliation/migration work.
- **Recommended V1 choice:** One named tenant, one dine-in outlet, existing four browser interfaces, browser receipt printing; no automatic printer integration unless required. Owner supplies actual devices, peak tables/customers/orders/bill size and whether live records must migrate. Approve the exclusions below explicitly.
- **Technical impact:** Defines build/browser/load tests, query/transaction bounds, provisioning and migration scope. No guessed load envelope or silent session truncation.
- **Features affected:** Entire pilot, printing, optional modules, onboarding and T22/T23.
- **Required before coding:** Yes for full P0; pilot/environment facts are prerequisites even for baseline-only P0-01. Actual operational limits must be supplied before related bound checks are implemented.
- **OWNER DECISION:** APPROVED FOR V1 DEFAULT (2026-09-19)
- **OWNER NOTES:** Approved: one initial tenant/dine-in outlet, tenant-safe architecture, all four existing interfaces, standard browser receipt printing. Automatic printer/multi-outlet deferred; all non-pilot code/data/intent preserved. Operational load maxima remain to be measured before production bounds are enforced.

### D02 — Roles, permissions and service scope

- **Business question:** Which existing roles may view tables, update kitchen state, settle, discount/refund, edit stock, export customers and grant access?
- **Why it matters:** UI role labels currently do not constitute security; migration cannot assume managers/waiters share capabilities.
- **Options:** Assigned-table or outlet-wide floor access; separate cashier capability or all waiters; owner-only or delegated high-risk administration.
- **Recommended V1 choice:** Approve the PRODUCT_SPEC permission matrix: assigned service scope for floor staff; kitchen preparation only; explicit cashier capability for settlement; manager/owner corrections with reasons; owner controls grants and tax/payment settings unless specifically delegated. Map existing Waiter/Ground Manager/Main Manager/Cleaner labels explicitly; helper status never grants billing access. Static/manual assignments suffice; helper automation stays deferred.
- **Technical impact:** Membership/capability schema, scoped repositories/rooms, migration map, deny tests for every route/event.
- **Features affected:** All authenticated flows and T01–T03.
- **Required before coding:** Yes for full P0; directly blocks P0-02 policy and role migration.
- **OWNER DECISION:** APPROVED FOR V1 DEFAULT (2026-09-19)
- **OWNER NOTES:** Approved: customer own-session menu/order/bill/help/payment request; assigned floor ordering/status/payment escalation; kitchen accept/start/ready only; manager outlet settlement and audited corrections; owner tenant administration/access/financial configuration/reporting. Cashier capability explicit; cleaner/helper never inherit financial permissions.

### D03 — Provisioning, recovery and guest identity

- **Business question:** How are admin/staff accounts provisioned/recovered, and is customer phone verification required?
- **Why it matters:** Phone/name matching and plaintext passwords cannot remain the identity boundary; guest contact information must not become proof of wallet ownership.
- **Options:** Controlled credentials/reset; managed identity/invites; customer guest capability or verified account/OTP. Managed providers introduce provisioning/configuration dependencies.
- **Recommended V1 choice:** Controlled admin/staff provisioning and reset, ADR-02 server-managed revocable HttpOnly sessions, secure password hashes and legacy credential reset. Defer Google login until verified correctly. Guests use session-scoped capabilities; entered phone remains unverified contact, with loyalty disabled. Select one staff/admin authentication approach before implementation, not two parallel systems.
- **Technical impact:** Identity/session schema, same-origin deployment/CSRF, credential migration, socket authentication and recovery workflow. Engineering chooses a vetted library within the approved architecture.
- **Features affected:** Admin/staff/KDS login, QR participants, later loyalty and T01/T04.
- **Required before coding:** Yes for full P0; directly blocks P0-02. Same-origin deployment assumption also affects P0-01 configuration.
- **OWNER DECISION:** APPROVED FOR V1 DEFAULT (2026-09-19)
- **OWNER NOTES:** Approved: controlled provisioning, secure hashes, revocable server sessions and ADR-02 HttpOnly secure approach subject to environment validation. Scoped guest capability; phone is contact only. Loyalty and insecure Google login deferred. No plaintext fallback after migration.

### Step 4A-F1 public identifiers · 10 December 2026

Owner approved additive permanent public aliases for restaurants and employees. Canonical tenant, staff, account and membership references remain authoritative. Existing individual authentication, assignments, historic identifiers and printed QR tokens remain in force. F1 passed developer verification on 11 December 2026 and awaits independent acceptance. Future credential and device choices await separate authorization. [Implementation evidence](docs/STEP_4A_F1_PUBLIC_IDENTIFIER_IMPLEMENTATION.md)

### D04 — Kitchen acceptance and amendment cutoff

- **Business question:** Does preparation begin explicitly or automatically; when may orders be amended/cancelled; is served confirmation required?
- **Why it matters:** Current automatic advancement is volatile and item names do not identify distinct lines.
- **Options:** Explicit kitchen acceptance or durable timer automation; whole-order or line/quantity readiness; ready as endpoint or explicit served confirmation; customer edits or staff-mediated corrections.
- **Recommended V1 choice:** Explicit kitchen acceptance, stable line IDs and quantity-aware readiness; no automatic 30-second transition. Use ready as the pilot kitchen endpoint unless served tracking is essential. Customer requests changes through staff; manager-authorized correction follows D07, with no silent mutation of accepted lines.
- **Technical impact:** State machine, accepted/preparing/ready events, line snapshots, cancellation predicates and KDS UI/tests.
- **Features affected:** QR/staff orders, kitchen, corrections and T07/T08/T13.
- **Required before coding:** Yes for full P0; directly blocks P0-03 lifecycle implementation.
- **OWNER DECISION:** APPROVED FOR V1 DEFAULT (2026-09-19)
- **OWNER NOTES:** Approved: explicit kitchen acceptance, stable line IDs, quantity-aware accepted → preparing → ready lifecycle; no automatic 30-second advancement. Served deferred. Accepted-order changes/cancellations are staff/manager-controlled, not direct customer mutation.

### D05 — Checkout and payment scope

- **Business question:** Are splits/partial payments, tips, credits, post-payment additions and new orders during checkout required?
- **Why it matters:** These choices determine the payment/allocation ledger and when a session may close.
- **Options:** One full settlement or allocated partial/split settlements; checkout lock or quote invalidation; new bill in same sitting or explicitly new sitting after payment.
- **Recommended V1 choice:** Full-bill cash or staff-verified UPI only; no splits/tips/credits. A short recoverable checkout lock blocks new orders until cancelled/released or settled. Further orders default to a new explicitly opened session; retain completed history. Under the approved default, engineering may select and document the recoverable lock timeout before pilot; payment/session closure must preserve unfinished accepted kitchen work.
- **Technical impact:** Bill revisions, lock/recovery policy, entity-level settlement uniqueness, session/KDS retention and unsupported-option errors.
- **Features affected:** Ordering, billing, payment, receipts, T06/T09/T11.
- **Required before coding:** Yes for full P0; directly blocks P0-04/05 and checkout-related P0-03 contracts. Resolve the identified subquestions, not just “full payment.”
- **OWNER DECISION:** APPROVED FOR V1 DEFAULT (2026-09-19)
- **OWNER NOTES:** Approved: one full-bill cash/staff-verified UPI settlement; no splits/partials/tips/credit/complex allocation. Short recoverable checkout lock; engineering may select/document timeout before pilot. Payment/session closure must retain unfinished kitchen work. Further orders default to a new sitting/session.
- **B1-E approval (2026-11-18):** Staff explicitly verify the full amount from the restaurant’s external bill and the funds received. B1-E records that amount without calculating taxes. The staff checkout hold expires after two minutes or is released on cancel or settlement. D06 remains pending.

### D06 — Billing, tax, charge and invoice policy

- **Business question:** What GST inclusion, service-charge base/tax treatment, discount order, extra-charge applicability, rounding and invoice numbering/fields apply?
- **Why it matters:** Existing calculators disagree; code cannot decide tax or commercial obligations.
- **Options:** Approved inclusive/exclusive and line/bill rounding models; selected charge/discount policies; an approved fiscal numbering scheme. Unsupported policies remain unavailable.
- **Recommended V1 choice:** One versioned owner/accountant-approved policy for the pilot with signed input/output examples covering zero tax, discounts, service charge, extras, rounding and corrections. **There is no safe default tax rate or formula to infer.** Keep optional charges/discounts unavailable until explicitly defined; do not assume that means the restaurant owes zero tax.
- **Technical impact:** Pure server calculator, integer minor units, immutable invoice snapshots, transactional number allocation and independent fixtures.
- **Features affected:** P0-04/05, receipts, corrections/reports and T09/T10/T13/T16.
- **Required before coding:** Yes for full P0; directly blocks billing-policy implementation. A generic test/build harness can be separately authorized without choosing a formula.
- **OWNER DECISION:** ENGINEERING PRINCIPLES APPROVED; EXACT TAX/BILLING POLICY PENDING ACCOUNTANT/OWNER FIXTURES (2026-09-19)
- **OWNER NOTES:** ENGINEERING PRINCIPLES APPROVED. EXACT TAX/BILLING POLICY PENDING ACCOUNTANT/OWNER FIXTURES. Approves one deterministic server engine/snapshot for receipt/payment/report, explicit pricing/discount/tax/service/extras/rounding, valid zeros, versioned policy and immutable paid invoices. No hardcoded or inferred tax treatment/rate/order/required invoice fields. Architecture/harness preparation authorized before examples; P0-04 policy fixtures and pilot release still require owner/accountant approval.

### D07 — Cancellation, void and refund authority

- **Business question:** Who may cancel/void/refund at each preparation/payment stage, for which amounts/quantities, with what approval and reversals?
- **Why it matters:** Removing paid records or editing totals would destroy the financial trail; a money refund does not imply stock restoration.
- **Options:** In-app refunds/partial allocations; manager-recorded external refunds with reconciliation; restricted pre-preparation cancellation versus prepared-food exceptions.
- **Recommended V1 choice:** Manager/owner-only corrections with mandatory reason and immutable history; customer/staff request escalation. Pre-settlement voids and externally executed refund reconciliation form the minimum pilot flow. No gateway refund execution; no automatic stock/loyalty reversal while those modules are off. Owner must define eligible stages, quantity/amount bounds, any discount authority/limit, and how external completion is verified; full partial-refund automation needs re-estimation.
- **Technical impact:** Idempotent correction records, refundable-balance checks, audit/reconciliation, bill invalidation before payment and immutable paid snapshots.
- **Features affected:** Orders, settlement, P1-02 corrections, later stock/rewards and T13/T16.
- **Required before coding:** Yes for full P0; directly blocks affected transitions/financial contracts, not merely the day-15 UI.
- **OWNER DECISION:** APPROVED FOR V1 DEFAULT (2026-09-19)
- **OWNER NOTES:** Approved: restricted manager/owner corrections with reason/audit; distinguish cancellation, pre-settlement void and post-settlement refund/reconciliation. Never delete paid history or rewrite confirmed payment as refund. External refund reconciliation acceptable; advanced/partial refunds deferred. Eligibility thresholds remain to be finalized before related correction tests.

### D08 — Session closure, QR rotation and tables

- **Business question:** What happens to unpaid work on force-close, QR rotation, idle expiry, deletion/rename and the next sitting?
- **Why it matters:** Table names and stale QR access currently permit mixed sittings or abandoned obligations.
- **Options:** Block unpaid closure or manager exception/incident; rotation of discovery only or participant revocation too; transfers/merges or none.
- **Recommended V1 choice:** Block closure/deletion while unpaid work remains; no transfers/merges. New session per sitting; renames preserve IDs/history. Recommend rotating QR to invalidate old discovery links while retaining current participants until session close; require explicit, separately audited revocation if broader invalidation is needed. Empty sessions may expire only under an approved duration; never auto-expire unpaid work. Close guest access after settlement per D05, while preserving any kitchen completion responsibility.
- **Technical impact:** Transactional pointer/status checks, QR generation and capability lifecycle, historical references and close/rejoin events. Legacy links must obey the chosen rotation policy.
- **Features affected:** Tables, QR, sessions, staff/KDS and T04–T06/T17.
- **Required before coding:** Yes for full P0; directly applies to P0-03. The approved default delegates safe expiry/rotation details to engineering for documentation before pilot, while retaining the approved history/unpaid-balance constraints. P0-03 still requires its own implementation authorization.
- **OWNER DECISION:** APPROVED FOR V1 DEFAULT (2026-09-19)
- **OWNER NOTES:** Approved: one active sitting per table, new sitting identity, unpaid balances normally prevent close; manager exception requires audited reconciliation reason. Preserve history on rename/deletion; no transfers/merges; stale sessions cannot order; QR rotation preserves history. Engineering may choose safe expiry/rotation details and document before pilot. Earlier proposed blanket prohibition/rotation policy is not locked.

### D12 — Required outage capability

- **Business question:** Must day-one service continue digitally without internet, across how many devices, for how long, and with what fallback?
- **Why it matters:** Reconnect recovery is feasible in the narrow plan; shared autonomous offline operation requires a local authority design and onsite support.
- **Options:** Online operations plus retry/reconnect and manual fallback; designated offline staff device; shared LAN authority with cloud synchronization.
- **Recommended V1 choice:** Durable accepted commands/pending payments, uncertain-outcome recovery, reconnect/restart snapshots and a restaurant-approved paper/verbal service fallback. No claim of autonomous offline order/KDS/billing. Owner confirms tolerable outage duration, fallback operator and how manual orders/payments reconcile on return. If digital offline is mandatory, revise scope/hours before commitment.
- **Technical impact:** V1 uses ADR-10 stage 1/T17/T18; full journal/leases/conflict resolution/local authority invoke P2-02/03 and T19.
- **Features affected:** Critical service, billing/payments, recovery and the entire delivery estimate.
- **Required before coding:** Yes for full P0; architectural scope gate. Do not quietly substitute retries for an offline requirement.
- **OWNER DECISION:** APPROVED FOR V1 DEFAULT (2026-09-19)
- **OWNER NOTES:** Approved Stage 1 only: reconnect, command/restart recovery, persisted unknown/pending handling, snapshot reconciliation and manual operational fallback. Not full offline. Preserve Stage 2 single-device offline and Stage 3 shared local operations as future production capabilities.

### D13 — Reporting, retention and recovery environment

- **Business question:** What timezone/business-day cutoff, reports, personal-data retention, backup RPO/RTO and deployment/data ownership apply?
- **Why it matters:** Accurate daily totals and recovery acceptance need concrete boundaries; local source cannot prove deployment/backup state.
- **Options:** Calendar day or trading-day cutoff; collections versus sales metrics; retention periods by data class; recovery targets matching restaurant tolerance and infrastructure budget.
- **Recommended V1 choice:** Basic collections/refunds/outstanding report with source drill-down, separate billed sales, no fabricated profit. Use the restaurant's confirmed timezone and approved cutoff; do not infer them from the developer's timezone. Require separate test/staging/production identification, a named infrastructure/incident owner, backup and isolated restore. Owner supplies retention durations and numerical RPO (acceptable data-loss window)/RTO (restoration time); no universal safe defaults are assumed.
- **Technical impact:** Time boundaries, reporting fixtures, command/audit retention, backup/export coverage, restore drill, environment isolation and migration plan.
- **Features affected:** P0-01, P1-02/03, reports, privacy/recovery and T16/T21/T23.
- **Required before coding:** Yes for full P0. Environment/project identity is essential for baseline-only P0-01; approved retention/recovery numbers must exist before related policy implementation and launch validation.
- **OWNER DECISION:** APPROVED FOR V1 DEFAULT (2026-09-19)
- **OWNER NOTES:** Approved: explicit restaurant timezone/business-day interpretation; trustworthy collections/outstanding/correction-refund reporting; staged backup/restore validation. Retention/RPO/RTO numbers may be finalized during deployment planning before pilot acceptance. Browser/server timezone is not authority.

## B. MUST DECIDE BEFORE THE RELATED FEATURE IS ENABLED

These decisions do not block a pilot that explicitly excludes their modules. They must be resolved before implementing policy-dependent behavior as well as before enablement. D01/V1 approval must accept the exclusions; pending is never permission to keep unsafe mutations exposed. D14's critical order/payment/help recipients belong to the approved V1 role matrix even if booking/helper policies are deferred.

### D09 — Inventory consumption and adjustments

- **Business question:** When does stock deplete; can it be negative; how do waste, cooked cancellations, refunds and recipe changes affect balances?
- **Why it matters:** Choosing payment/preparation as trigger changes stock accuracy and compensation requirements.
- **Options:** Acceptance/preparation/payment trigger; insufficient-stock blocking or warning; waste movement or reversal based on disposition.
- **Recommended V1 choice:** Defer automatic consumption and unsafe inventory writes behind server flags. Preserve source/history and use the restaurant's approved external stock process. No trigger is chosen by this recommendation.
- **Technical impact:** Later stable ingredient/recipe IDs, canonical units, atomic movements and reconciled opening balances; flag-off tests must cover settlement callbacks now.
- **Features affected:** P1-04, menu recipes, settlement and T12/T13.
- **Required before coding:** No for isolated core P0 once exclusion is approved; yes before inventory-policy code or enablement.
- **OWNER DECISION:** DEFERRED FOR V1; FUTURE SLICE POLICY PENDING (2026-09-19)
- **OWNER NOTES:** Owner requires preservation of current code/data/product intent. Unsafe mutations and callbacks may later be server-disabled; no permanent deletion or silent redesign authorized. Re-enable only after the complete slice and related policy/tests pass.

### D10 — Loyalty identity, recipient and rewards

- **Business question:** Who earns points for a shared table, how is identity verified, what expires, and what does Unlock mean?
- **Why it matters:** Existing last-order attribution and unverified phones cannot define entitlement safely.
- **Options:** Host/payer/participant allocation; verified identity choices; free item, discount or visibility reward; approved expiry and stacking.
- **Recommended V1 choice:** Defer earn/redeem/Unlock operations, preserving existing balances/history for later owner-reviewed reconciliation. Do not invent a payer/host rule or silently recalculate old points.
- **Technical impact:** Later customer identity and movement ledger, transactional redemption/expiry, rule snapshots, source breakdown and opening-balance migration.
- **Features affected:** P1-05, QR/staff checkout/CRM and T14/T13.
- **Required before coding:** No for core P0 with exclusion approved; yes before loyalty behavior/migration or enablement.
- **OWNER DECISION:** DEFERRED FOR V1; FUTURE SLICE POLICY PENDING (2026-09-19)
- **OWNER NOTES:** Owner requires preservation of current code/data/product intent. Unsafe mutations and callbacks may later be server-disabled; no permanent deletion or silent redesign authorized. Re-enable only after the complete slice and related policy/tests pass.

### D11 — Promotion eligibility, stacking and usage

- **Business question:** Do offers and points stack; when is a promo used; which items/quantities qualify; does cancellation restore eligibility?
- **Why it matters:** Eligibility and concurrent usage affect payable money and customer expectations.
- **Options:** Quote reservation or settlement consumption; per-customer/session/bill limits; stacking/nonstacking; explicit schedule/timezone and restoration rules.
- **Recommended V1 choice:** Defer promotion apply/consume flows. If selected later, prefer one explicitly approved nonstacking rule set initially, without treating that preference as approval. Manager corrections/discounts under D06/D07 are distinct from automated promo redemption.
- **Technical impact:** Versioned quote adjustments, transactional eligibility/usage, reservations/release and dependent bill refresh.
- **Features affected:** P1-05, loyalty/billing/menu offers and T15/T10/T11.
- **Required before coding:** No for core P0 with exclusion approved; yes before promotion policy code or enablement.
- **OWNER DECISION:** DEFERRED FOR V1; FUTURE SLICE POLICY PENDING (2026-09-19)
- **OWNER NOTES:** Owner requires preservation of current code/data/product intent. Unsafe mutations and callbacks may later be server-disabled; no permanent deletion or silent redesign authorized. Re-enable only after the complete slice and related policy/tests pass.

### D14 — Reservations, helpers and reminder scope

- **Business question:** Are reservations/deposits/overlap checks, helper scheduling and automated reminders required; who receives which alerts?
- **Why it matters:** A calendar is not a confirmed booking system, and helper scope must not bypass authorization.
- **Options:** Explicit calendar-only feature; full reservation/capacity/deposit workflow; manual assignment versus helper automation; shared or individual task acknowledgement.
- **Recommended V1 choice:** Defer booking/calendar mutation and helper automation by default unless D01 selects them. Retain basic staff access/assignment needed by D02. Include durable critical order/payment/help tasks: kitchen sees authorized order tasks, assigned floor staff see service requests, cashier-capable staff/managers see payment requests, managers see reconciliation failures, subject to D02 approval. Automated reservation reminders remain off.
- **Technical impact:** Later booking states/resource conflicts, retained helper history, durable reminder scheduling; core task persistence is P1-01, not optional booking work.
- **Features affected:** P1-06, notifications/staff operations and T20/T03.
- **Required before coding:** Optional policies do not block core P0 if excluded; recipients of enabled V1 tasks must be approved under D02 before their implementation. Full D14 approval precedes related booking/helper code or enablement.
- **OWNER DECISION:** DEFERRED FOR V1; FUTURE SLICE POLICY PENDING (2026-09-19)
- **OWNER NOTES:** Owner requires preservation of current code/data/product intent. Unsafe mutations and callbacks may later be server-disabled; no permanent deletion or silent redesign authorized. Re-enable only after the complete slice and related policy/tests pass.

## C. CAN SAFELY BE DEFERRED

### D15 — Growth, intelligence and immersive experiences

- **Business question:** Which gateway/messaging/aggregator/multi-outlet/AI/AR outcomes have measurable demand, provider contracts and approved data use?
- **Why it matters:** These add external side effects, data governance, content and support costs without resolving pilot correctness.
- **Options:** Select one evidenced provider/use case at a time; governed read-only insights; optional AR/media experiments after adoption; defer all pending evidence.
- **Recommended V1 choice:** Defer all; preserve dormant code but do not mount/activate integrations. Revisit after trustworthy operational data and restaurant feedback. AI never replaces deterministic billing, inventory or authentication.
- **Technical impact:** Future provider adapters/idempotent ingress, consent and outlet models, AI evaluations/governed views, media pipeline/performance budgets; separate estimates.
- **Features affected:** P3–P5 and T24–T26.
- **Required before coding:** No for P0/P1 pilot; yes before the selected future work and any provider activation/data use.
- **OWNER DECISION:** DEFERRED FOR V1; FUTURE SLICE POLICY PENDING (2026-09-19)
- **OWNER NOTES:** Owner requires preservation of current code/data/product intent. Unsafe mutations and callbacks may later be server-disabled; no permanent deletion or silent redesign authorized. Re-enable only after the complete slice and related policy/tests pass.

## V1 PILOT SCOPE TO APPROVE

**V1 default scope approved 2026-09-19; implementation authorization is P0-01 ONLY.** This is not release approval. Remaining policy fixtures and operational targets still gate their related slices/pilot acceptance.

**In the 20-day target:**

- One pilot tenant/one outlet on a tenant-safe SaaS foundation; two-tenant isolation tests remain mandatory.
- Admin/staff/kitchen authentication, revocable sessions, RBAC, scoped Socket.IO and closed legacy bypasses.
- Secured essential menu/table/configuration administration; QR participants/table sittings; customer and staff orders; explicit KDS progress.
- Server-authoritative prices, one approved billing policy and consistent final receipts/print output.
- Full-bill cash/staff-verified UPI tracking, durable pending requests and one idempotent settlement service.
- Approved manager corrections/external-refund reconciliation, audit trail, basic collections/refund/outstanding reports and source drill-down.
- Durable critical service tasks, realtime/reconnect/restart and uncertain-command recovery; approved manual outage fallback.
- Isolated automated critical-flow/security/concurrency tests, four-entry production build, deployment/migration baseline, backup/restore drill and supervised shift validation.

**Not automatically included:** complete autonomous offline operation; automatic stock consumption; loyalty; promos; advanced reservations/deposits; helper automation; gateways; WhatsApp automation; Swiggy/Zomato; multi-outlet; advanced CRM/analytics; AI; AR/3D; large cosmetic redesign. Split/partial payments, tips, table transfers/merges and advanced refund allocation also require explicit selection/re-estimation.

**Preservation:** Do not silently delete deferred source or business history. During later approved implementation, server-enforced tenant flags close unsafe mutations, socket commands, scheduled work and settlement callbacks. Preserve legitimate pending obligations through an approved reconciliation plan. Read access is still authenticated/scoped; flags never replace authorization. Existing basic calendar or other optional functionality is not silently enabled merely because code exists.

**Capacity:** 100 hours is a conditional budget (88 planned + 12 contingency) within the requested 65–105-hour range. At 65 hours, expect at most a tested staging candidate, not guaranteed launch. Full tenant protection, consistent financial effects and recovery gates cannot be traded away for day 20. Mandatory optional modules, substantial live-data repair, complex printers or autonomous offline service trigger a new estimate.

## Implementation sequence and approval boundary

Keep **P0-01 → P0-02 → P0-03 → P0-04 → P0-05 → P1-01–03**:

1. **P0-01:** capture baseline/environment identity and route/event inventory from day 1; isolate emulator/test boot; repair reproducible four-entry build/typecheck and safe configuration. No live data mutation is needed for this baseline.
2. **P0-02:** identity/sessions → tenant/reference isolation → RBAC → socket authorization → legacy bypass closure, with all consumers updated.
3. **P0-03:** atomic sessions → idempotent server-priced orders → KDS transitions. Introduce required shared command receipts/audit/outbox/minimal dispatch here, not after payment work.
4. **P0-04:** approved server billing engine/quotes → all receipt consumers and policy fixtures.
5. **P0-05:** one idempotent settlement command → close old Paid paths → payment UI/durable requests/concurrency proof.
6. **P1:** complete recovery/fault validation, approved corrections/reports, deployment/restore and pilot shift acceptance. Optional P1-04–06 stay conditional.

No priority reorder is needed. Early route inventory and shared durability are dependency clarifications, not additional features. Do not call P0-01 complete because T18/T21/T22 future scenario IDs are listed there: it establishes their harness/config/build subset; actual auth/order/payment/recovery tests arrive with their owning slices. P0-01 is not production release approval.

### Current authorization boundary (2026-09-19)

P0-01 is explicitly authorized: source/environment baseline, isolated test/emulator approach, complete HTTP/socket classification, four-entry build/casing/typecheck/configuration repairs, TLS/fallback-secret hardening and minimum harness. P0-02 identity/RBAC implementation, financial changes, deferred business-behavior changes and live migrations are NOT authorized. Stop after P0-01 and report evidence for review.

Unknown staging/production infrastructure is to be recorded as unverified, not discovered by connecting to production. Safe disposable local targets can be selected without waiting for production credentials. Exact load limits, lock/expiry/rotation details, D07 thresholds and D13 recovery/retention targets remain tracked follow-ups before their respective tests/pilot gates; they do not block isolated P0-01.

- **V1 SCOPE APPROVAL:** APPROVED FOR V1 DEFAULT (2026-09-19), with feature preservation and partial D06 policy approval.
- **PILOT ARCHITECTURE:** Approved V1 defaults; ADR-02 session approach subject to P0-01 environment validation. This does not authorize implementing later ADRs/phases now.
- **IMPLEMENTATION AUTHORIZATION / SCOPE:** P0-01 ONLY (2026-09-19). Stop for review before P0-02.
- **APPROVER / DATE / EXCEPTIONS:** Product owner, Phase 0.6 instruction, 2026-09-19. D06 tax/billing fixtures pending; D09–D11/D14/D15 deferred/preserved.

The [FEATURE_PRESERVATION_MATRIX.md](FEATURE_PRESERVATION_MATRIX.md) is mandatory before major implementation work. Deferred means preserved and safely gated, never deleted.
