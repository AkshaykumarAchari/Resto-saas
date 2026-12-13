# Step 4A-F3 independent acceptance

**Verdict FAIL · 11 December 2026.** Independent Chrome testing reproduced a mandatory presence recovery failure.

## Candidate integrity

Recomputed all 413 entries in the submitted 4A-F2 manifest and all 51 protected references. At intake, 409 entries matched byte for byte. The four differences matched the earlier owner-approved roadmap revision and were limited to `ENGINEERING_ROADMAP.md`, `DECISION_REGISTER.md`, `IMPLEMENTATION_GUARDRAILS.md` and `docs/STEP_4_PENDING_WORK.md`. The original manifest and all submitted runtime, tests, and historical evidence were preserved. [Intake reconciliation](evidence/step-4a-f3-independent-acceptance/intake.json) · [Original submitted manifest](STEP_4A_F2_EMPLOYEE_PRESENCE_IMPLEMENTATION.sha256)

The intake fingerprint is `9b37ccca854925edbf3bb589cbc1ae7275ac5217c37928f4c17dea81a172e036`. The closing 413-entry fingerprint is `9f587ff5dc987ecbcac8ffbf5b7a0300d2059fa4e52fb20c0a7ee5515b1c29cf`. The differences between the two fingerprints are the current owner's new scope decisions and acceptance authorization, recorded in the roadmap, decision register and Step 4 pending work. Each protected reference matched again at close. [Reviewed intake manifest](evidence/step-4a-f3-independent-acceptance/reviewed-candidate.sha256) · [Current candidate manifest](evidence/step-4a-f3-independent-acceptance/current-candidate.sha256)

## F3-IA-001 · Kitchen presence does not recover after a temporary realtime authorization failure

**Blocking functional defect.** In a disposable browser environment, a single failure of the synthetic employee's Firestore session read during Socket.IO authorization returned `503 SERVICE_UNAVAILABLE` from the real server. The failure applied only to that realtime read, then cleared. Kitchen's authenticated HTTP session still returned 200 with the same employee, tenant and original expiration. Access Management's authenticated roster returned `account.active: true`. Staff Directory showed **Offline**. The browser made one connection attempt and did not retry during the following 26 seconds. Reloading Kitchen restored **Online — Kitchen** with the same authenticated session and deadline. [Independent browser log](evidence/step-4a-f3-independent-acceptance/review-browser.log) · [Offline capture](evidence/step-4a-f3-independent-acceptance/offline-with-current-kitchen-session.png) · [Reload recovery capture](evidence/step-4a-f3-independent-acceptance/presence-restored-after-kitchen-reload.png)

The server correctly rejects a handshake whose authority it cannot verify. The client handles every structured Socket.IO connection error by calling `stop()`, which disconnects the socket and cancels scheduled retries. The structured 503 branch schedules no retry. The resulting absence of a live, authorized socket explains the directory's Offline status. The mandatory failure is loss of automatic recovery once the temporary dependency fault clears. The client file is byte-identical to the accepted F1 source. F2 presence now depends on this recovery path. The acceptance gate remains open until the current, still-authorized employee session can restore its connection automatically while preserving the original deadline and all authorization checks. [Server authorization](../backend/security-realtime.js#L77) · [Client connect error handling](../frontend/src/utils/secureSocket.ts#L38) · [Account activation label](../frontend/src/pages/admin/sub-pages/StaffManagement/EmployeeAccess.tsx#L31)

The guarded run reproduced the state described by the owner. It establishes a candidate runtime defect that can explain the observation. The listening backend and frontend processes observed during review started at 17:10 IST, after the last on-disk changes to the relevant candidate files. That timestamp comparison cannot establish the code loaded by the owner's earlier browser or identify the exact cause of the historical incident. The review did not contact owner accounts, sessions or owner application endpoints. [Owner listener metadata](evidence/step-4a-f3-independent-acceptance/owner-process-metadata.json)

The independent identity probe supplied a wrong embedded `id` on the authenticated employee and a second staff document with the same legacy employee number and a conflicting embedded `id`. The roster returned each actual Firestore document ID. The presence snapshot and Staff Directory showed only the canonical employee online and kept the decoy Offline, regardless of the legacy `isActive` values. The delayed-response test held an old Offline reply through an offline/online transition and verified that it could not replace the newer verified online status. [Canonical identity evidence](evidence/step-4a-f3-independent-acceptance/canonical-mapping.png) · [Stale poll evidence](evidence/step-4a-f3-independent-acceptance/stale-response-discarded.png)

An initial reviewer fixture intercepted an HTTP read instead of a realtime read. That attempt was retained separately and did not establish the finding. The corrected reviewer fixture restricted the one-shot failure to the realtime authorization call stack. The case and its parent are the two failing records in the focused reviewer run. [Initial fixture log](evidence/step-4a-f3-independent-acceptance/review-browser-http-fixture.log) · [Final reviewer fixture](evidence/step-4a-f3-independent-acceptance/review-cases.cjs)

