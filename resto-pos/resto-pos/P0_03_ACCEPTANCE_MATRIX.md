# P0-03 acceptance tracker — authorized slice A only

Created 2026-10-07 before lifecycle implementation; final verification resumed 2026-10-08. P0-03 as a whole is NOT complete. Preserve accepted P0-02; no B ordering/C KDS/04 billing/05 settlement work.

Statuses: PENDING, IN PROGRESS, IMPLEMENTED, VERIFIED, BLOCKED. VERIFIED requires evidence, not compilation alone.

Search/reuse: inspected server session helpers/routes/timers, security ownership/capability helpers, existing test suites and project filenames; no session domain module or P0-03 tracker exists. A small `backend/table-sessions.js` is justified because transactions/transition rules are business lifecycle, not authentication policy, and adding them throughout server.js would preserve scattered mutations. A dedicated lifecycle emulator test file is justified for concurrency/recovery fixtures separate from the preserved security suites. Existing launchers, policy, transport and browser suite will be extended, not duplicated. No broad framework/service scaffold.

| ID | Requirement | Status | Files/modules | Required evidence | Remaining issue |
|---|---|---|---|---|---|
| A01 | Recovery and scope: Authoritative documents, D08, all existing changes and 33 feature classifications reviewed/preserved. | VERIFIED | planning documents; current Git tree | Source hash comparison against pre-slice manifest; no original file removed; accepted P0-02 preserved. | No Git staging/commits or live migration. |
| A02 | Isolated emulator: Java 21 restored; explicit disposable loopback Firestore and fail-closed harness preserved. | VERIFIED | backend/config/runtime.js; scripts/run-emulator.cjs; run-tests.cjs | Java 21.0.12.1; pre-slice actual emulator 46/46; final emulator 68/68 incl transaction/write/read/delete and guards. | Runtime is temporary; restore PATH after environment reset. |
| A03 | One active sitting: Transactional table pointer; concurrent QR/staff joins converge; ambiguous legacy sessions fail closed. | VERIFIED | backend/table-sessions.js (new lifecycle boundary); server.js | Final lifecycle suite: simultaneous first QR joins, mixed staff/customer opens, independent tables, legacy adoption/duplicate rejection. | Existing ambiguous legacy duplicates require manual reconciliation; no automatic repair. |
| A04 | Stable identity: Session ID and table document reference independent of names/phones; history retained. | VERIFIED | table-sessions.js; security-policy.js | Rename/history/deactivation and same-name physical-table tests pass; stable tableDocId/sessionId persisted. | Historical display names remain snapshots; no record rewrite. |
| A05 | Guest scope: Reuse accepted capability model; distinct sitting scope and contact-only phone. | VERIFIED | security.js; table-sessions.js; MenuApp.tsx | Copied/foreign IDs, phone-only denial, old/new scope, same-phone distinct capabilities pass. | Possession of a valid QR remains approved enrollment authority; no OTP. |
| A06 | Participant retries: Stable participant identity and transactional registration; duplicate retry does not duplicate contact records. | VERIFIED | table-sessions.js; MenuApp.tsx | Five concurrent registrations produce one participant; duplicate enrollment produces one capability. | Contact changes on an existing participant return 409; bounded to 100 participants per sitting. |
| A07 | Transitions: Central active→closed/expired transitions and pointer clearing; no arbitrary status authority. | VERIFIED | table-sessions.js; server.js | Lifecycle durable state assertions pass for active to closed/expired and pointer clearing. | No intermediate closing state needed for these atomic transitions. |
| A08 | Normal closure: Persisted unresolved orders block normal close; no new financial calculations. | VERIFIED | table-sessions.js; existing close callers | Unpaid/unknown state rejects ordinary close; paid/empty closes; partial cashier settlement keeps remaining unpaid sitting active. | Uses persisted Paid/Completed state, not financial reconciliation; P0-05 remains open. |
| A09 | Force close: Current capability and owned scope; reason/actor/audit committed with transition; preserve financial history. | VERIFIED | table-sessions.js; security-policy.js; staff caller | Concurrent force-close commits one actor/reason audit; invalid reason/guest/foreign scope denied; history unchanged. | Exception closes operational scope, does not forgive/reconcile debt. |
| A10 | QR rotation: Atomic QR/closure; explicit reason and force authorization; old links/capabilities stale; history retained. | VERIFIED | table-sessions.js; security.js; TableManagement.tsx | Concurrent rotation gives one token; old QR/cap rejected; later retry does not close new sitting; history intact. | Rotation intentionally force-closes/revokes, with reason and capabilities; browser 20/20 also passed. |
| A11 | Session command retries: Stable open/enrollment and rotation command identity; old retries never reopen closed sitting. | VERIFIED | table-sessions.js; frontend callers | Lost-response enrollment retry returns same capability; old open receipt after closure returns 409; close replay durable no-op. | Receipts have no TTL; safe retention/compaction remains a deployment policy. |
| A12 | Expiry and deletion: Empty-only documented expiry; unpaid protection; history-preserving table deactivation. | VERIFIED | table-sessions.js; server.js | 90-minute empty-only expiry; expiry/order race; tombstone history and renamed unpaid deletion denial pass. | No automatic expiry for any sitting with persisted orders, including paid history. |
| A13 | Stale-write fence: Existing order persistence checks and touches sitting atomically, without pricing/settlement changes. | VERIFIED | table-sessions.js; server.js | Order/ordinary-close race and participant/closure race assert serializable final state; expiry/order race passes. | Order admission fence only; no order/financial idempotency claim. |
| A14 | Realtime recovery: Emit after commit; snapshot/reconnect/backend restart recover durable sitting; retain event authorization. | VERIFIED | server.js; security-realtime.js; shared transport | Backend factory restart recovers same scoped snapshot and auth; preserved socket reconnect/revalidation suite passes. | Browser 20/20 passed; no outbox, event replay, multi-instance fanout or offline acceptance. |
| A15 | All caller compatibility: Customer/staff/admin/kitchen contracts reviewed; affected callers updated together; no redesign. | VERIFIED | four frontend entries; shared API | Real Chrome browser 20/20: customer QR/refresh/order/closure, staff floor/order/service, kitchen readiness/reconnect, admin management/rotation. | No rename UI introduced; disposable rename fixture exercises real consumers. Physical Safari/LAN/HTTPS remains unverified. |
| A16 | Security regressions: P0-02 auth/roles/tenant/CSRF/receipt/socket audience remain passing. | VERIFIED | existing security and browser tests | Preserved full P0-02 emulator tests pass inside 68/68, including HTTP, scopes, CSRF, Socket.IO audiences/revocation. | Receipt injection and QR browser regressions also passed in 20/20. |
| A17 | Inventory: Reviewed new snapshot/normal-close routes and preserved event names. | VERIFIED | route inventory tooling/artifacts | Actual registration assertion 90/88 and inventory drift check pass; 11 commands/24 events unchanged. | Two protected additions only; join/rotation now require commandId. |
| A18 | Build/baseline: Syntax/backend/frontend/type37/four-entry build/whitespace. | VERIFIED | existing verification scripts | Backend syntax; baseline 12/12; frontend 21/21; typecheck 37 known only; all four entries; HTTP/socket inventories; CRLF-aware whitespace pass. | Existing 37 diagnostics/admin bundle warning; plain Git whitespace check flags retained CRLF. |
| A19 | Preservation: No billing/settlement/KDS/pricing/optional-feature redesign; checkout remains disabled. | VERIFIED | existing modules and preservation matrix | Phase hash inventory: no removed files; optional engines/styles/lockfiles/P0-02 tracker/classification file unchanged; emulator 68/browser 20 passing. | Historical force-closed debt preserved; checkout disabled; financial idempotency remains incomplete. |
| A20 | Documentation and stop: Verified context/model/migration/limits reported; only P0-03A acceptance, stop before B/C/04/05. | VERIFIED | this tracker; CODEBASE_CONTEXT.md; relevant ADR/test notes | Current tracker, context, ADR/test/roadmap notes updated with actual results and limitations; stop at slice A for review. | Whole P0-03 remains incomplete. B/C/04/05 require separate authorization. |
| A21 | Active floor view: Current sitting only; stable physical-table grouping and card selection; preserve historical debts. | VERIFIED | server.js; security-policy.js; StaffApp.tsx | Same-name tables remain separate; renamed staff bill retains both orders; browser current floor totals exclude force-closed debt while owner history retains it. | Existing 100-order query limit and legacy assignment rename/ambiguity limitations need deployment review. |

