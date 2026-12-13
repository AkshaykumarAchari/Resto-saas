# Step 4A-F3 Targeted Remediation V2

**DEVELOPER PASS | 11 December 2026.** F3-IA-002 is corrected. A definitive preparation conflict leaves the authorized Kitchen connection and its presence intact. All six F3-IA-001 temporary recovery paths still pass.

## F3-IA-002 and the correction

The original independent Chrome fixture ran unchanged against the 521-entry V1 candidate. The server rejected an unstarted preparation action with `409 INVALID_PREPARATION_TRANSITION`. The order and authenticated HTTP session remained intact. Chrome sent the disconnect, and Kitchen presence disappeared while Staff stayed Online. The original assertion and its parent failed, giving 5/7, exit 1. Three new deterministic client tests ran against the V1 runtime. Two failed, giving 44/46, exit 1. They exposed both the operation-refusal disconnect and the ambiguity of a definitive room or authority denial. [Red Chrome](evidence/step-4a-f3-remediation-v2/red-conflict-browser.log) · [Red units](evidence/step-4a-f3-remediation-v2/red-unit.log) · [V1 independent finding](STEP_4A_F3_INDEPENDENT_REACCEPTANCE_V1.md)

The server now marks the existing `join_error` event with its originating scope. Existing acknowledgements keep their exact shape. The original error code, status and message remain available. The client reports scoped validation, permission, missing-resource and conflict refusals on the current eligible connection. The server independently closes connections on definitive loss of authority, including an application-level 403. A 403 produced by a business handler is resolved against current session authority so a transaction-time authority loss receives the correct disposition. Recipient authority is resolved inside the existing read-only transaction, and out-of-scope projections stay suppressed. [Error-disposition matrix](evidence/step-4a-f3-remediation-v2/error-disposition.md) · [Shared client](../frontend/src/utils/secureSocket.ts) · [Server boundary](../backend/security-realtime.js)

The unchanged independent conflict fixture passed 7/7, exit 0, on V2. It retained the same Kitchen connection, verified both Staff and Kitchen presence, and checked that the rejected action left the order and authenticated identity, tenant, application, binding and expiry intact. The expanded regression passed 9/9 across Kitchen, Staff, Restaurant Admin and Customer QR. The actual client kept its original Kitchen transport, rejected the invalid action without a write, and committed a valid preparation action once the same order became eligible. The same socket received a subsequent new order. Combined presence remained verified. Authorized Staff, Admin and QR sockets retained their established connections through applicable 400, 403 and 409 refusals. The scope-denied room request added no room. The missed-order reference returned the contract's concealed 403. The deterministic client suite also checked operation-scoped 404. [Combined presence capture](evidence/step-4a-f3-remediation-v2/screenshots/scoped-refusal-browser/combined-presence-after-scoped-refusals.png) [Unchanged green fixture](evidence/step-4a-f3-remediation-v2/green-conflict-browser.log) · [Expanded fixture](evidence/step-4a-f3-remediation-v2/scoped-refusal-browser.log)

## Preservation and regression

The unchanged six-path browser harness and original Admin replacement-continuity assertion passed 12/12. Kitchen and Staff recovered from one-shot handshake 503s in 2.534 and 2.013 seconds, respectively, inside the 26-second limit. Kitchen recovered from 503 during HTTP socket authentication in 2.691 seconds and after server disconnect in 4.777 seconds. Staff room and established-authority recovery took 2.562 and 2.654 seconds. The authoritative observer verified the temporary lack of affected presence and the unaffected application stayed Online. Each recovery reused the original identity, tenant, application, binding and deadline. The controlled-clock run passed 3/3 and verified that both employee connections lose authority and presence at four hours and need fresh authentication. [Recovery log](evidence/step-4a-f3-remediation-v2/recovery-browser.log) · [Expiry evidence](evidence/step-4a-f3-remediation-v2/recovery-expiry.log)

The focused transport tests cover bounded jitter and backoff, retry coordination, definitive failures, stale callbacks, logout, expiry and disposal. The real installed Socket.IO SDK test verifies that the heartbeat-expired interval neither queues nor replays a new mutation. Previously submitted command outcomes remain recoverable through the original scoped paths. The real Socket.IO suite also verified that the server acknowledged a preparation conflict as an operation refusal, kept the same socket for the next valid action, fenced a stale checkout without creating a payment, and disconnected on 403 authority loss in both command middleware and event delivery. Existing cross-tenant and sitting controls were retained. [Socket.IO verification](evidence/step-4a-f3-remediation-v2/socket.log) · [SDK heartbeat](evidence/step-4a-f3-remediation-v2/sdk-heartbeat.log)

