# Step 4A-F1 · Public identifiers

## Intake and implementation matrix

10-11 December 2026. Developer verification passed. Independent acceptance is pending. Independent V5 verifier matched all 287 submitted entries and 51 protected references before runtime edits. Git intake had 61 modified tracked paths and 183 untracked paths. The planning report is present. Manual listeners observed on ports 5000, 5173, 8085 and 9150. Isolated tests must leave those processes alone. Evidence directory: `backend/node_modules/.cache/reztro-4a-f1`, beginning with `intake.json`.

| Increment | Source boundary and invariant | Verification |
|---|---|---|
| Allocate | Platform approval and staff profile creation commit an alias and reservation together. Existing canonical IDs and legacy employee numbers retain their meaning. | Format, collisions, retries, exhaustion, idempotence and transaction concurrency |
| Resolve | Server verifies typed restaurant alias against current membership. Employee alias reads require scoped roster authority. No guest, room, payment, kitchen or order identity changes. | Both launch formats, invalid bindings, grants, revocation, sessions, receipts |
| Present | Platform client, Admin profile/directory/access, Staff and Kitchen sign-in and profile. Keep operational references canonical. | Five-app browser, screenshot and original continuity assertions |
| Migrate | Reviewed, bounded transactions and read-only dry run. Missing tenant anchors need review. Alias reservations survive staff deletion. | Partial completion, resume, conflicting mappings, rename, historical preservation |
| Release | Eleven-step roadmap, D04/D05, pending D06 and scoped QA-001 closure. 4B remains on hold. | Mandatory 17 categories, historical access and focused F1 gates |

Scope follows the [analysis](STEP_4A_FINAL_PREIMPLEMENTATION_ANALYSIS.md). No protected reference file requires editing. No migration against owner or production data is authorized.

## Identifier contract

**Restaurant.** New Platform approvals use the existing canonical `rst_…` key throughout onboarding, activation, membership and subscription writes. The same approval transaction adds `restaurantAlias` to the tenant, a global forward reservation, a reverse owner record and an occupancy counter. Its command receipt contains the committed alias. Earlier approval receipts keep their historical shape. A retry of an old approval does not backfill or replace its result. The migration handles existing eligible subjects separately.

**Employee.** The existing staff document ID still identifies the employee in memberships, assignments and operations. The existing `employeeId` field remains the legacy number. A new staff profile and its `employeeAlias` commit with reservations under `employeeAliasNamespaces/{canonicalRestaurantId}`. Restaurant namespaces are independent. Deleting a profile leaves the reservation and reverse owner record in place. Lookup then returns unavailable. Renames and role or department changes leave both public identifiers intact.

**Normalization v1.** Decompose the original name with Unicode NFD, discard combining marks, remove nonletters and require the resulting letters to be ASCII. Uppercase and use the first three restaurant or four employee letters, right-padding a short prefix with X. For a non-Latin or mixed-script result the authorized author supplies a reviewed Latin rendering. Original names remain untouched. No transliteration dependency is required. An absent source name needs data review before allocation. Changing a rendering later has no effect on a committed alias.

**Allocation cost and failure semantics.** The suffix uses Node’s cryptographic `randomInt(10 ** width)` with fixed-width decimal padding. The common case adds three point reads (reverse owner, capacity, candidate) and three writes (forward, reverse, capacity) alongside the existing subject write. Validating a collision takes one candidate read and an additional owner read. The restaurant suffix has six digits, including 000000. Employees start at two digits, widen when a width is full or after eight occupied draws, and can use three or four digits. There are 100, 1,000 and 10,000 slots per employee prefix and tenant. Reserved/departed entries count toward occupancy. The bounded limit is eight candidate reads per width and at most 24 across employee widths per transaction attempt. Firestore may repeat a transaction after concurrent changes. A busy prefix serializes at its capacity document. There is no collection-wide name scan or new composite index for identifiers.

