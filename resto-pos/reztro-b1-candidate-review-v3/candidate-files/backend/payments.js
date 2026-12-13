'use strict';

const { randomUUID } = require('node:crypto');
const { fail, identifier, isIdentifier, digest, requireCapability } = require('./security');
const { notificationRecord } = require('./notificationEngine');
const { createOutboxDrain } = require('./outbox');
const { checkoutHeld, MAX_SITTING_ORDERS } = require('./table-sessions');

const { billRowKind, orderInSitting } = require('./order-history');
const recovery = { paymentRecovery: true };
const checkoutHoldMs = 2 * 60 * 1000;
const hash = value => digest(JSON.stringify(value));
const capacityReviewReason = 'sitting_order_capacity_exceeded';

function ownedBillingConfig(snapshot) {
  const config = snapshot.data() ?? {};
  if (config.restaurantId !== undefined && config.restaurantId !== snapshot.id) fail(403, 'FORBIDDEN', 'Access denied');
  return config;
}

function amountInPaise(amount) {
  if (typeof amount !== 'number') return null;
  const minor = Math.round(amount * 100);
  return Number.isSafeInteger(minor) && minor >= 0 && minor / 100 === amount ? minor : null;
}

function billVersion(state, orders) {
  return hash([state.session.revision || 0, state.session.tableDocId, state.table.tableName,
    orders.map(doc => {
      const order = doc.data();
      return [doc.id, order.orderNumber, order.tableDocId, order.subtotalMinor, order.totalAmount, order.currency,
        order.orderType, order.discountApplied, order.pointsRedeemed, ...(order.status === 'Redeemed' ? [order.consumed === true] : []),
        Array.isArray(order.items) ? order.items.map(item => [
          item?.id, item?.lineId, item?.name, item?.quantity, item?.price, item?.unitPriceMinor, item?.lineAmountMinor, item?.lineAmount, item?.notes,
        ]) : null];
    }).sort((a, b) => a[0].localeCompare(b[0]))]);
}

function validPaymentOrderIds(ids) {
  return Array.isArray(ids) && ids.length > 0 && ids.length <= MAX_SITTING_ORDERS &&
    Array.from(ids).every(isIdentifier) && new Set(ids).size === ids.length;
}

const sittingPaymentId = (tenant, sessionId) => `sitting-${hash([tenant, sessionId])}`;

// The reader must return records from one snapshot. Only the canonical document
// and the complete bounded sitting membership can prove a settlement.
// Both readers must share a transaction snapshot; display labels never prove identity.
async function validateCommittedPayment(tenant, sessionId, session, read, readRows) {
  const id = sittingPaymentId(tenant, sessionId);
  const payment = await read('payments', id);
  if (payment === undefined) return { state: 'missing' };
  const inconsistent = { state: 'inconsistent' };
  if (!payment || session?.restaurantId !== tenant || session.status !== 'closed' || session.paymentId !== id ||
      !isIdentifier(session.tableDocId) || payment.paymentId !== id || payment.restaurantId !== tenant ||
      payment.sessionId !== sessionId || payment.verification !== 'staff_verified_external_full_bill' ||
      typeof payment.paidAt !== 'string' || !Number.isFinite(Date.parse(payment.paidAt)) || session.paidAt !== payment.paidAt ||
      !['Cash', 'UPI'].includes(payment.method) || !Number.isSafeInteger(payment.amountMinor) || payment.amountMinor < 0 ||
      (Object.hasOwn(payment, 'amount') && amountInPaise(payment.amount) !== payment.amountMinor) ||
      (Object.hasOwn(payment, 'paymentMode') && payment.paymentMode !== payment.method) ||
      (Object.hasOwn(payment, 'tableDocId') && payment.tableDocId !== session.tableDocId) ||
      !validPaymentOrderIds(payment.orderIds)) return inconsistent;
  const table = await read('tables', session.tableDocId);
  if (table?.restaurantId !== tenant) return inconsistent;
  const rows = await readRows(tenant, sessionId);
  if (!Array.isArray(rows) || rows.length > MAX_SITTING_ORDERS) return inconsistent;
  const paid = new Map();
  const seen = new Set();
  for (const { id: orderId, order } of rows) {
    if (!isIdentifier(orderId) || seen.has(orderId) || !order || !orderInSitting(order, tenant, sessionId, session, session.tableDocId)) return inconsistent;
    seen.add(orderId);
    // Settlement never changes valid historical redemption/adjustment rows.
    // Classify them with the pre-settlement parent fields, without changing storage.
    if (billRowKind(order, tenant, sessionId, { ...session, paidAt: null, paymentId: null }, session.tableDocId) === 'adjustment') continue;
    if (order.paymentId !== id || order.financialStatus !== 'Paid' ||
        (Object.hasOwn(order, 'status') && !['Paid', 'Completed'].includes(order.status)) ||
        (Object.hasOwn(order, 'paidAt') && order.paidAt !== payment.paidAt)) return inconsistent;
    paid.set(orderId, order);
  }
  if (paid.size !== payment.orderIds.length || !payment.orderIds.every(orderId => paid.has(orderId))) return inconsistent;
  return { state: 'committed', payment, orders: payment.orderIds.map(orderId => paid.get(orderId)) };
}

