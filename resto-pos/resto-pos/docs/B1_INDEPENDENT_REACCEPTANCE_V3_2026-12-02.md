# Independent B1 re-acceptance after Candidate V3 — 2 December 2026

## Verification checkpoints

The audit began on Node 26.13.1 and Java 21.0.13 with 56 modified tracked and 43 nonignored untracked files. The initial manifest of 159 source, test, configuration and documentation inputs matches the V3 final digest `68cfae685c431d22bb3ab4192384ad5328abddb34993f46d2fe0f2deddb50d88`. The remediation log and this new report are excluded from that manifest. Independent logs and manifests are in `backend/node_modules/.cache/reztro-b1-v3-independent-20261202`.
- Independent baseline — ℹ tests 55, ℹ pass 55, ℹ fail 0, ℹ cancelled 0, ℹ skipped 0. Exit 0. Evidence: baseline.log.
- Independent original-probes — ℹ tests 4, ℹ pass 4, ℹ fail 0, ℹ cancelled 0, ℹ skipped 0. Exit 0. Evidence: original-probes.log.

- Checked developer logs and exit files. Backend 55/55, original probes 4/4, focused lifecycle 140/140, full Firestore 368/368 twice, frontend 33/33 and Chrome 42/42. Each recorded zero failed, cancelled and skipped, exit 0. The focused run preceded the documented LF restoration. Both complete Firestore manifests and the Chrome manifest match the current bytes.
- Syntax, TypeScript baseline, build and inventory logs reported exit 0. TypeScript has 36 existing unused declarations and zero new diagnostics. The inventory recorded 130 active registrations, 128 unique routes, 13 dormant registrations, 11 commands and 24 event names. Re-executed the project verifier against all five built HTML entries and local assets, exit 0.
- The original probe file still hashes to `c2456e1d2f0bbaf42788c7ca4d8fe2f5bdd933eb794b2c0e2ebed2ed98f9ffa2`. All 8 V2 and 11 V3 candidate outputs matched their reference manifests.

- Independent additional-lifecycle — ℹ tests 4, ℹ pass 4, ℹ fail 0, ℹ cancelled 0, ℹ skipped 0. Exit 0. Evidence: additional-lifecycle.log.

- Compared the December 2 pre-V3 and current manifests. All 158 earlier inputs are accounted for. The only 11 code/test differences are the V3 inventory. Ten equal the candidate outputs byte for byte. The local Socket.IO test adds exact amount, order-set, and scoped-review assertions. The 159th input is the earlier audit report.
- Additional audit lifecycle evidence (`lifecycle.cjs`, SHA-256 `7c4b2ee258a26e28058ee5c9d414a9e6a04cfaabcd9ac16c148d7c83bf53762e`) uses the actual frontend transport and ordering/receipt services with disposable in-memory records and fixed test principals. It isolates reload, new-admission versus recovery, and settled-bill membership. Credential verification, Firestore scheduling, real packets and browser UI are exercised by the separate guarded suites.


## Resumed verification, 3 December 2026

All 159 current inputs match the initial and developer final manifests. Verified the independent baseline, original probes and additional lifecycle terminal summaries and exit files. The lifecycle script matches its recorded digest. All four added lifecycle checks completed on 2 December with exit 0. The original independent Firestore log ends during staff profile edit tests, with no terminal totals or exit file. No active Node or Java test process or listening emulator remained on resumption. The partial run is retained as interrupted evidence. A fresh guarded full run is required before Chrome.

## Lifecycle findings

**Staff order recovery after rename — December 2 finding corrected.** The HTTP policy checks the active sitting and its owned physical table. The transaction then revalidates the actor, capability and applicable assignment before accessing the command receipt. Exact replay verifies the original intent and reciprocal receipt/order links. A fresh admission also checks the submitted label, checkout state and capacity. The transport retains the original command after uncertainty, including a denied recovery. The independent probes recovered exactly one order, one receipt and the original 1,000-paise subtotal with and without the second rename. See `backend/security-policy.js:407`, `backend/ordering.js:102`, `frontend/src/utils/apiFetch.ts:224` and acceptance criteria B09/B12 in `P0_03_ACCEPTANCE_MATRIX.md`.

**Terminal recovery and manual review.** After an acknowledged-by-the-server write with a lost client response, the closure fixture reopened the same physical table under a different sitting. Retrying the old sitting returned `SESSION_CLOSED`. Attempting to reuse the pending intent for the new sitting returned `PENDING_ORDER`. The saved ID survived reload, and the original sitting still had one order and one receipt. In the complementary case the first request never reached the service. A live checkout denied admission after rename; releasing it allowed the same command to create one order. This satisfies the approved manual fallback: stop on unresolved evidence, preserve the original identity and have authorized staff reconcile before placing another order. Recovery across tab loss, automatic resolution and offline ordering remain outside this contract. See `backend/table-sessions.js:60`, `frontend/src/pages/staff-dashboard/StaffApp.tsx:419` and `DECISION_REGISTER.md:154`.

**Full-bill membership — December 2 finding corrected.** Guest recovery, cashier replay, deferred notice creation and financial recipient projection now check the closed sitting, tenant, physical table, canonical payment and complete sitting membership in the relevant transaction. Valid redemption rows count toward the existing capacity and remain outside the paid food-order ID set. A coherent two-order UPI fixture returned confirmation for the original 1,600 paise. With the same two paid orders and a header listing only one, guest confirmation was withheld, staff recovery required reconciliation and publication emitted zero events. The originals were preserved. See `backend/payments.js:49`, `backend/payments.js:86`, `backend/payments.js:188`, `backend/payments.js:219`, `backend/payments.js:442` and `backend/security-realtime.js:162,205`.

