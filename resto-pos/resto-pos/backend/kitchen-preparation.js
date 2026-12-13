'use strict';

const { randomUUID } = require('node:crypto');
const { digest, fail, identifier, isIdentifier, requireCapability } = require('./security');
const { billStatuses, preparationStatus, physicalTableOfOrder } = require('./order-history');
const { HISTORY_INDEX_FIELD, historyMetadata, metadataMatches } = require('./kitchen-history-index');
const { publishableOrder } = require('./ordering');
const { createOutboxDrain } = require('./outbox');

const DEFAULT_TARGET = 20;
const MAX_TARGET = 1440;
const TARGET_FIELDS = { start: ['targetMinutes'], target: ['targetMinutes'], advance: ['lineId', 'completedQuantity'], ready: [], clear: [] };
const validTarget = value => Number.isSafeInteger(value) && value >= 0 && value <= MAX_TARGET;
const validLineId = value => typeof value === 'string' && /^[A-Za-z0-9_:-]{1,180}$/.test(value);
const isRecord = value => value && typeof value === 'object' && !Array.isArray(value);

function review() {
  fail(409, 'PREPARATION_REVIEW_REQUIRED', 'This order has historical preparation data that requires review');
}

function orderLines(order) {
  if (!Array.isArray(order.items) || !order.items.length || order.items.length > 100) review();
  const seen = new Set();
  return order.items.map((item, index) => {
    if (!isRecord(item)) review();
    const name = item.name || item.title;
    const quantity = item.quantity;
    const lineId = item.lineId ?? (order.schemaVersion === 2 ? undefined : `${order._id}:legacy-${index}`);
    if (!validLineId(lineId) || seen.has(lineId) || typeof name !== 'string' || !name.trim() ||
        !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 1000) review();
    seen.add(lineId);
    return { lineId, name, quantity, catalogId: item.id ?? null, notes: item.notes ?? null };
  });
}

function kitchenState(order, status) {
  const lines = orderLines(order);
  const fingerprint = digest(JSON.stringify(lines));
  const saved = order.kitchen;
  const historicalReady = status === 'Ready' && saved?.version === undefined && saved?.progress === undefined;
  if (saved != null && !historicalReady) {
    if (saved.version !== 1 || saved.lineFingerprint !== fingerprint || !Number.isSafeInteger(saved.revision) ||
        saved.revision < 1 || !Array.isArray(saved.progress) || saved.progress.length !== lines.length ||
        saved.progress.some((line, index) => line?.lineId !== lines[index].lineId || !Number.isSafeInteger(line.completedQuantity) ||
          line.completedQuantity < 0 || line.completedQuantity > lines[index].quantity)) review();
    return { lines, state: saved };
  }
  const names = order.readyItemNames ?? [];
  if (!Array.isArray(names)) review();
  if (names.some(name => status === 'New' || lines.filter(line => line.name === name).length !== 1)) review();
  if (historicalReady && lines.some(line => !names.includes(line.name))) review();
  return { lines, state: {
    version: 1, revision: saved?.revision ?? 0, lineFingerprint: fingerprint,
    progress: lines.map(line => ({ lineId: line.lineId, completedQuantity: names.includes(line.name) ? line.quantity : 0 })),
  } };
}

function kitchenDisplay(order) {
  const status = preparationStatus(order);
  const targetMinutes = validTarget(order.prepTime) && order.prepTime > 0 ? order.prepTime : null;
  if (!status) return { status: order.status, active: false, revision: 0, targetMinutes, lines: [] };
  const active = !order.kitchen?.clearedAt && (status !== 'Ready' || order.status !== 'Paid' || !!order.kitchen?.readyAt);
  const metadata = {
    status, active, targetMinutes, revision: order.kitchen?.revision ?? 0,
    acceptedAt: order.kitchen?.acceptedAt ?? null, startedAt: order.kitchen?.startedAt ?? null,
    readyAt: order.kitchen?.readyAt ?? null, clearedAt: order.kitchen?.clearedAt ?? null,
  };
  try {
    const { lines, state } = kitchenState(order, status);
    return {
      ...metadata,
      lines: lines.map(({ lineId, quantity }, index) => ({ lineId, quantity, completedQuantity: state.progress[index].completedQuantity })),
    };
  } catch (error) {
    if (error.code !== 'PREPARATION_REVIEW_REQUIRED') throw error;
    return { ...metadata, lines: [], requiresReview: true };
  }
}

