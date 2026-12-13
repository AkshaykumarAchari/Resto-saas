# Reztro 4A-ACCESS acceptance matrix

**Developer verification PASS for A01–A12 and the five-application regressions.** Independent acceptance remains pending. [Implementation evidence](STEP_4A_ACCESS_IMPLEMENTATION.md)

## Approved requirements

| ID | Approved requirement | Developer status | Implementation and verification |
| --- | --- | --- | --- |
| A01 | Dedicated Restaurant Admin Access Management | Verified | Capability-gated navigation and employee roster alongside Staff Management. Verify owner and explicitly delegated entry, and denial for ordinary managers. |
| A02 | Reuse employee records | Verified | The original staff document and identifiers remain the account link. Verify no implicit access, same-profile concurrent provisioning and profile/history equality after access changes. |
| A03 | Owner-controlled individual accounts and credentials | Verified | Individual username or email, 12-character minimum password, authenticated credential reset and audit reason. Verify account setup through Admin and the existing issuer. |
| A04 | Department-wise employee selection | Verified | Roster department/account filters, selection count and selected changes. Verify the ten-employee allocation and actual Admin selection. |
| A05 | Grant and remove authorized employees | Verified | User can update one department for selected accounts and inspect the outcome. Verify adding employee six, removal and unaffected department sign-in. |
| A06 | Individual credentials | Verified | Current scrypt service, individual login and password, no credential derived from display identifiers. Verify changed credentials revoke old authority. |
| A07 | Explicit dashboard and functional authorization | Verified | Server resolves a single role for the selected application, then applies existing capability, tenant, floor, shift, area and subscription restrictions. Verify wrong department, unprivileged Cleaner capabilities and no default access manager privilege. |
| A08 | Multiple departments | Verified | One account and original employee ID can have separate Staff and Kitchen sessions under separate roles. Verify distinct cookies, respective roles and surviving authorization after a grant removal. |
| A09 | Reset, recovery and account deactivation | Verified | Authenticated owner-managed reset, deactivation and reactivation. Verify old password and sessions fail and the original profile survives. |
| A10 | Revocation on access change | Verified | Membership version fences admitted HTTP and Socket.IO authority. Credential version fences password and activation changes. Verify old requests, reconnect and stale changes fail. |
| A11 | Attribution and audit | Verified | Transactional events retain actor ID, target user and employee IDs, reason, time and access change. Verify safe history and no password leakage. |
| A12 | Restaurant-specific employee sign-in and profiles | Verified | Tenant-scoped links, Restaurant ID entry, individual authentication and owner recovery instructions. Verify correct and mismatched tenant context, authorized own details, the full Kitchen restaurant ID and existing sign-out. |

## Five-application preservation

| Application | Acceptance coverage |
| --- | --- |
| Company Platform | Independent platform login and user realm, administrator invitation/recovery, tenant approval and setup, plan/entitlement controls, suspension/reactivation, revenue and audit. Test standalone Platform, guarded Chrome and full Firestore. |
| Restaurant Admin | Preserve Staff Management, assignments, table and menu tools, ordering and financial/reporting behaviours. Test authorization, browser, write audit and all applicable regressions. |
| Staff Dashboard | Preserve existing role scope, physical table and floor/shift restriction, ordering, checkout, receipts/printing, revocation, account and sign-out. Test linked sign-in and existing browser/HTTP/socket coverage. |
| Kitchen Dashboard | Preserve navigation, search, station/account details, New/In Progress/Ready, Dine-In/Online/History, refresh and connection, sounds, order/item quantities, KOT, employee/restaurant details, sign-out, notification and recovery. Test against accepted domain fingerprints and fresh browser/lifecycle coverage. |
| Customer QR Menu | Preserve per-sitting QR enrollment, order, application-independent authorization, notification, payment and receipt recovery. Test Chrome, independent Phase 4A probes and full Firestore. |

## Independent acceptance checklist

- Verify the source manifest and all 51 protected files.
- Independently verify A01–A12, including the ten-employee allocation, legacy ambiguity and owner boundaries.
- Check the actual linked Staff and Kitchen workflows, account panels, fresh and stale sessions, administrative audit and clean shutdown.
- Resolve mandatory local blockers before acceptance. Keep Step 9 production security, operator, device/printer and pilot gates separate.
- Retain D05 and the pending D06 owner/accountant decision. Advance to 4B only after independent 4A-ACCESS acceptance and authorization.
