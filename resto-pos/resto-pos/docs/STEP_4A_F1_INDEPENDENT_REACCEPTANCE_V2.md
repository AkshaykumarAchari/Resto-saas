# Step 4A-F1 Remediation V2 independent reacceptance

**Verdict: PASS · 11 December 2026.** F1-IA-002 passed independent verification, the fixed four-hour session limit held, and all required baseline, historical and supplemental scenarios passed.

## Integrity and review scope

At intake and close, all 347 manifest entries and all 51 protected references matched. Compared with the 329-entry V1 candidate, 323 entries matched, six changed, 18 were added and none were missing. The local V2 manifest SHA-256 is `c27a0c47598f6a5c9f69894cb1e0878b3477b9318128755d5b72bc764980f29c`. The protected list SHA-256 is `bb1faf5101a261a9efc2a9644b645ee1d08f7547684b194fd13f9dc90dc2df42`. There were no unexplained source paths. The submitted runtime, tests and previous reports, logs and captures retain their bytes. [Intake](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v2/intake.json) · [Final integrity](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v2/final.json) · [Candidate manifest](STEP_4A_F1_REMEDIATION_V2.sha256)

## F1-IA-002 and the fixed session deadline

Both Staff and Kitchen now pass the original historical `OLD-000001` scenario using the explicit legacy option. The original V1 fixture and red log remain fingerprinted in the verification ledger. Fresh browser execution captured actual HTTP request fields and response codes, checked employee and tenant identities, and verified persisted session documents and HttpOnly cookies.

| Browser case | Fresh independent observation in both apps |
| --- | --- |
| Alias-shaped historical ID, explicit legacy option or typed canonical link | Sole `restaurantId` field, HTTP 200, canonical tenant and employee match the persisted session. |
| Same input, no legacy selection, with no alias reservation | Sole `restaurantAlias` field, one request, HTTP 401. No canonical fallback, employee cookie or new session. |
| Public entry and typed alias link | Alias normalized to uppercase, HTTP 200 for the verified alias tenant. |
| Same string represents canonical tenant A and alias for tenant B | Current membership must match the selected namespace. Correct credentials for either tenant do not work when routed to the other. |
| Mixed-case canonical ID | Exact case retained in the request and canonical session, with and without the legacy control. |
| Conflicting, duplicate, empty or malformed typed link | No credential form or credential POST, and no new session. |
| Incorrect password or removed department grant | HTTP 401 and 403 respectively, zero new sessions. |

