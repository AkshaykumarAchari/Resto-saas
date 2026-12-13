# Step 4A-F3 Targeted Remediation V3

**DEVELOPER PASS | 12 December 2026.** F3-IA-003 is corrected. A malformed realtime response closes the affected Kitchen socket and leaves the valid HTTP session intact. F3-IA-001 recovery and F3-IA-002 legitimate refusal behavior both passed their existing browser checks.

## F3-IA-003 — Classification uses the original protocol status

The unchanged independent Chrome fixture reproduced the V2 result. The actual server refused a same-tenant preparation command with a 400. The fixture removed only the status from the response to Kitchen. V2 treated the missing status as its display fallback of 403 and kept the socket joined and Kitchen presence verified. The order and HTTP session stayed unchanged. The red browser suite was 6/8 with exit 1. The new deterministic matrix was 59/83 with exit 1 against the same V2 runtime. [Browser reproduction](evidence/step-4a-f3-remediation-v3/red-malformed-browser.log) · [Red unit tests](evidence/step-4a-f3-remediation-v3/red-unit.log) · [Independent V2 finding](STEP_4A_F3_INDEPENDENT_REACCEPTANCE_V2.md)

The shared frontend transport now validates inbound response shape, original numeric status and applicable scope before it chooses how to handle the error. Display defaults for absent or invalid code and message have no effect on that choice. A valid 400, 403, 404 or 409 with explicit operation scope preserves the eligible connection. A known temporary status closes the current transport and uses the existing bounded recovery. Absent handshake data is still a network failure. A supplied malformed response terminates the affected transport, cancels pending retries and preserves the authenticated HTTP session. A valid 401 still invalidates only the matching session. [Runtime change](../frontend/src/utils/secureSocket.ts) · [Complete error-disposition matrix](evidence/step-4a-f3-remediation-v3/error-disposition.md)

The unchanged fixture passed 8/8 on the final V3 source. The missing-status case produced exactly one Kitchen client disconnect with one original handshake, zero server disconnects and zero command replays. The original HTTP identity, tenant, binding and expiration stayed valid. The rejected order was unchanged. The authoritative roster retained Staff and removed Kitchen. The missing-scope and unknown-scope controls passed as well. [Final browser log and observations](evidence/step-4a-f3-remediation-v3/malformed-browser.log) · [Historical red capture](evidence/step-4a-f3-remediation-v3/screenshots/red-malformed-browser/malformed-error-kept-kitchen-online.png)

The bounded matrix exercises missing and null fields, false and out-of-range statuses, numeric strings, fractional numbers, explicit zero, unknown and incorrectly typed scopes, non-object payloads, and invalid display fields. It also covers valid operation, authority and room denials, valid 502/503/504 replies, absent handshake data and ordinary disconnect recovery. The original frontend test file remains byte-identical up to the appended regression cases. [Focused tests](../frontend/test/security-transport.test.cjs) · [Focused run](evidence/step-4a-f3-remediation-v3/transport.log)

## Preservation and verification

The unchanged six-path guarded run passed 12/12, including the original Admin replacement-continuity assertion. Kitchen and Staff recovered from one-shot handshake failures in 4.484 and 2.247 seconds. Kitchen HTTP verification and server-disconnect recovery took 1.852 and 3.460 seconds. Staff room and revalidation recovery took 2.605 and 2.267 seconds. Both handshake cases met the 26-second limit and preserved the original authenticated session and deadline. [Recovery log](evidence/step-4a-f3-remediation-v3/recovery-browser.log)

The original and expanded conflict browser cases verified the 409 response, unchanged rejected order and session, continued Staff and Kitchen presence, and successful preparation and continued new-order delivery on the same original Kitchen socket. The expanded case also verified existing Staff, Admin and QR command refusal behavior, room and sitting boundaries, and protected order and payment state. The real-SDK heartbeat check verified that the client blocks buffering and replay during heartbeat expiry. The controlled-clock expiry suite verified the four-hour deadline with no session renewal. Session replacement, stale responses, cancellation and recovery of previously submitted command outcomes remain covered by the shared transport and browser suites. [Kitchen conflict](evidence/step-4a-f3-remediation-v3/original-conflict.log) · [Expanded refusal evidence](evidence/step-4a-f3-remediation-v3/expanded-refusals.log) · [SDK heartbeat](evidence/step-4a-f3-remediation-v3/sdk-heartbeat.log) · [Exact expiry](evidence/step-4a-f3-remediation-v3/recovery-expiry.log)

