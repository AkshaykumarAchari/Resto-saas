# Independent B1 final security re-acceptance, 2 December 2026

## Verification checkpoints

The initial fresh SHA-256 manifest matches all 158 developer verification inputs, including tracked and nonignored untracked source, tests and configuration. The prior remediation checkpoint and this audit report are excluded. Digest: `9a51c9c78cca735cda2d3b15bd582f88f89e68295235af6760bb9ab4359f3fb3`. Audit logs and manifests are under `backend/node_modules/.cache/reztro-b1-independent-20261202`. Node 26.13.1 and Java 21.0.13. The working tree began with 56 modified tracked and 42 untracked files.
- Independent backend baseline — ℹ tests 51, ℹ pass 51, ℹ fail 0, ℹ cancelled 0, ℹ skipped 0. Exit 0. Evidence: baseline.log.

- Independent business correctness probes, `consistency.cjs` and `domain.log` — 4 executed, 2 positive controls passed, 2 acceptance assertions failed, 0 skipped, 0 cancelled, exit 1. After a second rename, the staff transport lost its recovery key on 403 and the next submission persisted two orders for one intent. A historical header omitting one of two paid rows produced a guest confirmation while cashier recovery refused and deferred publication entered review. These were isolated in-memory application-service tests under the network guard. Neither used production records.

- Independently verified the five existing built HTML entries and every local asset referenced by the project verifier. The recorded build on matching inputs succeeded with the admin chunk-size warning. Exit 0.

- Verified developer terminal logs and saved exit evidence for focused Firestore, both full runs and Chrome. Each had zero failed, skipped and cancelled. The frontend test summary, TypeScript baseline, build and canonical inventory logs also corroborate the remediation checkpoint. Exit 0.
- Independent full Firestore — ℹ tests 367, ℹ pass 367, ℹ fail 0, ℹ cancelled 0, ℹ skipped 0. Exit 0. Evidence: firestore.log.

## Disposition of the four phases and the November findings

| Control | Independent disposition |
|---|---|
| A. Physical table and assignment identity | The assignment resolver uses physical table IDs and explicit area grants. The rename route updates the table label and retains its ID and sitting history. The guarded suite exercised the literal name All, rename, name reuse, legacy rebind and archive. See `backend/security-policy.js:146`, `backend/server.js:2115` and `backend/table-sessions.js:188`. |
| B. Committed payment and receipts | Canonical payment ID, tenant, closed sitting, physical table, integer paise, listed paid orders and D05 staff verification are checked together. The legitimate 1,600-paise legacy bill settled once and retained kitchen and redemption history. The incomplete historical order-list case below still splits the recovery decisions. See `backend/payments.js:47` and `backend/security-realtime.js:147`. |
| C. Exact checkout cancellation | The live cash and UPI release branch requires the stored hold ID. Guarded checkout cases preserve a replacement hold, order-admission blocking and committed settlement replay. See `backend/payments.js`, checkout release branch. |
| D. Physical ownership on order-command replay | The transaction revalidates the actor and table scope, then verifies the reciprocal command, creator, sitting, table and order links. The November same-sitting misdirected receipt case now fails closed. Separate recovery after a display-label change fails below. See `backend/ordering.js:41,100–119`. |
| November finding on deferred payment notices | Corrected for the reported inconsistent rupee/paise case. The worker now rebuilds the notice from committed proof, checks its cached result, and creates the notice and lease together. A manager's recipient snapshot checks the current notice and payment again. It retains conflicting or previously deleted notification history. See `backend/payments.js:84–110,412–450` and `backend/security-realtime.js:197–205`. |

## Candidate adaptations and deferred processing

Eight candidate output files match their supplied SHA-256 values. The audit used the original Reztro workspace. The local adaptation corroborates missing pre-v2 command fields using the original creation audit and rejects contradictory or malformed fields. Current-format orders must match the normalized original request fingerprint. Order publication checks the stored command again both when leasing and when projecting to a recipient. The payment worker records a tenant/sitting review when ownership is established. Its read endpoint independently checks the reviewer's current tenant, capability and applicable physical assignment. See `backend/ordering.js:41–93,161–197`, `backend/payments.js:391–453`, `backend/server.js:432,998` and `backend/security-realtime.js:139,197`.

Both workers page over unsent documents, 50 per scan, using a document cursor. Older rows without scheduling fields remain eligible. Held or leased entries do not prevent later entries from being examined. A late worker cannot complete a replacement lease. A transport failure leaves the business records durable. The 51-test baseline and the real Firestore page-boundary case exercised these properties. See `backend/outbox.js:5–19` and `backend/ordering.js:190`. The candidate due-time index is unnecessary for this query. Large retained backlogs can delay later rows, and a crash after emission can repeat a packet. B1 requires recoverable durable commands and idempotent results. It sets neither a maximum drain time nor exactly-once transport. Measure backlog latency and monitor retries before production.

## Two remaining B1 acceptance blockers

**1. Medium — A rename can turn recovery of a staff order into a second order.** The staff form sends the current display label and retains the original submission by physical table ID. The HTTP gate and transaction both compare the submitted label to the sitting snapshot or current table label before reading the command receipt. A 403 then clears the browser's saved command. The rename handler permits renaming an active table while keeping its sitting identity. See `frontend/src/pages/staff-dashboard/StaffApp.tsx:374,419,444`, `frontend/src/utils/apiFetch.ts:224–245`, `backend/security-policy.js:407–412`, `backend/ordering.js:100–119` and `backend/server.js:2115–2126`.

