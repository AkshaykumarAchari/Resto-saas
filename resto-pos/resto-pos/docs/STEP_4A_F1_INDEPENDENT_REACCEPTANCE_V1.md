# Step 4A-F1 Remediation V1 independent reacceptance

**Verdict: FAIL · 11 December 2026.** F1-IA-001 is independently verified as remediated. A separate compatibility blocker, F1-IA-002, prevents acceptance. Staff and Kitchen reject an existing canonical Restaurant ID when an employee enters it into the standalone sign-in form and its shape matches the public ID format. The same credentials and ID work through both explicit canonical launch links.

## Blocking finding F1-IA-002

**High functional severity.** A valid canonical key can match the alias format. The standalone form infers `restaurantAlias` from the string shape and offers no way to select its canonical meaning. Both gatekeepers use the same helper. The backend handles the typed contexts differently and correctly rejects an unknown alias. The accepted Employee Access requirement A12 covers manual Restaurant ID entry as well as links. [Shared classifier](../frontend/src/utils/employeeSignIn.ts#L6) · [Staff form](../frontend/src/pages/staff-dashboard/StaffGatekeeper.tsx#L20) · [Kitchen form](../frontend/src/pages/kitchen/KitchenGatekeeper.tsx#L32) · [Server login](../backend/security.js#L386) · [Accepted A12](STEP_4A_ACCESS_ACCEPTANCE_MATRIX.md#L20)

The independent fixture used a disposable legacy restaurant with canonical ID `OLD-000001`, an individually provisioned employee, current Staff and Kitchen grants, and no forward alias reservation for that string. Each attempt used a fresh browser context and the same valid individual credentials. For each app, open the explicit canonical URL as a control, then open the same app without query parameters and enter the canonical ID into its Restaurant ID field. The fixture checks the actual submitted field, response status and returned tenant. It never logs the credential values.

| Application | Explicit `?restaurantId=OLD-000001` | Same ID entered in standalone form |
| --- | --- | --- |
| Staff Dashboard | Sent `restaurantId`, HTTP 200, session bound to `OLD-000001` | Sent `restaurantAlias`, HTTP 401 `INVALID_CREDENTIALS`, no successful principal |
| Kitchen Dashboard | Sent `restaurantId`, HTTP 200, session bound to `OLD-000001` | Sent `restaurantAlias`, HTTP 401 `INVALID_CREDENTIALS`, no successful principal |

The accepted manual workflow needs an unambiguous way to use canonical context while preserving fail-closed handling of unknown public aliases. Keep current membership and role checks, and retain the working typed links. The observed impact is employee sign-in denial in this compatibility case. The review did not establish how many historical keys match this shape in the owner's data.

[Independent fixture](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v1/legacy-login-browser.cjs) · [Confirmed log](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v1/legacy-login-browser+confirmed.log) · [Staff error](evidence/step-4a-f1-independent-reacceptance-v1/manual-canonical-staff-dashboard.png) · [Kitchen error](evidence/step-4a-f1-independent-reacceptance-v1/manual-canonical-kitchen.png)

## Candidate integrity and reviewed changes

| Measure | Result at intake and close |
| --- | ---: |
| Remediation V1 manifest | 329/329 matched |
| Protected references | 51/51 matched |
| Original candidate retained | 313/313 paths present |
| Comparison to original | 301 unchanged, 12 modified, 16 added, 0 missing |
| Unexplained working source paths | 0 |

The remediation manifest SHA-256 is `1302fc67d61ac8c79abbda10505e32676dde4d46e9489437b31f1b1efec81b8a`. The original 313-entry manifest is `65f178bc2233a1210f8d49e2929e1bd34c68a4e32546ca16fd692f75ff44cb3c`. The protected reference list is `bb1faf5101a261a9efc2a9644b645ee1d08f7547684b194fd13f9dc90dc2df42`. The remediation report recomputed to its submitted entry, `40581a12fa1b418cdd5ecde18875bebec51de14064ea2a927c28370a9b8350cb`.

The 12 changed paths cover two identifier backend modules, three test files, six screen components and the Admin profile stylesheet. The 16 additions contain the shared ID control and stylesheet, submission and earlier acceptance artifacts, and presentation evidence. I reviewed the altered source and test paths and traced the unchanged migration CLI, allocation/resolution consumers, typed sign-in callers and relevant access projections. The original failed independent report and submitted evidence retain their hashes. [Intake](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v1/intake.json) · [Close](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v1/final.json)

## F1-IA-001 independently verified as remediated

The unchanged original fixture passed 3/3. Dry scan and apply both returned `review / UNSUPPORTED_CANONICAL_ID` for `staff.legacy`. The exact returned cursor opened the next page. The persisted legacy employee number remained `historical-value` and the original case produced no forward or reverse reservation. Submitted focused Firestore checks passed 9/9.

The added independent Firestore tests passed 2/2 across both restaurant and employee collections. Dotted, space/accent and overlong storage keys were tested in mixed and one-record pages and by single-record lookup. Exact returned cursors resumed correctly. Invalid inputs such as empty values, slash paths, lone surrogates and keys over the byte limit were rejected. Dry run and apply to unsupported keys left the subject documents, forward and reverse collections and capacity snapshots unchanged.

After a simulated interruption inside the second actual Firestore transaction, the page reported the preceding committed row and the interrupted row as unconfirmed. The interrupted record had no alias or reservation, and the prefix counter increased only for the preceding transaction. Resuming from the returned cursor committed one subject field, forward reservation, reverse reservation and capacity increment for the next record. Both committed IDs resolved to their original subjects. Replaying the completed operation returned verified with the same occupancy. The already retired alias and deliberately inconsistent reverse mapping each caused a review result, resolved to null and retained their stored reservations and counts.

Storage-key validation for paging remains separate from canonical application identifier validation. The application identifier restriction remains in force for allocation scope and resolution. The CLI passes cursor and record values to that validator, requires matching project confirmation to enable apply, and marks pages with review or unconfirmed rows with exit 2. [Original fixture rerun](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v1/original-failure.log) · [Focused Firestore](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v1/identifiers.log) · [Independent persisted-state log](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v1/migration+final.log) · [Migration CLI](../backend/scripts/migrate-public-identifiers.cjs)

## Six-screen presentation

The fresh guarded Chrome suite passed 50/50. DOM checks confirmed collapsed technical details on all six screens and correct values upon expansion. The Admin profile and Staff Directory copy actions placed the exact expected public values on the clipboard. The other surfaces use the same control and were visually inspected. Access Management found the employee by public and legacy number, and both current alias launch links signed into the original employee and tenant. The Staff Directory legacy fixture remained identifiable with its original number and no fabricated alias. The tested controls remained readable in the captured themes. The source review found the disclosures use existing authorized data projections. The browser also confirmed that a restaurant owner cannot open Company Portal. Supplemental field-level authority checks across every surface and per-surface clipboard tests were not completed before the stop.

| Screen | Fresh guarded Chrome capture |
| --- | --- |
| Company Platform client overview | [Open](evidence/step-4a-f1-independent-reacceptance-v1/f1-v1-platform.png) |
| Restaurant Admin profile | [Open](evidence/step-4a-f1-independent-reacceptance-v1/f1-v1-admin-profile.png) |
| Staff Directory | [Open](evidence/step-4a-f1-independent-reacceptance-v1/f1-v1-staff-directory.png) |
| Access Management | [Open](evidence/step-4a-f1-independent-reacceptance-v1/f1-admin-alias.png) |
| Staff Dashboard profile | [Open](evidence/step-4a-f1-independent-reacceptance-v1/f1-staff-dashboard-alias.png) |
| Kitchen Dashboard profile | [Open](evidence/step-4a-f1-independent-reacceptance-v1/f1-kitchen-alias.png) |

## Original 24-scenario matrix

| # | Scenario | Independent result |
| ---: | --- | --- |
| 1 | Exact Restaurant and Employee ID formats | Passed focused format and persisted alias checks. Default suffix generation uses Node cryptographic `randomInt` in source. |
| 2 | Leading zeros and short names | Passed deterministic unit checks for padding and leading zeros. |
| 3 | Authorized non-Latin rendering | Partial. Normalization, missing rendering and frontend prompt rules passed in units. A new end-to-end approval and hire with reviewed spelling remain unverified. |
| 4 | Concurrent restaurant and employee allocation | Partial. Parallel restaurant migration and concurrent employee creation passed. Concurrent Platform approvals remain pending. |
| 5 | Collision, retry and capacity | Passed focused unit collision and exhaustion checks and persisted retry counters. |
| 6 | Approval replay | Pending standalone Platform and full Firestore categories. |
| 7 | Stability after rename and role changes | Restaurant rename and allocator employee role/name invariance passed. A separate role-change persistence assertion under the full regression remains pending. |
| 8 | Retired alias permanence | Passed for focused deletion and resolver behavior, retired-row review in both migration paths, and allocator non-reuse. |
| 9 | Same employee alias across tenants | Passed. Actual Firestore stored and resolved the same alias independently. |
| 10 | Same-tenant duplicates | Passed focused actual concurrent employee creation, collision widening and duplicate exclusion. |
| 11 | Foreign, malformed and unknown alias login | Passed focused rejection checks with no new sessions. F1-IA-002 concerns the form choosing the wrong typed context for valid canonical input. |
| 12 | Contradictory forward and reverse records | Passed. Migration returned review, resolver rejected the mapping and persisted records were preserved. |
| 13 | Existing canonical launch links | Both links passed the Chrome controls. The associated standalone canonical entry workflow **failed** for an alias-shaped historical key. |
| 14 | New alias launch links | Both passed in fresh Chrome. |
| 15 | Individual password reset and revocation | Passed focused Staff and Kitchen credential reset and invalidation. Standalone auth category remains pending. |
| 16 | Replacement sessions and stale tabs | Passed fresh five-entry replacement checks and the original independent Admin browser assertion. Standalone auth and Socket.IO categories remain pending. |
| 17 | Write-free dry run | Passed actual subject and reservation snapshots for both kinds. |
| 18 | Interrupted migration resumes safely | Passed. Exact cursor recovered the interrupted transaction and each resulting alias resolved. |
| 19 | Historical identifiers and business records | Legacy values and focused order, payment and history records passed. Historical manual sign-in **failed** under F1-IA-002. |
| 20 | Printed QR and customer order | Passed with the original printed token preserved and a new order created. |
| 21 | Canonical Kitchen and payment attribution | Passed actual Kitchen command actor and canonical settlement/payment linkage in focused Firestore. Full financial audit pending. |
| 22 | All five applications and video-based Customer QR | Partial. Five-entry build and guarded five-application workflows passed, including Customer QR, ordering and payment. Full preservation acceptance remains pending and the Staff/Kitchen manual sign-in regression is confirmed. |
| 23 | Reviewed bulk access and uncertain outcomes | Partial. Browser reviewed selection/lost response and both historical unit/model categories passed. Nine historical categories remain pending. |
| 24 | Employee roster search and visible IDs | Passed fresh browser checks and six screenshot reviews. |

## Fresh verification and stop point

| Independent check | Result | Exit |
| --- | ---: | ---: |
| Unchanged original F1-IA-001 rerun | 3/3 | 0 |
| Submitted focused identifier Firestore suite | 9/9 | 0 |
| Independent persisted migration probe | 2/2 | 0 |
| Public identifier units | 5/5 | 0 |
| Backend syntax | Pass | 0 |
| Backend units | 68/68 | 0 |
| Frontend units | 68/68 | 0 |
| Focused Kitchen units | 8/8 | 0 |
| TypeScript baseline | 35 known unused declaration diagnostics, no new diagnostics | 0 |
| Production build | Five HTML entries and local assets verified, existing chunk warning | 0 |
| Route and event inventory | 135 active registrations, 133 unique | 0 |
| Guarded Chrome plus original independent Admin case | 50/50 | 0 |
| Historical draft and storage-fault units | 29/29 | 0 |
| Historical storage model replay | 6/6 | 0 |
| Independent canonical manual sign-in | 0/3, two failed subtests and their parent. Both linked controls returned 200. | 1 |

Eight of 17 required baseline categories and two of 11 historical Employee Access categories completed. The remaining baseline categories are standalone Employee Access, app auth/continuity, Socket.IO, original/expanded/V2 Phase 4A probes, financial/write audit, standalone Platform and full Firestore. Remaining historical categories are independent storage capacity, acknowledgement/browser storage, read fault/reload, V3 outcome continuity, V4 operation continuity, V3 reviewed-state browser, repeated review, stale bulk no-change and historical A04/A05 with two tenants. The review stopped these remaining suites on the confirmed blocker as directed. No developer result was substituted for a pending independent run.

The resumed review reused only its own two completed independent checkpoints for the original reproduction and focused Firestore. Their commands, consumed file hashes, logs and exit codes still matched. Two supplemental migration attempts are retained. The first did not start because of a reviewer fixture encoding error. The second used a synthetic key that was within the canonical contract and had been misclassified in the expectation. The final fixture used a key over the canonical length limit. The first focused browser attempt failed on a reviewer screenshot locator that matched two alert nodes. The confirmed attempt narrowed that locator and logged the status and identifier fields before capture, preserving the expected HTTP 200 assertions. [Verification ledger with commands, inputs, exits and outstanding work](evidence/step-4a-f1-independent-reacceptance-v1/verification.json)

## Review of the developer subscription fixture correction

The developer's initial full run was 397/399, exit 1. Its Company Portal listing assertion at line 167 received 503 where it expected 200, and the parent test also failed. The final developer run was 399/399, exit 0. Both logs and their input ledgers matched their stored hashes. The source digests of the session-continuity test and Platform projection module are identical across both runs. The final identifier integration fixture supplies the managed client's required synthetic `tenantSubscriptions` companion record. The unchanged Platform projection returns `PROJECTION_UNAVAILABLE` when that record is missing, consistent with the original 503. The continuity assertion still requires HTTP 200. No production source changed in the affected listing path. The final developer run remains developer evidence. [Fixture fingerprint comparison](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v1/fixture-review.json) · [Platform projection](../backend/platform-reporting.js#L65) · [Unchanged assertion](../backend/test/session-continuity.test.cjs#L167)

## Shutdown and review gate

Final process inspection found no guarded Chrome or Firestore processes and no listeners on 18085, 19150, 14400 or 14500. The owner's listeners on 5000, 5173, 8085 and 9150 retained the same owning PIDs. All migration and browser verification used the disposable `demo-reztro-test` project. No runtime source, existing tests, configurations or submitted evidence changed. No owner database or production migration ran. D04 and D05 remain active. D06 requires owner and accountant approval. The accepted QA-001 session isolation contract, human security review, physical-device QA and production rollout gates remain in force. [Shutdown](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v1/shutdown.json)

**STEP 4A-F1 — INDEPENDENT REACCEPTANCE FAIL.** F1-IA-002 requires review. Step 4A-F2 and Phase 4B remain on hold.
