# Step 4A-F1 targeted remediation V2

**Developer verification PASS · 11 December 2026.** This increment addresses F1-IA-002 in Staff and Kitchen sign-in. Independent reacceptance remains a separate gate. [Original independent verdict](STEP_4A_F1_INDEPENDENT_REACCEPTANCE_V1.md) · [Verification ledger](evidence/step-4a-f1-remediation-v2/verification.json)

## Corrected sign-in behavior

The V1 independent Chrome fixture showed that both explicit links submitted canonical `restaurantId: OLD-000001` successfully, while the standalone forms inferred `restaurantAlias: OLD-000001` from the same text and received HTTP 401. The fixture and actual failing log remain available with their original fingerprints. [Original fixture](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v1/legacy-login-browser.cjs) · [Original failure](../backend/node_modules/.cache/reztro-4a-f1-reacceptance-v1/legacy-login-browser+confirmed.log)

Both standalone forms now offer **Use a legacy Restaurant ID**. When selected, the form sends the canonical field and preserves the key's case. Ordinary public ID entry keeps its previous normalization and uses the alias field. Supported unambiguous canonical entry also continues to work without selecting the option. A failed alias request stays a single alias request.

The shared helper parses links once for rendering and session matching and validates the current URL again before submitting. A valid typed link pins the sole identifier field and does not display a manual override. A missing value, malformed typed value, duplicate parameter or conflicting canonical and alias parameters produces an invalid-link message without submitting credentials. The existing backend continues to verify credentials, current membership, department access and tenant scope. Authentication, session, Socket.IO, migration and public identifier presentation runtime modules retain their V1 hashes. [Shared context](../frontend/src/utils/employeeSignIn.ts) · [Staff entry](../frontend/src/pages/staff-dashboard/StaffGatekeeper.tsx) · [Kitchen entry](../frontend/src/pages/kitchen/KitchenGatekeeper.tsx)

| Synthetic case tested on both apps | Request and result |
| --- | --- |
| Historical `OLD-000001`, explicit canonical link or legacy option | `restaurantId`, HTTP 200, bound to the original tenant and employee. |
| Same text as an unreserved public alias | One `restaurantAlias` request, HTTP 401. No fallback or new session. |
| Lowercase standalone alias and typed alias link | Uppercased alias field, HTTP 200 for the other synthetic tenant that owned the alias. |
| Same string representing different canonical and public targets | Each typed route bound to its own eligible principal. The same credentials were denied in the other tenant's context. |
| Unambiguous mixed-case canonical key | Exact key and canonical field, HTTP 200 with or without the legacy option. |
| Conflicting, malformed, repeated and empty launch fields | No sign-in form, no credential POST and no new session. |
| Wrong credentials and removed department grants | HTTP 401 and 403 respectively. No new session or employee cookie. |

Successful cases checked the actual browser request field, application, canonical tenant, employee identity, HttpOnly cookie and persisted Firestore session. The case where two tenants used the same text created only synthetic records. The test compares actual status codes and documents without logging credentials.

## Permanent employee expiry rule