## Chosen D08 details

Retain the explicit reasoned regeneration action as rotation plus authorized force-close/revocation; no silent rotation of an active sitting. Ordinary close never infers payment from a client amount: any persisted session order not in established terminal Paid/Completed state blocks closure (unconsumed redemption/unknown states conservatively block). Empty sessions use the existing 90-minute idle baseline, with transactional rechecks and no order expiry. Tables are deactivated rather than physically removed, preserving document references. Legacy duplicate active sessions require reconciliation, never automatic selection/deletion. These choices are within D08 delegated details; financial settlement and KDS remain unchanged.

## Final verification completed (2026-10-08)

The earlier 64/64 was superseded by new race/rename tests. A focused final boundary run reproduced two defects: physical tables with the same display name merged in the floor response; assigned-staff bills after rename were filtered by historical display name and returned no orders. Both now use the authorized stable table/sitting identity, with unchanged totals/pricing. The final emulator suite passes **68/68** (46 preserved tests plus 21 lifecycle subtests and their parent). Expanded actual browser verification passes 20/20. P0-03A is acceptance-ready for review; P0-03 as a whole is NOT complete.

New route review: `GET /api/sessions/:sessionId` uses bill.read plus owned tableSessions reference, tenant and assignment/guest sitting scope; projection excludes participant contact data. `POST /api/sessions/:sessionId/close` uses session.close, owned reference, CSRF/Origin and the transactional unpaid gate. Both are PROTECTED; no public bypass. `POST /api/sessions/join` remains validated AUTH_ENTRY and QR regeneration remains protected layout.manage plus session.close/reason. Both require validated commandId in the lifecycle service. Unknown route registration still throws. No command/event names were added or removed.

The floor projection selects active owned sittings and current physical tables, groups by tableDocId, returns sessionId, and excludes closed/expired historical orders. Staff card selection uses table ID. Retained redemption projection is also matched by sitting, with unchanged arithmetic and disabled redemption feature. Historical debt is still present in tenant history; it never becomes the next sitting's current bill.

## Reproduction and verification commands

Run from the project root. No emulator/browser launchers were run concurrently. Tests used only `demo-reztro-test` / `127.0.0.1:8085`; Firebase credentials, developer env files and non-loopback sockets are guarded. No backend/test.js execution.

Java was restored from the official Azul JRE archive into temporary storage (not a project dependency or system installation). Exact runtime:

```text
/private/tmp/reztro-java21-zulu/zulu21.52.203-ca-jre21.0.12.1-macosx_x64/Contents/Home/bin/java
openjdk version "21.0.12.1" 2026-08-18 LTS
OpenJDK Runtime Environment Zulu21.52+203-CA (build 21.0.12.1+1-LTS)
```

```bash
npm --prefix backend run check:syntax
npm --prefix backend test
PATH='/private/tmp/reztro-java21-zulu/zulu21.52.203-ca-jre21.0.12.1-macosx_x64/Contents/Home/bin':"$PATH" npm --prefix backend run test:emulator
python3 scripts/route-inventory.py
python3 scripts/route-inventory.py --check
npm --prefix frontend test
npm --prefix frontend run typecheck:baseline
npm --prefix frontend run build:verify
PATH='/private/tmp/reztro-java21-zulu/zulu21.52.203-ca-jre21.0.12.1-macosx_x64/Contents/Home/bin':"$PATH" npm --prefix backend run test:browser
git -c core.whitespace=cr-at-eol diff --check
```

