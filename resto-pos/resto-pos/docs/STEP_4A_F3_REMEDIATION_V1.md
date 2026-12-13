# Step 4A-F3 targeted remediation V1

**DEVELOPER PASS · 11 December 2026.** F3-IA-001 concerns recovery from a temporary Socket.IO authorization failure. This report records developer verification. Independent reacceptance remains a separate gate.

## Baseline and source changes

All 413 entries matched the closing F3 candidate manifest before changes. Its SHA-256 is `9f587ff5dc987ecbcac8ffbf5b7a0300d2059fa4e52fb20c0a7ee5515b1c29cf`. All 51 protected references matched at intake and at close. Fingerprint differences are limited to the shared socket client, its focused transport test, and one generated Markdown inventory row recording the shared client as a subscriber to the existing room-join acknowledgement. The machine-readable route inventory and event registrations retain their submitted bytes. [Intake verification](evidence/step-4a-f3-remediation-v1/intake.json) · [Independent finding](STEP_4A_F3_INDEPENDENT_ACCEPTANCE.md)

- [Shared socket transport](../frontend/src/utils/secureSocket.ts) coordinates temporary recovery for the existing consumers. It applies the same session verification on every connection attempt, joins through existing page handlers and preserves WebSocket-only transport, destination, cookies, application and guest selectors, and current CSRF. The server, presence registry and polling, business modules and consumers retain their submitted bytes.
- [Transport unit tests](../frontend/test/security-transport.test.cjs) exercise temporary and definitive errors, jitter bounds and retry coordination, expiry and cancellation, session replacement and stale completions, and mutation buffering. The existing CSRF assertion rotates CSRF in the same synthetic session and advances the deterministic clock before asserting reconnection.
- The new guarded browser fixture runs the original Admin replacement continuity assertion and the employee fixtures without altering the historical reviewer scripts or original application test files. [Guarded browser fixture](evidence/step-4a-f3-remediation-v1/recovery-cases.cjs)

## Recovery contract

A socket is pinned to the original binding, application, canonical user and restaurant, Staff or Admin profile, guest sitting when applicable, and the original absolute expiration. Each attempt refreshes session authority and CSRF through `refreshSession`. It checks the current binding, identity and deadline before starting and again before handling an asynchronous completion. Logout, replacement, expiry and disposal cancel recovery. A stale completion cannot stop the replacement or clear its session.

| Condition | Behavior |
| --- | --- |
| Ordinary network interruption, HTTP verification failure with 502/503/504, or equivalent structured Socket.IO failure | One coordinated retry re-verifies the original session. The same policy covers authentication callbacks, server-initiated disconnects and temporary failures while joining a room or revalidating an established socket. |
| Definitive 401 | End recovery and invalidate only the original current session. |
| Definitive permission, scope, validation or malformed-session failure | Report the denial and avoid automatic retry. A denied operation on an already authorized joined socket preserves its other existing permissions. |
| Verified room join | Reset the backoff when the server confirms the room join. Existing consumers retain their authorized rejoin and authoritative snapshot handlers. |

Socket.IO Manager reconnect and send retries are disabled for these sockets. A consumer keeps one Socket.IO instance, one connection attempt and at most one pending timer. The nominal retry delay starts at two seconds with jitter from 1.6 to 2.4 seconds, doubles after consecutive failures, and is capped at 30 seconds. At the cap it jitters between 24 and 30 seconds. A retry cannot start at or after the original deadline. Online events cannot bypass a pending timer. Socket emissions cannot queue new operations for a future connection, including when the SDK has detected heartbeat expiry before updating its public connected flag. The established recovery paths for already-submitted command outcomes remain in the existing business transport.

## Red before change

The original independent browser fixture reproduced a real server 503 in the Kitchen handshake against the unchanged transport hash. Its HTTP session and Active account persisted, the directory showed Offline, and the WebSocket made no retry over the 26-second observation window. Reload restored presence with the original deadline. The red suite recorded 7/9 with exit code 1, as the mandatory assertion and its parent recorded the failure. The transport red unit run recorded 32/42 with exit code 1 and failed all three target 503 paths. [Original-fault replay](evidence/step-4a-f3-remediation-v1/red-browser.log) · [Red focused unit tests](evidence/step-4a-f3-remediation-v1/red-unit.log)

## Green recovery evidence

Each real guarded fault produced a 503 and left the unaffected Staff or Kitchen socket online. The Admin presence API confirmed that only the other authorized application was present before retry. The affected application retained its original binding, user, staff document, tenant, and expiry throughout. The same socket recovered and rejoined without manual reload or fresh login. The resulting combined status reached the Admin directory within the 26-second window. [Guarded recovery and continuity log](evidence/step-4a-f3-remediation-v1/recovery-browser.log)

The green fixture observes the authoritative response and presence API before allowing the second handshake to proceed. This preserves the original session and account assertions without requiring the ten-second Admin poll to paint a brief Offline state. The other application stays connected throughout these cases. The 26-second window starts when the temporary failure is observed.