// Same tenant/sitting query and sentinel as the existing settlement admission.
// At most 121 documents, including historical adjustments; no new index or schema.
async function readSittingPaymentRows(db, read, tenant, sessionId) {
  const query = db.collection('orders').where('restaurantId', '==', tenant)
    .where('sessionId', '==', sessionId).limit(MAX_SITTING_ORDERS + 1);
  return (await read(query)).docs.map(doc => ({ id: doc.id, order: doc.data() }));
}

function committedPaymentInTransaction(db, tx, tenant, sessionId, session) {
  const read = ref => tx.get(ref);
  return validateCommittedPayment(tenant, sessionId, session,
    async (collection, id) => (await read(db.collection(collection).doc(id))).data(),
    (tenant, sid) => readSittingPaymentRows(db, read, tenant, sid));
}

function matchesCommittedResult(cached, payment) {
  return cached?.ok === true && cached.sessionId === payment.sessionId && cached.paymentId === payment.paymentId &&
    cached.paidAt === payment.paidAt && cached.method === payment.method && amountInPaise(cached.amount) === payment.amountMinor &&
    validPaymentOrderIds(cached.orderIds) && hash([...cached.orderIds].sort()) === hash([...payment.orderIds].sort());
}

function paymentPublication(proof, session) {
  const p = proof.payment;
  const result = { ok: true, paymentId: p.paymentId, sessionId: p.sessionId, tableNumber: p.tableNumber ?? session.tableName ?? '',
    orderIds: p.orderIds, orderNumber: p.orderNumber ?? proof.orders[0].orderNumber ?? '', method: p.method,
    amount: p.amountMinor / 100, paidAt: p.paidAt };
  const notice = notificationRecord(p.restaurantId, { type: 'cash_payment', title: 'Payment received',
    message: `Table ${result.tableNumber} • Order ${result.orderNumber} paid`, link: 'Order Management',
    meta: { orderIds: p.orderIds, method: p.method } }, p.paidAt);
  return { result, notice };
}

function samePaymentNotice(existing, notice) {
  return existing.restaurantId === notice.restaurantId && existing.type === notice.type && existing.title === notice.title &&
    existing.message === notice.message && existing.link === notice.link && existing.createdAt === notice.createdAt &&
    existing.meta?.method === notice.meta.method && validPaymentOrderIds(existing.meta?.orderIds) &&
    hash([...existing.meta.orderIds].sort()) === hash([...notice.meta.orderIds].sort());
}