| Verification | Result | Exit |
| --- | --- | --- |
| Final focused transport | 83/83 | 0 |
| Complete frontend suite | 123/123 | 0 |
| Unchanged malformed-response browser, final source | 8/8 | 0 |
| Unchanged Kitchen conflict browser | 7/7 | 0 |
| Expanded cross-application refusal browser | 9/9 | 0 |
| Six-path recovery and original Admin continuity | 12/12 | 0 |
| Focused presence browser | 9/9 | 0 |
| Five-application production-entry browser | 49/49 | 0 |
| Exact employee expiry | 3/3 | 0 |
| Real Socket.IO SDK heartbeat | 1/1 | 0 |
| Five-entry production build | Five HTML entries and local assets verified | 0 |
| TypeScript baseline | 35 existing unused-declaration diagnostics, no additions | 0 |
| Route and event inventory | 136 active registrations, 134 unique, 11 commands, 25 event names | 0 |

An early build of the change used an object-ownership method newer than the project's ES2020 library. The TypeScript baseline identified two new diagnostics. The final source uses the ES2020-compatible ownership check with the same disposition. I kept the preliminary run and reran the affected checks against the final source fingerprint. The Customer QR notification was delivered and visibly asserted in the V3 five-application run. The older notification-dock timeout and Offline polling limitations remain documented in the historical evidence. [Archived TypeScript diagnostics](evidence/step-4a-f3-remediation-v3/types-pre-es2020.log) · [Final TypeScript baseline](evidence/step-4a-f3-remediation-v3/types.log)

### Backend evidence retained by dependency

| Evidence | Status | Fingerprint reconciliation |
| --- | --- | --- |
| V2 developer backend units | 72/72, exit 0 | 164 of 166 recorded inputs match. The two changes are the frontend transport and its test, both outside the executed backend suite. |
| V2 developer complete Firestore | 407/407, exit 0 | 162 of 166 match. The other paths are the two frontend changes and the two generated inventory artifacts whose line references changed after the V2 run started. This backend mode loads neither inventory nor frontend source. |
| V2 independent Socket.IO | 39/39, exit 0 | 164 of 166 match. The explicit Socket.IO backend run loads neither changed frontend input. |

The original log and input ledger hashes match for all three results. Backend runtime, backend tests, Firestore rules, mode guards and package locks retain their submitted fingerprints. The fresh V3 inventory check passed. Developer backend units and full Firestore remain developer evidence. Fresh independent backend units and complete Firestore remain outstanding for the final independent gate. [Dependency proof and suite commands](evidence/step-4a-f3-remediation-v3/verification.json) · [Backend suite selection](../backend/scripts/run-tests.cjs)

## Candidate integrity and scope

All **752/752** V2 entries and **51/51** protected references matched at intake. The final review recomputed all inherited paths and all 51 protected references. Only the shared frontend transport and its focused test changed among inherited files. The backend realtime hash remains `356f1ea9f8f0639aeb7ed970e5077f137a2a74c651388cacd7b672e26eee445f`. The pairing of the frontend with V2's scoped backend event contract remains the deployment boundary. [Intake](evidence/step-4a-f3-remediation-v3/intake.json) · [Closing source fingerprints](evidence/step-4a-f3-remediation-v3/current-source.sha256) · [V3 manifest](STEP_4A_F3_REMEDIATION_V3.sha256)

At 09:43 IST all eight guarded ports were clear. The emulator, Chrome and their test processes had exited. The four owner listener endpoints and their process IDs matched intake. Only disposable synthetic fixtures were used. Historical acceptance evidence and owner data were preserved. [Guarded shutdown](evidence/step-4a-f3-remediation-v3/shutdown.json)

Step 6A retains Admin device security and consolidation of Staff Management and Access Management. Step 9 retains shared presence and production qualification. Steps 4B and 4C retain the editable preparation timer, seconds and minutes, the default 20-minute Customer QR ETA, synchronization and explicit Ready completion. D05 remains active and D06 awaits owner and accountant approval. Inventory, Calendar, Promotions and Delivery retain their deferral. [Approved roadmap](../ENGINEERING_ROADMAP.md) · [Decision register](../DECISION_REGISTER.md)

**Stopped for owner review. Independent reacceptance and Phase 4B remain gated.**

