# P0-02 requirement tracking and acceptance matrix

Status: **P0-02 ACCEPTED — READY TO BEGIN P0-03 AFTER OWNER REVIEW**. Created 2026-09-28 before application edits. Only P0-02 is authorized; never proceed automatically to P0-03.

## Tracking rules and batches

Statuses: PENDING, IN PROGRESS, IMPLEMENTED, VERIFIED, BLOCKED, DEFERRED WITH EXPLICIT APPROVAL. VERIFIED requires implementation and relevant test/review evidence; a successful build alone is insufficient. Preserve each completed batch and update this matrix before moving on. Mocks/placeholders cannot satisfy production requirements. The exact owner brief is preserved below to prevent omissions.

New-file justification: searched existing P0 reports, roadmap, test strategy and repository filenames; no P0-02 requirement tracker exists. This dedicated matrix separates current acceptance evidence from historical P0-01 verification. Proposed code paths below are plans, not claims those files exist or controls are implemented.

| Batch | Scope | Status | Evidence / next gate |
|---|---|---|---|
| A | Safety, complete document/flow review, requirement mapping | VERIFIED | F-DOC/F-SAFE: all 422 original rows reconciled, checkpoints/index preserved; scope and 33 classifications reviewed. |
| B | Credentials, controlled provisioning, principals, sessions, security errors | VERIFIED | F-AUTH/F-PROVISION: actual service and CLI reset, revocation, expiry, hashing, rate-limit and audit tests pass. |
| C | Explicit HTTP policy, tenant/resource/capability/guest enforcement, deferred feature gates | VERIFIED | F-HTTP/F-OWNERSHIP: all classified protected/deferred registrations and referenced foreign-resource denials; legitimate operations pass. |
| D | Socket handshake/commands/rooms/emissions/revocation | VERIFIED | F-SOCKET: 15 actual Socket.IO subtests, 11 commands/24 events; delivery and non-delivery, current permissions and reconnect pass. Durable replay is separately deferred in R13.17. |
| E | Four frontend consumers, transport, login/logout/expiry/errors | VERIFIED | F-FRONT: 20 frontend tests; 16 browser tests including parent; 37 known diagnostics only; all four builds pass. |
| F | Adversarial regression tests, inventories, audit and documentation | VERIFIED | F-2026-10-07 below: 46 emulator / 16 browser / 12 backend / 20 frontend; receipt and QR defects fixed; original-row totals and deployment limits documented. |

## Requirement-by-requirement matrix

### 1. MANDATORY DOCUMENT REVIEW

| ID | Requirement (owner text) | Status | Files/modules (current audited implementation) | Required verification / evidence | Remaining issues |
|---|---|---|---|---|---|
| R01.01 | Before editing application code, read and follow: | VERIFIED | CODEBASE_CONTEXT.md; PRODUCT_SPEC.md; ENGINEERING_ROADMAP.md; ARCHITECTURE_DECISIONS.md; TEST_STRATEGY.md; DECISION_REGISTER.md; IMPLEMENTATION_GUARDRAILS.md; FEATURE_PRESERVATION_MATRIX.md; P0_01_COMPLETION_REPORT.md | F-DOC: D01/D02/D03 and scope reviewed; 33 classifications preserved; D06 formulas remain unresolved and untouched. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R01.02 | CODEBASE_CONTEXT.md | VERIFIED | CODEBASE_CONTEXT.md; PRODUCT_SPEC.md; ENGINEERING_ROADMAP.md; ARCHITECTURE_DECISIONS.md; TEST_STRATEGY.md; DECISION_REGISTER.md; IMPLEMENTATION_GUARDRAILS.md; FEATURE_PRESERVATION_MATRIX.md; P0_01_COMPLETION_REPORT.md | F-DOC: D01/D02/D03 and scope reviewed; 33 classifications preserved; D06 formulas remain unresolved and untouched. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R01.03 | PRODUCT_SPEC.md | VERIFIED | CODEBASE_CONTEXT.md; PRODUCT_SPEC.md; ENGINEERING_ROADMAP.md; ARCHITECTURE_DECISIONS.md; TEST_STRATEGY.md; DECISION_REGISTER.md; IMPLEMENTATION_GUARDRAILS.md; FEATURE_PRESERVATION_MATRIX.md; P0_01_COMPLETION_REPORT.md | F-DOC: D01/D02/D03 and scope reviewed; 33 classifications preserved; D06 formulas remain unresolved and untouched. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R01.04 | ENGINEERING_ROADMAP.md | VERIFIED | CODEBASE_CONTEXT.md; PRODUCT_SPEC.md; ENGINEERING_ROADMAP.md; ARCHITECTURE_DECISIONS.md; TEST_STRATEGY.md; DECISION_REGISTER.md; IMPLEMENTATION_GUARDRAILS.md; FEATURE_PRESERVATION_MATRIX.md; P0_01_COMPLETION_REPORT.md | F-DOC: D01/D02/D03 and scope reviewed; 33 classifications preserved; D06 formulas remain unresolved and untouched. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R01.05 | ARCHITECTURE_DECISIONS.md | VERIFIED | CODEBASE_CONTEXT.md; PRODUCT_SPEC.md; ENGINEERING_ROADMAP.md; ARCHITECTURE_DECISIONS.md; TEST_STRATEGY.md; DECISION_REGISTER.md; IMPLEMENTATION_GUARDRAILS.md; FEATURE_PRESERVATION_MATRIX.md; P0_01_COMPLETION_REPORT.md | F-DOC: D01/D02/D03 and scope reviewed; 33 classifications preserved; D06 formulas remain unresolved and untouched. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R01.06 | TEST_STRATEGY.md | VERIFIED | CODEBASE_CONTEXT.md; PRODUCT_SPEC.md; ENGINEERING_ROADMAP.md; ARCHITECTURE_DECISIONS.md; TEST_STRATEGY.md; DECISION_REGISTER.md; IMPLEMENTATION_GUARDRAILS.md; FEATURE_PRESERVATION_MATRIX.md; P0_01_COMPLETION_REPORT.md | F-DOC: D01/D02/D03 and scope reviewed; 33 classifications preserved; D06 formulas remain unresolved and untouched. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R01.07 | DECISION_REGISTER.md | VERIFIED | CODEBASE_CONTEXT.md; PRODUCT_SPEC.md; ENGINEERING_ROADMAP.md; ARCHITECTURE_DECISIONS.md; TEST_STRATEGY.md; DECISION_REGISTER.md; IMPLEMENTATION_GUARDRAILS.md; FEATURE_PRESERVATION_MATRIX.md; P0_01_COMPLETION_REPORT.md | F-DOC: D01/D02/D03 and scope reviewed; 33 classifications preserved; D06 formulas remain unresolved and untouched. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R01.08 | IMPLEMENTATION_GUARDRAILS.md | VERIFIED | CODEBASE_CONTEXT.md; PRODUCT_SPEC.md; ENGINEERING_ROADMAP.md; ARCHITECTURE_DECISIONS.md; TEST_STRATEGY.md; DECISION_REGISTER.md; IMPLEMENTATION_GUARDRAILS.md; FEATURE_PRESERVATION_MATRIX.md; P0_01_COMPLETION_REPORT.md | F-DOC: D01/D02/D03 and scope reviewed; 33 classifications preserved; D06 formulas remain unresolved and untouched. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R01.09 | FEATURE_PRESERVATION_MATRIX.md | VERIFIED | CODEBASE_CONTEXT.md; PRODUCT_SPEC.md; ENGINEERING_ROADMAP.md; ARCHITECTURE_DECISIONS.md; TEST_STRATEGY.md; DECISION_REGISTER.md; IMPLEMENTATION_GUARDRAILS.md; FEATURE_PRESERVATION_MATRIX.md; P0_01_COMPLETION_REPORT.md | F-DOC: D01/D02/D03 and scope reviewed; 33 classifications preserved; D06 formulas remain unresolved and untouched. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R01.10 | P0_01_COMPLETION_REPORT.md | VERIFIED | CODEBASE_CONTEXT.md; PRODUCT_SPEC.md; ENGINEERING_ROADMAP.md; ARCHITECTURE_DECISIONS.md; TEST_STRATEGY.md; DECISION_REGISTER.md; IMPLEMENTATION_GUARDRAILS.md; FEATURE_PRESERVATION_MATRIX.md; P0_01_COMPLETION_REPORT.md | F-DOC: D01/D02/D03 and scope reviewed; 33 classifications preserved; D06 formulas remain unresolved and untouched. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R01.11 | Apply the approved D01, D02 and D03 product-owner decisions. | VERIFIED | CODEBASE_CONTEXT.md; PRODUCT_SPEC.md; ENGINEERING_ROADMAP.md; ARCHITECTURE_DECISIONS.md; TEST_STRATEGY.md; DECISION_REGISTER.md; IMPLEMENTATION_GUARDRAILS.md; FEATURE_PRESERVATION_MATRIX.md; P0_01_COMPLETION_REPORT.md | F-DOC: D01/D02/D03 and scope reviewed; 33 classifications preserved; D06 formulas remain unresolved and untouched. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R01.12 | D06's exact billing/tax policy is still pending. Do not invent or implement it. | VERIFIED | CODEBASE_CONTEXT.md; PRODUCT_SPEC.md; ENGINEERING_ROADMAP.md; ARCHITECTURE_DECISIONS.md; TEST_STRATEGY.md; DECISION_REGISTER.md; IMPLEMENTATION_GUARDRAILS.md; FEATURE_PRESERVATION_MATRIX.md; P0_01_COMPLETION_REPORT.md | F-DOC: D01/D02/D03 and scope reviewed; 33 classifications preserved; D06 formulas remain unresolved and untouched. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R01.13 | Preserve the existing 33 feature-preservation entries and their approved classifications. | VERIFIED | CODEBASE_CONTEXT.md; PRODUCT_SPEC.md; ENGINEERING_ROADMAP.md; ARCHITECTURE_DECISIONS.md; TEST_STRATEGY.md; DECISION_REGISTER.md; IMPLEMENTATION_GUARDRAILS.md; FEATURE_PRESERVATION_MATRIX.md; P0_01_COMPLETION_REPORT.md | F-DOC: D01/D02/D03 and scope reviewed; 33 classifications preserved; D06 formulas remain unresolved and untouched. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R01.14 | If documentation and implementation disagree, inspect the relevant source and document the verified difference. | VERIFIED | CODEBASE_CONTEXT.md; PRODUCT_SPEC.md; ENGINEERING_ROADMAP.md; ARCHITECTURE_DECISIONS.md; TEST_STRATEGY.md; DECISION_REGISTER.md; IMPLEMENTATION_GUARDRAILS.md; FEATURE_PRESERVATION_MATRIX.md; P0_01_COMPLETION_REPORT.md | F-DOC: D01/D02/D03 and scope reviewed; 33 classifications preserved; D06 formulas remain unresolved and untouched. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R01.15 | Do not silently invent product policy. | VERIFIED | CODEBASE_CONTEXT.md; PRODUCT_SPEC.md; ENGINEERING_ROADMAP.md; ARCHITECTURE_DECISIONS.md; TEST_STRATEGY.md; DECISION_REGISTER.md; IMPLEMENTATION_GUARDRAILS.md; FEATURE_PRESERVATION_MATRIX.md; P0_01_COMPLETION_REPORT.md | F-DOC: D01/D02/D03 and scope reviewed; 33 classifications preserved; D06 formulas remain unresolved and untouched. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |

### 2. CORE IMPLEMENTATION PRINCIPLE

| ID | Requirement (owner text) | Status | Files/modules (current audited implementation) | Required verification / evidence | Remaining issues |
|---|---|---|---|---|---|
| R02.01 | P0-02 is a SECURITY HARDENING phase, not a product rebuild. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js | F-BOUNDARY: Shared trusted principal → ownership/capability guard → preserved handler; real two-tenant HTTP/socket positive and denial tests. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R02.02 | The objective is: | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js | F-BOUNDARY: Shared trusted principal → ownership/capability guard → preserved handler; real two-tenant HTTP/socket positive and denial tests. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R02.03 | **Preserve existing Reztro functionality while introducing production-oriented authentication, authorization, tenant isolation, and realtime security.** | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js | F-BOUNDARY: Shared trusted principal → ownership/capability guard → preserved handler; real two-tenant HTTP/socket positive and denial tests. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R02.04 | Do not rewrite existing business logic merely because security needs to be introduced. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js | F-BOUNDARY: Shared trusted principal → ownership/capability guard → preserved handler; real two-tenant HTTP/socket positive and denial tests. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R02.05 | Prefer protecting existing business operations with reusable server-side security middleware and trusted request context. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js | F-BOUNDARY: Shared trusted principal → ownership/capability guard → preserved handler; real two-tenant HTTP/socket positive and denial tests. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R02.06 | The intended architecture is: | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js | F-BOUNDARY: Shared trusted principal → ownership/capability guard → preserved handler; real two-tenant HTTP/socket positive and denial tests. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R02.07 | Client Request / Socket Connection ↓ Authentication ↓ Server-managed Session / Guest Capability ↓ Trusted Principal ↓ Tenant / Resource Scope ↓ Server-derived Capabilities ↓ Authorization ↓ Existing Business Operation | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js | F-BOUNDARY: Shared trusted principal → ownership/capability guard → preserved handler; real two-tenant HTTP/socket positive and denial tests. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R02.08 | Client-provided restaurantId, tenantId, role, permissions, or other identity claims must never establish authorization. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js | F-BOUNDARY: Shared trusted principal → ownership/capability guard → preserved handler; real two-tenant HTTP/socket positive and denial tests. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R02.09 | Security must fail closed. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js | F-BOUNDARY: Shared trusted principal → ownership/capability guard → preserved handler; real two-tenant HTTP/socket positive and denial tests. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |

### 3. MANDATORY EXISTING FUNCTIONALITY PRESERVATION

| ID | Requirement (owner text) | Status | Files/modules (current audited implementation) | Required verification / evidence | Remaining issues |
|---|---|---|---|---|---|
| R03.01 | Existing features must not be silently removed, rewritten, or degraded. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-PRESERVE: Caller/consumer and source diff review; actual ordering, kitchen, admin, guest closure and force-close browser regressions; changed contracts listed below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R03.02 | Before changing a module: | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-PRESERVE: Caller/consumer and source diff review; actual ordering, kitchen, admin, guest closure and force-close browser regressions; changed contracts listed below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R03.03 | Identify its current callers and consumers. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-PRESERVE: Caller/consumer and source diff review; actual ordering, kitchen, admin, guest closure and force-close browser regressions; changed contracts listed below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R03.04 | Identify its dependencies and relevant database collections. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-PRESERVE: Caller/consumer and source diff review; actual ordering, kitchen, admin, guest closure and force-close browser regressions; changed contracts listed below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R03.05 | Identify which existing workflows may regress. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-PRESERVE: Caller/consumer and source diff review; actual ordering, kitchen, admin, guest closure and force-close browser regressions; changed contracts listed below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R03.06 | Prefer wrapping existing business operations with authentication/authorization rather than rewriting their internal logic. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-PRESERVE: Caller/consumer and source diff review; actual ordering, kitchen, admin, guest closure and force-close browser regressions; changed contracts listed below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R03.07 | Preserve the current API contract wherever safely possible. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-PRESERVE: Caller/consumer and source diff review; actual ordering, kitchen, admin, guest closure and force-close browser regressions; changed contracts listed below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R03.08 | Where a security-driven contract change is unavoidable, update all affected frontend and backend consumers together. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-PRESERVE: Caller/consumer and source diff review; actual ordering, kitchen, admin, guest closure and force-close browser regressions; changed contracts listed below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R03.09 | Preserve existing data and historical records. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-PRESERVE: Caller/consumer and source diff review; actual ordering, kitchen, admin, guest closure and force-close browser regressions; changed contracts listed below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R03.10 | Test legitimate authorized workflows in addition to unauthorized-access rejection. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-PRESERVE: Caller/consumer and source diff review; actual ordering, kitchen, admin, guest closure and force-close browser regressions; changed contracts listed below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R03.11 | Compare HTTP and Socket.IO inventories before and after implementation. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-PRESERVE: Caller/consumer and source diff review; actual ordering, kitchen, admin, guest closure and force-close browser regressions; changed contracts listed below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R03.12 | Clearly report every intentionally changed legacy behavior. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-PRESERVE: Caller/consumer and source diff review; actual ordering, kitchen, admin, guest closure and force-close browser regressions; changed contracts listed below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R03.13 | Do not modify: | VERIFIED | CODEBASE_CONTEXT.md; PRODUCT_SPEC.md; ENGINEERING_ROADMAP.md; ARCHITECTURE_DECISIONS.md; TEST_STRATEGY.md; DECISION_REGISTER.md; IMPLEMENTATION_GUARDRAILS.md; FEATURE_PRESERVATION_MATRIX.md; P0_01_COMPLETION_REPORT.md; backend/server.js; frontend/src/pages/staff-dashboard/StaffApp.tsx | F-PRESERVE: Diff review confirms no formula, pricing, settlement or KDS lifecycle redesign; billingMath, InvoicePreview and calculation engines byte-identical to HEAD. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R03.14 | Billing formulas. | VERIFIED | CODEBASE_CONTEXT.md; PRODUCT_SPEC.md; ENGINEERING_ROADMAP.md; ARCHITECTURE_DECISIONS.md; TEST_STRATEGY.md; DECISION_REGISTER.md; IMPLEMENTATION_GUARDRAILS.md; FEATURE_PRESERVATION_MATRIX.md; P0_01_COMPLETION_REPORT.md; backend/server.js; frontend/src/pages/staff-dashboard/StaffApp.tsx | F-PRESERVE: Diff review confirms no formula, pricing, settlement or KDS lifecycle redesign; billingMath, InvoicePreview and calculation engines byte-identical to HEAD. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R03.15 | Payment calculations. | VERIFIED | CODEBASE_CONTEXT.md; PRODUCT_SPEC.md; ENGINEERING_ROADMAP.md; ARCHITECTURE_DECISIONS.md; TEST_STRATEGY.md; DECISION_REGISTER.md; IMPLEMENTATION_GUARDRAILS.md; FEATURE_PRESERVATION_MATRIX.md; P0_01_COMPLETION_REPORT.md; backend/server.js; frontend/src/pages/staff-dashboard/StaffApp.tsx | F-PRESERVE: Diff review confirms no formula, pricing, settlement or KDS lifecycle redesign; billingMath, InvoicePreview and calculation engines byte-identical to HEAD. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R03.16 | Order pricing. | VERIFIED | CODEBASE_CONTEXT.md; PRODUCT_SPEC.md; ENGINEERING_ROADMAP.md; ARCHITECTURE_DECISIONS.md; TEST_STRATEGY.md; DECISION_REGISTER.md; IMPLEMENTATION_GUARDRAILS.md; FEATURE_PRESERVATION_MATRIX.md; P0_01_COMPLETION_REPORT.md; backend/server.js; frontend/src/pages/staff-dashboard/StaffApp.tsx | F-PRESERVE: Diff review confirms no formula, pricing, settlement or KDS lifecycle redesign; billingMath, InvoicePreview and calculation engines byte-identical to HEAD. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R03.17 | Kitchen lifecycle transitions. | VERIFIED | CODEBASE_CONTEXT.md; PRODUCT_SPEC.md; ENGINEERING_ROADMAP.md; ARCHITECTURE_DECISIONS.md; TEST_STRATEGY.md; DECISION_REGISTER.md; IMPLEMENTATION_GUARDRAILS.md; FEATURE_PRESERVATION_MATRIX.md; P0_01_COMPLETION_REPORT.md; backend/server.js; frontend/src/pages/staff-dashboard/StaffApp.tsx | F-PRESERVE: Diff review confirms no formula, pricing, settlement or KDS lifecycle redesign; billingMath, InvoicePreview and calculation engines byte-identical to HEAD. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R03.18 | Inventory calculation logic. | VERIFIED | CODEBASE_CONTEXT.md; PRODUCT_SPEC.md; ENGINEERING_ROADMAP.md; ARCHITECTURE_DECISIONS.md; TEST_STRATEGY.md; DECISION_REGISTER.md; IMPLEMENTATION_GUARDRAILS.md; FEATURE_PRESERVATION_MATRIX.md; P0_01_COMPLETION_REPORT.md; backend/server.js; frontend/src/pages/staff-dashboard/StaffApp.tsx | F-PRESERVE: Diff review confirms no formula, pricing, settlement or KDS lifecycle redesign; billingMath, InvoicePreview and calculation engines byte-identical to HEAD. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R03.19 | Promotion or loyalty calculation logic. | VERIFIED | CODEBASE_CONTEXT.md; PRODUCT_SPEC.md; ENGINEERING_ROADMAP.md; ARCHITECTURE_DECISIONS.md; TEST_STRATEGY.md; DECISION_REGISTER.md; IMPLEMENTATION_GUARDRAILS.md; FEATURE_PRESERVATION_MATRIX.md; P0_01_COMPLETION_REPORT.md; backend/server.js; frontend/src/pages/staff-dashboard/StaffApp.tsx | F-PRESERVE: Diff review confirms no formula, pricing, settlement or KDS lifecycle redesign; billingMath, InvoicePreview and calculation engines byte-identical to HEAD. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R03.20 | Existing menu/cart business rules. | VERIFIED | CODEBASE_CONTEXT.md; PRODUCT_SPEC.md; ENGINEERING_ROADMAP.md; ARCHITECTURE_DECISIONS.md; TEST_STRATEGY.md; DECISION_REGISTER.md; IMPLEMENTATION_GUARDRAILS.md; FEATURE_PRESERVATION_MATRIX.md; P0_01_COMPLETION_REPORT.md; backend/server.js; frontend/src/pages/staff-dashboard/StaffApp.tsx | F-PRESERVE: Diff review confirms no formula, pricing, settlement or KDS lifecycle redesign; billingMath, InvoicePreview and calculation engines byte-identical to HEAD. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R03.21 | Existing UI appearance beyond security integration requirements. | VERIFIED | CODEBASE_CONTEXT.md; PRODUCT_SPEC.md; ENGINEERING_ROADMAP.md; ARCHITECTURE_DECISIONS.md; TEST_STRATEGY.md; DECISION_REGISTER.md; IMPLEMENTATION_GUARDRAILS.md; FEATURE_PRESERVATION_MATRIX.md; P0_01_COMPLETION_REPORT.md; backend/server.js; frontend/src/pages/staff-dashboard/StaffApp.tsx | F-PRESERVE: Diff review confirms no formula, pricing, settlement or KDS lifecycle redesign; billingMath, InvoicePreview and calculation engines byte-identical to HEAD. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R03.22 | Do not delete existing APIs solely because their current authentication is insecure. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/inventoryEngine.js; backend/rewardsEngine.js | F-DEFER: Routes/source retained; server gates cover endpoints, helpers, timers and inventory/loyalty callbacks; no business policy invented. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R03.23 | Secure approved operational functionality. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/inventoryEngine.js; backend/rewardsEngine.js | F-DEFER: Routes/source retained; server gates cover endpoints, helpers, timers and inventory/loyalty callbacks; no business policy invented. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R03.24 | If an incomplete or deferred endpoint cannot be safely exposed, server-disable it while preserving its implementation, data, and documented product intent. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/inventoryEngine.js; backend/rewardsEngine.js | F-DEFER: Routes/source retained; server gates cover endpoints, helpers, timers and inventory/loyalty callbacks; no business policy invented. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R03.25 | **DEFERRED DOES NOT MEAN DELETED.** | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/inventoryEngine.js; backend/rewardsEngine.js | F-DEFER: Routes/source retained; server gates cover endpoints, helpers, timers and inventory/loyalty callbacks; no business policy invented. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R03.26 | If a security implementation requires changing unrelated business rules, financial logic, or persistent data structures beyond approved P0-02 scope, stop and request clarification. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/inventoryEngine.js; backend/rewardsEngine.js | F-DEFER: Routes/source retained; server gates cover endpoints, helpers, timers and inventory/loyalty callbacks; no business policy invented. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R03.27 | Do not claim zero regression without verification. | VERIFIED | frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs; this matrix | F-LIMITS: Actual passing workflows are specified; no blanket zero-regression or production-readiness claim. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |

### 4. PRODUCTION ENGINEERING STANDARD

| ID | Requirement (owner text) | Status | Files/modules (current audited implementation) | Required verification / evidence | Remaining issues |
|---|---|---|---|---|---|
| R04.01 | All newly introduced code must be production-oriented. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-REVIEW: Runtime/source and credential/session tests: scrypt, opaque cookies and current membership; legacy handlers intercepted, no plaintext/localStorage authority. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R04.02 | Do not implement: | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-REVIEW: Runtime/source and credential/session tests: scrypt, opaque cookies and current membership; legacy handlers intercepted, no plaintext/localStorage authority. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R04.03 | Demo authentication. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-REVIEW: Runtime/source and credential/session tests: scrypt, opaque cookies and current membership; legacy handlers intercepted, no plaintext/localStorage authority. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R04.04 | Temporary authentication bypasses. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-REVIEW: Runtime/source and credential/session tests: scrypt, opaque cookies and current membership; legacy handlers intercepted, no plaintext/localStorage authority. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R04.05 | Fake authorization middleware. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-REVIEW: Runtime/source and credential/session tests: scrypt, opaque cookies and current membership; legacy handlers intercepted, no plaintext/localStorage authority. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R04.06 | Hardcoded passwords. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-REVIEW: Runtime/source and credential/session tests: scrypt, opaque cookies and current membership; legacy handlers intercepted, no plaintext/localStorage authority. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R04.07 | Hardcoded tenant IDs. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-REVIEW: Runtime/source and credential/session tests: scrypt, opaque cookies and current membership; legacy handlers intercepted, no plaintext/localStorage authority. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R04.08 | Hardcoded session tokens. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-REVIEW: Runtime/source and credential/session tests: scrypt, opaque cookies and current membership; legacy handlers intercepted, no plaintext/localStorage authority. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R04.09 | Insecure fallback secrets. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-REVIEW: Runtime/source and credential/session tests: scrypt, opaque cookies and current membership; legacy handlers intercepted, no plaintext/localStorage authority. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R04.10 | Plaintext password verification fallbacks. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-REVIEW: Runtime/source and credential/session tests: scrypt, opaque cookies and current membership; legacy handlers intercepted, no plaintext/localStorage authority. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R04.11 | Client-controlled roles or capabilities. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-REVIEW: Runtime/source and credential/session tests: scrypt, opaque cookies and current membership; legacy handlers intercepted, no plaintext/localStorage authority. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R04.12 | Browser localStorage as the authoritative authentication source. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-REVIEW: Runtime/source and credential/session tests: scrypt, opaque cookies and current membership; legacy handlers intercepted, no plaintext/localStorage authority. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R04.13 | Wildcard authenticated CORS. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; backend/config/runtime.js | F-ORIGIN: Exact-origin configuration and cookie/CSRF enforcement; missing auth and socket origin/room denials exercised. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R04.14 | Disabled TLS verification. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; backend/config/runtime.js | F-ORIGIN: Exact-origin configuration and cookie/CSRF enforcement; missing auth and socket origin/room denials exercised. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R04.15 | Unauthenticated Socket.IO tenant rooms. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; backend/config/runtime.js | F-ORIGIN: Exact-origin configuration and cookie/CSRF enforcement; missing auth and socket origin/room denials exercised. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R04.16 | Frontend-only route authorization. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; backend/config/runtime.js | F-ORIGIN: Exact-origin configuration and cookie/CSRF enforcement; missing auth and socket origin/room denials exercised. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R04.17 | Silent security errors. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-REVIEW: Sanitized status/code errors and visible session recovery; source search found no reachable required-security TODO or bypass. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R04.18 | TODO placeholders for required P0-02 security behavior. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-REVIEW: Sanitized status/code errors and visible session recovery; source search found no reachable required-security TODO or bypass. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R04.19 | Prefer the smallest production-quality implementation that completely satisfies the current phase. | VERIFIED | CODEBASE_CONTEXT.md; PRODUCT_SPEC.md; ENGINEERING_ROADMAP.md; ARCHITECTURE_DECISIONS.md; TEST_STRATEGY.md; DECISION_REGISTER.md; IMPLEMENTATION_GUARDRAILS.md; FEATURE_PRESERVATION_MATRIX.md; P0_01_COMPLETION_REPORT.md; backend/security.js; backend/security-policy.js; backend/security-realtime.js | F-PRESERVE: Existing Node/React/Firestore stack and helpers reused; three concrete F findings only, no framework/database cleanup. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R04.20 | Do not choose a shortcut that knowingly introduces security, maintainability, data-integrity, or correctness debt. | VERIFIED | CODEBASE_CONTEXT.md; PRODUCT_SPEC.md; ENGINEERING_ROADMAP.md; ARCHITECTURE_DECISIONS.md; TEST_STRATEGY.md; DECISION_REGISTER.md; IMPLEMENTATION_GUARDRAILS.md; FEATURE_PRESERVATION_MATRIX.md; P0_01_COMPLETION_REPORT.md; backend/security.js; backend/security-policy.js; backend/security-realtime.js | F-PRESERVE: Existing Node/React/Firestore stack and helpers reused; three concrete F findings only, no framework/database cleanup. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R04.21 | Follow the existing React/Vite, Express/Node, Firebase Admin/Firestore and Socket.IO architecture. | VERIFIED | CODEBASE_CONTEXT.md; PRODUCT_SPEC.md; ENGINEERING_ROADMAP.md; ARCHITECTURE_DECISIONS.md; TEST_STRATEGY.md; DECISION_REGISTER.md; IMPLEMENTATION_GUARDRAILS.md; FEATURE_PRESERVATION_MATRIX.md; P0_01_COMPLETION_REPORT.md; backend/security.js; backend/security-policy.js; backend/security-realtime.js | F-PRESERVE: Existing Node/React/Firestore stack and helpers reused; three concrete F findings only, no framework/database cleanup. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R04.22 | Do not rewrite the framework or database. | VERIFIED | CODEBASE_CONTEXT.md; PRODUCT_SPEC.md; ENGINEERING_ROADMAP.md; ARCHITECTURE_DECISIONS.md; TEST_STRATEGY.md; DECISION_REGISTER.md; IMPLEMENTATION_GUARDRAILS.md; FEATURE_PRESERVATION_MATRIX.md; P0_01_COMPLETION_REPORT.md; backend/security.js; backend/security-policy.js; backend/security-realtime.js | F-PRESERVE: Existing Node/React/Firestore stack and helpers reused; three concrete F findings only, no framework/database cleanup. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |

### 5. PRE-IMPLEMENTATION SAFETY CHECK

