'use strict';

const { randomUUID } = require('node:crypto');
const { FieldPath, FieldValue } = require('firebase-admin/firestore');
const { identifier } = require('./security');
const { HISTORY_INDEX_FIELD, historyMetadata, metadataMatches, historyIndexControl, historyIndexQuery } =
  require('./kitchen-history-index');

const MAX_BATCH = 200;

function verifyBoundary(tenant, size) {
  identifier(tenant);
  if (!Number.isInteger(size) || size < 1 || size > MAX_BATCH) throw new Error('Batch size must be 1 through 200');
}

function orderBatch(db, tenant, cursor, size) {
  const query = db.collection('orders').where('restaurantId', '==', tenant).orderBy(FieldPath.documentId());
  return (cursor ? query.startAfter(cursor) : query).limit(size);
}

function inspect(snapshot) {
  return snapshot.docs.map(doc => ({ doc, derived: historyMetadata(doc.data()) }))
    .filter(({ doc, derived }) => !metadataMatches(doc.get(HISTORY_INDEX_FIELD), derived));
}

async function inspectHistory(db, tenant, { after, size }) {
  verifyBoundary(tenant, size);
  const batch = await orderBatch(db, tenant, after, size).get();
  return { scanned: batch.size, inconsistent: inspect(batch).map(({ doc }) => doc.id),
    after: batch.size === size ? batch.docs.at(-1).id : null };
}

async function withdrawHistory(db, tenant) {
  identifier(tenant);
  await historyIndexControl(db, tenant).set({ tenant, epoch: randomUUID(), phase: 'withdrawn', after: null });
}

async function advanceHistory(db, tenant, size) {
  verifyBoundary(tenant, size);
  const control = historyIndexControl(db, tenant);
  return db.runTransaction(async tx => {
    const previous = (await tx.get(control)).data();
    const state = !previous || previous.phase === 'withdrawn'
      ? { tenant, epoch: randomUUID(), phase: 'backfill', after: null, scanned: 0, updated: 0, verified: 0 }
      : previous;
    if (state.tenant !== tenant) throw new Error('History control belongs to another tenant');
    if (state.phase === 'ready' || state.phase === 'blocked') return state;
    if (!['backfill', 'verify'].includes(state.phase)) throw new Error('Unknown History migration phase');

    const batch = await tx.get(orderBatch(db, tenant, state.after, size));
    const inconsistent = inspect(batch);
    const more = batch.size === size;
    const after = more ? batch.docs.at(-1).id : null;
    let next;
    if (state.phase === 'backfill') {
      for (const { doc, derived } of inconsistent) tx.update(doc.ref, { [HISTORY_INDEX_FIELD]: derived });
      next = { ...state, after, phase: more ? 'backfill' : 'verify',
        scanned: state.scanned + batch.size, updated: state.updated + inconsistent.length };
    } else {
      if (!more && !inconsistent.length) await tx.get(historyIndexQuery(db, tenant, 'history').limit(1));
      next = { ...state, after, verified: state.verified + batch.size,
        phase: inconsistent.length ? 'blocked' : more ? 'verify' : 'ready',
        ...(inconsistent.length && { inconsistent: inconsistent.map(({ doc }) => doc.id) }) };
    }
    tx.set(control, { ...next, checkedAt: FieldValue.serverTimestamp() });
    return next;
  });
}

module.exports = { inspectHistory, advanceHistory, withdrawHistory };
