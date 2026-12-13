# Reztro Architecture Decisions

## 4A-F2 Increment 1 employee presence

Presence comes from joined Staff and Kitchen sockets after existing session and tenant checks. Store the projection in the API process and reuse idle session revalidation. Presence does not participate in authentication, department grants, attendance or payments. The Staff Directory reads a separate compact projection authorized by the existing same-tenant Admin `staff.read` policy.

The current Socket.IO deployment model supports presence within one authoritative API instance. Local and test mode assume that model. Cloud mode defaults to unavailable. Enable `REZTRO_PRESENCE_SCOPE=single-instance` only when deployment guarantees that all Admin reads and employee sockets share one API instance, including during rollouts. Use `unavailable` for split routing, multiple instances or overlapping revisions. A shared presence authority for those deployments is a separate architecture decision.

## 4A-ACCESS employee authorization

Reuse `staff`, `authUsers`, `memberships`, `authSessions` and `securityAudit`. Managed memberships hold explicit department roles. The server resolves the selected application role and its capabilities. Existing tenant, service scope, current role and subscription checks remain in force. Preexisting memberships keep role-derived eligibility until an authorized explicit update. Multiple or ambiguous links require review before change. Every account change validates the current actor, target and tenant in a transaction.

Department changes advance the membership version. Password resets and status changes advance the credential version. Old sessions and sockets lose authority and remaining granted departments permit fresh sign-in. Owner-managed passwords use the current scrypt mechanism and private handoff. Explicitly delegated access managers cannot change administrative accounts or delegate further. Keep at least one viable owner and retain audit identities and existing employee data.

## Architecture constraints for the approved roadmap — 3 December 2026

Reuse the accepted application and persistence architecture for Step 4 remediation. 4A-AUTH requires separate authorization and covers independently scoped sessions, current HTTP and Socket.IO authority, and tenant isolation across all five entries. Existing D05 settlement remains authoritative. Step 5's billing and invoice records follow approved D06 policy, and Step 8 payment enhancements must preserve settled financial history and repeatable recovery.