In the disposable probe, a sitting opened under A, and an order submitted under B committed before its acknowledgement was lost. With B still current, retry recovered the original order and the 1,000-paise subtotal. With the same physical table renamed C, the same command returned 403. The client discarded the key. The next ordinary submission generated another command. The fixture then contained **two distinct orders, two receipts and 2,000 paise of ordered items**. This is duplicate work and a duplicated order subtotal. The test did not settle a bill. It used the actual TypeScript transport and order service, a staged in-memory data store and a fixed authorized staff principal. The two HTTP admission checks were source-reviewed; this particular scenario was not a live browser or HTTP run.

**Applicable criteria and correction.** P0-03 B09 and B12 require uncertain-result recovery with a stable staff command on its authorized physical table and sitting. After current actor, tenant, sitting and assignment checks, allow an exact proven replay independently of its historical display label. Preserve all request-fingerprint checks and admission checks on a new command. A response indicating an unresolved existing command must leave the client a recoverable identity. Add a permanent guarded staff transport/HTTP regression with both renames, a lost acknowledgement, one order and one receipt. Include a separate denial control after assignment revocation.

**2. Medium — A truncated historical full-bill header gives the guest and cashier conflicting answers.** The canonical validator reads the order IDs enumerated by the payment. Every enumerated row can be valid while another paid order on the same sitting still points to that payment. Guest recovery accepts this proof. Staff recovery also checks the original command and the notification worker checks its original cached order list. See `backend/payments.js:47–74,156–198,412–431`. The confirmed-event projection also calls the shared validator at `backend/security-realtime.js:161`.

A two-order 1,600-paise UPI fixture gave a guest receipt, cashier recovery and one deferred publication. In a second fixture both paid orders, the closed sitting, the original command and the pending outbox still identified the two-order settlement. Only the payment header's list had lost its second ID. The guest still received a paid timestamp. Cashier recovery required reconciliation, deferred publication emitted zero callbacks, and the outbox was marked for review. Both original paid orders and the payment document survived. **The observed impact is contradictory financial confirmation.** This fixture models inconsistent historical data. It provides no estimate of occurrence in production and did not exercise an actual socket packet or initiate a payment.

**Applicable criteria and correction.** D05 approves one full-bill settlement per sitting. The Phase B contract requires consistent committed evidence across receipt, replay and confirmation. Check completeness in the same read snapshot using bounded, tenant- and sitting-scoped evidence, including paid orders referencing the canonical payment. Where evidence conflicts, suppress affirmative recovery and use existing authorized reconciliation. Preserve consistent legacy receipts and all history. Add a permanent two-order integration case covering guest and staff recovery, notification work, and actual realtime recipient delivery, alongside a coherent positive control.

Both independent pairs are reproducible with the audit-local `consistency.cjs` (SHA-256 `c2456e1d2f0bbaf42788c7ca4d8fe2f5bdd933eb794b2c0e2ebed2ed98f9ffa2`), the repository test network guard and the explicit disposable demo test environment. The cases use a fixed authorized principal to isolate business consistency. The full guarded suites independently exercise real session, revocation, ownership and tenant checks.

## Supporting evidence and production gates

| Matching-source developer check | Result | Exit |
|---|---:|---:|
| Backend syntax and baseline | Passed, 51/51 baseline | 0 |
| Focused Firestore | 310/310 | 0 |
| Full Firestore, two fresh executions | 367/367 each | 0 each |
| Frontend units | 30/30 | 0 |
| TypeScript comparison | 36 existing unused-declaration diagnostics, zero new | 0 |
| Five-entry production build | Menu, kitchen, staff dashboard, admin, platform and their local assets verified | 0 |
| Guarded Chrome | 42/42 | 0 |
| Canonical route/event inventory | 130 active registrations, 128 unique, 13 dormant, 11 commands, 24 event names | 0 |

All counted supporting suites recorded zero failed, skipped and cancelled. The developer results support the independent runs above. The generated asset check was repeated against the existing build output.

Credential rotation or revocation with operator verification remains a **production blocker**. Credential values were not inspected. QA-001 through QA-005 remain recorded for shared login/logout behavior, employee login, mobile QR access on LAN, legacy signup/Google controls and staff login labels. Other release work includes history-reader performance, the admin bundle size warning, known TypeScript debt, runtime/provider and deployment qualification, TLS/proxy, IAM, indexes and tested backup/restore. D05 staff-verified full settlement remains active. D06 tax, charge and rounding rules remain pending.


- Independent guarded Chrome. Exit 0. Terminal summary from `chrome.log` — ℹ tests 42, ℹ pass 42, ℹ fail 0, ℹ cancelled 0, ℹ skipped 0.

## Final verification and decision

The final manifest matches the initial one byte for byte across all 158 inputs. Candidate output hashes matched 8/8. The original 56 modified tracked files and 42 untracked files are preserved. The dated report is the sole additional nonignored file. The audit-local fixtures, logs and manifests are in the ignored evidence directory. The default Git whitespace check exited 2 on Windows carriage returns. With Git's `cr-at-eol` setting, the check passed for tracked, staged and all 43 untracked files, exit 0.

All required independent suites finished. Baseline passed 51/51, complete Firestore passed 367/367 and complete guarded Chrome passed 42/42, each with zero failed, skipped or cancelled and exit 0. The separate four-case correctness suite passed two controls and failed two required outcomes, exit 1. The next B1 action is bounded remediation of the order-recovery and full-bill completeness findings, followed by independent verification on the corrected source. No application implementation was edited during this audit.

B1 FINAL SECURITY RE-ACCEPTANCE — FAIL