function readIntent(input) {
  if (!isRecord(input) || typeof input.operation !== 'string' || !Object.hasOwn(TARGET_FIELDS, input.operation)) {
    fail(400, 'INVALID_INPUT', 'Invalid kitchen operation');
  }
  const { operation, commandId, expectedRevision, targetMinutes, lineId, completedQuantity } = input;
  const fields = ['operation', 'commandId', 'expectedRevision', ...TARGET_FIELDS[operation]];
  if (Object.keys(input).some(key => !fields.includes(key)) || !Number.isSafeInteger(expectedRevision) || expectedRevision < 0) {
    fail(400, 'INVALID_INPUT', 'Invalid kitchen action fields or revision');
  }
  identifier(commandId);
  if ((operation === 'start' && targetMinutes !== undefined || operation === 'target') && (!validTarget(targetMinutes) || targetMinutes === 0)) {
    fail(400, 'INVALID_INPUT', 'Enter a preparation target from 1 to 1440 minutes');
  }
  if (operation === 'advance' && (!validLineId(lineId) || !Number.isSafeInteger(completedQuantity) || completedQuantity < 0 || completedQuantity > 1000)) {
    fail(400, 'INVALID_INPUT', 'Enter a valid line and completed quantity');
  }
  return { operation, commandId, expectedRevision, targetMinutes, lineId, completedQuantity };
}

function legacyIntent(input) {
  const { status, prepTime } = input ?? {};
  if (status === 'Paid') fail(409, 'SETTLEMENT_REQUIRED', 'Confirm payment for the entire sitting');
  if (status !== undefined && !['In-Progress', 'Ready'].includes(status)) fail(400, 'INVALID_INPUT', 'Invalid preparation status');
  if (prepTime !== undefined && (!(typeof prepTime === 'number' || typeof prepTime === 'string' && /^\d+$/.test(prepTime)) ||
      !validTarget(Number(prepTime)))) fail(400, 'INVALID_INPUT', 'Invalid preparation time');
  if (status === undefined && prepTime === undefined) fail(400, 'INVALID_INPUT', 'No preparation changes supplied');
  const targetMinutes = prepTime === undefined ? undefined : Number(prepTime);
  if (status === 'In-Progress') return { operation: 'start', targetMinutes: targetMinutes || undefined };
  if (status === 'Ready') return { operation: 'ready', targetMinutes };
  return { operation: 'target', targetMinutes };
}

function chronologicalTimestamp(order, timestamp) {
  const { acceptedAt, startedAt, readyAt, progress } = order.kitchen ?? {};
  const previous = [acceptedAt, startedAt, readyAt];
  if (order.schemaVersion === 2) previous.push(order.receivedAt);
  if (Array.isArray(progress)) previous.push(...progress.map(line => line?.completedAt));
  const wallTime = Date.parse(timestamp);
  if (!Number.isFinite(wallTime)) fail(503, 'PREPARATION_CLOCK_UNAVAILABLE', 'Preparation time is temporarily unavailable');
  const known = previous.filter(value => typeof value === 'string').map(Date.parse).filter(Number.isFinite);
  return new Date(Math.max(wallTime, ...known)).toISOString();
}