| ID | Requirement (owner text) | Status | Files/modules (current audited implementation) | Required verification / evidence | Remaining issues |
|---|---|---|---|---|---|
| R05.01 | Before modifying application code: | VERIFIED | backend/scripts/run-tests.cjs; backend/test/baseline.test.cjs; .gitignore | F-SAFE: Full git status/index inspected; HEAD b863cad and baseline 3a75fed preserved; credential/env filenames untracked and ignored. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R05.02 | Inspect Git status. | VERIFIED | backend/scripts/run-tests.cjs; backend/test/baseline.test.cjs; .gitignore | F-SAFE: Full git status/index inspected; HEAD b863cad and baseline 3a75fed preserved; credential/env filenames untracked and ignored. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R05.03 | Preserve the existing checkpoint/history. | VERIFIED | backend/scripts/run-tests.cjs; backend/test/baseline.test.cjs; .gitignore | F-SAFE: Full git status/index inspected; HEAD b863cad and baseline 3a75fed preserved; credential/env filenames untracked and ignored. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R05.04 | Verify no credentials or private environment files are tracked or staged. | VERIFIED | backend/scripts/run-tests.cjs; backend/test/baseline.test.cjs; .gitignore | F-SAFE: Full git status/index inspected; HEAD b863cad and baseline 3a75fed preserved; credential/env filenames untracked and ignored. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R05.05 | Preserve the verified Firestore emulator recovery changes. | VERIFIED | backend/scripts/run-tests.cjs; backend/test/baseline.test.cjs; .gitignore | F-SAFE: Full git status/index inspected; HEAD b863cad and baseline 3a75fed preserved; credential/env filenames untracked and ignored. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R05.06 | Confirm integration tests cannot access production Firestore. | VERIFIED | backend/config/runtime.js; backend/scripts/run-emulator.cjs; backend/test/network-guard.cjs | F-SAFE: Actual Java21 emulator run uses demo-reztro-test at 127.0.0.1:8085; configuration, network and credential-read guards fail closed. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R05.07 | Confirm a disposable project and loopback emulator are configured. | VERIFIED | backend/config/runtime.js; backend/scripts/run-emulator.cjs; backend/test/network-guard.cjs | F-SAFE: Actual Java21 emulator run uses demo-reztro-test at 127.0.0.1:8085; configuration, network and credential-read guards fail closed. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R05.08 | Verify the temporary Java runtime is available before rerunning emulator tests. | VERIFIED | backend/config/runtime.js; backend/scripts/run-emulator.cjs; backend/test/network-guard.cjs | F-SAFE: Actual Java21 emulator run uses demo-reztro-test at 127.0.0.1:8085; configuration, network and credential-read guards fail closed. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R05.09 | The previously modified test files must be preserved: | VERIFIED | backend/scripts/run-tests.cjs; backend/test/baseline.test.cjs; this matrix | F-SAFE: Previous test safeguards preserved; only approved commands ran; no live probe, production access or index/history mutation. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R05.10 | `backend/scripts/run-tests.cjs` | VERIFIED | backend/scripts/run-tests.cjs; backend/test/baseline.test.cjs; this matrix | F-SAFE: Previous test safeguards preserved; only approved commands ran; no live probe, production access or index/history mutation. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R05.11 | `backend/test/baseline.test.cjs` | VERIFIED | backend/scripts/run-tests.cjs; backend/test/baseline.test.cjs; this matrix | F-SAFE: Previous test safeguards preserved; only approved commands ran; no live probe, production access or index/history mutation. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R05.12 | Do not run the previously identified live-write probe `backend/test.js`. | VERIFIED | backend/scripts/run-tests.cjs; backend/test/baseline.test.cjs; this matrix | F-SAFE: Previous test safeguards preserved; only approved commands ran; no live probe, production access or index/history mutation. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R05.13 | Do not access production infrastructure or run production migrations. | VERIFIED | backend/scripts/run-tests.cjs; backend/test/baseline.test.cjs; this matrix | F-SAFE: Previous test safeguards preserved; only approved commands ran; no live probe, production access or index/history mutation. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R05.14 | A new Git commit is not a prerequisite for implementation if local environment restrictions prevent it. Preserve the existing changes and report their status. | VERIFIED | backend/scripts/run-tests.cjs; backend/test/baseline.test.cjs; this matrix | F-SAFE: Previous test safeguards preserved; only approved commands ran; no live probe, production access or index/history mutation. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |

### 6. AUTHENTICATION ARCHITECTURE

| ID | Requirement (owner text) | Status | Files/modules (current audited implementation) | Required verification / evidence | Remaining issues |
|---|---|---|---|---|---|
| R06.01 | Implement a unified server-side authentication model. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; backend/test/security.test.cjs | F-AUTH: createSecurity/fromRequest/principalFrom and shared HTTP/socket consumers reviewed; principal/capabilities, disabled membership, scoped guest and assignment tests pass. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R06.02 | Create a trusted authenticated principal representation supporting: | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; backend/test/security.test.cjs | F-AUTH: createSecurity/fromRequest/principalFrom and shared HTTP/socket consumers reviewed; principal/capabilities, disabled membership, scoped guest and assignment tests pass. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R06.03 | User/principal identity. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; backend/test/security.test.cjs | F-AUTH: createSecurity/fromRequest/principalFrom and shared HTTP/socket consumers reviewed; principal/capabilities, disabled membership, scoped guest and assignment tests pass. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R06.04 | Tenant membership. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; backend/test/security.test.cjs | F-AUTH: createSecurity/fromRequest/principalFrom and shared HTTP/socket consumers reviewed; principal/capabilities, disabled membership, scoped guest and assignment tests pass. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R06.05 | Staff/admin identity. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; backend/test/security.test.cjs | F-AUTH: createSecurity/fromRequest/principalFrom and shared HTTP/socket consumers reviewed; principal/capabilities, disabled membership, scoped guest and assignment tests pass. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R06.06 | Server-derived role. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; backend/test/security.test.cjs | F-AUTH: createSecurity/fromRequest/principalFrom and shared HTTP/socket consumers reviewed; principal/capabilities, disabled membership, scoped guest and assignment tests pass. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R06.07 | Server-derived capabilities. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; backend/test/security.test.cjs | F-AUTH: createSecurity/fromRequest/principalFrom and shared HTTP/socket consumers reviewed; principal/capabilities, disabled membership, scoped guest and assignment tests pass. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R06.08 | Authentication session identity. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; backend/test/security.test.cjs | F-AUTH: createSecurity/fromRequest/principalFrom and shared HTTP/socket consumers reviewed; principal/capabilities, disabled membership, scoped guest and assignment tests pass. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R06.09 | Session expiration and revocation state. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; backend/test/security.test.cjs | F-AUTH: createSecurity/fromRequest/principalFrom and shared HTTP/socket consumers reviewed; principal/capabilities, disabled membership, scoped guest and assignment tests pass. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R06.10 | Applicable resource/assignment scope. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; backend/test/security.test.cjs | F-AUTH: createSecurity/fromRequest/principalFrom and shared HTTP/socket consumers reviewed; principal/capabilities, disabled membership, scoped guest and assignment tests pass. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R06.11 | Centralize authentication context creation. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; backend/test/security.test.cjs | F-AUTH: createSecurity/fromRequest/principalFrom and shared HTTP/socket consumers reviewed; principal/capabilities, disabled membership, scoped guest and assignment tests pass. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R06.12 | Do not duplicate authentication parsing across individual route handlers. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; backend/test/security.test.cjs | F-AUTH: createSecurity/fromRequest/principalFrom and shared HTTP/socket consumers reviewed; principal/capabilities, disabled membership, scoped guest and assignment tests pass. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R06.13 | Protected route handlers should receive trusted context from reusable middleware/services. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; backend/test/security.test.cjs | F-AUTH: createSecurity/fromRequest/principalFrom and shared HTTP/socket consumers reviewed; principal/capabilities, disabled membership, scoped guest and assignment tests pass. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |

### 7. STAFF AND ADMIN LOGIN

| ID | Requirement (owner text) | Status | Files/modules (current audited implementation) | Required verification / evidence | Remaining issues |
|---|---|---|---|---|---|
| R07.01 | Implement authentication according to approved D03. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs | F-AUTH: Salted scrypt, controlled service/actual CLI reset and invalidation tests; login and logout exercised via real HTTP/browser. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R07.02 | Required: | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs | F-AUTH: Salted scrypt, controlled service/actual CLI reset and invalidation tests; login and logout exercised via real HTTP/browser. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R07.03 | Controlled staff/admin provisioning. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs | F-AUTH: Salted scrypt, controlled service/actual CLI reset and invalidation tests; login and logout exercised via real HTTP/browser. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R07.04 | Secure password storage. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs | F-AUTH: Salted scrypt, controlled service/actual CLI reset and invalidation tests; login and logout exercised via real HTTP/browser. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R07.05 | Secure password verification. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs | F-AUTH: Salted scrypt, controlled service/actual CLI reset and invalidation tests; login and logout exercised via real HTTP/browser. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R07.06 | Server-managed authenticated sessions. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs | F-AUTH: Salted scrypt, controlled service/actual CLI reset and invalidation tests; login and logout exercised via real HTTP/browser. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R07.07 | Revocable sessions. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs | F-AUTH: Salted scrypt, controlled service/actual CLI reset and invalidation tests; login and logout exercised via real HTTP/browser. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R07.08 | HttpOnly cookie-based authentication where supported by the validated deployment environment. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-AUTH: HttpOnly/Strict cookie assertions, production Secure config assertion, expiry/logout/disabled-account HTTP and browser tests. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R07.09 | Secure cookie configuration in production. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-AUTH: HttpOnly/Strict cookie assertions, production Secure config assertion, expiry/logout/disabled-account HTTP and browser tests. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R07.10 | Appropriate SameSite configuration. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-AUTH: HttpOnly/Strict cookie assertions, production Secure config assertion, expiry/logout/disabled-account HTTP and browser tests. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R07.11 | Explicit expiration. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-AUTH: HttpOnly/Strict cookie assertions, production Secure config assertion, expiry/logout/disabled-account HTTP and browser tests. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R07.12 | Logout invalidation. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-AUTH: HttpOnly/Strict cookie assertions, production Secure config assertion, expiry/logout/disabled-account HTTP and browser tests. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R07.13 | Disabled/revoked account handling. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-AUTH: HttpOnly/Strict cookie assertions, production Secure config assertion, expiry/logout/disabled-account HTTP and browser tests. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R07.14 | Server-side session validation. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-AUTH: HttpOnly/Strict cookie assertions, production Secure config assertion, expiry/logout/disabled-account HTTP and browser tests. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R07.15 | Select an appropriate established password hashing library/algorithm compatible with the current Node deployment. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs | F-AUTH: Node crypto scrypt N131072/r8/p1, random salt and timingSafeEqual; no hash/raw credential in public principal or audit; invalid password tests. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R07.16 | Do not store plaintext passwords or introduce reversible password encryption. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs | F-AUTH: Node crypto scrypt N131072/r8/p1, random salt and timingSafeEqual; no hash/raw credential in public principal or audit; invalid password tests. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R07.17 | Do not expose password hashes through API responses. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs | F-AUTH: Node crypto scrypt N131072/r8/p1, random salt and timingSafeEqual; no hash/raw credential in public principal or audit; invalid password tests. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R07.18 | If legacy records contain plaintext credentials, implement and document a controlled migration/password-reset strategy. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; ARCHITECTURE_DECISIONS.md | F-PROVISION: Actual CLI re-provision/reset rejects old password/session, removes legacy credential fields and preserves profile/history marker; deployment migration not executed. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R07.19 | Do not silently retain plaintext fallback authentication. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; ARCHITECTURE_DECISIONS.md | F-PROVISION: Actual CLI re-provision/reset rejects old password/session, removes legacy credential fields and preserves profile/history marker; deployment migration not executed. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R07.20 | Preserve historical staff/user records. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; ARCHITECTURE_DECISIONS.md | F-PROVISION: Actual CLI re-provision/reset rejects old password/session, removes legacy credential fields and preserves profile/history marker; deployment migration not executed. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R07.21 | The weak legacy Google tokeninfo authentication path must be safely disabled/deferred unless it can be secured within the approved architecture without expanding scope. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; frontend/src/pages/admin/LoginPage/Login.tsx | F-DEFER: Google/public signup/phone identity paths intercepted as disabled; source retained and controlled recovery notice displayed. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R07.22 | Preserve its future product intent. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; frontend/src/pages/admin/LoginPage/Login.tsx | F-DEFER: Google/public signup/phone identity paths intercepted as disabled; source retained and controlled recovery notice displayed. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |

### 8. SESSION SECURITY

| ID | Requirement (owner text) | Status | Files/modules (current audited implementation) | Required verification / evidence | Remaining issues |
|---|---|---|---|---|---|
| R08.01 | Implement server-managed, revocable authenticated sessions. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs | F-AUTH: Hashed 256-bit token lookup, 4h expiry/current version checks, single/all-session logout and disable tests. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R08.02 | Required properties: | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs | F-AUTH: Hashed 256-bit token lookup, 4h expiry/current version checks, single/all-session logout and disable tests. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R08.03 | Cryptographically unpredictable session identifier. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs | F-AUTH: Hashed 256-bit token lookup, 4h expiry/current version checks, single/all-session logout and disable tests. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R08.04 | Secure server-side session validation. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs | F-AUTH: Hashed 256-bit token lookup, 4h expiry/current version checks, single/all-session logout and disable tests. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R08.05 | Explicit expiration. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs | F-AUTH: Hashed 256-bit token lookup, 4h expiry/current version checks, single/all-session logout and disable tests. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R08.06 | Logout invalidation. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs | F-AUTH: Hashed 256-bit token lookup, 4h expiry/current version checks, single/all-session logout and disable tests. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R08.07 | Single-session or user-wide revocation where appropriate. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs | F-AUTH: Hashed 256-bit token lookup, 4h expiry/current version checks, single/all-session logout and disable tests. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R08.08 | Disabled account revocation behavior. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs | F-AUTH: Hashed 256-bit token lookup, 4h expiry/current version checks, single/all-session logout and disable tests. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R08.09 | No tokens in URLs. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-REVIEW: Tokens remain HttpOnly/in-memory server context, never URL/log authority; source scan and audit secrecy regression; no production test bypass. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R08.10 | No raw session tokens in logs. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-REVIEW: Tokens remain HttpOnly/in-memory server context, never URL/log authority; source scan and audit secrecy regression; no production test bypass. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R08.11 | No hardcoded fallback secrets. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-REVIEW: Tokens remain HttpOnly/in-memory server context, never URL/log authority; source scan and audit secrecy regression; no production test bypass. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R08.12 | No unauthenticated development bypass in production. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-REVIEW: Tokens remain HttpOnly/in-memory server context, never URL/log authority; source scan and audit secrecy regression; no production test bypass. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R08.13 | If using Firestore for session persistence, document the schema, expiration behavior, lookup strategy and cleanup requirements. | VERIFIED | ARCHITECTURE_DECISIONS.md; backend/security.js | F-SCHEMA: Firestore schema, digest lookups, expiry independent of cleanup, TTL/retention deployment steps recorded; no Redis activation. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R08.14 | Avoid unnecessary distributed infrastructure. | VERIFIED | ARCHITECTURE_DECISIONS.md; backend/security.js | F-SCHEMA: Firestore schema, digest lookups, expiry independent of cleanup, TTL/retention deployment steps recorded; no Redis activation. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |

### 9. TENANT ISOLATION

| ID | Requirement (owner text) | Status | Files/modules (current audited implementation) | Required verification / evidence | Remaining issues |
|---|---|---|---|---|---|
| R09.01 | Tenant isolation is mandatory. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-OWNERSHIP: Real HTTP foreign path/body/query/document sweep plus malformed bill/parent tests; every socket command and protected audience tested across tenants. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R09.02 | Every protected business operation must derive the authorized tenant/resource scope from trusted server context. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-OWNERSHIP: Real HTTP foreign path/body/query/document sweep plus malformed bill/parent tests; every socket command and protected audience tested across tenants. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R09.03 | A user from restaurant/tenant A must not be able to access restaurant/tenant B by changing: | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-OWNERSHIP: Real HTTP foreign path/body/query/document sweep plus malformed bill/parent tests; every socket command and protected audience tested across tenants. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R09.04 | URL parameters. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-OWNERSHIP: Real HTTP foreign path/body/query/document sweep plus malformed bill/parent tests; every socket command and protected audience tested across tenants. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R09.05 | Request body. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-OWNERSHIP: Real HTTP foreign path/body/query/document sweep plus malformed bill/parent tests; every socket command and protected audience tested across tenants. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R09.06 | Query parameters. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-OWNERSHIP: Real HTTP foreign path/body/query/document sweep plus malformed bill/parent tests; every socket command and protected audience tested across tenants. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R09.07 | Socket payloads. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-OWNERSHIP: Real HTTP foreign path/body/query/document sweep plus malformed bill/parent tests; every socket command and protected audience tested across tenants. Previous evidence: D-2026-09-29 below: actual Socket.IO clients + disposable Firestore, 42/42 overall (15 socket subtests); 12/12 baseline; syntax and inventory pass. Every command and event policy family covered; source/consumer review recorded below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R09.08 | Room names. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-OWNERSHIP: Real HTTP foreign path/body/query/document sweep plus malformed bill/parent tests; every socket command and protected audience tested across tenants. Previous evidence: D-2026-09-29 below: actual Socket.IO clients + disposable Firestore, 42/42 overall (15 socket subtests); 12/12 baseline; syntax and inventory pass. Every command and event policy family covered; source/consumer review recorded below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R09.09 | Client-side role or restaurant identifiers. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-OWNERSHIP: Real HTTP foreign path/body/query/document sweep plus malformed bill/parent tests; every socket command and protected audience tested across tenants. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R09.10 | Verify ownership and scope of the requested resource server-side. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-OWNERSHIP: Real HTTP foreign path/body/query/document sweep plus malformed bill/parent tests; every socket command and protected audience tested across tenants. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R09.11 | Prevent unauthorized cross-tenant reads and writes. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-OWNERSHIP: Real HTTP foreign path/body/query/document sweep plus malformed bill/parent tests; every socket command and protected audience tested across tenants. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R09.12 | Owner privileges must remain tenant-scoped. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-OWNERSHIP: Real HTTP foreign path/body/query/document sweep plus malformed bill/parent tests; every socket command and protected audience tested across tenants. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R09.13 | Do not implement the future founder/global admin panel during P0-02. | VERIFIED | CODEBASE_CONTEXT.md; PRODUCT_SPEC.md; ENGINEERING_ROADMAP.md; ARCHITECTURE_DECISIONS.md; TEST_STRATEGY.md; DECISION_REGISTER.md; IMPLEMENTATION_GUARDRAILS.md; FEATURE_PRESERVATION_MATRIX.md; P0_01_COMPLETION_REPORT.md; backend/security.js; backend/security-policy.js; backend/security-realtime.js | F-PRESERVE: Owner is tenant scoped; no founder/global administration implementation; multi-outlet intent remains preserved. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R09.14 | Preserve the architecture required for that future feature. | VERIFIED | CODEBASE_CONTEXT.md; PRODUCT_SPEC.md; ENGINEERING_ROADMAP.md; ARCHITECTURE_DECISIONS.md; TEST_STRATEGY.md; DECISION_REGISTER.md; IMPLEMENTATION_GUARDRAILS.md; FEATURE_PRESERVATION_MATRIX.md; P0_01_COMPLETION_REPORT.md; backend/security.js; backend/security-policy.js; backend/security-realtime.js | F-PRESERVE: Owner is tenant scoped; no founder/global administration implementation; multi-outlet intent remains preserved. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |

### 10. RBAC AND CAPABILITIES

| ID | Requirement (owner text) | Status | Files/modules (current audited implementation) | Required verification / evidence | Remaining issues |
|---|---|---|---|---|---|
| R10.01 | Implement reusable server-derived authorization according to D02. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-GUEST: QR enrollment/order/bill/help/payment request positive tests; staff/finance/foreign sitting denial; phone does not authenticate. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R10.02 | CUSTOMER | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-GUEST: QR enrollment/order/bill/help/payment request positive tests; staff/finance/foreign sitting denial; phone does not authenticate. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R10.03 | Authorized table/session access. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-GUEST: QR enrollment/order/bill/help/payment request positive tests; staff/finance/foreign sitting denial; phone does not authenticate. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R10.04 | Menu browsing. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-GUEST: QR enrollment/order/bill/help/payment request positive tests; staff/finance/foreign sitting denial; phone does not authenticate. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R10.05 | Permitted ordering. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-GUEST: QR enrollment/order/bill/help/payment request positive tests; staff/finance/foreign sitting denial; phone does not authenticate. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R10.06 | Permitted shared bill view. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-GUEST: QR enrollment/order/bill/help/payment request positive tests; staff/finance/foreign sitting denial; phone does not authenticate. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R10.07 | Assistance/payment request. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-GUEST: QR enrollment/order/bill/help/payment request positive tests; staff/finance/foreign sitting denial; phone does not authenticate. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R10.08 | No staff/admin authority. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-GUEST: QR enrollment/order/bill/help/payment request positive tests; staff/finance/foreign sitting denial; phone does not authenticate. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R10.09 | No payment settlement authority. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-GUEST: QR enrollment/order/bill/help/payment request positive tests; staff/finance/foreign sitting denial; phone does not authenticate. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R10.10 | FLOOR STAFF / WAITER | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-ROLE: Assigned floor join/order and service/payment escalation; kitchen/owner/payment restrictions; explicit waiter cashier grant only; expired assignment denies. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R10.11 | Assigned operational scope. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-ROLE: Assigned floor join/order and service/payment escalation; kitchen/owner/payment restrictions; explicit waiter cashier grant only; expired assignment denies. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R10.12 | Order creation. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-ROLE: Assigned floor join/order and service/payment escalation; kitchen/owner/payment restrictions; explicit waiter cashier grant only; expired assignment denies. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R10.13 | Table and order handling. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-ROLE: Assigned floor join/order and service/payment escalation; kitchen/owner/payment restrictions; explicit waiter cashier grant only; expired assignment denies. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R10.14 | Service requests. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-ROLE: Assigned floor join/order and service/payment escalation; kitchen/owner/payment restrictions; explicit waiter cashier grant only; expired assignment denies. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R10.15 | Payment handling requests. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-ROLE: Assigned floor join/order and service/payment escalation; kitchen/owner/payment restrictions; explicit waiter cashier grant only; expired assignment denies. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R10.16 | No automatic refund, discount administration or owner privileges. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-ROLE: Assigned floor join/order and service/payment escalation; kitchen/owner/payment restrictions; explicit waiter cashier grant only; expired assignment denies. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R10.17 | KITCHEN | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-ROLE: Kitchen order/preparation positive tests; bill/admin/configuration denial and redacted customer/price projection; browser readiness notifications. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R10.18 | Kitchen/KDS operational scope. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-ROLE: Kitchen order/preparation positive tests; bill/admin/configuration denial and redacted customer/price projection; browser readiness notifications. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R10.19 | Accept/start/ready food as permitted by the existing workflow. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-ROLE: Kitchen order/preparation positive tests; bill/admin/configuration denial and redacted customer/price projection; browser readiness notifications. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R10.20 | No financial administration. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-ROLE: Kitchen order/preparation positive tests; bill/admin/configuration denial and redacted customer/price projection; browser readiness notifications. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R10.21 | No customer-data export. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-ROLE: Kitchen order/preparation positive tests; bill/admin/configuration denial and redacted customer/price projection; browser readiness notifications. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R10.22 | No owner configuration access. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-ROLE: Kitchen order/preparation positive tests; bill/admin/configuration denial and redacted customer/price projection; browser readiness notifications. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R10.23 | MANAGER | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; backend/security-policy.js; backend/server.js; backend/test/security.test.cjs | F-ROLE: Manager dashboard/category management, explicit payment.settle and reasoned force-close verified. New refunds/corrections remain P0-05/P1 domain work. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R10.24 | Outlet operational scope. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; backend/security-policy.js; backend/server.js; backend/test/security.test.cjs | F-ROLE: Manager dashboard/category management, explicit payment.settle and reasoned force-close verified. New refunds/corrections remain P0-05/P1 domain work. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R10.25 | Explicit settlement capability. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; backend/security-policy.js; backend/server.js; backend/test/security.test.cjs | F-ROLE: Manager dashboard/category management, explicit payment.settle and reasoned force-close verified. New refunds/corrections remain P0-05/P1 domain work. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R10.26 | Authorized corrections/reconciliation. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; backend/security-policy.js; backend/server.js; backend/test/security.test.cjs | F-ROLE: Manager dashboard/category management, explicit payment.settle and reasoned force-close verified. New refunds/corrections remain P0-05/P1 domain work. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R10.27 | Sensitive actions require appropriate audit/reason controls. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs | F-QR: Provision/disable and force-close reasons audited with actor; QR rotation now shares reason/audit guard. Financial transaction audit remains later domain scope. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R10.28 | OWNER | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-ROLE: Owner-only access/billing configuration policies; tenant denial sweep, management HTTP/browser positives, privileged field rejection. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R10.29 | Tenant administration. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-ROLE: Owner-only access/billing configuration policies; tenant denial sweep, management HTTP/browser positives, privileged field rejection. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R10.30 | Staff/access management. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-ROLE: Owner-only access/billing configuration policies; tenant denial sweep, management HTTP/browser positives, privileged field rejection. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R10.31 | Financial configuration. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-ROLE: Owner-only access/billing configuration policies; tenant denial sweep, management HTTP/browser positives, privileged field rejection. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R10.32 | Reporting. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-ROLE: Owner-only access/billing configuration policies; tenant denial sweep, management HTTP/browser positives, privileged field rejection. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R10.33 | High-risk configuration. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-ROLE: Owner-only access/billing configuration policies; tenant denial sweep, management HTTP/browser positives, privileged field rejection. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R10.34 | CASHIER | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-ROLE: Explicit cashier and manager settlement capabilities; ordinary waiter/kitchen/guest denied; real cashier HTTP/socket positive regressions. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R10.35 | Explicit payment/settlement capability. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-ROLE: Explicit cashier and manager settlement capabilities; ordinary waiter/kitchen/guest denied; real cashier HTTP/socket positive regressions. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R10.36 | Never automatically assign cashier privileges to every waiter. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-ROLE: Explicit cashier and manager settlement capabilities; ordinary waiter/kitchen/guest denied; real cashier HTTP/socket positive regressions. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R10.37 | HELPER/CLEANER | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs | F-ROLE: Helper/cleaner finance denied; dated manual assignments and projections enforced; ambiguous/expired assignment fails closed; helper automation remains disabled. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R10.38 | No financial permissions. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs | F-ROLE: Helper/cleaner finance denied; dated manual assignments and projections enforced; ambiguous/expired assignment fails closed; helper automation remains disabled. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R10.39 | Enforce verified assignment/resource boundaries wherever existing data supports them. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs | F-ROLE: Helper/cleaner finance denied; dated manual assignments and projections enforced; ambiguous/expired assignment fails closed; helper automation remains disabled. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R10.40 | If finer-grained policy remains unresolved, document the gap rather than silently granting broader access. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs | F-ROLE: Helper/cleaner finance denied; dated manual assignments and projections enforced; ambiguous/expired assignment fails closed; helper automation remains disabled. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |

### 11. CUSTOMER QR SECURITY

| ID | Requirement (owner text) | Status | Files/modules (current audited implementation) | Required verification / evidence | Remaining issues |
|---|---|---|---|---|---|
| R11.01 | Customer QR participation must be separate from staff authentication. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-GUEST: QR token→separate session capability cookie; random scoped digest, current QR/session validation; browser enrollment/own bill/closure and socket isolation tests. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R11.02 | Implement a secure, scoped guest/table-session capability consistent with the existing QR and session architecture. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-GUEST: QR token→separate session capability cookie; random scoped digest, current QR/session validation; browser enrollment/own bill/closure and socket isolation tests. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R11.03 | Requirements: | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-GUEST: QR token→separate session capability cookie; random scoped digest, current QR/session validation; browser enrollment/own bill/closure and socket isolation tests. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R11.04 | Guest access is restricted to the authorized session. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-GUEST: QR token→separate session capability cookie; random scoped digest, current QR/session validation; browser enrollment/own bill/closure and socket isolation tests. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R11.05 | Knowing restaurantId or table name alone must not grant privileged access. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-GUEST: QR token→separate session capability cookie; random scoped digest, current QR/session validation; browser enrollment/own bill/closure and socket isolation tests. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R11.06 | Customer phone number is contact information, not identity verification. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-GUEST: QR token→separate session capability cookie; random scoped digest, current QR/session validation; browser enrollment/own bill/closure and socket isolation tests. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R11.07 | Expired, closed or revoked session capabilities cannot create new orders. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-GUEST: QR token→separate session capability cookie; random scoped digest, current QR/session validation; browser enrollment/own bill/closure and socket isolation tests. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R11.08 | Guest capabilities cannot become staff/admin capabilities. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-GUEST: QR token→separate session capability cookie; random scoped digest, current QR/session validation; browser enrollment/own bill/closure and socket isolation tests. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R11.09 | Sensitive tenant data must not be exposed. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-GUEST: QR token→separate session capability cookie; random scoped digest, current QR/session validation; browser enrollment/own bill/closure and socket isolation tests. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R11.10 | Capability generation and validation must use secure, non-guessable values. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-GUEST: QR token→separate session capability cookie; random scoped digest, current QR/session validation; browser enrollment/own bill/closure and socket isolation tests. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R11.11 | Inspect the actual QR/session bootstrap flow before implementing it. Preserve the legitimate customer scan-to-order experience while defining a secure capability issuance mechanism. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-GUEST: QR token→separate session capability cookie; random scoped digest, current QR/session validation; browser enrollment/own bill/closure and socket isolation tests. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R11.12 | Do not silently require a new customer login or OTP flow without approval. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-GUEST: QR token→separate session capability cookie; random scoped digest, current QR/session validation; browser enrollment/own bill/closure and socket isolation tests. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R11.13 | Do not implement loyalty identity in P0-02. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-GUEST: QR token→separate session capability cookie; random scoped digest, current QR/session validation; browser enrollment/own bill/closure and socket isolation tests. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |

### 12. HTTP ROUTE PROTECTION