`ALIAS_COLLISION_LIMIT` means bounded draws hit existing reservations. `ALIAS_NAMESPACE_FULL` requires recorded capacity at every permitted width. `ALIAS_REVIEW_REQUIRED` signals inconsistent data. Failed transactions commit zero alias writes. SDK contention/transport errors retain their original service error in the migration ledger; the HTTP service returns its established availability error. Operators should inspect retries, occupancy and consistency before a new attempt. Exhaustion requires owner review of a revised namespace policy. Never reset capacity, reuse an old alias or widen a previously issued identifier.

## Authorization and preservation

Alias resolution is an explicitly typed credential-submission path for Staff and Kitchen. After individual password verification, the issuance transaction resolves the public field against the forward record, reverse owner and canonical tenant. Current membership must match that tenant before issuance. Supplying canonical and alias context together is rejected. Old typed canonical links retain their existing comparison. Manual public-ID entry normalizes case. Both gatekeepers compare the signed-in principal against the launch context on reload. The existing role, subscription, suspension, origin, CSRF, cookie and tab-binding checks still apply. Employee alias lookup is an optional filter on the already-authorized Admin roster route and rechecks management authority within the read transaction. It grants no employee session.

| Application | User-facing or preservation boundary |
|---|---|
| Company Platform | Approved client list, search and detail show the public ID. Detail keeps the canonical support ID. Owner activation and approval replay retain their existing authority. |
| Restaurant Admin | Profile exposes the public ID for selection/copy and the internal support ID. Staff directory and Access Management search/display the new employee number. Existing accounts, legacy numbers, individual and reviewed bulk grants remain available. |
| Staff and Kitchen | Sign-in links use the alias when available. Personal credentials, assigned scopes, signed-in employee identity and independent dashboard sessions still drive access. Profile shows the public identifier and retains legacy/support information. |
| Customer QR | Existing printed token, table resolution, menu video/image paths, guest sitting, notifications, order and receipt recovery use their existing canonical identities. No QR regeneration or alias lookup is part of enrollment. |

Orders, tables, sittings, invoices, payment command receipts, preparation command receipts and security audit actor references retain their canonical keys. Identifier allocation has no writes to those collections. D04/D05 remain active, D06 is pending and QA-001 retains its independently accepted session boundary.

## Reviewed migration and recovery procedure

Run only under a later explicit authorization for a named environment, using the configured operator process. This increment used disposable synthetic fixtures. The program initializes the same runtime/Firestore configuration as the service. Keep environment secrets outside command history and evidence. Run from the inner repository root.

1. Inventory managed restaurants first, then staff. Run one dry page using `node backend/scripts/migrate-public-identifiers.cjs --kind restaurant --limit 25`; repeat with `--kind employee`. Dry runs use read-only transactions. The default page is 25, maximum 100 plus one lookahead. Ordering and the exclusive `--after` cursor use canonical document IDs. Record project, kind, cursor, rows and exit code after every page.
2. Review forward/reverse consistency, canonical subject, approved Platform client and matching owner membership. A restaurant scan covers `restaurantTenants`; it cannot inventory an unmanaged tenant with no record there. Check known legacy IDs individually with `--record`. Staff with missing or ambiguous tenant anchors go to review. Preserve current unmanaged access. A separately approved reconciliation is required before attributing ambiguous identities.
3. A single known subject can be reviewed with `--record <canonical-id>`. For an eligible non-Latin name supply `--rendering "<reviewed Latin name>"` only for that record. Preserve the review record externally. A missing source name needs its own approved correction.
4. After authorization, append `--apply-project <exact-configured-project-id>` to the same bounded command. Each subject is re-read and atomically validated. Outcomes are `eligible` (dry run), `allocated`, `verified`, `review` or `unconfirmed`. Exit 2 requires attention even when the scan reached its last page. `complete` describes pagination. Revisit every review row individually.
5. On lost acknowledgement or availability failure, restart from the last returned safe cursor, or the first page when null. An existing consistent alias verifies without allocating again. Re-scan from the beginning at the end to catch concurrent inserts behind a cursor. Compare reservations and subject pointers, protected inputs and financial/order/audit references before rollout.
6. To stop or roll back rollout, stop the batch and return presentation/links to canonical IDs while retaining compatible alias-aware readers for issued links. Preserve every reservation, counter, legacy number and canonical record. A binary that cannot follow newly issued alias links needs a compatible entry-point reader or explicit canonical links during recovery. Never delete aliases to “undo” a batch. No manual or production database migration was executed.

