'use strict';

const { HISTORY_INDEX_FIELD, historyMetadata } = require('./kitchen-history-index');

// Sitting lifecycle only: no pricing, payment mutation or kitchen transitions.
const { randomBytes } = require('node:crypto');
const { fail, identifier, isIdentifier, digest, requireCapability } = require('./security');
const { physicalTableOfOrder } = require('./order-history');
const { createResourcePolicy } = require('./security-policy');
const IDLE_MS = 90 * 60 * 1000;
const MAX_SITTING_ORDERS = 120;
const terminal = status => ['closed', 'expired'].includes(status);
const unresolved = order => !['Paid', 'Completed'].includes(order.status);
const checkoutHeld = (session, now) => Number.isFinite(session.checkoutHold?.expiresAt) && session.checkoutHold.expiresAt > now;
function reasonText(reason) {
  if (typeof reason !== 'string' || reason.trim().length < 8 || reason.length > 500) fail(400, 'REASON_REQUIRED', 'A reconciliation reason is required');
  return reason.trim();
}
function createTableSessions({ db, security, now = Date.now }) {
  const resources = createResourcePolicy({ db });
  if (!security?.tenantState || !security?.revalidate) throw new Error('Lifecycle security service required');
  // Reads share the business transaction: suspension/revocation conflicts must
  // retry against current authority, including receipt recovery and no-op paths.
  async function authorize(tx, restaurantId, actor, required = [], session, table) {
    if (!actor) return security.tenantState(restaurantId, ref => tx.get(ref));
    if (actor.restaurantId !== restaurantId || !['staff', 'guest'].includes(actor.kind)) fail(403, 'FORBIDDEN', 'Access denied');
    if (actor.kind === 'guest' && (!session || !table)) fail(403, 'FORBIDDEN', 'Access denied');
    const fresh = await security.revalidate(tx, actor, session, table);
    if (fresh.restaurantId !== restaurantId || fresh.userId !== actor.userId) fail(403, 'FORBIDDEN', 'Access denied');
    for (const capability of required) requireCapability(fresh, capability);
    return fresh;
  }
  const tableRef = id => db.collection('tables').doc(identifier(id));
  const sittingRef = id => db.collection('tableSessions').doc(identifier(id));
  function owned(doc, tenant) {
    if (!doc.exists || doc.data().restaurantId !== tenant) fail(403, 'FORBIDDEN', 'Access denied');
    return doc.data();
  }
  function available(table) {
    if (table.disabled || table.deletedAt) fail(409, 'TABLE_UNAVAILABLE', 'This table is unavailable');
  }
  function command(operation, tenant, tableId, actor, commandId) {
    identifier(commandId);
    return db.collection('sessionCommands').doc(digest(JSON.stringify([operation, tenant, tableId, actor, commandId])));
  }
  async function current(tx, tableDoc, tenant) {
    const table = owned(tableDoc, tenant);
    // Safe lazy adoption for P0-02 records. Never choose among duplicates or
    // trust a pointer into another tenant/table. Table writes serialize opens.
    const active = await tx.get(db.collection('tableSessions').where('restaurantId', '==', tenant)
      .where('tableDocId', '==', tableDoc.id).where('status', '==', 'active').limit(2));
    if (active.size > 1) fail(409, 'SESSION_RECONCILIATION_REQUIRED', 'Multiple active sittings require reconciliation');
    if (table.activeSessionId) {
      const pointed = await tx.get(sittingRef(table.activeSessionId));
      const data = owned(pointed, tenant);
      if (data.tableDocId !== tableDoc.id || data.status !== 'active' || active.docs[0]?.id !== pointed.id) {
        fail(409, 'SESSION_RECONCILIATION_REQUIRED', 'The active sitting pointer requires reconciliation');
      }
    }
    return active.docs[0] || null;
  }
  async function active(tx, id, tenant) {
    const doc = await tx.get(sittingRef(id)); const session = owned(doc, tenant);
    if (session.status !== 'active') fail(409, 'SESSION_CLOSED', 'This sitting has ended; rescan or reopen the table');
    const tableDoc = await tx.get(tableRef(session.tableDocId)); const table = owned(tableDoc, tenant); available(table);
    const pointed = await current(tx, tableDoc, tenant);
    if (pointed?.id !== doc.id) fail(409, 'SESSION_RECONCILIATION_REQUIRED', 'The active sitting requires reconciliation');
    return { doc, session, tableDoc, table };
  }
  async function open({ restaurantId, tableDocId, qrToken, actor, commandId }) {
    identifier(restaurantId); const table = tableRef(tableDocId);
    if (actor) { requireCapability(actor, 'order.create'); if (actor.restaurantId !== restaurantId) fail(403, 'FORBIDDEN', 'Access denied'); }
    const receipt = command('open', restaurantId, tableDocId, actor?.userId || 'guest', commandId);
    const candidate = db.collection('tableSessions').doc();
    const fingerprint = digest(JSON.stringify([restaurantId, tableDocId, actor ? actor.userId : qrToken]));
    return db.runTransaction(async tx => {
      const authority = await authorize(tx, restaurantId, actor, ['order.create']);
      if (!actor && authority.features?.qrOrdering.enabled === false) fail(403, 'FEATURE_UNAVAILABLE', 'QR enrollment is unavailable');
      const tableDoc = await tx.get(table); const data = owned(tableDoc, restaurantId); available(data);
      if (actor) await resources.serviceScope(authority, { restaurantId, tableDocId }, ref => tx.get(ref));
      if (!actor && (typeof qrToken !== 'string' || data.qrToken !== qrToken)) fail(403, 'FORBIDDEN', 'Invalid table QR');
      const previous = await tx.get(receipt);
      const existing = await current(tx, tableDoc, restaurantId);
      if (previous.exists) {
        if (previous.data().fingerprint !== fingerprint) fail(409, 'COMMAND_CONFLICT', 'Session request identity was reused');
        if (existing?.id !== previous.data().sessionId) fail(409, 'SESSION_CLOSED', 'The earlier sitting ended; start a new scan');
        return { sessionId: existing.id, session: existing.data(), isNewSession: false, replayed: true };
      }
      const timestamp = new Date(now()).toISOString();
      const session = existing?.data() || { restaurantId, tableDocId, tableName: data.tableName, status: 'active',
        schemaVersion: 1, revision: 0, hostName: '', hostPhone: '', participants: [], createdAt: timestamp,
        lastOrderAt: null, lastActivityAt: timestamp, closedAt: null, paymentPhone: null };
      const id = existing?.id || candidate.id;
      if (!existing) tx.create(candidate, session);
      else tx.update(existing.ref, { lastActivityAt: timestamp, revision: (session.revision || 0) + 1 });
      tx.update(table, { activeSessionId: id, sessionSchemaVersion: 1 });
      tx.create(receipt, { operation: 'open', restaurantId, tableDocId, sessionId: id, fingerprint, createdAt: timestamp });
      return { sessionId: id, session, isNewSession: !existing, replayed: false };
    });
  }
  async function participate({ restaurantId, sessionId, actor, name, phone }) {
    if (actor.restaurantId !== restaurantId || (actor.kind === 'guest' && actor.tableSessionId !== sessionId)) fail(403, 'FORBIDDEN', 'Access denied');
    requireCapability(actor, 'order.create');
    if (typeof name !== 'string' || !name.trim() || name.length > 120 || typeof phone !== 'string' || !phone.trim() || phone.length > 40) fail(400, 'INVALID_INPUT', 'Name and phone are required');
    const participantId = digest(`${sessionId}:${actor.kind}:${actor.userId}`);
    return db.runTransaction(async tx => {
      const { doc, session, table } = await active(tx, sessionId, restaurantId);
      const authority = await authorize(tx, restaurantId, actor, ['order.create'], session, table);
      await resources.serviceScope(authority, { ...session, _id: doc.id }, ref => tx.get(ref));
      const participants = Array.isArray(session.participants) ? session.participants : [];
      const previous = participants.find(p => p.id === participantId);
      if (previous) {
        if (previous.name !== name.trim() || previous.phone !== phone.trim()) fail(409, 'PARTICIPANT_CONFLICT', 'Participant already registered; refresh the sitting');
        return { isHost: session.hostParticipantId === participantId, restaurantId, tableName: session.tableName, participantId, replayed: true };
      }
      if (participants.length >= 100) fail(409, 'SESSION_CAPACITY', 'Participant limit reached; ask staff for assistance');
      const isHost = !session.hostPhone; const timestamp = new Date(now()).toISOString();
      tx.update(doc.ref, { participants: [...participants, { id: participantId, name: name.trim(), phone: phone.trim(), joinedAt: timestamp }],
        ...(isHost ? { hostParticipantId: participantId, hostName: name.trim(), hostPhone: phone.trim() } : {}),
        lastActivityAt: timestamp, revision: (session.revision || 0) + 1 });
      return { isHost, restaurantId, tableName: session.tableName, participantId, replayed: false };
    });
  }
  function sittingOrders(sessionId, tenant) {
    return db.collection('orders').where('restaurantId', '==', tenant).where('sessionId', '==', sessionId);
  }
  async function orders(tx, sessionId, tenant, limit) {
    const query = sittingOrders(sessionId, tenant);
    return tx.get(limit ? query.limit(limit) : query);
  }
  async function requireOrderCapacity(tx, sessionId, tenant) {
    const existing = await tx.get(sittingOrders(sessionId, tenant).limit(MAX_SITTING_ORDERS).select());
    if (existing.size >= MAX_SITTING_ORDERS) {
      fail(409, 'ORDER_CAPACITY', 'This sitting has reached its order limit. Contact staff to settle the full bill.');
    }
  }
  function closeWrites(tx, doc, session, tableDoc, { status = 'closed', actor, reason, event, paymentPhone = null, auditRef }) {
    const time = new Date(now()).toISOString();
    tx.update(doc.ref, { status, closedAt: time, paymentPhone, revision: (session.revision || 0) + 1 });
    if (tableDoc.exists && (!tableDoc.data().activeSessionId || tableDoc.data().activeSessionId === doc.id)) tx.update(tableDoc.ref, { activeSessionId: null, sessionSchemaVersion: 1 });
    tx.create(auditRef, { event, actorId: actor?.userId || null, restaurantId: session.restaurantId,
      tableDocId: session.tableDocId, tableSessionId: doc.id, ...(reason ? { reason } : {}), createdAt: new Date(now()), outcome: status });
  }
  async function close({ restaurantId, sessionId, actor, force = false, reason, expire = false, paymentPhone = null }) {
    if (force) { requireCapability(actor, 'session.close'); reason = reasonText(reason); }
    if (actor && actor.restaurantId !== restaurantId) fail(403, 'FORBIDDEN', 'Access denied');
    const auditRef = db.collection('securityAudit').doc();
    return db.runTransaction(async tx => {
      await authorize(tx, restaurantId, actor, ['session.close']);
      const doc = await tx.get(sittingRef(sessionId)); const session = owned(doc, restaurantId);
      if (terminal(session.status)) return { closed: true, changed: false, sessionId, status: session.status };
      if (session.status !== 'active') fail(409, 'SESSION_RESTRICTED', 'This sitting requires reconciliation');
      const tableDoc = await tx.get(tableRef(session.tableDocId));
      if (tableDoc.exists) {
        owned(tableDoc, restaurantId);
        const existing = await current(tx, tableDoc, restaurantId);
        if (existing?.id !== sessionId) fail(409, 'SESSION_RECONCILIATION_REQUIRED', 'The active sitting requires reconciliation');
      }
      const persisted = await orders(tx, sessionId, restaurantId);
      if (!force && persisted.docs.some(d => unresolved(d.data()))) fail(409, 'UNPAID_SESSION', 'Unresolved orders prevent closing this sitting');
      if (expire && (persisted.size || session.lastOrderAt || Date.parse(session.lastActivityAt || session.createdAt) > now() - IDLE_MS || !Number.isFinite(Date.parse(session.lastActivityAt || session.createdAt)))) return { closed: false, changed: false, sessionId };
      const status = expire ? 'expired' : 'closed';
      closeWrites(tx, doc, session, tableDoc, { status, actor, reason, paymentPhone, auditRef, event: force ? 'session_force_close_authorized' : expire ? 'session_expired' : 'session_closed' });
      return { closed: true, changed: true, sessionId, status };
    });
  }
  async function rotate({ restaurantId, tableDocId, actor, reason, commandId }) {
    requireCapability(actor, 'layout.manage'); requireCapability(actor, 'session.close'); reason = reasonText(reason);
    if (actor.restaurantId !== restaurantId) fail(403, 'FORBIDDEN', 'Access denied');
    const ref = tableRef(tableDocId); const receipt = command('rotate', restaurantId, tableDocId, actor.userId, commandId);
    const newToken = randomBytes(16).toString('hex'); const fingerprint = digest(reason);
    return db.runTransaction(async tx => {
      await authorize(tx, restaurantId, actor, ['layout.manage', 'session.close']);
      const doc = await tx.get(ref); const table = owned(doc, restaurantId); available(table);
      const previous = await tx.get(receipt);
      if (previous.exists) {
        if (previous.data().fingerprint !== fingerprint) fail(409, 'COMMAND_CONFLICT', 'Session request identity was reused');
        // A late retry must never disclose/reinstate an obsolete token or close a new sitting.
        if (digest(table.qrToken || '') !== previous.data().qrDigest) fail(409, 'COMMAND_SUPERSEDED', 'QR was rotated again; refresh the table');
        return { qrToken: table.qrToken, closedSessions: 0, replayed: true };
      }
      const existing = await current(tx, doc, restaurantId);
      if (existing) closeWrites(tx, existing, existing.data(), doc, { actor, reason, event: 'session_force_close_authorized', auditRef: db.collection('securityAudit').doc(receipt.id + '-close') });
      tx.update(ref, { qrToken: newToken, activeSessionId: null, sessionSchemaVersion: 1 });
      tx.create(db.collection('securityAudit').doc(receipt.id), { event: 'qr_rotation_authorized', actorId: actor.userId, restaurantId, tableDocId, reason, createdAt: new Date(now()) });
      tx.create(receipt, { operation: 'rotate', restaurantId, tableDocId, fingerprint, qrDigest: digest(newToken), createdAt: new Date(now()).toISOString() });
      return { qrToken: newToken, closedSessions: existing ? 1 : 0, sessionId: existing?.id || null, replayed: false };
    });
  }
  async function deactivate({ restaurantId, tableDocId, actor }) {
    requireCapability(actor, 'layout.manage');
    if (actor.restaurantId !== restaurantId) fail(403, 'FORBIDDEN', 'Access denied');
    const auditRef = db.collection('securityAudit').doc();
    return db.runTransaction(async tx => {
      await authorize(tx, restaurantId, actor, ['layout.manage']);
      const doc = await tx.get(tableRef(tableDocId)); const table = owned(doc, restaurantId);
      if (table.deletedAt) return { changed: false };
      const existing = await current(tx, doc, restaurantId);
      if (existing) fail(409, 'ACTIVE_SITTING', 'Close the sitting before archiving the table');
      const physical = await tx.get(db.collection('orders').where('restaurantId', '==', restaurantId).where('tableDocId', '==', tableDocId));
      const sittings = await tx.get(db.collection('tableSessions').where('restaurantId', '==', restaurantId).where('tableDocId', '==', tableDocId));
      const historicalOrders = await Promise.all(sittings.docs.map(d => orders(tx, d.id, restaurantId)));
      if (sittings.docs.some(d => d.data().checkoutHold != null &&
          (!Number.isFinite(d.data().checkoutHold.expiresAt) || checkoutHeld(d.data(), now())))) fail(409, 'CHECKOUT_IN_PROGRESS', 'Checkout has not ended');
      // Old rows without physical parents can only block archival. A rename must not hide that debt.
      const renames = await tx.get(doc.ref.collection('renames'));
      const labels = [...new Set([table.tableName, ...sittings.docs.map(d => d.data().tableName),
        ...renames.docs.map(d => d.data().previousName)].filter(name => typeof name === 'string' && name))];
      const knownParents = new Map();
      async function parent(collection, id) {
        if (!isIdentifier(id)) return null;
        const ref = db.collection(collection).doc(id);
        if (!knownParents.has(ref.path)) knownParents.set(ref.path, (await tx.get(ref)).data());
        return knownParents.get(ref.path);
      }
      for (let offset = 0; offset < labels.length; offset += 30) {
        const history = await tx.get(db.collection('orders').where('restaurantId', '==', restaurantId)
          .where('tableNumber', 'in', labels.slice(offset, offset + 30)));
        for (const row of history.docs) {
          const data = row.data();
          if (!unresolved(data)) continue;
          const sitting = await parent('tableSessions', data.sessionId);
          const physicalId = physicalTableOfOrder(data, restaurantId, sitting);
          if (physicalId === tableDocId || (await parent('tables', physicalId))?.restaurantId !== restaurantId) {
            fail(409, 'UNPAID_SESSION', 'Unresolved historical orders require review before archival');
          }
        }
      }
      if (physical.docs.some(d => unresolved(d.data())) || historicalOrders.some(q => q.docs.some(d => unresolved(d.data())))) fail(409, 'UNPAID_SESSION', 'Unresolved orders prevent table deletion');
      const deletedAt = new Date(now()).toISOString();
      // The permanent tombstone revokes all individual grants, including future dated grants.
      tx.update(doc.ref, { disabled: true, deletedAt, qrToken: null, activeSessionId: null });
      tx.create(auditRef, { restaurantId, tableDocId, actorId: actor.userId, event: 'table_archived', createdAt: deletedAt });
      return { changed: true };
    });
  }
  // Minimal session admission fence for the existing order writer. The supplied
  // order payload/prices and downstream kitchen/settlement behavior are unchanged.
  async function recordOrder(data) {
    const ref = db.collection('orders').doc();
    await db.runTransaction(async tx => {
      await authorize(tx, data.restaurantId);
      const { doc, session, table } = await active(tx, data.sessionId, data.restaurantId);
      if (![session.tableName, table.tableName].includes(data.tableNumber)) fail(403, 'FORBIDDEN', 'Access denied');
      if (checkoutHeld(session, now())) fail(409, 'CHECKOUT_IN_PROGRESS', 'Checkout is in progress for this sitting');
      await requireOrderCapacity(tx, doc.id, session.restaurantId);
      tx.create(ref, { ...data, tableDocId: session.tableDocId, [HISTORY_INDEX_FIELD]: historyMetadata(data) });
      tx.update(doc.ref, { lastOrderAt: new Date(now()).toISOString(), lastActivityAt: new Date(now()).toISOString(), revision: (session.revision || 0) + 1 });
    });
    return ref.id;
  }
  function settleInTransaction(tx, state, actor, paymentId, timestamp) {
    closeWrites(tx, state.doc, state.session, state.tableDoc, {
      actor, event: 'session_closed', auditRef: db.collection('securityAudit').doc(`settlement-close-${paymentId}`),
    });
    tx.update(state.doc.ref, { paymentId, paidAt: timestamp, checkoutHold: null });
  }
  return { open, participate, close, rotate, deactivate, recordOrder, activeInTransaction: active,
    ordersInTransaction: orders, requireOrderCapacity, settleInTransaction };
}
module.exports = { createTableSessions, IDLE_MS, MAX_SITTING_ORDERS, checkoutHeld };