- Backend syntax passed; baseline 12/12. Final logs: `/private/tmp/reztro-p003a-backend-final.log`.
- Emulator68/68, zero failures/skips, 47321ms: `/private/tmp/reztro-p003a-emulator-final.log`. This includes 21 lifecycle subtests plus their parent and 46 preserved tests. The previous64 pass is superseded; the deliberate boundary reproduction failed same-name aggregation and renamed-bill assertions before correction.
- Frontend21/21; known-debt typecheck 37 only; four production HTML entries/assets verified. Logs: `/private/tmp/reztro-p003a-frontend-final.log`, `reztro-p003a-typecheck-final.log`, `reztro-p003a-build-final.log`. Existing large admin bundle warning remains.
- Inventory90 registrations/88 unique/13 dormant; 11 commands/24 event names. Two new routes were reviewed against both explicit policy and actual inert factory registration; all previous routes/classifications retained.
- CRLF-aware whitespace check passes. Plain `git diff --check` treats existing CRLF endings as trailing whitespace; no mass line-ending rewrite or Git configuration mutation was performed.
- The original browser run17/17 passed. Expanded browser verification first exposed a test synchronization error: menu buttons exist behind the contact overlay, so waiting for an Add button did not prove enrollment finished. The helper now waits for the submit overlay to disappear following the real successful registration. Application authentication was not weakened. Expanded final result **20/20**, zero failures/skips, 74631ms, actual Chrome150.0.7871.125; log `/private/tmp/reztro-p003a-browser-final-2.log`. The20 count includes 19 workflow subtests and their parent.

## Lifecycle model, compatibility and migration limits

- `tables.activeSessionId` is the serialization pointer; `tableSessions.tableDocId` and the generated session document ID are stable identity. A new sitting starts with empty participants. Session labels remain historical snapshots. New orders gain tableDocId; historical records are never rewritten.
- New opens/adoptions, participant registration, close/expire, rotation and deactivation use Firestore transactions. The existing order writer atomically reads/touches the sitting when persisting an order, solely to serialize it against close/expiry. No new order idempotency, pricing rules, kitchen states or settlement sequence is introduced.
- `active → closed` for eligible ordinary closure or authorized exception; `active → expired` only for an empty sitting idle at least90 minutes. The existing 10-minute sweep rechecks eligibility transactionally. No intermediate closing state is needed. Any persisted order not Paid/Completed blocks normal closure; unknown/redemption states conservatively block. Force close does not forgive, delete or settle debt.
- `sessionCommands` stores open/rotation receipts with operation/tenant/table/actor/request fingerprints. The frontend generates128-bit command IDs with crypto.getRandomValues (works on supported local HTTP origins), retaining pending IDs through unknown responses. Exact enrollment retry recovers the same HMAC-derived guest capability without extending expiry/reviving revocation. Phone is contact only. Same capability/session registration is a no-op; conflicting contact returns 409. Separate capabilities may share a phone without sharing identity. A technical100-participant bound prevents an unbounded session array.
- QR regeneration retains the existing intentional close-and-rotate contract: layout.manage AND session.close, 8–500-character reason, actor/audit/state committed together. Same-command retry returns current QR without closing a later sitting; obsolete/reused conflicting commands fail409. Staff and customer open callers and admin regeneration caller were updated together. Older callers lacking commandId fail closed; deploy backend/frontend together. A changed reason with a pending rotation ID is a conflict, not a second rotation.
- One unambiguous legacy active sitting is lazily adopted. Duplicate active sessions or inconsistent pointers require explicit reconciliation; no live repair/migration was attempted. Table deletion is a tombstone with retained identity and rejects unresolved history even after rename/force-close. There is no rename UI/API added: rename verification mutates only disposable fixtures and exercises real consumers afterward.
- Firestore commits precede events. The scoped snapshot and existing authenticated refresh/rejoin recover durable state after transport loss; factory stop/restart with the same database was tested (not OS-crash recovery). No event replay/outbox, guaranteed notification delivery, cluster fanout or full offline operation is claimed.
- Floor reads retain the pre-existing 100-order query limit; large histories, query/index cost, high-contention/large-party load and production index/IAM/backup behavior need deployment testing. Legacy name-based assignment records still require explicit updates when a table is renamed; ambiguous duplicate-name assigned scope fails closed. Owner floor cards are selected by stable table ID.
- No new runtime dependency. Session-command retention/cleanup policy, temporary Java availability, physical Safari/LAN/HTTPS verification, production rollout and all earlier P0-02 deployment gates remain. Financial idempotency, trusted server pricing and full ordering/KDS/billing/settlement acceptance remain subsequent separately authorized slices.

## Preservation

No original path was removed relative to `/private/tmp/reztro-p003a-before.json`. Existing package/lockfiles, credential provisioning, Socket.IO enforcement, optional engines, styles and the accepted P0-02 tracker are unchanged by this slice. All 33 feature classifications remain unchanged. Billing/settlement/payment/pricing/KDS formulas and lifecycle rules were not redesigned; only sitting admission/closure and current-sitting projections changed. The separate cashier confirmation flow still passes, and the drawer checkout remains disabled and labeled P0-05. No production infrastructure/data was accessed. No reset, staging or commit was performed.

## Final browser evidence