| ID | Requirement (owner text) | Status | Files/modules (current audited implementation) | Required verification / evidence | Remaining issues |
|---|---|---|---|---|---|
| R12.01 | Use the P0-01 route inventory as the baseline. | VERIFIED | scripts/route-inventory.py; P0_ROUTE_EVENT_INVENTORY.md; docs/route-event-inventory.json | F-INVENTORY: Historical P0-01 counts retained; reviewed current count 88 registrations/86 unique/13 dormant; five auth endpoints and classification changes documented. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R12.02 | The previous inventory reported: | VERIFIED | scripts/route-inventory.py; P0_ROUTE_EVENT_INVENTORY.md; docs/route-event-inventory.json | F-INVENTORY: Historical P0-01 counts retained; reviewed current count 88 registrations/86 unique/13 dormant; five auth endpoints and classification changes documented. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R12.03 | 81 unique HTTP routes. | VERIFIED | scripts/route-inventory.py; P0_ROUTE_EVENT_INVENTORY.md; docs/route-event-inventory.json | F-INVENTORY: Historical P0-01 counts retained; reviewed current count 88 registrations/86 unique/13 dormant; five auth endpoints and classification changes documented. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R12.04 | 4 public routes. | VERIFIED | scripts/route-inventory.py; P0_ROUTE_EVENT_INVENTORY.md; docs/route-event-inventory.json | F-INVENTORY: Historical P0-01 counts retained; reviewed current count 88 registrations/86 unique/13 dormant; five auth endpoints and classification changes documented. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R12.05 | 5 authentication-entry routes. | VERIFIED | scripts/route-inventory.py; P0_ROUTE_EVENT_INVENTORY.md; docs/route-event-inventory.json | F-INVENTORY: Historical P0-01 counts retained; reviewed current count 88 registrations/86 unique/13 dormant; five auth endpoints and classification changes documented. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R12.06 | 40 protected targets. | VERIFIED | scripts/route-inventory.py; P0_ROUTE_EVENT_INVENTORY.md; docs/route-event-inventory.json | F-INVENTORY: Historical P0-01 counts retained; reviewed current count 88 registrations/86 unique/13 dormant; five auth endpoints and classification changes documented. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R12.07 | 31 deferred targets. | VERIFIED | scripts/route-inventory.py; P0_ROUTE_EVENT_INVENTORY.md; docs/route-event-inventory.json | F-INVENTORY: Historical P0-01 counts retained; reviewed current count 88 registrations/86 unique/13 dormant; five auth endpoints and classification changes documented. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R12.08 | 1 health route. | VERIFIED | scripts/route-inventory.py; P0_ROUTE_EVENT_INVENTORY.md; docs/route-event-inventory.json | F-INVENTORY: Historical P0-01 counts retained; reviewed current count 88 registrations/86 unique/13 dormant; five auth endpoints and classification changes documented. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R12.09 | 13 dormant registrations. | VERIFIED | scripts/route-inventory.py; P0_ROUTE_EVENT_INVENTORY.md; docs/route-event-inventory.json | F-INVENTORY: Historical P0-01 counts retained; reviewed current count 88 registrations/86 unique/13 dormant; five auth endpoints and classification changes documented. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R12.10 | Re-run the inventory and verify the actual source. | VERIFIED | scripts/route-inventory.py; P0_ROUTE_EVENT_INVENTORY.md; docs/route-event-inventory.json | F-INVENTORY: Historical P0-01 counts retained; reviewed current count 88 registrations/86 unique/13 dormant; five auth endpoints and classification changes documented. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R12.11 | Classify each reachable endpoint explicitly: | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; scripts/route-inventory.py; P0_ROUTE_EVENT_INVENTORY.md; docs/route-event-inventory.json | F-HTTP: Registration wrapper refuses unknown paths; public/auth/health explicit; protected/deferred unauthenticated sweep and foreign references tested, 404 fallback. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R12.12 | PUBLIC. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; scripts/route-inventory.py; P0_ROUTE_EVENT_INVENTORY.md; docs/route-event-inventory.json | F-HTTP: Registration wrapper refuses unknown paths; public/auth/health explicit; protected/deferred unauthenticated sweep and foreign references tested, 404 fallback. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R12.13 | AUTH_ENTRY. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; scripts/route-inventory.py; P0_ROUTE_EVENT_INVENTORY.md; docs/route-event-inventory.json | F-HTTP: Registration wrapper refuses unknown paths; public/auth/health explicit; protected/deferred unauthenticated sweep and foreign references tested, 404 fallback. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R12.14 | PROTECTED. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; scripts/route-inventory.py; P0_ROUTE_EVENT_INVENTORY.md; docs/route-event-inventory.json | F-HTTP: Registration wrapper refuses unknown paths; public/auth/health explicit; protected/deferred unauthenticated sweep and foreign references tested, 404 fallback. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R12.15 | DEFERRED_DISABLED. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; scripts/route-inventory.py; P0_ROUTE_EVENT_INVENTORY.md; docs/route-event-inventory.json | F-HTTP: Registration wrapper refuses unknown paths; public/auth/health explicit; protected/deferred unauthenticated sweep and foreign references tested, 404 fallback. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R12.16 | HEALTH. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; scripts/route-inventory.py; P0_ROUTE_EVENT_INVENTORY.md; docs/route-event-inventory.json | F-HTTP: Registration wrapper refuses unknown paths; public/auth/health explicit; protected/deferred unauthenticated sweep and foreign references tested, 404 fallback. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R12.17 | Default deny. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; scripts/route-inventory.py; P0_ROUTE_EVENT_INVENTORY.md; docs/route-event-inventory.json | F-HTTP: Registration wrapper refuses unknown paths; public/auth/health explicit; protected/deferred unauthenticated sweep and foreign references tested, 404 fallback. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R12.18 | Public endpoints must be explicitly allowlisted. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; scripts/route-inventory.py; P0_ROUTE_EVENT_INVENTORY.md; docs/route-event-inventory.json | F-HTTP: Registration wrapper refuses unknown paths; public/auth/health explicit; protected/deferred unauthenticated sweep and foreign references tested, 404 fallback. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R12.19 | Protect routers consistently through reusable middleware. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; scripts/route-inventory.py; P0_ROUTE_EVENT_INVENTORY.md; docs/route-event-inventory.json | F-HTTP: Registration wrapper refuses unknown paths; public/auth/health explicit; protected/deferred unauthenticated sweep and foreign references tested, 404 fallback. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R12.20 | Deferred routes must not become authentication bypasses. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; scripts/route-inventory.py; P0_ROUTE_EVENT_INVENTORY.md; docs/route-event-inventory.json | F-HTTP: Registration wrapper refuses unknown paths; public/auth/health explicit; protected/deferred unauthenticated sweep and foreign references tested, 404 fallback. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R12.21 | Do not confuse intended route classification with actual enforcement. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; scripts/route-inventory.py; P0_ROUTE_EVENT_INVENTORY.md; docs/route-event-inventory.json | F-HTTP: Registration wrapper refuses unknown paths; public/auth/health explicit; protected/deferred unauthenticated sweep and foreign references tested, 404 fallback. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R12.22 | Verify enforcement using integration tests. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; scripts/route-inventory.py; P0_ROUTE_EVENT_INVENTORY.md; docs/route-event-inventory.json | F-HTTP: Registration wrapper refuses unknown paths; public/auth/health explicit; protected/deferred unauthenticated sweep and foreign references tested, 404 fallback. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |

### 13. SOCKET.IO SECURITY

| ID | Requirement (owner text) | Status | Files/modules (current audited implementation) | Required verification / evidence | Remaining issues |
|---|---|---|---|---|---|
| R13.01 | Socket.IO must follow the same trust model as HTTP. | VERIFIED | backend/security-realtime.js; backend/test/socket-security.test.cjs; scripts/route-inventory.py; P0_ROUTE_EVENT_INVENTORY.md; docs/route-event-inventory.json | F-SOCKET: 11 command / 24 event maps match inventory; actual clients test handshake, room, capability, tenant/session delivery, revocation and reconnect. Previous evidence: D-2026-09-29 below: actual Socket.IO clients + disposable Firestore, 42/42 overall (15 socket subtests); 12/12 baseline; syntax and inventory pass. Every command and event policy family covered; source/consumer review recorded below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R13.02 | The earlier inventory contained approximately 11 client commands and 24 emitted event names. | VERIFIED | backend/security-realtime.js; backend/test/socket-security.test.cjs; scripts/route-inventory.py; P0_ROUTE_EVENT_INVENTORY.md; docs/route-event-inventory.json | F-SOCKET: 11 command / 24 event maps match inventory; actual clients test handshake, room, capability, tenant/session delivery, revocation and reconnect. Previous evidence: D-2026-09-29 below: actual Socket.IO clients + disposable Firestore, 42/42 overall (15 socket subtests); 12/12 baseline; syntax and inventory pass. Every command and event policy family covered; source/consumer review recorded below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R13.03 | Verify the current inventory. | VERIFIED | backend/security-realtime.js; backend/test/socket-security.test.cjs; scripts/route-inventory.py; P0_ROUTE_EVENT_INVENTORY.md; docs/route-event-inventory.json | F-SOCKET: 11 command / 24 event maps match inventory; actual clients test handshake, room, capability, tenant/session delivery, revocation and reconnect. Previous evidence: D-2026-09-29 below: actual Socket.IO clients + disposable Firestore, 42/42 overall (15 socket subtests); 12/12 baseline; syntax and inventory pass. Every command and event policy family covered; source/consumer review recorded below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R13.04 | Implement: | VERIFIED | backend/security-realtime.js; backend/test/socket-security.test.cjs; scripts/route-inventory.py; P0_ROUTE_EVENT_INVENTORY.md; docs/route-event-inventory.json | F-SOCKET: 11 command / 24 event maps match inventory; actual clients test handshake, room, capability, tenant/session delivery, revocation and reconnect. Previous evidence: D-2026-09-29 below: actual Socket.IO clients + disposable Firestore, 42/42 overall (15 socket subtests); 12/12 baseline; syntax and inventory pass. Every command and event policy family covered; source/consumer review recorded below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R13.05 | Authenticated connection/handshake where required. | VERIFIED | backend/security-realtime.js; backend/test/socket-security.test.cjs; scripts/route-inventory.py; P0_ROUTE_EVENT_INVENTORY.md; docs/route-event-inventory.json | F-SOCKET: 11 command / 24 event maps match inventory; actual clients test handshake, room, capability, tenant/session delivery, revocation and reconnect. Previous evidence: D-2026-09-29 below: actual Socket.IO clients + disposable Firestore, 42/42 overall (15 socket subtests); 12/12 baseline; syntax and inventory pass. Every command and event policy family covered; source/consumer review recorded below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R13.06 | Trusted server-derived principal. | VERIFIED | backend/security-realtime.js; backend/test/socket-security.test.cjs; scripts/route-inventory.py; P0_ROUTE_EVENT_INVENTORY.md; docs/route-event-inventory.json | F-SOCKET: 11 command / 24 event maps match inventory; actual clients test handshake, room, capability, tenant/session delivery, revocation and reconnect. Previous evidence: D-2026-09-29 below: actual Socket.IO clients + disposable Firestore, 42/42 overall (15 socket subtests); 12/12 baseline; syntax and inventory pass. Every command and event policy family covered; source/consumer review recorded below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R13.07 | Tenant and resource scope verification. | VERIFIED | backend/security-realtime.js; backend/test/socket-security.test.cjs; scripts/route-inventory.py; P0_ROUTE_EVENT_INVENTORY.md; docs/route-event-inventory.json | F-SOCKET: 11 command / 24 event maps match inventory; actual clients test handshake, room, capability, tenant/session delivery, revocation and reconnect. Previous evidence: D-2026-09-29 below: actual Socket.IO clients + disposable Firestore, 42/42 overall (15 socket subtests); 12/12 baseline; syntax and inventory pass. Every command and event policy family covered; source/consumer review recorded below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R13.08 | Capability enforcement for incoming commands. | VERIFIED | backend/security-realtime.js; backend/test/socket-security.test.cjs; scripts/route-inventory.py; P0_ROUTE_EVENT_INVENTORY.md; docs/route-event-inventory.json | F-SOCKET: 11 command / 24 event maps match inventory; actual clients test handshake, room, capability, tenant/session delivery, revocation and reconnect. Previous evidence: D-2026-09-29 below: actual Socket.IO clients + disposable Firestore, 42/42 overall (15 socket subtests); 12/12 baseline; syntax and inventory pass. Every command and event policy family covered; source/consumer review recorded below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R13.09 | Authorized room membership. | VERIFIED | backend/security-realtime.js; backend/test/socket-security.test.cjs; scripts/route-inventory.py; P0_ROUTE_EVENT_INVENTORY.md; docs/route-event-inventory.json | F-SOCKET: 11 command / 24 event maps match inventory; actual clients test handshake, room, capability, tenant/session delivery, revocation and reconnect. Previous evidence: D-2026-09-29 below: actual Socket.IO clients + disposable Firestore, 42/42 overall (15 socket subtests); 12/12 baseline; syntax and inventory pass. Every command and event policy family covered; source/consumer review recorded below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R13.10 | Tenant-scoped and session-scoped rooms where appropriate. | VERIFIED | backend/security-realtime.js; backend/test/socket-security.test.cjs; scripts/route-inventory.py; P0_ROUTE_EVENT_INVENTORY.md; docs/route-event-inventory.json | F-SOCKET: 11 command / 24 event maps match inventory; actual clients test handshake, room, capability, tenant/session delivery, revocation and reconnect. Previous evidence: D-2026-09-29 below: actual Socket.IO clients + disposable Firestore, 42/42 overall (15 socket subtests); 12/12 baseline; syntax and inventory pass. Every command and event policy family covered; source/consumer review recorded below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R13.11 | Unauthorized join rejection. | VERIFIED | backend/security-realtime.js; backend/test/socket-security.test.cjs; scripts/route-inventory.py; P0_ROUTE_EVENT_INVENTORY.md; docs/route-event-inventory.json | F-SOCKET: 11 command / 24 event maps match inventory; actual clients test handshake, room, capability, tenant/session delivery, revocation and reconnect. Previous evidence: D-2026-09-29 below: actual Socket.IO clients + disposable Firestore, 42/42 overall (15 socket subtests); 12/12 baseline; syntax and inventory pass. Every command and event policy family covered; source/consumer review recorded below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R13.12 | Cross-tenant command rejection. | VERIFIED | backend/security-realtime.js; backend/test/socket-security.test.cjs; scripts/route-inventory.py; P0_ROUTE_EVENT_INVENTORY.md; docs/route-event-inventory.json | F-SOCKET: 11 command / 24 event maps match inventory; actual clients test handshake, room, capability, tenant/session delivery, revocation and reconnect. Previous evidence: D-2026-09-29 below: actual Socket.IO clients + disposable Firestore, 42/42 overall (15 socket subtests); 12/12 baseline; syntax and inventory pass. Every command and event policy family covered; source/consumer review recorded below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R13.13 | No unrestricted caller-selected restaurant room access. | VERIFIED | backend/security-realtime.js; backend/test/socket-security.test.cjs; scripts/route-inventory.py; P0_ROUTE_EVENT_INVENTORY.md; docs/route-event-inventory.json | F-SOCKET: 11 command / 24 event maps match inventory; actual clients test handshake, room, capability, tenant/session delivery, revocation and reconnect. Previous evidence: D-2026-09-29 below: actual Socket.IO clients + disposable Firestore, 42/42 overall (15 socket subtests); 12/12 baseline; syntax and inventory pass. Every command and event policy family covered; source/consumer review recorded below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R13.14 | Appropriate handling of revoked/expired sessions. | VERIFIED | backend/security-realtime.js; backend/test/socket-security.test.cjs; scripts/route-inventory.py; P0_ROUTE_EVENT_INVENTORY.md; docs/route-event-inventory.json | F-SOCKET: 11 command / 24 event maps match inventory; actual clients test handshake, room, capability, tenant/session delivery, revocation and reconnect. Previous evidence: D-2026-09-29 below: actual Socket.IO clients + disposable Firestore, 42/42 overall (15 socket subtests); 12/12 baseline; syntax and inventory pass. Every command and event policy family covered; source/consumer review recorded below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R13.15 | Protected server emissions containing tenant data. | VERIFIED | backend/security-realtime.js; backend/test/socket-security.test.cjs; scripts/route-inventory.py; P0_ROUTE_EVENT_INVENTORY.md; docs/route-event-inventory.json | F-SOCKET: 11 command / 24 event maps match inventory; actual clients test handshake, room, capability, tenant/session delivery, revocation and reconnect. Previous evidence: D-2026-09-29 below: actual Socket.IO clients + disposable Firestore, 42/42 overall (15 socket subtests); 12/12 baseline; syntax and inventory pass. Every command and event policy family covered; source/consumer review recorded below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R13.16 | Ensure an authenticated tenant A user cannot join tenant B rooms or receive tenant B events. | VERIFIED | backend/security-realtime.js; backend/test/socket-security.test.cjs; scripts/route-inventory.py; P0_ROUTE_EVENT_INVENTORY.md; docs/route-event-inventory.json | F-SOCKET: 11 command / 24 event maps match inventory; actual clients test handshake, room, capability, tenant/session delivery, revocation and reconnect. Previous evidence: D-2026-09-29 below: actual Socket.IO clients + disposable Firestore, 42/42 overall (15 socket subtests); 12/12 baseline; syntax and inventory pass. Every command and event policy family covered; source/consumer review recorded below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R13.17 | Realtime events are projections of durable state, not the authoritative source of business state. | DEFERRED WITH EXPLICIT APPROVAL | backend/security-realtime.js; backend/test/socket-security.test.cjs; ENGINEERING_ROADMAP.md; DECISION_REGISTER.md | F-DURABILITY: order/session projections reload authorized Firestore state; volatile service/payment tasks and durable outbox/replay are not complete. Owner-approved sequencing places command/audit/outbox foundation in P0-03 and settlement durability in P0-05 (Decision Register durability timing and roadmap); F scope expressly forbids that redesign. Previous evidence: Order/session projections re-read current owned Firestore resources; actual socket settlement test asserts persisted Paid state and terminal delivery. Service/payment-request signals remain volatile as before. | C: deferred durability portion only. Security of incoming/outgoing events is verified; no durability/financial completion claim. |
| R13.18 | Do not redesign the existing order/KDS lifecycle in this phase. | VERIFIED | backend/server.js; backend/security-realtime.js; backend/test/socket-security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-PRESERVE: Existing order/KDS handler lifecycle retained; authorization surrounds it; browser preparation and readiness regressions pass. Previous evidence: D-2026-09-29 below: actual Socket.IO clients + disposable Firestore, 42/42 overall (15 socket subtests); 12/12 baseline; syntax and inventory pass. Every command and event policy family covered; source/consumer review recorded below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |

### 14. CORS, CSRF AND ORIGIN SECURITY

| ID | Requirement (owner text) | Status | Files/modules (current audited implementation) | Required verification / evidence | Remaining issues |
|---|---|---|---|---|---|
| R14.01 | Because authenticated browser requests will use cookies, implement appropriate CSRF and origin protections. | VERIFIED | backend/config/runtime.js; backend/security.js; backend/security-policy.js; backend/security-realtime.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-ORIGIN: Exact allowed origins; mutation CSRF/HMAC and cookie flags; trusted/untrusted/missing-origin HTTP and socket tests; cloud config validation only, no deployment. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R14.02 | Requirements: | VERIFIED | backend/config/runtime.js; backend/security.js; backend/security-policy.js; backend/security-realtime.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-ORIGIN: Exact allowed origins; mutation CSRF/HMAC and cookie flags; trusted/untrusted/missing-origin HTTP and socket tests; cloud config validation only, no deployment. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R14.03 | Exact environment-driven allowed origins. | VERIFIED | backend/config/runtime.js; backend/security.js; backend/security-policy.js; backend/security-realtime.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-ORIGIN: Exact allowed origins; mutation CSRF/HMAC and cookie flags; trusted/untrusted/missing-origin HTTP and socket tests; cloud config validation only, no deployment. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R14.04 | No wildcard authenticated CORS. | VERIFIED | backend/config/runtime.js; backend/security.js; backend/security-policy.js; backend/security-realtime.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-ORIGIN: Exact allowed origins; mutation CSRF/HMAC and cookie flags; trusted/untrusted/missing-origin HTTP and socket tests; cloud config validation only, no deployment. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R14.05 | Intentional credentials configuration. | VERIFIED | backend/config/runtime.js; backend/security.js; backend/security-policy.js; backend/security-realtime.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-ORIGIN: Exact allowed origins; mutation CSRF/HMAC and cookie flags; trusted/untrusted/missing-origin HTTP and socket tests; cloud config validation only, no deployment. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R14.06 | Secure cookie flags. | VERIFIED | backend/config/runtime.js; backend/security.js; backend/security-policy.js; backend/security-realtime.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-ORIGIN: Exact allowed origins; mutation CSRF/HMAC and cookie flags; trusted/untrusted/missing-origin HTTP and socket tests; cloud config validation only, no deployment. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R14.07 | Appropriate CSRF protection for authenticated state-changing operations. | VERIFIED | backend/config/runtime.js; backend/security.js; backend/security-policy.js; backend/security-realtime.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-ORIGIN: Exact allowed origins; mutation CSRF/HMAC and cookie flags; trusted/untrusted/missing-origin HTTP and socket tests; cloud config validation only, no deployment. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R14.08 | Origin validation where applicable. | VERIFIED | backend/config/runtime.js; backend/security.js; backend/security-policy.js; backend/security-realtime.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-ORIGIN: Exact allowed origins; mutation CSRF/HMAC and cookie flags; trusted/untrusted/missing-origin HTTP and socket tests; cloud config validation only, no deployment. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R14.09 | Separate local/test/staging/production configuration. | VERIFIED | backend/config/runtime.js; backend/security.js; backend/security-policy.js; backend/security-realtime.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-ORIGIN: Exact allowed origins; mutation CSRF/HMAC and cookie flags; trusted/untrusted/missing-origin HTTP and socket tests; cloud config validation only, no deployment. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R14.10 | No disabled TLS verification. | VERIFIED | backend/config/runtime.js; backend/security.js; backend/security-policy.js; backend/security-realtime.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-ORIGIN: Exact allowed origins; mutation CSRF/HMAC and cookie flags; trusted/untrusted/missing-origin HTTP and socket tests; cloud config validation only, no deployment. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R14.11 | Do not weaken production browser security to resolve local development issues. | VERIFIED | backend/config/runtime.js; backend/security.js; backend/security-policy.js; backend/security-realtime.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-ORIGIN: Exact allowed origins; mutation CSRF/HMAC and cookie flags; trusted/untrusted/missing-origin HTTP and socket tests; cloud config validation only, no deployment. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |

### 15. FRONTEND INTEGRATION

| ID | Requirement (owner text) | Status | Files/modules (current audited implementation) | Required verification / evidence | Remaining issues |
|---|---|---|---|---|---|
| R15.01 | Update the existing four frontends only as required for the new authentication model: | VERIFIED | frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-FRONT: 20 transport/frontend tests and real four-entry browser workflows; server session gates, credentialed CSRF, current socket handshake, logout/expiry/403 and reconnect. Previous evidence: E-2026-10-04: 20/20 frontend, 14/14 actual browser, 42/42 disposable emulator; review and per-interface evidence below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R15.02 | Customer QR menu. | VERIFIED | frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-FRONT: 20 transport/frontend tests and real four-entry browser workflows; server session gates, credentialed CSRF, current socket handshake, logout/expiry/403 and reconnect. Previous evidence: E-2026-10-04: 20/20 frontend, 14/14 actual browser, 42/42 disposable emulator; review and per-interface evidence below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R15.03 | Staff dashboard. | VERIFIED | frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-FRONT: 20 transport/frontend tests and real four-entry browser workflows; server session gates, credentialed CSRF, current socket handshake, logout/expiry/403 and reconnect. Previous evidence: E-2026-10-04: 20/20 frontend, 14/14 actual browser, 42/42 disposable emulator; review and per-interface evidence below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R15.04 | Kitchen/KDS. | VERIFIED | frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-FRONT: 20 transport/frontend tests and real four-entry browser workflows; server session gates, credentialed CSRF, current socket handshake, logout/expiry/403 and reconnect. Previous evidence: E-2026-10-04: 20/20 frontend, 14/14 actual browser, 42/42 disposable emulator; review and per-interface evidence below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R15.05 | Admin dashboard. | VERIFIED | frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-FRONT: 20 transport/frontend tests and real four-entry browser workflows; server session gates, credentialed CSRF, current socket handshake, logout/expiry/403 and reconnect. Previous evidence: E-2026-10-04: 20/20 frontend, 14/14 actual browser, 42/42 disposable emulator; review and per-interface evidence below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R15.06 | Requirements: | VERIFIED | frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-FRONT: 20 transport/frontend tests and real four-entry browser workflows; server session gates, credentialed CSRF, current socket handshake, logout/expiry/403 and reconnect. Previous evidence: E-2026-10-04: 20/20 frontend, 14/14 actual browser, 42/42 disposable emulator; review and per-interface evidence below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R15.07 | Safe authenticated API transport. | VERIFIED | frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-FRONT: 20 transport/frontend tests and real four-entry browser workflows; server session gates, credentialed CSRF, current socket handshake, logout/expiry/403 and reconnect. Previous evidence: E-2026-10-04: 20/20 frontend, 14/14 actual browser, 42/42 disposable emulator; review and per-interface evidence below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R15.08 | Correct cookie/credentials handling. | VERIFIED | frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-FRONT: 20 transport/frontend tests and real four-entry browser workflows; server session gates, credentialed CSRF, current socket handshake, logout/expiry/403 and reconnect. Previous evidence: E-2026-10-04: 20/20 frontend, 14/14 actual browser, 42/42 disposable emulator; review and per-interface evidence below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R15.09 | Safe Socket.IO authentication integration. | VERIFIED | frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-FRONT: 20 transport/frontend tests and real four-entry browser workflows; server session gates, credentialed CSRF, current socket handshake, logout/expiry/403 and reconnect. Previous evidence: E-2026-10-04: 20/20 frontend, 14/14 actual browser, 42/42 disposable emulator; review and per-interface evidence below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R15.10 | Clear 401 handling. | VERIFIED | frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-FRONT: 20 transport/frontend tests and real four-entry browser workflows; server session gates, credentialed CSRF, current socket handshake, logout/expiry/403 and reconnect. Previous evidence: E-2026-10-04: 20/20 frontend, 14/14 actual browser, 42/42 disposable emulator; review and per-interface evidence below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R15.11 | Clear 403 handling. | VERIFIED | frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-FRONT: 20 transport/frontend tests and real four-entry browser workflows; server session gates, credentialed CSRF, current socket handshake, logout/expiry/403 and reconnect. Previous evidence: E-2026-10-04: 20/20 frontend, 14/14 actual browser, 42/42 disposable emulator; review and per-interface evidence below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R15.12 | Session-expiration handling. | VERIFIED | frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-FRONT: 20 transport/frontend tests and real four-entry browser workflows; server session gates, credentialed CSRF, current socket handshake, logout/expiry/403 and reconnect. Previous evidence: E-2026-10-04: 20/20 frontend, 14/14 actual browser, 42/42 disposable emulator; review and per-interface evidence below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R15.13 | Logout handling. | VERIFIED | frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-FRONT: 20 transport/frontend tests and real four-entry browser workflows; server session gates, credentialed CSRF, current socket handshake, logout/expiry/403 and reconnect. Previous evidence: E-2026-10-04: 20/20 frontend, 14/14 actual browser, 42/42 disposable emulator; review and per-interface evidence below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R15.14 | Environment-driven API/socket origins. | VERIFIED | frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-FRONT: 20 transport/frontend tests and real four-entry browser workflows; server session gates, credentialed CSRF, current socket handshake, logout/expiry/403 and reconnect. Previous evidence: E-2026-10-04: 20/20 frontend, 14/14 actual browser, 42/42 disposable emulator; review and per-interface evidence below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R15.15 | No duplicated insecure authentication logic. | VERIFIED | frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-FRONT: 20 transport/frontend tests and real four-entry browser workflows; server session gates, credentialed CSRF, current socket handshake, logout/expiry/403 and reconnect. Previous evidence: E-2026-10-04: 20/20 frontend, 14/14 actual browser, 42/42 disposable emulator; review and per-interface evidence below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R15.16 | Do not redesign layouts, visual components, navigation aesthetics or responsive behavior during P0-02. | VERIFIED | frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs; PRODUCT_SPEC.md; ENGINEERING_ROADMAP.md | F-PRESERVE: Only security/recovery notices and required callers changed; approved responsive design modernization remains future roadmap scope. Previous evidence: E-2026-10-04: 20/20 frontend, 14/14 actual browser, 42/42 disposable emulator; review and per-interface evidence below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R15.17 | The planned UI modernization remains preserved in the roadmap. | VERIFIED | frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs; PRODUCT_SPEC.md; ENGINEERING_ROADMAP.md | F-PRESERVE: Only security/recovery notices and required callers changed; approved responsive design modernization remains future roadmap scope. Previous evidence: E-2026-10-04: 20/20 frontend, 14/14 actual browser, 42/42 disposable emulator; review and per-interface evidence below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |

### 16. DEFERRED FEATURES

