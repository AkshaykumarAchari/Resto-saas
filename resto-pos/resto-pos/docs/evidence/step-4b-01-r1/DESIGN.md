# Step 4B-01-R1 design before implementation

## Root cause and alternatives

The compatibility reader must discover the sort keys of every tenant order on a cold generation. Its optional per-instance cache saves warm reads but does not solve archive-sized startup or another instance's continuation. History and active consume the same admission counters. The observed 10,015 order reads for 15 rows and 96.6 seconds motivate H08 and H09.

| Approach | Decision |
| --- | --- |
| Add metadata to authoritative orders | Use one derived, versioned sort key and indexed view memberships. No order hydration or second order store is needed on a normal page. Each affected write retains its existing authority and transaction. Backfill costs one additive write per changed historical order and two verification passes, including the repair pass. |
| Separate projection | Adds a document and reconciliation for every order, an extra read to hydrate current detail and another failure boundary. It would also require separate approval. |
| Index existing receivedAt or share the scan cache | Existing mixed field types, missing values and UTC normalization cannot preserve a complete chronological traversal via raw field ordering. Shared cache intrinsically retains cold archive work. Keep the established reader for compatibility and rollback. |

## Writer and authority trace

Active QR and Staff ordering share the checkout-fenced ordering.create transaction. Its command receipt, outbox, audit and sitting writes stay in the same transaction. The exported table-sessions recordOrder compatibility writer and the dormant loyalty/promo adjustments and legacy redemption order paths retain their fields and receive the same derived metadata. Client input cannot supply the sort key. No supported order import or receivedAt amendment route was found. Firestore rules refuse direct client writes. Any external administrative import or unsupported old writer must be excluded after deployment or must enter with reader readiness withdrawn and be reverified before reactivation.

Preparation commands can change membership of the generic History view when status becomes Ready or a malformed historical row is cleared. Recompute the derived field in the existing preparation transaction only when the resulting metadata differs. Valid settlement preserves membership because its precondition admits an unpaid New, In-Progress or Ready, and its atomic Paid record retains that exact preparation status. Clearing, rewards consumption, and loyalty source updates do not change receivedAt or type. Do not edit the settlement writer. Review both validated and ambiguous historical records through the same preparation status function as the accepted reader.

## Indexed traversal and readiness

One tenant-bound composite index uses the view facet array, descending sort key and ascending document ID. The key encodes accepted valid seconds and nanoseconds as fixed-width digits with a distinct Unknown marker. Metadata does not amend receivedAt, statuses, receipts or payment data. Page size and byte budget stay the same. Current assignments are resolved against authoritative physical sitting references before any row is returned, with a bounded candidate allowance for sparse assignment scope. The cursor remains encrypted and scope-bound. Each indexed cursor carries a marker epoch, exact Firestore readTime and last consumed index key. Old compatibility cursors continue their old generation. An indexed cursor whose epoch has been withdrawn is restarted. No local sort cache is required.

Use an operator-only marker document in the existing platformControl collection to support both managed and unmanaged tenants. Repair and verify independently traverse all tenant orders in document ID order. Each bounded transactional batch reads current rows, applies only derived metadata in repair, and advances its checkpoint in the same commit. The verify pass refuses inconsistent metadata and probes the actual query before ready. A repass can be started after correcting a source fault. Document creations behind the checkpoint are covered by the authoritative writer fence. All new writers must be live before scanning, and an older writer or an out-of-band import invalidates the readiness guarantee. This is a rollout condition, not an inferred guarantee from the existence of an index. The executable migration is confined to the dedicated local demo project and port. No automated or production migration is introduced.

## Live capacity

Keep independent admission for live reads. Use a dedicated bounded History pool, with session and tenant concurrency, rate limits for repeated use, immediate overload feedback, and queued-work avoidance. Propagate client closure, cooperatively stop between SDK reads, and retain capacity accounting until an in-flight SDK request settles. Locally reserve execution slots for live requests. Measure shared datastore effects rather than treating separate application counters as complete production isolation.

## Baselines and limits

The 910-entry accepted candidate and 51 protected references passed intake. The existing 26 KDS and 33 product classifications, including payment semantics, active board, Ready continuation, KOT, existing time display rules, presence and current authority, remain binding. Keep the original 4B-01 manifests and evidence. The emulator verifies query semantics, Firestore transaction readTime, and cost at the returned-document level. Hosted composite-index use and billed operations require separate approved qualification. [Firestore emulator limits](https://firebase.google.com/docs/emulator-suite/connect_firestore#how_the_cloud_firestore_emulator_differs_from_production) [Firestore data types](https://firebase.google.com/docs/firestore/manage-data/data-types)