Actual four-entry production build, isolated Chrome profile and local network-only browser:19 workflow subtests plus parent, 20/20 passed. No API/auth/socket mocks. The expanded cases verify ordinary empty closure, stale guest mutation rejection, later enrollment without inherited authority, active-sitting rename and customer ordering, the assigned staff floor's current sitting/total, appropriate owner history retaining the old unpaid order, unpaid ordinary-close denial, reasoned admin QR rotation, atomic force-close audit and fresh QR enrollment without old orders/participants. Earlier cases still verify receipt injection protection, admin/role denial, authenticated customer/staff ordering, kitchen cooking/readiness, assistance/dashboard notification, reconnect/rehydration, coexisting guest/staff cookies, terminal paid receipt and revocation.

Race evidence checks durable Firestore outcomes: order versus normal closure and expiry either commits active work or rejects the order and commits an empty terminal sitting; participant versus closure either records one participant before the terminal revision or records none. Duplicate close leaves the entire session document unchanged. No test accepts an order written after terminal closure, post-terminal participant revision, duplicate newly opened sitting or reused old guest scope. Legacy ambiguous data is deliberately preserved and denied, never silently repaired.

## Complete files changed by P0-03A

This inventory compares the current tree with the pre-slice SHA-256 manifest, not with Git HEAD (which also contains accepted uncommitted P0-02 work). New files are explicitly marked; all others reuse existing modules/docs. No Git index mutation.

| File | Purpose |
|---|---|
| P0_03_ACCEPTANCE_MATRIX.md (new) | Meaningful slice A requirement/evidence tracking; no existing P0-03 tracker existed. |
| backend/table-sessions.js (new) | Central lifecycle transactions/transition rules; reuses security helpers and injected DB; separation avoids further scattered mutations in server.js. |
| backend/test/session-lifecycle.test.cjs (new) | Dedicated real emulator concurrency/history/recovery fixtures; existing security suite remains separate and preserved. |
| backend/server.js | Delegate opens/participants/closure/expiry/rotation/deactivation; snapshot/normal-close routes; order admission fence; current-sitting floor projection. |
| backend/security.js | Retry-stable guest enrollment; reject unavailable/mismatched table scope. |
| backend/security-policy.js | Explicit new-route policies; stable ownership/assignment checks and bill projection; transactional audit delegated to lifecycle. |
| backend/scripts/run-tests.cjs | Include lifecycle suite in existing guarded emulator runner. |
| backend/test/baseline.test.cjs | Reviewed90/88 registration assertions. |
| backend/test/security.test.cjs | Command IDs; preserve unpaid-sitting behavior after partial settlement; explicit audited exception in fixture. |
| backend/test/socket-security.test.cjs | Existing guest enrollment fixture supplies commandId; socket assertions preserved. |
| backend/test/frontend-security.test.cjs | Browser refresh and expanded sitting/rename/floor/rotation regression coverage. |
| frontend/src/utils/apiFetch.ts | Reusable secure-context-independent random session command ID helper. |
| frontend/src/pages/menu/MenuApp.tsx | Retained pending enrollment IDs; restored historical sitting label. |
| frontend/src/pages/staff-dashboard/StaffApp.tsx | Retry-safe open command; stable physical table card/selection scope. |
| frontend/src/pages/admin/sub-pages/TableManagement/TableManagement.tsx | Retained QR command ID through unknown responses. |
| frontend/test/security-transport.test.cjs | Random command ID without randomUUID/no authority regression. |
| scripts/route-inventory.py | Document reviewed P0-03A routes and commandId contract. |
| docs/route-event-inventory.json | Regenerated actual route/caller/line inventory. |
| P0_ROUTE_EVENT_INVENTORY.md | Regenerated reviewed inventory. |
| CODEBASE_CONTEXT.md | Verified current slice A checkpoint, preserving historical checkpoints. |
| ARCHITECTURE_DECISIONS.md | Implemented sitting identity/transactions and compatibility limits. |
| TEST_STRATEGY.md | Actual final test commands/results and environment prerequisites. |
| ENGINEERING_ROADMAP.md | Slice A checkpoint only; later slices still require authorization. |

**Final status:**21 meaningful requirements VERIFIED, none pending/in progress/blocked within P0-03A. Ready for review, not pilot/production release. P0-03B may be separately authorized using this sitting boundary, with its own ordering/idempotency/pricing requirements; it has not begun. P0-03C, P0-04 and P0-05 have not begun. No automatic continuation.

## P0-03B authorized implementation — 2026-10-08

Owner authorizes only authoritative/idempotent ordering. A01–A21 above remain the accepted slice A checkpoint. Whole P0-03 is incomplete. Pre-slice manifest: `/private/tmp/reztro-p003b-before.json`; preserve all prior uncommitted work, no Git mutation.