The review traced Kitchen, Staff, Customer QR, Admin Notification Bell, Admin Inventory, Admin Home, Admin Staff Management and Admin Orders Management through connection, room acknowledgement, disconnect, reload and snapshot handling. Only shared transport code changed. The production build and browser regressions cover the existing entry points, and Inventory, Calendar, Promotions and Delivery remained disabled.

| Verification | Result | Exit |
| --- | --- | --- |
| Focused frontend transport | 46/46 | 0 |
| Complete frontend unit suite | 86/86 | 0 |
| Unchanged preparation conflict browser fixture | 7/7 | 0 |
| Expanded cross-application refusal Chrome | 9/9 | 0 |
| Six-path recovery Chrome and unchanged Admin continuity | 12/12 | 0 |
| Focused presence Chrome | 9/9 | 0 |
| Five-application production-entry Chrome | 49/49 | 0 |
| Exact Staff and Kitchen expiry | 3/3 | 0 |
| Real Socket.IO SDK heartbeat and mutation buffering | 1/1 | 0 |
| Backend baseline units | 72/72 | 0 |
| Focused guarded Socket.IO | 39/39 | 0 |
| Complete guarded Firestore | 407/407 | 0 |
| Five-entry production build | Five HTML entries and local assets verified | 0 |
| TypeScript baseline | 35 known unused-declaration diagnostics, no additions | 0 |
| Route and event inventory | 136 active registrations, 134 unique, 11 commands, 25 event names | 0 |
| Backend syntax | Passed without application execution | 0 |

The prior independent backend 72/72 and Firestore 406/406 evidence established the baseline. The server change invalidated reuse for affected checks. V2 ran fresh backend units, Socket.IO and the complete guarded Firestore suite, which includes application authentication and continuity, Employee Access, presence, realtime ownership and financial behavior. Where the generated inventory or an unrelated test file changed after a run began, the ledger identifies the differences and the loader checks establish which inputs the run consumed. [Version-specific ledger and input fingerprints](evidence/step-4a-f3-remediation-v2/verification.json)

## Fixture limitations and attempt history

The previous Customer QR notification-dock timeout occurred after the valid event arrived in the browser. The unchanged reacceptance rerun passed all 49 tests. The historical Offline-poll fixture expected a transient outage to remain visible until the ten-second Admin poll. The approved six-path fixture observes the gap using the protected presence API and still requires the final Admin display to be correct. Both original logs and their assertions are preserved. V2's two expanded-browser setup attempts exposed a missing synthetic QR menu category and a fixture assumption of one Admin socket. The final fixture uses a real category and snapshots the original connection instances and counters before testing. The unchanged original green fixture independently requires no Kitchen disconnect or replacement. A sandboxed Vite attempt stopped at a denied directory read. The normal five-entry build passed with approved read access. The first backend-unit run found stale generated line references and passed after regeneration. [First expanded attempt](evidence/step-4a-f3-remediation-v2/scoped-refusal-browser-attempt1.log) · [Second expanded attempt](evidence/step-4a-f3-remediation-v2/scoped-refusal-browser-attempt2.log) [Historical QR timeout](evidence/step-4a-f3-independent-reacceptance-v1/five-app-browser-attempt1.log) · [Historical Offline-poll timeout](evidence/step-4a-f3-independent-reacceptance-v1/original-presence-browser.log)

## Candidate integrity and scope

Intake matched all **521/521** V1 candidate entries at SHA-256 `8c380926beaf7443509adf33288a6dcd59c810a4058f0e6adcb56ddf54073bba`. Six inherited files changed. The runtime changes are limited to `backend/security-realtime.js` and `frontend/src/utils/secureSocket.ts`. The other four are focused backend and frontend tests and the two generated inventory files, which retain the same route, command and event names. All **51/51** protected references matched again at close. At 21:12 IST all twelve guarded ports were clear, with no matching emulator, test runner or Chrome process. [Shutdown evidence](evidence/step-4a-f3-remediation-v2/shutdown.json) [V2 manifest](STEP_4A_F3_REMEDIATION_V2.sha256) · [Closing source fingerprint](evidence/step-4a-f3-remediation-v2/current-source.sha256)

Only disposable guarded fixtures were used. No owner data was accessed or migrated. Step 6A retains Admin device security and the Staff Management and Access Management consolidation. Step 9 retains multi-instance presence and production qualification. Steps 4B and 4C retain the editable KDS timer, seconds and minutes, the default 20-minute Customer QR ETA, synchronization and explicit Ready completion. D05 remains active and D06 remains pending owner and accountant approval.

**Stopped for owner review.** Independent reacceptance and Phase 4B remain gated.

