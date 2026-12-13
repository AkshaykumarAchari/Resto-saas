# Step 4A-F3 Remediation V2 Final Independent Reacceptance

**FAIL | 11 December 2026.** F3-IA-001 passed. F3-IA-002 passed. The error-disposition contract fails the mandatory conservative fallback requirement. The local Step 4A acceptance gate remains open.

## F3-IA-003 — An operation error without a status keeps the Kitchen socket joined

The real server delivered `400 INVALID_INPUT` with `scope: operation` for a rejected same-tenant preparation action in a disposable fixture. The reviewer changed one field at a time on that response between the guarded server and Chrome. In both controls, an absent or unknown scope made Chrome close its Kitchen socket. The authoritative presence API then listed Staff alone. When the reviewer omitted the status and left `scope: operation`, Chrome kept the original Kitchen socket joined. The authoritative API still listed Staff and Kitchen, and Restaurant Admin displayed both. [Focused browser log](evidence/step-4a-f3-independent-reacceptance-v2/malformed-error-browser.log) · [Admin evidence](evidence/step-4a-f3-independent-reacceptance-v2/screenshots/malformed-error-browser/malformed-error-kept-kitchen-online.png)

The client constructs an `ApiError` with the caller's fallback status when the event has no status. The `join_error` path passes 403 as that fallback and then uses the resulting 403 to admit the event to its operation-refusal branch. The `operation` tag alone cannot establish a benign refusal. The same server path can carry a dependency failure whose status calls for recovery. The failure was observed with one handshake, one room acknowledgement, zero client and server disconnects and zero browser command replays. The protected HTTP session preserved its original identity, binding, tenant, application and expiry. The server rejected the command and the order's content and Firestore update time were unchanged. The fixture altered a response in transit, and the result establishes a client fallback defect. It establishes no unauthorized action or cross-tenant access. [Client fallback and classification](../frontend/src/utils/secureSocket.ts#L130) · [Server disposition](../backend/security-realtime.js#L72)

The focus run finished **6/8, exit 1**. The missing-status assertion and its parent failed. The initial attempt stopped at a variable-shadowing error in the reviewer fixture before sending a command. Renaming the local variable preserved all assertions and produced the controls and failing product result. [Initial fixture log](evidence/step-4a-f3-independent-reacceptance-v2/malformed-error-browser-attempt1.log) · [Review fixture](evidence/step-4a-f3-independent-reacceptance-v2/malformed-error-cases.cjs)

## Original findings

**F3-IA-002 — PASS.** The unchanged original conflict fixture passed 7/7 with exit 0. It verified the real 409, unchanged order and session, and continued Staff and Kitchen presence. The expanded browser run passed 9/9 with exit 0. A later legitimate preparation action succeeded on the same original Kitchen socket, and a subsequent authorized new order reached that socket. The run observed one Staff, one Kitchen, one QR and two Admin sockets during the refusal check. Every original connection stayed intact and there were no replacement handshakes. [Original fixture log](evidence/step-4a-f3-independent-reacceptance-v2/original-conflict.log) · [Expanded refusal log](evidence/step-4a-f3-independent-reacceptance-v2/expanded-refusals.log)

**F3-IA-001 — PASS.** The six-path guarded browser suite passed 12/12 with exit 0, including the unchanged Admin replacement-continuity assertion. Recovery times were 2.561 s for the Kitchen handshake, 2.566 s for the Staff handshake, 2.285 s during Kitchen HTTP socket authentication, 4.592 s after a Kitchen server disconnect, 2.140 s after the Staff room failure and 2.568 s after Staff authority revalidation. Both handshake cases met the 26-second limit. The raw denial, temporary authoritative presence gap, uninterrupted presence in the unaffected application, authorized room rejoin, original session identity and deadline, and eventual Admin display were verified without reload or fresh sign-in. The unchanged original Kitchen conflict fixture also verified snapshot synchronization after an ordinary reconnect. [Recovery and original Admin continuity](evidence/step-4a-f3-independent-reacceptance-v2/recovery-browser.log) · [Exact expiry](evidence/step-4a-f3-independent-reacceptance-v2/recovery-expiry.log) · [Real SDK heartbeat](evidence/step-4a-f3-independent-reacceptance-v2/sdk-heartbeat.log)

## Requirement-to-evidence matrix

| Requirement | Independent result and boundary |
| --- | --- |
| Candidate and protected references | Pass at intake and close. 752 candidate entries and 51 protected references matched. |
| A. Authorized operation refusals | Pass. Original and expanded real browser checks covered invalid input, capability and application denial, a concealed missing resource, a preparation conflict and a checkout conflict. No rejected mutation wrote an order or payment. |
| B. Room and sitting authorization | Pass in the expanded browser and focused Socket.IO suites. Invalid room and sitting requests produced no new room acknowledgement or membership. The authorized Staff and Kitchen connections elsewhere remained present. |
| C. Actual authority loss | Fresh real Socket.IO checks passed current application 403 during command verification and recipient delivery, plus 401 revocation and expiry and recipient suppression. The separate real expiry suite passed 3/3 and showed both employee applications lost authority and verified presence at four hours, and recovered only after fresh authentication. The handler's transaction-time 403 recheck was source-reviewed. A separate fault immediately after middleware and before the transaction was outside the runs completed at the failed gate. |
| D. Temporary failures and recipient delivery | Pass for all six required temporary recovery paths, including verified session continuity. Focused units and the SDK test passed coordinated retry and cancellation checks. The fresh Socket.IO run also injected recipient transaction failures for order and notification delivery. It observed projection suppression and the existing quiet close. A separate browser recovery run specifically after a delivery-projection fault was left behind the failed gate. |
| E. Conservative fallback | **Fail.** Missing and unknown scope controls closed Chrome's Kitchen socket. A recognized operation scope with missing status preserved the joined socket through a synthesized 403. |
| Cross-application and financial preservation | Passed within the targeted Kitchen, Staff, Admin and QR checks. The two Admin consumers were verified separately as live connections. The follow-up Kitchen action and subsequent event passed on the original transport. Real Socket.IO tests verified tenant and sitting fencing and unchanged financial state on a checkout conflict. The unchanged real SDK test confirmed that new mutations were neither buffered nor replayed across heartbeat expiry. |
| Paired deployment and contracts | Scope is generated by the server's failure path. Command acknowledgements retain their existing shape. Names and primary payloads are preserved. The reported acceptance evidence applies to paired V2 client and server. Mixed-version deployment was outside this run. |
| Complete affected regression | Stopped at the reproducible fallback blocker under the targeted gate. See the work left open below. |

The handshake still shapes errors separately from established `join_error` events. Middleware separates session verification from room or operation denial. The business-handler 403 branch rechecks current authority, and recipient authority is read within the projection transaction before any emission. Resource-specific failures suppress delivery. Authority and dependency failures use their corresponding disposition, with the existing quiet delivery close behavior where applicable. Existing request code, messages and status for genuine refusals stay intact, and the scope attached to the event comes from server control flow. The directly affected Kitchen, Staff, Customer QR and Admin consumers still use the shared transport. [Backend source](../backend/security-realtime.js) · [Submitted contract matrix](evidence/step-4a-f3-remediation-v2/error-disposition.md) · [Independent Socket.IO log](evidence/step-4a-f3-independent-reacceptance-v2/socket.log)

## Fresh independent verification

| Suite | Result | Exit |
| --- | --- | --- |
| Original Kitchen conflict browser | 7/7 | 0 |
| Expanded Kitchen, Staff, Admin and QR refusals | 9/9 | 0 |
| Malformed-response controls and candidate behavior | 6/8 | 1 |
| Initial malformed-response fixture, before any test command | 4/6 | 1 |
| Six-path recovery and original Admin continuity | 12/12 | 0 |
| Exact employee expiry and fresh sign-in | 3/3 | 0 |
| Focused Socket.IO security and authority | 39/39 | 0 |
| Focused transport units | 46/46 | 0 |
| Real Socket.IO SDK heartbeat | 1/1 | 0 |

The complete frontend unit suite, focused presence and five-application browser suites, backend baseline units, complete Firestore, production build, TypeScript baseline, route inventory and backend syntax remain unverified in this independent run. The developer's passing full Firestore and broad verification logs were reviewed as context. Earlier independent broad backend evidence was superseded by the changed V2 server contract. Earlier developer results supply no independent pass credit. [Independent verification ledger](evidence/step-4a-f3-independent-reacceptance-v2/verification.json) · [Submitted verification ledger](evidence/step-4a-f3-remediation-v2/verification.json)

The historical Offline-poll control can miss a brief fault between ten-second Admin polls. The retained six-path fixture uses the authoritative API for the transient gap and checks the eventual UI. The previous Customer QR notification-dock timeout followed confirmed event delivery. Its historical evidence was preserved, and the broad five-application browser suite was left behind the failed gate in this run. [Historical Offline-poll log](evidence/step-4a-f3-independent-reacceptance-v1/original-presence-browser.log) · [Historical notification-dock log](evidence/step-4a-f3-independent-reacceptance-v1/five-app-browser-attempt1.log)

## Candidate, shutdown, and owner scope

All 752 submitted entries were recomputed. Relative to V1, 515 files are byte-identical, six inherited files changed, 231 were added and none are missing. The reviewed candidate manifest SHA-256 is `27e118730395c18c5a486332efe8e5b685465516f3117ca996669502c4f56d09`. The 521-entry source fingerprint manifest SHA-256 is `79de3f518572978073fb098d06d398e692886bdb540c0c1fc922711829ad845e`. The independently recomputed runtime hashes are `356f1ea9f8f0639aeb7ed970e5077f137a2a74c651388cacd7b672e26eee445f` for the backend boundary and `ca89db631f811e755e7e49b65ab5a409a78d7bd2b69b86af0f408e33f032ac69` for the shared client. [Closing reviewed manifest](evidence/step-4a-f3-independent-reacceptance-v2/reviewed-candidate.sha256) · [Intake](evidence/step-4a-f3-independent-reacceptance-v2/intake.json)

At 21:48 IST all eight guarded ports were clear, with no matching emulator, test-runner, or Playwright Chrome processes. The four owner listener endpoints and their process IDs matched intake. Submitted runtime, tests and evidence remained byte-identical. The review used disposable synthetic data. No owner database migration was executed. [Process and port evidence](evidence/step-4a-f3-independent-reacceptance-v2/shutdown.json)

Step 6A retains Admin device security and consolidated employee management. Step 9 retains multi-instance presence and production qualification. Steps 4B and 4C retain an editable preparation timer with seconds and minutes, the default 20-minute Customer QR ETA, authoritative synchronization and explicit Ready completion. D05 remains active and D06 awaits owner and accountant approval. Inventory, Calendar, Promotions and Delivery remain deferred. [Approved roadmap](../ENGINEERING_ROADMAP.md) · [Decision register](../DECISION_REGISTER.md)

**Stopped for owner review. Phase 4B remains gated.**