| ID | Requirement (owner text) | Status | Files/modules (current audited implementation) | Required verification / evidence | Remaining issues |
|---|---|---|---|---|---|
| R16.01 | Preserve existing source code, collections, historical records and product intent for all deferred features. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; FEATURE_PRESERVATION_MATRIX.md; backend/routes/integrations.js | F-DEFER: 33 classifications retained. Runtime flags deny unsafe routes/callbacks/helpers; dormant integrations remain unmounted; source/history and re-enable dependencies retained. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R16.02 | This includes: | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; FEATURE_PRESERVATION_MATRIX.md; backend/routes/integrations.js | F-DEFER: 33 classifications retained. Runtime flags deny unsafe routes/callbacks/helpers; dormant integrations remain unmounted; source/history and re-enable dependencies retained. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R16.03 | Inventory automation. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; FEATURE_PRESERVATION_MATRIX.md; backend/routes/integrations.js | F-DEFER: 33 classifications retained. Runtime flags deny unsafe routes/callbacks/helpers; dormant integrations remain unmounted; source/history and re-enable dependencies retained. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R16.04 | Loyalty. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; FEATURE_PRESERVATION_MATRIX.md; backend/routes/integrations.js | F-DEFER: 33 classifications retained. Runtime flags deny unsafe routes/callbacks/helpers; dormant integrations remain unmounted; source/history and re-enable dependencies retained. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R16.05 | Promotions. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; FEATURE_PRESERVATION_MATRIX.md; backend/routes/integrations.js | F-DEFER: 33 classifications retained. Runtime flags deny unsafe routes/callbacks/helpers; dormant integrations remain unmounted; source/history and re-enable dependencies retained. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R16.06 | Advanced reservations/helpers. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; FEATURE_PRESERVATION_MATRIX.md; backend/routes/integrations.js | F-DEFER: 33 classifications retained. Runtime flags deny unsafe routes/callbacks/helpers; dormant integrations remain unmounted; source/history and re-enable dependencies retained. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R16.07 | Delivery integrations. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; FEATURE_PRESERVATION_MATRIX.md; backend/routes/integrations.js | F-DEFER: 33 classifications retained. Runtime flags deny unsafe routes/callbacks/helpers; dormant integrations remain unmounted; source/history and re-enable dependencies retained. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R16.08 | Advanced CRM/marketing. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; FEATURE_PRESERVATION_MATRIX.md; backend/routes/integrations.js | F-DEFER: 33 classifications retained. Runtime flags deny unsafe routes/callbacks/helpers; dormant integrations remain unmounted; source/history and re-enable dependencies retained. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R16.09 | Multi-outlet. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; FEATURE_PRESERVATION_MATRIX.md; backend/routes/integrations.js | F-DEFER: 33 classifications retained. Runtime flags deny unsafe routes/callbacks/helpers; dormant integrations remain unmounted; source/history and re-enable dependencies retained. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R16.10 | AI restaurant intelligence. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; FEATURE_PRESERVATION_MATRIX.md; backend/routes/integrations.js | F-DEFER: 33 classifications retained. Runtime flags deny unsafe routes/callbacks/helpers; dormant integrations remain unmounted; source/history and re-enable dependencies retained. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R16.11 | AR/3D. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; FEATURE_PRESERVATION_MATRIX.md; backend/routes/integrations.js | F-DEFER: 33 classifications retained. Runtime flags deny unsafe routes/callbacks/helpers; dormant integrations remain unmounted; source/history and re-enable dependencies retained. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R16.12 | Future offline capabilities. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; FEATURE_PRESERVATION_MATRIX.md; backend/routes/integrations.js | F-DEFER: 33 classifications retained. Runtime flags deny unsafe routes/callbacks/helpers; dormant integrations remain unmounted; source/history and re-enable dependencies retained. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R16.13 | If an existing deferred feature exposes unsafe mutations, restrict or server-disable its affected endpoints. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; FEATURE_PRESERVATION_MATRIX.md; backend/routes/integrations.js | F-DEFER: 33 classifications retained. Runtime flags deny unsafe routes/callbacks/helpers; dormant integrations remain unmounted; source/history and re-enable dependencies retained. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R16.14 | Do not delete the feature to make tests pass. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; FEATURE_PRESERVATION_MATRIX.md; backend/routes/integrations.js | F-DEFER: 33 classifications retained. Runtime flags deny unsafe routes/callbacks/helpers; dormant integrations remain unmounted; source/history and re-enable dependencies retained. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R16.15 | Document what is required before re-enablement. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; FEATURE_PRESERVATION_MATRIX.md; backend/routes/integrations.js | F-DEFER: 33 classifications retained. Runtime flags deny unsafe routes/callbacks/helpers; dormant integrations remain unmounted; source/history and re-enable dependencies retained. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R16.16 | Do not mount dormant Swiggy/Zomato integrations. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; FEATURE_PRESERVATION_MATRIX.md; backend/routes/integrations.js | F-DEFER: 33 classifications retained. Runtime flags deny unsafe routes/callbacks/helpers; dormant integrations remain unmounted; source/history and re-enable dependencies retained. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |

### 17. SECURITY ERRORS AND LOGGING

| ID | Requirement (owner text) | Status | Files/modules (current audited implementation) | Required verification / evidence | Remaining issues |
|---|---|---|---|---|---|
| R17.01 | Provide consistent security responses. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs; backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs | F-ERROR: HTTP/socket tests assert 401/403, safe generic dependency/parser errors, denied foreign data; response projections omit credential/private fields. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R17.02 | 401: Missing, invalid or expired authentication. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs; backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs | F-ERROR: HTTP/socket tests assert 401/403, safe generic dependency/parser errors, denied foreign data; response projections omit credential/private fields. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R17.03 | 403: Authenticated principal without the required authorization. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs; backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs | F-ERROR: HTTP/socket tests assert 401/403, safe generic dependency/parser errors, denied foreign data; response projections omit credential/private fields. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R17.04 | Avoid leaking: | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs; backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs | F-ERROR: HTTP/socket tests assert 401/403, safe generic dependency/parser errors, denied foreign data; response projections omit credential/private fields. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R17.05 | Password validity details. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs; backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs | F-ERROR: HTTP/socket tests assert 401/403, safe generic dependency/parser errors, denied foreign data; response projections omit credential/private fields. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R17.06 | Raw session identifiers. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs; backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs | F-ERROR: HTTP/socket tests assert 401/403, safe generic dependency/parser errors, denied foreign data; response projections omit credential/private fields. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R17.07 | Authentication cookies. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs; backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs | F-ERROR: HTTP/socket tests assert 401/403, safe generic dependency/parser errors, denied foreign data; response projections omit credential/private fields. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R17.08 | Sensitive account details. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs; backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs | F-ERROR: HTTP/socket tests assert 401/403, safe generic dependency/parser errors, denied foreign data; response projections omit credential/private fields. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R17.09 | Other-tenant information. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs; backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs | F-ERROR: HTTP/socket tests assert 401/403, safe generic dependency/parser errors, denied foreign data; response projections omit credential/private fields. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R17.10 | Internal Firestore errors. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs; backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs | F-ERROR: HTTP/socket tests assert 401/403, safe generic dependency/parser errors, denied foreign data; response projections omit credential/private fields. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R17.11 | Stack traces in public API responses. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs; backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs | F-ERROR: HTTP/socket tests assert 401/403, safe generic dependency/parser errors, denied foreign data; response projections omit credential/private fields. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R17.12 | Record appropriate security events such as login success/failure, logout, revocation and authorization denial. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-AUDIT: Audit regression and source review cover login/logout/provision/disable/denials without secrets; reasoned QR/force-close actor records; existing Firestore audit only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R17.13 | Never log passwords, credentials, session tokens or private configuration values. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-AUDIT: Audit regression and source review cover login/logout/provision/disable/denials without secrets; reasoned QR/force-close actor records; existing Firestore audit only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R17.14 | Do not introduce an unnecessarily large observability platform. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-AUDIT: Audit regression and source review cover login/logout/provision/disable/denials without secrets; reasoned QR/force-close actor records; existing Firestore audit only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |

### 18. MANDATORY AUTOMATED TESTS

| ID | Requirement (owner text) | Status | Files/modules (current audited implementation) | Required verification / evidence | Remaining issues |
|---|---|---|---|---|---|
| R18.01 | P0-02 cannot be accepted without automated tests. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-AUTH: Named credential/session, HTTP unauthorized-route sweep and browser lifecycle tests run on actual emulator. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R18.02 | AUTHENTICATION | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-AUTH: Named credential/session, HTTP unauthorized-route sweep and browser lifecycle tests run on actual emulator. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R18.03 | Valid login succeeds. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-AUTH: Named credential/session, HTTP unauthorized-route sweep and browser lifecycle tests run on actual emulator. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R18.04 | Wrong password fails. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-AUTH: Named credential/session, HTTP unauthorized-route sweep and browser lifecycle tests run on actual emulator. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R18.05 | Revoked/disabled account fails. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-AUTH: Named credential/session, HTTP unauthorized-route sweep and browser lifecycle tests run on actual emulator. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R18.06 | Logout invalidates the session. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-AUTH: Named credential/session, HTTP unauthorized-route sweep and browser lifecycle tests run on actual emulator. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R18.07 | Expired/invalid session is rejected. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-AUTH: Named credential/session, HTTP unauthorized-route sweep and browser lifecycle tests run on actual emulator. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R18.08 | Unauthenticated protected requests fail. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-AUTH: Named credential/session, HTTP unauthorized-route sweep and browser lifecycle tests run on actual emulator. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R18.09 | AUTHORIZATION | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-ROLE: Explicit manager/cashier positives; waiter/kitchen/guest denial, 401 vs403; helper/cleaner and metadata isolation regressions. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R18.10 | Waiter cannot perform owner-only operations. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-ROLE: Explicit manager/cashier positives; waiter/kitchen/guest denial, 401 vs403; helper/cleaner and metadata isolation regressions. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R18.11 | Kitchen cannot access privileged financial/admin operations. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-ROLE: Explicit manager/cashier positives; waiter/kitchen/guest denial, 401 vs403; helper/cleaner and metadata isolation regressions. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R18.12 | Customer cannot access staff/admin operations. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-ROLE: Explicit manager/cashier positives; waiter/kitchen/guest denial, 401 vs403; helper/cleaner and metadata isolation regressions. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R18.13 | Explicit cashier/manager capability is enforced. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-ROLE: Explicit manager/cashier positives; waiter/kitchen/guest denial, 401 vs403; helper/cleaner and metadata isolation regressions. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R18.14 | Correct 401 and 403 responses. | VERIFIED | backend/security.js; backend/scripts/provision-account.cjs; backend/test/security.test.cjs; backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-ROLE: Explicit manager/cashier positives; waiter/kitchen/guest denial, 401 vs403; helper/cleaner and metadata isolation regressions. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R18.15 | TENANT ISOLATION | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-OWNERSHIP: Independent A/B tenant fixtures; path/body/query/resource sweep and every-command cross-tenant denial; outgoing non-delivery uses queue barriers. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R18.16 | Use at least two independent test tenants. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-OWNERSHIP: Independent A/B tenant fixtures; path/body/query/resource sweep and every-command cross-tenant denial; outgoing non-delivery uses queue barriers. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R18.17 | Prove tenant A cannot: | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-OWNERSHIP: Independent A/B tenant fixtures; path/body/query/resource sweep and every-command cross-tenant denial; outgoing non-delivery uses queue barriers. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R18.18 | Read tenant B resources. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-OWNERSHIP: Independent A/B tenant fixtures; path/body/query/resource sweep and every-command cross-tenant denial; outgoing non-delivery uses queue barriers. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R18.19 | Mutate tenant B resources. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-OWNERSHIP: Independent A/B tenant fixtures; path/body/query/resource sweep and every-command cross-tenant denial; outgoing non-delivery uses queue barriers. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R18.20 | Bypass security by changing restaurantId. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-OWNERSHIP: Independent A/B tenant fixtures; path/body/query/resource sweep and every-command cross-tenant denial; outgoing non-delivery uses queue barriers. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R18.21 | Join tenant B Socket.IO rooms. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-OWNERSHIP: Independent A/B tenant fixtures; path/body/query/resource sweep and every-command cross-tenant denial; outgoing non-delivery uses queue barriers. Previous evidence: D-2026-09-29 below: actual Socket.IO clients + disposable Firestore, 42/42 overall (15 socket subtests); 12/12 baseline; syntax and inventory pass. Every command and event policy family covered; source/consumer review recorded below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R18.22 | Execute commands against tenant B. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-OWNERSHIP: Independent A/B tenant fixtures; path/body/query/resource sweep and every-command cross-tenant denial; outgoing non-delivery uses queue barriers. Previous evidence: D-2026-09-29 below: actual Socket.IO clients + disposable Firestore, 42/42 overall (15 socket subtests); 12/12 baseline; syntax and inventory pass. Every command and event policy family covered; source/consumer review recorded below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R18.23 | Receive tenant B protected realtime events. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-OWNERSHIP: Independent A/B tenant fixtures; path/body/query/resource sweep and every-command cross-tenant denial; outgoing non-delivery uses queue barriers. Previous evidence: D-2026-09-29 below: actual Socket.IO clients + disposable Firestore, 42/42 overall (15 socket subtests); 12/12 baseline; syntax and inventory pass. Every command and event policy family covered; source/consumer review recorded below. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R18.24 | GUEST SECURITY | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-GUEST: Real QR issuance/order, own bill, phone-only denial, closed/revoked/foreign guest rejection and terminal own receipt browser test. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R18.25 | Valid scoped capability permits intended actions. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-GUEST: Real QR issuance/order, own bill, phone-only denial, closed/revoked/foreign guest rejection and terminal own receipt browser test. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R18.26 | Invalid/stale capability fails. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-GUEST: Real QR issuance/order, own bill, phone-only denial, closed/revoked/foreign guest rejection and terminal own receipt browser test. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R18.27 | Phone number alone does not authenticate. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-GUEST: Real QR issuance/order, own bill, phone-only denial, closed/revoked/foreign guest rejection and terminal own receipt browser test. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R18.28 | Guest cannot escalate privileges. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-GUEST: Real QR issuance/order, own bill, phone-only denial, closed/revoked/foreign guest rejection and terminal own receipt browser test. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R18.29 | Legitimate QR-to-order functionality continues. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-GUEST: Real QR issuance/order, own bill, phone-only denial, closed/revoked/foreign guest rejection and terminal own receipt browser test. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R18.30 | CORS/CSRF | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-ORIGIN: Trusted credentials/CSRF success; absent/invalid CSRF and absent/untrusted Origin fail HTTP/socket tests. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R18.31 | Trusted origins work. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-ORIGIN: Trusted credentials/CSRF success; absent/invalid CSRF and absent/untrusted Origin fail HTTP/socket tests. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R18.32 | Untrusted origins fail. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-ORIGIN: Trusted credentials/CSRF success; absent/invalid CSRF and absent/untrusted Origin fail HTTP/socket tests. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R18.33 | Missing/invalid required CSRF protection fails. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-ORIGIN: Trusted credentials/CSRF success; absent/invalid CSRF and absent/untrusted Origin fail HTTP/socket tests. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R18.34 | DEFERRED ENDPOINTS | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-DEFER: All unauthenticated protected/deferred registrations deny; authenticated feature-disabled and helper/unknown command regressions. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R18.35 | Insecure deferred features cannot bypass authentication. | VERIFIED | backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-DEFER: All unauthenticated protected/deferred registrations deny; authenticated feature-disabled and helper/unknown command regressions. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R18.36 | EXISTING FUNCTIONALITY REGRESSION | VERIFIED | frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs; backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-FRONT: Actual customer/staff ordering, kitchen preparation, admin management, notification audiences, QR rotation and force-close, not denial-only tests. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R18.37 | Test approved operational workflows for authorized users. | VERIFIED | frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs; backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-FRONT: Actual customer/staff ordering, kitchen preparation, admin management, notification audiences, QR rotation and force-close, not denial-only tests. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R18.38 | Cover representative customer ordering, staff access, kitchen event delivery and administrative access at the integration boundary. | VERIFIED | frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs; backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-FRONT: Actual customer/staff ordering, kitchen preparation, admin management, notification audiences, QR rotation and force-close, not denial-only tests. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R18.39 | Do not consider security implementation complete merely because every previously working operation now returns 401 or 403. | VERIFIED | frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs; backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-FRONT: Actual customer/staff ordering, kitchen preparation, admin management, notification audiences, QR rotation and force-close, not denial-only tests. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R18.40 | Use synthetic fixtures and the disposable Firestore emulator only. | VERIFIED | frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs; backend/security-policy.js; backend/server.js; backend/test/security.test.cjs; backend/security-realtime.js; backend/test/socket-security.test.cjs | F-FRONT: Actual customer/staff ordering, kitchen preparation, admin management, notification audiences, QR rotation and force-close, not denial-only tests. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |

### 19. EXISTING BASELINE VERIFICATION

| ID | Requirement (owner text) | Status | Files/modules (current audited implementation) | Required verification / evidence | Remaining issues |
|---|---|---|---|---|---|
| R19.01 | Run all relevant existing tests and new P0-02 tests. | VERIFIED | backend/package.json; frontend/package.json; scripts/route-inventory.py; P0_ROUTE_EVENT_INVENTORY.md; docs/route-event-inventory.json | F-COMMANDS: Syntax, backend12, actual emulator46, HTTP/socket inventory and frontend20 commands pass. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R19.02 | At minimum, run the appropriate equivalents of: | VERIFIED | backend/package.json; frontend/package.json; scripts/route-inventory.py; P0_ROUTE_EVENT_INVENTORY.md; docs/route-event-inventory.json | F-COMMANDS: Syntax, backend12, actual emulator46, HTTP/socket inventory and frontend20 commands pass. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R19.03 | Backend syntax check. | VERIFIED | backend/package.json; frontend/package.json; scripts/route-inventory.py; P0_ROUTE_EVENT_INVENTORY.md; docs/route-event-inventory.json | F-COMMANDS: Syntax, backend12, actual emulator46, HTTP/socket inventory and frontend20 commands pass. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R19.04 | Backend automated tests. | VERIFIED | backend/package.json; frontend/package.json; scripts/route-inventory.py; P0_ROUTE_EVENT_INVENTORY.md; docs/route-event-inventory.json | F-COMMANDS: Syntax, backend12, actual emulator46, HTTP/socket inventory and frontend20 commands pass. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R19.05 | Actual disposable Firestore emulator verification. | VERIFIED | backend/package.json; frontend/package.json; scripts/route-inventory.py; P0_ROUTE_EVENT_INVENTORY.md; docs/route-event-inventory.json | F-COMMANDS: Syntax, backend12, actual emulator46, HTTP/socket inventory and frontend20 commands pass. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R19.06 | Route inventory check. | VERIFIED | backend/package.json; frontend/package.json; scripts/route-inventory.py; P0_ROUTE_EVENT_INVENTORY.md; docs/route-event-inventory.json | F-COMMANDS: Syntax, backend12, actual emulator46, HTTP/socket inventory and frontend20 commands pass. Previous evidence: Evidence C-2026-09-28 below: real disposable Firestore + HTTP, 26/26; baseline 12/12; syntax/inventory pass. Verification applies to the HTTP/service boundary only. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R19.07 | Frontend tests. | VERIFIED | backend/package.json; frontend/package.json; scripts/route-inventory.py; P0_ROUTE_EVENT_INVENTORY.md; docs/route-event-inventory.json | F-COMMANDS: Syntax, backend12, actual emulator46, HTTP/socket inventory and frontend20 commands pass. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R19.08 | Frontend baseline typecheck. | VERIFIED | frontend/scripts/check-type-baseline.cjs; frontend/scripts/verify-build.cjs; this matrix | F-COMMANDS: Known-debt typecheck matches37; four production entries build; tracked/untracked whitespace check; no unrelated diagnostic cleanup. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R19.09 | Four-entry frontend production build verification. | VERIFIED | frontend/scripts/check-type-baseline.cjs; frontend/scripts/verify-build.cjs; this matrix | F-COMMANDS: Known-debt typecheck matches37; four production entries build; tracked/untracked whitespace check; no unrelated diagnostic cleanup. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R19.10 | Git diff whitespace/check verification. | VERIFIED | frontend/scripts/check-type-baseline.cjs; frontend/scripts/verify-build.cjs; this matrix | F-COMMANDS: Known-debt typecheck matches37; four production entries build; tracked/untracked whitespace check; no unrelated diagnostic cleanup. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R19.11 | The P0-01 frontend baseline had 37 known TypeScript diagnostics. | VERIFIED | frontend/scripts/check-type-baseline.cjs; frontend/scripts/verify-build.cjs; this matrix | F-COMMANDS: Known-debt typecheck matches37; four production entries build; tracked/untracked whitespace check; no unrelated diagnostic cleanup. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R19.12 | Do not introduce new untracked diagnostics. | VERIFIED | frontend/scripts/check-type-baseline.cjs; frontend/scripts/verify-build.cjs; this matrix | F-COMMANDS: Known-debt typecheck matches37; four production entries build; tracked/untracked whitespace check; no unrelated diagnostic cleanup. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R19.13 | Do not broaden this phase into an unrelated TypeScript cleanup. | VERIFIED | frontend/scripts/check-type-baseline.cjs; frontend/scripts/verify-build.cjs; this matrix | F-COMMANDS: Known-debt typecheck matches37; four production entries build; tracked/untracked whitespace check; no unrelated diagnostic cleanup. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R19.14 | Verify the test harness continues to fail closed when emulator configuration is missing. | VERIFIED | backend/scripts/run-tests.cjs; backend/test/baseline.test.cjs | F-SAFE: Baseline test explicitly launches integration mode without project/emulator and asserts rejection before tests; credentials/cloud config also denied. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |

### 20. SECURITY AND REGRESSION REVIEW

| ID | Requirement (owner text) | Status | Files/modules (current audited implementation) | Required verification / evidence | Remaining issues |
|---|---|---|---|---|---|
| R20.01 | Before claiming completion, review all modified code for: | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; backend/server.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-REVIEW: Focused reachable-handler/secondary-reference review and source searches; regression evidence covers auth/role/tenant/CSRF/upload/socket/deferred/mass-assignment boundaries. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R20.02 | Missing route protection. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; backend/server.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-REVIEW: Focused reachable-handler/secondary-reference review and source searches; regression evidence covers auth/role/tenant/CSRF/upload/socket/deferred/mass-assignment boundaries. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R20.03 | Authentication bypass. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; backend/server.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-REVIEW: Focused reachable-handler/secondary-reference review and source searches; regression evidence covers auth/role/tenant/CSRF/upload/socket/deferred/mass-assignment boundaries. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R20.04 | Unverified tenant ownership. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; backend/server.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-REVIEW: Focused reachable-handler/secondary-reference review and source searches; regression evidence covers auth/role/tenant/CSRF/upload/socket/deferred/mass-assignment boundaries. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R20.05 | Caller-controlled permissions. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; backend/server.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-REVIEW: Focused reachable-handler/secondary-reference review and source searches; regression evidence covers auth/role/tenant/CSRF/upload/socket/deferred/mass-assignment boundaries. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R20.06 | Role escalation. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; backend/server.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-REVIEW: Focused reachable-handler/secondary-reference review and source searches; regression evidence covers auth/role/tenant/CSRF/upload/socket/deferred/mass-assignment boundaries. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R20.07 | Session leakage. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; backend/server.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-REVIEW: Focused reachable-handler/secondary-reference review and source searches; regression evidence covers auth/role/tenant/CSRF/upload/socket/deferred/mass-assignment boundaries. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R20.08 | Weak password handling. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; backend/server.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-REVIEW: Focused reachable-handler/secondary-reference review and source searches; regression evidence covers auth/role/tenant/CSRF/upload/socket/deferred/mass-assignment boundaries. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R20.09 | Insecure cookies. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; backend/server.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-REVIEW: Focused reachable-handler/secondary-reference review and source searches; regression evidence covers auth/role/tenant/CSRF/upload/socket/deferred/mass-assignment boundaries. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R20.10 | Missing CSRF/origin validation. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; backend/server.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-REVIEW: Focused reachable-handler/secondary-reference review and source searches; regression evidence covers auth/role/tenant/CSRF/upload/socket/deferred/mass-assignment boundaries. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R20.11 | Wildcard CORS. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; backend/server.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-REVIEW: Focused reachable-handler/secondary-reference review and source searches; regression evidence covers auth/role/tenant/CSRF/upload/socket/deferred/mass-assignment boundaries. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R20.12 | Hardcoded credentials. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; backend/server.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-REVIEW: Focused reachable-handler/secondary-reference review and source searches; regression evidence covers auth/role/tenant/CSRF/upload/socket/deferred/mass-assignment boundaries. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R20.13 | Disabled TLS verification. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; backend/server.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-REVIEW: Focused reachable-handler/secondary-reference review and source searches; regression evidence covers auth/role/tenant/CSRF/upload/socket/deferred/mass-assignment boundaries. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R20.14 | Unprotected Socket.IO commands. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; backend/server.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-REVIEW: Focused reachable-handler/secondary-reference review and source searches; regression evidence covers auth/role/tenant/CSRF/upload/socket/deferred/mass-assignment boundaries. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R20.15 | Unrestricted tenant room joins. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; backend/server.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-REVIEW: Focused reachable-handler/secondary-reference review and source searches; regression evidence covers auth/role/tenant/CSRF/upload/socket/deferred/mass-assignment boundaries. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R20.16 | Unsafe deferred endpoints. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; backend/server.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-REVIEW: Focused reachable-handler/secondary-reference review and source searches; regression evidence covers auth/role/tenant/CSRF/upload/socket/deferred/mass-assignment boundaries. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R20.17 | Mass assignment. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; backend/server.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-REVIEW: Focused reachable-handler/secondary-reference review and source searches; regression evidence covers auth/role/tenant/CSRF/upload/socket/deferred/mass-assignment boundaries. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R20.18 | Accidental deletion of existing features. | VERIFIED | CODEBASE_CONTEXT.md; PRODUCT_SPEC.md; ENGINEERING_ROADMAP.md; ARCHITECTURE_DECISIONS.md; TEST_STRATEGY.md; DECISION_REGISTER.md; IMPLEMENTATION_GUARDRAILS.md; FEATURE_PRESERVATION_MATRIX.md; P0_01_COMPLETION_REPORT.md; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-PRESERVE: Complete diff and 33-feature classification comparison; actual positive workflows; receipt title fix and both reasoned close callers verified. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R20.19 | Unnecessary rewriting of business logic. | VERIFIED | CODEBASE_CONTEXT.md; PRODUCT_SPEC.md; ENGINEERING_ROADMAP.md; ARCHITECTURE_DECISIONS.md; TEST_STRATEGY.md; DECISION_REGISTER.md; IMPLEMENTATION_GUARDRAILS.md; FEATURE_PRESERVATION_MATRIX.md; P0_01_COMPLETION_REPORT.md; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-PRESERVE: Complete diff and 33-feature classification comparison; actual positive workflows; receipt title fix and both reasoned close callers verified. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R20.20 | Broken frontend API integrations. | VERIFIED | CODEBASE_CONTEXT.md; PRODUCT_SPEC.md; ENGINEERING_ROADMAP.md; ARCHITECTURE_DECISIONS.md; TEST_STRATEGY.md; DECISION_REGISTER.md; IMPLEMENTATION_GUARDRAILS.md; FEATURE_PRESERVATION_MATRIX.md; P0_01_COMPLETION_REPORT.md; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-PRESERVE: Complete diff and 33-feature classification comparison; actual positive workflows; receipt title fix and both reasoned close callers verified. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R20.21 | Changes that unintentionally block legitimate operational flows. | VERIFIED | CODEBASE_CONTEXT.md; PRODUCT_SPEC.md; ENGINEERING_ROADMAP.md; ARCHITECTURE_DECISIONS.md; TEST_STRATEGY.md; DECISION_REGISTER.md; IMPLEMENTATION_GUARDRAILS.md; FEATURE_PRESERVATION_MATRIX.md; P0_01_COMPLETION_REPORT.md; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs | F-PRESERVE: Complete diff and 33-feature classification comparison; actual positive workflows; receipt title fix and both reasoned close callers verified. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R20.22 | Resolve verified P0-02 issues before reporting acceptance. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs; this matrix | F-REVIEW: Concrete receipt injection and QR audit bypass fixed; force-close caller compatibility restored; deployment and later financial limitations not waived. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R20.23 | Do not assert production readiness based on tests alone. Clearly distinguish implemented and verified controls from any remaining deployment/migration prerequisites. | VERIFIED | backend/security.js; backend/security-policy.js; backend/security-realtime.js; frontend/src/utils/apiFetch.ts; frontend/src/utils/sessionUI.tsx; frontend/src/utils/secureSocket.ts; all four frontend entries; backend/test/frontend-security.test.cjs; this matrix | F-REVIEW: Concrete receipt injection and QR audit bypass fixed; force-close caller compatibility restored; deployment and later financial limitations not waived. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |

### 21. DOCUMENTATION UPDATES

| ID | Requirement (owner text) | Status | Files/modules (current audited implementation) | Required verification / evidence | Remaining issues |
|---|---|---|---|---|---|
| R21.01 | After implementation, update: | VERIFIED | CODEBASE_CONTEXT.md; PRODUCT_SPEC.md; ENGINEERING_ROADMAP.md; ARCHITECTURE_DECISIONS.md; TEST_STRATEGY.md; DECISION_REGISTER.md; IMPLEMENTATION_GUARDRAILS.md; FEATURE_PRESERVATION_MATRIX.md; P0_01_COMPLETION_REPORT.md; this matrix | F-DOC: Current verified checkpoint/evidence/schema/roadmap/security exposure documented; historical evidence and UI direction retained; no deployment/migration claim. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R21.02 | CODEBASE_CONTEXT.md - Verified implementation changes only. | VERIFIED | CODEBASE_CONTEXT.md; PRODUCT_SPEC.md; ENGINEERING_ROADMAP.md; ARCHITECTURE_DECISIONS.md; TEST_STRATEGY.md; DECISION_REGISTER.md; IMPLEMENTATION_GUARDRAILS.md; FEATURE_PRESERVATION_MATRIX.md; P0_01_COMPLETION_REPORT.md; this matrix | F-DOC: Current verified checkpoint/evidence/schema/roadmap/security exposure documented; historical evidence and UI direction retained; no deployment/migration claim. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R21.03 | ARCHITECTURE_DECISIONS.md - Genuine new architectural decisions, if any. | VERIFIED | CODEBASE_CONTEXT.md; PRODUCT_SPEC.md; ENGINEERING_ROADMAP.md; ARCHITECTURE_DECISIONS.md; TEST_STRATEGY.md; DECISION_REGISTER.md; IMPLEMENTATION_GUARDRAILS.md; FEATURE_PRESERVATION_MATRIX.md; P0_01_COMPLETION_REPORT.md; this matrix | F-DOC: Current verified checkpoint/evidence/schema/roadmap/security exposure documented; historical evidence and UI direction retained; no deployment/migration claim. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R21.04 | TEST_STRATEGY.md - New P0-02 coverage and verification commands. | VERIFIED | CODEBASE_CONTEXT.md; PRODUCT_SPEC.md; ENGINEERING_ROADMAP.md; ARCHITECTURE_DECISIONS.md; TEST_STRATEGY.md; DECISION_REGISTER.md; IMPLEMENTATION_GUARDRAILS.md; FEATURE_PRESERVATION_MATRIX.md; P0_01_COMPLETION_REPORT.md; this matrix | F-DOC: Current verified checkpoint/evidence/schema/roadmap/security exposure documented; historical evidence and UI direction retained; no deployment/migration claim. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R21.05 | FEATURE_PRESERVATION_MATRIX.md - Any feature whose security or enablement status changed. | VERIFIED | CODEBASE_CONTEXT.md; PRODUCT_SPEC.md; ENGINEERING_ROADMAP.md; ARCHITECTURE_DECISIONS.md; TEST_STRATEGY.md; DECISION_REGISTER.md; IMPLEMENTATION_GUARDRAILS.md; FEATURE_PRESERVATION_MATRIX.md; P0_01_COMPLETION_REPORT.md; this matrix | F-DOC: Current verified checkpoint/evidence/schema/roadmap/security exposure documented; historical evidence and UI direction retained; no deployment/migration claim. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R21.06 | ENGINEERING_ROADMAP.md - Mark P0-02 complete only when its acceptance criteria pass. | VERIFIED | CODEBASE_CONTEXT.md; PRODUCT_SPEC.md; ENGINEERING_ROADMAP.md; ARCHITECTURE_DECISIONS.md; TEST_STRATEGY.md; DECISION_REGISTER.md; IMPLEMENTATION_GUARDRAILS.md; FEATURE_PRESERVATION_MATRIX.md; P0_01_COMPLETION_REPORT.md; this matrix | F-DOC: Current verified checkpoint/evidence/schema/roadmap/security exposure documented; historical evidence and UI direction retained; no deployment/migration claim. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R21.07 | Do not erase or overwrite previously approved UI modernization requirements. | VERIFIED | CODEBASE_CONTEXT.md; PRODUCT_SPEC.md; ENGINEERING_ROADMAP.md; ARCHITECTURE_DECISIONS.md; TEST_STRATEGY.md; DECISION_REGISTER.md; IMPLEMENTATION_GUARDRAILS.md; FEATURE_PRESERVATION_MATRIX.md; P0_01_COMPLETION_REPORT.md; this matrix | F-DOC: Current verified checkpoint/evidence/schema/roadmap/security exposure documented; historical evidence and UI direction retained; no deployment/migration claim. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R21.08 | Do not falsely mark outstanding security or legacy migration issues as complete. | VERIFIED | CODEBASE_CONTEXT.md; PRODUCT_SPEC.md; ENGINEERING_ROADMAP.md; ARCHITECTURE_DECISIONS.md; TEST_STRATEGY.md; DECISION_REGISTER.md; IMPLEMENTATION_GUARDRAILS.md; FEATURE_PRESERVATION_MATRIX.md; P0_01_COMPLETION_REPORT.md; this matrix | F-DOC: Current verified checkpoint/evidence/schema/roadmap/security exposure documented; historical evidence and UI direction retained; no deployment/migration claim. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |

