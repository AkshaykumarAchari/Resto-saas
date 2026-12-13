# Step 4A-F3 Remediation V3 Final Independent Reacceptance

**PASS — STEP 4A-F3 FINAL INDEPENDENT REACCEPTANCE V3 | 12 December 2026.**

**LOCAL STEP 4A ACCEPTANCE GATE SATISFIED — READY FOR OWNER-AUTHORIZED PHASE 4B.**

## Candidate integrity

The independent intake and closing checks recomputed all **882/882** submitted entries and **51/51** protected references. Of 752 inherited V2 entries, 750 match byte for byte and two changed. V3 added 130 documentation and evidence entries. All inherited entries are present. The two changes are `frontend/src/utils/secureSocket.ts` and its focused test. The original V2 transport assertions are byte-identical before the appended tests. [Intake checkpoint](evidence/step-4a-f3-independent-reacceptance-v3/intake.json) · [Reviewed candidate manifest](evidence/step-4a-f3-independent-reacceptance-v3/reviewed-candidate.sha256)

| Reviewed artifact | SHA-256 |
| --- | --- |
| V3 candidate manifest | `cf501b1fee610f577e5e68a5e9bc4bbcdd8d8ce057dfeb2c7b651cbaaeae9b6d` |
| Closing source fingerprint manifest | `9e10ebbaa8879e0d61a72d59c5903d457648513ae0bb5a8208860a5bfceed503` |
| Frontend realtime transport | `86dc97bfeec66f9a4b2aba19a3c0d6d54f668422560eda0f1d555c8e1e9081b3` |
| Focused frontend transport tests | `626a674065819c471f292c6c84ef767607c48b2463e69667f525dc4f3934f2a1` |
| Backend realtime boundary | `356f1ea9f8f0639aeb7ed970e5077f137a2a74c651388cacd7b672e26eee445f` |

## F3-IA-003 — PASS

The unchanged independent browser fixture passed 8/8 with exit 0. The missing-status operation response caused one Kitchen client disconnect and no server disconnect. The affected socket had one handshake and one room acknowledgement. No command replay, replacement handshake or order mutation occurred. The protected HTTP session retained the original identity, tenant, application, binding and deadline. The authoritative roster kept Staff verified and removed Kitchen. The missing-scope and unknown-scope controls passed. [Fresh malformed-response log](evidence/step-4a-f3-independent-reacceptance-v3/malformed-browser.log) · [V2 independent failure](STEP_4A_F3_INDEPENDENT_REACCEPTANCE_V2.md)

Source review traced `rejection()`, `invalidResponse()`, `temporary()`, `fail()`, both error listeners and the disconnect and send paths. The parser requires the original response status to be an integer from 400 to 599. It validates the supplied established scope and rejects malformed classification fields before display normalization. A fallback message or code cannot turn an incomplete reply into an operation refusal. An invalid frame is terminal for the affected transport and cannot invalidate the valid HTTP session. The unchanged server convention still distinguishes handshake data and scoped established errors. [Frontend classification and retry path](../frontend/src/utils/secureSocket.ts) · [Server producer](../backend/security-realtime.js) · [Submitted disposition matrix](evidence/step-4a-f3-remediation-v3/error-disposition.md)

## F3-IA-002 — PASS

The unchanged preparation-conflict fixture and expanded refusal fixture verified zero disconnects, replacement handshakes or unnecessary retries for the valid 409. The order and HTTP authority remained intact, as did verified Staff and Kitchen presence. A later legitimate preparation action succeeded on the same Kitchen connection, and a new authorized order reached that connection. The cross-application check tracked each original connection, including both Admin sockets, and verified Staff, Admin and QR operation refusals, room and sitting isolation, and unchanged order and payment state. [Original conflict](evidence/step-4a-f3-independent-reacceptance-v3/original-conflict.log) · [Expanded refusals](evidence/step-4a-f3-independent-reacceptance-v3/expanded-refusals.log) · [Combined presence capture](evidence/step-4a-f3-independent-reacceptance-v3/screenshots/expanded-refusals/combined-presence-after-scoped-refusals.png)

## F3-IA-001 — PASS

The existing six-path fixture included the original Admin replacement-continuity assertion. It verified the raw failure, authoritative presence gap, undisturbed presence in the other application, authorized room rejoin and eventual Admin display without manual reload or fresh sign-in. The original identity, tenant, application, binding and absolute deadline were retained. The unchanged conflict fixture separately verified authoritative order synchronization after ordinary reconnect. [Recovery and Admin continuity](evidence/step-4a-f3-independent-reacceptance-v3/recovery-browser.log) · [Original conflict synchronization](evidence/step-4a-f3-independent-reacceptance-v3/original-conflict.log)

| Temporary failure | Time to recovery |
| --- | ---: |
| Kitchen Socket.IO handshake | 2.421 s |
| Staff Socket.IO handshake | 2.123 s |
| Kitchen HTTP verification during socket authentication | 2.270 s |
| Kitchen HTTP verification after server disconnect | 4.875 s |
| Staff room authorization | 2.300 s |
| Staff established authority revalidation | 2.153 s |

Both original one-shot handshake cases recovered within the required 26 seconds. The exact expiry check verified authority and presence loss at the four-hour boundary and successful fresh authentication. The real SDK heartbeat test verified that the client rejects new commands during the heartbeat-expired interval, leaves its send buffer empty and reconnects once without replay. [Exact expiry](evidence/step-4a-f3-independent-reacceptance-v3/recovery-expiry.log) · [SDK heartbeat](evidence/step-4a-f3-independent-reacceptance-v3/sdk-heartbeat.log)

## Final requirement-to-evidence matrix

