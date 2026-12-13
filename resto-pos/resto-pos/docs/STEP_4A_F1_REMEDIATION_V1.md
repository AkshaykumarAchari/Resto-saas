# Step 4A-F1 targeted remediation V1

**Developer verification PASS · 11 December 2026.** This work covers F1-IA-001 and presentation of public identifiers. The original candidate and failed independent verdict remain available for comparison. [Submitted F1 candidate](STEP_4A_F1_PUBLIC_IDENTIFIER_IMPLEMENTATION.sha256) · [Original developer report](STEP_4A_F1_PUBLIC_IDENTIFIER_IMPLEMENTATION.md) · [Independent failure](STEP_4A_F1_INDEPENDENT_ACCEPTANCE.md)

## F1-IA-001 and stored results

The migration queried by Firestore document key but reused canonical application validation for the continuation. A historical ID such as `staff.legacy` appeared in the query and was returned as `nextAfter`. The following call rejected it. The same row reached allocation because the per-record migration checked the linked restaurant but omitted the subject ID check. The alias resolver rejected the unsupported target even though the subject, forward reservation and reverse reservation were committed.

The unchanged independent fixture originally logged `eligible`, then `Invalid migration scope`, then committed `SHOR35` with target `staff.legacy` and lookup result `null`. The new regression was also run against the original runtime. It reproduced incorrect eligibility in the employee page and the wrong review reason at the equivalent restaurant boundary. The original failed run and the new failing test output are retained. [Independent failure log](../backend/node_modules/.cache/reztro-4a-f1-independent/legacy-migration.log) · [New regression before runtime changes](../backend/node_modules/.cache/reztro-4a-f1-remediation-v1/identifiers-red.log)

## Corrected migration and compatibility

- Migration accepts an exact Firestore document key as a cursor or single-record lookup. It checks for a nonempty, well-formed UTF-8 key within 1,500 bytes and rejects slashes and the standalone path components `.` and `..`. It keeps the collection selected by `kind`, preserves ordering by document ID and retains the existing 100-record maximum plus one lookahead.
- Each restaurant or employee subject must still meet the existing application identifier contract. An unsupported key produces `review` with `UNSUPPORTED_CANONICAL_ID` before alias processing. Apply and dry run preserve the subject and all reservations and counters. Operators can resume with the exact returned `--after=<document-key>`, or use `--record=<document-key>` to inspect it. The latter does not authorize allocating to the unsupported key.
- Allocation scope checks canonical IDs before constructing Firestore references. Allocation collision checks and resolution use the same existing application validator. Resolution still requires matching forward, reverse and subject records. Existing inconsistent mappings remain review cases. Issued identifiers and occupied capacity are retained, including when a subject needs review.
- The transactional tests exercise both collections with a mixed two-row page and one-record continuation. They compare subject snapshots and forward, reverse and capacity collections before and after dry run and apply, then verify the exact next record is allocated once and resolves to its original canonical ID. They reissue the earlier cursor to simulate retry, check unchanged capacity, seed a mismatched reverse record and verify that lookup fails closed without rewriting it. Existing interrupted-transaction coverage remains. [Migration](../backend/identifier-migration.js) · [Canonical scope](../backend/public-identifiers.js) · [Persisted-state cases](../backend/test/public-identifier-integration.test.cjs)

A migrated record with an unsupported historical key needs authorized data reconciliation. This remediation provides a review outcome and a usable continuation. It does not rekey historical records or repair or recycle a previously written inconsistent reservation. The risk of such records in the owner's database was not assessed.

## Public identifier presentation

Platform overview, Admin profile, Staff Directory, Access Management, and Staff and Kitchen profiles make the short public ID the primary visible identifier. Authorized readers can expand **Technical information** for the internal restaurant ID or legacy employee number when present. Access Management continues searching by either ID. Employees with a legacy number and no alias retain their visible legacy ID. Rows with neither display a pending state. The copy control copies the public value and provides feedback. Where browser clipboard access is unavailable, the public value remains selectable.

Backend identity, passwords, permissions, account recovery, alias login and canonical order/payment/sitting references retain their existing contracts. The change adds no data access for the technical details. Each disclosure uses fields already delivered to the authorized screen. D04 and D05 remain active. D06 awaits owner and accountant approval. QA-001 retains its accepted session isolation contract.
## Guarded browser captures

The before images are copied from the fingerprinted F1 Chrome run. The after images use fresh synthetic data. The identifiers are generated independently in each environment. Before captures exist for the four screens photographed in the original developer run. The Admin profile and Staff Directory were added to the remediation browser scenario.

| Screen | Before | After |
|---|---|---|
| Company Platform client overview | [Before](evidence/step-4a-f1-remediation-v1/before-platform.png) | [After](evidence/step-4a-f1-remediation-v1/after-platform.png) |
| Admin profile | — | [After](evidence/step-4a-f1-remediation-v1/after-admin-profile.png) |
| Staff Directory | — | [After](evidence/step-4a-f1-remediation-v1/after-staff-directory.png) |
| Access Management | [Before](evidence/step-4a-f1-remediation-v1/before-access-management.png) | [After](evidence/step-4a-f1-remediation-v1/after-access-management.png) |
| Staff Dashboard profile | [Before](evidence/step-4a-f1-remediation-v1/before-staff-dashboard.png) | [After](evidence/step-4a-f1-remediation-v1/after-staff-dashboard.png) |
| Kitchen Dashboard profile | [Before](evidence/step-4a-f1-remediation-v1/before-kitchen.png) | [After](evidence/step-4a-f1-remediation-v1/after-kitchen.png) |