| Guarded case | Authorized presence recovered after error |
| --- | ---: |
| kitchen handshake | 2.370 s |
| staff-dashboard handshake | 2.606 s |
| kitchen auth-http | 2.446 s |
| kitchen server-http | 4.172 s |
| staff-dashboard room | 2.638 s |
| staff-dashboard revalidation | 2.315 s |

[kitchen-handshake-recovered](evidence/step-4a-f3-remediation-v1/kitchen-handshake-recovered.png) · [staff-dashboard-handshake-recovered](evidence/step-4a-f3-remediation-v1/staff-dashboard-handshake-recovered.png) · [kitchen-auth-http-recovered](evidence/step-4a-f3-remediation-v1/kitchen-auth-http-recovered.png) · [kitchen-server-http-recovered](evidence/step-4a-f3-remediation-v1/kitchen-server-http-recovered.png) · [staff-dashboard-room-recovered](evidence/step-4a-f3-remediation-v1/staff-dashboard-room-recovered.png) · [staff-dashboard-revalidation-recovered](evidence/step-4a-f3-remediation-v1/staff-dashboard-revalidation-recovered.png)

## Regression verification

| Check | Result | Exit |
| --- | --- | ---: |
| [Focused frontend transport tests](../docs/evidence/step-4a-f3-remediation-v1/green-unit.log) | 43/43 | 0 |
| [Complete frontend unit suite](../docs/evidence/step-4a-f3-remediation-v1/frontend.log) | 83/83 | 0 |
| [TypeScript baseline](../docs/evidence/step-4a-f3-remediation-v1/types.log) | 35 existing diagnostics, none added | 0 |
| [Five-entry production build](../docs/evidence/step-4a-f3-remediation-v1/build.log) | Five entries verified | 0 |
| [Route and event inventory](../docs/evidence/step-4a-f3-remediation-v1/inventory.log) | 136 registrations, 134 unique | 0 |
| [Five-application Chrome](../docs/evidence/step-4a-f3-remediation-v1/five-app-browser.log) | 49/49 | 0 |
| [Focused presence Chrome](../docs/evidence/step-4a-f3-remediation-v1/presence-browser.log) | 9/9 | 0 |
| [Guarded recovery Chrome and original Admin continuity](../docs/evidence/step-4a-f3-remediation-v1/recovery-browser.log) | 12/12 | 0 |
| [Exact Staff and Kitchen expiry](../docs/evidence/step-4a-f3-remediation-v1/recovery-expiry.log) | 3/3 | 0 |
| [Application authentication and continuity](../docs/evidence/step-4a-f3-remediation-v1/auth.log) | 9/9 | 0 |
| [Employee Access](../docs/evidence/step-4a-f3-remediation-v1/access.log) | 7/7 | 0 |
| [Socket.IO security](../docs/evidence/step-4a-f3-remediation-v1/socket.log) | 38/38 | 0 |

The prior independent F3 backend unit run (72/72) and complete Firestore run (406/406) retain valid evidence for the unchanged backend behavior. Their input manifests differ only in the frontend socket implementation, its frontend test, and the generated Markdown inventory. The explicit Node backend suites do not compile or load those inputs and read the unchanged machine-readable route inventory. Fresh backend authentication, Employee Access and Socket.IO runs verify the shared server contract, and the fresh browser suites consume the updated transport. The original independent Admin replacement assertion was executed again within the guarded recovery run. The fresh exact expiry run exercised both employee applications one millisecond before the deadline and at the deadline, when the API, existing commands and reconnect were denied and presence was removed. Fresh authentication restored both scopes. [Verification ledger, commands and input fingerprints](evidence/step-4a-f3-remediation-v1/verification.json)

## Manual verification in the disposable environment

Use a fresh PowerShell session from the repository root and verify that ports 28085, 29150, 24400 and 24500 are free. Run the guarded browser fixture using its loopback test project. It creates its own synthetic Admin and employee records and prints recovery timings and the temporary screenshot directory.

```powershell
$env:FIRESTORE_EMULATOR_HOST = '127.0.0.1:28085'
node docs/evidence/step-4a-f3-remediation-v1/recovery-browser.cjs
```

Check that both applications recover within 26 seconds after their one-shot failures, the original binding and expiry are preserved, and Staff Directory again shows Staff and Kitchen online. The separate transport tests cover repeated outages and cancellation at the original deadline.

## Limits and handoff

Recovery can continue only until the original deadline or a definitive denial. The timing measurements describe the guarded test runs. Presence remains single-instance. Step 6A device security and Admin module consolidation, Step 9 shared presence, and the 4B/4C timer requirements retain their existing scope. [Owner-approved roadmap](../ENGINEERING_ROADMAP.md)

Guarded Chrome and both disposable emulator lanes shut down. No review processes or listeners remained. Owner data was neither accessed nor migrated.

**STOP FOR OWNER REVIEW.** Independent reacceptance and Phase 4B remain gated.

