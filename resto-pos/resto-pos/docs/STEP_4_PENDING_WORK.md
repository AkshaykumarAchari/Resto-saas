# Step 4 pending work

## Owner-approved 4A-F2 scope · 11 December 2026

4A-F1 Remediation V2 passed independent reacceptance across all 24 scenarios. 4A-F2 is limited to employee presence synchronization in the Restaurant Admin Staff Directory and has passed developer verification. Preserve existing authentication, authorization and the fixed four-hour employee session limit. Restaurant Admin device authentication, device management, device revocation and device recovery are deferred to Step 6A. Step 4 is closed to additional authentication features.

The owner authorized 4A-F3 independent acceptance. Phase 4B requires separate authorization. The approved 4B and 4C timer requirements, Step 6A Staff Management and Access Management consolidation and presence review, and Step 9 multi-instance presence deployment dependency are recorded in the roadmap. [F1 verdict](STEP_4A_F1_INDEPENDENT_REACCEPTANCE_V2.md) · [F2 developer verification](STEP_4A_F2_EMPLOYEE_PRESENCE_IMPLEMENTATION.md) · [Current roadmap](../ENGINEERING_ROADMAP.md)

## Current Step 4 status ? 4 December 2026

Core 4A and 4A-AUTH passed independent reacceptance. The owner authorized 4A-ACCESS, which requires independent acceptance before 4B, 4C with owner visual review and independent 4D. The earlier 4A-AUTH planning section records the original scope. [Current roadmap](../ENGINEERING_ROADMAP.md) ? [4A-AUTH decision](STEP_4A_AUTH_INDEPENDENT_REACCEPTANCE.md) ? [4A-ACCESS requirements](STEP_4A_ACCESS_ASSESSMENT.md)

## Mandatory 4A-AUTH assessment and correction

QA-001 remains open. An owner who signs in to Restaurant Admin can open Staff and Kitchen in the same browser through the shared restaurant session. The existing Company Portal and QR guest boundaries remain part of the regression scope. This legacy behavior is documented in the accepted B1/B2 evidence and remains distinct from any newly introduced authentication or authorization defect. [QA register](QA_DEFECT_REGISTER.md) · [B2 acceptance and release requirements](B2_FINAL_PLATFORM_ACCEPTANCE_2026-12-03.md)

The owner requires authentication and session isolation across all five Reztro applications.

1. Company Portal
2. Restaurant Admin
3. Staff Dashboard
4. Kitchen Dashboard
5. Customer QR Menu

4A-AUTH is a separately authorized workstream after Phase 4A independently passes and before Phase 4B. Trace each entry from login through independent authorized session selection, cookie or capability scope, expiry, logout and revocation. Verify API and Socket.IO authorization, CSRF where applicable, and tenant isolation with current roles and permissions. Exercise independent sign-in and logout in the same browser, reload and reconnect, concurrent tabs and separate browser contexts, restricted roles, cross-tenant denial and per-sitting Guest QR access. Use the existing guarded infrastructure and retain accepted order, payment and kitchen recovery behavior.

4A-AUTH, 4B and 4C are at their planning checkpoints. The owner personally reviews the rendered 4C visual and usability evidence before independent 4D acceptance. [Approved roadmap](../ENGINEERING_ROADMAP.md#step-4--kitchen-display-system-and-all-application-authentication-correction)
