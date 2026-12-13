# Reztro Implementation Guardrails

## Five-application preservation policy

Inventory Company Platform, Admin, Staff, Kitchen and QR workflows, dependencies, historical data and missing commercial requirements before each slice. Preserve working outcomes by default. Document justification and impact and obtain explicit owner approval before removing a feature or materially changing a business workflow. Replace insecure mechanisms with secure equivalents that retain legitimate business purpose. Verify established and new functions and cross-application integration. Use visual references alongside the functional inventory.

## Permanent engineering standards

For every major dashboard or phase, trace the current source, inventory features, classify commercial and technical gaps, compare relevant industry practice and evaluate external feedback with the owner. Obtain architecture approval before controlled implementation. Follow the immediate testing and independent acceptance gates below, then complete manual product verification before advancing.

The owner adopted these standards on 3 December 2026 for every authorized Reztro step. Use the current roadmap and decision register to establish scope. Dated limits in earlier records apply to the authorization they document. [Current roadmap](ENGINEERING_ROADMAP.md#owner-approved-11-step-roadmap) · [Owner decision](DECISION_REGISTER.md#owner-approved-11-step-development-sequence--2026-12-03)

- Apply secure software development lifecycle principles from requirements and design through implementation, verification, delivery and maintenance. Review affected trust boundaries and sensitive data flows. Keep changes small and bounded. Review maintainability and performance where the change affects them.
- For critical business rules, write a failing test first wherever practical. Run relevant unit tests immediately after each completed change. Run continuous cross-application integration tests, complete applicable milestone regressions and obtain independent acceptance before advancing.
- Preserve existing functionality, business decisions and historical records. Revalidate authority and tenant isolation within authoritative transactions. Design commands for idempotency and reliable recovery through retries, reconnects, concurrency and restarts.
- Assess the formal security scope and use applicable OWASP ASVS Level 2 requirements as the verification target. Track dependency and vulnerability scans, affected findings and disposition. Prepare CI/CD progressively to run appropriate checks and protect credentials and artifacts. Certification or compliance requires supporting evidence and review.
- Keep domain contracts compatible with later offline synchronization and authorized integrations. Preserve stable IDs, versions, durable command outcomes and clear reconciliation boundaries.
- Save a durable checkpoint after each suite and milestone with source fingerprints, scope, commands, results, exit codes, shutdown and remaining work. On resumption, check existing processes and reuse evidence for unchanged inputs. Resume incomplete or unverified work only.
- Require professional human security review and a controlled restaurant pilot before commercial release. Keep independent acceptance, pilot approval and commercial release approval distinct.

### Fixed employee session expiry

Owner confirmed on 11 December 2026. An authenticated employee session expires at a fixed time no more than four hours after authentication. Mouse movement, hovering, touch, continued operations, refresh, focus, reopening and Socket.IO reconnection must never change that deadline. There is no peak-hour exception. An expired session requires a fresh sign-in before receiving operational authority. Keep the server, frontend and realtime expiry checks in force. Verify the boundary with a controlled clock or synthetic expiry fixture.

### Step 4 authentication scope and acceptance

Limit 4A-F2 to employee presence synchronization. Preserve existing authentication and authorization across all five applications, including application session isolation, tenant and role checks, and the fixed four-hour employee session limit. Keep presence informational and enforce access through the existing authorization checks.

Defer Restaurant Admin device authentication, device management, device revocation and device recovery to Step 6A. Step 4 is closed to additional authentication features. Begin 4A-F3 independent acceptance after successful 4A-F2 developer verification and owner review. [Owner scope decision](DECISION_REGISTER.md#owner-approved-4a-f2-increment-1--11-december-2026)

The historical Phase 0.6 authorization began with P0-01 only on 19 September 2026. The current decision register and roadmap govern progression.

## BEFORE EDITING

Phase 0.7 records the UI/UX direction in PRODUCT_SPEC.md and its P0/P1/P2 placement in ENGINEERING_ROADMAP.md; it authorizes documentation/checkpoint only. Existing screens are not the final design. During P0-02–05, limit UX changes to those required for security, correctness or recovery; broader modernization requires its own authorization. Preserve all essential capabilities on smaller screens and every feature classification. Reuse suitable React/Vite components; no framework rewrite without an explicitly approved future ADR. The external admin reference is inspiration only, not permission to copy proprietary code, branding or copyrighted assets.

Mandatory: check [FEATURE_PRESERVATION_MATRIX.md](FEATURE_PRESERVATION_MATRIX.md) for every affected feature. Preserve code where practical, historical data and product intent. Record re-enable dependencies; never equate deferral with deletion.

The owner's subsequent implementation rule also applies: read the complete relevant function/component/module and trace its callers, consumers, routes/events, data and failure/retry behavior before editing. Reproduce or trace the issue and identify the failing boundary before selecting the smallest correct fix. Before creating any file/module/helper/abstraction, search existing functions, utilities, components, services, middleware, API/socket/config/validation helpers, tests and folder conventions. Reuse or extend a suitable implementation. Create a new file only when none fits or extension would mix unrelated responsibilities or materially worsen the architecture; record internally what was searched, why reuse fails and why the boundary is justified. Do not force unrelated responsibilities into a giant file.

1. Read [CODEBASE_CONTEXT.md](CODEBASE_CONTEXT.md) before major work. It describes verified source, not a certified live deployment. Inspect relevant code again; stale comments and prior plans are not proof of behavior.
2. Read the relevant [PRODUCT_SPEC.md](PRODUCT_SPEC.md), [ARCHITECTURE_DECISIONS.md](ARCHITECTURE_DECISIONS.md), [ENGINEERING_ROADMAP.md](ENGINEERING_ROADMAP.md) and [TEST_STRATEGY.md](TEST_STRATEGY.md) sections. Check [DECISION_REGISTER.md](DECISION_REGISTER.md) for actual owner answers, approved scope and exceptions.
3. A `[PENDING]` answer is unresolved. Never infer a tax formula, recipient of points, refund rule, stock trigger, role permission, expiry/lock duration or offline guarantee from existing code, a recommendation, or silence. Stop policy-dependent work and obtain the missing answer; independent work within an already authorized scope can continue.
4. Confirm the current roadmap step or subphase, scope, relevant Dxx/ADR/Txx references, acceptance criteria and authorization. Apply already granted authorization to routine work within its scope. Treat milestone plans and estimates as planning references.
5. Implement a complete vertical business flow. Inspect all callers and consumers before changing an API/data/event contract: UI → transport → validation/auth/policy → service/engine → collections → event → dependent menu/staff/KDS/admin/receipt/report views → retries/tests.
6. Inventory legacy alternate routes, socket commands, timers and callbacks, not just the primary UI path. Note `_id` versus `id`, display numbers versus document IDs, table-name links and redemption pseudo-orders. Preserve or deliberately migrate every affected consumer.
7. Establish source baseline and preserve unrelated user changes. Inspect applicable repository instructions, but do not adopt the unrelated Known.RN/NestJS/PostgreSQL product assumptions recorded in existing local rules. Keep React/TypeScript/Express/Firestore/Socket.IO unless a separately approved change justifies otherwise.
8. Identify local/emulator, staging and production environments before running anything. Tests require an explicit disposable emulator/test project, deny production IDs/credentials and avoid booting live timers. Never run tests against production Firestore or use `backend/test.js` as an ordinary test; it is a live write probe. Do not run cloud diagnostics or URL-mutating scripts as harmless checks.
9. Do not expose secrets in output, patches, logs, screenshots or fixtures. Do not copy `.env` values/service-account contents to documentation or `VITE_*` variables. Use sanitized configuration names. Credential rotation, cloud access, deployments and migrations must remain within the user's authorized scope and environment permissions.
10. Before any data migration, define backup/restore coverage, dry-run results, ambiguity detection, checkpoints/idempotent rerun, before/after reconciliation and rollback/forward-repair strategy. Unknown live-data quality requires investigation and a revised estimate, not guessed mappings.

## IMPLEMENTATION

### Security and tenant context

- Every protected action derives identity, tenant and capabilities from authenticated server context. Client `restaurantId`, role, staff ID, phone and localStorage values are never authorization.
- Validate tenant/parent ownership for every referenced document, including mixed order lists. Scope reads, exports, errors and events as carefully as mutations. A single pilot tenant still requires two-tenant tests.
- Default-deny HTTP and socket access. Only explicitly approved public discovery/enrollment and credential-verification/session-issuance/recovery entry points bypass an existing authenticated session; they still validate inputs and enforce appropriate abuse/origin controls.
- Revalidate membership/revocation for protected operations and sockets. Cookie authentication includes the approved CSRF/Origin protection; hiding UI controls is not RBAC.
- Do not disable TLS verification or use fallback signing secrets. Validate environment configuration and fail closed. Validate payload sizes/types and uploads server-side.

### Business and financial invariants

- Never trust frontend prices, totals, discounts, tax, charge amounts or payment success. Recompute/verify through the approved server policy against accepted snapshots and revisions.
- Maintain one authoritative billing engine. Do not add independent calculation formulas to frontend components, print templates or exports. Every final receipt uses the immutable server snapshot.
- Maintain one settlement service for REST/socket/legacy callers. Direct `Paid` updates cannot be an independent payment path. A customer assertion or UPI link opening is not proof of funds received.
- Financial and repeatable operations require stable idempotency keys, payload matching and durable results. Entity-level constraints must also defeat two valid but different keys attempting the same settlement.
- Transactionally couple eligibility/invariant reads to protected writes. A batch after an unprotected read does not solve races. Keep external sends/printing/random identity generation out of retryable transaction callbacks.
- Commit critical business audit and outbox records with business state. Retried downstream stock/reward effects require deterministic effect IDs and balance/movement atomicity when enabled. No swallowed failure followed by false success.
- Preserve immutable paid history. Corrections/refunds use approved linked compensating records and reasons, never record deletion or rewritten totals. Monetary refund and stock restoration are separate policy decisions.
- Do not truncate a payable session to meet a query/transaction limit. Validate the approved operating envelope and expose unsupported bounds safely. No partial settlement disguised as success.

### Realtime and recovery

- Realtime events project durable state; they are not the source of truth. Derive rooms server-side, redact by role/session and include stable event IDs/revisions.
- Emit authoritative success only after durable commit. A socket emit is not an acknowledgement. Preserve pending command identity so timeouts/reloads can recover an existing outcome.
- Introduce minimal command receipts/audit/outbox/dispatch with P0-03 accepted orders; reuse them for P0-05. P1 strengthens recovery and verifies failure cases; it does not excuse volatile P0 business state.
- Every affected client reconnects with authentication, permitted rooms and authoritative snapshot reconciliation. Handle duplicate, missing, late and out-of-order events and snapshot/event races.
- Do not describe reconnect retries as autonomous offline service. P0/P1 uses approved fallback and ADR-10 stage 1. Device journals/local authority/leases/conflict rules require separate scope approval for stages 2–3.

### Preserve scope and data

- Do not refactor unrelated code while implementing a vertical slice. Extract the smallest useful service/repository/contract boundary; avoid framework migrations, broad file renames or cosmetic redesigns without a scoped need.
- Preserve existing working functionality unless the approved specification explicitly changes it. Security/financial defects are not behavior to preserve; replace them through tested approved contracts rather than unrelated deletion.
- Deferred features retain source and history. Close unsafe HTTP/socket mutations, scheduled work and downstream callbacks with server-enforced flags; hiding screens is insufficient. Keep all allowed reads scoped and authenticated.
- Flag changes cannot erase pending obligations or balances. Drain/reconcile according to the approved policy. Do not activate loyalty, inventory, promo or integrations merely because their existing code compiles.
- Keep `backend/routes/integrations.js` unmounted until the separately approved provider slice is complete. No live customer messaging or provider transactions as ordinary tests.
- Record schema versions and preserve legacy compatibility deliberately. Report ambiguous name-based mappings; never silently assign an ingredient/customer/session by a nonunique name.

## AFTER EDITING

1. Inspect the actual change set against authorized scope and preserve user edits. Check for secrets, unintended generated files, unrelated lockfile changes, old bypasses and consumers still using the prior contract.
2. Add/update meaningful regression tests for every critical security, financial, concurrency or recovery change. Use independent expected billing fixtures. Test both flag-enabled behavior and disabled legacy/callback paths where relevant.
3. Run the relevant Txx tests and required type/build checks. Include authoritative database assertions, denied roles/tenants, repeated commands, conflicting revisions and injected failures. A passing compile or happy path is not completion.
4. For changes affecting multiple interfaces, demonstrate the end-to-end menu/staff/KDS/admin/receipt/report contract. Verify all four production entries when build/deployment contracts change.
5. Validate migrations in an isolated environment, review dry-run counts/exceptions and prove reconciliation. Record restore/roll-forward limitations. Never report a migration as run when only its script was written.
6. Update CODEBASE_CONTEXT.md only with verified architecture/behavior changes and evidence. Remove resolved findings only when the corresponding tests support resolution. Keep proposals, implementation facts and deployment proof separate.
7. Update affected product/architecture/roadmap/test references when an approved decision changes them. Record owner decisions only from an actual owner response; do not fill approval fields with the assistant's recommendation.
8. Report requirement/root cause, existing code reused, every new file and its justification, modified files, behavior changed, tests/results, migration/compatibility impact and remaining limitations. Explicitly state checks that failed or could not run. Test changed behavior with meaningful regressions; compilation alone is not proof. Do not describe an untested build, undeployed fix or unverified backup as complete.

## ACCEPTANCE / STOP CONDITIONS

**A vertical slice is complete only when** its approved policy is implemented across all affected consumers, server auth/tenant/validation/business invariants hold, data/events are durable, retries/recovery are correct, required tests pass and rollout/migration implications are documented. Intermediate scaffolding may be reviewable without being called a complete slice.

Stop the dependent action and report the concrete blocker when:

- A required Dxx answer or implementation authorization is pending, contradictory or changes scope.
- The target environment is unknown, a test could reach production, or a command exceeds filesystem/network/cloud permissions. Do not bypass safeguards through alternate tools.
- A change can corrupt/erase live history without approved backup, migration and reconciliation treatment.
- A known critical security, financial or service-recovery defect remains in an enabled flow; do not waive it to meet day 20.
- An essential optional module, autonomous offline topology, printer dependency or legacy-data repair makes the 100-hour budget unrealistic. Re-estimate explicitly rather than silently omitting acceptance gates.
- Required tests fail, the production build cannot be reproduced, or deployment/restore evidence is missing. The deliverable may be a staging candidate with known blockers, not a pilot-ready release.

P0-01 can be separately authorized as a policy-neutral isolated baseline, with D01/D13 environment facts. Such authorization does not resolve D02–D08/D12 or permit dependent business code. Otherwise follow the complete decision gate in DECISION_REGISTER.md.

For Phase 0.6, carry out authorized P0-01 baseline/build/test/environment work only, then stop for review. Minimum structural changes for isolated testing are allowed; authentication implementation, financial changes, deferred business logic, live migrations and autonomous offline are not.