// A queued recipient can observe a later snapshot than the publishing worker.
async function currentPaymentNotice(tenant, id, existing, read, readRows) {
  const payment = await read('payments', id);
  const sid = payment?.sessionId;
  if (!isIdentifier(sid) || sittingPaymentId(tenant, sid) !== id) return null;
  const session = await read('tableSessions', sid);
  const proof = await validateCommittedPayment(tenant, sid, session, (name, key) => name === 'payments' ? payment : read(name, key), readRows);
  if (proof.state !== 'committed') return null;
  const { notice } = paymentPublication(proof, session);
  return !existing.deletedAt && samePaymentNotice(existing, notice) ? { ...notice, read: existing.read === true, id } : null;
}

function settlementHold(session, intent, actorId, time) {
  const stored = session.checkoutHold;
  const id = intent.holdId ?? intent.upiVerificationId;
  if (!stored && id === undefined) return null; // Direct, independently attested staff settlement.
  if (checkoutHeld(session, time) && stored.actorId !== actorId) {
    fail(409, 'CHECKOUT_IN_PROGRESS', 'Another staff member is reviewing this bill');
  }
  if (!checkoutHeld(session, time) || stored.id !== id ||
      (intent.upiVerificationId !== undefined && (!stored.upi || stored.id !== intent.upiVerificationId))) {
    fail(409, 'CHECKOUT_CHANGED', 'Reopen checkout and verify the full bill and funds received');
  }
  return stored;
}

function settlementIntent(input = {}) {
  if (!Array.isArray(input.orderIds) || input.orderIds.length < 1 || input.orderIds.length > MAX_SITTING_ORDERS) {
    fail(400, 'INVALID_INPUT', `Settlement requires 1–${MAX_SITTING_ORDERS} order references`);
  }
  const orderIds = input.orderIds.map(identifier).sort();
  if (new Set(orderIds).size !== orderIds.length) fail(400, 'INVALID_INPUT', 'Order references must be unique');
  const method = new Map([['cash', 'Cash'], ['upi', 'UPI']]).get(typeof input.method === 'string' ? input.method.trim().toLowerCase() : '');
  const amountMinor = amountInPaise(input.amount);
  if (!method || amountMinor === null || input.verifiedFullBill !== true || Number(input.discountPercent || 0) !== 0 ||
      (input.paymentMode && String(input.paymentMode).trim().toLowerCase() !== method.toLowerCase())) {
    fail(400, 'INVALID_SETTLEMENT', 'Confirm the full amount verified on the external bill using Cash or UPI');
  }
  return { orderIds, method, amountMinor, ...(input.sessionId === undefined ? {} : { sessionId: identifier(input.sessionId) }),
    ...(input.holdId === undefined ? {} : { holdId: identifier(input.holdId) }),
    ...(input.upiVerificationId === undefined ? {} : { upiVerificationId: identifier(input.upiVerificationId) }) };
}

