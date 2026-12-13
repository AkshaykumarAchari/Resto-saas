
# Step 4A-F2 Increment 1 employee presence implementation

**Developer verification PASS · 11 December 2026.** Guarded unit, integration and browser checks passed, including employee presence, current session authority and the five-application regressions.

## Scope and accepted baseline

All 347 accepted Step 4A-F1 Remediation V2 manifest entries and all 51 protected references matched before implementation. The unchanged browser fixture then reproduced the original behavior. Kitchen authentication succeeded for the synthetic employee while the persisted legacy flag was `isActive=false`. The original browser suite and the new result both preserve that record. The baseline run used the saved F1 fixture and returned 6/6 with exit 0. The pass count describes the successful reproduction. [Accepted review](STEP_4A_F1_INDEPENDENT_REACCEPTANCE_V2.md) · [Baseline integrity](evidence/step-4a-f2-employee-presence/runs/baseline-integrity.json) · [Baseline browser log](evidence/step-4a-f2-employee-presence/runs/baseline.log)

Individual employee email/password authentication remains in scope. The owner removed individual PINs, shared department credentials and mandatory Staff/Kitchen device authorization from planned work. Restaurant Admin device authorization and secure recovery remain planned for the next 4A-F2 increment. [Scope decisions](../DECISION_REGISTER.md#owner-approved-4a-f2-increment-1--11-december-2026)

## API and realtime contract

`GET /api/staff-presence/:restId` uses the existing protected-route guard, Admin application selector, current `staff.read` capability and same-tenant path check. It returns HTTP 200 and `Cache-Control: no-store` for an authorized read.

| Status | Payload and Staff Directory behavior |
| --- | --- |
| `verified` | `online` has one row per online employee, with canonical `staffId` and an ordered list of `staff-dashboard` and/or `kitchen`. The Admin directory displays **Online — Staff**, **Online — Kitchen** or **Online — Staff & Kitchen**. A roster entry absent from a verified snapshot displays **Offline**. |
| `reconnecting` | `online: []`. The UI displays **Checking presence…** during startup and as it restores a connection. |
| `unavailable` | `online: []`. The UI displays **Presence unavailable** if the deployment scope is unverified, a live socket's authority is stale, or transport/request failure prevents a fresh read. |

There are no new client Socket.IO commands or events. The secure handshake and authorized `join_restaurant` establish presence, `leave_restaurant` and transport disconnect remove only their own connection, and the existing 15-second idle authentication recheck renews the server's evidence of authority. Staff Directory retains the existing `staff_updated` and `layout_updated` roster flows. Its new status read runs every ten seconds while the directory is visible, refreshes on reconnect and tab visibility, and aborts after five seconds. It uses only the compact endpoint for presence changes. [Presence registry](../backend/employee-presence.js) · [Realtime lifecycle](../backend/security-realtime.js) · [Directory client](../frontend/src/pages/admin/sub-pages/StaffManagement/useEmployeePresence.ts)

## Lifecycle, availability and security

- Each entry is indexed by its actual server socket within its canonical restaurant. Identity comes from the authenticated application, authenticated employee and membership. The local presence record contains no raw authentication credential. API output includes only employee document IDs and application labels. The exact four-hour session deadline remains enforced independently of presence and excludes the entry at that instant.
- Password reset, disablement, logout-all and department changes retain their existing authority rules. Successful socket checks can refresh presence evidence. Definitive authority loss removes the socket from presence at its next check. The normal idle verification cadence is 15 seconds plus read latency. A check older than 20 seconds yields an unavailable snapshot. In-flight results from earlier checks cannot replace the latest presence verification outcome.
- Transport closure removes the associated entry. Silent transport failure is detected within the configured 25-second ping interval plus 20-second response timeout, subject to ordinary server scheduling. The directory normally reflects the result within its next ten-second poll. Restart starts a fresh in-memory registry and displays **Checking presence…** for the 45-second recovery window. Reconnected sessions must pass the same current checks and keep their original deadlines.
- The current Socket.IO deployment model uses a single API instance. Local and test default to that scope. Staging and production default to **Presence unavailable**. Configure `REZTRO_PRESENCE_SCOPE=single-instance` only for a deployment guaranteed to route all employee sockets and Admin reads to a single authoritative instance, including during rollout. Use `unavailable` for split routing, overlapping revisions and multiple instances. The projection has no cross-instance aggregation in this increment. [Deployment decision](../ARCHITECTURE_DECISIONS.md#4a-f2-increment-1-employee-presence)
- Presence adds no Firestore collections, scans, heartbeat writes or database migrations. Snapshot work is proportional to live connections for the requested tenant. It reuses existing authority reads. A separate request authenticates each visible Admin poll without loading the whole roster, assignments, tables or areas. The directory's existing CRUD, assignments, logs, short IDs, collapsed details and employee search remain. Presence carries no attendance, financial, payment or authorization authority.

## Verification

| Check | Result | Exit |
| --- | --- | ---: |
| [Backend unit suite](../docs/evidence/step-4a-f2-employee-presence/runs/unit.log) | 72/72 | 0 |
| [Presence HTTP, Socket.IO and Firestore](../docs/evidence/step-4a-f2-employee-presence/runs/presence-integration.log) | 7/7 | 0 |
| [Focused production-entry Chrome](../docs/evidence/step-4a-f2-employee-presence/runs/presence-browser.log) | 9/9 | 0 |
| [Authentication and session continuity](../docs/evidence/step-4a-f2-employee-presence/runs/auth.log) | 9/9 | 0 |
| [Employee Access](../docs/evidence/step-4a-f2-employee-presence/runs/access.log) | 7/7 | 0 |
| [Socket.IO security](../docs/evidence/step-4a-f2-employee-presence/runs/socket.log) | 38/38 | 0 |
| [Complete Firestore regression](../docs/evidence/step-4a-f2-employee-presence/runs/full.log) | 406/406 | 0 |
| [Five-application Chrome regression](../docs/evidence/step-4a-f2-employee-presence/runs/five-app-browser.log) | 49/49 | 0 |
| [Frontend unit suite](../docs/evidence/step-4a-f2-employee-presence/runs/frontend.log) | 71/71 | 0 |
| [TypeScript baseline](../docs/evidence/step-4a-f2-employee-presence/runs/types.log) | 35 baseline diagnostics, none added | 0 |
| [Five-entry build](../docs/evidence/step-4a-f2-employee-presence/runs/build.log) | All five entries present | 0 |
| [Backend syntax](../docs/evidence/step-4a-f2-employee-presence/runs/backend-syntax.log) | Pass | 0 |
| [Route and event inventory](../docs/evidence/step-4a-f2-employee-presence/runs/inventory.log) | 136 active registrations, 134 unique | 0 |

Runtime changes cover presence collection and configuration, the Socket.IO lifecycle, the Admin-only route, and the Staff Directory status read and rendering. The staff list returns the authoritative Firestore document ID for the directory row. The source delta also includes focused tests and runner registration, updated route inventory, and the owner-approved scope records.

The first integration attempts exposed fixture errors: an omitted explicit delegation flag, an incorrect Company Portal selector expectation, a synthetic login quota shared by several scenarios, and a clock jump that caused the real Socket.IO client to consider its heartbeat expired. The corrected synthetic test creates its connections under the controlled clock and checks both sides of the actual one-millisecond deadline. The original test assertions and runtime behavior are retained. The route inventory unit test retains its exact count and allowlist checks, updated for the single additional authorized registration. The first passing presence capture exposed a misleading generic save warning when the passive status request lost connectivity. The final browser check verifies the dedicated unavailable state without a save warning and also verifies malformed status data. Mutation uncertainty messages retain their existing behavior. The first full Chrome run logged ERR_NETWORK_IO_SUSPENDED during the existing bulk access scenario and timed out. The filesystem checkpoint and original browser log were retained, and the same complete suite was run again on a fresh emulator. Backend-only results retain their original logs where the only later changes were the frontend status display, its shared transport option, or the focused Chrome fixture. The ledger records the path differences and why the selected Node suites do not consume them.

The baseline establishes the starting point. Counts in this report come from fresh affected verification. No earlier independent test result was counted toward this increment. The full emulator suite includes its unchanged identifier migration function tests on disposable fixtures. No operator migration command was executed. The final source manifest includes the current tests and evidence. The 51 protected references matched at close. [Verification ledger](evidence/step-4a-f2-employee-presence/verification.json) · [Source manifest](STEP_4A_F2_EMPLOYEE_PRESENCE_IMPLEMENTATION.sha256)

## Guarded screenshots

[Staff and Kitchen together](evidence/step-4a-f2-employee-presence/presence-both.png) · [Staff only](evidence/step-4a-f2-employee-presence/presence-staff.png) · [Kitchen only](evidence/step-4a-f2-employee-presence/presence-kitchen.png) · [Offline](evidence/step-4a-f2-employee-presence/presence-offline.png) · [Presence unavailable](evidence/step-4a-f2-employee-presence/presence-unavailable.png)

## Manual verification in the disposable environment

1. Use one guarded API instance. Sign in to Restaurant Admin as a synthetic owner and open **Staff Mng → Staff Directory**. Use an individual employee with Staff and Kitchen grants and leave a second historical employee account untouched.
2. Sign in to Staff and then Kitchen as that employee. Verify the same row moves from **Online — Staff** to **Online — Staff & Kitchen**, while short IDs, details and the other employee row remain available.
3. Reload one dashboard and verify it reconnects. Sign out of Kitchen and verify Staff remains online. Close the last dashboard and allow for disconnect detection and the next directory poll. Verify **Offline**.
4. Disconnect the Admin browser from the guarded API while the directory is open. Verify **Presence unavailable** and recovery when connectivity returns. Restart the guarded API and verify **Checking presence…** during the recovery window.

Guarded Chrome and Firebase stopped, and the test ports were free. No owner database was accessed or migrated. Admin device authorization, 4A-F3 and Phase 4B were outside this increment.

**STOP FOR OWNER REVIEW.**