## Runtime change inventory

- Added `backend/public-identifiers.js` for normalization, allocation and verified direct lookup, and `backend/identifier-migration.js` with the operator entry `backend/scripts/migrate-public-identifiers.cjs` for bounded dry/apply processing.
- `backend/platform.js`, `backend/platform-reporting.js` and the staff creation handler in `backend/server.js` integrate allocation and projection. `backend/employee-access.js`, `backend/security-policy.js` and `backend/security.js` provide scoped lookup, alias context and presentation data.
- Frontend changes cover Platform client views, Admin Profile, Staff Management and Employee Access, employee read-model typing, gatekeepers, Staff/Kitchen profile drawers and the shared API/context and Latin-rendering helpers. The existing employee action model still uses the canonical staff ID and historical number.
- Tests and tooling include focused allocator/migration fixtures, Platform concurrency, guarded F1 browser assertions and selectable guarded runner modes. The route/event inventory refreshed registration locations. Engineering documentation records F1 and the owner’s analysis-first method. The prior independent manifests and all 51 protected reference inputs are retained.

## Verification coverage

| F1 obligation | Executable evidence and observable result |
|---|---|
| Normalization, length, secure source and bounded allocation | `public-identifiers.test.cjs` injects deterministic draws, validates the zero suffix, runs through employee widths 2/3/4, checks rename and role stability, and separates counter exhaustion from repeated collisions. Production uses `node:crypto.randomInt`. |
| Atomic creation and replay | Platform tests concurrently approve different clients sharing a name and replay twelve requests for one approval. Assertions compare the canonical tenant, receipt and both alias mappings. The Firestore identifier fixture concurrently creates employees and migrates the same tenant twice. |
| Tenant isolation | The same employee alias in two tenant namespaces resolves to two canonical staff documents. Same-tenant collisions retain the original mapping. Invalid, malformed and foreign restaurant context cannot issue another session. Scoped lookup checks the authorized tenant. |
| Allocation interruption, migration and recovery | Emulator tests abort after reservation staging, examine the database, retry, preserve legacy fields, exercise a bounded cursor and inspect deleted-subject reservations. Deterministic invalid data and broken forward/reverse links require review. |
| Existing individual identity | Old links continue to use canonical IDs. Alias login returns the same staff and user IDs. Suspension, session replacement, revocation, scoped socket projections and access history have separate guarded assertions. |
| Financial, guest and Kitchen preservation | Exercise original printed-token format, guest enrollment/order, actor-bound Kitchen receipt, individual settlement and receipt recovery. Fresh original Kitchen, payment, write-integrity and all-app tests cover the existing domain contracts. |
| Rendered public IDs | The actual five-entry Chrome harness exercises a managed tenant, rename, roster search, both typed alias links and individual profile drawers. It retains the existing long-ID, original Admin replacement and Customer QR workflows. |

The initial Chrome execution found that search selected Pramila by public number while the visible roster row still showed only her legacy number. The fix displays both identifiers. The completed guarded run passed 50/50, exit 0. It showed synthetic employee `PRAM02` and restaurant `BRO-882574` in both dashboard profiles. [Platform](evidence/step-4a-f1/f1-platform-alias.png) · [Admin](evidence/step-4a-f1/f1-admin-alias.png) · [Staff](evidence/step-4a-f1/f1-staff-dashboard-alias.png) · [Kitchen](evidence/step-4a-f1/f1-kitchen-alias.png)