function createPayments({ db, sessions, security, resources, now = Date.now }) {
  const commandRef = (actor, commandId) => db.collection('paymentCommands')
    .doc(hash([actor.restaurantId, actor.userId, identifier(commandId)]));
  const paymentRef = (tenant, sitting) => db.collection('payments').doc(sittingPaymentId(tenant, sitting));
  const outboxRef = id => db.collection('paymentOutbox').doc(identifier(id));
  async function authority(tx, actor, options) {
    const fresh = await security.revalidate(tx, actor, undefined, undefined, options);
    if (fresh.kind !== 'staff' || fresh.userId !== actor.userId || fresh.restaurantId !== actor.restaurantId) fail(403, 'FORBIDDEN', 'Access denied');
    requireCapability(fresh, 'payment.settle');
    return fresh;
  }
  async function committed(tx, actor, command, fingerprint, requestedSession) {
    const previous = (await tx.get(command)).data();
    if (!previous) return null;
    if (fingerprint && previous.fingerprint !== fingerprint) fail(409, 'COMMAND_CONFLICT', 'This identity was used for a different settlement');
    const tenant = actor.restaurantId, cached = previous.result, sid = cached?.sessionId;
    if (previous.restaurantId !== tenant || previous.actorId !== actor.userId || previous.scope?.restaurantId !== tenant ||
        !isIdentifier(sid) || (requestedSession !== undefined && requestedSession !== sid)) fail(403, 'FORBIDDEN', 'Access denied');
    const read = ref => tx.get(ref);
    const session = await resources.owned('tableSessions', sid, actor, read);
    await resources.serviceScope(actor, session, read);
    if (previous.scope.tableDocId !== session.tableDocId) fail(403, 'FORBIDDEN', 'Access denied');
    const proof = await committedPaymentInTransaction(db, tx, tenant, sid, session);
    if (proof.state === 'committed') {
      const p = proof.payment;
      const canonicalFingerprint = hash([[...p.orderIds].sort(), p.method, p.amountMinor]);
      if (previous.fingerprint === canonicalFingerprint && matchesCommittedResult(cached, p)) {
        return { ok: true, paymentId: p.paymentId, sessionId: sid, tableNumber: p.tableNumber ?? session.tableName,
          orderIds: p.orderIds, orderNumber: p.orderNumber ?? '', method: p.method, amount: p.amountMinor / 100,
          paidAt: p.paidAt, replayed: true };
      }
    }
    if (fingerprint) return flagBill(tx, sid, tenant, 'historical_payment_or_order_state');
    fail(409, 'PAYMENT_RECONCILIATION_REQUIRED', 'Historical financial records require review');
  }
  async function recover(actor, commandId) {
    const command = commandRef(actor, commandId);
    return db.runTransaction(async tx => {
      const fresh = await authority(tx, actor, recovery);
      const result = await committed(tx, fresh, command);
      if (!result) fail(404, 'PAYMENT_NOT_FOUND', 'No committed settlement for this command');
      return result;
    }, { readOnly: true });
  }
  async function recoverGuest(actor, sessionId, requestedTableId) {
    identifier(sessionId);
    return db.runTransaction(async tx => {
      const fresh = await security.revalidateGuestReceipt(tx, actor, sessionId);
      requireCapability(fresh, 'bill.read');
      if (requestedTableId !== undefined && requestedTableId !== fresh.tableDocId) fail(403, 'FORBIDDEN', 'Access denied');
      if (fresh.tableSessionStatus !== 'closed') return { ok: true, receipt: null };
      const session = (await tx.get(db.collection('tableSessions').doc(sessionId))).data();
      if (session?.tableDocId !== fresh.tableDocId) return { ok: true, receipt: null };
      const proof = await committedPaymentInTransaction(db, tx, fresh.restaurantId, sessionId, session);
      return { ok: true, receipt: proof.state === 'committed' ? { paidAt: proof.payment.paidAt } : null };
    }, { readOnly: true });
  }
  async function hasPreviousPayment(tx, orderIds) {
    for (let index = 0; index < orderIds.length; index += 30) {
      const matching = await tx.get(db.collection('payments').where('orderIds', 'array-contains-any', orderIds.slice(index, index + 30)).limit(1));
      if (!matching.empty) return true;
    }
    return false;
  }
  async function payee(tx, restaurantId) {
    const config = ownedBillingConfig(await tx.get(db.collection('billingConfig').doc(restaurantId)));
    const header = config?.header;
    const id = typeof header?.upiId === 'string' ? header.upiId.trim() : '';
    if (!/^[a-z0-9][a-z0-9._-]{0,127}@[a-z0-9][a-z0-9.-]{0,63}$/i.test(id)) return null;
    const name = typeof header.storeName === 'string' && header.storeName.trim() ? header.storeName.trim().slice(0, 120) : 'Food Order';
    return { id, name, version: hash([id, name, config.updatedAt]) };
  }
  async function inspectBill(tx, sessionId, session, tableId) {
    const tenant = session.restaurantId;
    if (session.paymentId != null || session.paidAt != null) return { reason: 'historical_payment_or_order_state' };
    const previous = await tx.get(db.collection('payments').where('restaurantId', '==', tenant)
      .where('sessionId', '==', sessionId).limit(1));
    if (!previous.empty) return { reason: 'historical_payment_or_order_state' };
    const rows = (await sessions.ordersInTransaction(tx, sessionId, tenant, MAX_SITTING_ORDERS + 1)).docs;
    if (rows.length > MAX_SITTING_ORDERS) return { reason: capacityReviewReason };
    const orders = [];
    for (const doc of rows) {
      const kind = billRowKind(doc.data(), tenant, sessionId, session, tableId);
      if (kind === 'invalid') return { reason: 'historical_payment_or_order_state' };
      if (kind === 'order') orders.push(doc);
    }
    const orderIds = orders.map(doc => doc.id);
    if (await hasPreviousPayment(tx, rows.map(doc => doc.id))) return { reason: 'historical_payment_or_order_state' };
    return { rows, orders, orderIds };
  }
  function flagBill(tx, sessionId, restaurantId, reason) {
    const reviewId = hash([restaurantId, sessionId, reason]);
    tx.set(db.collection('paymentReviews').doc(reviewId), { restaurantId, sessionId, reason, orderIds: [],
      ...(reason === capacityReviewReason ? { supportedLimit: MAX_SITTING_ORDERS, minimumOrderCount: MAX_SITTING_ORDERS + 1 } : {}),
      lastObservedAt: new Date(now()).toISOString(), state: 'review_required' }, { merge: true });
    return { reviewId };
  }
  async function existingSettlement(tx, sessionId, session) {
    const proof = await committedPaymentInTransaction(db, tx, session.restaurantId, sessionId, session);
    if (proof.state === 'missing') return null;
    if (proof.state === 'committed') {
      fail(409, 'ALREADY_SETTLED', 'This sitting already has a settlement');
    }
    return flagBill(tx, sessionId, session.restaurantId, 'historical_payment_or_order_state');
  }
  function requireReview(outcome) {
    if (outcome.reviewId) fail(409, 'PAYMENT_RECONCILIATION_REQUIRED', `Historical financial records require review (${outcome.reviewId})`);
    return outcome;
  }
  async function checkout(actor, { sessionId, action, holdId, amount, verifiedFullBill } = {}) {
    identifier(sessionId);
    if (!['hold', 'release', 'verify-upi'].includes(action)) fail(400, 'INVALID_INPUT', 'Choose a checkout action');
    if (holdId !== undefined) identifier(holdId);
    const newHoldId = action === 'hold' ? randomUUID() : null;
    const amountMinor = action === 'verify-upi' ? amountInPaise(amount) : null;
    if (action === 'verify-upi' && (!amountMinor || verifiedFullBill !== true || !holdId)) {
      fail(400, 'INVALID_SETTLEMENT', 'Confirm a positive full amount from the restaurant’s external bill');
    }
    const outcome = await db.runTransaction(async tx => {
      const fresh = await authority(tx, actor);
      const state = await sessions.activeInTransaction(tx, sessionId, fresh.restaurantId);
      await resources.serviceScope(fresh, state.session, ref => tx.get(ref));
      const held = checkoutHeld(state.session, now());
      const hold = held ? state.session.checkoutHold : null;
      if (hold && hold.actorId !== fresh.userId) fail(409, 'CHECKOUT_IN_PROGRESS', 'Another staff member is reviewing this bill');
      if (action === 'release') {
        if (hold && (holdId === undefined || holdId !== hold.id)) fail(409, 'CHECKOUT_CHANGED', 'Refresh the current checkout');
        if (hold) tx.update(state.doc.ref, { checkoutHold: null });
        return { ok: true };
      }
      const existing = await existingSettlement(tx, sessionId, state.session);
      if (existing) return existing;
      const bill = await inspectBill(tx, sessionId, state.session, state.tableDoc.id);
      if (bill.reason) return flagBill(tx, sessionId, fresh.restaurantId, bill.reason);
      const { rows, orderIds } = bill;
      if (!orderIds.length) fail(409, 'BILL_CAPACITY', 'This bill is outside the supported settlement size');
      const version = billVersion(state, rows);
      if (action === 'verify-upi') {
        if (!hold || hold.id !== holdId) fail(409, 'CHECKOUT_CHANGED', 'Open a current checkout before verifying the UPI amount');
        if (hold.billVersion !== version) fail(409, 'BILL_CHANGED', 'Reopen checkout and verify the current external bill');
        const merchant = await payee(tx, fresh.restaurantId);
        if (!merchant) fail(409, 'UPI_UNAVAILABLE', 'The restaurant needs a valid UPI ID in billing settings');
        if (!checkoutHeld(state.session, now())) fail(409, 'CHECKOUT_CHANGED', 'Open a current checkout before verifying the UPI amount');
        if (hold.upi && (hold.upi.amountMinor !== amountMinor || hold.upi.payeeVersion !== merchant.version)) {
          fail(409, 'UPI_AMOUNT_LOCKED', 'Cancel and reopen checkout before changing the verified UPI amount');
        }
        if (!hold.upi) tx.update(state.doc.ref, { 'checkoutHold.upi': { amountMinor, payeeVersion: merchant.version } });
        return { ok: true, amountMinor, holdId, expiresAt: hold.expiresAt };
      }
      if (hold?.id && hold.billVersion === version) {
        return { ok: true, orderIds, holdId: hold.id, expiresAt: hold.expiresAt, amountMinor: hold.upi?.amountMinor ?? null };
      }
      const expiresAt = hold?.expiresAt ?? now() + checkoutHoldMs;
      tx.update(state.doc.ref, { checkoutHold: { id: newHoldId, actorId: fresh.userId, expiresAt, billVersion: version } });
      return { ok: true, orderIds, holdId: newHoldId, expiresAt, amountMinor: null };
    });
    return requireReview(outcome);
  }
  async function guestUpi(actor, sessionId) {
    if (actor.kind !== 'guest' || actor.tableSessionId !== sessionId) fail(403, 'FORBIDDEN', 'Access denied');
    return db.runTransaction(async tx => {
      const state = await sessions.activeInTransaction(tx, sessionId, actor.restaurantId);
      const fresh = await security.revalidate(tx, actor, state.session, state.table);
      requireCapability(fresh, 'bill.read');
      const hold = state.session.checkoutHold;
      if (!checkoutHeld(state.session, now()) || !hold.upi || !hold.id ||
          !Number.isSafeInteger(hold.upi.amountMinor) || hold.upi.amountMinor <= 0) return { ok: true, payment: null };
      const bill = await inspectBill(tx, sessionId, state.session, state.tableDoc.id);
      if (bill.reason || !bill.orderIds.length || hold.billVersion !== billVersion(state, bill.rows) ||
          state.session.paymentId || (await tx.get(paymentRef(fresh.restaurantId, sessionId))).exists) return { ok: true, payment: null };
      const merchant = await payee(tx, fresh.restaurantId);
      const remainingMs = hold.expiresAt - now();
      if (!merchant || merchant.version !== hold.upi.payeeVersion || remainingMs <= 0) return { ok: true, payment: null };
      const digits = String(hold.upi.amountMinor).padStart(3, '0');
      const params = new URLSearchParams({ pa: merchant.id, pn: merchant.name, cu: 'INR', tr: hold.id });
      const qr = `upi://pay?${params}`;
      params.set('am', `${digits.slice(0, -2)}.${digits.slice(-2)}`);
      return { ok: true, payment: { id: hold.id, amountMinor: hold.upi.amountMinor, remainingMs, url: `upi://pay?${params}`, qr } };
    }, { readOnly: true });
  }
  async function settle(input, actor) {
    const intent = settlementIntent(input);
    // Session ID is redundant with the sorted order set. Old and new transports
    // share a fingerprint, while a supplied session still has to match scope.
    const fingerprint = hash([intent.orderIds, intent.method, intent.amountMinor]);
    const command = commandRef(actor, input.commandId);
    const timestamp = new Date(now()).toISOString();
    const outcome = await db.runTransaction(async tx => {
      const fresh = await authority(tx, actor);
      const previous = await committed(tx, fresh, command, fingerprint, intent.sessionId);
      if (previous) return previous;
      const read = ref => tx.get(ref), tenant = fresh.restaurantId;
      // Read each submitted ID before using any submitted relationship or
      // checking payment existence, so foreign records never leak outcomes.
      const selected = await Promise.all(intent.orderIds.map(id => resources.owned('orders', id, fresh, read)));
      const sitting = selected[0].sessionId;
      if (selected.some(order => order.sessionId !== sitting) || (intent.sessionId && intent.sessionId !== sitting)) {
        fail(403, 'FORBIDDEN', 'Orders must belong to one sitting');
      }
      const flag = (code, ids = intent.orderIds) => {
        const reviewId = hash([tenant, sitting || ids, code]);
        tx.set(db.collection('paymentReviews').doc(reviewId), { restaurantId: tenant, sessionId: sitting || null,
          orderIds: ids, reason: code, lastObservedAt: timestamp, state: 'review_required' }, { merge: true });
        return { reviewId };
      };
      if (!sitting) {
        for (const order of selected) await resources.orderReadScope(order, fresh, read);
        return flag('missing_sitting');
      }
      const session = await resources.owned('tableSessions', sitting, fresh, read);
      const scope = { restaurantId: tenant, tableDocId: session.tableDocId, tableName: session.tableName };
      await resources.serviceScope(fresh, scope, read);
      const ref = paymentRef(tenant, sitting);
      const existing = await existingSettlement(tx, sitting, session);
      if (existing) return existing;
      const table = await resources.owned('tables', session.tableDocId, fresh, read);
      const bill = await inspectBill(tx, sitting, session, table._id);
      if (bill.reason) return flagBill(tx, sitting, tenant, bill.reason);
      const { orders } = bill;
      if (orders.length !== selected.length || orders.some(doc => !intent.orderIds.includes(doc.id))) {
        fail(409, 'BILL_CHANGED', 'Refresh and verify the entire current bill before settling');
      }
      if (session.status !== 'active') return flag('closed_unsettled_sitting');
      const state = await sessions.activeInTransaction(tx, sitting, tenant);
      const hold = settlementHold(state.session, intent, fresh.userId, now());
      if (hold && (hold.billVersion !== billVersion(state, bill.rows) || (hold.upi && hold.upi.amountMinor !== intent.amountMinor))) {
        fail(409, 'BILL_CHANGED', 'The verified amount or bill changed. Review the full bill and funds received with staff');
      }
      const result = { ok: true, paymentId: ref.id, sessionId: sitting, tableNumber: session.tableName, orderIds: intent.orderIds,
        orderNumber: orders[0].data().orderNumber || '', method: intent.method, amount: intent.amountMinor / 100, paidAt: timestamp };
      tx.create(ref, { ...result, restaurantId: tenant, amountMinor: intent.amountMinor, paymentMode: intent.method,
        discountPercent: 0, verification: 'staff_verified_external_full_bill', verifiedBy: fresh.userId,
        ...(hold ? { holdId: hold.id, billVersion: hold.billVersion } : {}),
        ...(hold?.upi ? { upiVerificationId: hold.id } : {}) });
      for (const doc of orders) {
        tx.update(doc.ref, { status: 'Paid', financialStatus: 'Paid', preparationStatus: doc.data().status, paymentId: ref.id, paidAt: timestamp });
      }
      sessions.settleInTransaction(tx, state, fresh, ref.id, timestamp);
      tx.create(command, { restaurantId: tenant, actorId: fresh.userId, fingerprint, scope, result, createdAt: timestamp });
      tx.create(db.collection('securityAudit').doc(ref.id), { restaurantId: tenant, actorId: fresh.userId,
        event: 'payment_settled', tableSessionId: sitting, paymentId: ref.id, createdAt: new Date(timestamp) });
      tx.create(outboxRef(ref.id), { restaurantId: tenant, result, sent: false, attempts: 0, leaseUntil: 0, dueAt: 0 });
      return { ...result, replayed: false };
    });
    return requireReview(outcome);
  }
  async function review(actor, id) {
    return db.runTransaction(async tx => {
      const fresh = await authority(tx, actor, recovery);
      const read = ref => tx.get(ref);
      const row = await resources.owned('paymentReviews', id, fresh, read);
      const restricted = fresh.capabilities.includes('table.assigned');
      if (row.sessionId) {
        const sitting = await resources.owned('tableSessions', row.sessionId, fresh, read);
        if (restricted) await resources.physicalTableReadScope(sitting.tableDocId, fresh, read);
      } else if (restricted && !row.orderIds?.length) {
        fail(403, 'FORBIDDEN', 'Access denied');
      }
      for (const orderId of row.orderIds) {
        const order = await resources.owned('orders', orderId, fresh, read);
        if (restricted && row.sessionId && order.sessionId !== row.sessionId) fail(403, 'FORBIDDEN', 'Access denied');
        await resources.orderReadScope(order, fresh, read);
      }
      return { ok: true, reviewId: id, sessionId: row.sessionId, orderIds: row.orderIds, reason: row.reason, state: row.state,
        ...(row.reason === capacityReviewReason ? { supportedLimit: row.supportedLimit, minimumOrderCount: row.minimumOrderCount } : {}) };
    }, { readOnly: true });
  }
  async function dispatch(id, emit) {
    const ref = outboxRef(id), lease = randomUUID();
    const pending = await db.runTransaction(async tx => {
      const row = (await tx.get(ref)).data();
      if (!row || row.sent || row.reconciliationRequired || row.leaseUntil > now() || row.dueAt > now()) return null;
      const cached = row.result;
      const tenant = row.restaurantId, sid = cached?.sessionId;
      const linked = isIdentifier(tenant) && isIdentifier(sid) && sittingPaymentId(tenant, sid) === id;
      const session = linked ? (await tx.get(db.collection('tableSessions').doc(sid))).data() : undefined;
      const proof = linked ? await committedPaymentInTransaction(db, tx, tenant, sid, session) : { state: 'inconsistent' };
      function quarantine(reason) {
        // Unproven tenant/sitting pointers stay operator-only. The existing
        // review endpoint independently checks the current reviewer's scope.
        const review = linked && session?.restaurantId === tenant ? flagBill(tx, sid, tenant, reason) : {};
        tx.update(ref, { reconciliationRequired: true, reconciliationReason: reason, ...review, leaseUntil: 0, dueAt: Number.MAX_SAFE_INTEGER });
        return null;
      }
      if (proof.state !== 'committed' || !matchesCommittedResult(cached, proof.payment)) return quarantine('payment_evidence_inconsistent');
      const { result, notice } = paymentPublication(proof, session);
      const noticeRef = db.collection('notifications').doc(id);
      const existing = (await tx.get(noticeRef)).data();
      if (existing && !samePaymentNotice(existing, notice)) return quarantine('payment_notification_inconsistent');
      if (!existing) tx.create(noticeRef, notice);
      // Preserve read/deleted state and do not republish contradictory history.
      const attempts = row.attempts ?? 0;
      tx.update(ref, { lease, leaseUntil: now() + 30000, attempts: attempts + 1 });
      return { result, restaurantId: tenant, attempts,
        notification: existing?.deletedAt ? null : { ...notice, read: existing?.read === true, id } };
    });
    if (!pending) return;
    let sent = false;
    try {
      await emit(pending.result, pending.restaurantId, pending.notification);
      sent = true;
    } finally {
      await db.runTransaction(async tx => {
        if ((await tx.get(ref)).data()?.lease !== lease) return;
        tx.update(ref, { sent, leaseUntil: 0, dueAt: sent ? 0 : now() + Math.min(60000, 1000 * 2 ** Math.min(pending.attempts, 6)) });
      });
    }
  }
  const drain = createOutboxDrain(db, 'paymentOutbox', dispatch, now);
  return { settle, recover, recoverGuest, review, checkout, guestUpi, dispatch, drain };
}

module.exports = { createPayments, ownedBillingConfig, settlementHold, validateCommittedPayment, committedPaymentInTransaction, validPaymentOrderIds, currentPaymentNotice, readSittingPaymentRows };