| ID | Requirement | Status | Modules | Required verification | Remaining issue |
|---|---|---|---|---|---|
| B01 | Recover accepted work and prove disposable isolation | VERIFIED | runtime/launchers; existing docs | Java21; precondition68/68; final emulator89/89; baseline isolation guards. | No production access. |
| B02 | Trace schema, creators and every affected consumer; resolve subtotal/options meaning | VERIFIED | server; customer/staff; catalog; KDS/history/bill | Creators/callers, catalog/options, floor/KDS/bill/history trace below; only dine-in subtotal is enabled. | Final tax/bill policy remains D06/P0-04. |
| B03 | Authoritative owned catalog, availability, item/name/price snapshots | VERIFIED | ordering service; HTTP policy | ordering tests: trusted snapshot, foreign/deleted/unavailable menu, stale price and manipulated fields. | Catalog prices must be nonnegative INR with at most2 decimal places. |
| B04 | Explicit quantities/input/mass-assignment defense; retain New defaults | VERIFIED | ordering service | ordering tests: malformed quantities/arrays/options/IDs and protected field injection; New defaults retained. | 100 lines/1000 units are technical payload bounds, not restaurant policy. |
| B05 | Stable line identity, minor-unit subtotal, immutable history; no final billing policy | VERIFIED | ordering service; bill projection | ordering tests: integer minor units, immutable history; different-price bill lines remain distinct. | Existing historical rows are not rewritten; final bill math unchanged. |
| B06 | Scoped command ID and canonical semantic fingerprint | VERIFIED | ordering service; shared transport | ordering tests: actor/tenant/sitting separation, semantic conflict409 and ignored display hints. | Command receipts require a future retention policy. |
| B07 | Atomic receipt/order/audit/outbox commit; concurrent retries | VERIFIED | ordering service; lifecycle predicate | Two concurrent HTTP requests201/200;12 simultaneous service retries; one order/receipt/audit/notification/revision. | High-load production limits not measured. |
| B08 | Serialize ordinary/force close, expiry, rotation and credential/assignment changes | VERIFIED | lifecycle/security/resource readers | Four durable races ordinary/force/expiry/rotation; revoked guest and removed staff assignment denied at transaction. | No production migration or multi-region load claim. |
| B09 | Distinct commands remain distinct orders; recover uncertain/restarted submissions | VERIFIED | service; frontend recovery | Distinct A/B commands and exact retries; same DB after backend factory restart; original order recovered. | Factory restart tested; no OS-crash or full offline claim. |
| B10 | Post-commit authorized realtime and durable retry/notification intent | VERIFIED | ordering service; server; notification engine | Injected emitter failure leaves durable intent; concurrent leased recovery emits once; socket authorized delivery tests pass. | At-least-once projection attempts, no socket delivery acknowledgement guarantee. |
| B11 | Customer stable command identity survives uncertain response and refresh | VERIFIED | MenuApp; shared transport | Frontend23 and actual browser20: real commit then aborted response, reload, same commandID,200 and one order. | sessionStorage recovery is tab-scoped; storage deletion loses client pointer. |
| B12 | Staff stable command identity and active physical-table/sitting ownership | VERIFIED | StaffApp; shared transport | Real assigned-staff browser order, lost response/reload/same-command retry; removed assignment denied at commit. | Closed/revoked sitting cannot be revived by a saved command. |
| B13 | Preserve full P0-02 and P0-03A security/lifecycle acceptance | VERIFIED | existing suites | Complete disposable emulator89/89 includes all earlier security/lifecycle tests. | Production deployment gates remain separate. |
| B14 | Preserve QR/order/floor/KDS/reconnect/rename/history workflows | VERIFIED | four entries; existing browser suite | Actual Chrome20/20: QR/staff order, KDS/readiness, floor/rename/history, reconnect, closure/receipt, notifications. | Physical Safari/LAN/HTTPS and production deployment unverified. |
| B15 | Syntax/tests/type baseline/build/inventory/whitespace | VERIFIED | existing scripts | Syntax/backend13/emulator89/frontend23/browser20; type37 known; four builds; inventory90/88/11/24; whitespace PASS. | Known type debt and admin bundle warning remain. |
| B16 | Preserve all33 classifications, disabled checkout, tax/payment/KDS/deferred boundaries | VERIFIED | unchanged feature engines; docs | Pre-slice hashes: all33 classifications, packages/engines/styles and P0-02 tracker preserved; drawer remains gated. | P0-03C/P0-04/P0-05 not started. |
| B17 | Update verified context/evidence; stop at B | VERIFIED | this tracker; context/ADR/test/roadmap | Final tracker, context, ADR, test strategy and roadmap updated; complete phase file inventory below. | P0-03C/P0-04/P0-05 require separate authorization. |
| B18 | Diagnose local background failures; single-flight/backoff and specific safe diagnostics | VERIFIED | runtime; server; baseline/emulator tests | Native ECONNREFUSED on absent8085; actual two-query fail/recovery; backend13/emulator89 | Start separate emulator and restart old dev process; cloud readiness not tested. |

### B inspection and model boundary

The single enabled order creator is POST /api/orders, called by MenuApp.placeOrder and StaffApp.submitManualOrder. No incoming Socket.IO command creates food orders; dormant integration/provider and loyalty pseudo-order sources remain gated/unmounted. Both callers send item id/name/price/quantity and totalAmount=sum(price*quantity). This is the order subtotal; bill/tax/discount calculations are separate consumers and remain unchanged. Menu records have scalar INR price (typically a rupee-prefixed string), inStock, name/category/isVeg/image/weight/description and private ingredients. No supported commercial modifier/add-on/variant selector or price schema was found; inventory report add-ons are unrelated stock logs. Do not invent such pricing; reject nonempty unsupported selections.

Current persisted order fields: Firestore ID projected as _id; tenant, sessionId/tableDocId and historical tableNumber; random display orderNumber; items; totalAmount; orderType; customerName/normalizedPhone; New status, prepTime0, readyItemNames[]; zero/disabled loyalty fields and receivedAt ISO timestamp. Item snapshots previously trusted client fields without quantity/price validation. Downstream: kitchen item names/quantities/current New state; floor sums totalAmount; own-session bill aggregates items; PaymentModal/InvoicePreview apply separate existing bill formulas; admin order/history/reports read items/totalAmount; notification engine emits new-order bell. Preserve these fields additively. Bill item projection must not collapse historical lines at different accepted prices.

Reuse search: table-sessions.recordOrder supplies an active-sitting transaction predicate but has no catalog resolution/receipt/outbox. Security modules already own authentication/assignment checks; extend their readers for transaction reuse rather than duplicate identity rules. apiFetch owns command identity/credentialed transport and can host the small pending-order helper. No ordering domain service or order concurrency test module exists. New backend/ordering.js is justified to keep pricing snapshots/idempotent commit and its durable projection separate from sitting transitions/security/server routing. New backend/test/ordering.test.cjs is justified for dedicated actual emulator adversarial/concurrency fixtures. Reuse the acceptance tracker, existing launchers, notification record builder and browser suite; no new framework/dependency.