## Checkpoint provenance and measurement limits

The pre-edit V5 manifest digest is `7d4470b818485176cffe54b92e889e944534378266c50425dd623c0bbb949091`. The independently anchored 51-file list digest is `bb1faf5101a261a9efc2a9644b645ee1d08f7547684b194fd13f9dc90dc2df42`. The resumed source comparison found 26 modified V5 entries, zero missing entries and 51 matching protected files. Separate post-V5 paths include the V5 verdict/captures, the approved architectural analysis, F1 additions and the candidate evidence. Git HEAD predates accepted V5 work.

The recovered `f1-final` process had completed 6/6, exit 0, with its dedicated ports closed. Its local emulator measurements were restaurant lookup median 40.1 ms (maximum 90.3) and employee lookup median 30.5 ms (maximum 46.6), twelve samples per kind. A single canonical password login measured 1,146 ms and a public-ID login 1,336 ms. The latter includes three extra direct reads within session issuance. These are local observations with password hashing, scheduling and emulator overhead; the 190 ms difference is not a production latency estimate. Three reads were verified for a successful direct lookup and zero writes for a missing or verified lookup. The migration page limit bounds enumeration, while each record is validated in its own transaction. Twelve concurrent approval submissions committed one canonical result. No production throughput or billing measurement is claimed.

Durable local evidence lives in `backend/node_modules/.cache/reztro-4a-f1/`. Each resumed suite has a command, input manifest, output log, exit status and a check record with timestamps. Original failures remain separately recorded: the first backend run found stale generated route locations; inventory regeneration corrected them. The first build hit a Windows directory-read restriction in esbuild; the approved fresh build verified all five entry points. The TypeScript gate compares the accepted 35 pre-existing diagnostics. The production build retains its pre-existing large-chunk warning.

The final F1 transaction fixture also used an existing-format QR token to create a guest order, started that exact order with a Kitchen alias-login session, then settled it with the same employee’s separately authenticated cashier session. It checked the stored Kitchen receipt, payment actor, amount in minor units, canonical tenant, order payment reference and original QR token. Resetting the individual credential invalidated both sessions and left the committed payment byte-for-field equivalent. A missing historical name and a conflicting forward reservation each produced a record-specific review outcome.

The final fixture’s second local sample measured restaurant lookup at 29.9 ms median / 34.5 ms maximum and employee lookup at 30.6 ms median / 33.7 ms maximum (12 each). The single password-login pair measured 610 ms canonical and 612 ms public. The variation between runs is relevant when interpreting these measurements. The deterministic point-operation unit also verifies two reads for ordinary dry eligibility, three reads/two creates/one capacity write for new allocation excluding the subject, and two reads/zero writes for validation of a previously allocated subject.

## Developer verification ledger