function transition(order, intent, timestamp) {
  const status = preparationStatus(order);
  if (!status) {
    if (['Paid', 'Completed'].includes(order.status)) fail(409, 'ORDER_FINANCIAL_LOCKED', 'Historical financial order requires review');
    fail(409, 'INVALID_PREPARATION_TRANSITION', 'This order is unavailable for preparation');
  }
  const { operation, expectedRevision } = intent;
  const invalid = () => fail(409, 'INVALID_PREPARATION_TRANSITION', 'This action is not allowed at the current preparation stage');
  const revision = order.kitchen?.revision ?? 0;
  const target = intent.targetMinutes;
  if (operation === 'clear' && status === 'Ready' && order.kitchen?.clearedAt) return { status, revision };
  if (expectedRevision !== undefined && expectedRevision !== revision) {
    fail(409, 'PREPARATION_CHANGED', 'Preparation changed on another display. Refresh and inspect the latest quantities');
  }
  if (operation === 'clear') {
    if (status !== 'Ready') invalid();
    if ((order.kitchen != null && !isRecord(order.kitchen)) || !Number.isSafeInteger(revision) || revision < 0) review();
    // Clear does not require or materialize historical line evidence.
    const kitchen = { ...order.kitchen, revision: revision + 1, clearedAt: chronologicalTimestamp(order, timestamp) };
    return { status, revision: kitchen.revision, patch: { kitchen } };
  }
  if (operation === 'ready' && expectedRevision === undefined && status === 'Ready' &&
      (target === undefined || order.prepTime === target)) return { status, revision };
  const { lines, state } = kitchenState(order, status);
  let nextStatus = status;
  const next = { ...state, revision: state.revision + 1 };
  let targetMinutes = target;
  let completedLine;
  if (operation === 'start') {
    if (expectedRevision === undefined && status === 'In-Progress' &&
        (targetMinutes === undefined || order.prepTime === targetMinutes)) return { status, revision: state.revision };
    if (status !== 'New') invalid();
    if (state.acceptedAt || state.startedAt || state.readyAt || state.clearedAt || state.progress.some(line => line.completedQuantity)) review();
    nextStatus = 'In-Progress';
    next.acceptedAt = chronologicalTimestamp(order, timestamp);
    next.startedAt = next.acceptedAt;
    targetMinutes ??= validTarget(order.prepTime) && order.prepTime > 0 ? order.prepTime : DEFAULT_TARGET;
  } else if (operation === 'target') {
    if (!['New', 'In-Progress'].includes(status)) invalid();
    if (order.prepTime === targetMinutes) return { status, revision: state.revision };
  } else if (operation === 'advance') {
    if (status !== 'In-Progress') invalid();
    const matches = lines.filter(line => intent.itemName === undefined ? line.lineId === intent.lineId : line.name === intent.itemName);
    if (matches.length > 1) review();
    if (!matches.length) fail(400, 'INVALID_INPUT', 'Unknown order line');
    const [line] = matches;
    const index = lines.indexOf(line);
    const current = state.progress[index].completedQuantity;
    const quantity = intent.itemName === undefined ? intent.completedQuantity : line.quantity;
    if (quantity < current || quantity > line.quantity) fail(409, 'INVALID_PREPARATION_QUANTITY', 'Completed quantity must stay within the remaining preparation limits');
    if (current === quantity) return { status, revision: state.revision };
    const updatedLine = { lineId: line.lineId, completedQuantity: quantity };
    if (quantity === line.quantity) {
      updatedLine.completedAt = chronologicalTimestamp(order, timestamp);
      completedLine = { lineId: line.lineId };
    }
    next.progress = state.progress.map((entry, position) => position === index ? updatedLine : entry);
  } else if (operation === 'ready') {
    if (status !== 'In-Progress' || lines.some((line, index) => state.progress[index].completedQuantity !== line.quantity)) invalid();
    nextStatus = 'Ready';
    next.readyAt = chronologicalTimestamp(order, timestamp);
    // Explicit null gives the kitchen history query an indexed display marker.
    next.clearedAt = null;
  } else invalid();
  const patch = { kitchen: next };
  if (nextStatus !== status) patch[order.status === 'Paid' ? 'preparationStatus' : 'status'] = nextStatus;
  if (targetMinutes !== undefined) patch.prepTime = targetMinutes;
  if (completedLine) {
    // Legacy readers can use names only where every line with that name is done.
    const unfinished = new Set(lines.filter((line, index) => next.progress[index].completedQuantity !== line.quantity).map(line => line.name));
    patch.readyItemNames = [...new Set(lines.filter(line => !unfinished.has(line.name)).map(line => line.name))];
  }
  return { status: nextStatus, revision: next.revision, patch, completedLine };
}

function deliveryState(row, at) {
  if (!row || row.sent === true || row.reconciliationRequired === true) return 'held';
  const counter = value => value === undefined || Number.isSafeInteger(value) && value >= 0;
  const optionalBoolean = value => value === undefined || typeof value === 'boolean';
  if (!counter(row.dueAt) || !counter(row.leaseUntil) || !counter(row.attempts) ||
      !optionalBoolean(row.reconciliationRequired) || !optionalBoolean(row.staffDelivered) ||
      (row.lease !== undefined && !isIdentifier(row.lease)) ||
      (row.deliveredGuests !== undefined && (!Array.isArray(row.deliveredGuests) ||
        !row.deliveredGuests.every(isIdentifier)))) return 'invalid';
  return row.dueAt > at || row.leaseUntil > at ? 'held' : 'due';
}

function createdBefore(left, right) {
  return left.seconds < right.seconds ||
    left.seconds === right.seconds && left.nanoseconds < right.nanoseconds;
}