Precondition passed: Java21.0.12.1 at the exact temporary path recorded for A, full accepted emulator68/68 under demo-reztro-test/127.0.0.1:8085. Existing credential/env/network and cloud-fallback guards are unchanged. `/private/tmp/reztro-p003b-precondition.log`. No order-state implementation preceded this proof.

### B local-runtime finding — diagnosis and recovery work

The user's normal dev process listened on127.0.0.1:5000, but no process listened on its configured Firestore endpoint127.0.0.1:8085. A local TCP probe returned ECONNREFUSED; /health returned200 because it is liveness, not database readiness. Sanitized backend/.env inspection confirmed local mode, demo project prefix, loopback endpoint and no credential variables. No real credential value was printed. SDK read probes did not complete within the bounded15-second diagnostic window; no successful SDK connectivity or production verification is claimed from them.

The new5-second outbox setInterval previously allowed overlapping SDK retrying queries and logged only a generic catch. Idle cleanup uses the same missing Firestore dependency. SDK construction precedes worker registration, but constructs a lazy client and does not establish remote availability. Runtime now checks loopback availability before these workers, permits only one run per worker, backs off bounded retries, rate-limits repeated identical diagnostics and records recovery. Logs contain safe actual error codes/connection-refusal/index categories, not credential/request dumps. The Firestore emulator must still be started separately; missing infrastructure is not hidden or replaced by cloud fallback. Production dependency/IAM/index failures can also stop workers; cloud diagnostics remain the actual SDK code and no cloud connection was attempted. The already-running user process is not restarted/killed automatically; source changes require restart.

New tests cover non-overlap/backoff/safe diagnostics/recovery and actual absent-port ECONNREFUSED followed by actual emulator reachability. Ordering/session commands still require Firestore and fail when it is unavailable; unauthenticated401/health200 do not prove durable service readiness.


### B requirement coverage, invariants and remaining boundaries

Original brief mapping: §1–2→B01; §3–5→B02/B03; §6/8→B05; §7/15/16→B04; §9/10→B06; §11→B07; §12/14→B08/B13; §13→B09; §17→B10; §18→B11/B12; §19→B03/B05; §20→B03–B09/B13; §21→B14; §22/23→B16; §24/26→B17; §25→B15. The subsequent local-runtime finding is B18. No mandatory section is replaced by build-only evidence.

- The owned catalog supplies name, price, availability and public display attributes. Integer paise arithmetic derives lineAmountMinor/subtotalMinor and existing numeric rupee price/totalAmount. This changes the source of authority, not the sum(price×quantity) rule. Unsupported commercial options are denied because no authoritative option schema exists. Order type remains the currently enabled dine-in path; online/pre-booked optional source is preserved. Technical100-line/1000-units-per-line bounds prevent oversized/malformed submissions, without imposing inventory or restaurant-specific sales rules.
- New schemaVersion2 records add stable line IDs, authoritative item snapshots, tableDocId, historical table label, actor/source and receipt identity. Existing public field names, New/prepTime0/readyItemNames[] and gated loyalty defaults remain. Historical records are not migrated. Session-bill item projection groups by item+accepted price+notes so later menu price changes do not merge different accepted snapshots; final tax/discount/service-charge/settlement calculations remain unchanged. Private recipes never enter the order snapshot.
- Receipt key = digest(operation, tenant, sitting, principal kind, principal ID, commandId); canonical fingerprint covers sorted validated item IDs/quantities/notes, dine-in type and contact values. Price/name/total hints cannot change authority or the semantic fingerprint. Identical authorized replay returns the existing current durable order with the same immutable commercial snapshot; conflicting reuse returns409. Replay still requires current authorization and active sitting. A closed/revoked scope cannot revive access merely by knowing a command ID.
- One transaction reads current sitting/table, credentials/membership/profile, assignment query, receipt and owned catalog before writing order, receipt, sitting revision/activity, audit, notification and outbox. Transactions are side-effect-free until commit. Ordinary close/expiry cannot follow unresolved work; force close/rotation may follow an already committed order with revision2, but no new order can follow their terminal revision. Two distinct commands remain distinct orders.
- Durable outbox uses an order-ID document,30-second transaction lease and bounded retry delay. Commit precedes emission; failed emission does not roll back or duplicate the order. Multiple workers contend for the same lease. Socket authorization and current-resource projection remain unchanged. KDS deduplicates by order ID and filters Paid/Completed; floor/customer refetch authoritative state. The admin bell now refetches its existing durable list/count after notification invalidation so repeated delivery cannot inflate unread count.
- Projection is at-least-once attempt semantics: a crash after emission and before sent=true can replay. Socket dispatch queues per-recipient authorization asynchronously; sent means dispatch accepted, not browser acknowledgement. Disconnected recipients recover from HTTP snapshots. No cluster fanout/exactly-once socket receipt, offline authority or durable KDS timer is claimed. The existing30-second auto-preparation timer is deliberately unchanged and remains a P0-03C concern.
- Pending order requests and128-bit random command IDs are stored before POST in per-principal/tenant/scope sessionStorage. Reload restores customer/staff cart and the staff sitting reference. Conflicting local edits cannot silently overwrite an uncertain command; successful confirmed response clears it and the next genuine order gets a new ID. Definitive validation denial permits correction; network/5xx/ambiguous success retains recovery state. Browser storage provides retry identity only, never authority. Clearing storage/closing the tab loses that client recovery pointer; durable order/history still exists. No automatic mutation retry is added.
- Preexisting100-order floor/200-record notification query windows, receipt/outbox retention, catalog remediation, large-history/load/index/IAM/backup validation and multi-instance deployment remain explicit limits. The emulator does not establish production index or IAM readiness. Physical Safari/LAN/HTTPS verification and prior deployment gates remain. D06 final tax/billing fixtures, financial idempotency and checkout remain P0-04/P0-05.