| Check | Result | Exit |
|---|---|---|
| [Backend syntax](../backend/node_modules/.cache/reztro-4a-f1/syntax+final.log) | Pass | 0 |
| [Backend units](../backend/node_modules/.cache/reztro-4a-f1/backend+final.log) | 67/67 | 0 |
| [Frontend units](../backend/node_modules/.cache/reztro-4a-f1/frontend+resume2.log) | 68/68 | 0 |
| [Focused Kitchen units](../backend/node_modules/.cache/reztro-4a-f1/focused+final.log) | 8/8 | 0 |
| [TypeScript baseline](../backend/node_modules/.cache/reztro-4a-f1/types+resume.log) | Pass | 0 |
| [Five-entry production build](../backend/node_modules/.cache/reztro-4a-f1/build+resume.log) | Pass | 0 |
| [Route and event inventory](../backend/node_modules/.cache/reztro-4a-f1/inventory+final.log) | Pass | 0 |
| [Employee Access integration](../backend/node_modules/.cache/reztro-4a-f1/access+resume.log) | 7/7 | 0 |
| [Application authentication and session continuity](../backend/node_modules/.cache/reztro-4a-f1/auth+resume.log) | 9/9 | 0 |
| [Socket.IO](../backend/node_modules/.cache/reztro-4a-f1/socket+resume.log) | 38/38 | 0 |
| [Guarded Chrome across five applications](../backend/node_modules/.cache/reztro-4a-f1/review-browser+resume.log) | 50/50 | 0 |
| [Original Phase 4A probes](../backend/node_modules/.cache/reztro-4a-f1/probes+resume.log) | 8/8 | 0 |
| [Expanded Phase 4A probes](../backend/node_modules/.cache/reztro-4a-f1/extra+resume.log) | 7/7 | 0 |
| [Phase 4A V2 probes](../backend/node_modules/.cache/reztro-4a-f1/adjacent+resume.log) | 4/4 | 0 |
| [Financial and write integrity](../backend/node_modules/.cache/reztro-4a-f1/write-audit+resume.log) | 175/175 | 0 |
| [Company Platform](../backend/node_modules/.cache/reztro-4a-f1/platform+resume.log) | 47/47 | 0 |
| [Complete Firestore regression](../backend/node_modules/.cache/reztro-4a-f1/firestore+resume.log) | 397/397 | 0 |
| [Draft and storage-fault units](../backend/node_modules/.cache/reztro-4a-f1/focused-review-all+resume.log) | 29/29 | 0 |
| [Original storage-fault model](../backend/node_modules/.cache/reztro-4a-f1/model-replay+resume.log) | 6/6 | 0 |
| [Independent storage capacity](../backend/node_modules/.cache/reztro-4a-f1/capacity+resume.log) | 5/5 | 0 |
| [Acknowledgement and browser storage](../backend/node_modules/.cache/reztro-4a-f1/storage-browser+resume.log) | 3/3 | 0 |
| [Read fault and reload boundary](../backend/node_modules/.cache/reztro-4a-f1/boundary-retry1+resume.log) | 2/2 | 0 |
| [V3 outcome continuity](../backend/node_modules/.cache/reztro-4a-f1/independent-outcomes+resume.log) | 4/4 | 0 |
| [V4 operation continuity](../backend/node_modules/.cache/reztro-4a-f1/review-recovery+resume.log) | 7/7 | 0 |
| [V3 reviewed-state browser](../backend/node_modules/.cache/reztro-4a-f1/review-v2+resume.log) | 9/9 | 0 |
| [Repeated review](../backend/node_modules/.cache/reztro-4a-f1/independent-extra+resume.log) | 4/4 | 0 |
| [Stale bulk no-change](../backend/node_modules/.cache/reztro-4a-f1/original-recheck+resume.log) | 4/4 | 0 |
| [Historical A04/A05 and two tenants](../backend/node_modules/.cache/reztro-4a-f1/review-access+resume.log) | 3/3 | 0 |


All mandatory categories passed with zero failures, cancellations or skips. The full Firestore run includes six focused F1 integration subtests and their parent suite. Its sole fingerprint difference was the backend allocator unit test added during that run, which the emulator runner does not load. The browser and build runtime inputs matched. Later changes to the migration implementation and identifier integration test were exercised in the final Firestore run. The separate allocator change was an additional test and passed in the final backend unit suite. No historical pre-F1 regression was counted as a current pass.

The guarded runner used a disposable demo project on verified-free loopback ports. Shutdown evidence records the absence of guarded emulator listeners and the browser harness teardown. No owner database or production migration was executed. The approved rollout and physical-device gates remain outside this developer verdict.

**Verdict.** 4A-F1 developer verification passed. The public identifiers are ready for independent acceptance. Step 4A-F2 and Phase 4B remain on hold.

[Machine-readable verification ledger](evidence/step-4a-f1/verification.json) | [Candidate source manifest](STEP_4A_F1_PUBLIC_IDENTIFIER_IMPLEMENTATION.sha256)
