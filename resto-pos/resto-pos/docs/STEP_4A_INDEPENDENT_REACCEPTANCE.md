# Phase 4A independent reacceptance

**Verdict — FAIL.** 3 December 2026. The three original probes and all standard suites passed. The additional independent probes reproduced two mandatory notification durability failures. This review covers the targeted Phase 4A fixes and the revised roadmap. [Prior independent verdict](STEP_4A_INDEPENDENT_ACCEPTANCE.md) · [Remediation report](STEP_4A_REMEDIATION.md) · [Developer checkpoint](STEP_4A_KDS_ACCEPTANCE.md) · [Phase plan](STEP_4_KDS_IMPLEMENTATION_PLAN.md) · [Feature-preservation matrix](STEP_4_KDS_FEATURE_PRESERVATION_MATRIX.md)

## Source and prior evidence

All 174 files matched the remediation manifest with SHA-256 `4a586f32cb849e5db8b975f2bd83cf71c2b0ccdf1693abd2027df2de4908e73c`. All 51 protected light/dark reference and candidate files matched separately. Comparison against the earlier independent manifests confirmed nine changed remediation paths and eleven roadmap documentation or skill paths. Comparison against the pre-regression checkpoint showed only the plan, standards, skill and evidence documentation changes from the roadmap assignment. The historical acceptance reports retained their original bytes and milestone identifiers. [Remediation source manifest](STEP_4A_REMEDIATION.sha256)

The developer ledger's 11 saved log hashes and exits matched. Its first platform run timed out waiting for the Firestore port before any test was started. The successful retry recorded 46 passes and shutdown. Fresh runs below establish the current independent results.

## Original blockers

| Prior finding | Fresh guarded result on the remediation source |
| --- | --- |
| 4A-IA-01, transient projection failure | The injected read failure disconnected the intended guest. The completion event stayed at `sent=false`. The restarted worker retried it and the authorized guest received one packet with the original event ID. The partial-delivery case also preserved the previously completed recipient, recovered an offline guest through an expired lease, and excluded the revoked guest and another sitting. The original probe's malformed line fixture entered reconciliation. |
| 4A-IA-02, ambiguous historical Clear | The duplicate-name Ready ticket had no persisted progress quantities after Clear and retained its review indicator. On the historical paid fixture with a missing quantity, the complete order and payment comparison showed only Clear metadata changed. Exact replay and a separate Clear command preserved the first result. |
| 4A-IA-03, Clear timestamp before Ready | The delayed Clear and Ready both stored `2026-12-03T13:42:20.911Z`, one second after the clock at Clear admission. The SDK callback was also forced to retry. The retry committed one Ready event and a recoverable receipt, and a later clock rollback kept Clear at the Ready timestamp. |

The original reproducers and the developer's expanded cases reported 8/8 including the parent, with exit 0 and clean emulator shutdown. [Guarded fixtures](../backend/test/phase4a-independent.cjs)

## Independent source review and expanded probes