### 22. COMPLETION REPORT

| ID | Requirement (owner text) | Status | Files/modules (current audited implementation) | Required verification / evidence | Remaining issues |
|---|---|---|---|---|---|
| R22.01 | When implementation and verification finish, STOP. | VERIFIED | this matrix; CODEBASE_CONTEXT.md; ARCHITECTURE_DECISIONS.md | F-REPORT: F report below supplies inventory, architecture, commands, counts, changed contracts, migration and limitations; conditional failure/success wording follows actual result; P0-03 not started. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R22.02 | Provide: | VERIFIED | this matrix; CODEBASE_CONTEXT.md; ARCHITECTURE_DECISIONS.md | F-REPORT: F report below supplies inventory, architecture, commands, counts, changed contracts, migration and limitations; conditional failure/success wording follows actual result; P0-03 not started. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R22.03 | Files changed. | VERIFIED | this matrix; CODEBASE_CONTEXT.md; ARCHITECTURE_DECISIONS.md | F-REPORT: F report below supplies inventory, architecture, commands, counts, changed contracts, migration and limitations; conditional failure/success wording follows actual result; P0-03 not started. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R22.04 | Dependencies added/removed and justification. | VERIFIED | this matrix; CODEBASE_CONTEXT.md; ARCHITECTURE_DECISIONS.md | F-REPORT: F report below supplies inventory, architecture, commands, counts, changed contracts, migration and limitations; conditional failure/success wording follows actual result; P0-03 not started. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R22.05 | Authentication architecture implemented. | VERIFIED | this matrix; CODEBASE_CONTEXT.md; ARCHITECTURE_DECISIONS.md | F-REPORT: F report below supplies inventory, architecture, commands, counts, changed contracts, migration and limitations; conditional failure/success wording follows actual result; P0-03 not started. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R22.06 | Password hashing approach. | VERIFIED | this matrix; CODEBASE_CONTEXT.md; ARCHITECTURE_DECISIONS.md | F-REPORT: F report below supplies inventory, architecture, commands, counts, changed contracts, migration and limitations; conditional failure/success wording follows actual result; P0-03 not started. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R22.07 | Session architecture. | VERIFIED | this matrix; CODEBASE_CONTEXT.md; ARCHITECTURE_DECISIONS.md | F-REPORT: F report below supplies inventory, architecture, commands, counts, changed contracts, migration and limitations; conditional failure/success wording follows actual result; P0-03 not started. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R22.08 | Tenant isolation mechanism. | VERIFIED | this matrix; CODEBASE_CONTEXT.md; ARCHITECTURE_DECISIONS.md | F-REPORT: F report below supplies inventory, architecture, commands, counts, changed contracts, migration and limitations; conditional failure/success wording follows actual result; P0-03 not started. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R22.09 | RBAC/capability implementation. | VERIFIED | this matrix; CODEBASE_CONTEXT.md; ARCHITECTURE_DECISIONS.md | F-REPORT: F report below supplies inventory, architecture, commands, counts, changed contracts, migration and limitations; conditional failure/success wording follows actual result; P0-03 not started. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R22.10 | Customer QR/session security implementation. | VERIFIED | this matrix; CODEBASE_CONTEXT.md; ARCHITECTURE_DECISIONS.md | F-REPORT: F report below supplies inventory, architecture, commands, counts, changed contracts, migration and limitations; conditional failure/success wording follows actual result; P0-03 not started. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R22.11 | HTTP security coverage. | VERIFIED | this matrix; CODEBASE_CONTEXT.md; ARCHITECTURE_DECISIONS.md | F-REPORT: F report below supplies inventory, architecture, commands, counts, changed contracts, migration and limitations; conditional failure/success wording follows actual result; P0-03 not started. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R22.12 | Socket.IO security coverage. | VERIFIED | this matrix; CODEBASE_CONTEXT.md; ARCHITECTURE_DECISIONS.md | F-REPORT: F report below supplies inventory, architecture, commands, counts, changed contracts, migration and limitations; conditional failure/success wording follows actual result; P0-03 not started. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R22.13 | CORS/CSRF/origin protections. | VERIFIED | this matrix; CODEBASE_CONTEXT.md; ARCHITECTURE_DECISIONS.md | F-REPORT: F report below supplies inventory, architecture, commands, counts, changed contracts, migration and limitations; conditional failure/success wording follows actual result; P0-03 not started. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R22.14 | Legacy authentication changes. | VERIFIED | this matrix; CODEBASE_CONTEXT.md; ARCHITECTURE_DECISIONS.md | F-REPORT: F report below supplies inventory, architecture, commands, counts, changed contracts, migration and limitations; conditional failure/success wording follows actual result; P0-03 not started. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R22.15 | Deferred endpoint handling. | VERIFIED | this matrix; CODEBASE_CONTEXT.md; ARCHITECTURE_DECISIONS.md | F-REPORT: F report below supplies inventory, architecture, commands, counts, changed contracts, migration and limitations; conditional failure/success wording follows actual result; P0-03 not started. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R22.16 | Existing functionality preserved. | VERIFIED | this matrix; CODEBASE_CONTEXT.md; ARCHITECTURE_DECISIONS.md | F-REPORT: F report below supplies inventory, architecture, commands, counts, changed contracts, migration and limitations; conditional failure/success wording follows actual result; P0-03 not started. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R22.17 | Any intentionally changed legacy behavior. | VERIFIED | this matrix; CODEBASE_CONTEXT.md; ARCHITECTURE_DECISIONS.md | F-REPORT: F report below supplies inventory, architecture, commands, counts, changed contracts, migration and limitations; conditional failure/success wording follows actual result; P0-03 not started. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R22.18 | Route inventory before/after. | VERIFIED | this matrix; CODEBASE_CONTEXT.md; ARCHITECTURE_DECISIONS.md | F-REPORT: F report below supplies inventory, architecture, commands, counts, changed contracts, migration and limitations; conditional failure/success wording follows actual result; P0-03 not started. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R22.19 | Socket inventory before/after. | VERIFIED | this matrix; CODEBASE_CONTEXT.md; ARCHITECTURE_DECISIONS.md | F-REPORT: F report below supplies inventory, architecture, commands, counts, changed contracts, migration and limitations; conditional failure/success wording follows actual result; P0-03 not started. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R22.20 | Exact test commands and results. | VERIFIED | this matrix; CODEBASE_CONTEXT.md; ARCHITECTURE_DECISIONS.md | F-REPORT: F report below supplies inventory, architecture, commands, counts, changed contracts, migration and limitations; conditional failure/success wording follows actual result; P0-03 not started. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R22.21 | Two-tenant adversarial test results. | VERIFIED | this matrix; CODEBASE_CONTEXT.md; ARCHITECTURE_DECISIONS.md | F-REPORT: F report below supplies inventory, architecture, commands, counts, changed contracts, migration and limitations; conditional failure/success wording follows actual result; P0-03 not started. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R22.22 | Existing legitimate workflow regression-test results. | VERIFIED | this matrix; CODEBASE_CONTEXT.md; ARCHITECTURE_DECISIONS.md | F-REPORT: F report below supplies inventory, architecture, commands, counts, changed contracts, migration and limitations; conditional failure/success wording follows actual result; P0-03 not started. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R22.23 | Frontend test/typecheck/build results. | VERIFIED | this matrix; CODEBASE_CONTEXT.md; ARCHITECTURE_DECISIONS.md | F-REPORT: F report below supplies inventory, architecture, commands, counts, changed contracts, migration and limitations; conditional failure/success wording follows actual result; P0-03 not started. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R22.24 | Remaining known security limitations. | VERIFIED | this matrix; CODEBASE_CONTEXT.md; ARCHITECTURE_DECISIONS.md | F-REPORT: F report below supplies inventory, architecture, commands, counts, changed contracts, migration and limitations; conditional failure/success wording follows actual result; P0-03 not started. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R22.25 | Any account migration/reset requirements. | VERIFIED | this matrix; CODEBASE_CONTEXT.md; ARCHITECTURE_DECISIONS.md | F-REPORT: F report below supplies inventory, architecture, commands, counts, changed contracts, migration and limitations; conditional failure/success wording follows actual result; P0-03 not started. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R22.26 | Git working-tree status and checkpoint information. | VERIFIED | this matrix; CODEBASE_CONTEXT.md; ARCHITECTURE_DECISIONS.md | F-REPORT: F report below supplies inventory, architecture, commands, counts, changed contracts, migration and limitations; conditional failure/success wording follows actual result; P0-03 not started. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R22.27 | Confirmation no production access occurred. | VERIFIED | this matrix; CODEBASE_CONTEXT.md; ARCHITECTURE_DECISIONS.md | F-REPORT: F report below supplies inventory, architecture, commands, counts, changed contracts, migration and limitations; conditional failure/success wording follows actual result; P0-03 not started. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R22.28 | Confirmation P0-03 was NOT started. | VERIFIED | this matrix; CODEBASE_CONTEXT.md; ARCHITECTURE_DECISIONS.md | F-REPORT: F report below supplies inventory, architecture, commands, counts, changed contracts, migration and limitations; conditional failure/success wording follows actual result; P0-03 not started. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R22.29 | Whether P0-02 satisfies its acceptance criteria. | VERIFIED | this matrix; CODEBASE_CONTEXT.md; ARCHITECTURE_DECISIONS.md | F-REPORT: F report below supplies inventory, architecture, commands, counts, changed contracts, migration and limitations; conditional failure/success wording follows actual result; P0-03 not started. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R22.30 | If any required security control or regression requirement remains incomplete, explicitly report: | VERIFIED | this matrix; CODEBASE_CONTEXT.md; ARCHITECTURE_DECISIONS.md | F-REPORT: F report below supplies inventory, architecture, commands, counts, changed contracts, migration and limitations; conditional failure/success wording follows actual result; P0-03 not started. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R22.31 | **P0-02 NOT ACCEPTANCE-READY** | VERIFIED | this matrix; CODEBASE_CONTEXT.md; ARCHITECTURE_DECISIONS.md | F-REPORT: F report below supplies inventory, architecture, commands, counts, changed contracts, migration and limitations; conditional failure/success wording follows actual result; P0-03 not started. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R22.32 | Explain the exact outstanding issues and what is required to resolve them. | VERIFIED | this matrix; CODEBASE_CONTEXT.md; ARCHITECTURE_DECISIONS.md | F-REPORT: F report below supplies inventory, architecture, commands, counts, changed contracts, migration and limitations; conditional failure/success wording follows actual result; P0-03 not started. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R22.33 | If all acceptance criteria pass, report: | VERIFIED | this matrix; CODEBASE_CONTEXT.md; ARCHITECTURE_DECISIONS.md | F-REPORT: F report below supplies inventory, architecture, commands, counts, changed contracts, migration and limitations; conditional failure/success wording follows actual result; P0-03 not started. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R22.34 | **P0-02 IMPLEMENTATION COMPLETE — READY FOR REVIEW** | VERIFIED | this matrix; CODEBASE_CONTEXT.md; ARCHITECTURE_DECISIONS.md | F-REPORT: F report below supplies inventory, architecture, commands, counts, changed contracts, migration and limitations; conditional failure/success wording follows actual result; P0-03 not started. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R22.35 | Do not automatically proceed into P0-03. | VERIFIED | this matrix; CODEBASE_CONTEXT.md; ARCHITECTURE_DECISIONS.md | F-REPORT: F report below supplies inventory, architecture, commands, counts, changed contracts, migration and limitations; conditional failure/success wording follows actual result; P0-03 not started. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |
| R22.36 | Wait for owner review and authorization. | VERIFIED | this matrix; CODEBASE_CONTEXT.md; ARCHITECTURE_DECISIONS.md | F-REPORT: F report below supplies inventory, architecture, commands, counts, changed contracts, migration and limitations; conditional failure/success wording follows actual result; P0-03 not started. | No outstanding P0-02 implementation issue; deployment limits are recorded in F-LIMITS. |

## Source brief (verbatim)

```text
# REZTRO — P0-02: PRODUCTION SECURITY IMPLEMENTATION

## AUTHORIZATION

P0-01 and the pre-implementation documentation checkpoint are complete.

The Firestore emulator recovery has also completed successfully.

Previously verified:

- Backend tests: 12/12 passed.
- Actual Firestore emulator test: 1/1 passed.
- Disposable Firebase project: `demo-reztro-test`.
- Backend syntax check passed.
- HTTP route inventory check passed.
- No production access occurred.
- Documentation checkpoint committed at `b863cad`.
- Original baseline tag `3a75fed` remains unchanged.

You are now authorized to implement **P0-02 — Authentication, Tenant Isolation, RBAC, and Socket.IO Security**.

This is a real production-oriented application implementation phase, not another planning-only phase.

Complete P0-02 only. Do not automatically begin P0-03.

---

# 1. MANDATORY DOCUMENT REVIEW

Before editing application code, read and follow:

- CODEBASE_CONTEXT.md
- PRODUCT_SPEC.md
- ENGINEERING_ROADMAP.md
- ARCHITECTURE_DECISIONS.md
- TEST_STRATEGY.md
- DECISION_REGISTER.md
- IMPLEMENTATION_GUARDRAILS.md
- FEATURE_PRESERVATION_MATRIX.md
- P0_01_COMPLETION_REPORT.md

Apply the approved D01, D02 and D03 product-owner decisions.

D06's exact billing/tax policy is still pending. Do not invent or implement it.

Preserve the existing 33 feature-preservation entries and their approved classifications.

If documentation and implementation disagree, inspect the relevant source and document the verified difference.

Do not silently invent product policy.

---

# 2. CORE IMPLEMENTATION PRINCIPLE

P0-02 is a SECURITY HARDENING phase, not a product rebuild.

The objective is:

**Preserve existing Reztro functionality while introducing production-oriented authentication, authorization, tenant isolation, and realtime security.**

Do not rewrite existing business logic merely because security needs to be introduced.

Prefer protecting existing business operations with reusable server-side security middleware and trusted request context.

The intended architecture is:

Client Request / Socket Connection
↓
Authentication
↓
Server-managed Session / Guest Capability
↓
Trusted Principal
↓
Tenant / Resource Scope
↓
Server-derived Capabilities
↓
Authorization
↓
Existing Business Operation

Client-provided restaurantId, tenantId, role, permissions, or other identity claims must never establish authorization.

Security must fail closed.

---

# 3. MANDATORY EXISTING FUNCTIONALITY PRESERVATION

Existing features must not be silently removed, rewritten, or degraded.

Before changing a module:

1. Identify its current callers and consumers.
2. Identify its dependencies and relevant database collections.
3. Identify which existing workflows may regress.
4. Prefer wrapping existing business operations with authentication/authorization rather than rewriting their internal logic.
5. Preserve the current API contract wherever safely possible.
6. Where a security-driven contract change is unavoidable, update all affected frontend and backend consumers together.
7. Preserve existing data and historical records.
8. Test legitimate authorized workflows in addition to unauthorized-access rejection.
9. Compare HTTP and Socket.IO inventories before and after implementation.
10. Clearly report every intentionally changed legacy behavior.

Do not modify:

- Billing formulas.
- Payment calculations.
- Order pricing.
- Kitchen lifecycle transitions.
- Inventory calculation logic.
- Promotion or loyalty calculation logic.
- Existing menu/cart business rules.
- Existing UI appearance beyond security integration requirements.

Do not delete existing APIs solely because their current authentication is insecure.

Secure approved operational functionality.

If an incomplete or deferred endpoint cannot be safely exposed, server-disable it while preserving its implementation, data, and documented product intent.

**DEFERRED DOES NOT MEAN DELETED.**

If a security implementation requires changing unrelated business rules, financial logic, or persistent data structures beyond approved P0-02 scope, stop and request clarification.

Do not claim zero regression without verification.

---

# 4. PRODUCTION ENGINEERING STANDARD

All newly introduced code must be production-oriented.

Do not implement:

- Demo authentication.
- Temporary authentication bypasses.
- Fake authorization middleware.
- Hardcoded passwords.
- Hardcoded tenant IDs.
- Hardcoded session tokens.
- Insecure fallback secrets.
- Plaintext password verification fallbacks.
- Client-controlled roles or capabilities.
- Browser localStorage as the authoritative authentication source.
- Wildcard authenticated CORS.
- Disabled TLS verification.
- Unauthenticated Socket.IO tenant rooms.
- Frontend-only route authorization.
- Silent security errors.
- TODO placeholders for required P0-02 security behavior.

Prefer the smallest production-quality implementation that completely satisfies the current phase.

Do not choose a shortcut that knowingly introduces security, maintainability, data-integrity, or correctness debt.

Follow the existing React/Vite, Express/Node, Firebase Admin/Firestore and Socket.IO architecture.

Do not rewrite the framework or database.

---

# 5. PRE-IMPLEMENTATION SAFETY CHECK

Before modifying application code:

- Inspect Git status.
- Preserve the existing checkpoint/history.
- Verify no credentials or private environment files are tracked or staged.
- Preserve the verified Firestore emulator recovery changes.
- Confirm integration tests cannot access production Firestore.
- Confirm a disposable project and loopback emulator are configured.
- Verify the temporary Java runtime is available before rerunning emulator tests.

The previously modified test files must be preserved:

- `backend/scripts/run-tests.cjs`
- `backend/test/baseline.test.cjs`

Do not run the previously identified live-write probe `backend/test.js`.

Do not access production infrastructure or run production migrations.

A new Git commit is not a prerequisite for implementation if local environment restrictions prevent it. Preserve the existing changes and report their status.

---

# 6. AUTHENTICATION ARCHITECTURE

Implement a unified server-side authentication model.

Create a trusted authenticated principal representation supporting:

- User/principal identity.
- Tenant membership.
- Staff/admin identity.
- Server-derived role.
- Server-derived capabilities.
- Authentication session identity.
- Session expiration and revocation state.
- Applicable resource/assignment scope.

Centralize authentication context creation.

Do not duplicate authentication parsing across individual route handlers.

Protected route handlers should receive trusted context from reusable middleware/services.

---

# 7. STAFF AND ADMIN LOGIN

Implement authentication according to approved D03.

Required:

- Controlled staff/admin provisioning.
- Secure password storage.
- Secure password verification.
- Server-managed authenticated sessions.
- Revocable sessions.
- HttpOnly cookie-based authentication where supported by the validated deployment environment.
- Secure cookie configuration in production.
- Appropriate SameSite configuration.
- Explicit expiration.
- Logout invalidation.
- Disabled/revoked account handling.
- Server-side session validation.

Select an appropriate established password hashing library/algorithm compatible with the current Node deployment.

Do not store plaintext passwords or introduce reversible password encryption.

Do not expose password hashes through API responses.

If legacy records contain plaintext credentials, implement and document a controlled migration/password-reset strategy.

Do not silently retain plaintext fallback authentication.

Preserve historical staff/user records.

The weak legacy Google tokeninfo authentication path must be safely disabled/deferred unless it can be secured within the approved architecture without expanding scope.

Preserve its future product intent.

---

# 8. SESSION SECURITY

Implement server-managed, revocable authenticated sessions.

Required properties:

- Cryptographically unpredictable session identifier.
- Secure server-side session validation.
- Explicit expiration.
- Logout invalidation.
- Single-session or user-wide revocation where appropriate.
- Disabled account revocation behavior.
- No tokens in URLs.
- No raw session tokens in logs.
- No hardcoded fallback secrets.
- No unauthenticated development bypass in production.

If using Firestore for session persistence, document the schema, expiration behavior, lookup strategy and cleanup requirements.

Avoid unnecessary distributed infrastructure.

---

# 9. TENANT ISOLATION

Tenant isolation is mandatory.

Every protected business operation must derive the authorized tenant/resource scope from trusted server context.

A user from restaurant/tenant A must not be able to access restaurant/tenant B by changing:

- URL parameters.
- Request body.
- Query parameters.
- Socket payloads.
- Room names.
- Client-side role or restaurant identifiers.

Verify ownership and scope of the requested resource server-side.

Prevent unauthorized cross-tenant reads and writes.

Owner privileges must remain tenant-scoped.

Do not implement the future founder/global admin panel during P0-02.

Preserve the architecture required for that future feature.

---

# 10. RBAC AND CAPABILITIES

Implement reusable server-derived authorization according to D02.

CUSTOMER

- Authorized table/session access.
- Menu browsing.
- Permitted ordering.
- Permitted shared bill view.
- Assistance/payment request.
- No staff/admin authority.
- No payment settlement authority.

FLOOR STAFF / WAITER

- Assigned operational scope.
- Order creation.
- Table and order handling.
- Service requests.
- Payment handling requests.
- No automatic refund, discount administration or owner privileges.

KITCHEN

- Kitchen/KDS operational scope.
- Accept/start/ready food as permitted by the existing workflow.
- No financial administration.
- No customer-data export.
- No owner configuration access.

MANAGER

- Outlet operational scope.
- Explicit settlement capability.
- Authorized corrections/reconciliation.
- Sensitive actions require appropriate audit/reason controls.

OWNER

- Tenant administration.
- Staff/access management.
- Financial configuration.
- Reporting.
- High-risk configuration.

CASHIER

- Explicit payment/settlement capability.
- Never automatically assign cashier privileges to every waiter.

HELPER/CLEANER

- No financial permissions.

Enforce verified assignment/resource boundaries wherever existing data supports them.

If finer-grained policy remains unresolved, document the gap rather than silently granting broader access.

---

# 11. CUSTOMER QR SECURITY

Customer QR participation must be separate from staff authentication.

Implement a secure, scoped guest/table-session capability consistent with the existing QR and session architecture.

Requirements:

- Guest access is restricted to the authorized session.
- Knowing restaurantId or table name alone must not grant privileged access.
- Customer phone number is contact information, not identity verification.
- Expired, closed or revoked session capabilities cannot create new orders.
- Guest capabilities cannot become staff/admin capabilities.
- Sensitive tenant data must not be exposed.
- Capability generation and validation must use secure, non-guessable values.

Inspect the actual QR/session bootstrap flow before implementing it. Preserve the legitimate customer scan-to-order experience while defining a secure capability issuance mechanism.

Do not silently require a new customer login or OTP flow without approval.

Do not implement loyalty identity in P0-02.

---

# 12. HTTP ROUTE PROTECTION

Use the P0-01 route inventory as the baseline.

The previous inventory reported:

- 81 unique HTTP routes.
- 4 public routes.
- 5 authentication-entry routes.
- 40 protected targets.
- 31 deferred targets.
- 1 health route.
- 13 dormant registrations.

Re-run the inventory and verify the actual source.

Classify each reachable endpoint explicitly:

- PUBLIC.
- AUTH_ENTRY.
- PROTECTED.
- DEFERRED_DISABLED.
- HEALTH.

Default deny.

Public endpoints must be explicitly allowlisted.

Protect routers consistently through reusable middleware.

Deferred routes must not become authentication bypasses.

Do not confuse intended route classification with actual enforcement.

Verify enforcement using integration tests.

---

# 13. SOCKET.IO SECURITY

Socket.IO must follow the same trust model as HTTP.

The earlier inventory contained approximately 11 client commands and 24 emitted event names.

Verify the current inventory.

Implement:

- Authenticated connection/handshake where required.
- Trusted server-derived principal.
- Tenant and resource scope verification.
- Capability enforcement for incoming commands.
- Authorized room membership.
- Tenant-scoped and session-scoped rooms where appropriate.
- Unauthorized join rejection.
- Cross-tenant command rejection.
- No unrestricted caller-selected restaurant room access.
- Appropriate handling of revoked/expired sessions.
- Protected server emissions containing tenant data.

Ensure an authenticated tenant A user cannot join tenant B rooms or receive tenant B events.

Realtime events are projections of durable state, not the authoritative source of business state.

Do not redesign the existing order/KDS lifecycle in this phase.

---

# 14. CORS, CSRF AND ORIGIN SECURITY

Because authenticated browser requests will use cookies, implement appropriate CSRF and origin protections.

Requirements:

- Exact environment-driven allowed origins.
- No wildcard authenticated CORS.
- Intentional credentials configuration.
- Secure cookie flags.
- Appropriate CSRF protection for authenticated state-changing operations.
- Origin validation where applicable.
- Separate local/test/staging/production configuration.
- No disabled TLS verification.

Do not weaken production browser security to resolve local development issues.

---

# 15. FRONTEND INTEGRATION

Update the existing four frontends only as required for the new authentication model:

- Customer QR menu.
- Staff dashboard.
- Kitchen/KDS.
- Admin dashboard.

Requirements:

- Safe authenticated API transport.
- Correct cookie/credentials handling.
- Safe Socket.IO authentication integration.
- Clear 401 handling.
- Clear 403 handling.
- Session-expiration handling.
- Logout handling.
- Environment-driven API/socket origins.
- No duplicated insecure authentication logic.

Do not redesign layouts, visual components, navigation aesthetics or responsive behavior during P0-02.

The planned UI modernization remains preserved in the roadmap.

---

# 16. DEFERRED FEATURES

Preserve existing source code, collections, historical records and product intent for all deferred features.

This includes:

- Inventory automation.
- Loyalty.
- Promotions.
- Advanced reservations/helpers.
- Delivery integrations.
- Advanced CRM/marketing.
- Multi-outlet.
- AI restaurant intelligence.
- AR/3D.
- Future offline capabilities.

If an existing deferred feature exposes unsafe mutations, restrict or server-disable its affected endpoints.

Do not delete the feature to make tests pass.

Document what is required before re-enablement.

Do not mount dormant Swiggy/Zomato integrations.

---

# 17. SECURITY ERRORS AND LOGGING

Provide consistent security responses.

401:
Missing, invalid or expired authentication.

403:
Authenticated principal without the required authorization.

Avoid leaking:

- Password validity details.
- Raw session identifiers.
- Authentication cookies.
- Sensitive account details.
- Other-tenant information.
- Internal Firestore errors.
- Stack traces in public API responses.

Record appropriate security events such as login success/failure, logout, revocation and authorization denial.

Never log passwords, credentials, session tokens or private configuration values.

Do not introduce an unnecessarily large observability platform.

---

# 18. MANDATORY AUTOMATED TESTS

P0-02 cannot be accepted without automated tests.

AUTHENTICATION

- Valid login succeeds.
- Wrong password fails.
- Revoked/disabled account fails.
- Logout invalidates the session.
- Expired/invalid session is rejected.
- Unauthenticated protected requests fail.

AUTHORIZATION

- Waiter cannot perform owner-only operations.
- Kitchen cannot access privileged financial/admin operations.
- Customer cannot access staff/admin operations.
- Explicit cashier/manager capability is enforced.
- Correct 401 and 403 responses.

TENANT ISOLATION

Use at least two independent test tenants.

Prove tenant A cannot:

- Read tenant B resources.
- Mutate tenant B resources.
- Bypass security by changing restaurantId.
- Join tenant B Socket.IO rooms.
- Execute commands against tenant B.
- Receive tenant B protected realtime events.

GUEST SECURITY

- Valid scoped capability permits intended actions.
- Invalid/stale capability fails.
- Phone number alone does not authenticate.
- Guest cannot escalate privileges.
- Legitimate QR-to-order functionality continues.

CORS/CSRF

- Trusted origins work.
- Untrusted origins fail.
- Missing/invalid required CSRF protection fails.

DEFERRED ENDPOINTS

- Insecure deferred features cannot bypass authentication.

EXISTING FUNCTIONALITY REGRESSION

Test approved operational workflows for authorized users.

Cover representative customer ordering, staff access, kitchen event delivery and administrative access at the integration boundary.

Do not consider security implementation complete merely because every previously working operation now returns 401 or 403.

Use synthetic fixtures and the disposable Firestore emulator only.

---

# 19. EXISTING BASELINE VERIFICATION

Run all relevant existing tests and new P0-02 tests.

At minimum, run the appropriate equivalents of:

- Backend syntax check.
- Backend automated tests.
- Actual disposable Firestore emulator verification.
- Route inventory check.
- Frontend tests.
- Frontend baseline typecheck.
- Four-entry frontend production build verification.
- Git diff whitespace/check verification.

The P0-01 frontend baseline had 37 known TypeScript diagnostics.

Do not introduce new untracked diagnostics.

Do not broaden this phase into an unrelated TypeScript cleanup.

Verify the test harness continues to fail closed when emulator configuration is missing.

---

# 20. SECURITY AND REGRESSION REVIEW

Before claiming completion, review all modified code for:

- Missing route protection.
- Authentication bypass.
- Unverified tenant ownership.
- Caller-controlled permissions.
- Role escalation.
- Session leakage.
- Weak password handling.
- Insecure cookies.
- Missing CSRF/origin validation.
- Wildcard CORS.
- Hardcoded credentials.
- Disabled TLS verification.
- Unprotected Socket.IO commands.
- Unrestricted tenant room joins.
- Unsafe deferred endpoints.
- Mass assignment.
- Accidental deletion of existing features.
- Unnecessary rewriting of business logic.
- Broken frontend API integrations.
- Changes that unintentionally block legitimate operational flows.

Resolve verified P0-02 issues before reporting acceptance.

Do not assert production readiness based on tests alone. Clearly distinguish implemented and verified controls from any remaining deployment/migration prerequisites.

---

# 21. DOCUMENTATION UPDATES

After implementation, update:

CODEBASE_CONTEXT.md
- Verified implementation changes only.

ARCHITECTURE_DECISIONS.md
- Genuine new architectural decisions, if any.

TEST_STRATEGY.md
- New P0-02 coverage and verification commands.

FEATURE_PRESERVATION_MATRIX.md
- Any feature whose security or enablement status changed.

ENGINEERING_ROADMAP.md
- Mark P0-02 complete only when its acceptance criteria pass.

Do not erase or overwrite previously approved UI modernization requirements.

Do not falsely mark outstanding security or legacy migration issues as complete.

---

# 22. COMPLETION REPORT

When implementation and verification finish, STOP.

Provide:

1. Files changed.
2. Dependencies added/removed and justification.
3. Authentication architecture implemented.
4. Password hashing approach.
5. Session architecture.
6. Tenant isolation mechanism.
7. RBAC/capability implementation.
8. Customer QR/session security implementation.
9. HTTP security coverage.
10. Socket.IO security coverage.
11. CORS/CSRF/origin protections.
12. Legacy authentication changes.
13. Deferred endpoint handling.
14. Existing functionality preserved.
15. Any intentionally changed legacy behavior.
16. Route inventory before/after.
17. Socket inventory before/after.
18. Exact test commands and results.
19. Two-tenant adversarial test results.
20. Existing legitimate workflow regression-test results.
21. Frontend test/typecheck/build results.
22. Remaining known security limitations.
23. Any account migration/reset requirements.
24. Git working-tree status and checkpoint information.
25. Confirmation no production access occurred.
26. Confirmation P0-03 was NOT started.
27. Whether P0-02 satisfies its acceptance criteria.

If any required security control or regression requirement remains incomplete, explicitly report:

**P0-02 NOT ACCEPTANCE-READY**

Explain the exact outstanding issues and what is required to resolve them.

If all acceptance criteria pass, report:

**P0-02 IMPLEMENTATION COMPLETE — READY FOR REVIEW**

Do not automatically proceed into P0-03.

Wait for owner review and authorization.

---

# FINAL PRODUCT PRINCIPLE

Reztro must grow into a comprehensive restaurant operating system.

The immediate goal is to make its existing foundation reliable and secure, not reduce its functionality.

Preserve existing capabilities, strengthen the architecture, verify legitimate operational workflows, and introduce new features through controlled vertical slices.

P0-02 must improve security without unnecessarily rewriting or degrading the existing restaurant business logic.
```