### B actual verification commands and results

Run from repository root; integration commands use the restored Java21.0.12.1 runtime:

```bash
npm --prefix backend run check:syntax
npm --prefix backend test
PATH='/private/tmp/reztro-java21-zulu/zulu21.52.203-ca-jre21.0.12.1-macosx_x64/Contents/Home/bin':"$PATH" npm --prefix backend run test:emulator
npm --prefix frontend test
npm --prefix frontend run typecheck:baseline
npm --prefix frontend run build:verify
PATH='/private/tmp/reztro-java21-zulu/zulu21.52.203-ca-jre21.0.12.1-macosx_x64/Contents/Home/bin':"$PATH" npm --prefix backend run test:browser
python3 scripts/route-inventory.py
python3 scripts/route-inventory.py --check
git -c core.whitespace=cr-at-eol diff --check
```

- Backend syntax PASS; baseline13/13, no failures/skips (`/private/tmp/reztro-p003b-baseline-final.log`).
- Actual emulator89/89, no failures/skips,126316.95ms (`/private/tmp/reztro-p003b-emulator-final.log`). Includes18 new ordering subtests+parent,2 added actual connectivity/worker recovery tests, and all68 accepted predecessor tests.12-way concurrent retry and explicit race barriers remain concurrent within suites.
- Earlier integration failures were fixture omissions (response cookie helper lacked res.set; catalog fixture lacked inStock; old order callers lacked commandId/quantity). Fixtures now obey the real contract; denial/ownership assertions were preserved. A later socket cashier case timed out at6s under parallel emulator suite contention but logged success afterward. The runner now serializes independent test files against the single emulator; the same unchanged cashier assertion then passed in256ms. No financial handler or security timeout was weakened.
- Frontend23/23; typecheck matches37 known unused-declaration diagnostics and adds none; all four production HTML entries and their local assets pass build verification. Existing large-bundle warning remains. Logs: `/private/tmp/reztro-p003b-frontend-final.log`, `reztro-p003b-typecheck-final.log`, `reztro-p003b-build-final.log`.
- HTTP90 registrations/88 unique;13 dormant;11 socket commands/24 event names, policy classifications unchanged. Inventory refresh reflects source-line movement, shared order transport callers and the reviewed commandId/201-new/200-replay contract only. No unexplained route/event drift.

### B local development recovery instructions and impact

The exact observed local dependency failure is native TCP ECONNREFUSED at127.0.0.1:8085. Nothing listened there, while the already-running user-owned backend listened on5000. SDK initialization is lazy, so it cannot certify readiness before worker construction. Both orderOutbox query recovery and idle-session selection require that same database. The short outbox interval previously overlapped unresolved SDK retries; generic catch messages concealed the cause. Workers now preflight local connectivity, allow one in-flight run, back off (outbox5→10→20→40→60 seconds; idle cleanup retains its10-minute cadence), log safe numeric/native error codes and index categories at most once per minute for an unchanged failure, and log recovery. No swallowed success or production fallback is substituted.

Missing Firestore also prevents normal durable order/session operations; HTTP liveness200 or unauthenticated401 does not establish database readiness. Outbox failure delays notifications but preserves committed orders; cleanup failure delays idle expiry but does not authorize an invalid sitting. Actual absent-port then real-SDK recovery tests cover both collection queries, and full ordering/lifecycle suites pass with the emulator running. Numeric SDK14 is tested synthetically in the safe-logging unit; it was NOT claimed as the captured original SDK exception. The original bounded SDK diagnostic read timed out before returning; TCP ECONNREFUSED is the direct observed evidence.

Production can fail for unavailable Firestore, credentials/IAM, required indexes or network configuration; those are deployment checks, not grounds to connect to production during this slice. Cloud workers log the actual safe SDK code; local/test mode cannot use cloud credentials or fall back to ADC. Production readiness is not asserted.

Tests start and stop their own disposable demo-reztro-test emulator. They do not leave an emulator running for normal development. The existing user backend was never killed/restarted. From the repository root, a separate local-dev terminal can start the configured emulator (use Java21+ and the existing downloaded emulator):

```bash
PATH='/private/tmp/reztro-java21-zulu/zulu21.52.203-ca-jre21.0.12.1-macosx_x64/Contents/Home/bin':"$PATH" XDG_CONFIG_HOME="$(mktemp -d /tmp/reztro-local-firebase.XXXXXX)" FIREBASE_EMULATORS_PATH=/private/tmp/reztro-firestore-emulators FIREBASE_CLI_DISABLE_TELEMETRY=1 ./backend/node_modules/.bin/firebase emulators:start --only firestore --project demo-reztro-local --config firebase.json
```

Then restart the existing local backend using its ordinary `node server.js` command from backend/. This is a documented local-dev command, not a claim that a persistent dev emulator was launched. Keep real credentials absent and demo project/loopback env unchanged. Do not run the emulator test launcher concurrently with that dev emulator; both intentionally use8085. The temporary Java/emulator cache may need restoring after machine cleanup.

### B final browser acceptance evidence

Final actual Chrome150.0.7871.125:19 workflow subtests+parent, **20/20**, zero failures/skips,80822.42ms. `/private/tmp/reztro-p003b-browser-final-2.log`. All four production entries run under isolated contexts against demo-reztro-test/127.0.0.1:8085; external browser HTTP/WebSocket requests remain blocked. No security/backend response is mocked. The test deliberately aborts the customer/staff response only AFTER the real HTTP201 durable commit, reloads the real UI, retries with the same retained commandID, gets200 and asserts exactly one order per intent in Firestore. Separate customer/staff commands still produce two orders.

