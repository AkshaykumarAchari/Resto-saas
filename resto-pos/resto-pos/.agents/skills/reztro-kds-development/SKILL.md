---
name: reztro-kds-development
description: Plan, implement, review, or verify authorized changes to the existing Reztro Kitchen Display System, including D04 preparation, feature preservation, Adaptive Bento design, KOT, and local acceptance.
---

# Reztro KDS Development

Work in the authoritative Reztro repository, the inner `resto-pos` directory beside `KDS-design-reference` and the Candidate V2/V3 folders. Keep the design assets and candidates read-only. Extend the existing Express, Firestore, React and Socket.IO application.

## Start from the accepted scope

- Read the [Step 4 plan](../../../docs/STEP_4_KDS_IMPLEMENTATION_PLAN.md) for phases, authority, approved decisions, release gates and verification. Review the linked roadmap, product, decisions, architecture, guardrails, test strategy, platform acceptance, latest B1/B2 reports and QA register. Reconfirm which baseline is accepted and which work the owner authorized.
- Use the [owner-approved 11-step roadmap](../../../ENGINEERING_ROADMAP.md#owner-approved-11-step-roadmap), the [permanent engineering standards](../../../IMPLEMENTATION_GUARDRAILS.md#permanent-engineering-standards) and [continuous verification gates](../../../TEST_STRATEGY.md#continuous-verification-and-milestone-gates). Keep historical milestone numbers when referring to past evidence.
- Use the [KDS preservation matrix](../../../docs/STEP_4_KDS_FEATURE_PRESERVATION_MATRIX.md) for the current inventory, locations, known defects and regression map. Trace each affected flow from entry point through authorization, data, events and consumer behavior. Reinspect the source as line numbers and features evolve. Recover all working controls omitted by the mockups. Obtain explicit approval before a material change to approved behavior.
- For UI work, inspect both local reference images directly and follow the [design specification](../../../docs/STEP_4_KDS_DESIGN_SPEC.md). Maintain functional parity across light and dark, and share state and commands between Standard and Focus. Document visual adjustments. Use real data and working controls only.

## Implement and verify an authorized phase

1. Follow 4A lifecycle and independent reacceptance, 4A-AUTH independent reacceptance, 4A-ACCESS implementation and independent acceptance, 4B operations, 4C Adaptive Bento with owner visual and usability review, and independent 4D. Step 5 is gated on completed Step 4 acceptance. Begin each workstream within its authorization. [Current Step 4 gates](../../../docs/STEP_4_PENDING_WORK.md)
2. Follow D04 for explicit acceptance, stable line IDs, partial quantities, controlled transitions and durable timestamps. Keep preparation independent of payment and existing sitting lifecycle. Preserve historical records and keep **D05 active** and **D06 pending**. Keep stock, loyalty, subscriptions, financial records, authorization and background work within their accepted boundaries.
3. Use server-authoritative, transactional, tenant-scoped state and current entitlements, memberships and assignments. Reuse the existing command receipt, scoped projection and outbox patterns. Make acknowledgement, retries, reconnects and concurrent devices safe. Show uncertain outcomes. Keep offline-compatible contracts and limit recovery to previously submitted commands.
4. Inventory existing features, dependencies and missing commercial workflows across Company Platform, Admin, Staff, Kitchen and QR. Preserve compatible business outcomes and historical data. Document justification and impact and obtain explicit owner approval before removal or material workflow replacement. Preserve existing assertions, review maintainability and performance and run targeted and full regressions before independent acceptance.
5. During 4C and 4D use the guarded Reztro browser harness for rendered light/dark screenshots, responsive and accessibility checks, and live end-to-end workflows. Compare against both approved images and give the owner the actual captures before visual approval. Use the final evidence to obtain independent Step 4 acceptance and retain the separate release gates.
6. Save commands, scope, logs, exit status, shutdown evidence, source fingerprints and remaining work after each suite and milestone. On resume, inspect live processes and checkpoint hashes. Reuse verified results and start only incomplete runs sequentially. Keep offline and authorized integration contracts compatible for Step 10.

Apply the formally scoped OWASP ASVS Level 2 verification target, dependency and vulnerability scanning and progressive CI/CD preparation under the project guardrails. Professional human security review and the controlled restaurant pilot are release gates. Applicable verification evidence supports any later security or compliance claim.

Keep multi-station routing, hold/fire, completed-work reversal or recall, served confirmation, automated allergen detection, AI predictions, third-party delivery, autonomous offline operation and Docker outside Step 4. Use disposable local fixtures and guarded runners. Production access, destructive migrations, external skill installs and Git reset, clean, undo, commit, push or deployment are outside this assignment.
