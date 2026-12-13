# Step 4A-F1 independent security and functional acceptance

**Verdict: FAIL · 11 December 2026.** The migration can commit a public Employee ID that its own resolver cannot use. The same record can stop a paginated migration because its continuation cursor is rejected. Both failures reproduced on disposable Firestore with the submitted source.

## Candidate integrity

| Measure | Result |
|---|---:|
| Candidate files recomputed at intake and close | 313/313 |
| Protected references independently recomputed | 51/51 |
| Accepted V5 manifest entries | 287 |
| Unchanged from V5 | 261 |
| Modified from V5 | 26 |
| Added since V5 | 26 |
| Missing V5 entries | 0 |
| Unexplained source paths | 0 |
| Developer log hashes verified | 28/28 |

The implementation report recomputed to `1b1af1c69560db324c2068b83228d9988a2bb7ab4d6028b0ad2db3ff3d3dada4`, matching its submitted entry. The candidate manifest digest is `65f178bc2233a1210f8d49e2929e1bd34c68a4e32546ca16fd692f75ff44cb3c`. The V5 digest and protected-list digest matched their independent anchors. The 26 additions include the V5 verdict and supporting captures, F1 planning and implementation documentation, identifier code and fixtures, and the F1 evidence. The manifest itself is excluded from its entries. This report is an independent review artifact outside the submitted candidate. [Candidate manifest](STEP_4A_F1_PUBLIC_IDENTIFIER_IMPLEMENTATION.sha256) · [Intake](../backend/node_modules/.cache/reztro-4a-f1-independent/intake.json) · [Final integrity](../backend/node_modules/.cache/reztro-4a-f1-independent/final.json)

## Blocking finding

**F1-IA-001 · High functional severity · Migration and public ID resolution.** A Firestore document key such as `staff.legacy` is valid for storage but outside the application's identifier format. The page scan takes the key directly from the Firestore snapshot and passes it to migration without validating that the resolver can accept it. The page then returns the same key as `nextAfter`. The input validator rejects that key as a continuation. The eligibility, apply, and resume paths therefore disagree on the same record. [Migration record handling](../backend/identifier-migration.js#L19) · [Cursor handling](../backend/identifier-migration.js#L42) · [Resolution guard](../backend/public-identifiers.js#L87)

The independent fixture seeded one managed synthetic tenant with its approved client and owner anchors. It inserted `staff.legacy`, which has the historical employee number `historical-value`, followed by an ordinary staff document `staff_next`.

1. Run the employee dry scan with a one-row limit. It returned `eligible` for `staff.legacy` and `nextAfter: "staff.legacy"`. The staff document was unchanged and the forward/reverse collections were empty after the dry scan.
2. Pass that exact cursor to the same scan. It threw `Invalid migration scope` before reaching the next row.
3. Apply the first page in the disposable fixture. It returned `allocated` and wrote `SHOR35` to the staff document, a forward reservation with target `staff.legacy`, and the reverse owner record. Reading that public ID through the actual resolver returned `null`. The pre-existing employee number remained intact. The suffix is randomly drawn and can differ between reproductions.

**Expected result.** A historical key that the application cannot resolve needs an actionable review outcome and zero new reservations. A continuation returned by a page must remain usable across that historical row so later eligible records can be processed. Retest both dry and apply modes against a mixed page before acceptance. The confirmed impact is an unusable issued identifier and a failed resume. The fixture did not establish any cross-tenant access or observe whether the owner has such historical keys. [Independent fixture](../backend/node_modules/.cache/reztro-4a-f1-independent/legacy-migration.cjs) · [Persisted observations and error](../backend/node_modules/.cache/reztro-4a-f1-independent/legacy-migration.log)

## Source findings and requirement matrix