Keep current domain contracts compatible with Step 10. Prefer stable order, line, outlet and command identifiers, versioned inputs, tenant-scoped authorization, atomic receipts and audit/outbox records. Future local persistence and synchronization must define conflict handling and recovery without rewriting authoritative history. Keep provider events behind integration boundaries with durable deduplication and source attribution. Online-only provider operations require connectivity and authorized access. The roadmap establishes sequencing and constraints for later authorized design work. [Roadmap](ENGINEERING_ROADMAP.md#owner-approved-11-step-roadmap) · [Permanent standards](IMPLEMENTATION_GUARDRAILS.md#permanent-engineering-standards)

## PLATFORM-01C-A backend control contracts — 2026-10-09

Extend existing platform command infrastructure rather than introduce a second authorization or persistence architecture. A shared inert configuration module avoids cyclic imports between security, onboarding, reporting and controls. The administrative control service receives the accepted validators/receipt/audit/current-authority helpers. Plans/global product gates remain code-controlled; tenant exceptions cannot edit configuration JSON or activate unfinished modules.

Mutation transactions reread current platform session/user, tenant and subscription, check expected versions, validate policy/state transitions, and atomically create command result, immutable revision where applicable and required audit. Preview reuses validation but performs no business write; preview does not waive commit-time checks. Stable event/receipt IDs and payload fingerprints make response-loss retries safe. Audit failure rolls back all authoritative effects.

Preserve one original booked agreement; amendments never create bookings implicitly. Current MRR/ARR resolve effective terms with accepted per-currency normalization. One pending future amendment is bounded and resolved on server reads without a timer. A pending amendment cannot be silently replaced; cancelled subscriptions are terminal. Additional scheduling/correction workflows require explicit later contracts, not arbitrary historical edits.

Keep account status separate from subscription and feature controls. Suspension blocks new/current principal checks and transactional order admission, but a tested already-admitted legacy write can finish after suspension. A universal commit barrier would require later domain transaction integration; it is not claimed here. Protected history/obligations remain intact under core-feature restrictions. No POS money or KDS lifecycle policy changes.


## PLATFORM-01B integration choices — 2026-10-09

The owner accepted01A and authorized the separate Company Portal and owner activation/setup. Reuse the shared transport's explicit platform selector; add a fifth Vite entry rather than merge company and restaurant administration. Hash routes preserve direct client/tab navigation without a server SPA fallback requirement. No new runtime dependency is added.

Activation is an additive approval mode: create the permanent tenant and disabled pending owner atomically, then issue a protected expiring single-use capability. Link issuance receipts persist no raw secret; keyed derivation permits safe recovery while the same capability remains current/unconsumed/unexpired. Replacement links rotate authority. The public activation entry requires exact Origin, rate enforcement and possession of that high-entropy capability (the entry's anti-CSRF credential); it creates no session. Existing restaurant login remains the sole normal session issuance flow. Existing password-provisioned01A identities remain compatible. Setup revalidates the current owner inside its transaction and updates the same tenant/profile; profile metadata never replaces identity.

Separate read-only reporting from platform mutation transactions. SaaS configured MRR uses active/nontrial/started/not-yet-renewal agreements; amount/month divisor1/3/12, aggregated in integer twelfths of minor units before rounding. ARR retains unrounded monthly precision. Bookings are initial configured amounts, not collected payments or accounting recognition. Currency conversion, assumed renewals, payment evidence and POS revenue input are excluded. Capacity overflow returns an explicit failure rather than inaccurate/partial figures.

Legacy audit compatibility requires a union: an approved client's clientId events plus its restaurantId events, ordered by createdAt DESC and documentId DESC. Firestore OR queries avoid duplicate events, and cursor validation requires one of the same bindings. Pending clients remain clientId-only. Both composite indexes are specified; production deployment of indexes remains an operator task, never attempted here.

UI read-only Platform Control/Settings sections leave additional management to01C; backend entitlements remain the only product-availability source. Local Chrome evidence and all remaining operational limits are recorded in the platform tracker. No automatic next phase.

## Implemented PLATFORM-01A choices — 2026-10-08

The owner explicitly inserts PLATFORM-01A after accepted P0-03A/B. [The platform tracker](PLATFORM_01_ACCEPTANCE_MATRIX.md) records implementation and actual tests. Platform identity is a distinct security realm (`platformUsers`, `platformSessions`, separate cookie/capabilities); it reuses the existing security factory rather than duplicating hashing/CSRF/session code. It is never an owner with cross-tenant bypass. Only platform_admin is active; future role names do not imply rights.

`platformClients` has no tenant identity while pending. Explicit approval generates permanent128-bit rst_ ID and atomically commits `restaurantTenants`, existing `admins`/`authUsers`/`memberships` compatibility records, `tenantSubscriptions`, setup=incomplete, platformAudit and platformCommands. Scoped command fingerprint/receipt plus approved-draft fence handles duplicate and distinct concurrent command IDs. Owner-login collisions fail closed under the preserved one-membership-per-login model. Password hashes stay only in identity records; credential intent fingerprints are keyed/private and never audit/API projections. Rotation of their signing key needs an explicit receipt recovery procedure.

Keep restaurantId distinct from future outletId. Profile rename does not change references. New owner session resolves membership tenant and safe setup state; legacy unmanaged records remain compatible without silent migration. Profile creation/provisioning explicitly derives employee tenant from authenticated membership. Tenants support audited, versioned active/suspended/reactivated state without history deletion. Existing auth/socket revalidation and transactional order admission enforce suspension; no restaurant generic platform flag is introduced.

SaaS subscriptions record explicit plan/cycle/agreed price/currency/dates/trial intent only, status=configured. They never touch POS money. Central plans separate entitled from implemented/enabled: all current core rights preserved, unapproved optional tiers/features remain disabled. No portal/setup UI, subscription payment provider, invoice, auto-renewal or outlet architecture in01A. Legacy email reconciliation scan, production indexes/IAM/load/retention and platform admin recovery remain deployment/later-slice work.

## Implemented P0-03B choices — 2026-10-08

See [slice B evidence](P0_03_ACCEPTANCE_MATRIX.md). Reuse the P0-03A sitting transaction and P0-02 security/resource readers for atomic order admission. `ordering.js` owns trusted catalog snapshots, subtotal derivation, scoped semantic receipts and leased durable projection intent; it does not own final bills, settlement or KDS transitions. Stable line IDs/public item snapshots preserve old field consumers and history without migration. Bill item projection keeps separately priced snapshots distinct; financial formulas are unchanged.

One Firestore transaction commits order, command receipt, sitting revision/activity, audit, notification and outbox. Reads revalidate current identity, assignment, table/sitting and catalog before writes. Command scope is tenant+sitting+principal+commandId; fingerprint ignores client financial hints. Replay requires current authorization and returns the same durable order; conflict409. Integer paise are used only for order lines/subtotal; totalAmount remains numeric INR. Unsupported commercial options fail closed rather than invent pricing.

The existing secure dispatcher handles post-commit projection. A30-second lease/backoff allows recovery after emission failure or factory restart; delivery may repeat after an uncertain dispatch acknowledgement. KDS ID dedupe and existing snapshot reads remain; admin bell refetches durable notification count on replay. Browser sessionStorage retains exact pending submissions through refresh, never authentication authority. Full offline/financial idempotency and durable KDS timers are outside B.

Local readiness is distinct from HTTP liveness and lazy SDK initialization. Absent configured emulator produced native ECONNREFUSED. Both workers now check local reachability, serialize runs, back off and log safe cause/recovery. Cloud uses the actual SDK without local fallback; production IAM/index/network readiness remains untested. No external service or new dependency was added.

## Implemented P0-03A choices — 2026-10-08

This implements only the D08 sitting subset, with evidence in [P0_03_ACCEPTANCE_MATRIX.md](P0_03_ACCEPTANCE_MATRIX.md). Stable table/session IDs and a transactional activeSessionId pointer replace query-then-create authority. Lifecycle rules live in the focused table-sessions module and reuse existing security/Firestore infrastructure. Transactions also admit participants/orders and commit closure/QR actor/reason audit. The historical P0-02 audit-intent limitation below is superseded for these lifecycle transitions.

Use active→closed/expired, no unnecessary intermediate state. Normal closure blocks all persisted orders outside Paid/Completed; no bill formula inference. Preserve existing 90-minute empty-only expiry with transactional recheck and existing 10-minute sweep. Force closure/QR rotation requires capability and 8–500-character reconciliation reason; exceptions retain debts/history. Table deletion deactivates while preserving IDs and rejects unresolved history.

Open/rotation commands persist scoped receipts, and retry enrollment recovers the same scoped guest capability without extending expiry or reviving revocation. Participants are keyed by sitting/principal, not contact phone (technical bound100). Old command replay cannot open another sitting or rotate/close a later one. Frontend/backend must deploy together because join/rotation require commandId. No new runtime dependency.

Single legacy active sitting is lazily adopted; ambiguous duplicates/pointers require explicit reconciliation. Historical labels are not rewritten. Floor/current bills use current sitting/table identity; stable table card selection prevents merging same-name tables. Events follow commits; scoped snapshots and authenticated rejoin recover durable state, without outbox/replay or full offline support. All ordering-idempotency, KDS redesign, billing and settlement targets outside this subset remain future work.

## Implemented P0-02 choices — 2026-10-07

This checkpoint records actual ADR-02/03 and security portions of ADR-08/09/12 under subsequent P0-02 authorization. Older target-design paragraphs remain proposals outside that implemented subset. Evidence: [P0_02_ACCEPTANCE_MATRIX.md](P0_02_ACCEPTANCE_MATRIX.md), actual emulator46/browser16 tests.

- Retain Node crypto scrypt (N131072/r8/p1, 16-byte random salt, 64-byte output, constant-time verification, bounded hashing concurrency); no additional runtime hashing library or plaintext fallback. Controlled owner CLI and protected owner provisioning/reset, with reasons and audit, preserve existing profiles.
- Use four-hour opaque 256-bit HttpOnly/Strict cookies; cloud mode uses Secure __Host cookies. Raw tokens are only cookies/transient server transport context; digest lookup persists no raw token. HMAC token-bound CSRF plus exact Origin covers mutations and socket handshake. Current enabled/versioned user/membership and owned profile checks apply at every protected operation/delivery.
- `authUsers`: SHA-256 normalized-login document ID, login/hash/enabled/membershipId/version/updatedAt. `memberships`: digest of userId:tenant, user/tenant/role/grants/profile ID/enabled/version. `authSessions`: token digest ID, user/membership/tenant/version snapshots, createdAt/expiresAt/revokedAt. `guestCapabilities`: token digest ID, tenant/sitting/table/QR digest and timestamps/revocation. `authRateLimits`: hashed key with count/until. `securityAudit`: generated ID, safe event/outcome/actor/tenant/time and operation-specific target/reason; bootstrap operator has no browser actor and records null actor with controlled reason.
- Explicit expiry is enforced even if old documents remain. Before deployment configure/test Firestore TTL or bounded cleanup for session/guest expiresAt and rate-limit until; define audit retention separately. Cleanup must not delete users, memberships, historical profiles or audit records as session garbage. No production TTL/migration was deployed in this audit.
- Current model supports one selected tenant membership per login. Owner/global multi-outlet impersonation is absent; conflicting provisioning fails closed. Legacy roles must be explicitly mapped. Controlled reset invalidates old sessions, removes only credential fields and preserves history. Deployment requires backup/dry-run/ambiguity review, approved resets, credential exposure rotation, counts/reconciliation and rollback/forward repair; none was run on live infrastructure.
- Flat existing resources remain, protected by reusable owned-resource/parent/assignment checks. Browser apps share transport and session gates. Socket rooms are server-derived; commands and per-recipient projections use fresh authority, a bounded queue and idle rechecks. Single-instance implementation is not a multi-instance adapter or instantaneous cluster revocation.
- QR regeneration invokes existing force closure, so it now shares session.close and reason/audit-intent requirements. Both browser callers send reasons. This audit-intent record precedes mutation; it does not claim transactional closure or financial audit success. Receipt title serialization uses DOM text escaping. No financial/lifecycle algorithm changed.

Same-origin HTTPS/proxy deployment and physical browser testing remain required. Durable command receipts/outbox/tasks, financial idempotency, automatic transition redesign and broad offline recovery remain in the approved P0-03/05/P1 slices; ADR-05/06/07/08 are not fully implemented by security acceptance.

Phase 0.6 update (2026-09-19): the owner approved the V1 defaults recorded in [DECISION_REGISTER.md](DECISION_REGISTER.md), with D06 engineering principles approved but exact tax/billing fixtures pending. ONLY P0-01 is authorized. Remaining operational details may be finalized as delegated before related tests/pilot acceptance. Preserve all deferred capabilities using [FEATURE_PRESERVATION_MATRIX.md](FEATURE_PRESERVATION_MATRIX.md); later-phase recommendations below are not implementation authorization.

Status reviewed 2026-09-21: target architecture with owner-approved V1 defaults recorded in DECISION_REGISTER.md (2026-09-19). Only P0-01 implementation is authorized and its local baseline is complete. Remaining ADR implementation details are proposals, not implemented capabilities or permission to begin P0-02. This file changes no application behavior. Sequencing and acceptance are in [ENGINEERING_ROADMAP.md](ENGINEERING_ROADMAP.md) and [TEST_STRATEGY.md](TEST_STRATEGY.md). Current evidence is in [CODEBASE_CONTEXT.md](CODEBASE_CONTEXT.md).

## ADR-01: Retain the stack and extract complete business flows

**Decision proposed:** retain React/TypeScript/Vite, Express/CommonJS, Firestore and Socket.IO. No framework, database or whole-backend TypeScript rewrite is needed for the pilot. Extract services as each vertical slice is repaired; maintain working entry points while migrating their consumers together.

**Phase 0.7 owner constraint (2026-09-21):** systematic UI modernization will converge on the reusable Reztro design system specified in PRODUCT_SPEC.md across all four interfaces. Preserve capabilities and existing access/recovery contracts, reuse suitable components, and retain React/Vite. A visual redesign alone does not authorize a framework rewrite; a future architecture change requires an explicitly approved ADR. This records direction only and starts neither component implementation nor P0-02.

The current problem is missing invariants and security boundaries, not a demonstrated inability of the stack to support the pilot. A SQL migration or microservices split would add migration/operations risk without fixing the duplicated settlement by itself. Revisit storage only after measured access-pattern, transaction-size, reporting or cost constraints justify it.

Proposed boundaries, introduced incrementally rather than scaffolded in bulk:

```text
React interface -> shared API client -> route schema -> authentication/policy
    -> application service -> tenant-scoped repository -> Firestore transaction
                                      |                      |
                                 read models          audit + outbox
                                      |                      |
                             scoped snapshot API    retryable dispatcher
                                                             |
                                                     authorized sockets
```

Suggested new backend folders are `auth/`, `http/`, `services/`, `repositories/`, `domain/`, and `workers/`. Existing `server.js` becomes composition/routing progressively. Existing engines become domain/service collaborators; they must not retain independent settlement authority. Frontend `utils/apiFetch.ts` can become the common transport; introduce domain contracts and reusable recovery hooks only when used by the slice.

**Tradeoff:** temporary adapters coexist with legacy shapes. Each adapter needs a retirement item and tests. Preserve `_id`/`id` consumers explicitly; display numbers never become database identifiers. Do not spend the pilot budget on unrelated component cleanup or replacing all state management.

## ADR-02: Establish one authenticated principal and revocable sessions

**Decision proposed:** for the controlled pilot, use server-managed opaque staff/admin sessions in secure, HttpOnly cookies, with explicit expiry/revocation and password hashes from a vetted password-hashing library. Pin and review the concrete library/configuration during P0-01/P0-02. Reuse a single identity model for admin, staff and kitchen rather than keeping separate ineffective login gates.

Proposed records: `users` (identity and credential metadata), `memberships` (user, restaurantId, capabilities, active/version), and `authSessions` (hashed token, user, selected membership, expiration/revocation). Existing `admins`/`staff` remain profile sources during migration. Authorization uses current membership state; removal/revocation cannot wait indefinitely for an old browser token. Do not store raw session tokens in database or logs.

Use a same-origin reverse proxy for `/api` and sockets where possible. Cookie sessions require CSRF protection for mutations, Origin checking and restrictive CORS; HttpOnly does not remove those requirements. Authenticate socket handshakes against the same principal, reject unauthorized origins, revalidate permissions on commands and disconnect/revoke access when membership expires or changes. All interfaces query an authenticated session endpoint; a stored `restaurantId` is never authentication.

Controlled provisioning/reset and the revocable HttpOnly session direction are owner-approved defaults (D03), subject to environment validation; implementation awaits P0-02 authorization. In that authorized slice, migrate plaintext passwords through controlled reset/provisioning, remove plaintext values after verified migration, and invalidate legacy tokens. Never continue plaintext comparison as a permanent fallback. Do not send credential-reset secrets in logs. Legacy phone-only routes must close or delegate to the new approved identity flow.

Google login is disabled until it can validate the correct token type, issuer/audience/expiry, verified identity and approved account linking through a supported verifier. A managed identity provider is a valid alternative if already deployed or chosen before implementation; choosing it changes provisioning/session migration estimates. It is not necessary to build both approaches. Password reset UI must work through the chosen flow or explicitly show the controlled recovery process.

**Consequences:** this adds a small identity/session schema but removes several insecure parallel gates. Rate-limit authentication and sensitive endpoints; shared-store limiting is needed before multiple API instances. Offline access is a separate limited lease, not an excuse to trust arbitrary expired browser profiles.

## ADR-03: Tenant and session isolation belong on the server

**Decision proposed:** every service receives an immutable request context containing authenticated actor, authorized restaurantId, capabilities, request ID and device/session scope. Client tenant fields may be routing hints but cannot establish authority or overwrite persisted ownership.

- Retain `restaurantId` as the pilot tenant key in existing flat collections. Require it on new business records. Use stable table/session/menu/ingredient IDs for relationships.
- Repositories require tenant context for reads, lists and mutations. A global document lookup must verify its tenant before returning or changing anything. Validate every referenced document's tenant and parent relationship, not just the outer payload.
- Public endpoints form a small explicit allowlist: health without sensitive details, restricted QR discovery/menu, permitted session enrollment, and the approved credential-verification/session-issuance or recovery entry points. Authentication entry points validate credentials/challenges and enforce rate/origin/CSRF controls as appropriate; they do not expose public account/tenant administration or unrestricted signup. Table listings, contact information, stock/cost, staff lists and configuration are not implicitly public.
- Customer access uses an unguessable, expiring session-participant capability issued after validated QR enrollment; store only its hash server-side. A session ID or phone number alone grants nothing. If using cookies, scope independent participant capabilities so multiple table sessions do not accidentally replace one another; if using bearer capabilities, protect storage and never put them in URLs/logs. Final transport choice must pass the browser flow tests.
- Customer reads/events are scoped to the authorized session with redacted participant data. Staff receive only permitted operational data; kitchen receives the fields it needs, not customer phone/financial exports.
- Firebase Admin remains the only business-data path. Server authorization is mandatory regardless of Firestore client rules. Deny unneeded direct client database access; review actual rules/IAM/deployment separately because none is supplied here.

Default-deny route/event coverage includes hidden and disabled features. Enforcing only the new screens would leave legacy public paths exploitable. An inaccessible optional endpoint may return a consistent disabled/not-found response, but must not retain an unauthenticated write path.

**Future multi-outlet:** introduce outlets and explicit outlet membership/filtering later, without reinterpreting an existing restaurantId as an outlet. Migration must backfill one initial outlet per tenant and verify all reports/keys before cross-outlet access is enabled.

## ADR-04: Validate contracts and separate domain state

**Decision proposed:** select one runtime schema validator, validate HTTP params/query/body and socket commands before services, reject unknown privileged fields, and normalize error responses. Define types from the same contract where practical. Validate IDs, bounded quantities, finite numbers, enums, lengths, timestamps and reference ownership. Uploads have independent byte/count/type limits and verified media types; client compression is not validation.

Proposed command responses contain `{ data, revision, requestId }`; errors contain `{ error: { code, message, retryable, details }, requestId }`. Use consistent distinctions for unauthenticated, forbidden, invalid input, conflict/stale revision, rate limit and dependency unavailable. Do not expose stack traces, SDK errors or credentials. Conflict details expose only authorized current-state information.

Separate preparation status, bill status, payment status and session status. Transition tables live in domain code and are tested. Direct setting of `Paid` is not a general order-update operation. Existing `Redeemed` pseudo-orders are excluded from food queues and migrated to adjustment/ledger representations only through reconciliation, never silently reclassified as sales.

Services coordinate invariants; repositories encapsulate queries; handlers translate transport. Client-side checks improve UX but do not authorize or price a transaction. Prefer stable error codes and per-command recovery over arbitrary retries of every mutation.

## ADR-05: Additive Firestore schema and explicit transaction boundaries

**Decision proposed:** keep collections while adding versioned fields and purpose-specific records. Suggested target additions, introduced only with the owning slice:

| Record | Purpose and invariants |
|---|---|
| Table active-session pointer | Table document stores current session ID; transaction checks pointer, session status and tenant before creating/joining |
| Order/line snapshots | Stable IDs, restaurantId/sessionId, accepted menu price/quantity, preparation revision; later recipe snapshot/version |
| `bills` | Immutable finalized totals/line snapshots; versioned open quotes; currency, policy version and source order revisions |
| `paymentRequests`, `payments`, `refunds` | Durable pending requests, immutable confirmations and linked compensation; no client authority over payable amount |
| `commandReceipts` | Idempotency key scope, request hash, state, durable result/reference and retention metadata |
| `auditEvents`, `outboxEvents` | Committed with the business operation; stable event ID, tenant, aggregate revision, safe payload/reference |
| Inventory/rewards movements | Stable source/effect IDs, signed deltas, reason, actor and source snapshot; reconciled materialized balance |
| Version/migration metadata | Schema version, migration run/checkpoint and validation outcome |

Use transactions for predicates plus writes: active-session uniqueness, expected revision, settlement eligibility, redemption availability and inward balance updates. A batch of writes does not protect a prior untransactional eligibility read. Transaction callbacks must be safe to rerun: no socket sends, external calls, printing or random identity generation inside a retrying callback. Generate stable identifiers before it.

Bound transaction work explicitly. Define and test the pilot maximum bill size from D01; never silently settle only the first 100 orders. If a required session exceeds the safe transaction/document size, reject before any financial write and provide an operator recovery path, or implement a separately designed durable settlement state machine. Large-session support cannot be claimed through chunked partial success.

Queries need tenant/session filters, explicit ordering, pagination cursors and documented indexes. Reports can paginate; bill construction must obtain the complete authoritative payable set and validate its revision. Use server timestamps for new canonical records and restaurant timezone only for business-day interpretation. Versioned readers handle legacy ISO strings until migration completes.

Migrations have dry-run output, counts, ambiguous-reference reports, backups, checkpoints, idempotent rerun and rollback/roll-forward instructions. Names are not safe automatic join keys where duplicates exist. Existing bad balances and duplicate payments require owner-reviewed reconciliation; adding a new schema does not repair their history.

## ADR-06: Idempotent commands and a single settlement service

**Decision proposed:** all financially or operationally repeatable writes accept stable command IDs. Store a receipt keyed by tenant + actor/device scope + operation + client command ID, with canonical payload hash. Same key/same request returns the original result; same key/different request conflicts. Separately enforce entity-level invariants so different command IDs from two cashiers cannot settle the same bill twice.

Recommended settlement transaction:

1. Authenticate/authorize actor; validate request and bill reference outside/inside the transaction as required.
2. Read command receipt, current membership when necessary, bill/session/eligible orders and expected revision.
3. Reject stale, foreign, incomplete, already-conflicting or unsupported partial settlement.
4. Recompute/verify the authoritative quote with the approved policy version; never trust submitted amount/discount alone.
5. Atomically record immutable payment/final bill, associated order financial references, session financial transition, command result, audit event and outbox events.
6. Return the durable result. Dispatch scoped events and any approved secondary effects after commit.

Legacy PATCH Paid, REST payment and socket confirmation must converge here. Frontend checkout issues one command, not a Paid PATCH per order followed by a payment. Separate provider/cash/UPI evidence and actor fields so “manually verified” cannot masquerade as gateway-confirmed.

Inventory/loyalty effects, when enabled, have deterministic effect IDs and transactionally couple balance updates to movement receipts. If policy requires atomic eligibility/reservation before settlement, perform it in the settlement boundary or an explicit reserved-state protocol. Post-commit earning/consumption effects may be durable asynchronous work only when the UI and reconciliation report expose their pending/failed state. The legacy earn-before-consume dependency is preserved until replaced by an approved ledger computation using immutable inputs.

Do not advertise exactly-once transport. Delivery may repeat; business effects must be idempotent and recoverable. Command/effect retention cannot expire before the supported retry/offline/reconciliation window (D12/D13). Financial source uniqueness remains even after transport receipts are archived.

## ADR-07: One authoritative billing policy and immutable receipts

**Decision proposed:** implement a pure server billing calculator driven by an approved versioned policy and immutable inputs. Integer minor units represent stored monetary amounts. Percentages and fractional quantities use an explicit decimal/scaled representation with documented rounding points; binary floating-point must not choose the final payable amount implicitly.

The calculator returns line bases, discounts, taxable bases, tax components, service/extra charges, rounding adjustment and grand total. D06 supplies their legal/business ordering and applicability; the current three formulas are not specifications. The frontend displays server snapshots. A shared pure module may support preview, but the server recomputes and compares the accepted quote. InvoicePreview and PaymentModal must stop independently inventing totals.

Finalized invoices preserve policy version, issuer fields, price/charge snapshots, numbering reference and payment links. Configuration edits do not rewrite them. Corrections use approved void/credit/refund records; do not mutate history to make a report reconcile. Invoice-number allocation must be transactional and follow D06; random order display IDs are not invoice uniqueness controls.

**Deferred:** partial payments, splits, tips, foreign currencies and gateway capture/refund state machines unless explicitly pulled into scope. Fail clearly on unsupported options rather than treating reduced tender as a discount.

## ADR-08: Realtime is a scoped projection of durable state

**Decision proposed:** use authenticated rooms derived on the server: authorized staff operational scope, kitchen scope, and customer session scope. Reject arbitrary `restaurantId` room joining. Build role-specific payloads; never send restaurant-wide raw customer orders to guest sockets.

Commit an outbox event alongside critical state. An initial dispatcher may run with the API process if it scans durable pending records on startup and periodically, uses transactional leases, retries with bounded backoff, and survives crashes. No need to activate the dormant Redis subsystem solely for the pilot. Multiple workers later require lease/fencing and health metrics. Duplicate sends are expected: event ID and aggregate revision let clients deduplicate/ignore older projections.

Socket events invalidate/update views; authoritative snapshot APIs resolve missed or out-of-order messages. On connect/reconnect, authenticate, rejoin permitted rooms and fetch current orders/session/bill/pending requests. Avoid snapshot/event races with a revision watermark or by buffering events then reconciling against snapshot revisions. Durable event replay cursors are optional later; a correct complete snapshot is required now.

Use HTTP commands for core mutations initially; migrate socket commands to delegate to the same services or disable them. A socket acknowledgement is not durable success unless it contains the committed command result. Waiter/payment tasks are persisted; removal from UI follows acknowledgement, not emit.

Scheduled transitions/reminders use durable due times, claimed jobs and recorded outcomes. For the pilot, remove unapproved automatic kitchen timers rather than rebuilding them without a product decision. Process timers may poll durable work; they must not be the only record that work exists.

## ADR-09: Frontend recovery and minimum shared infrastructure

**Decision proposed:** retain the four React entry applications. Introduce one configured API/socket origin, authenticated transport, typed results/errors and command identity handling. Add a shared recovery pattern for uncertain submissions, reconnect refetch and visible pending/rejected actions. Avoid adopting a global state library solely to reorganize pages; use one if measured slice needs justify it.

Namespace storage by app/identity/tenant/session. Never clear all localStorage on customer logout. Cache display state only as a projection; financial success and authorization come from the server. Loading/empty/forbidden/conflict/offline states are first-class. Print receipts from escaped/structured content and the same snapshot, not unsafe interpolated HTML. Include staff-dashboard in the production build and fix import casing across all entry points.

Prefer additive contracts behind per-tenant flags; migrate all affected menu/staff/kitchen/admin consumers together. Mixed frontend/backend versions must receive explicit compatibility errors or use supported adapters, never silent schema corruption.

## ADR-10: Offline synchronization is a staged architecture

**Decision proposed:** distinguish recovery, single-device offline operation and shared local operations.

1. **Pilot recovery:** persist in-flight command identity and minimal pending input, recover unknown outcomes, rehydrate server pending requests and resync snapshots. Do not cache credentials or label disconnected new orders as accepted. Manual operational fallback requires D12 approval.
2. **Single designated device:** add service-worker asset availability and an IndexedDB command journal with local IDs, dependencies, base revisions, payload hash, actor/device lease, timestamps and states (`queued`, `sending`, `acknowledged`, `conflict`, `rejected`). A page refresh does not lose queued work. Verify storage durability/quota and browser/device lifecycle on the actual pilot hardware.
3. **Shared local operations:** if customer/staff/KDS must share accepted orders without internet, choose a trusted local authority/relay with durable storage, device enrollment, reconciliation and support procedures. A cloud API plus separate browser queues cannot deliver this property. Evaluate onsite network/power/security/backup before selecting hardware or datastore.

Critical offline scope is orders, kitchen/KOT, necessary session state, provisional billing, pending payment observations and synchronization. Noncritical analytics/configuration and loyalty redemptions remain online initially. Customer phones default to cart preservation and staff assistance, not independent offline order acceptance.

Sync preserves per-session dependencies: create/join session before order, accepted order before preparation event, approved quote before payment intent. Server runs the same authorization, schema and business validations as online commands. Different local IDs are mapped durably to canonical IDs. Replays reuse command IDs and effect identities.

Conflicts must be explicit: closed session, revoked actor, stale menu price, unavailable item, changed tax policy, exhausted inventory, double payment or divergent kitchen progress. No last-write-wins for balances/financial state. A manager resolves eligible conflicts through auditable commands. Do not auto-reprice a customer-approved order without the approved policy/consent process. Offline device lease limits exposure to revocation lag; D12 decides maximum duration and scope. Expired lease queues may be retained for reconciliation but cannot automatically authorize new service.

Offline receipts are provisional unless an approved local authority/numbering design supports final issuance. Offline UPI/gateway observations remain unverified. Losing a device with unsynced data requires an operational incident/recovery procedure, not a claim that cloud backup covers local-only orders.

## ADR-11: Errors, audit, observability and operational recovery

**Decision proposed:** structured logs with request/command/tenant/aggregate IDs, safe error category, timing and outcome. Redact passwords, tokens, service-account contents, customer contact details and provider secrets. Return generic dependency failures to clients, preserve actionable classified diagnostics internally. Logging is not a substitute for transactional business audit.

Critical audit records commit with mutations and are append-only through application APIs. Optional analytics/log shipping failures must not silently undo committed payments; financial audit persistence failure must fail the transaction. Audit both authorized corrections and security-relevant denied actions, without leaking foreign-tenant entity details.

Monitor authentication failures, order acceptance latency, unacknowledged orders, command conflicts, settlement failures, oldest pending outbox/effect age, reconciliation mismatches and dependency availability. Separate liveness from readiness; a constant `/health` success does not prove Firestore or the dispatcher is operational. Alert ownership and thresholds are part of the pilot runbook.

Backups cover Firestore data, deployable source/configuration, indexes/rules, media references/assets as required, and secret recovery through a secure mechanism. D13 sets retention/RPO/RTO. Verify an isolated restore before pilot; document who runs it and how reports/balances are reconciled afterward. Cloud export does not back up unsynchronized device journals. Do not claim backups exist based on this proposal.

Rollouts require a migration/version check, rollback-compatible readers or a documented forward repair, and a way to stop new commands while preserving reads and pending work. Restoring an old backup after new payments is a reconciliation event, not an ordinary code rollback. Capture subsequent transaction records to avoid duplicating collections after restore.

## ADR-12: Environment, secrets and feature flags fail closed

**Decision proposed:** validate environment configuration at startup. Remove forced TLS-verification disablement and default signing secrets. Keep service credentials outside distributed source; assess exposure and rotate/revoke through the infrastructure owner. Supply sanitized example variable names, supported Node/platform policy, deterministic lockfile installs and documented launch/build commands during implementation.

Separate local/emulator, test/staging and production projects/credentials. Automated tests refuse production project IDs and do not import a boot path that starts live timers or cloud probes. Public `VITE_*` values contain no secrets. Use HTTPS/WSS and exact allowed origins; centralize URL configuration instead of hostname/port assumptions. Bound JSON/uploads, timeouts and request rates.

Feature flags are server-enforced and tenant-scoped, defaulting disabled for incomplete functionality. Frontend flags explain available capabilities but cannot authorize. Disabling inventory/loyalty must also disable engine callbacks and legacy endpoints. A flag change cannot erase in-flight obligations: define drain/reconciliation behavior. Audit sensitive flag changes; test both states. Pilot flags should be simple validated configuration, not a new feature-management platform.

## ADR-13: Gate future integrations and AI on trustworthy contracts

**Decision proposed:** leave `backend/routes/integrations.js` unmounted until provider authentication, exact raw-body signature verification, route ordering, deduplication, tenant mapping, retries and real provider contracts are implemented. Queue publication must follow durable ingest; webhooks get stable external IDs, unique ingestion/effect records and reconciliation. Keep provider secrets outside frontend payloads and logs. A gateway webhook must reconcile against a server-created payment intent, amount/currency and provider reference.

Multi-outlet, automated messaging and CRM require explicit consent/access and reporting contracts. External side effects cannot be rolled back by Firestore; use durable intents, provider idempotency where supported, reconciliation and compensation.

AI reads governed, tenant-scoped, reconciled views with source period/freshness and provenance. Treat free-text feedback/menu/provider content as untrusted data. Tool access remains read-only by default; proposed campaigns require authorized human approval before sending. Deterministic billing, inventory, authentication and financial mutations remain outside model authority. Evaluate accuracy, tenant leakage, unsupported claims, prompt injection and cost before release.

AR/3D assets are optional progressive enhancement; ordering must work without them. Future media generation/upload needs content review, rights/provenance, size/performance budgets and fallback images. None of these capabilities belongs in the 20-day critical path.

## Approval and implementation checkpoints

These ADRs describe target architecture, not proof of completed behavior. The owner-approved defaults in DECISION_REGISTER.md govern their adopted principles, including D03's session direction and D12's Stage 1 scope. Concrete libraries, migration details and remaining policy fixtures still require inspection and validation in the authorized slice. ADR-10 stages 2–3 and ADR-13 remain future designs requiring separate scope/estimates. [IMPLEMENTATION_GUARDRAILS.md](IMPLEMENTATION_GUARDRAILS.md) governs edits. Each implemented decision gains test evidence, migration notes and actual deployment constraints. Update CODEBASE_CONTEXT.md only with verified facts. P0-01 completion does not authorize P0-02.