Both controlled browser clocks proved four hours from issuance to the stored deadline, with the deadline and cookie expiry unchanged by pointer movement, hover and synthetic touch, protected activity, focus, refresh, reopening and realtime reconnect. The frontend expired locally, the backend returned 401 on both session and protected requests, and the expired browser could not rejoin. Fresh authentication created a new session. The separate controlled server probe allowed Staff and Kitchen socket commands at deadline minus one millisecond. At the deadline it returned 401 for an existing socket command and a new handshake in each app. Reauthenticating enabled a new authorized socket. [Exact socket boundary](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v2/expiry-sockets.log) The owner-confirmed limit has no peak-hour exception. [Focused Chrome](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v2/employee-id-browser.log) · [Guardrail](../IMPLEMENTATION_GUARDRAILS.md#fixed-employee-session-expiry)

The initial developer expiry run failed before Staff could join an authorized socket because the synthetic Admin profile had no restaurant timezone. I compared the archived failing fixture and the final submitted fixture byte for byte. Adding `restaurantTimezone: 'UTC'` to that profile is the sole difference. The source still requires a timezone for dated Staff scope, and the runtime, test assertions and expiry boundary are intact. The corrected fixture passed on a fresh independent run. [Fixture comparison](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v2/reuse.json)

## F1-IA-001 and reused independent results

Eight V1 independent checkpoints retain their input and log evidence for all relevant dependencies. Recomputed differences were confined to current entry UI, its focused tests, the guardrail, and the previous outer checkpoint orchestrator where it was fingerprinted. The orchestrator selected commands and captured output. The commands, actual runner and test inputs relevant to the reused results match.

| Reused evidence from V1 | Scope that does not consume the changed login code |
| --- | --- |
| Prior independent F1-IA-001 reproduction 3/3, focused identifier Firestore 9/9, independent persisted migration 2/2 | Firestore migration, transactions, resolver and HTTP tests. The unchanged files include both original independent fixtures and all migration APIs and services. |
| Allocator 5/5, Kitchen preparation 8/8, backend units 68/68 | Direct backend modules and explicit Node test file lists. The inventory unit reads the backend registrations and stored inventory, while the independent inventory generator ran afresh. |
| Employee storage and draft units 29/29, historical storage model 6/6 | The unchanged employee operations and bulk state modules, model fixture, TypeScript dependency inputs and corresponding test sources. |

These checks preserve no-write review for unsupported storage keys, exact mixed-page and one-record continuation, persisted namespace counters, recoverable retry and retired reservation integrity. No developer check was counted as an independent pass. [Reused input and log verification](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v2/reuse.json)

## Presentation, authorization and deferred presence

The unchanged browser cases retained six-screen identifier presentation and scope, copy, expandable technical details, legacy-only rows, and search by either ID. Extra browser assertions confirmed that active Staff and Kitchen sessions retain their own profile while administrative identifier details stay unavailable to them, and Company Portal details stay behind its sign-in. The real QR item sheet loaded, decoded and played a locally generated WebM through the production entry; no external media service or owner's QR data was used.

The owner reported that a successfully authenticated Kitchen employee can remain Offline in Staff Management. This is deferred to 4A-F2. The Directory uses the legacy `isActive` field as presence. It is not the individual account's enabled state, granted permission or actual live Kitchen session. The accepted A12 requirement covers sign-in, grants and own profile. The Staff Management preservation requirement retains the Directory and its data, and there is no V2 requirement that login update this operational presence flag. In the supplemental Staff and Kitchen browser run the reviewer observed a successful Kitchen session with persisted isActive=false. The supplied source and earlier scope establish a pre-existing status sync gap scheduled for 4A-F2. No mandatory current assertion failed on that field. [Approved Access matrix](STEP_4A_ACCESS_ACCEPTANCE_MATRIX.md) · [Staff Directory rendering](../frontend/src/pages/admin/sub-pages/StaffManagement/StaffManagementApp.tsx#L177)

[Staff legacy sign-in](evidence/step-4a-f1-independent-reacceptance-v2/staff-dashboard-legacy-option.png) · [Kitchen legacy sign-in](evidence/step-4a-f1-independent-reacceptance-v2/kitchen-legacy-option.png) · [Company Platform](evidence/step-4a-f1-independent-reacceptance-v2/f1-v1-platform.png) · [Admin profile](evidence/step-4a-f1-independent-reacceptance-v2/f1-v1-admin-profile.png) · [Staff Directory](evidence/step-4a-f1-independent-reacceptance-v2/f1-v1-staff-directory.png) · [Access Management](evidence/step-4a-f1-independent-reacceptance-v2/f1-admin-alias.png) · [Staff profile](evidence/step-4a-f1-independent-reacceptance-v2/f1-staff-dashboard-alias.png) · [Kitchen profile](evidence/step-4a-f1-independent-reacceptance-v2/f1-kitchen-alias.png) · [Reviewed restaurant spelling](evidence/step-4a-f1-independent-reacceptance-v2/review-latin-restaurant.png) · [Reviewed employee spelling](evidence/step-4a-f1-independent-reacceptance-v2/review-latin-employee.png) · [QR video playback](evidence/step-4a-f1-independent-reacceptance-v2/review-qr-video.png)

## Original 24-scenario acceptance matrix

| # | Scenario | Result |
| ---: | --- | --- |
| 1 | Exact Restaurant and Employee ID formats | Passed stored alias and format checks. Secure default suffix generation invokes Node crypto.randomInt. |
| 2 | Leading zeros and short names | Passed deterministic alias width, padding and leading-zero checks. |
| 3 | Authorized non-Latin rendering | Passed actual Platform approval and Admin hire with reviewed Latin spellings. Original names and alias ownership persisted. |
| 4 | Concurrent restaurant and employee allocation | Passed concurrent Platform approvals and Firestore employee creation. |
| 5 | Collision, retry and capacity | Passed allocator collision and exhaustion checks and persisted migration counters. |
| 6 | Approval replay | Passed twelve concurrent retries, repeated commit receipts and lost-response replay through a restarted factory. |
| 7 | Stability after rename and role changes | Passed restaurant rename, employee display role and authenticated department changes with the original public IDs. |
| 8 | Retired alias permanence | Passed historical deletion/reservation and migration review checks. |
| 9 | Same employee alias across tenants | Passed actual separately scoped Firestore resolutions for the same employee alias. |
| 10 | Same-tenant duplicates | Passed concurrent creation and bounded collision widening. |
| 11 | Foreign, malformed and unknown alias login | Passed rejection with no fallback or new unauthorized session in Staff and Kitchen. |
| 12 | Contradictory forward and reverse records | Passed review, fail-closed resolution and persisted-state equality. |
| 13 | Existing canonical launch links | Both links and explicit manual historical sign-in passed. Exact case was preserved. |
| 14 | New alias launch links | Both passed, including real public/legacy string collision across tenants. |
| 15 | Individual password reset and revocation | Passed reset/continuity cases and protected grant-removal checks. |
| 16 | Replacement sessions and stale tabs | Fresh five-app Chrome, original Admin reproduction, app-auth and Socket.IO passed. |
| 17 | Write-free dry run | Passed persisted subject and forward/reverse/capacity snapshots for both migration kinds. |
| 18 | Interrupted migration resume | Passed exact cursors, transaction interruption, next eligible record and idempotent retry. |
| 19 | Historical identifiers and business data | Passed legacy sign-in, migration preservation and canonical payment and order checks. |
| 20 | Printed QR and customer order | Passed original printed token and current order workflow. |
| 21 | Canonical Kitchen and payment attribution | Passed focused preparation/payment actor and tenant linkage and financial checks. |
| 22 | All five apps and advanced Customer QR video | Passed five-application workflows, five-entry build and actual local synthetic video playback in the QR item sheet. |
| 23 | Reviewed bulk access and uncertain outcomes | Passed all historical categories plus original browser lost-response case. |
| 24 | Employee roster search and visible IDs | Passed six-screen DOM review, copy and both search paths, and denial of administrative technical data to employee sessions. |

## Fresh independent execution

| Category | Result | Exit |
| --- | --- | ---: |
| [Focused frontend identifier tests](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v2/frontend-focused.log) | 4/4 | 0 |
| [Frontend unit suite](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v2/frontend.log) | 70/70 | 0 |
| [TypeScript baseline](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v2/types.log) | 35 existing diagnostics, none added | 0 |
| [Backend syntax](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v2/syntax.log) | Pass | 0 |
| [Route/event inventory](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v2/inventory.log) | 135 active registrations, 133 unique | 0 |
| [Five-entry production build](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v2/build.log) | Pass | 0 |
| [Focused Staff and Kitchen Chrome](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v2/employee-id-browser.log) | 9/9 | 0 |
| [Exact-boundary realtime authority](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v2/expiry-sockets.log) | 3/3 | 0 |
| [Standalone Employee Access](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v2/access.log) | 7/7 | 0 |
| [Standalone authentication and continuity](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v2/auth.log) | 9/9 | 0 |
| [Standalone Socket.IO](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v2/socket.log) | 38/38 | 0 |
| [Original Phase 4A independent probes](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v2/probes+retry.log) | 8/8 | 0 |
| [Expanded Phase 4A probes](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v2/extra.log) | 7/7 | 0 |
| [Phase 4A V2 probes](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v2/adjacent.log) | 4/4 | 0 |
| [Financial and write integrity audit](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v2/write-audit.log) | 175/175 | 0 |
| [Standalone Company Platform](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v2/platform.log) | 47/47 | 0 |
| [Complete Firestore regression](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v2/secondary-full.log) | 399/399 | 0 |
| [Five-application Chrome and original Admin continuity](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v2/auth-browser+baseline.log) | 50/50 | 0 |
| [Reviewer Chrome QR video playback](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v2/qr-playback.log) | 2/2 | 0 |
| [Historical independent storage capacity](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v2/capacity+guarded.log) | 5/5 | 0 |
| [Historical acknowledgement and browser storage](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v2/storage-browser+guarded.log) | 3/3 | 0 |
| [Historical read fault and reload boundary](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v2/boundary+guarded.log) | 2/2 | 0 |
| [Historical V3 outcome continuity](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v2/independent-outcomes+guarded.log) | 4/4 | 0 |
| [Historical V4 operation continuity](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v2/review-recovery+guarded.log) | 7/7 | 0 |
| [Historical reviewed-state browser](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v2/review-v2+guarded.log) | 9/9 | 0 |
| [Historical repeated review](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v2/independent-extra+guarded.log) | 4/4 | 0 |
| [Historical stale bulk no-change](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v2/original-recheck+guarded.log) | 4/4 | 0 |
| [Historical A04/A05 and two tenants](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v2/review-access+guarded.log) | 3/3 | 0 |
| [Supplemental non-Latin and browser authorization scenarios](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v2/supplement-browser+category.log) | 2/2 named cases passed | Parent exit 1, see retry below |

The first reviewer launch of the original Phase 4A probes stopped before application execution because the alternate loopback launcher omitted the original synthetic JWT setting. The retry restored the same test-only environment while preserving the entire submitted fixture. The initial log and launcher are retained. The first bundled Chrome run exhausted its parent timeout after the reviewer supplement reached a stalled Playwright response-body read. The unchanged five-application suite then passed 50/50 on its own. The reviewer cases moved to a separate guarded run. An initial missing module extension and an adapter anchor mismatch were corrected before the browser could run. A subsequent HTTP 201 proved installation of the employee record was admitted, but its Playwright response-body read again stalled. The reviewer stopped only the identified synthetic test child and verified the emulator shutdown before retrying with a direct, scoped Firestore read of the saved record. The HTTP, identity, namespace, role and persistence assertions were retained.
The historical launcher initially returned exit 0 with no test results because it registered the fixture as a dependency instead of as the main module. Those attempts did not count. The launcher was corrected to run the preserved fixtures as their main modules, and the review counted only actual test assertions.

The supplemental Chrome attempt passed both the non-Latin and authorization cases. Its QR branch first used a category display name where the catalog required a document ID. After correcting the category, the guest enrollment helper found two valid Add to cart buttons. The isolated retry scoped the locator to the intended card and matched the actual uppercase CLIP badge. The first clip timed out during playback, and a follow-up measured fewer than 150 bytes in the recorder output before the app loaded it. A deterministic VP8 WebM served by the guarded loopback fixture then returned HTTP 200 with video/webm. The real player decoded it and advanced currentTime while active, muted, looping and inline. The focused QR suite exited 0 with 2/2 including its parent. The earlier nonzero exits remain in the ledger. Changes were confined to the independent fixture and launcher.

The evidence ledger retains the commands, test counts, exit codes, source fingerprints, log hashes and paths, and the resume and shutdown observations. [Verification ledger](evidence/step-4a-f1-independent-reacceptance-v2/verification.json)

All guarded sessions shut down, with no guarded Chrome or Firebase processes or test listeners remaining. Original guarded checkpoints recorded the same owner listener PIDs before and after those runs. The owner listeners were already absent when review resumed, and remained absent after the final isolated run. The full Firestore run used the same runner and tests with a separate demo project, loopback ports and working folder. D04 and D05 remain in force, D06 requires owner and accountant approval, and QA-001 remains covered by its accepted application-session isolation scope. Physical devices, human security review and production rollout approval remain separate gates.

**NO OWNER DATABASE MIGRATION EXECUTED.**

**STOP FOR OWNER REVIEW.** Step 4A-F2 and Phase 4B were not started.