The reviewed remediation code changes were the preparation service, realtime projection facade, server publisher and Kitchen Ready action. The test changes were the focused state-machine assertions, the original independent harness and the write-suspension observer forwarding the optional audience. The route and event inventories reflected source line changes. [Preparation service](../backend/kitchen-preparation.js) · [Realtime transport](../backend/security-realtime.js) · [Server publisher](../backend/server.js#L1127) · [Kitchen controls](../frontend/src/pages/kitchen/KitchenApp.tsx#L974)

The command service checks current authority and resource scope, serializes the expected revision, and stores the mutation, receipt, audit and event atomically. The historical Clear branch writes only the two authorized dotted fields. New lifecycle state uses a clock sampled inside each attempt, bounded by known chronology. Receipt replay returns the original result under current authority. The durable outbox waits for kitchen projection results and retains successful guest capability IDs for retry. The neighboring payment and new-order paths continue to publish under their existing scope and durable-record contracts. [Resource policy](../backend/security-policy.js) · [Shared outbox drain](../backend/outbox.js) · [Payment service](../backend/payments.js) · [Ordering service](../backend/ordering.js)

The new guard runs real Firestore, real QR and kitchen authentication, and Socket.IO. It exercises unrelated work behind an offline guest, expiry, the interaction between backward time and the recipient cutoff, concurrent historical Clear, and permanently invalid persisted recipient delivery metadata. [Additional probes](../backend/test/phase4a-reacceptance.cjs)

### Blocking findings

1. **A backward clock can permanently retire an authorized guest's readiness notice.** Place and start a QR order with a legitimately enrolled offline guest. Complete its line after rolling the service clock back 60 seconds past that guest's recorded enrollment. Line completion time stays at or after the saved start time, while the outbox keeps the raw backward time as `createdAt`. The worker filters on that value and treats the existing guest as ineligible. It records `sent=true` with the guest offline. After restart and authenticated reconnect the worker skips the event. Attempts remained 1 and the guest received zero packets. [Event timestamp](../backend/kitchen-preparation.js#L258) · [Recipient cutoff](../backend/kitchen-preparation.js#L306) · [Reproducer](../backend/test/phase4a-reacceptance.cjs#L167)
2. **Malformed delivery metadata remains permanently due.** Commit a genuine line completion for a ticket with an active guest, then seed an object in the persisted outbox row's `deliveredGuests` field. The worker calls `.includes()` on that object and the claim transaction fails before recording its lease or incrementing the attempt count. Two worker instances each logged a retryable dependency error. The row remained `sent=false`, attempts stayed 0, `dueAt=0` and `reconciliationRequired` was absent. This is a persisted-data fault fixture using disposable Firestore. [Claim code](../backend/kitchen-preparation.js#L320) · [Reproducer](../backend/test/phase4a-reacceptance.cjs#L202)

Run both reproducers with `node backend/test/phase4a-reacceptance.cjs`. The same suite confirmed that an offline guest did not block a separate sitting's legitimate delivery, and that an expired guest's authentic reconnect was denied before its obsolete obligation retired. Two concurrent Clear actions on an ambiguous historical ticket committed one outbox event and one Clear timestamp. Complete Firestore document comparison confirmed that the original historical lines, readiness flags and valid Ready timestamp survived.

The kitchen event IDs support deduplication and the outbox records authorized projection and server emission. Network delivery may repeat around retries and crashes. The existing read-only ticket details still render a missing source item quantity as one even where the persisted quantity and preparation projection remain unknown. [Kitchen details rendering](../frontend/src/pages/kitchen/KitchenApp.tsx#L882)

## Fresh suite checkpoints

All guarded runs use local `demo-reztro-test`. The logs, exact commands, exits, timestamped checkpoints and shutdown checks are under `backend/node_modules/.cache/reztro-4a-reacceptance-20261203`.

| Suite | Result |
| --- | --- |
| Focused kitchen unit | 7/7, exit 0. |
| Backend syntax | Passed, exit 0. |
| Backend unit and baseline | 62/62, exit 0. |
| Frontend unit and baseline | 33/33, exit 0. |
| TypeScript baseline | 36 existing unused-declaration diagnostics, exit 0. |
| Five-entry production build | All five entries and local assets verified, exit 0 on the approved retry. The initial sandboxed run exited 1 when esbuild could not read a Windows parent directory. The existing Admin bundle warning persists. |
| Route and event inventory | Exit 0. 132 active registrations, 130 unique, 13 dormant, 11 socket commands, 25 event names. |
| Original and expanded guarded probes | 8/8, exit 0, Firestore shutdown verified. |
| Full Firestore regression | 373/373, exit 0, Firestore shutdown verified. |
| Standalone platform | 46/46, exit 0, Firestore shutdown verified. |
| Guarded Chrome | 42/42, exit 0, Firestore and browser shutdown verified. Chrome 158.0.8127.89 used isolated contexts. |
| Additional independent failure-class probes, `extra.log` and `extra-retry.log` | Both runs exited 1 with the same two scenario failures and two passes. Node reports 2/5 because it includes the failed parent. Zero skips or cancellations. Firestore shutdown verified after both runs. |

All successful test runs reported zero failures, skips or cancellations. The independent, full Firestore, standalone platform, Chrome and additional guarded runs ran sequentially. Both Firestore loopback listeners closed. The one additional Chrome PID visible after the Chrome suite was a child of the pre-existing desktop Chrome process. [Chrome process tree](../backend/node_modules/.cache/reztro-4a-reacceptance-20261203/chrome-shutdown-process-tree.json)

## Roadmap, security and release scope

The full Firestore suite independently passed current tenant, role and assignment checks on kitchen commits and receipt recovery. It also passed authorized item readiness and revocation checks, D05 settlement before and during cooking, paid-ticket preparation and Clear, payment result recovery despite notification-store failure, payment notice reconstruction from canonical evidence, and expired/revoked/foreign guest receipt denial. Chrome verified authenticated guest and staff readiness notices, kitchen receipt recovery and shared Clear, and recovery of a committed payment without reopening the sitting. Platform independently verified the Company Portal and tenant controls. The original two-principal probe compared the order lines, payment, closed sitting and table documents after restart and replay.

The approved sequence matches the roadmap, dated decision, guardrails, test strategy and local skill. Step 6 covers the remaining interfaces and independent functional and visual acceptance. Step 7 covers dedicated cross-application integration QA. Step 8 covers remaining payments with D05 retained. Step 9 covers production infrastructure and readiness. Step 10 covers offline and authorized Swiggy and Zomato work gated by official provider access, contracts, eligibility and documentation. Step 11 covers at least five days of final qualification, with pilot and commercial release gated separately. Continuous testing, durable checkpoints, transactional authorization, scoped ASVS Level 2 verification and human security review remain documented. [Roadmap and historical mapping](../ENGINEERING_ROADMAP.md) · [Owner decision](../DECISION_REGISTER.md) · [Engineering guardrails](../IMPLEMENTATION_GUARDRAILS.md) · [Test strategy](../TEST_STRATEGY.md)

D05 is active. D06 remains pending owner/accountant approval. QA-001 is open. The mandatory next workstream after a successful 4A verdict is separately authorized 4A-AUTH across Company Portal, Restaurant Admin, Staff Dashboard, Kitchen Dashboard and Customer QR Menu. It covers independent sessions and current API and Socket.IO authorization, logout, expiry, revocation, concurrent tabs and tenant isolation. The credential, remaining manual-QA, financial-read performance, deployment and recovery, physical-device and printer, human security review, pilot and commercial release gates remain open. [Pending work](STEP_4_PENDING_WORK.md) · [B2 release gates](B2_FINAL_PLATFORM_ACCEPTANCE_2026-12-03.md#production-readiness-requirements)

The 174 reviewed files and 51 protected files still match. The added files are this report and the independent probe. QA-001 and all later implementation work remain at their existing gates.

**PHASE 4A — INDEPENDENT REACCEPTANCE FAIL**