The owner confirmed that authenticated employee sessions have a fixed maximum duration of four hours with no peak-hour exception. The rule is recorded in the engineering guardrails. No session timeout or renewal code was changed. [Engineering guardrail](../IMPLEMENTATION_GUARDRAILS.md#fixed-employee-session-expiry)

In real Chrome against disposable Firestore, both applications issued sessions whose stored expiry was exactly four hours after creation. The test supplies an offset clock to the existing authentication service at construction, then restores the process clock before starting I/O. It moves the authentication clock near expiry, exercises pointer movement, a synthetic touch event, focus, refresh, reopening, authorized reads and Socket.IO reconnect, and compares the original timestamp and cookie expiry. A separate browser clock advance exercises the frontend expiry timer. After the server deadline, old session and protected requests returned HTTP 401, reloading required sign-in, realtime did not rejoin, and an explicit new sign-in created a new session. The expired record retained its original deadline. [Focused browser fixture](../backend/test/employee-id-signin-browser.cjs) · [Final focused Chrome log](../backend/node_modules/.cache/reztro-4a-f1-remediation-v2/employee-id-browser+timezone.log)

## Before and after

The before captures come from the preserved independent V1 failure. The fresh captures show the ordinary and explicitly selected legacy paths in the existing Staff and Kitchen themes, before entering credentials.

| App | V1 failure | V2 ordinary sign-in | V2 legacy option |
| --- | --- | --- | --- |
| Staff Dashboard | [Before](evidence/step-4a-f1-independent-reacceptance-v1/manual-canonical-staff-dashboard.png) | [Public entry](evidence/step-4a-f1-remediation-v2/staff-dashboard-public-entry.png) | [Legacy selected](evidence/step-4a-f1-remediation-v2/staff-dashboard-legacy-option.png) |
| Kitchen Dashboard | [Before](evidence/step-4a-f1-independent-reacceptance-v1/manual-canonical-kitchen.png) | [Public entry](evidence/step-4a-f1-remediation-v2/kitchen-public-entry.png) | [Legacy selected](evidence/step-4a-f1-remediation-v2/kitchen-legacy-option.png) |

## Developer verification

| Fresh check | Result | Exit |
| --- | --- | ---: |
| Focused public identifier frontend tests | 4/4 | 0 |
| All frontend units | 70/70 | 0 |
| Focused guarded Staff and Kitchen Chrome | 9/9 | 0 |
| Guarded five-application Chrome and original Admin continuity case | 50/50 | 0 |
| TypeScript baseline | 35 existing diagnostics, no additions | 0 |
| Production build | All five HTML entries and local assets verified. Existing chunk-size warning. | 0 |
| Route and event inventory | 135 active registrations, 133 unique | 0 |
| Backend syntax | Pass | 0 |
| Application authentication and continuity | 9/9 | 0 |
| Socket.IO authorization and financial boundaries | 38/38 | 0 |
| Focused Firestore identifier and migration regression | 9/9 | 0 |
| Unchanged F1-IA-001 historical migration fixture | 3/3 | 0 |

The added units first recorded 2/4 with the new contract absent. The independently observed V1 defect provides the behavior baseline. The first focused Chrome run recorded 7/9, exit 1. The Staff expiry subtest timed out waiting for the first authorized realtime join because the synthetic restaurant lacked its required timezone. The parent test also failed. The retry added the synthetic restaurant's UTC timezone and retained the runtime and assertions. Both apps then passed. [First focused Chrome attempt](../backend/node_modules/.cache/reztro-4a-f1-remediation-v2/employee-id-browser.log)

The fresh five-application browser suite kept its V1 assertions, including identifier presentation, Staff/Kitchen alias links, session replacement across all five apps, stale-tab behavior, printed QR continuity, Customer QR ordering, historical Kitchen rendering, and financial integrity. The rest of the V1 developer backend evidence remains available. This bounded frontend change did not require rerunning the unaffected 399-test developer Firestore sequence. The focused integration checks were run separately. D04 and D05 remain active. D06 remains pending, and the accepted QA-001 session isolation contract remains in force.

## Evidence matrix for independent reacceptance

| Prior independent evidence | Disposition on V2 |
| --- | --- |
| Original F1-IA-001 reproduction, focused identifier integration, independent persisted migration, allocator units, Kitchen units, backend units | Prior independent evidence remains applicable. The consumed backend runtime, test files and inputs match. The V2 browser fixture is not part of those unit or integration runners. |
| Historical draft and storage-fault units and original storage model | Prior independent evidence remains applicable. Neither mode loads the changed gatekeepers or shared sign-in helper. |
| Five-application browser, frontend units, TypeScript baseline, production build, inventory, syntax | Fresh independent execution is required. Changed or added code falls within each check's verification scope. The V2 developer results provide separate evidence. |
| Original F1-IA-002 Chrome fixture and failure | Preserved as the V1 finding. Rerun the historical canonical scenario with the explicit legacy control and verify the default still fails closed for unknown aliases. Independently cover the fixed expiry contract and conflicting typed links. |
| Nine baseline categories pending from V1 | Employee Access, app auth/continuity, Socket.IO, original/expanded/V2 Phase 4A probes, financial/write audit, standalone Platform and full Firestore. These remain mandatory independent work even where a developer check passed. |
| Nine historical Employee Access categories pending from V1 | Independent storage capacity, acknowledgement/browser storage, read fault/reload, V3 outcome continuity, V4 operation continuity, V3 reviewed-state browser, repeated review, stale bulk no-change and historical A04/A05 with two tenants. |

The original independent scenario-level limitations remain recorded in its 24-row matrix, including incomplete authorized non-Latin workflows, concurrent Platform approval and replay, and supplemental browser authority checks. The evidence ledger records the consumed inputs, source differences, commands, log hashes, exit codes and shutdown observations. [Independent V1 matrix](STEP_4A_F1_INDEPENDENT_REACCEPTANCE_V1.md#original-24-scenario-matrix)

## Source integrity and stop

Intake matched 329/329 V1 entries and 51/51 protected references. At close the protected references were rechecked. Relative to V1, the six scoped modified files cover the two login gatekeepers, Staff control styling, shared context logic, focused frontend tests and the guardrail. A separate guarded test, the V2 deliverables and prior/current evidence are additions. The failed V1 acceptance report and evidence were retained. [V2 source manifest](STEP_4A_F1_REMEDIATION_V2.sha256)

Final process inspection found zero guarded Chrome or emulator processes and zero listeners on the four isolated ports. The owner's listeners on 5000, 5173, 8085 and 9150 kept their original PIDs. All test writes used the disposable synthetic emulator project. No owner database migration was executed. [Shutdown checkpoint](../backend/node_modules/.cache/reztro-4a-f1-remediation-v2/shutdown.json)

**F1-IA-002 ? REMEDIATED**

**MANUAL PUBLIC AND LEGACY RESTAURANT ID LOGIN VERIFIED**

**TYPED LAUNCH LINKS PRESERVED**

**UNKNOWN ALIASES FAIL CLOSED**

**FIXED FOUR-HOUR SESSION EXPIRATION PRESERVED**

**F1-IA-001 REMEDIATION PRESERVED**

**STEP 4A-F1 REMEDIATION V2 ? DEVELOPER PASS**

**READY FOR INDEPENDENT REACCEPTANCE**

**NO OWNER DATABASE MIGRATION EXECUTED**

**STEP 4A-F2 AND PHASE 4B REMAIN ON HOLD**

**STOP FOR REVIEW.**
