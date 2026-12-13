'use strict';
// Accepted order subtotal only. No bill, tax, settlement or KDS transition policy.
const { randomUUID } = require('node:crypto');
const { fail, identifier, isIdentifier, digest, requireCapability } = require('./security');
const { notificationRecord } = require('./notificationEngine');
const { checkoutHeld } = require('./table-sessions');
const { orderInSitting } = require('./order-history');
function text(value, maximum, field) {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string' || value.length > maximum) fail(400, 'INVALID_INPUT', `Invalid ${field}`);
  return value.trim();
}
function money(value) {
  const match = /^(?:₹\s*)?(\d+)(?:\.(\d{1,2}))?$/.exec(String(value).trim());
  if (!match) fail(409, 'CATALOG_PRICE_INVALID', 'Ask staff to correct this menu price');
  const minor = Number(match[1]) * 100 + Number((match[2] || '').padEnd(2, '0'));
  if (!Number.isSafeInteger(minor)) fail(409, 'CATALOG_PRICE_INVALID', 'Menu price exceeds the supported amount');
  return minor;
}
function request(input, actor) {
  requireCapability(actor, 'order.create'); identifier(input.commandId); identifier(input.sessionId);
  if (input.restaurantId !== actor.restaurantId || actor.kind === 'guest' && input.sessionId !== actor.tableSessionId) fail(403, 'FORBIDDEN', 'Access denied');
  if (!Array.isArray(input.items) || input.items.length < 1 || input.items.length > 100) fail(400, 'INVALID_INPUT', 'An order requires 1–100 item lines');
  if (Number(input.pointsRedeemed || 0) !== 0 || Number(input.discountApplied || 0) !== 0) fail(403, 'FEATURE_DISABLED', 'Redemption is unavailable');
  const lines = input.items.map(item => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) fail(400, 'INVALID_INPUT', 'Invalid item');
    identifier(item.id);
    if (!Number.isSafeInteger(item.quantity) || item.quantity < 1 || item.quantity > 1000) fail(400, 'INVALID_INPUT', 'Quantity must be a whole number from 1 to 1000');
    for (const field of ['modifiers', 'addons', 'addOns', 'options', 'variant']) {
      if (item[field] !== undefined && item[field] !== null && item[field] !== '' && !(Array.isArray(item[field]) && item[field].length === 0)) fail(400, 'UNSUPPORTED_OPTIONS', 'This catalog has no supported priced options');
    }
    return { id: item.id, quantity: item.quantity, notes: text(item.notes, 500, 'notes') };
  }).sort((a, b) => a.id.localeCompare(b.id) || a.notes.localeCompare(b.notes) || a.quantity - b.quantity);
  const orderType = text(input.orderType, 40, 'order type') || 'dine-in';
  if (orderType !== 'dine-in') fail(400, 'UNSUPPORTED_ORDER_TYPE', 'This sitting supports dine-in orders');
  return { items: lines, orderType, name: text(input.name, 120, 'name'), phone: text(input.phone, 40, 'phone').replace(/\D/g, '') };
}
// Both directions of the durable command relationship must agree. A legacy
// display label or absent physical table field does not replace command proof.
function orderCommandMatches(order, orderId, receipt, receiptId, tenant, sessionId, session, tableId, actor) {
  return !!order && !!receipt && isIdentifier(orderId) && isIdentifier(receiptId) &&
    orderInSitting(order, tenant, sessionId, session, tableId) &&
    order.commandReceiptId === receiptId && receipt.operation === 'order' &&
    receipt.orderId === orderId && receipt.restaurantId === tenant && receipt.sessionId === sessionId &&
    typeof receipt.fingerprint === 'string' && /^[a-f0-9]{64}$/.test(receipt.fingerprint) &&
    isIdentifier(receipt.actorId) && order.createdBy?.userId === receipt.actorId &&
    ['guest', 'staff'].includes(order.createdBy?.kind) &&
    (!actor || (receipt.actorId === actor.userId && order.createdBy.kind === actor.kind));
}
function createOrdering({ db, sessions, security, resources, now = Date.now }) {
  async function create(input, actor) {
    const intent = request(input, actor);
    const key = digest(JSON.stringify(['order', actor.restaurantId, input.sessionId, actor.kind, actor.userId, input.commandId]));
    const receipt = db.collection('sessionCommands').doc(key);
    const ref = db.collection('orders').doc(); const timestamp = new Date(now()).toISOString();
    const fingerprint = digest(JSON.stringify(intent));
    return db.runTransaction(async tx => {
      const state = await sessions.activeInTransaction(tx, input.sessionId, actor.restaurantId);
      const fresh = await security.revalidate(tx, actor, state.session, state.table);
      requireCapability(fresh, 'order.create');
      await resources.serviceScope(fresh, { ...state.session, _id: input.sessionId }, ref => tx.get(ref));
      if (![state.session.tableName, state.table.tableName].includes(input.tableNumber)) fail(403, 'FORBIDDEN', 'Access denied');
      const previous = await tx.get(receipt);
      if (previous.exists) {
        if (previous.data().fingerprint !== fingerprint) fail(409, 'COMMAND_CONFLICT', 'This command was used for different order contents');
        const saved = previous.data();
        if (!isIdentifier(saved.orderId)) fail(409, 'ORDER_RECONCILIATION_REQUIRED', 'Order recovery requires staff review');
        const original = await tx.get(db.collection('orders').doc(saved.orderId));
        const order = original.data();
        if (!orderCommandMatches(order, original.id, saved, key, fresh.restaurantId, state.doc.id, state.session, state.tableDoc.id, fresh)) {
          fail(409, 'ORDER_RECONCILIATION_REQUIRED', 'Order recovery requires staff review');
        }
        return { id: original.id, order, replayed: true };
      }
      if (checkoutHeld(state.session, now())) fail(409, 'CHECKOUT_IN_PROGRESS', 'Checkout is in progress for this sitting');
      // New orders also update the sitting revision, serializing admissions on retry.
      await sessions.requireOrderCapacity(tx, state.doc.id, fresh.restaurantId);
      const menu = await Promise.all(intent.items.map(item => tx.get(db.collection('menuItems').doc(item.id))));
      let subtotalMinor = 0;
      const items = intent.items.map((item, index) => {
        const record = menu[index].data();
        if (!record || record.restaurantId !== actor.restaurantId) fail(403, 'FORBIDDEN', 'Menu item is unavailable');
        if (record.inStock !== true || record.disabled || record.deletedAt) fail(409, 'ITEM_UNAVAILABLE', 'An item is unavailable; review the menu');
        if (typeof record.name !== 'string' || !record.name.trim()) fail(409, 'CATALOG_ITEM_INVALID', 'Ask staff to correct this menu item');
        const unitPriceMinor = money(record.price); const lineAmountMinor = unitPriceMinor * item.quantity;
        subtotalMinor += lineAmountMinor;
        if (!Number.isSafeInteger(lineAmountMinor) || !Number.isSafeInteger(subtotalMinor)) fail(400, 'AMOUNT_TOO_LARGE', 'Order amount exceeds the supported range');
        return { id: item.id, lineId: `${ref.id}:${index}`, name: record.name, quantity: item.quantity,
          price: unitPriceMinor / 100, unitPriceMinor, lineAmountMinor, lineAmount: lineAmountMinor / 100,
          notes: item.notes, isVeg: record.isVeg === true, category: typeof record.category === 'string' ? record.category : '',
          imageUrl: typeof record.imageUrl === 'string' ? record.imageUrl : '' };
      });
      const order = { schemaVersion: 2, restaurantId: fresh.restaurantId, sessionId: input.sessionId,
        tableDocId: state.session.tableDocId, tableNumber: state.session.tableName,
        orderNumber: `Ord-${1000 + parseInt(digest(ref.id).slice(0, 6), 16) % 9000}`,
        items, subtotalMinor, totalAmount: subtotalMinor / 100, currency: 'INR', orderType: intent.orderType,
        customerName: intent.name, customerPhone: intent.phone, status: 'New', prepTime: 0, readyItemNames: [],
        pointsRedeemed: 0, discountApplied: 0, pointsEarned: 0, pointsEarnedRuleSnapshot: null,
        pointsExpireAt: null, pointsRedeemedFromThis: 0, pointsRedeemedBreakdown: [], receivedAt: timestamp,
        createdBy: { kind: fresh.kind, userId: fresh.userId }, source: fresh.kind === 'guest' ? 'qr' : 'staff',
        commandReceiptId: key };
      tx.create(ref, order);
      tx.create(receipt, { operation: 'order', restaurantId: fresh.restaurantId, sessionId: input.sessionId,
        actorId: fresh.userId, fingerprint, orderId: ref.id, createdAt: timestamp });
      tx.update(state.doc.ref, { lastOrderAt: timestamp, lastActivityAt: timestamp, revision: (state.session.revision || 0) + 1 });
      tx.create(db.collection('securityAudit').doc(`order-${ref.id}`), { event: 'order_created', restaurantId: fresh.restaurantId,
        tableSessionId: input.sessionId, orderId: ref.id, actorId: fresh.userId, commandReceiptId: key, createdAt: new Date(now()) });
      tx.create(db.collection('notifications').doc(`order-${ref.id}`), notificationRecord(fresh.restaurantId, {
        type: 'new_order', title: 'New order received', message: `Table ${order.tableNumber} • ${items.length} item(s) • ₹${order.totalAmount}`,
        link: 'Order Management', meta: { orderId: ref.id, orderNumber: order.orderNumber },
      }, timestamp));
      tx.create(db.collection('orderOutbox').doc(ref.id), { restaurantId: fresh.restaurantId, orderId: ref.id,
        createdAt: timestamp, sent: false, attempts: 0, dueAt: 0, leaseUntil: 0 });
      return { id: ref.id, order, replayed: false };
    });
  }
  async function dispatch(id, emit) {
    const ref = db.collection('orderOutbox').doc(identifier(id)); const lease = randomUUID();
    const claimed = await db.runTransaction(async tx => {
      const doc = await tx.get(ref); const row = doc.data();
      if (!row || row.sent || row.reconciliationRequired || row.leaseUntil > now() || row.dueAt > now()) return null;
      const order = (await tx.get(db.collection('orders').doc(id))).data();
      const read = async (name, key) => isIdentifier(key) ? (await tx.get(db.collection(name).doc(key))).data() : undefined;
      const sitting = await read('tableSessions', order?.sessionId);
      const table = await read('tables', sitting?.tableDocId);
      const receipt = await read('sessionCommands', order?.commandReceiptId);
      const notice = await tx.get(db.collection('notifications').doc(`order-${id}`));
      if (row.orderId !== id || !isIdentifier(row.restaurantId) || table?.restaurantId !== row.restaurantId ||
          !orderCommandMatches(order, id, receipt, order?.commandReceiptId, row.restaurantId, order?.sessionId, sitting, sitting?.tableDocId)) {
        tx.update(ref, { reconciliationRequired: true, reconciliationReason: 'order_command_inconsistent', leaseUntil: 0, dueAt: Number.MAX_SAFE_INTEGER });
        return null;
      }
      tx.update(ref, { lease, leaseUntil: now() + 30000, attempts: row.attempts + 1 });
      const notification = notice.data();
      return { id, order, notification: notification?.restaurantId === row.restaurantId && notification.meta?.orderId === id && !notification.deletedAt ? { ...notification, id: notice.id } : null };
    });
    if (!claimed) return false;
    let sent = false;
    try {
      await emit(claimed);
      sent = true;
    } catch { /* Durable intent remains pending; HTTP success describes the committed order. */ }
    await db.runTransaction(async tx => {
      const doc = await tx.get(ref); const row = doc.data();
      if (row?.lease !== lease) return;
      tx.update(ref, { sent, leaseUntil: 0, dueAt: sent ? 0 : now() + Math.min(60000, 1000 * 2 ** Math.min(row.attempts, 6)) });
    });
    return sent;
  }
  async function drain(emit) {
    const pending = await db.collection('orderOutbox').where('sent', '==', false).get();
    for (const doc of pending.docs) await dispatch(doc.id, emit);
  }
  return { create, dispatch, drain };
}
module.exports = { createOrdering, money };