## Evidence log

- Starting checkpoint: b863cad; p0-01-baseline remains 3a75fed. Existing uncommitted emulator recovery changes: backend/scripts/run-tests.cjs and backend/test/baseline.test.cjs. No automatic staging, commits, resets or tag changes.
- Baseline evidence from completed recovery: backend 12/12; actual Firestore emulator 1/1 write/read/delete; syntax and inventory passed. These are preconditions, not P0-02 security acceptance.

### Batch B progress — 2026-09-28

- Added backend/security.js after searching runtime configuration, server auth handlers and existing engines: none implements shared authentication. Keeping credentials/sessions separate avoids expanding the 3,331-line business server.
- Added backend/scripts/provision-account.cjs because no controlled owner bootstrap/reset utility exists; stdin-only input and explicit environment protect secrets. It reuses runtime validation and the authentication service. No production invocation occurred.
- Added backend/test/security.test.cjs because substantial security integration coverage is distinct from the small existing SDK probe. It uses actual disposable Firestore, not a mocked database. Extended run-tests.cjs while preserving its explicit integration-target requirement.
- Command: PATH='/private/tmp/reztro-java21-zulu/zulu21.52.203-ca-jre21.0.12.1-macosx_x64/Contents/Home/bin':"$PATH" npm --prefix backend run test:emulator. Exit 0: 10 tests passed (original probe plus service suite and 8 subtests). Services are not yet wired into HTTP/Socket.IO; this is not phase acceptance.
- Password choice: Node crypto.scrypt, N=131072/r=8/p=1, 16-byte random salt, 64-byte output, timingSafeEqual; at most two concurrent hashes. Sources: https://nodejs.org/api/crypto.html#cryptoscryptpassword-salt-keylen-options-callback and https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html.

### Batch C progress — 2026-09-28

- Added backend/security-policy.js after inspecting every server registration and the existing route inventory. No reusable authorization module existed; explicit policy/resource checks are separate from credentials and unchanged financial engines.
- Existing server handlers are wrapped with shared authentication, origin/CSRF, capability and ownership checks. New session/logout/controlled account endpoints share the same service. Legacy auth and optional handlers remain in source but are intercepted by policy; this behavior is not yet integration-verified.
- Guest capability issuance is bound to a verified QR and active table session; independent per-session HttpOnly cookies avoid overwriting another table capability.
- Deferred inventory/loyalty settlement callbacks and reservation timer are gated without changing their calculations. The existing order/KDS lifecycle and financial formulas remain unchanged.
- Assignment date checks require explicit restaurantTimezone on the tenant profile; missing/invalid timezone denies assigned scope rather than granting tenant-wide access. Owner profile update accepts a validated IANA timezone. This operational setting must be configured before assigned staff use.

### Evidence C-2026-09-28 — interrupted HTTP batch recovered and verified

Current owner boundary: finish this HTTP recovery/verification batch, then stop for review. Do not begin Batch D, frontend integration or P0-03. Earlier evidence entries are historical; the HTTP wiring is now tested. **P0-02 remains NOT ACCEPTANCE-READY.**

Recovered all existing files without resets, staging, commits or tag changes. HEAD remains `b863cad`; `p0-01-baseline` remains `3a75fed`. There are no staged changes. The uncommitted recovery harness and security implementation were retained. No new file was introduced in this continuation; existing security tests, middleware and inventory generator were extended.

The interrupted emulator result was unknown. A fresh run first passed 20 tests. Three additional regressions then reproduced guest active-table disclosure (200 instead of 403), editor recipe loss (missing ingredients), and cross-tenant session-bill contamination (foreign order returned). That diagnostic run exited 1, with 18 passes / 4 failures including the failing parent test. After the targeted fixes and compatibility assertions, the final actual emulator run passed **26/26**, zero failures, skips or cancellations (24.733 seconds, exit 0): one SDK probe, eight credential/session subtests, fifteen HTTP subtests, and two parent tests.

| Recovery requirement | Status | Implementation / changed files | Verification evidence | Remaining issues |
|---|---|---|---|---|
| Guest active-table denial with legitimate QR/session operation preserved | VERIFIED | security-policy.js; security.test.cjs | Guest list GET returns 403. QR resolve/join, participant registration, order creation and own bill return success; guest staff/settlement access returns 403. | Browser bootstrap/transport remains Batch E. |
| Same-tenant recipe read/edit; cross-tenant editing denied | VERIFIED | security-policy.js; security.test.cjs | Owner sees ingredients; own PUT persists/readbacks edited ingredients. Foreign tenant path and foreign document substitution return 403; tenant B recipe remains unchanged. Public/guest and foreign-tenant catalog projections omit ingredients. | Existing frontend must send authenticated credentials in Batch E. |
| Session bills exclude foreign tenant data | VERIFIED | server.js tenant-filtered query; security-policy.js projections; security.test.cjs | Seeded tenant B order deliberately points at tenant A session. Bill excludes both foreign order and merged item; private item fields are stripped. Owner A cannot read B bill. | Session concurrency/business lifecycle belongs to P0-03. |
| Assignment display-role compatibility without escalation | VERIFIED | security-policy.js; security.test.cjs | Existing UI-shaped assignment POST/PUT/DELETE succeed for owner. Writing display role `Owner` on assignment and staff profile leaves membership unchanged and session role `waiter`, same capabilities and tenant. Waiter self-edit/create denied; capabilities/permissions/membership/dotted-field injection rejected; foreign tenant rejected. | Account grants continue through controlled provisioning; no automatic legacy role migration. |
| Default deny and explicit HTTP classifications | VERIFIED | security-policy.js; baseline.test.cjs; route-inventory.py; generated inventories | Every registered route matches policy; unclassified registration throws. All 78 protected/deferred unique pairs reject unauthenticated requests with 401. | Socket transport remains insecure and is explicitly outside this verification. |
| Tenant/resource ownership coverage | VERIFIED | security-policy.js; security.test.cjs | All 31 protected business route patterns with tenant path parameters reject foreign tenant; all 17 with explicit document references reject foreign documents and preserve their data. Representative body/query/menu-ID and same-tenant unassigned-table denials also pass. | This is not exhaustive testing of every body permutation, race, or browser consumer. |
| Operational compatibility at HTTP boundary | VERIFIED | server.js wrappers; security-policy.js; security.test.cjs | Owner category management; assigned waiter session/order; kitchen history/preparation; explicit cashier settlement; Origin/CSRF; HTTP logout pass. Helper history omits finance and contact fields. | No socket event delivery or four-interface browser workflow verification yet. |
| Multipart/parser boundary | VERIFIED | server.js upload limits; security-policy.js; security.test.cjs | Missing auth and foreign tenant rejected before upload; forged image signature rejected; malformed JSON error does not echo sensitive input. | Valid Cloudinary upload, full decoder validation and size-limit boundary tests remain unverified; no external media provider was called. |

Exact commands/results:

```text
python3 scripts/route-inventory.py
  exit 0; refreshed reviewed classifications and source locations
npm --prefix backend run check:syntax
  exit 0; Backend syntax passed (no application execution)
npm --prefix backend test
  exit 0; 12 tests passed, 0 failed
python3 scripts/route-inventory.py --check
  exit 0; 88 active registrations / 86 unique; 13 dormant; 11 socket commands / 24 event names
PATH='/private/tmp/reztro-java21-zulu/zulu21.52.203-ca-jre21.0.12.1-macosx_x64/Contents/Home/bin':"$PATH" npm --prefix backend run test:emulator
  exit 0; actual Firestore demo-reztro-test at 127.0.0.1:8085; 26 tests passed
git diff --check
  reported existing CRLF line endings on server.js additions as trailing whitespace
git -c core.whitespace=cr-at-eol diff --check
  exit 0; source CRLF preserved without rewriting the file or changing Git configuration
```

The SDK transaction/write/read/delete probe passed. The launcher validates an explicit disposable project and loopback emulator, strips inherited credentials, disables metadata discovery, and loads the existing network/credential guard. The 12 baseline tests include cloud-target/credential rejection and missing integration-target rejection. No production infrastructure, real environment files, credentials or `backend/test.js` were accessed. The emulator shut down successfully. Synthetic records existed only in the disposable emulator.

HTTP inventory differences from P0-01: **83 → 88 registrations, 81 → 86 unique pairs**. Five additions: GET `/api/auth/session`; POST `/api/auth/logout`, `/api/auth/logout-all`, `/api/auth/accounts`, `/api/auth/accounts/:userId/disable`. Current unique classifications: **3 PUBLIC, 4 AUTH_ENTRY, 48 PROTECTED, 30 DEFERRED_DISABLED, 1 HEALTH**. Staff-login now delegates to secure credential login; join is an authentication entry; verify-session, verify-tenant and participant registration are protected. Legacy duplicates remain. All 13 integration registrations remain unmounted; the 11 socket commands / 24 event names are unchanged and not secured by this batch.

Security-driven compatibility changes retained: guest billing config is an allowlisted receipt/payment projection; nonfinancial helper history is redacted; order/payment parent references are checked before handlers; ambiguous named table assignments fail closed; assignment timezone must be explicitly configured. Legacy QR backfill on GET requires layout authority plus valid Origin/CSRF, while ordinary table reads remain nonmutating. Uploads now have 20 MiB/file, two-file, 32-field and 256 KiB/field limits with basic signature/MIME checks. Catalog image/video fields and recipes remain present. Existing billing formulas, payment calculations, order pricing, KDS lifecycle, engines, deferred source/data and all 33 feature/UI modernization classifications were preserved.

Batch B remaining integration risks: operator CLI end-to-end provisioning/reset, positive account-management HTTP lifecycle, membership-change races/in-flight revocation, authentication rate-limit thresholds, cleanup/TTL deployment, legacy reset rehearsal and production HTTPS/cookie environment remain unverified. Password reset is a controlled per-account operation; no bulk migration or production reset ran. Existing legacy plaintext records are not a fallback login path and are removed only when that profile is explicitly provisioned/reset.

Batch C/phase residual checks: guest expiry/revocation/QR-rotation edge cases beyond the tested closed session, mixed-sitting payment references, upload size boundaries, all-role positive permission permutations and high-risk concurrent authorization need further phase acceptance evidence. HTTP authorization does not repair legacy financial non-idempotency or session concurrency. Existing sockets still permit unauthenticated commands/rooms/emissions, so this state must not be considered a secure deployment. Existing frontends have not adopted cookies/CSRF or the new login/enrollment contracts and are not claimed operational with this backend. Frontend tests/build were not rerun in this backend-only verification; no frontend source changed.

Current complete working-tree inventory (all unstaged):

```text
 M P0_ROUTE_EVENT_INVENTORY.md
 M backend/scripts/run-tests.cjs
 M backend/server.js
 M backend/test/baseline.test.cjs
 M docs/route-event-inventory.json
 M scripts/route-inventory.py
?? P0_02_ACCEPTANCE_MATRIX.md
?? backend/scripts/provision-account.cjs
?? backend/security-policy.js
?? backend/security.js
?? backend/test/security.test.cjs
```

Batch C's requested recovery checks are complete and passing. Batch D can be reviewed as the next implementation batch; it has **not** been started. This run stops for owner review. No P0-03 or unrelated refactoring occurred.

### Batch D implementation tracking — 2026-09-28

Owner subsequently authorized Batch D only. Batch E/F and P0-03 remain outside this run. The preceding Batch C stopping point is historical.

| Requirement | Status | Files / tests |
|---|---|---|
| Preserve working tree and Batch C protections; inspect all producers/consumers | VERIFIED | server.js, security.js, security-policy.js, notificationEngine.js, inventories, four frontend listener sites; existing 26 emulator tests |
| Shared authenticated handshake, exact Origin and CSRF; guest capability | VERIFIED | security-realtime.js; real client handshake tests |
| Server-derived rooms and default-deny commands, tenant/reference/capability checks | VERIFIED | security-realtime.js; command/room adversarial tests |
| Authorized outgoing projections, guest session isolation, KDS redaction | VERIFIED | security-realtime.js, additive session references in server.js; delivery tests |
| Logout/expiry/user/membership/guest revocation and reconnect | VERIFIED | shared Firestore authentication on commands/delivery, bounded idle checks; real reconnect tests |
| Preserve legitimate customer/staff/kitchen/dashboard event names and payload fields | VERIFIED | all original registrations preserved; real workflow delivery tests |
| Update complete command/event mapping and verify inventories | VERIFIED | this matrix; route-inventory.py and generated artifacts |
| Syntax, baseline, actual emulator/socket tests, whitespace and final report | VERIFIED | existing isolated harness; no production access |

New-file boundary justification: searched existing server socket handlers, security.js, security-policy.js, notificationEngine.js and frontend utilities. No shared socket authorization/delivery module or actual socket integration suite exists. Extend shared security/resource functions rather than duplicate them; a dedicated security-realtime.js keeps transport authorization out of identity and the large business server. A dedicated socket-security.test.cjs isolates real transport setup/cleanup from the HTTP suite. Pin socket.io-client as a backend development dependency so tests do not depend on frontend node_modules or a production mock.


### Batch D recovery and verification — D-2026-09-29

**Batch D backend security is acceptance-ready for review. P0-02 remains NOT ACCEPTANCE-READY. Batch E/F and P0-03 were not started.** The historical Batch C statements that sockets were unprotected are superseded by this evidence, not erased. The existing 33 feature classifications and UI modernization requirements remain unchanged.

Recovery inspected all staged, unstaged and untracked paths. HEAD is `b863cad`; the P0-01 reference tag remains `3a75feddccdefaf6800aed8d1e0757e7c709cec5`. There are **15 changed/untracked paths, no staged files** (complete inventory below). No reset, staging, automatic commit or prior-work regeneration was performed. The earlier abbreviated three/four-file report was incomplete.

Recovered implementation includes all 11 command registrations, 24 emitted event names, shared cookie/session handshake, CSRF/exact Origin checks, server-derived room scopes, fresh authorization for commands and outgoing projections, and disabled helper automation. All legacy producers use the restricted tenant dispatcher; no unrestricted global tenant broadcast is exposed to business handlers. The original helper source/data remain present.

The interrupted emulator run was NOT a pass: 39/41 passed, with one failing socket subtest and its parent failure. Final settlement closed the sitting while an earlier analytics invalidation was queued. That nonterminal delivery rejected the now-closed guest and disconnected it before its payment/close notifications arrived. The recovery adds internal `tableSessionStatus` to the shared guest principal, validates the same unexpired/unrevoked capability for delivery, suppresses nonterminal closed-session outputs, and permits only own-session terminal projections. Incoming commands, new handshakes and HTTP access still require an active sitting. Settlement calculations and KDS lifecycle were not changed. Promise handling now catches synchronous legacy handler throws; the terminal-event test observes both event promises together to avoid a secondary unhandled timeout rejection.

Reuse: `security.js` remains the sole identity/session/CSRF source; `security-policy.js` supplies tenant claims, ownership, assignment/service scope and order redaction; the existing server business handlers, notification engine, test launchers and inventory generator are retained. The two Batch D module/test file boundaries and test-client dependency are justified above. This recovery created no further modules.

#### Mandatory control acceptance

All rows below are VERIFIED at the real backend transport boundary. Test numbers refer to the ordered subtests in `backend/test/socket-security.test.cjs`; the parent plus 15 subtests account for 16 of the 42 passing tests. The remaining 26 are the unchanged emulator probe and Batch B/C service/HTTP suite.

| Requirement | Evidence | Remaining boundary |
|---|---|---|
| Valid authenticated staff and scoped guest connections | D1: actual HTTP credential login/QR enrollment, cookies, WebSocket and polling clients | Browser applications require Batch E |
| Invalid/missing session, invalid CSRF, untrusted/missing Origin, spoofed identity rejection | D2: 401/403/400 as appropriate; Origin rejection on both transports | Real HTTPS/proxy/cookie deployment not exercised |
| Authorized rooms; foreign tenant/arbitrary room/guest-session denial | D1/D3; D9 leave/rejoin positive; room names derived from principal | Room strings are descriptive, never authorization credentials |
| All commands default-deny, tenant/resource/capability checks | D5/D6/D7: all 11 foreign-tenant attempts denied; mixed-tenant settlement references denied; unknown command denied | No broad all-role business permutation claim |
| Tenant/session isolation of outgoing events and data minimization | D4/D8/D9/D11: real orders, notifications/layout, remaining families, final settlement; no foreign/other-sitting delivery; kitchen finance/contact redacted | Individual emit sites share one tested dispatcher; not every business producer is separately executed |
| Customer/floor/kitchen/cashier positive workflows | D4/D5/D6/D8/D11: order creation/delivery, readiness persistence, assistance/payment requests, dashboard and settlement | Existing UI clients are not yet integrated |
| Current assignment and membership authorization | D10 disables/restores floor assignment; D14 revokes kitchen membership and disables cashier user | Checks are not atomic with legacy business writes |
| Logout, revocation, expiry and reconnect | D12 guest reconnect then revocation; D13 actual HTTP logout; D14 user/membership; D15 idle expiry | Idle disconnect bounded by 15 seconds plus Firestore latency; per-command/delivery checks run immediately |
| Deferred operations remain disabled | D7 all helper commands return FEATURE_DISABLED; D9 every disabled event drops; D11 inventory data remains untouched | Approved future slices must explicitly authorize re-enablement |
| Batch C preserved; syntax/inventories/whitespace | Exact commands/results below; all 26 prior tests pass | Whole-phase/frontend acceptance remains pending |

#### Complete incoming command map (11)

Every enabled command first validates the current shared session, trusted tenant, resource ownership and server-derived capabilities. Foreign `restaurantId`/`restId`/`tenantId`, identity overrides and out-of-scope references cannot grant access. Staff service scope includes current assignments where applicable. Unknown commands fail closed. Successful join/leave acknowledge `{ok:true}`; other legacy commands do not gain a new success/durability acknowledgement contract. Failures use an optional acknowledgement plus direct `join_error` with `{ok:false,status,code,message}`.

| Command | Existing initiator | Principal/capability and resource scope | Resulting destinations / data | Verification |
|---|---|---|---|---|
| join_restaurant | All four apps; admin notification/order/dashboard/staff/inventory views | Authenticated staff or guest; own server tenant; guest own sitting; no arbitrary room | Requester joined_restaurant only; derived room below | D1/D3/D7/D9 |
| leave_restaurant | No literal frontend caller | Same current principal/scope as join | Leaves own derived room; no tenant data | D7/D9 |
| item_ready | KitchenApp | kitchen.update; owned order, valid item and order scope | item_ready to authorized order recipients; own-sitting guest; no price/contact fields | D5/D7 |
| waiter_call | MenuApp | service.request OR order.create; own guest sitting or assigned staff service scope | waiter_call to scoped floor/service staff; no guest broadcast | D6/D7 |
| cash_payment_request | PaymentModal | payment.request; owned active sitting/table | cash_payment_request to scoped payment.request/payment.settle staff | D6/D7 |
| payment_confirmation_request | PaymentModal | payment.request; every order owned and in same authorized sitting/table; bounded method/bill and finite amount | payment_pending only to payment.settle staff; existing claim fields retained | D6/D7 |
| staff_confirm_payment | StaffApp | payment.settle; every order owned, same active sitting/table; service scope | Existing durable payment/order handling; order_updated, analytics_update, session_closed, payment_confirmed to individually authorized recipients | D7/D11; persistence checked |
| helper_request | StaffApp | Disabled before business handler, regardless of role | FEATURE_DISABLED to requester; no helper events/data writes | D7/D9 |
| helper_accepted | StaffApp | Disabled before business handler | Same | D7/D9 |
| helper_request_declined | StaffApp | Disabled before business handler | Same | D7/D9 |
| end_helper_session | StaffApp | Disabled before business handler | Same | D7/D9 |

#### Complete outgoing event map (24)

Room membership is server-derived: `guest:<tenant>:<tableSessionId>` or `staff:<tenant>:<role>:<profileId>`. Existing producer `restaurant:<tenant>` strings select the authorization dispatcher, not an unrestricted physical broadcast room. Only currently joined, same-tenant authenticated recipients are considered; each delivery rechecks the session and applicable capability/resource scope. Identity/tenant changes require reconnect. Staff role changes cannot bypass the per-delivery check even if a room label reflects its prior role.

Below, **order recipients** means same-tenant staff with `order.read` and current order/assignment scope, or the guest's own sitting; shared HTTP order projections remove private fields and kitchen/helper finance. **session recipients** means scoped staff with `order.create` or `bill.read`, or the guest's own sitting. Session projections omit participant identity; payment projections preserve the approved existing confirmation fields. Complete literal producer locations and frontend paths are in `P0_ROUTE_EVENT_INVENTORY.md` and the machine-readable inventory.

| Event | Producer / who initiates | Destination and sensitive-data policy | Existing consumers | Evidence |
|---|---|---|---|---|
| joined_restaurant | Authorized join interceptor | Requesting socket only; own derived room and tenant | No literal subscriber | D1/D9 |
| join_error | Shared authorization failures | Requesting socket only; generic structured error, no credentials | No literal subscriber; Batch E must handle | D3/D7 failures and acknowledgement checks |
| helper_request_error | Preserved disabled helper handler | No enabled producer; helper commands fail earlier; dispatcher drops event | No literal subscriber | D7/D9 |
| new_order | Authorized HTTP order creation; dormant integrations | Order recipients; read current owned Firestore order; redact by principal | MenuApp, StaffApp, KitchenApp, OrdersManagement | D4 two tenants and two local sittings |
| order_updated | Authorized preparation/settlement/update routes and settlement command; dormant integrations | Order recipients; current durable order projection; terminal own-sitting delivery allowed | Same plus Inventory | D10 negative scope; D11 settlement; shared order projection D4 |
| item_ready | Authorized kitchen command | Order recipients; orderId/itemName/table/session references only | MenuApp, StaffApp, KitchenApp | D5 |
| session_started | Authorized join route | Session recipients; canonical owned sitting/table, no contacts | No literal subscriber | D9 dispatcher with real stored sitting |
| session_closed | Existing settlement/session closer | Session recipients, including unexpired/unrevoked closed guest's own sitting | No literal subscriber | D11 actual settlement |
| session_participant_joined | Authorized participant route | Session recipients; participant name removed | No literal subscriber | D9 dispatcher with real stored sitting |
| waiter_call | Authorized waiter_call command | Scoped order.create/service.request staff; no guests/kitchen | StaffApp | D6 |
| cash_payment_request | Authorized cash_payment_request command | Scoped payment.request/payment.settle staff; no guests/kitchen | StaffApp | D6 |
| payment_pending | Authorized payment_confirmation_request | Scoped payment.settle staff; no waiter/kitchen/guest; method/amount/order references retained | StaffApp | D6 |
| payment_confirmed | Authorized settlement command/HTTP routes | Scoped payment.settle staff and own-sitting guest; additive sessionId; no other sitting/tenant | MenuApp, PaymentModal | D11 actual settlement |
| menu_updated | Authorized catalog/banner changes | Current same-tenant principals; payload-free invalidation; inactive guest suppressed | StaffApp | Queue barriers, D9 leave/rejoin, D12/D13 revocation |
| layout_updated | Authorized area/table CRUD | Same-tenant staff with order.read/layout.manage/service.request; no guest; invalidation only | StaffApp | D8 actual area CRUD |
| staff_updated | Authorized staff/assignment CRUD | Same-tenant staff with staff.read/table.assigned; no guest/kitchen; invalidation only | StaffApp, StaffManagementApp | D9 |
| analytics_update | Authorized settlement/status updates | Same-tenant report.read; invalidation only; no guests/kitchen | HomePage, Inventory | D9; D11 queued suppression regression |
| new_notification | Existing notificationEngine after authorized business operation | Same-tenant notification.manage; allowlisted notification fields/meta; no guest/kitchen | NotificationBell | D8 actual engine write/delivery |
| offers_updated | Preserved deferred promotions/loyalty routes | Disabled; no recipients | MenuApp | D9 |
| incoming_helper_request | Preserved disabled helper handler | Disabled; no recipients | StaffApp | D7/D9 |
| helper_request_accepted | Preserved disabled helper handler | Disabled; no recipients | StaffApp | D7/D9 |
| helper_request_declined | Preserved disabled helper handler | Disabled; no recipients | StaffApp | D7/D9 |
| helper_session_ended | Preserved disabled helper handlers | Disabled; no recipients | StaffApp | D7/D9 |
| store_throttled | Dormant integration routes | Unmounted and dispatcher-disabled; no recipients | No literal subscriber | Inventory review + D9 |

Deferred consumers and source/data are preserved. Helper outputs require the approved helper slice and trusted workflow scope before re-enablement; offers require approved promotions/loyalty work, and provider outputs require the integration slice. No source feature was deleted to satisfy security tests.

#### Browser contract for Batch E (documentation only)

1. Use the existing credential login or authorized QR join with credentialed HTTP requests. The server sets HttpOnly cookies. Fetch `/api/auth/session` with credentials to refresh the current principal and CSRF token. Guest requests additionally select `X-Reztro-Client: guest` and `X-Reztro-Session: <tableSessionId>`; staff uses `staff`. Mutation requests carry `X-Reztro-CSRF`. A table/session ID is only a locator, never the credential.
2. Create the browser socket with `withCredentials: true` and `auth: {client: 'staff', csrfToken}`; for guests use `auth: {client: 'guest', sessionId: tableSessionId, csrfToken}`. The browser supplies cookies and Origin; Origin must exactly match configured allowed origins. Do not set browser `extraHeaders.Origin`, send passwords/raw session tokens in socket auth/URLs, or use localStorage tenant/role claims as authorization.
3. After connect, emit `join_restaurant` with the expected restaurantId as an assertion; the server derives the room. Do not construct privileged room names. Reconnect must obtain a current authenticated principal/CSRF token and join again; revoked/expired sessions require login or QR re-enrollment. Handle `connect_error.data`, `join_error` and failure acknowledgements without infinite unauthorized retries. After `io server disconnect`, Socket.IO does not automatically reconnect; recover authentication deliberately.
4. Keep existing event names. Payment confirmation and item readiness now include sessionId; use it to distinguish sittings. `joined_restaurant.room` is now a derived role/profile or guest-sitting room. Order payloads use the shared role projection; guest contact data and kitchen/helper financial/contact fields are absent. Session participant names are omitted (no current literal subscriber consumes them). Payment-pending UI must require server-derived settlement capability; legacy waiter-only clients no longer receive it.
5. A closed guest sitting can receive only its own terminal `session_closed`, `payment_confirmed` or Paid/Completed `order_updated` projections while its capability remains valid. New commands/handshakes are rejected. Batch E should complete its terminal UI and disconnect; unrelated catalog/analytics queues cannot prematurely suppress final payment delivery.

No frontend source, UI design, billing formula, settlement algorithm, pricing, kitchen lifecycle or inventory calculation was changed in Batch D. Legacy unauthenticated frontend socket construction intentionally fails until Batch E integrates this contract; no authentication bypass was added.

#### Exact verification commands and results

```text
npm --prefix backend run check:syntax
  PASS, exit 0; all backend JavaScript syntax checked without executing application code.
npm --prefix backend test
  PASS, exit 0; 12/12 baseline safety tests, 0 failed/skipped.
PATH='/private/tmp/reztro-java21-zulu/zulu21.52.203-ca-jre21.0.12.1-macosx_x64/Contents/Home/bin':"$PATH" npm --prefix backend run test:emulator
  PASS, exit 0; 42/42, 0 failed/cancelled/skipped; duration 30809.901836 ms.
  Actual Firestore on 127.0.0.1:8085, project demo-reztro-test; real socket.io-client/server.
  26 pre-existing probe/service/HTTP tests + socket parent and 15 socket subtests.
  Emulator read/transaction/write/delete probe passed; emulator shut down cleanly.
python3 scripts/route-inventory.py
  PASS; regenerated reviewed HTTP/socket policy artifacts.
python3 scripts/route-inventory.py --check
  PASS, exit 0; 88 active registrations / 86 unique pairs / 13 dormant;
  11 incoming commands / 24 outgoing event names; exact socket policy-set drift assertions.
git -c core.whitespace=cr-at-eol diff --check
  PASS, exit 0; per-command option respects existing CRLF server file, no Git config changes.
```

Backend development test client installation (not an application dependency change): `npm --prefix backend install --save-dev --save-exact socket.io-client@4.8.3 --ignore-scripts --no-audit --no-fund --cache /private/tmp/reztro-npm-cache` succeeded. An earlier offline attempt lacked cached metadata and did not provide verification. No frontend test/build claim is made because this batch changes no frontend code.

