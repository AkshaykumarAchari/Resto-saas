# Manual QA defect register

Track these observations under the owner-approved 11-step roadmap. QA-001 is closed in the independently accepted application-session scope. Step 11 retains at least five days of final QA. Classification uses the local B1 audit. Closure requires retesting the original user workflow. [Current roadmap](../ENGINEERING_ROADMAP.md#owner-approved-11-step-roadmap) · [4A-AUTH scope](STEP_4_PENDING_WORK.md)

| ID | Reported behavior | Classification and evidence needed for closure |
|---|---|---|
| QA-001 | Owner login opens the Admin, Staff and Kitchen dashboards in the same browser. Logging out affects all three. | Closed in the accepted application-session scope. Coordinated rollout and shared-origin production review remain required. [Independent reacceptance](STEP_4A_AUTH_INDEPENDENT_REACCEPTANCE.md) |
| QA-002 | A newly created employee cannot log in independently. | Staff onboarding and access availability. Creating a staff profile and provisioning credentials are separate operations. Retest both steps with a restricted employee in a fresh browser. The 4A-ACCESS developer browser check verified independent employee provisioning and sign-in. Retain the pending independent acceptance check. |
| QA-003 | A phone on the same Wi-Fi cannot open the customer menu from the table QR. | LAN development and device QA. Verify the QR origin, frontend and API reachability from a phone, then scan and order. Loopback browser coverage does not verify the physical-device workflow. |
| QA-004 | Legacy signup and Google login controls remain visible. | Login UX with a security regression gate. The server policy disables both public entry points. Verify current rendered controls and repeat the server denial checks before closing. Any public credential provisioning through these controls blocks B1. |
| QA-005 | Staff login fields lack visible labels. | Accessibility and usability. Retest visible labels, accessible names, keyboard focus and mobile layout. |