| Requirement | Independent result and evidence |
| --- | --- |
| Submitted candidate and protected references | PASS. Recomputed intake and closing bytes, reviewed both runtime fingerprints and verified the original test prefix. |
| F3-IA-003 malformed response and display fallback | PASS. Unchanged Chrome fixture and table-driven transport cases check missing, null, string, boolean, fractional, zero and out-of-range status, malformed envelopes and success markers, and invalid display fields. |
| Documented handshake and scope behavior | PASS. Structured handshake errors require no established scope. Absent handshake data retries through re-verification. Malformed structured data is terminal. A numeric unscoped temporary error can re-verify, a well-formed legacy 401 invalidates its matching session and unknown or incorrectly typed established scope is terminal without clearing the valid HTTP session. |
| F3-IA-002 supported refusals and room authorization | PASS. The four supported operation statuses preserve an eligible live connection. Established room and authority denials, tenant, role and sitting checks, continued command and delivery behavior and rejected financial operations were verified in the focused browser and backend coverage. |
| F3-IA-001 recovery and identity fencing | PASS. All six guarded cases, original Admin continuity, bounded retry, stale responses, explicit logout, ordinary reconnect, original expiry and heartbeat replay protection. |
| Shared realtime security and preservation | PASS. Source review and the independent runs covered authoritative session and room verification, absence of fabricated presence, one fenced retry, no unauthorized mutation buffering or automatic replay, and original scoped error acknowledgements. Presence remains informational. |
| Remaining independent backend regression | PASS. Fresh baseline units, syntax and complete guarded Firestore, including authentication, Employee Access, tenant and session isolation, Socket.IO authority, payment and write integrity, and historical behavior. |
| Remaining independent frontend regression | PASS. Complete frontend units, focused presence, five production browser entries, production build, TypeScript debt baseline and generated route inventory. |
| Closed guarded environment and owner state | PASS. Reviewer test ports and processes were clear at close, and owner listener endpoints and PIDs matched intake. |

## Fresh independent execution

| Suite | Result | Exit |
| --- | --- | --- |
| Original malformed-response browser | 8/8 | 0 |
| Original Kitchen conflict browser | 7/7 | 0 |
| Expanded cross-application refusals | 9/9 | 0 |
| Six-path recovery and original Admin continuity | 12/12 | 0 |
| Exact four-hour employee expiry | 3/3 | 0 |
| Real SDK heartbeat | 1/1 | 0 |
| Focused transport matrix and regressions | 83/83 | 0 |
| Complete frontend unit suite | 123/123 | 0 |
| Focused presence browser | 9/9 | 0 |
| Five-application production-entry browser | 49/49 | 0 |
| Backend baseline units | 72/72 | 0 |
| Complete guarded Firestore | 407/407 | 0 |
| Five-entry production build | Five HTML entries and local asset references verified | 0 |
| TypeScript baseline | 35 existing unused-declaration diagnostics, no additions | 0 |
| Route and event inventory | 136 active registrations, 134 unique, 11 commands, 25 event names | 0 |
| Backend syntax | Pass without application execution | 0 |

Fresh checks used **Node v26.13.1** under the submitted package locks and existing project guards. The extracted archive's Node 22 checks are supplemental context. The four module-loading errors in the original Node 22 full frontend attempt were environment-specific. Fresh execution on the supported local version supplies the results above. [Independent verification ledger, commands and input hashes](evidence/step-4a-f3-independent-reacceptance-v3/verification.json)

The V2 independent Socket.IO **39/39, exit 0** result was retained for the unchanged backend mode. Its original command checkpoint, log and input manifest hashes match. Of 166 recorded paths, 164 match. The other two paths are the frontend wrapper and its test, both excluded from the dedicated Node backend test. The independent full run also exercised the same Socket.IO test in its complete integration set. V3 developer evidence served as context. [Independent Socket.IO reuse proof](evidence/step-4a-f3-independent-reacceptance-v3/reused-socket.json) · [Backend suite selection](../backend/scripts/run-tests.cjs)

## Limitations, shutdown and owner scope

The older notification-dock timeout followed confirmed event delivery. The same Customer QR delivery and visibility assertion passed in the fresh five-application run without a retry. The historical Offline polling limitation is retained. The six-path test observes short gaps through the authoritative presence API and requires the correct eventual Admin display. Deployment verification applies to the reviewed frontend and its paired backend protocol. Presence remains single-instance locally. [Historical QR notification-dock log](evidence/step-4a-f3-independent-reacceptance-v1/five-app-browser-attempt1.log) · [Historical Offline-poll log](evidence/step-4a-f3-independent-reacceptance-v1/original-presence-browser.log)

At 10:31 IST all twelve guarded ports were clear. The process check found no remaining reviewer emulator, test runner or Playwright Chrome process. The four existing owner listeners and their PIDs matched intake. Runtime source, submitted tests and historical evidence matched the submitted hashes at close. All writes were confined to disposable synthetic fixtures. No owner database migration was executed. [Guarded shutdown](evidence/step-4a-f3-independent-reacceptance-v3/shutdown.json)

Step 6A retains Admin device security and consolidation of Staff Management and Access Management. Step 9 retains shared multi-instance presence and production deployment qualification. Steps 4B and 4C retain the editable preparation timer, seconds and minutes, the default Customer QR ETA of 20 minutes, authoritative synchronization and explicit authorized Ready completion. Timer expiry leaves preparation status unchanged. D05 remains active. D06 awaits owner and accountant approval. Inventory, Calendar, Promotions and Delivery retain their approved deferral. [Approved roadmap](../ENGINEERING_ROADMAP.md) · [Owner decisions](../DECISION_REGISTER.md)

**STOPPED FOR OWNER REVIEW.**

