# Step 4A-F3 Remediation V1 Independent Reacceptance

**Verdict: FAIL | 11 December 2026.** F3-IA-001 passed reacceptance. A separate regression, F3-IA-002, causes a valid Kitchen connection to close after a definitive preparation conflict. The acceptance gate remains open.

## Candidate integrity

All **521/521** submitted entries and **51/51** protected references matched at intake and close. Relative to the closing 413-entry F3 candidate, 410 entries are byte-identical, three changed, 108 were added and zero are missing. The three changed files are `frontend/src/utils/secureSocket.ts`, `frontend/test/security-transport.test.cjs` and `P0_ROUTE_EVENT_INVENTORY.md`. The Markdown inventory records an existing room acknowledgement subscription. The machine-readable inventory is unchanged.

The submitted and independently reviewed manifest SHA-256 is `8c380926beaf7443509adf33288a6dcd59c810a4058f0e6adcb56ddf54073bba`. The closing F3 comparison manifest SHA-256 is `9f587ff5dc987ecbcac8ffbf5b7a0300d2059fa4e52fb20c0a7ee5515b1c29cf`. The protected reference manifest SHA-256 is `bb1faf5101a261a9efc2a9644b645ee1d08f7547684b194fd13f9dc90dc2df42`. [Reviewed manifest](evidence/step-4a-f3-independent-reacceptance-v1/reviewed-candidate.sha256) · [Intake checkpoint](evidence/step-4a-f3-independent-reacceptance-v1/intake.json) · [Verification ledger](evidence/step-4a-f3-independent-reacceptance-v1/verification.json)

## F3-IA-002 — A denied preparation action disconnects an authorized Kitchen socket

**Blocking regression in existing denial and presence behavior.** The separate Kitchen browser first recovered from an ordinary connection close and requested the protected order snapshot after rejoining its authorized room. The synthetic employee then submitted the existing same-tenant preparation event for an order whose preparation had not started. The real server returned `409 INVALID_PREPARATION_TRANSITION` and kept the connection open. The Firestore order was unchanged. Kitchen's protected session endpoint still returned 200 with the same identity, binding, canonical tenant, application and deadline.

Chrome sent its own Socket.IO disconnect frame after receiving the refusal. The authoritative roster thereafter contained only the unaffected Staff connection. Restaurant Admin displayed **Online — Staff** and Kitchen made no new connection before the test finished. The preservation assertion expected zero client disconnects and observed one. The supplemental suite finished 5/7, exit 1, with the failed assertion also failing its parent. [Browser log](evidence/step-4a-f3-independent-reacceptance-v1/command-conflict-browser.log) · [Staff Directory capture](evidence/step-4a-f3-independent-reacceptance-v1/screenshots/command-conflict-browser/authorized-command-conflict-kitchen-offline.png)