The launcher verifies Java 21+ before startup and uses the recovered temporary runtime. Integration mode requires explicit `demo-reztro-*` project and loopback emulator values; missing configuration fails before tests launch. Inherited cloud modes/credentials/TLS bypass are rejected. Sanitized test environments disable metadata detection, isolate Firebase CLI configuration, and preload the existing network/credential guard: test application requests outside loopback and reads of real environment/ADC credentials are prohibited. Baseline tests prove these checks, including missing-config rejection. No production infrastructure or data was accessed; `backend/test.js` was not executed.

HTTP inventory and all Batch C regression cases remain passing: same-tenant recipe access/edit, foreign recipe rejection, guest active-table denial with QR/session operation allowed, tenant-filtered session bills, display roles unable to grant identity/capabilities, assignment compatibility, all protected/deferred unauthenticated denials and representative authorized owner/floor/kitchen/cashier workflows. Five Batch C authentication endpoints remain the intentional P0-01 difference; Batch D adds no HTTP endpoint or event name.

#### Complete working-tree inventory at completion

All paths below remain uncommitted and unstaged. Historical B/C additions are preserved, not attributed as newly created by this recovery.

| Path | Git state | Scope |
|---|---|---|
| P0_ROUTE_EVENT_INVENTORY.md | Modified | Regenerated enforced HTTP/socket inventory |
| backend/package-lock.json | Modified | Batch D pinned real socket test client/transitive dev packages |
| backend/package.json | Modified | Batch D socket.io-client dev dependency |
| backend/scripts/run-tests.cjs | Modified | Preserved safety harness; adds real socket suite to emulator mode |
| backend/server.js | Modified | Prior B/C work plus Batch D guarded socket factory and payment session references |
| backend/test/baseline.test.cjs | Modified | Prior B/C safety/route baseline changes preserved |
| docs/route-event-inventory.json | Modified | Generated machine-readable policy inventory |
| scripts/route-inventory.py | Modified | Reads inert policies; asserts complete command/event classification |
| P0_02_ACCEPTANCE_MATRIX.md | Untracked | Existing phase tracker, now updated with actual Batch D evidence |
| backend/scripts/provision-account.cjs | Untracked | Prior Batch B controlled provisioning CLI preserved |
| backend/security-policy.js | Untracked | Prior Batch C HTTP/resource policy reused without Batch D edits |
| backend/security-realtime.js | Untracked | Recovered Batch D transport authorization/projections; fixed terminal delivery |
| backend/security.js | Untracked | Prior Batch B/C shared service; adds internal guest sitting status for delivery |
| backend/test/security.test.cjs | Untracked | Prior B/C tests preserved and rerun |
| backend/test/socket-security.test.cjs | Untracked | Recovered/finished Batch D real transport integration tests |

#### Remaining limitations and stop gate

- Batch E must integrate all four real browser applications and cookie/CSRF/expiry/error behavior; Batch F deployment/security acceptance remains pending. Backend client integration tests do not certify browser workflows or production proxy/TLS/SameSite behavior. Broader Batch B provisioning CLI/reset deployment verification remains open.
- Fresh Firestore authorization runs for every command and delivered event. Idle sockets recheck every 15 seconds plus database latency; there is no distributed instantaneous disconnect push. In-flight authorized operations are not transactionally coupled to later revocation. Do not claim linearizable immediate revocation.
- Dispatcher fanout currently covers sockets in this server instance; no cross-instance adapter/fanout was introduced. Multi-instance deployment must add and test scoped delivery coordination without bypassing recipient checks. Current database-read cost and the bounded 128-event recipient queue have not been load-tested; queue overflow disconnects rather than allowing unchecked delivery.
- Closed guest capabilities remain valid solely for own terminal outgoing projections until expiry/revocation/QR rotation. They cannot issue new commands, reopen sockets or consume nonterminal updates.
- Existing service/payment-request signals are volatile. No durable outbox, replay, acknowledgement of persistence or financial idempotency guarantee was introduced. R13.17 remains IN PROGRESS rather than overstating whole-phase durable-state acceptance. Financial concurrency/idempotency and existing payment amount semantics remain later authorized work; Batch D only adds authentication/authorization.
- Real tests cover every mandatory socket security control and each outgoing policy family, including disabled outputs, with actual positive workflow producers for orders, readiness, assistance, settlement, layout and notifications. They do not claim every emit callsite, role permutation, all malformed payload sizes or distributed deployment was exercised.

**Stop for review: Batch D backend security VERIFIED and acceptance-ready within the authorized scope. P0-02 NOT ACCEPTANCE-READY. Batch E may begin only after new authorization; no Batch E, Batch F or P0-03 implementation was started.**


### Batch E requirement checklist — 2026-09-29 (before implementation)

Owner authorizes Batch E only. Preserve all 15 prior changed/untracked paths, no staged files; no Git mutation. Batch F/P0-03 remain unauthorized. Each row must gain implementation and actual test evidence before VERIFIED. Existing matrix requirements and all 33 feature classifications remain preserved.

| ID | Mandatory requirement | Status | Relevant files / tests | Verification evidence | Remaining issues |
|---|---|---|---|---|---|
| E01 | Recover documents, Git state and B/C/D implementation; preserve prior work | VERIFIED | planning docs, current 15-path inventory; diff review | Document and working-tree recovery; preserved B/C/D suite 42/42 and unchanged index. | No reset, staging or commit. |
| E02 | Environment-driven shared API transport; no hardcoded production URL | VERIFIED | existing config.ts/apiFetch.ts and every API caller; origin/transport tests | Frontend origin/LAN tests and browser exact-loopback API requests; existing config and apiFetch reused. | Production proxy requires deployment verification. |
| E03 | Credentialed cookies; CSRF acquisition/headers; JSON and multipart preservation | VERIFIED | apiFetch.ts; real login/upload/request integration and transport tests | Transport tests preserve JSON/FormData and CSRF; real browser login, ordering, management mutations; B/C multipart rejection tests. | Live cloud media upload intentionally not exercised. |
| E04 | Consistent 401/403, expiration, pending/network/business failures, safe logout | VERIFIED | shared session/UI boundary, existing gates; failure/logout tests | Transport 401/403/network/pending tests; browser invalid login, expiry, revocation and logout. | Network mutation failures report uncertainty; no automatic retry/idempotency claim. |
| E05 | No localStorage authority or credential persistence/offline auth fallback | VERIFIED | admin/main, both gatekeepers, all tenant readers; tampered-storage denial tests | Browser forged localStorage cannot open admin; stored credentials absent; transport does not persist authority. | Display/contact/cart locators remain non-authoritative. |
| E06 | Admin credential login, verified identity/capabilities, logout/revocation | VERIFIED | admin main/Login/AdminApp/ProfileSidebar; positive/negative auth tests | Browser admin login/profile, role-denied dashboard, explicit logout and cookie removal. | Production TLS not exercised. |
| E07 | Staff credential login, verified identity/assignments/capabilities, logout | VERIFIED | StaffGatekeeper/StaffApp; staff positive/denied workflow tests | Browser staff login, assigned table, order/help, expiry and cashier logout; C assignment regression. | Drawer checkout intentionally disabled. |
| E08 | Kitchen credential login, identity/capabilities, logout/expiry | VERIFIED | KitchenGatekeeper/KitchenApp; order/readiness and denied finance tests | Browser kitchen login, denied finance/profile, cooking/readiness, reconnect and revoked-membership gate. | Kitchen logout delegates to the shared tested logout boundary; separate kitchen logout UI click not exercised. |
| E09 | Preserve login screen design; close Google/plaintext/legacy bypass consumers | VERIFIED | existing login screens/gates; request inventory and negative tests | Login/gate diff review and browser invalid/forged identity tests; inactive legacy login code cannot bypass active gates. | No UI modernization performed. |
| E10 | QR resolution/enrollment with scoped guest cookie; phone only contact | VERIFIED | MenuApp/apiFetch; real QR/enrollment tests | Browser opaque QR join, HttpOnly guest cookie, contact registration and menu; C QR/guest regressions. | Identity-only legacy QR links require reprint. |
| E11 | Guest cart/order/shared bill/help/payment requests remain authorized | VERIFIED | MenuApp/PaymentModal; positive API/socket integration | Browser guest order, own bill, waiter call, cash/payment request and authorized terminal receipt. | Payment providers and financial correctness are not certified. |
| E12 | Closed/stale sitting cannot submit new commands; retain terminal delivery | VERIFIED | MenuApp/PaymentModal/shared sockets; terminal and stale tests | Browser terminal receipt followed by Session Ended and no post-close bill 401; D closed-session command/handshake denial. | Closed guest delivery limited to own terminal events. |
| E13 | Guest cookie/storage/logout isolation from staff/admin and other sittings | VERIFIED | guest session selection and scoped storage; coexistence/logout tests | Browser guest/admin cookies coexist; guest logout removes only guest cookie; C/D other-sitting denial. | No whole-storage clear or staff-cookie overwrite. |
| E14 | Shared credentialed socket handshake with current client/CSRF/guest sessionId | VERIFIED | all nine socket consumers, shared socket adapter; real handshake tests | Browser records current client/CSRF and guest sessionId on actual WebSockets for all roles; adapter unit tests. | WebSocket Upgrade and original Origin must reach server. |
| E15 | Network reconnect reauthenticates/rejoins; snapshot refetch; auth failure UI | VERIFIED | socket adapter/all listeners; reconnect/revoked tests | Browser forced KDS disconnect triggers fresh auth, rejoin and snapshot; shared adapter reconnect tests; C/D revocation tests. | Customer/staff use reviewed shared reconnect path; independent physical-device reconnect tests remain manual. |
| E16 | Listener/timer cleanup; no duplicate handlers or unauthorized fallback | VERIFIED | socket/session effects; cleanup/remount tests | Adapter async-unmount/remount cleanup and no-anonymous-fallback tests; actual single-order/notification delivery. | No distributed delivery or long-duration soak claim. |
| E17 | Customer/kitchen new-order and readiness delivery; existing event names | VERIFIED | MenuApp/KitchenApp/StaffApp; positive realtime workflow tests | Browser customer/staff orders reach kitchen; cooking and item-ready notifications reach customer. | Existing lifecycle and event names retained. |
| E18 | Staff service/payment audience uses server capabilities; no finance leakage | VERIFIED | StaffApp/PaymentModal; cashier vs waiter/kitchen tests | Browser assigned assistance/cashier confirmation; D guests, kitchen, foreign tenants and unassigned audiences denied. | Service/payment requests remain volatile. |
| E19 | Authorized admin management/dashboard updates | VERIFIED | AdminApp and all subpages; management/notification tests | Browser area creation, read-only table list, explicit legacy QR regeneration, new_notification UI/read persistence, analytics refresh; D recipient-denial tests. | Not exhaustive coverage of every admin CRUD permutation. |
| E20 | Payment/session terminal session references and redacted payload consumers | VERIFIED | all order/session listeners; final own-sitting delivery tests | Browser own receipt remains visible after sitting closes; D terminal-session projections/non-delivery tests. | Financial idempotency remains P0-05. |
| E21 | SameSite/Secure/local/LAN/production cookie arrangement documented/tested | VERIFIED | config/vite/transport/runbook; actual available browser verification | Actual local Chrome HttpOnly/SameSite Strict cookies, CSRF, coexistence/logout; origin tests and deployment runbook below. | HTTPS Secure cookie/proxy and physical LAN are not browser-certified here. |
| E22 | Browser/device limitations explicit; iPhone/Safari manual checklist if absent | VERIFIED | browser tool availability, acceptance evidence/manual checklist | Chrome version and explicit Safari/iPhone/LAN manual checklist recorded below. | No actual iPhone/Safari session run. |
| E23 | Deferred UI shows unavailable/restricted state; source/data preserved | VERIFIED | admin routing, menu/staff optional features; feature gate UI tests | Browser Inventory unavailable and menu works without promotions; C/D deferred routes/commands/events denied; source preserved. | Deferred features require their authorized roadmap slices. |
| E24 | Preserve billing/pricing/settlement/KDS/inventory/loyalty logic and layouts | VERIFIED | diff review, existing 33-feature matrix; regression tests | Source diff review; unchanged feature-preservation matrix/engines; legitimate order/readiness/receipt regressions. | Security-driven contract changes documented below; no settlement redesign. |
| E25 | Automated valid/invalid login, server identity, expiry/logout/revocation/401/403 | VERIFIED | frontend transport/session tests + actual disposable integration | Frontend transport tests plus actual browser valid/invalid auth, cookie logout, expiry, membership revocation and role denial. | Not a complete production security audit. |
| E26 | Automated QR/cookies/order/bill/help/payment/closed-session coverage | VERIFIED | frontend modules with real emulator/HTTP/socket integration | Real browser QR/contact/order/bill/help/payment/receipt and C/D guest sitting restrictions. | No external payment provider or printer tested. |
| E27 | Automated sockets: handshake/client/CSRF/session/rejoin/rejection/cleanup/delivery | VERIFIED | shared transport suite + actual Socket.IO integration | Adapter lifecycle tests; browser actual handshake/reconnect/delivery; D all command/event policy families. | No multi-instance adapter/load testing. |
| E28 | Four-interface legitimate and negative operational regression evidence | VERIFIED | frontend gates/consumers + actual emulator workflows/browser if available | All 13 actual browser workflow subtests passed, plus parent (14/14); C/D positive and negative operations 42/42. | See per-interface and device limitations below. |
| E29 | Backend syntax, baseline and emulator; retain Batch C/D security passes | VERIFIED | existing isolated harness; never backend/test.js or production | Final backend syntax PASS, baseline 12/12, actual disposable emulator 42/42. | No production or backend/test.js execution. |
| E30 | HTTP/socket inventory drift and whitespace checks | VERIFIED | route-inventory.py, generated docs, git diff | Inventory check PASS: 88/86 HTTP, 13 dormant, 11 commands, 24 events; tracked and untracked whitespace checks PASS. | Static literal inventory is not exhaustive dynamic analysis. |
| E31 | Frontend tests, 37-diagnostic baseline comparison and four-entry build | VERIFIED | existing frontend scripts; distinguish fixed debt/new diagnostics | Final frontend 20/20; baseline matches 37 known diagnostics; all four production HTML/assets verified. | Raw typecheck remains non-clean; large admin chunk warning remains. |
| E32 | Update per-interface acceptance evidence and CODEBASE_CONTEXT verified facts | VERIFIED | matrix/context; exact commands/results and limitations | This acceptance report and current CODEBASE_CONTEXT checkpoint updated with actual evidence. | Historical phase records retained and labeled. |
| E33 | Complete changed/new-file report and boundary justification | VERIFIED | final status/diff, module reuse search and tests | Complete current working-tree inventory and new-module reuse justification recorded below. | All existing implementation remains uncommitted/unstaged. |
| E34 | Stop after Batch E; no production, Batch F or P0-03 | VERIFIED | completion report | Final Batch E review stop; no Batch F/P0-03 or production action. | Whole P0-02 remains NOT ACCEPTANCE-READY. |

Implementation batches: shared API/session boundary → staff/admin/kitchen gates and their consumers → guest QR/payment flow → socket/reconnect consumers → frontend and disposable integration verification → acceptance evidence/report. New modules, if needed, must justify their boundary after searching existing utilities/components/tests. No mock or compile-only result substitutes for actual integration verification.

Batch E module search/decision: inspected the only existing request helper (`utils/apiFetch.ts`), `config.ts`, all entry/gate files, inline Socket.IO construction and existing Node frontend tests. Extend apiFetch for credentialed transport/session state instead of duplicating request implementations. No shared React session boundary or authenticated socket factory exists. New `utils/sessionUI.tsx` separates React subscriptions/error display from network state; new `utils/secureSocket.ts` owns transport lifecycle/reconnect/cleanup rather than duplicating it in nine pages. Focused transport tests and real browser/emulator tests need separate test files because the existing baseline suite only covers static configuration/casing and the socket suite only exercises backend clients. These additions do not introduce a state framework or business service layer.

Batch E continuation correction: owner explicitly prohibits redirecting the legacy drawer checkout to another settlement endpoint. Restored its original source behind a disabled UI/action guard. The Paid-PATCH-then-payment sequence does not execute; no new settlement authority or route is introduced. The drawer displays a P0-05 dependency. Staff ordering/assignments/help remain independently enabled. The previously guarded and Batch D-tested customer-request cashier confirmation socket is an existing separate workflow, not a substitute wired to the disabled drawer button. All frontend changes remain IN PROGRESS until tested.

Batch E continuation checkpoint: shared HTTP/session/socket boundaries and all four consumers are now connected. Transport unit suite passes 16/16 including nine new security tests; the typecheck baseline remains 37 pre-existing diagnostics. Actual Chrome/emulator verification is IN PROGRESS and has exposed integration/test failures; no browser requirement is VERIFIED yet. Legacy drawer checkout remains disabled for P0-05. No Batch F work or Git staging/commits.

## E-2026-10-04 — final Batch E verification and review checkpoint

**Batch E VERIFIED / ACCEPTANCE-READY FOR REVIEW within the authorized integration scope. P0-02 remains NOT ACCEPTANCE-READY. Batch F and P0-03 have not started.** Earlier E checkpoints above are historical; this section and the E01–E34 evidence supersede their pending statuses. Passing builds alone did not establish acceptance.

### Recovery and defects resolved before this final verification

The interrupted frontend implementation was preserved. The widespread initial browser failures were traced to running a Vite build under `NODE_ENV=test`, which selected development API defaults instead of the disposable test origin. The harness now builds in a separate guarded process with production Vite/React semantics, explicit loopback API/frontend constants, `configFile:false` and Vite 4 `envFile:false`; the backend remains in test mode. Environment allowlisting excludes inherited VITE/cloud credentials and the existing network/credential guard remains active. The build cannot read developer `.env` files. Isolated Chrome contexts have no real profile, block service workers, and allow only the test HTTP/WebSocket destination; external browser requests are aborted and external DNS is blocked. Diagnostics show route/status/error codes, never passwords, cookies or CSRF values.

Actual application defects found earlier in Batch E were corrected at the shared boundary: browser same-origin polling lacked required Origin, so the authenticated adapter now uses WebSocket only; table-list GET must not opt into mutating QR backfill, so it stays read-only and missing tokens use existing explicit regeneration. Terminal receipt state survives session closure. A duplicate JSX disabled attribute was corrected before the final passing typecheck. Test-only selectors were corrected for existing mobile/desktop controls, assistance dialogs and the staff Logout span. No backend authentication/CSRF/Origin checks were weakened.

**This final verification made no application-code change and created no new file.** The dashboard browser assertions were already present but unverified at resumption; they are now passing. Only this matrix and `CODEBASE_CONTEXT.md` were edited during final verification. All prior source edits remain preserved.

### Exact commands and results

```sh
PATH='/private/tmp/reztro-java21-zulu/zulu21.52.203-ca-jre21.0.12.1-macosx_x64/Contents/Home/bin':"$PATH" npm --prefix backend run test:emulator
# PASS: 42/42, zero failed/cancelled/skipped; 33009.291838 ms.
# Actual demo-reztro-test Firestore on 127.0.0.1:8085; real SDK write/transaction/read/delete.
# Includes preserved credential/HTTP suite and all 15 Socket.IO subtests.

PATH='/private/tmp/reztro-java21-zulu/zulu21.52.203-ca-jre21.0.12.1-macosx_x64/Contents/Home/bin':"$PATH" npm --prefix backend run test:browser
# PASS: 14/14 including parent + 13 workflows; zero failed/cancelled/skipped; 65337.583233 ms.
# Actual Chrome 150.0.7871.125, isolated profile/context, real four-entry build and disposable Firestore.

npm --prefix frontend test
# PASS: 20/20, zero failed/skipped.
npm --prefix frontend run typecheck:baseline
# PASS: exactly 37 existing unused-declaration diagnostics; no new diagnostics. Raw typecheck NOT clean.
npm --prefix frontend run build:verify
# PASS: all four HTML entries and local assets; production build 21.09s. Existing large admin chunk warning.
npm --prefix backend run check:syntax
# PASS; no application execution.
npm --prefix backend test
# PASS: 12/12, zero failed/skipped.
python3 scripts/route-inventory.py --check
# PASS: 88 active registrations, 86 unique pairs, 13 dormant; 11 commands, 24 event names.
git -c core.whitespace=cr-at-eol diff --check
# PASS; respects existing CRLF without changing Git configuration.
```

An additional read-only Python check of `git ls-files --others --exclude-standard -z` found no trailing whitespace in untracked files. Commands were logged to `/private/tmp/reztro-{security,browser,frontend,build}-final.log` (local transient outputs, not repository artifacts). The backend/syntax/inventory command outputs were also inspected directly. The emulator shut down after each run. No production infrastructure, real credentials or `backend/test.js` was accessed. Test environment validation fails closed without an explicit disposable target; baseline tests again proved missing-config/cloud/credential/network rejection.

### Actual browser workflow results

All following subtests passed with real HTTP, cookie and Socket.IO traffic; no auth or business API mocks:

1. Forged stored identity denied; invalid credentials return 401; admin login sets an HttpOnly, SameSite Strict cookie and loads verified profile.
2. Admin area creation sends CSRF and persists; table list succeeds read-only; legacy missing-token QR is disabled until explicit regeneration; deferred Inventory displays unavailable.
3. Staff/kitchen gates obtain current capabilities and snapshots. Native same-origin polling stays denied with 403; authenticated WebSocket succeeds.
4. Waiter cannot enter admin; kitchen cannot read admin profile (403).
5. Opaque QR enrolls guest and menu loads without deferred marketing reads; manual promotions/active-table requests remain forbidden.
6. Customer order persists and reaches KDS; admin receives `new_notification`, displays the new-order notice, and its mark-read action persists; waiter assistance reaches assigned staff.
7. Kitchen cooking and item readiness persist and notify the customer; Ready transition remains intact.
8. Assigned staff orders persist and reach kitchen; drawer checkout remains disabled and labeled P0-05.
9. Forced kitchen network disconnect triggers fresh session verification, room rejoin and authoritative snapshot reload.
10. Guest/admin cookies coexist in one context; guest logout removes only its capability and admin remains authenticated.
11. Existing cashier customer-request confirmation delivers final receipt after sitting closure; no post-close bill 401; admin receives `analytics_update` and refreshes dashboard stats.
12. Membership revocation/expired staff session returns interfaces to login; cashier/admin logout removes current cookie.
13. No page exceptions, unexpected HTTP errors, foreign/forged tenant requests or persisted credentials; all roles' actual handshake client/CSRF and guest sessionId are asserted.

Browser diagnostics exposed navigation-aborted requests during page reload, including a mark-read response after its write was already verified in Firestore. This is not counted as confirmation of that response reaching the old page; durable write and later independent authorized reads are the evidence. Expected invalid-login/initial-session 401 and deliberately forbidden 403 remain visible. No internal-server-error fallback was hidden.

### Per-interface acceptance evidence

| Interface | Authentication / HTTP | Realtime / lifecycle | Verified operations | Remaining boundary |
|---|---|---|---|---|
| Customer | Opaque QR enrollment issues separate guest cookie; shared credentialed API selects guest sitting and sends mutation CSRF; phone is contact only | Current guest client/CSRF/sessionId; shared reauthentication/rejoin and bill refresh; closure stops new commands but retains own final receipt | QR/contact/menu/order/own bill/help/payment request, cookie coexistence and logout, terminal receipt | Forced browser reconnect exercised via shared adapter in KDS; guest scope/reconnect separately tested in D. Physical phone sleep/reconnect remains manual. |
| Staff | Verified password session, server role/capabilities/profile and assignment scope; shared HTTP/CSRF | Shared authenticated reconnect, current snapshots, assigned service audience; expiry/logout removes access | Assigned table/order/help; cashier receives its permitted customer payment request; revoked/expired session handling | Unsafe drawer checkout disabled for every role until P0-05; existing cashier confirmation is not wired as its workaround. |
| Kitchen | Server-verified credential gate requires kitchen capability; shared HTTP/CSRF; finance/admin denial | Actual order/cooking/item-ready delivery, forced reconnect/auth/rejoin/snapshot; revoked membership unmounts KDS | Customer/staff order delivery and legitimate preparation lifecycle | No separate device logout click or physical appliance/network soak; shared logout is tested elsewhere. |
| Admin | Verified credential gate/profile/capabilities; management mutations send CSRF; read-only table GET sends no CSRF | Authenticated notification consumer; current audience and analytics refresh; server logout | Area CRUD representative, QR regeneration, notification UI/read persistence, dashboard refresh, invalid credentials/role denial | No exhaustive media-provider upload or every management CRUD permutation; no UI redesign. |

### Dashboard audience and preserved C/D regressions

The real browser proves the owner receives/rendered notifications and analytics changes from real authorized order/payment producers. The preserved actual Socket.IO suite verifies notification non-delivery to kitchen, own/other guests and the other tenant; analytics invalidation excludes foreign tenant, kitchen and guest recipients. Queue barriers are used before negative assertions. Layout updates retain authorized floor delivery. No new dashboard event, permission or business feature was added.

The 42/42 run also retains HTTP authentication, all classified unauthenticated denials, same-tenant recipe editing and cross-tenant denial, tenant-filtered session bills, display-role fields unable to alter identity/capabilities, assignment compatibility, guest sitting restrictions, every command's foreign-tenant rejection, protected outgoing audience projections, revocation, expiry and reconnect checks.

### Inventory review and preserved scope

`route-inventory.py` reuses the existing inventory mechanism, includes `.ts` consumers and shared `sendCommand` calls, and sorts frontend paths for deterministic evidence. The generated artifacts were reviewed rather than blindly blessed: frontend caller locations and security-contract descriptions changed; Batch E introduced **no backend route, command or outgoing event name**. Current classifications remain 48 PROTECTED, 30 DEFERRED_DISABLED, 3 PUBLIC, 4 AUTH_ENTRY and 1 HEALTH (86 unique pairs). Compared with P0-01, the five session/logout/provision/disable endpoints are the already-reviewed Batch C additions, not new E functionality. Security policy maps and their socket-set assertions remain intact.

All 33 preservation entries and UI modernization requirements are unchanged. Billing/pricing/settlement formulas, KDS lifecycle and business engines were not changed in this final verification. Earlier B/C/D security gates, tenant filtering and terminal session references are retained. Existing deferred source/data remain preserved. The drawer's original Paid-PATCH-then-payment source is retained behind `UI_FEATURES.legacyCheckout=false`, a handler guard and disabled UI/modal. No alternate payment route was connected. Backend settlement-capability authorization remains intact; this is not a claim that every Paid endpoint is universally disabled.

### Deployment/browser runbook and limitations

- Production: use same-origin HTTPS UI/API with `/api` and `/socket.io` proxying to the backend. Preserve WebSocket Upgrade and exact browser Origin. Existing production `__Host-` Secure/HttpOnly/SameSite Strict cookie policy must stay enabled. This run used local HTTP and does **not** certify real TLS/proxy configuration.
- Development: use matching hostnames for Vite (5173) and backend (5000), or the configured same-origin proxy. LAN users, including the laptop, must open the launcher's printed LAN URL; mixing a localhost UI with LAN-IP API is cross-site and incompatible with Strict cookies. Keep Firestore on loopback. Do not weaken SameSite or Origin to compensate.
- QR: use opaque `?t=` links; reprint legacy identity-only links. Missing tokens require existing explicit Regenerate QR, whose confirmation warns about active-sitting closure. Do not restore mutating GET backfill.
- Manual iPhone/Safari/physical LAN checklist: verify staff/admin/kitchen login and unauthorized-page denial; scan QR and order; receive kitchen/readiness and staff-help notifications; background/restore and reconnect with current auth; receive final receipt after closure; verify no new closed-sitting command; log out guest without revoking coexisting staff; confirm expired/revoked session prompts login. Repeat deployed HTTPS cookie/proxy checks before release. No such device/deployment pass is claimed here.
- Browser coverage is Chrome 150 and a mobile-sized Chrome context, not mobile Safari. No cloud media upload, actual payment provider, physical printer, multi-instance fanout/load or production migration was tested. FormData preservation has transport-unit coverage and unauthorized/parser-boundary backend tests, not a cloud upload claim.
- Existing 37 TypeScript diagnostics and large admin bundle remain. Service/payment requests are volatile; no outbox, durable replay, settlement idempotency or financial concurrency guarantee was added. Those concerns, provisioning deployment verification and final whole-phase security review remain outside E.

### Complete working-tree inventory at final verification

All paths are unstaged/uncommitted. HEAD remains `b863cad`, baseline tag remains `3a75fed`; no Git operation mutated the index, history or tag. This is the complete current change inventory, including preserved B/C/D and interrupted E work, not a claim all paths were edited in this final pass.

```text
 M CODEBASE_CONTEXT.md
 M P0_ROUTE_EVENT_INVENTORY.md
 M backend/package-lock.json
 M backend/package.json
 M backend/scripts/run-emulator.cjs
 M backend/scripts/run-tests.cjs
 M backend/server.js
 M backend/test/baseline.test.cjs
 M docs/route-event-inventory.json
 M frontend/package-lock.json
 M frontend/package.json
 M frontend/src/config.ts
 M frontend/src/pages/admin/AdminApp.tsx
 M frontend/src/pages/admin/LoginPage/Login.tsx
 M frontend/src/pages/admin/Notificationicon/NotificationBell.tsx
 M frontend/src/pages/admin/ProfileSidebar.tsx
 M frontend/src/pages/admin/main.tsx
 M frontend/src/pages/admin/sub-pages/BillingAndTax/BillingAndTaxDashboard.tsx
 M frontend/src/pages/admin/sub-pages/BillingAndTax/InvoiceDetailsTab.tsx
 M frontend/src/pages/admin/sub-pages/Calender/CalenderApp.tsx
 M frontend/src/pages/admin/sub-pages/HomePage/HomePage.tsx
 M frontend/src/pages/admin/sub-pages/Integrations/IntegrationModal.tsx
 M frontend/src/pages/admin/sub-pages/Integrations/IntegrationsDashboard.tsx
 M frontend/src/pages/admin/sub-pages/Inventory/Inventory.tsx
 M frontend/src/pages/admin/sub-pages/MenuManagement/MenuManagement.tsx
 M frontend/src/pages/admin/sub-pages/OrdersManagement/OrdersManagement.tsx
 M frontend/src/pages/admin/sub-pages/PromotionPage/PromotionApp.tsx
 M frontend/src/pages/admin/sub-pages/StaffManagement/StaffManagementApp.tsx
 M frontend/src/pages/admin/sub-pages/TableManagement/TableManagement.tsx
 M frontend/src/pages/kitchen/KitchenApp.tsx
 M frontend/src/pages/kitchen/KitchenGatekeeper.tsx
 M frontend/src/pages/kitchen/main.tsx
 M frontend/src/pages/menu/MenuApp.tsx
 M frontend/src/pages/menu/PaymentModal.tsx
 M frontend/src/pages/menu/main.tsx
 M frontend/src/pages/staff-dashboard/StaffApp.tsx
 M frontend/src/pages/staff-dashboard/StaffGatekeeper.tsx
 M frontend/src/pages/staff-dashboard/main.tsx
 M frontend/src/utils/apiFetch.ts
 M scripts/route-inventory.py
?? P0_02_ACCEPTANCE_MATRIX.md
?? backend/scripts/provision-account.cjs
?? backend/security-policy.js
?? backend/security-realtime.js
?? backend/security.js
?? backend/test/frontend-security.test.cjs
?? backend/test/security.test.cjs
?? backend/test/socket-security.test.cjs
?? frontend/src/utils/secureSocket.ts
?? frontend/src/utils/sessionUI.tsx
?? frontend/test/security-transport.test.cjs
```