function createKitchenPreparation({ db, security, resources, now = Date.now }) {
  const receiptRef = (principal, commandId) => db.collection('kitchenCommands').doc(
    digest(JSON.stringify([principal.restaurantId, principal.userId, commandId])));
  const outboxRef = id => db.collection('kitchenOutbox').doc(id);
  async function authorizedOrder(tx, actor, orderId) {
    const principal = await security.revalidate(tx, actor);
    requireCapability(principal, 'kitchen.update');
    const read = ref => tx.get(ref);
    const order = await resources.owned('orders', orderId, principal, read);
    await resources.orderScope(order, principal, read);
    return { order, principal };
  }
  function knownReceipt(row, principal, orderId) {
    return row?.restaurantId === principal.restaurantId && row.actorId === principal.userId && row.orderId === orderId &&
      row.result?.orderId === orderId;
  }
  async function commit(orderId, intent, actor) {
    identifier(orderId);
    const fingerprint = digest(JSON.stringify([orderId, intent.operation, intent.expectedRevision, intent.targetMinutes, intent.lineId, intent.completedQuantity]));
    const eventId = randomUUID();
    return db.runTransaction(async tx => {
      const { order, principal } = await authorizedOrder(tx, actor, orderId);
      const receipt = intent.commandId ? receiptRef(principal, intent.commandId) : null;
      const previous = receipt && (await tx.get(receipt)).data();
      if (previous) {
        if (!knownReceipt(previous, principal, orderId) || previous.fingerprint !== fingerprint) {
          fail(409, 'COMMAND_CONFLICT', 'This kitchen command ID has already been used for a different action');
        }
        return { result: previous.result, order };
      }
      if (intent.operation === 'start' && preparationStatus(order) === 'New' && order.schemaVersion === 2 &&
          !await publishableOrder(order, orderId, principal.restaurantId,
            async (collection, id) => (await tx.get(db.collection(collection).doc(id))).data())) review();
      // Read wall time after authorization and evidence reads, on each transaction attempt.
      const clock = new Date(now());
      if (!Number.isFinite(clock.getTime())) fail(503, 'PREPARATION_CLOCK_UNAVAILABLE', 'Preparation time is temporarily unavailable');
      const timestamp = clock.toISOString();
      const change = transition(order, intent, timestamp);
      const result = { ok: true, orderId, operation: intent.operation, commandId: intent.commandId ?? null,
        status: change.status, revision: change.revision, changed: !!change.patch };
      if (receipt) tx.create(receipt, { restaurantId: principal.restaurantId, actorId: principal.userId,
        orderId, fingerprint, result, createdAt: timestamp });
      if (!change.patch) return { result, order };
      const patch = intent.operation === 'clear'
        ? { 'kitchen.revision': change.revision, 'kitchen.clearedAt': change.patch.kitchen.clearedAt }
        : change.patch;
      const history = historyMetadata({ ...order, ...change.patch });
      // Only persist a change in derived membership. Display-only Clear of
      // a legacy Ready row leaves every non-display field untouched.
      if (!metadataMatches(historyMetadata(order), history)) patch[HISTORY_INDEX_FIELD] = history;
      tx.update(db.collection('orders').doc(orderId), patch);
      tx.create(db.collection('securityAudit').doc(`kitchen-${eventId}`), {
        event: `kitchen_${intent.operation}`, restaurantId: principal.restaurantId, actorId: principal.userId,
        orderId, revision: change.revision, commandId: result.commandId, createdAt: new Date(timestamp),
      });
      tx.create(outboxRef(eventId), { restaurantId: principal.restaurantId, orderId, revision: change.revision,
        operation: intent.operation, status: change.status, completedLine: change.completedLine ?? null,
        sent: false, attempts: 0, leaseUntil: 0, dueAt: 0, createdAt: timestamp });
      return { result, order: { ...order, ...change.patch }, eventId };
    });
  }
  async function recover(orderId, commandId, actor) {
    identifier(orderId);
    identifier(commandId);
    return db.runTransaction(async tx => {
      const { principal } = await authorizedOrder(tx, actor, orderId);
      const row = (await tx.get(receiptRef(principal, commandId))).data();
      if (!knownReceipt(row, principal, orderId)) fail(404, 'PREPARATION_COMMAND_NOT_FOUND', 'Kitchen command not found');
      return row.result;
    }, { readOnly: true });
  }

  function validDelivery(row, order) {
    if (order?.restaurantId !== row.restaurantId || !isIdentifier(row.restaurantId) ||
        !Number.isSafeInteger(row.revision) || row.revision < 1 || !(order.kitchen?.revision >= row.revision) ||
        !Object.hasOwn(TARGET_FIELDS, row.operation) || !billStatuses.includes(row.status)) return false;
    if (!row.completedLine) return true;
    if (row.operation !== 'advance' || !validLineId(row.completedLine.lineId)) return false;
    try {
      const { lines, state } = kitchenState({ ...order, _id: row.orderId }, preparationStatus(order));
      const index = lines.findIndex(line => line.lineId === row.completedLine.lineId);
      return index >= 0 && state.progress[index].completedQuantity === lines[index].quantity &&
        Number.isFinite(Date.parse(state.progress[index].completedAt));
    } catch (error) {
      if (error.code !== 'PREPARATION_REVIEW_REQUIRED') throw error;
      return false;
    }
  }

  async function currentGuests(tx, order, row, createdAt, attemptAt) {
    const notice = row.completedLine || row.operation === 'start' || row.operation === 'ready';
    if (!notice || order.sessionId == null || order.status === 'Paid') return [];
    if (!createdAt || !isIdentifier(order.sessionId)) return null;
    const sitting = (await tx.get(db.collection('tableSessions').doc(order.sessionId))).data();
    const tableId = physicalTableOfOrder(order, row.restaurantId, sitting);
    if (!isIdentifier(tableId)) return null;
    if (sitting.status !== 'active') return [];
    const table = (await tx.get(db.collection('tables').doc(tableId))).data();
    if (table?.restaurantId !== row.restaurantId) return null;
    if (table.disabled || table.deletedAt || typeof table.qrToken !== 'string' ||
        (table.activeSessionId && table.activeSessionId !== order.sessionId)) return [];
    const qrDigest = digest(table.qrToken);
    const capabilities = await tx.get(db.collection('guestCapabilities').where('tableSessionId', '==', order.sessionId));
    // Compare Firestore creation metadata. Capabilities committed later read current state on entry.
    return capabilities.docs.filter(doc => {
      const guest = doc.data();
      return guest.restaurantId === row.restaurantId && guest.tableDocId === tableId && guest.qrDigest === qrDigest &&
        !guest.revokedAt && guest.expiresAt?.toMillis?.() > attemptAt && createdBefore(doc.createTime, createdAt);
    }).map(doc => doc.id);
  }

  async function dispatch(eventId, emit) {
    const ref = outboxRef(identifier(eventId));
    const lease = randomUUID();
    const claimed = await db.runTransaction(async tx => {
      const snapshot = await tx.get(ref);
      const row = snapshot.data();
      const attemptAt = now();
      const state = deliveryState(row, attemptAt);
      if (state === 'held') return null;
      let guests = null;
      if (state === 'due' && isIdentifier(row.orderId)) {
        const order = (await tx.get(db.collection('orders').doc(row.orderId))).data();
        if (validDelivery(row, order)) guests = await currentGuests(tx, order, row, snapshot.createTime, attemptAt);
      }
      if (guests === null) {
        tx.update(ref, { reconciliationRequired: true, leaseUntil: 0, dueAt: Number.MAX_SAFE_INTEGER });
        return null;
      }
      const completed = new Set(row.deliveredGuests);
      const deliveredGuests = guests.filter(id => completed.has(id));
      const guestIds = guests.filter(id => !completed.has(id));
      tx.update(ref, { lease, leaseUntil: attemptAt + 30000, attempts: (row.attempts ?? 0) + 1 });
      return { ...row, eventId, guestIds, deliveredGuests };
    });
    if (!claimed) return false;
    let outcome;
    try { outcome = await emit(claimed); } catch { /* The committed action remains recoverable. */ }
    const staffDelivered = claimed.staffDelivered === true || outcome?.staffDelivered === true;
    const newlyDelivered = claimed.guestIds.filter(id => outcome?.deliveredGuests?.includes(id));
    const sent = staffDelivered && newlyDelivered.length === claimed.guestIds.length;
    return db.runTransaction(async tx => {
      const row = (await tx.get(ref)).data();
      if (row?.lease !== lease) return false;
      tx.update(ref, { sent, staffDelivered, deliveredGuests: sent ? [] : [...claimed.deliveredGuests, ...newlyDelivered],
        leaseUntil: 0, dueAt: sent ? 0 : now() + Math.min(60000, 1000 * 2 ** Math.min(row.attempts, 6)) });
      return sent;
    });
  }
  return {
    execute: (id, input, actor) => commit(id, readIntent(input), actor),
    legacyStatus: (id, input, actor) => commit(id, legacyIntent(input), actor),
    legacyItem(id, itemName, actor) {
      if (typeof itemName !== 'string' || !itemName || itemName.length > 500) fail(400, 'INVALID_INPUT', 'Invalid item name');
      return commit(id, { operation: 'advance', itemName }, actor);
    },
    recover, dispatch, drain: createOutboxDrain(db, 'kitchenOutbox', dispatch, now,
      row => deliveryState(row, now()) === 'held'),
  };
}

module.exports = { createKitchenPreparation, kitchenDisplay, readIntent, transition };
