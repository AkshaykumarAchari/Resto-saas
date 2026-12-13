'use strict';

const { isIdentifier } = require('./security');

// A legacy order may have just one stable reference. When it has both,
// the sitting must corroborate the table. Display labels are never evidence.
function physicalTableOfOrder(order, restaurantId, sitting) {
  if (order.restaurantId !== restaurantId) return null;
  if (order.sessionId == null) return order.tableDocId ?? null;
  if (typeof order.sessionId !== 'string' || !order.sessionId || !sitting || sitting.restaurantId !== restaurantId ||
      (order.tableDocId !== undefined && order.tableDocId !== sitting.tableDocId)) return null;
  return sitting.tableDocId ?? null;
}

function assignedOrderVisible(order, restaurantId, tableIds, sitting) {
  return tableIds.has(physicalTableOfOrder(order, restaurantId, sitting));
}

function orderInSitting(order, restaurantId, sittingId, sitting, tableId) {
  return typeof tableId === 'string' && tableId.length > 0 && order.sessionId === sittingId &&
    physicalTableOfOrder(order, restaurantId, sitting) === tableId;
}

const billStatuses = ['New', 'In-Progress', 'Ready'];

function preparationStatus(order) {
  if (order.status === 'Paid') {
    return order.financialStatus === 'Paid' && isIdentifier(order.paymentId) && order.paidAt &&
      billStatuses.includes(order.preparationStatus) ? order.preparationStatus : null;
  }
  return billStatuses.includes(order.status) && order.financialStatus == null && order.paymentId == null &&
    order.paidAt == null && order.preparationStatus == null ? order.status : null;
}
function billRowKind(order, restaurantId, sessionId, sitting, tableId) {
  if (!orderInSitting(order, restaurantId, sessionId, sitting, tableId)) return 'invalid';
  // These fields are written by settlement. An incomplete combination is evidence for review.
  if (order.paidAt != null || order.paymentId != null || order.financialStatus != null ||
      order.preparationStatus != null || sitting.paidAt != null || sitting.paymentId != null) return 'invalid';
  if (billStatuses.includes(order.status)) return 'order';
  // Redemption rows record adjustments already reflected in the external bill.
  // Preserve their history and never settle them as food orders.
  if (order.status === 'Redeemed' && order.totalAmount === 0 && Array.isArray(order.items) && !order.items.length &&
      Number.isFinite(order.discountApplied) && order.discountApplied >= 0 &&
      Number.isSafeInteger(order.pointsRedeemed) && order.pointsRedeemed >= 0) return 'adjustment';
  return 'invalid';
}

const HISTORY_LIMIT = 150;

// Firestore permits at most 30 alternatives in an IN filter.
function* scopedQueries(collection, field, ids) {
  const values = [...ids];
  for (let start = 0; start < values.length; start += 30) {
    yield collection.where(field, 'in', values.slice(start, start + 30));
  }
}

async function historyDocuments(db, tx, principal, scope, kitchenView) {
  const tenant = principal.restaurantId;
  const history = db.collection('orders').where('restaurantId', '==', tenant);
  if (!scope) {
    const snapshot = await tx.get(history.limit(HISTORY_LIMIT));
    if (!kitchenView || !principal.capabilities.includes('kitchen.update')) return snapshot.docs;
    const work = await tx.get(history.where('preparationStatus', 'in', ['New', 'In-Progress']));
    const ready = await tx.get(history.where('kitchen.clearedAt', '==', null));
    const cleared = await tx.get(history.where('kitchen.clearedAt', '>', '').orderBy('kitchen.clearedAt', 'desc').limit(HISTORY_LIMIT));
    return [...new Map([...snapshot.docs, ...work.docs, ...ready.docs, ...cleared.docs].map(doc => [doc.id, doc])).values()];
  }
  const sessions = new Map();
  const parents = db.collection('tableSessions').where('restaurantId', '==', tenant);
  for (const query of scopedQueries(parents, 'tableDocId', scope.ids)) {
    for (const doc of (await tx.get(query)).docs) sessions.set(doc.id, doc.data());
  }

  // Collect each stream's first visible page in Firestore document ID order.
  // Invalid legacy rows and orders from other tables cannot consume a slot.
  const visible = new Map();
  for (const query of [...scopedQueries(history, 'tableDocId', scope.ids), ...scopedQueries(history, 'sessionId', sessions.keys())]) {
    const page = query.orderBy(require('firebase-admin/firestore').FieldPath.documentId()).limit(HISTORY_LIMIT);
    let next = page;
    let accepted = 0;
    while (accepted < HISTORY_LIMIT) {
      const rows = await tx.get(next);
      for (const doc of rows.docs) {
        const order = doc.data();
        if (assignedOrderVisible(order, tenant, scope.ids, sessions.get(order.sessionId))) {
          visible.set(doc.id, doc);
          if (++accepted === HISTORY_LIMIT) break;
        }
      }
      if (rows.size < HISTORY_LIMIT) break;
      next = page.startAfter(rows.docs.at(-1));
    }
  }
  return [...visible.values()].sort((a, b) => Buffer.compare(Buffer.from(a.id), Buffer.from(b.id))).slice(0, HISTORY_LIMIT);
}

module.exports = { billStatuses, preparationStatus, billRowKind, physicalTableOfOrder, orderInSitting, assignedOrderVisible, historyDocuments };
