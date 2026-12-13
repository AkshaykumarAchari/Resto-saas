# Reztro 4A-AUTH source assessment

3 December 2026. The owner authorized 4A-AUTH after Phase 4A independent acceptance. The pre-implementation verification matched 178 reviewed files, 51 protected references/candidates and the two independent acceptance additions. D05 remains active. D06 and QA-001 remain open. [Accepted V2](STEP_4A_INDEPENDENT_REACCEPTANCE_V2.md) · [Pending work](STEP_4_PENDING_WORK.md) · [QA register](QA_DEFECT_REGISTER.md) · [Approved roadmap](../ENGINEERING_ROADMAP.md)

## Existing architecture and root cause

Restaurant identity is one `authUsers` credential and current `memberships` record per login. Provisioning binds it to an existing tenant-owned admin or staff profile. The platform realm uses separate administrator identities, provisioning and recovery. Password verification uses scrypt, and opaque random session tokens are hashed before Firestore persistence. A four-hour expiry, user and membership versions, profile checks, tenant status and grants are revalidated. Business transactions recheck current authority and the resource and assignment policies. [Security factory](../backend/security.js) · [Resource policy](../backend/security-policy.js) · [Architecture](../ARCHITECTURE_DECISIONS.md)

Before 4A-AUTH, Admin, Staff and Kitchen all used the same default restaurant selector, login endpoint, root cookie and persisted session shape. The HTTP session endpoint returned the same owner principal to all three entries. The UI gates independently interpreted that principal's capabilities, so a valid owner session satisfied all three. Application logout revoked that shared cookie's session. Per-page memory and browser storage could not isolate an authority the server had issued only once. Company Portal already selects the platform realm, and the QR menu validates a QR capability tied to a restaurant, physical table and sitting. [Browser API transport](../frontend/src/utils/apiFetch.ts) · [Admin entry](../frontend/src/pages/admin/main.tsx) · [Staff gate](../frontend/src/pages/staff-dashboard/StaffGatekeeper.tsx) · [Kitchen gate](../frontend/src/pages/kitchen/KitchenGatekeeper.tsx)

## Account eligibility

| Existing account role | Explicit application admission | Existing authorization retained |
| --- | --- | --- |
| Platform administrator | Company Portal | Existing assigned platform capabilities, approvals, subscription controls, suspension and recovery. |
| Restaurant owner | Admin, Staff, Kitchen | Current owner capabilities, provisioning, management, floor and preparation authority under the existing policy. |
| Manager | Admin, Staff, Kitchen | Existing management, floor, payment and kitchen capabilities. |
| Waiter | Staff | Assigned tables and existing order/service rights. Settlement only with the existing explicit grant. |
| Cashier | Staff | Existing bill and verified settlement rights. |
| Helper, cleaner | Staff | Existing assigned service and role-specific read rights. |
| Kitchen | Kitchen | Existing order read and preparation authority, with the current product/tenant feature gate. |
| QR guest | Customer QR Menu | Current menu, sitting, service, ordering and receipt rights under validated QR proof. |

The three restaurant admission rules reproduce the current entry-gate capability decisions. They reuse the same account and membership. Tenant feature controls and resource/assignment checks continue to constrain operations. [D03 and D05 decisions](../DECISION_REGISTER.md) · [Platform acceptance](../PLATFORM_01_ACCEPTANCE_MATRIX.md)

## Session and transport inventory

| Application | Previous issuer, storage and selector | Target |
| --- | --- | --- |
| Company Portal | Platform login and `platformSessions`; root `reztro_platform` cookie; dedicated HTTP namespace | Preserve platform cookie and realm. Expose a platform-bound public principal and leave historical platform rows readable only inside that realm. |
| Restaurant Admin | Restaurant login and `authSessions`; shared root `reztro_auth`; generic staff selector | Explicit `admin` choice, application field on server-issued session and dedicated root cookie `reztro_admin`. |
| Staff Dashboard | Same shared restaurant session and selector | Explicit `staff-dashboard` choice, scoped server-issued session and `reztro_staff`. |
| Kitchen Dashboard | Same shared restaurant session and selector | Explicit `kitchen` choice, scoped server-issued session and `reztro_kitchen`. |
| Customer QR Menu | QR discovery and enrollment; `guestCapabilities`; `reztro_guest_<sitting>` | Preserve sitting cookie and capability checks. Expose a guest-bound public principal. |