New-file boundaries for the existing E additions: `sessionUI.tsx` separates React subscription/expiry presentation from the extended existing `apiFetch.ts`; `secureSocket.ts` centralizes previously duplicated authenticated connection lifecycle; `security-transport.test.cjs` tests that shared boundary; `frontend-security.test.cjs` exercises actual four-entry browser integration absent from the prior static frontend/backend-client suites. The existing baseline and emulator launchers were extended, not duplicated. Earlier B/C/D security/service/CLI/test files are preserved. The final verification itself created no new files.

**P0-02 BATCH E ACCEPTANCE-READY FOR REVIEW. Whole P0-02 NOT ACCEPTANCE-READY; stop for owner review. No Batch F or P0-03 work is authorized or started.**

## F historical tracking reconciliation

Before F reconciliation the 422 original rows were 124 VERIFIED, 148 IN PROGRESS and 150 PENDING. The following compact ledger preserves each prior status; all earlier batch evidence below remains historical, not a current blocking conclusion. Requirement IDs and wording are unchanged. Final evidence is assigned to the reviewed requirement, not inherited from a batch label. Supplemental E rows are not counted in the 422.

- Previously VERIFIED: R07.04, R07.05, R07.06, R07.07, R07.11, R07.12, R07.13, R07.14, R07.17, R07.19, R07.20, R07.21, R08.03, R08.04, R08.05, R08.06, R08.07, R08.08, R09.07, R09.08, R10.03, R10.04, R10.05, R10.06, R10.08, R10.09, R10.11, R10.12, R10.19, R10.20, R10.21, R10.22, R10.36, R11.01, R11.04, R11.05, R11.06, R11.08, R11.10, R12.10, R12.11, R12.12, R12.13, R12.14, R12.15, R12.16, R12.17, R12.18, R12.19, R12.20, R12.21, R12.22, R13.01, R13.02, R13.03, R13.04, R13.05, R13.06, R13.07, R13.08, R13.09, R13.10, R13.11, R13.12, R13.13, R13.14, R13.15, R13.16, R13.18, R14.03, R14.04, R14.05, R14.07, R14.08, R15.01, R15.02, R15.03, R15.04, R15.05, R15.06, R15.07, R15.08, R15.09, R15.10, R15.11, R15.12, R15.13, R15.14, R15.15, R15.16, R15.17, R17.02, R17.03, R17.10, R17.11, R18.03, R18.04, R18.05, R18.06, R18.07, R18.08, R18.10, R18.11, R18.12, R18.14, R18.16, R18.18, R18.19, R18.20, R18.21, R18.22, R18.23, R18.25, R18.27, R18.28, R18.31, R18.32, R18.33, R18.35, R18.40, R19.03, R19.04, R19.05, R19.06.
- Previously IN PROGRESS: R01.01, R01.02, R01.03, R01.04, R01.05, R01.06, R01.07, R01.08, R01.09, R01.10, R01.11, R01.12, R01.13, R01.14, R01.15, R05.01, R05.02, R05.03, R05.04, R05.05, R05.06, R05.07, R05.08, R05.09, R05.10, R05.11, R05.12, R05.13, R05.14, R06.01, R06.02, R06.03, R06.04, R06.05, R06.06, R06.07, R06.08, R06.09, R06.10, R06.11, R06.12, R06.13, R07.01, R07.02, R07.03, R07.08, R07.09, R07.10, R07.15, R07.16, R07.18, R07.22, R08.01, R08.02, R08.09, R08.10, R08.11, R08.12, R08.13, R08.14, R09.01, R09.02, R09.03, R09.04, R09.05, R09.06, R09.09, R09.10, R09.11, R09.12, R09.13, R09.14, R10.01, R10.02, R10.07, R10.10, R10.13, R10.14, R10.15, R10.16, R10.17, R10.18, R10.23, R10.24, R10.25, R10.26, R10.27, R10.28, R10.29, R10.30, R10.31, R10.32, R10.33, R10.34, R10.35, R10.37, R10.38, R10.39, R10.40, R11.02, R11.03, R11.07, R11.09, R11.11, R11.12, R11.13, R12.01, R12.02, R12.03, R12.04, R12.05, R12.06, R12.07, R12.08, R12.09, R13.17, R14.01, R14.02, R14.06, R14.09, R14.10, R14.11, R16.01, R16.02, R16.03, R16.04, R16.05, R16.06, R16.07, R16.08, R16.09, R16.10, R16.11, R16.12, R16.13, R16.14, R16.15, R16.16, R17.01, R17.04, R17.05, R17.06, R17.07, R17.08, R17.09, R17.12, R17.13, R17.14.
- Previously PENDING: R02.01, R02.02, R02.03, R02.04, R02.05, R02.06, R02.07, R02.08, R02.09, R03.01, R03.02, R03.03, R03.04, R03.05, R03.06, R03.07, R03.08, R03.09, R03.10, R03.11, R03.12, R03.13, R03.14, R03.15, R03.16, R03.17, R03.18, R03.19, R03.20, R03.21, R03.22, R03.23, R03.24, R03.25, R03.26, R03.27, R04.01, R04.02, R04.03, R04.04, R04.05, R04.06, R04.07, R04.08, R04.09, R04.10, R04.11, R04.12, R04.13, R04.14, R04.15, R04.16, R04.17, R04.18, R04.19, R04.20, R04.21, R04.22, R18.01, R18.02, R18.09, R18.13, R18.15, R18.17, R18.24, R18.26, R18.29, R18.30, R18.34, R18.36, R18.37, R18.38, R18.39, R19.01, R19.02, R19.07, R19.08, R19.09, R19.10, R19.11, R19.12, R19.13, R19.14, R20.01, R20.02, R20.03, R20.04, R20.05, R20.06, R20.07, R20.08, R20.09, R20.10, R20.11, R20.12, R20.13, R20.14, R20.15, R20.16, R20.17, R20.18, R20.19, R20.20, R20.21, R20.22, R20.23, R21.01, R21.02, R21.03, R21.04, R21.05, R21.06, R21.07, R21.08, R22.01, R22.02, R22.03, R22.04, R22.05, R22.06, R22.07, R22.08, R22.09, R22.10, R22.11, R22.12, R22.13, R22.14, R22.15, R22.16, R22.17, R22.18, R22.19, R22.20, R22.21, R22.22, R22.23, R22.24, R22.25, R22.26, R22.27, R22.28, R22.29, R22.30, R22.31, R22.32, R22.33, R22.34, R22.35, R22.36.

## F-2026-10-07 — final security acceptance audit

This current checkpoint supersedes the historical Batch B–E stopping statements above. The owner authorized Batch F and its interrupted-run continuation; no Git commit was required. No P0-03 work was performed. Acceptance is for the P0-02 application security scope, **not production, pilot, financial or disaster-recovery readiness**.

### F-COMMANDS — final reproducible results

All integration data were synthetic under `demo-reztro-test`, Firestore `127.0.0.1:8085`. Each emulator command started and shut down the actual emulator; none used `backend/test.js`. Backend tests retained `NODE_ENV=test`. The browser build used explicit loopback API/frontend constants, disabled env-file loading, isolated Chrome contexts and denied external HTTP/WebSocket destinations. No stored personal browser profile or production credentials were used.

```bash
npm --prefix backend run check:syntax
npm --prefix backend test
PATH='/private/tmp/reztro-java21-zulu/zulu21.52.203-ca-jre21.0.12.1-macosx_x64/Contents/Home/bin':"$PATH" npm --prefix backend run test:emulator
python3 scripts/route-inventory.py --check
npm --prefix frontend test
npm --prefix frontend run typecheck:baseline
npm --prefix frontend run build:verify
PATH='/private/tmp/reztro-java21-zulu/zulu21.52.203-ca-jre21.0.12.1-macosx_x64/Contents/Home/bin':"$PATH" npm --prefix backend run test:browser
git -c core.whitespace=cr-at-eol diff --check
```

| Check | Final result | Evidence |
|---|---|---|
| Backend syntax | PASS | Existing syntax runner, no application startup |
| Backend baseline | 12/12 PASS | Includes explicit missing-emulator/project rejection and credential/network guards |
| Full actual emulator | 46/46 PASS; 0 fail/skip | `security.test.cjs`, `socket-security.test.cjs`, `emulator.test.cjs`; 42,438 ms; `/private/tmp/reztro-f-final-security.log` |
| Frontend | 20/20 PASS | Existing baseline/dev-network/security-transport suites; `/private/tmp/reztro-f-final-frontend.log` |
| Type baseline | PASS; 37 known diagnostics, no new ones | Raw typecheck remains nonzero known debt; no cleanup undertaken |
| Four production entries | PASS | menu, staff-dashboard, kitchen, admin; 18.89 s; `/private/tmp/reztro-f-final-build.log` |
| Actual Chrome browser | 16/16 PASS including parent (15 workflows), 0 fail/skip | Chrome 150.0.7871.125; 69,591 ms; `/private/tmp/reztro-f-final-browser-2.log` |
| HTTP/socket inventory | PASS | 88 active registrations / 86 unique / 13 dormant / 11 commands / 24 events; `/private/tmp/reztro-f-final-inventory.log` |
| Whitespace / tracking safety | PASS | Tracked diff plus untracked source trailing-whitespace scan; no staged secrets or generated artifacts |

The commands/results above were actually observed in the resumed audit before the environment refresh; final documentation reconciliation is dated 2026-10-07. The temporary log paths identify those runs, but the refresh removed those files and the temporary Java installation. Results remain recorded in this conversation; no post-refresh emulator/browser rerun is claimed. Install/restore Java21+ and substitute its bin directory in PATH before reproducing the two integration commands. Syntax, inventory, whitespace and preservation/count checks were rerun after the refresh. The application security fixes were unchanged after the passing integrations. Earlier red tests are preserved as findings: receipt script execution before escaping; QR regeneration returned 200 instead of required 400 before reason enforcement. The first new staff force-close browser test timed out because its fixture used `Pending`, outside the existing active statuses. Correcting only that fixture to `New` produced the final passing run. No application lifecycle rule was weakened.

### F evidence catalogue and findings

Executable evidence: [credential/HTTP/QR tests](backend/test/security.test.cjs), [socket delivery and revocation tests](backend/test/socket-security.test.cjs), [four-interface browser and receipt tests](backend/test/frontend-security.test.cjs), [fail-closed baseline](backend/test/baseline.test.cjs), [frontend transport tests](frontend/test/security-transport.test.cjs), [HTTP policy](backend/security-policy.js), [credential/session implementation](backend/security.js), [realtime policy](backend/security-realtime.js). Each F reference in the original rows identifies the reviewed behavior in this catalogue and its corresponding executable suite.

**F-DOC / F-PRESERVE.** Read the authoritative context/spec/roadmap/ADR/decisions/guardrails/test strategy/preservation/P0-01 report and actual source. D01–D03 remain controlling; D06 exact fixtures were not invented. All 33 feature entries and their classifications/UI modernization direction remain intact. Before the appended status note, the preservation matrix was byte-identical to HEAD. Calculation engines, notification engine, dormant integrations, `billingMath.ts` and `InvoicePreview.tsx` are byte-identical to HEAD. Review of the server/frontend diff found security envelopes, projections and caller changes, not replacement billing/settlement/pricing/KDS formulas. Retained client-priced orders, nontransactional settlement and volatile KDS timers are explicitly later-phase risks, not newly verified financial behavior.

**F-BOUNDARY / F-AUTH / F-PROVISION / F-SCHEMA.** `security.js` is the shared HTTP/socket authority. Scrypt N=131072/r=8/p=1 uses a random 16-byte salt and constant-time comparison; at most two hash operations run concurrently. Staff/admin credentials map to current enabled/versioned memberships and existing owned profiles. Random 256-bit sessions are stored by SHA-256 digest and expire after four hours; single/all-session logout and disable invalidate access. Password reset increments versions and preserves profile history. The actual operator CLI was executed on the emulator twice, with old password/session rejection, history preservation, invalid mode/fields/environment rejection, and no credential output. Shared Firestore rate limits reject excess attempts and reset after the window. Tests include disabled accounts/membership, expiry and secret-free audit events. Existing presence/display labels do not become authentication roles. The schema/cleanup and controlled migration procedure are recorded in ADR-02's implemented checkpoint below.

**F-HTTP / F-OWNERSHIP / F-ROLE.** Reviewed registration wrapping and reachable handler lookups, including secondary references, rather than assuming a path-level tenant check was sufficient:

| Reachable data boundary | Reviewed enforcement and regression |
|---|---|
| Table/session/QR | QR discovery returns scoped discovery; enrollment verifies token + table tenant; session references verify table ownership/name and assignment; rotation checks owned table, tenant-filtered active sessions, session.close capability and reason/audit |
| Orders/status/kitchen | Submitted menu IDs are owned; active sitting and table match; loaded order parent session is owned and table-consistent; Paid requires explicit settlement capability |
| Bills/payments | Session bill query includes both sessionId and authenticated restaurantId; private guest fields projected; payment lists verify every order/parent and a single sitting/table; malformed foreign references tested |
| Menu/category/recipe | Item and category document references owned; same-tenant editor keeps recipe data; public/foreign viewers do not; preserved ingredient name/weight data are not currently dereferenced into inventory because its callbacks remain disabled |
| Staff/assignments | Existing staff IDs owned; exact field allowlists block dotted authority keys; display role remains metadata; assignments use tenant-local date/timezone, staff ID, area/table and fail on ambiguity/expiry |
| Admin/billing configuration | Owner capability and authenticated tenant; profile updates explicitly picked; billingConfig document ID is checked tenant; field whitelist retained without changing tax formulas |
| Notifications/reporting | Engine queries tenant-scoped; individual notification IDs owned before read/delete; no engine bypass mounted; guest/kitchen/helper projections and capabilities restrict finance/PII |
| Upload/media | Authentication/tenant/capability before multer; body/file limits plus magic bytes/MIME whitelist; tenant-derived provider folder. Unauthorized/malformed tests pass; no cloud upload performed |

The real HTTP suite sweeps every classified business route's foreign tenant/path/reference and every protected/deferred registration's unauthenticated denial. Specific regressions cover recipe editing, tenant-filtered bills, assignment CRUD/display roles, expired assignments, helper/cleaner finance denial, manager outlet operations/owner-only denial, and authorized guest/waiter/kitchen/cashier actions. No additional reachable cross-tenant bypass was found in this review. This is bounded review/test evidence, not a proof against every possible vulnerability.

**F-QR.** Confirmed pre-fix QR rotation could close an active sitting without the reason required on explicit force-close (actual 200 vs expected 400). Reused the existing policy block for both routes: owned tenant/resource checks remain; `session.close` is explicit; 8–500-character reason and a persisted `securityAudit` intent record (actor/tenant/table or session/reason/time) precede mutation. Failure to record intent aborts before the handler. No reason/short reason, waiter authority and foreign tenant are rejected. Legitimate manager rotation closes the sitting; an idle table can still rotate with a reason and zero closed sessions. Unpaid order history and a foreign sitting with a malformed matching table reference stay unchanged. This is explicit force closure, **not settlement**: no unpaid record is marked paid. Closure/rotation transactionality and successful-outcome audit coupling remain P0-03/P0-05; the record deliberately says `*_authorized`, not “success.”

Admin's existing confirmation now requests/sends the reason. The staff force-close caller was also discovered to omit the already-required reason; it now prompts and submits it. Real Chrome verifies both callers, actor/reason audit and unchanged unpaid order history. No new session architecture or financial check was invented.

**F-SOCKET / F-ORIGIN / F-ERROR / F-AUDIT.** The explicit 11-command/24-event maps and safe facade mediate all active business emissions. Cookie authentication, matching CSRF and exact Origin are required; clients cannot select identity, role, tenant or arbitrary rooms. Every command and recipient delivery rechecks current authentication, capability, tenant/assignment/session scope; disabled helper and unknown operations deny. Guest terminal delivery is restricted to its own closed sitting, not new commands. Fifteen actual Socket.IO subtests verify authorized orders/readiness/help/payment/layout/notification delivery, cross-tenant/session/role non-delivery using queue barriers, assignment removal, logout, disabled memberships, revocation, reconnect and idle expiry. Unknown rooms/emissions fail. Dashboard events reach the authorized owner/floor audience; guests, foreign tenant and kitchen do not receive protected notifications/analytics. Cookie configuration and exact CORS/CSRF have positive and denial tests; Secure production flags are unit-asserted, not certified via deployed TLS.

HTTP errors distinguish 401/403 and sanitize parser/SDK/internal failures. Authentication/session audit events omit credentials and raw session tokens. Denial logging may fail without changing denial; QR/force-close intent must persist before mutation. Financial transactional audit is not claimed. No new observability service was introduced.

**F-FRONT / F-REVIEW.** All direct API consumers use the existing extended `apiFetch`; `sessionUI` verifies current server principals and `secureSocket` owns cookie/CSRF handshake, guest sessionId, refresh/rejoin and disposal. Browser storage never grants authority. The browser suite covers customer enrollment/menu/order/bill/help/final receipt, staff ordering/assignments/service, kitchen cooking/readiness/reconnect, admin management/notifications/read-only table list/explicit QR rotation, privilege denial, expiry/logout/revocation and guest/admin cookie coexistence. Browser-only secure sockets require native WebSocket Origin; no unauthenticated polling fallback was added.

A concrete print/download injection was reproduced through an interpolated table name in `buildReceiptHtml`'s title. The existing builder now creates a title DOM element and assigns `textContent`, serializing its escaped `outerHTML`. The actual builder runs in Chrome with a closing-title/script payload: no script executes and the title equals the full literal text. Receipt body comes from React-rendered content; formulas and CSS/layout are unchanged. No new escaper/helper was created.

Source review searched HTML sinks, secrets/fallbacks, TLS disabling, wildcard CORS, client roles/tenant authority, body spreads, token logging/storage, Socket.IO imports/emissions, deferred callbacks and security TODO/FIXME. The remaining document.write sink consumes the corrected builder. Literal-secret matches were synthetic negative-test markers, not runtime credentials. Retained old plaintext/JWT/Google source is intercepted by current route policy; there is no plaintext fallback. No additional concrete in-scope bypass was found. Source searches exclude ignored credentials and generated/dependency directories and do not print their contents.

**F-DEFER / F-DURABILITY.** Inventory, loyalty, promotions, reservations and helper automation remain server-disabled, including callbacks/timers; dormant provider routers remain unmounted. All source/data/product intent is preserved. Before re-enablement, the corresponding feature's existing preservation-matrix policy, tenant boundaries, migration and vertical tests must pass. R13.17 is the only non-VERIFIED original row: durable service/payment requests and outbox/replay are explicitly later scope, per Decision Register “Durability timing” and P0-03/P0-05 roadmap, reaffirmed by Batch F's prohibition on business lifecycle/settlement redesign. Current realtime authorization and durable order/session reads are verified. This deferral is not a claim that volatile tasks meet the future durability contract.

**F-INVENTORY.** P0-01 had 81 unique routes: 4 public, 5 auth-entry, 40 protected, 31 deferred and 1 health. Current 86 unique routes: 3 public, 4 auth-entry, 48 protected, 30 deferred and 1 health. Five added endpoints are GET `/api/auth/session`, POST `/api/auth/logout`, POST `/api/auth/logout-all`, POST `/api/auth/accounts`, POST `/api/auth/accounts/:userId/disable`. Reviewed reclassifications against 3a75fed: POST /api/sessions/join moved PUBLIC → AUTH_ENTRY; session participant login, tenant verification and verify-session moved AUTH ENTRY → PROTECTED; staff-login moved DEFERRED → AUTH_ENTRY and staff-verify remains a credential entry. Signup/Google/table-login were deferred targets already and are now actually disabled. The active-table list and legitimate manual assignments remain protected. Label normalization (AUTH ENTRY → AUTH_ENTRY, INTERNAL/HEALTH → HEALTH, deferred target → DEFERRED_DISABLED) is not a new route. Duplicate registrations and 13 dormant registrations are preserved. Eleven incoming commands and 24 event names are unchanged; only authorized payload/handshake/projection contracts changed. F adds no route/event or unexplained inventory drift.

### F-LIMITS — acceptance, deployment and later dependencies

| Class | Limitation | Required action / interpretation |
|---|---|---|
| A | None outstanding in the audited P0-02 application security scope | No mandatory current-scope security behavior remains merely implemented/unverified |
| B | Physical iPhone/Safari and LAN/device operation | Run real scan/login/ordering/reconnect/background/expiry/receipt tests; mobile-sized Chrome is not Safari evidence; use consistent UI/API hostname and loopback-only Firestore |
| B | Production HTTPS/reverse proxy | Verify same-origin HTTPS, Secure __Host cookies, exact Origin, WebSocket Upgrade, trusted proxy/rate-limit behavior; local HTTP is not deployment certification |
| B | Multi-instance fanout and instantaneous revocation | Current process uses local socket registry. Every command/delivery reloads shared authority; idle check is 15s, not instantaneous cluster disconnect. Do not deploy multiple instances until adapter/routing/revocation behavior is validated; already in-flight operations are not atomic with a concurrent revocation |
| B | Load and operating envelope | Measure hashing concurrency/503 retry behavior, shared login limits, query fanout, 128-event queue/disconnection, service/table/order bounds before pilot; behind-proxy users may share IP limits |
| B | Session cleanup / TTL | Configure/test TTL or bounded cleanup for authSessions.expiresAt, guestCapabilities.expiresAt and authRateLimits.until; explicit expiry already denies stale records. Audit retention is separate; never TTL audit accidentally |
| B | Credential migration, IAM/rules/indexes, backup/restore | Controlled provisioning/reset with owner-reviewed mappings, exposure rotation and isolated restore proof required before any live deployment; none performed in this audit |
| B/C | External providers | Cloudinary/media deployment requires sandbox validation before pilot use (B); Google, delivery, messaging/payment-provider integrations remain separately authorized later phases (C). No external provider call used as proof |
| C | Durable replay/outbox and recovery | P0-03 introduces command/audit/outbox foundation; P0-05 payment requests; P1 strengthens failure recovery. Current volatile tasks and process timers remain incomplete |
| C | Financial idempotency, settlement and receipt policy | P0-04/05 and D06 fixtures remain required; old authorized financial handlers are not certified idempotent or authoritative calculators. Staff drawer checkout stays disabled, with no workaround endpoint |
| C | Session uniqueness/atomic QR closure and server pricing | P0-03 handles transactions, lifecycle and authoritative accepted order data; reason/audit security fix does not claim these guarantees |
| D | Temporary local Java/log artifacts removed by environment refresh | Restore Java21+ before reproducing emulator/browser commands; earlier actually observed passing outputs remain evidence, not a claim the runtime is still installed |
| D | 37 TypeScript diagnostics | Existing unused-declaration baseline; no new diagnostics; separate cleanup |
| D | Large admin bundle / retained legacy source | Build succeeds; performance/dead-code work remains separate; retained disabled code does not constitute an active auth path |

### F-PROVISION — rollout and compatibility requirements

Provisioning is controlled, not public signup. Inventory actual admin/staff profiles, validate tenant ownership and explicitly map legacy display labels to approved roles/grants. Preserve record/history IDs; never infer cashier rights from job titles. Owner bootstrap/reset uses `node backend/scripts/provision-account.cjs --bootstrap-owner <explicit REZTRO_ENV>` with validated environment and a JSON record supplied securely via stdin (login, password, restaurantId, role=owner, adminId, reason). Do not put passwords in command arguments, source, shell history or tracked files. Existing profiles must exist. Authenticated owners provision/reset staff through the protected `/api/auth/accounts` endpoint and disable through `/api/auth/accounts/:userId/disable`; both use cookie/CSRF and reasons. Existing login is globally unique within the current single-membership model; a conflicting membership fails rather than switching tenants.

The tested reset removes only legacy password/passwordHash fields on that profile, bumps auth/membership versions and retains history. Unmigrated plaintext records never authenticate. Before pilot, separately authorize backup, dry-run counts/ambiguous identity review, controlled resets, legacy credential/backups exposure cleanup/rotation, verification and rollback/forward-repair; do not bulk-delete historical data. No production migration or credential rotation ran here. Legacy identity-only QR links must be replaced with opaque `?t=` links. Deploy frontend/backend together: old phone/JWT/localStorage clients will fail closed. Browser handshakes send `{client, csrfToken, sessionId?}` with cookies and native allowed Origin; guest sessionId is routing scope, not a credential. Closed guests receive only permitted own terminal events; no private participant name is broadcast. QR regeneration and force-close now require a reason; callers are updated together.

### F totals, changes and stop decision

Original requirement totals: **422 = 421 VERIFIED + 0 IMPLEMENTED + 0 BLOCKED + 1 DEFERRED WITH EXPLICIT APPROVAL + 0 PENDING + 0 IN PROGRESS**. R13.17's approved later durability portion and required next phase are explained above. All 34 supplemental E rows remain VERIFIED; these are not added to the 422 count. Conditional report rows R22.30–34 are satisfied by accurately applying the success/failure condition, not by printing contradictory final conclusions.

Batch F changed only existing work-in-progress files: `backend/security-policy.js` (QR close guard), `backend/test/security.test.cjs` (CLI/rate/roles/QR regressions), `backend/test/frontend-security.test.cjs` (receipt and reasoned-close browser regressions), admin `TableManagement.tsx` and staff `StaffApp.tsx` (required reason callers and safe receipt title), plus this matrix, context, test strategy, roadmap, ADR and preservation status documentation. This continuation finished the QR guard/callers/tests and documentation; it preserved the prior receipt fix and CLI/role tests. **No new repository file or dependency was created by F.** It reused the existing policy validation/audit, browser harness and receipt builder. Earlier P0-02 additions remain in the inventory below. Runtime password hashing uses Node crypto; previous dev-only additions were socket.io-client 4.8.3 (actual backend socket tests) and playwright-core 1.58.2 (actual browser tests), with corresponding lockfiles.

HEAD remains `b863cad`; the `p0-01-baseline` tag remains `3a75fed`. The index is unchanged/empty; the working tree intentionally contains the preserved implementation and documentation changes. No automatic reset, staging, commit or tag move occurred. Real .env, service-account files, node_modules, dist, emulator logs and generated artifacts are ignored; no secrets were committed or exposed. Full inventory follows after documentation reconciliation.

P0-02 is accepted for owner review within its approved security scope. It is safe to plan/start the authorized P0-03 dependency work **after owner review and separate authorization**, not safe to launch a restaurant from these tests. Staff checkout remains restricted pending P0-05. No production infrastructure was accessed; `backend/test.js` was not executed. P0-03 was not started. Stop here.

### F complete working-tree inventory

```text
 M ARCHITECTURE_DECISIONS.md
 M CODEBASE_CONTEXT.md
 M ENGINEERING_ROADMAP.md
 M FEATURE_PRESERVATION_MATRIX.md
 M P0_ROUTE_EVENT_INVENTORY.md
 M TEST_STRATEGY.md
 M backend/package-lock.json
 M backend/package.json
 M backend/scripts/run-emulator.cjs
 M backend/scripts/run-tests.cjs
 M backend/server.js
 M backend/test/baseline.test.cjs
 M docs/route-event-inventory.json
 M frontend/package-lock.json
 M frontend/package.json
 M frontend/src/config.ts
 M frontend/src/pages/admin/AdminApp.tsx
 M frontend/src/pages/admin/LoginPage/Login.tsx
 M frontend/src/pages/admin/Notificationicon/NotificationBell.tsx
 M frontend/src/pages/admin/ProfileSidebar.tsx
 M frontend/src/pages/admin/main.tsx
 M frontend/src/pages/admin/sub-pages/BillingAndTax/BillingAndTaxDashboard.tsx
 M frontend/src/pages/admin/sub-pages/BillingAndTax/InvoiceDetailsTab.tsx
 M frontend/src/pages/admin/sub-pages/Calender/CalenderApp.tsx
 M frontend/src/pages/admin/sub-pages/HomePage/HomePage.tsx
 M frontend/src/pages/admin/sub-pages/Integrations/IntegrationModal.tsx
 M frontend/src/pages/admin/sub-pages/Integrations/IntegrationsDashboard.tsx
 M frontend/src/pages/admin/sub-pages/Inventory/Inventory.tsx
 M frontend/src/pages/admin/sub-pages/MenuManagement/MenuManagement.tsx
 M frontend/src/pages/admin/sub-pages/OrdersManagement/OrdersManagement.tsx
 M frontend/src/pages/admin/sub-pages/PromotionPage/PromotionApp.tsx
 M frontend/src/pages/admin/sub-pages/StaffManagement/StaffManagementApp.tsx
 M frontend/src/pages/admin/sub-pages/TableManagement/TableManagement.tsx
 M frontend/src/pages/kitchen/KitchenApp.tsx
 M frontend/src/pages/kitchen/KitchenGatekeeper.tsx
 M frontend/src/pages/kitchen/main.tsx
 M frontend/src/pages/menu/MenuApp.tsx
 M frontend/src/pages/menu/PaymentModal.tsx
 M frontend/src/pages/menu/main.tsx
 M frontend/src/pages/staff-dashboard/StaffApp.tsx
 M frontend/src/pages/staff-dashboard/StaffGatekeeper.tsx
 M frontend/src/pages/staff-dashboard/main.tsx
 M frontend/src/utils/apiFetch.ts
 M scripts/route-inventory.py
?? P0_02_ACCEPTANCE_MATRIX.md
?? backend/scripts/provision-account.cjs
?? backend/security-policy.js
?? backend/security-realtime.js
?? backend/security.js
?? backend/test/frontend-security.test.cjs
?? backend/test/security.test.cjs
?? backend/test/socket-security.test.cjs
?? frontend/src/utils/secureSocket.ts
?? frontend/src/utils/sessionUI.tsx
?? frontend/test/security-transport.test.cjs
```

P0-02 ACCEPTED — READY TO BEGIN P0-03 AFTER OWNER REVIEW