**Adjustment boundary.** A closed sitting with 119 paid food rows plus one consumed redemption remained recoverable after table reuse, with unfinished kitchen work preserved. The cashier received all 119 original IDs, the guest received the paid timestamp and two dispatch attempts produced one publication. Adding a second adjustment brought the sitting to 121 total rows. Both receipt paths withheld confirmation and the worker held publication for review. The later sitting's food order was excluded. Original payment, order, adjustment and sitting records were compared to their starting values. D05 continues to use the staff-verified external amount. D06 remains pending.


## Preservation review

| Existing control | Evidence reviewed |
|---|---|
| Physical assignment, archival, QR and sitting ownership | The assignment resolver and sitting lifecycle still use stable IDs. Reuse of a label grants no access. V3 changed the HTTP order admission branch in the policy file. The table lifecycle module matches its preceding audited fingerprint. See `backend/security-policy.js:146,407` and `backend/table-sessions.js:60`. |
| Exact checkout and committed-command recovery | A live cash or UPI checkout requires its exact identity to release. REST and Socket.IO settle through the same service. Staff command recovery checks actor and current scope; guest receipt recovery checks the original capability and sitting. See `backend/payments.js:188,210,291` and `backend/server.js:437`. |
| Historical payment evidence and review permissions | Contradictory amounts, ownership or membership suppress affirmative recovery. The review reader verifies current permission, tenant and physical resource scope in its read transaction. See `backend/payments.js:49,412`. |
| Order replay and deferred publication | Original intent, reciprocal order/command references and current ownership are checked before acknowledgement. The order worker and recipient projection validate the stored relationship again. Valid legacy records can use corroborating creation history. See `backend/ordering.js:41,102,161` and `backend/security-realtime.js:139`. |
| Deferred financial notices, retry and realtime audiences | The payment worker verifies evidence before creating a notice or claiming its lease. It preserves read/deleted history. The recipient projection rebuilds financial data in the same snapshot as the recipient's authority. The existing per-connection barrier tests observe actual delivered packets. See `backend/payments.js:433`, `backend/security-realtime.js:162,205,255` and `backend/outbox.js:5`. |

V3 changes the order admission/replay boundary and the completeness of financial proof. The earlier high-severity fixes for account changes, staff assignments, guest UPI amounts and staff deletion remain covered by permanent guarded regressions. Other preserved boundaries include tenant suspension, scoped notification mutations and manual media reconciliation. The comparison against the preceding audit identified the 11 scoped file changes recorded above.


## Separate production gates

Historical Firebase credential rotation or revocation requires operator confirmation. No credential value was inspected. QA-001 through QA-005 remain in the existing QA register for shared login/logout, independent employee login, physical-device QR access over LAN, legacy login controls and staff login labels. Other release requirements are history-reader performance and bounded payment-read cost under load, the admin bundle size, known TypeScript debt and deployment qualification (runtime, TLS/proxy, IAM, indexes and backup/restore). B1's manual fallback remains necessary for terminally unresolved commands. Deferred publication can repeat a transport packet after a crash, and a large review backlog can lengthen a queue scan. Durable business identity, scoped review and deduplicated business records are the applicable B1 criteria.

- Independent firestore-resumed — ℹ tests 368, ℹ pass 368, ℹ fail 0, ℹ cancelled 0, ℹ skipped 0. Exit 0. Evidence: firestore-resumed.log and firestore-resumed.exit.
- Confirmed the independent Firestore terminal summary and successful CLI shutdown before Chrome. The post-Firestore manifest still matches all 159 inputs. The real HTTP cases denied new stale-label submissions and replay after assignment revocation. The Firestore/Socket.IO membership case observed affirmative delivery for the coherent bill and no cashier confirmation or manager notice for the truncated one. It also verified scoped review and equality of the stored financial, adjustment and notice documents, including their update times.
- CRLF-aware Git whitespace verification passed for tracked, staged and all 44 nonignored untracked files, exit 0. The sole new nonignored file relative to audit start is this report.
- Independent chrome — ℹ tests 42, ℹ pass 42, ℹ fail 0, ℹ cancelled 0, ℹ skipped 0. Exit 0. Evidence: chrome.log and chrome.exit.

## Final decision, 3 December 2026

| Independent check | Passed | Failed | Skipped | Cancelled | Exit |
|---|---:|---:|---:|---:|---:|
| Backend baseline | 55 | 0 | 0 | 0 | 0 |
| Original December 2 correctness probes | 4 | 0 | 0 | 0 | 0 |
| Additional closure, recovery and adjustment lifecycle checks | 4 | 0 | 0 | 0 | 0 |
| Complete guarded Firestore, fresh run after interruption | 368 | 0 | 0 | 0 | 0 |
| Complete guarded Chrome, after Firestore shutdown | 42 | 0 | 0 | 0 | 0 |

The Chrome workflow committed a staff order under the first renamed label, lost the response after commit, renamed the table again and reloaded the staff page. It recovered the original order over HTTP using the same command ID. Firestore contained one staff order, one linked command receipt and the original 1,000-paise staff subtotal. The other order in that restaurant fixture belonged to its guest. The browser completed its remaining regressions and its emulator shut down cleanly.

After Chrome, all 159 verification inputs still matched `68cfae685c431d22bb3ab4192384ad5328abddb34993f46d2fe0f2deddb50d88`. The two developer Firestore runs corroborate the independent result on the same source. Both December 2 blockers are closed, all mandatory B1 checks have terminal evidence, and no remaining B1 acceptance blocker was identified. The production gates above remain open. The audit changed only its report and local audit evidence.

B1 FINAL SECURITY RE-ACCEPTANCE — PASS