The hosted root cookies use `__Host-`, Secure, HttpOnly and SameSite Strict. Local development retains the existing HTTP-compatible flag behavior. Session tokens stay inaccessible to browser storage. Command-recovery keys in sessionStorage retain their existing account and resource scope because the stored values are business commands. The browser uses one current authority selector per entry, and Guest augments its selector with the sitting. Existing Origin checks, token-derived CSRF, per-recipient Socket.IO projection and current read/write authorization remain in force. [Transport](../frontend/src/utils/apiFetch.ts) · [Socket client](../frontend/src/utils/secureSocket.ts) · [Session lifecycle](../frontend/src/utils/sessionUI.tsx)

- **HTTP.** The explicit policy registry covers the restaurant and platform credential/session entries, QR discovery and join, operational APIs and deferred features. Session reads, mutations, login, logout, public catalog editor projection, setup, identity management, kitchen reads/preparation and payment/receipt recovery all consume the shared security factory. Shared operational APIs retain their existing capability and resource policies. Dedicated Admin identity/setup/profile and Kitchen preparation/history entries require their matching session. Table QR proof and legacy backfill require Admin layout authority. The Staff flow opens sittings using the checked physical table identity. The role-authorized legacy status adapter remains available to Admin and Kitchen. [HTTP inventory](../P0_ROUTE_EVENT_INVENTORY.md) · [HTTP policy](../backend/security-policy.js) · [Server](../backend/server.js)
- **Socket.IO.** The server reads the requested application/sitting from the handshake, selects its cookie and verifies the persisted session and its CSRF. Rechecks bind the original application, tenant and identity. Rooms remain server-derived. Existing order and financial events retain applicable recipient authority. The kitchen status command is restricted to its authorized restaurant applications, and a Kitchen session cannot submit a checkout command. The Company Portal uses its dedicated HTTP flow. [Socket commands and projections](../backend/security-realtime.js)
- **Lifecycle.** Independent sign-ins mint independent opaque tokens and validate the requested application against live membership. Incoming application text selects which cookie to inspect. The cookie and persisted application establish authority. A replacement login revokes the previously presented valid session for that application only. Logout revokes the exact selected session and account-wide revocation continues to advance the identity version. A revoked cookie can remain inert until expiry or be overwritten by login. Revocation avoids a delayed logout response overwriting a concurrent login's newer cookie. Expiry follows the existing fixed bound and renewal requires explicit sign-in. Legacy shared restaurant cookies and unscoped restaurant rows require reauthentication in an eligible app. Existing platform and guest evidence is already separately scoped.

The apps share one trusted browser origin. App/session binding protects credential selection and role admission. Containment of arbitrary script execution on that trusted origin would require a separate origin design and remains a deployment security concern under the existing policy.

## Assessment verification matrix

| Invariant | Verification |
| --- | --- |
| Original shared-session defect | Real restaurant login and shared endpoint/cookie reproduction before runtime edits. |
| Independent application admission and CSRF | Guarded credentials, role coverage, same-browser navigation, cross-app and legacy rejection, swapped cookie and CSRF attempts, tab refresh and coexistence. |
| Current authority and invalidation | Expiry, independent logout/relogin, account-wide revocation, concurrent login/logout, suspended tenant, changed roles and assignments, transactional retries. |
| Realtime isolation | Application-bound handshakes, wrong credential and CSRF denial, stale reconnect, foreign room denial, current guest sitting and recipient scope. |
| Core preservation | Guarded ordering, preparation, recovery, settlement, receipts, provisioning, Company Portal and historical records. |

See the developer verification report for the red-test reproduction, resulting implementation and test checkpoints. [Implementation evidence](STEP_4A_AUTH_IMPLEMENTATION.md) · [Guardrails](../IMPLEMENTATION_GUARDRAILS.md) · [Test strategy](../TEST_STRATEGY.md) · [Step 3 acceptance](B2_FINAL_PLATFORM_ACCEPTANCE_2026-12-03.md)