## Verification and regression coverage

The earlier F1 50/50 browser suite contained the 49 recorded tests in the production-entry suite plus one independent Admin account-replacement continuity assertion. F2's 49/49 developer run covered the base suite. F3 ran that base suite afresh and executed the original additional assertion independently. It verified that an already-open Admin tab could not read the replacement tenant's protected profile. Prior results were used to identify the coverage difference. The verification counts below come from fresh review executions.

| Suite | Result | Exit |
| --- | --- | ---: |
| [Backend unit tests](../docs/evidence/step-4a-f3-independent-acceptance/unit.log) | 72/72 | 0 |
| [Frontend unit tests](../docs/evidence/step-4a-f3-independent-acceptance/frontend.log) | 71/71 | 0 |
| [TypeScript baseline](../docs/evidence/step-4a-f3-independent-acceptance/types.log) | 35 existing diagnostics, none added | 0 |
| [Route and event inventory](../docs/evidence/step-4a-f3-independent-acceptance/inventory.log) | 136 active registrations, 134 unique | 0 |
| [Backend syntax](../docs/evidence/step-4a-f3-independent-acceptance/syntax.log) | Pass | 0 |
| [Complete Firestore, including application auth, continuity, Employee Access and Socket.IO](../docs/evidence/step-4a-f3-independent-acceptance/full.log) | 406/406 | 0 |
| [Five-application Chrome regression](../docs/evidence/step-4a-f3-independent-acceptance/five-app-browser.log) | 49/49 | 0 |
| [Focused presence Chrome](../docs/evidence/step-4a-f3-independent-acceptance/presence-browser.log) | 9/9 | 0 |
| [Independent browser probes and original Admin continuity](../docs/evidence/step-4a-f3-independent-acceptance/review-browser.log) | 7/9 (one failed product case plus its parent) | 1 |
| [Independent Staff and Kitchen expiry and deployment checks](../docs/evidence/step-4a-f3-independent-acceptance/review-expiry.log) | 3/3 | 0 |

The Firestore suite independently exercised same-tenant Admin access, denied cross-tenant and unauthorized reads, and covered duplicate connections, stale disconnects, silent network loss, logout and logout-all, server restart, password reset, disablement and department revocation. The controlled-clock check verified both Staff and Kitchen as online at four hours minus one millisecond, both absent at the exact deadline before the sockets closed, and HTTP, commands and reconnect rejected with 401. A fresh authentication restored both. Fresh Chrome verified Staff-only, Kitchen-only and combined status, normal network reconnection, refresh, logout, browser closure, malformed and failed polls, and recovery without full-roster reload or session renewal. [Both applications online](evidence/step-4a-f3-independent-acceptance/presence-both.png) · [Unavailable state](evidence/step-4a-f3-independent-acceptance/presence-unavailable.png) The five-entry browser and Firestore checks verified the preserved public identifier, employee access, QR, KDS preparation and historical KOT, notification and payment workflows.

The presence registry is process-local and informational. Authenticated app context, current membership and tenant, and the canonical staff ID determine presence. The protected presence read requires a same-tenant Admin with `staff.read`. The endpoint projects employee IDs and application labels. Presence does not confer authentication, operational permissions, attendance credit or financial authority. The independent split-deployment test verified **Presence unavailable** while the separate supported instance had active employee sockets. Multi-instance aggregation remains a Step 9 dependency. [Presence registry](../backend/employee-presence.js) · [HTTP policy](../backend/security-policy.js#L94) · [Controlled expiry and deployment test](evidence/step-4a-f3-independent-acceptance/review-expiry.log)

## Owner-approved deferred requirements

- **Step 6A** consolidates Staff Management and Access Management. Preserve employee onboarding, profiles, IDs, department permissions, account controls, password recovery, assignments, logs and existing permission and security boundaries. Review employee presence presentation while keeping account activation and live presence distinct. Implement the approved Restaurant Admin device authentication, device management, revocation and recovery in this step.
- **Step 9** requires multi-instance presence support before enabling verified presence in a deployment that splits Admin reads and employee realtime connections between instances.
- **4B and 4C** retain the editable preparation timer with seconds and minutes, a default customer-facing ETA of 20 minutes and ETA synchronization with Customer QR. Timer expiry leaves preparation status unchanged. Ready remains explicit and authorized.

The owner approved these requirements for their designated steps. They are tracked in the roadmap. Step 4 is closed to additional authentication features. [Roadmap](../ENGINEERING_ROADMAP.md) · [Decision register](../DECISION_REGISTER.md)

## Evidence and stop gate

All review-owned emulators and browsers shut down. No guarded listeners remained. The owner listener PIDs matched the intake observation.

All fixtures were disposable. No owner database migration or application changes occurred. Final logs, test counts, exit codes, source fingerprints and screenshot checksums are in the independent ledger. [Verification ledger](evidence/step-4a-f3-independent-acceptance/verification.json)

**STOP FOR OWNER REVIEW.** Phase 4B remains gated.