The browser scenario checks the actual DOM with details closed and open, reads the clipboard after copying the public identifiers, searches the Admin roster by both identifiers, verifies a legacy-only employee row, and follows both departmental launch links. The first successful behavioral run exposed low contrast in the light Admin drawer during visual inspection. The drawer now uses its existing foreground palette for identifier controls. The verification also checks the public value against the drawer background. The Platform capture records the entire overview at desktop width.


## Verification ledger

| Fresh check | Result | Exit |
|---|---:|---:|
| [Public identifier units](../backend/node_modules/.cache/reztro-4a-f1-remediation-v1/allocator.log) | 5/5 | 0 |
| [Focused Firestore identifiers](../backend/node_modules/.cache/reztro-4a-f1-remediation-v1/identifiers.log) | 9/9 | 0 |
| [Original independent reproduction rerun](../backend/node_modules/.cache/reztro-4a-f1-remediation-v1/original-failure.log) | 3/3 | 0 |
| [Backend syntax](../backend/node_modules/.cache/reztro-4a-f1-remediation-v1/syntax+final.log) | Pass | 0 |
| [Backend units](../backend/node_modules/.cache/reztro-4a-f1-remediation-v1/units.log) | 68/68 | 0 |
| [Frontend units](../backend/node_modules/.cache/reztro-4a-f1-remediation-v1/frontend.log) | 68/68 | 0 |
| [TypeScript baseline](../backend/node_modules/.cache/reztro-4a-f1-remediation-v1/types.log) | Pass | 0 |
| [Route/event inventory](../backend/node_modules/.cache/reztro-4a-f1-remediation-v1/inventory.log) | Pass | 0 |
| [Kitchen preparation units](../backend/node_modules/.cache/reztro-4a-f1-remediation-v1/focused-kitchen.log) | 8/8 | 0 |
| [Five-entry production build](../backend/node_modules/.cache/reztro-4a-f1-remediation-v1/build+visual.log) | Pass | 0 |
| [Full Firestore regression](../backend/node_modules/.cache/reztro-4a-f1-remediation-v1/firestore+retry.log) | 399/399 | 0 |
| [Five-application Chrome and independent Admin continuity](../backend/node_modules/.cache/reztro-4a-f1-remediation-v1/auth-browser+visual.log) | 50/50 | 0 |

The first full Firestore run ended at 397/399 with exit 1. Its sole failing subtest was the Company Portal session-continuity listing, with 503 where 200 was expected. Its parent test also failed. The new restaurant migration fixture had seeded a client without the subscription required by Platform reporting. Adding the missing synthetic subscription fixed test isolation. The retry kept the same production code and all assertions. [Initial full run](../backend/node_modules/.cache/reztro-4a-f1-remediation-v1/firestore.log)

The final full Firestore run exercises Company Platform onboarding and concurrent approval, Employee Access, authentication continuity, Socket.IO, settlement, audit and Kitchen lifecycle. It also runs the new migration cases that compare subjects, forward reservations, reverse reservations and capacity records. An existing printed QR token still creates an order. Kitchen and settlement receipts still identify the canonical tenant and actor. Credential reset revokes both application sessions. The final Chrome run includes the independent Admin replacement assertion, all five applications and the corrected identifier presentation.

The prior storage model replay is reused at 6/6. The consumed fixture, storage model and frontend package fingerprints matched, and that replay cannot reach the altered presentation or migration. The before screenshots retain their original developer provenance. The early focused run, build, frontend unit and TypeScript findings remain applicable to the inputs those checks actually consume. Subsequent edits changed an additional synthetic integration record, browser assertions and stylesheet presentation. The final Firestore, Chrome and build checkpoints cover the affected inputs. Existing TypeScript baseline debt contains 35 diagnostics. The production build retains its existing large-chunk warning. Independent reacceptance is a separate gate. [Reuse proof](../backend/node_modules/.cache/reztro-4a-f1-remediation-v1/reused-model.json)

## Final integrity and shutdown

All 313 original candidate paths remain present, with 301 exact matches and 12 scoped modifications. The 51 protected reference hashes still match. The candidate comparisons also retain the original implementation manifest, independent verdict and failing test artifacts. Guarded listeners were closed after the runs, the disposable Playwright profile was absent, and the owner listeners matched before and after the isolated checks. No owner database migration was executed. The verification establishes local behavior using synthetic fixtures. Existing records that need reconciliation, physical-device QA and production rollout review remain with their existing owners and approvals. [Final comparison](../backend/node_modules/.cache/reztro-4a-f1-remediation-v1/integrity.json) · [Machine-readable ledger](evidence/step-4a-f1-remediation-v1/verification.json) · [Remediation SHA-256 manifest](STEP_4A_F1_REMEDIATION_V1.sha256)

**Verdict.** F1-IA-001 is remediated and the public identifier presentation is corrected. Step 4A-F1 remediation V1 passed developer verification and is ready for independent reacceptance. Step 4A-F2 and Phase 4B remain on hold.
