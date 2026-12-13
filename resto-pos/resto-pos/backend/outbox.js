'use strict';

// A document cursor visits old pending rows even when scheduling fields are
// absent. Retained review rows and leased work must not monopolize the head.
function createOutboxDrain(db, collection, dispatch, now, shouldSkip = row =>
  row.reconciliationRequired || row.dueAt > now() || row.leaseUntil > now()) {
  let cursor;
  return async function drain(emit) {
    const pending = db.collection(collection).where('sent', '==', false);
    const pageSize = 50;
    const page = await (cursor ? pending.startAfter(cursor) : pending).limit(pageSize).get();
    let firstError;
    for (const doc of page.docs) {
      const row = doc.data();
      if (shouldSkip(row)) continue;
      try { await dispatch(doc.id, emit); }
      catch (error) { firstError ??= error; }
    }
    cursor = page.docs.length === pageSize ? page.docs.at(-1) : undefined;
    if (firstError) throw firstError;
  };
}

module.exports = { createOutboxDrain };