The submitted allocator uses `crypto.randomInt`, bounded draws, and a transactional subject/forward/reverse/capacity write. Its employee namespace is keyed by the canonical tenant. The staff deletion path retains reservations. The resolver compares both directions and the subject before returning a canonical ID. Password verification and current authoritative membership are still required to issue an application session. Alias login resolves within the issuance transaction, while the typed canonical path is separate. These are source findings. They carry no fresh integration pass. [Allocator](../backend/public-identifiers.js) · [Approval](../backend/platform.js#L129) · [Session issuance](../backend/security.js#L369) · [Scoped roster](../backend/employee-access.js#L48) · [Launch context](../frontend/src/utils/employeeSignIn.ts)

| # | Acceptance scenario | Independent status |
|---:|---|---|
| 1 | Exact Restaurant and Employee ID formats | Source reviewed. Fresh format suite pending. |
| 2 | Leading zeros and short names | Source reviewed. Fresh edge cases pending. |
| 3 | Authorized non-Latin rendering | Platform and staff input paths reviewed. Fresh workflow pending. |
| 4 | Concurrent restaurant and employee allocation | Transaction paths reviewed. Fresh concurrency pending. |
| 5 | Collision, retry and capacity | Bounded paths reviewed. Fresh regression pending. |
| 6 | Approval replay | Receipt path reviewed. Fresh replay pending. |
| 7 | Stability after rename and role changes | Alias persistence design reviewed. Fresh assertion pending. |
| 8 | Retired alias permanence | Staff deletion leaves reservation paths intact in source. Fresh deletion/reallocation pending. |
| 9 | Same employee alias across tenants | Per-tenant namespace confirmed in source. Fresh fixture pending. |
| 10 | Same-tenant duplicates | Transactional create boundary reviewed. Fresh fixture pending. |
| 11 | Foreign, malformed and unknown alias login | Verification and role paths reviewed. Fresh authentication pending. |
| 12 | Contradictory forward and reverse records | Resolver consistency checks reviewed. Fresh contradiction fixture pending. |
| 13 | Existing canonical launch links | Typed canonical path inspected. Fresh browser check pending. |
| 14 | New alias launch links | Typed public path inspected. Fresh browser check pending. |
| 15 | Individual password reset and revocation | Fresh regression pending. |
| 16 | Replacement sessions and stale tabs | Fresh regression pending. QA-001's existing accepted scope is retained. |
| 17 | Write-free dry run | Observed unchanged subject and empty forward/reverse collections in the independent fixture. Its eligibility result was wrong. |
| 18 | Interrupted migration resumes safely | **Failed.** The emitted continuation was rejected and the apply path committed an unresolvable ID. |
| 19 | Historical identifiers and business records | The fixture preserved the legacy employee number. Full migration and business record preservation pending. |
| 20 | Printed QR and customer order | Fresh workflow pending. |
| 21 | Canonical Kitchen and payment attribution | Fresh workflow pending. |
| 22 | Platform, Admin, Staff, Kitchen and video-based Customer QR preservation | Fresh five-application regression pending. |
| 23 | Reviewed bulk access and uncertain outcomes | Fresh historical suites pending. |
| 24 | Employee roster search and visible IDs | Source confirms search by alias and separate alias and legacy labels. The submitted Admin capture shows both. Fresh browser confirmation pending. |

The original roster failure is addressed in the submitted render path. The search includes the public alias and the actual table row displays `PRAM02` and `Legacy: F1-Legacy` in the supplied capture. The independent evidence here is source and screenshot inspection. [Roster source](../frontend/src/pages/admin/sub-pages/StaffManagement/EmployeeAccess.tsx) · [Submitted screenshot](evidence/step-4a-f1/f1-admin-alias.png)

## Fresh execution and shutdown

| Check | Result | Exit |
|---|---|---:|
| Candidate byte and protected reference checks at intake and close | 313/313 and 51/51 matched | 0 |
| Independent Firestore migration fixture | 0/3 passed, 3 failed, 0 skipped or cancelled. Two failing subtests and their parent. | 1 |
| Seventeen baseline regression categories, submitted focused F1 suite and eleven historical Access categories | Independent execution pending. The review stopped at the reproduced blocker as directed. | — |

The 28 developer logs matched their ledger digests. Those results remain developer evidence. The independent run used `demo-reztro-test` on isolated loopback ports. The guarded listeners on 18085, 19150, 14400 and 14500 closed. No independent browser process was started. The owner's existing manual listeners were left alone. No owner database or production migration was executed. Runtime source, existing tests, configurations and submitted evidence were unchanged. [Independent ledger and shutdown record](../backend/node_modules/.cache/reztro-4a-f1-independent/verification.json) · [Command](../backend/node_modules/.cache/reztro-4a-f1-independent/legacy-migration.command) · [Input fingerprints](../backend/node_modules/.cache/reztro-4a-f1-independent/legacy-migration.inputs.sha256) · [Developer ledger](evidence/step-4a-f1/verification.json)

## Acceptance boundary

Production latency and collision rates remain unmeasured. Developer timings are local emulator observations. The accepted TypeScript baseline contains 35 pre-existing diagnostics and the developer build retains the large-chunk warning. Human security review, physical-device QA and rollout approval remain separate gates. D04 and D05 remain active, D06 still requires owner and accountant approval, and the accepted QA-001 session-isolation contract remains in scope for preservation.

**4A-F1 independent acceptance failed.** The candidate stops here for owner review. Step 4A-F2 and Phase 4B remain on hold.