The client treats an established socket's `join_error` as a command refusal only for 400 and 403. A 409 reaches the definitive failure branch, which permanently stops that socket instance. The server's denial path disconnects for 401 or 5xx. The unchanged backend tests exercise the same preparation conflict and continue using the same socket for a valid preparation action after the order starts. [Client classification](../frontend/src/utils/secureSocket.ts#L150) · [Server denial](../backend/security-realtime.js#L71) · [Established Socket.IO transition contract](../backend/test/socket-security.test.cjs#L176)

## F3-IA-001 — Temporary authority recovery passed

| Application | Real fault | Time to autonomous verified recovery |
|---|---|---:|
| Kitchen | Structured handshake 503 | 2.531 s |
| Staff | Structured handshake 503 | 2.590 s |
| Kitchen | HTTP verification 503 during socket authentication | 2.428 s |
| Kitchen | HTTP verification 503 after server disconnect | 3.652 s |
| Staff | Temporary room-join denial | 2.794 s |
| Staff | Established-socket authority revalidation failure | 1.994 s |

Each case observed genuine server refusal, no verified presence for the affected connection during the fault, continued presence for the unaffected application and an authorized room rejoin. The original identity, binding, tenant, application and absolute expiration remained unchanged. Current Admin presence returned to both applications, without a reload or fresh sign-in. Both one-shot handshakes recovered within the historical 26-second window. The independent fixture briefly held the next handshake so the reviewer could observe the missing application directly in the authorized presence API. It required eventual correct Admin UI output. This preserves the original authority assertions despite the ten-second UI poll. The original evidence remains intact. [Recovery log](evidence/step-4a-f3-independent-reacceptance-v1/recovery-browser.log) · [Kitchen capture](evidence/step-4a-f3-independent-reacceptance-v1/screenshots/recovery-browser/kitchen-handshake-recovered.png) · [Staff capture](evidence/step-4a-f3-independent-reacceptance-v1/screenshots/recovery-browser/staff-dashboard-handshake-recovered.png) · [Original independent finding](STEP_4A_F3_INDEPENDENT_ACCEPTANCE.md)

## Recovery and preservation matrix

| Original remediation class | Independent result |
|---|---|
| 1. One-shot structured Socket.IO 503 | Pass in Kitchen and Staff Chrome |
| 2. HTTP 503 while authenticating the socket | Pass in Kitchen Chrome and focused units |
| 3. HTTP 503 after server-initiated disconnection | Pass in Kitchen Chrome and focused units |
| 4. Temporary room-join and established authority failure | Both pass in Staff Chrome and focused units. Definitive business refusal fails separately under F3-IA-002. |
| 5. Consecutive temporary failures | Pass. Deterministic suite recovers after repeated errors and resets after authorized join. |
| 6. Prolonged outage and bounded frequency | Pass. Deterministic backoff covers 2, 4, 8, 16 and 27 seconds at midpoint jitter. Source bounds are 1.6–2.4 seconds initially and 24–30 seconds at the cap. |
| 7. Ordinary network disconnect and reconnect | Pass in focused Chrome. Kitchen rejoined and requested its protected snapshot. |
| 8. Online events during pending retry | Pass in deterministic units and the installed Socket.IO SDK test. Current transport disables Manager reconnect and send retries. |
| 9. Logout while a retry is pending | Pass in deterministic units. Normal scoped logout also passed in Chrome. |
| 10. Replacement during pending authentication | Pass in deterministic and original guarded Admin continuity checks. |
| 11. Stale asynchronous failure after replacement | Pass in deterministic units with deferred requests and attempt fencing. |
| 12. Disposal with pending timer or authentication | Pass in deterministic units. |
| 13. Definitive 401 and 403 | Pass for 401 invalidation and explicit 403 denial. The adjacent 409 case fails established-socket preservation. |
| 14. Exact four-hour deadline during outage | Pass with controlled client and real backend clocks. Retry cancels at the original deadline. Both existing sockets lose authority and presence at the exact deadline. |
| 15. Fresh sign-in after expiry | Pass for both employee applications in the guarded expiry test. |
| 16. Tenant, application and guest-sitting isolation | Focused client checks and fingerprint-validated backend policy cases passed. The original independent Admin continuity assertion passed again. |
| 17. New unauthorized command replay | Pass in focused units and the real SDK heartbeat test. Neither an emit nor a protected command was buffered before the connection closed. Existing recovery for previously submitted outcomes remains exercised separately. |

The source review traced all eight transport consumers. Kitchen synchronizes after its room acknowledgement, Staff and Customer QR restore authorized state through their existing reconnect handlers, and the Admin consumers use their existing room subscriptions and fetches. The recovered Kitchen snapshot and the original Admin replacement assertion were repeated in Chrome. Guest-sitting selectors, destination validation, current CSRF, server room checks and financial command-outcome recovery were covered by focused tests, the applicable browser cases and the unchanged backend suites. Presence remains informational. Account activation, verified Offline and unavailable presence retain separate meanings. [Focused transport log](evidence/step-4a-f3-independent-reacceptance-v1/transport.log) · [SDK heartbeat log](evidence/step-4a-f3-independent-reacceptance-v1/sdk-heartbeat.log) · [Expiry and split deployment log](evidence/step-4a-f3-independent-reacceptance-v1/recovery-expiry.log)

## Fresh and reused verification

| Suite | Result | Exit |
|---|---:|---:|
| Focused frontend transport | 43/43 | 0 |
| Complete frontend units | 83/83 | 0 |
| Six temporary failure paths and original Admin continuity in guarded Chrome | 12/12 | 0 |
| Focused presence Chrome | 9/9 | 0 |
| Exact Staff and Kitchen expiry and split deployment, guarded Firestore | 3/3 | 0 |
| Real Socket.IO SDK heartbeat and socket recovery | 1/1 | 0 |
| Established Kitchen connection and preparation conflict Chrome | 5/7 | 1 |
| Five-application production-entry Chrome, first run | 14/16 | 1 |
| Five-application production-entry Chrome, rerun | 49/49 | 0 |
| Original full independent browser assertions, unchanged fixture | 7/9, historical Offline observation timed out | 1 |
| Five-entry production build | 5 HTML entries and local asset links verified | 0 |
| TypeScript baseline | 35 existing unused-declaration diagnostics, no additions | 0 |
| Route and event inventory | 136 active registrations, 134 unique, 13 dormant, 11 commands, 25 event names | 0 |
| Reused independent F3 backend units | 72/72 | 0 |
| Reused independent F3 complete Firestore suite | 406/406 | 0 |

The first supplemental preparation-conflict fixture stopped before testing any command. It treated the expected initial `reconnecting` response as an error. The corrected independent fixture waits for verified presence before exercising the command and preserves the expected business result. The first five-application run proved the cooked-item event reached Customer QR. Its visual assertion then timed out while the auto-collapsing notification dock held the exact message hidden. The unchanged production-entry browser suite passed all 49 assertions on rerun, including the cooked-item display, ordering and payment recovery, kitchen lifecycle and all five stale-session checks. The first-run notification failure did not recur. [First conflict fixture](evidence/step-4a-f3-independent-reacceptance-v1/command-conflict-browser-attempt1.log) · [First five-app attempt](evidence/step-4a-f3-independent-reacceptance-v1/five-app-browser-attempt1.log) · [Rerun](evidence/step-4a-f3-independent-reacceptance-v1/five-app-browser.log)

The unchanged historical browser suite reran the original Admin replacement assertion, canonical employee mapping with duplicate and incorrect historical IDs, and the out-of-order presence poll assertion. All three passed. The old 503 check confirmed the one-shot 503 before it timed out waiting for the ten-second Admin poll to display Offline. That observation depended on the fault persisting through a poll. The separate guard kept the next handshake pending just long enough to verify the authoritative gap, then verified recovery and eventual UI state. This is a timing limitation of the historical fixture. [Unchanged historical browser log](evidence/step-4a-f3-independent-reacceptance-v1/original-presence-browser.log) · [Historical identity capture](evidence/step-4a-f3-independent-reacceptance-v1/screenshots/original-presence-browser/canonical-mapping.png) · [Stale poll capture](evidence/step-4a-f3-independent-reacceptance-v1/screenshots/original-presence-browser/stale-response-discarded.png)

The red-stage list contains all 42 focused test names in the final 43. The added case covers a rejected network authentication attempt followed by recovery and a stale 401 from an older attempt. The current full frontend suite also retains every one of the prior 71 independent test names. Existing reconnect assertions still require current CSRF, the same authenticated binding, and denial without anonymous fallback. The deterministic fixture advances time to the scheduled retry. The historical red log is submitted developer evidence and establishes the recorded assertions and outcomes. The 43/43 result is from fresh independent execution. [Red log](evidence/step-4a-f3-remediation-v1/red-unit.log) · [Fresh focused test log](evidence/step-4a-f3-independent-reacceptance-v1/transport.log)

For each reused backend suite I recomputed the original log and 166-entry input ledger hashes. Exactly 163 paths still matched. The three differing paths are the frontend transport, its frontend test and the Markdown inventory. The explicit Node backend runner loads its unchanged tests and backend code, including the machine-readable inventory, through the unchanged package, guard, rules and configuration inputs. These suites cover authentication, employee access, Socket.IO authorization, tenant checks, presence and historical operational and financial behavior. The changed transport and browser-dependent checks were exercised separately. [Prior independent ledger](evidence/step-4a-f3-independent-acceptance/verification.json) · [Backend suite selection](../backend/scripts/run-tests.cjs) · [Current ledger](evidence/step-4a-f3-independent-reacceptance-v1/verification.json)

## Scope and shutdown

At 20:30 IST, both sets of guarded listener ports were clear. The process check found no matching emulator, test runner or Playwright Chrome process. [Shutdown evidence](evidence/step-4a-f3-independent-reacceptance-v1/shutdown.json) Runtime source, submitted tests, historical evidence and owner data were preserved. **No owner database migration was executed.**

- **Step 6A** retains the approved Admin device authentication, management, revocation and recovery. It also retains consolidation of Staff Management and Access Management with onboarding, profiles, identifiers, department permissions, account controls, password recovery, assignments, logs and existing security boundaries. Account activation and live presence remain distinct when reviewing status presentation.
- **Step 9** retains multi-instance presence support and production deployment qualification. Verified presence is presently single-instance. Separate read and realtime instances returned unavailable in the guarded test.
- **Steps 4B and 4C** retain the editable KDS preparation timer with seconds and minutes, a default customer-facing ETA of 20 minutes, Customer QR synchronization and explicit authorized Ready completion. Timer expiry leaves preparation status unchanged.
- **Inventory Management, Calendar, Promotions and Delivery Integrations** remain preserved and disabled pending separately authorized development and security review.

**Stopped for owner review.**