Preserved workflows: server login/role denial and session expiry/revocation; QR enrollment/refresh; menu with disabled optional endpoints; scoped guest bill/order; customer and assigned staff orders; kitchen new-order/cooking/readiness delivery; authenticated reconnect/rejoin/refetch; assistance and admin dashboard notices; read-only admin layout and explicit audited rotation; receipt after sitting closure; ordinary closure/new enrollment, renamed active sitting/current floor/history separation, reasoned force close with preserved unpaid history; coexisting guest logout does not revoke admin. Staff drawer checkout remains disabled and explicitly pending P0-05.

Final review found an outbox-consumer compatibility issue: notification rows already deduplicated by ID but badge count incremented on each event. Reused the existing notification HTTP read for connect/event invalidation. The final browser test delivers the same committed notice twice after marking it read, including a stale unread payload, and verifies two authoritative refreshes, one visible notification and zero unread badge. No UI appearance redesign. Frontend23/type37/four builds/syntax/inventory/whitespace were rerun after this last correction; no backend business source changed after emulator89 passed.

### B preservation and acceptance

All accepted P0-02/P0-03A work remains. No prior path was removed; comparison uses the pre-slice SHA-256 manifest rather than Git HEAD, which also includes earlier accepted uncommitted changes. Feature preservation matrix, decision register, product specification, guardrails, P0-02 acceptance tracker, optional engines, security-realtime dispatcher, package/lockfiles, emulator launcher/configuration and styles are unchanged by this slice. Existing fixture edits supply the new required order contract and retain previous security assertions. No Git reset/checkout/clean/staging/commit/tag operation was performed; index remains empty. No credential file contents were printed, no production data/infrastructure was accessed and backend/test.js was not executed.

Only order-line/subtotal authority and identity changed; no GST/service-charge/discount/tip/final-bill policy was invented. Settlement/payment code and KDS lifecycle were not redesigned or implemented; their earlier operational regression tests pass. Staff drawer checkout stays restricted pending P0-05. All33 deferred feature classifications and their source/data intent remain.

**Final slice B status:** B01–B18 VERIFIED with the specific evidence above, no mandatory in-scope pending/blocked requirements. **P0-03B ACCEPTANCE-READY FOR REVIEW**; this is not whole-P0-03, financial, production or pilot acceptance. P0-03C may be separately authorized after owner review of these boundaries (notably the unchanged process-local KDS timer); it has NOT begun. P0-04/P0-05 have NOT begun. Stop for review.

### Complete files changed by P0-03B

28 paths relative to the pre-B manifest; only two new files. Prior accepted uncommitted paths are not mislabeled as new B work. No original file removed.

| File | Purpose / reuse justification |
|---|---|
| `ARCHITECTURE_DECISIONS.md` | Verified B transaction/snapshot/outbox choices and limits. |
| `CODEBASE_CONTEXT.md` | Current verified B checkpoint and runtime diagnosis. |
| `ENGINEERING_ROADMAP.md` | B review checkpoint only; later slices remain unauthorized. |
| `P0_03_ACCEPTANCE_MATRIX.md` | B01–B18 requirement-level evidence, complete report and inventory. |
| `P0_ROUTE_EVENT_INVENTORY.md` | Reviewed generated locations and order command/replay contract. |
| `TEST_STRATEGY.md` | Exact B evidence, harness isolation and remaining deployment checks. |
| `backend/config/runtime.js` | Loopback-only local worker dependency preflight; credential guards retained. |
| `backend/notificationEngine.js` | Reuse existing notification record builder inside order transaction. |
| `backend/ordering.js` | NEW: coherent ordering domain (catalog snapshots, scoped receipts, transaction and outbox); no equivalent existed in lifecycle/security modules. |
| `backend/scripts/run-tests.cjs` | Run order suite; isolate test files sharing one emulator, preserve explicit races. |
| `backend/security-policy.js` | Reuse transaction-compatible resource/assignment readers; private-field-safe line projection. |
| `backend/security.js` | Reuse identity/profile/version checks inside transaction; guest credential revalidation. |
| `backend/server.js` | Delegate enabled order creation; emit committed projection/recover outbox; guard both workers; preserve differently priced bill lines. |
| `backend/table-sessions.js` | Expose existing active transaction predicate for reuse; retain lifecycle rules. |
| `backend/test/baseline.test.cjs` | Worker single-flight/backoff/safe diagnosis/recovery unit evidence. |
| `backend/test/emulator.test.cjs` | Real absent-port/readiness and both query recovery evidence. |
| `backend/test/frontend-security.test.cjs` | Real committed-response loss/reload/retry and duplicate notification regression. |
| `backend/test/ordering.test.cjs` | NEW: dedicated actual emulator concurrency/adversarial/recovery fixtures, separate from security/lifecycle suites; no equivalent order suite existed. |
| `backend/test/security.test.cjs` | Required commandId/quantity in existing order fixtures; preserve denial assertions. |
| `backend/test/session-lifecycle.test.cjs` | Required commandId in existing HTTP ordering fixtures. |
| `backend/test/socket-security.test.cjs` | Required commandId and authoritative inStock catalog fixture; preserve socket assertions. |
| `docs/route-event-inventory.json` | Regenerated reviewed route/event source evidence; unchanged classifications. |
| `frontend/src/pages/admin/Notificationicon/NotificationBell.tsx` | Refresh existing durable notification list/count on replay; prevent unread overcount. |
| `frontend/src/pages/menu/MenuApp.tsx` | Reuse pending order transport and restore uncertain cart across refresh. |
| `frontend/src/pages/staff-dashboard/StaffApp.tsx` | Reuse pending transport; restore uncertain staff cart/sitting; checkout gate unchanged. |
| `frontend/src/utils/apiFetch.ts` | Retained per-principal scoped order command and exact body through ambiguous outcomes. |
| `frontend/test/security-transport.test.cjs` | Uncertain/definitive outcome, reload identity and separate new submission tests. |
| `scripts/route-inventory.py` | Document unchanged classifications and reviewed POSTorders commandId/replay contract. |
