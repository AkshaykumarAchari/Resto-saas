# Reztro B1 candidate V3 — reference only

**Do not overwrite the live Reztro workspace.** This package is a proposed correction prepared from `resto-pos(2).7z` and the dated 2026-12-02 independent acceptance report. The original archive was not changed. Candidate V2 is already represented in the uploaded source. No reference POS source was imported.

## Findings and implementation

1. Staff order recovery after table renaming: preserve current actor, capability, tenant, sitting, physical table and assignment checks. The HTTP policy no longer rejects/rewrites the mutable display label ahead of the transaction. The ordering transaction checks the label only when the receipt is absent (a new command); existing commands still require their exact normalized intent and reciprocal command/order proof. The authoritative order label remains the historical sitting label. The browser keeps an existing uncertain command on negative recovery responses, and uses only the current display-label hint on retry; the original semantic intent and command ID remain unchanged. First definitive validation failures may still release a new pending attempt, but `COMMAND_CONFLICT` and `ORDER_RECONCILIATION_REQUIRED` never do.
2. Full-bill evidence: the shared committed-payment validator reads the complete tenant/sitting order membership from the same transaction snapshot, limited to 121 rows (120 existing business limit + overflow sentinel). It validates every food order and compares the exact set to the header; legitimate redemption/adjustment rows are classified by the existing rule without altering their stored values. The header's ordering of order IDs is retained in the returned projection. Guest receipt, staff recovery/replay, existing-settlement classification, notification worker and realtime confirmation/notification readers use the same validator. The query matches the existing settlement query; no new index or schema is proposed. D05 external verified amount is unchanged, and D06 remains pending.

## Files

- Runtime: `backend/ordering.js`, `backend/security-policy.js`, `backend/payments.js`, `backend/security-realtime.js`, `frontend/src/utils/apiFetch.ts`.
- Executed unit/service tests: `backend/test/baseline.test.cjs`, `backend/test/deferred-integrity.test.cjs`, `frontend/test/security-transport.test.cjs`.
- Added/extended real-environment regressions, **not executed here**: `backend/test/ordering.test.cjs`, `backend/test/socket-security.test.cjs`, `backend/test/frontend-security.test.cjs`.
- `source-fingerprints.json`: original and candidate SHA-256 per changed file. `candidate-files/`: review copies only. Patch applies cleanly to a separate copy of the uploaded original, and resulting hashes were verified. The archive contains no dependency packages, environment files or credential material.

## Actual verification in isolated copy

Node v22.16.0 (not the project's supported Node 24/26). Dependencies recovered from earlier user ZIP; backend and frontend package manifests and lockfiles match the latest source byte-for-byte. Tests used the existing guarded backend runner, disposable in-memory test doubles, and the real TypeScript transport with synthetic browser storage and responses. No production connection.

| Check | Before / after | Exit |
|---|---|---|
| Original deferred service suite plus new cases | 26 pass / 2 fail | 1 (expected reproduction) |
| Original frontend transport plus new cases | 23 pass / 2 fail | 1 (expected reproduction) |
| Focused order service after correction | 3/3 | 0 |
| Focused financial and notification tests | 10/10 | 0 |
| Final complete backend baseline | 55/55 | 0 |
| Final complete frontend unit suite | 33/33 | 0 |
| TypeScript baseline | 36 existing diagnostics, no new | 0 |
| Backend syntax | PASS | 0 |
| Route/event inventory | 128 unique routes, 130 active registrations, 13 dormant, 11 commands, 24 event names | 0 |
| Patch apply/check and output hashes | PASS | 0 |

Final counted tests had zero failures, skips or cancellations. Intermediate and final logs in `logs/` retain the reproduction and verification evidence. These are baseline tests, not full Firestore/Socket.IO or Chrome acceptance.

## Required local integration and acceptance

1. Compare the 11 original hashes against the local working tree. Use `git apply --check` only as a compatibility check; do not blindly apply a patch or overwrite any newer edits. Integrate only compatible changes. Preserve A–F, V2 and all existing business/security contracts. Run relevant unit tests immediately after each actual code change.
2. Execute the expanded real HTTP and Chrome scenarios (A→B→C, actual lost acknowledgement, one order/receipt, stable subtotal, assignment revocation). Confirm the UI refreshes labels correctly and new stale-label commands still fail. Verify prior uncertainty remains recoverable after denial; active and current authorization are mandatory. The existing policy does not allow recovery through closed/revoked sittings. A terminally unresolved pending command is deliberately retained rather than generating a new ID. No new authorized UI resolution flow is implemented here; confirm operator handling is compatible with B09/B12 and record unresolved cases rather than silently clearing them.
3. Execute actual real-Firestore and Socket.IO membership case: coherent two-order full bill with redemption; truncate only payment header; guest and staff recovery, notification worker and authorized recipient delivery must agree. Validate read-only guest recovery, preserved financial/order/notification records and scoped review. Verify query snapshot/retry behavior, the existing index and overflow sentinel. Evaluate query cost (bounded at 121 rows) and full-bill legacy compatibility. Fix any genuine incompatibility without weakening assertions.
4. Focused integration first, then two full guarded Firestore suites on unchanged source; frontend, TypeScript, five-entry build, complete guarded Chrome, inventory, fingerprint and whitespace verification. Firestore and Chrome sequentially. Save checkpoints and exact counts after each suite. Do not restart completed valid checks.
5. Separate independent B1 acceptance; no self-approval. B2 only after B1 formally passes. Credential rotation, QA-001–005, history-reader performance, bundle size, deployment and runtime qualification remain production gates. Docker and full offline development remain deferred as agreed.

**Limitations:** In-memory double stages writes and enforces read-before-write but does not model real concurrent Firestore transactions or actual recipient packets. Full real Firestore, Chrome and production build not run here. The extended integration test fixtures are proposals until run. Transport pending state remains tab-scoped sessionStorage; no cross-tab/OS crash guarantee, no offline implementation, no automatic terminal-command resolution. No promise of exhaustive defect elimination.
