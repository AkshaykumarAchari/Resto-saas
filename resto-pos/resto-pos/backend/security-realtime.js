'use strict';

// Transport boundary only. Business handlers and HTTP share identity, resource
// ownership and projections; no socket-specific credential or settlement model.
const { billRowKind } = require('./order-history');
const { committedPaymentInTransaction, validPaymentOrderIds, currentPaymentNotice, readSittingPaymentRows } = require('./payments');
const { publishableOrder } = require('./ordering');
const { fail, identifier, requireCapability, SecurityError } = require('./security');
const { createResourcePolicy, projectOrder, projectKitchenOrder, pick } = require('./security-policy');
const COMMANDS = Object.freeze({
  join_restaurant: 'scope', leave_restaurant: 'scope', item_ready: 'kitchen.update',
  waiter_call: 'service', cash_payment_request: 'payment.request',
  payment_confirmation_request: 'payment.request', staff_confirm_payment: 'payment.settle',
  helper_request: 'disabled', helper_accepted: 'disabled',
  helper_request_declined: 'disabled', end_helper_session: 'disabled',
});
const EVENTS = Object.freeze({
  joined_restaurant: 'direct', join_error: 'direct', helper_request_error: 'disabled',
  new_order: 'order', order_updated: 'order', item_ready: 'order', kitchen_updated: 'order',
  session_started: 'session', session_closed: 'session', session_participant_joined: 'session',
  waiter_call: 'service', cash_payment_request: 'payment', payment_pending: 'payment', payment_confirmed: 'payment',
  menu_updated: 'catalog', layout_updated: 'layout', staff_updated: 'staff',
  analytics_update: 'report', new_notification: 'notification',
  offers_updated: 'disabled', incoming_helper_request: 'disabled', helper_request_accepted: 'disabled',
  helper_request_declined: 'disabled', helper_session_ended: 'disabled', store_throttled: 'disabled',
});
const RECHECK_MS = 15000;
const roomFor = p => p.kind === 'guest' ? `guest:${p.restaurantId}:${p.tableSessionId}` :
  `staff:${p.restaurantId}:${p.role}:${p.staffId || p.adminId}`;
const safeError = error => ({ ok: false, status: error instanceof SecurityError ? error.status : 503,
  code: error instanceof SecurityError ? error.code : 'SERVICE_UNAVAILABLE',
  message: error instanceof SecurityError ? error.message : 'Service temporarily unavailable' });

function secureRealtime(rawIO, { db, config, security, sessions, employeePresence }) {
  const resources = createResourcePolicy({ db });
  const contexts = new WeakMap();
  function request(socket) {
    const auth = socket.handshake.auth || {};
    if (!auth || typeof auth !== 'object' || Array.isArray(auth) ||
        Object.keys(auth).some(k => !['client', 'sessionId', 'csrfToken', 'binding'].includes(k))) fail(400, 'INVALID_INPUT', 'Unsupported socket authentication field');
    return { headers: { origin: socket.handshake.headers.origin, cookie: socket.handshake.headers.cookie,
      'x-reztro-client': auth.client, 'x-reztro-session': auth.sessionId, 'x-reztro-csrf': auth.csrfToken, 'x-reztro-binding': auth.binding } };
  }
  async function fresh(socket, allowClosed = false) {
    const c = contexts.get(socket);
    if (!c) fail(401, 'UNAUTHENTICATED', 'Authentication required');
    const revision = ++c.presenceRevision;
    let p;
    try {
      p = c.guestSession ? await security.authenticateGuest(c.raw, c.guestSession, allowClosed)
        : await security.authenticate(c.raw, false, c.principal.application);
      // A principal cannot switch tenant or identity while this transport is open.
      if (p.application !== c.principal.application || p.restaurantId !== c.principal.restaurantId ||
          p.userId !== c.principal.userId || p.membershipId !== c.principal.membershipId ||
          p.staffId !== c.principal.staffId) fail(401, 'UNAUTHENTICATED', 'Reconnect with a current session');
    } catch (error) {
      if (revision === c.presenceRevision) {
        c.presenceVerified = null;
        if (error instanceof SecurityError && [401, 403].includes(error.status)) {
          employeePresence?.remove(c.principal.restaurantId, socket);
        } else employeePresence?.unverify(c.principal.restaurantId, socket);
      }
      throw error;
    }
    c.principal = p;
    if (revision === c.presenceRevision) {
      c.presenceVerified = p;
      if (c.joined && socket.connected) employeePresence?.verify(socket, p);
    }
    return p;
  }
  function denied(socket, error, scope, ack, notify = true) {
    const result = safeError(error);
    const disposition = result.status === 401 ? 'authority' : scope;
    if (typeof ack === 'function') ack(result);
    if (notify) socket.emit('join_error', { ...result, scope: disposition });
    void security.audit('socket_authorization_denied', contexts.get(socket)?.principal, result.code).catch(() => {});
    if (disposition === 'authority' || result.status >= 500) socket.disconnect(true);
  }
  rawIO.use(async (socket, next) => {
    try {
      const req = request(socket);
      security.origin(req);
      const { raw, principal } = await security.fromRequest(req);
      security.csrf(req, raw);
      await resources.assignmentTables(principal);
      contexts.set(socket, { raw, principal, guestSession: principal.kind === 'guest' ? principal.tableSessionId : null,
        joined: false, presenceRevision: 0, presenceVerified: null, queue: Promise.resolve(), queued: 0 });
      next();
    } catch (error) {
      void security.audit('socket_handshake_denied', null, safeError(error).code).catch(() => {});
      const rejected = new Error('Socket authentication rejected');
      rejected.data = safeError(error);
      next(rejected);
    }
  });

  async function authorize(p, name, payload) {
    if (!Object.hasOwn(COMMANDS, name)) fail(403, 'FORBIDDEN', 'Unknown socket command');
    if (COMMANDS[name] === 'disabled') fail(403, 'FEATURE_DISABLED', 'Helper automation is unavailable');
    if ((p.application === 'kitchen' && name !== 'item_ready' && COMMANDS[name] !== 'scope') ||
        (name === 'item_ready' && !['admin', 'kitchen'].includes(p.application))) {
      fail(403, 'APPLICATION_FORBIDDEN', 'Sign in to the application for this action');
    }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) fail(400, 'INVALID_INPUT', 'Expected a command object');
    resources.tenantClaims([payload], p);
    if (['role', 'permissions', 'capabilities', 'userId', 'staffId', 'membershipId'].some(k => payload[k] !== undefined)) fail(400, 'INVALID_INPUT', 'Unsupported identity claim');
    if (name === 'join_restaurant' || name === 'leave_restaurant') {
      if (payload.room !== undefined && payload.room !== roomFor(p)) fail(403, 'FORBIDDEN', 'Room access denied');
      if (payload.sessionId !== undefined) {
        if (p.kind !== 'guest' || payload.sessionId !== p.tableSessionId) fail(403, 'FORBIDDEN', 'Session access denied');
      }
      await resources.assignmentTables(p);
      return { restaurantId: p.restaurantId };
    }
    if (COMMANDS[name] === 'service') {
      if (!p.capabilities.some(c => ['service.request', 'order.create'].includes(c))) fail(403, 'FORBIDDEN', 'Access denied');
    } else requireCapability(p, COMMANDS[name]);
    if (name === 'item_ready') {
      const order = await resources.owned('orders', payload.orderId, p);
      await resources.orderScope(order, p);
      if (typeof payload.itemName !== 'string' || !order.items?.some(i => (i.name || i.title) === payload.itemName)) fail(400, 'INVALID_INPUT', 'Unknown order item');
      return { orderId: order._id, itemName: payload.itemName };
    }
    if (name === 'staff_confirm_payment') return pick(payload, ['orderIds', 'method', 'amount', 'sessionId', 'commandId', 'verifiedFullBill', 'discountPercent', 'paymentMode', 'holdId', 'upiVerificationId']);
    let sessionId = p.kind === 'guest' ? p.tableSessionId : payload.sessionId;
    if (p.kind === 'guest' && payload.sessionId !== undefined && payload.sessionId !== sessionId) fail(403, 'FORBIDDEN', 'Access denied');
    let paymentClaim;
    if (name === 'payment_confirmation_request') {
      if (!validPaymentOrderIds(payload.orderIds)) fail(400, 'INVALID_INPUT', 'Order references required');
      const method = payload.method === 'Net Banking' ? 'UPI' : payload.method;
      if (!['Cash', 'UPI'].includes(method)) fail(400, 'INVALID_INPUT', 'Invalid payment method');
      let orderNumber;
      for (const id of payload.orderIds) {
        const order = await resources.owned('orders', id, p);
        await resources.orderScope(order, p);
        if (!order.sessionId || (sessionId && order.sessionId !== sessionId)) fail(403, 'FORBIDDEN', 'Orders must belong to this session');
        sessionId = order.sessionId;
        orderNumber ??= order.orderNumber;
      }
      paymentClaim = { orderIds: payload.orderIds, method, orderNumber };
    }
    if (!sessionId) {
      // Existing floor callers pass a table name. Resolve only within their
      // tenant, and reject ambiguity instead of choosing another sitting.
      if (typeof payload.tableNumber !== 'string') fail(400, 'INVALID_INPUT', 'Session reference required');
      const matches = await db.collection('tableSessions').where('restaurantId', '==', p.restaurantId)
        .where('tableName', '==', payload.tableNumber).where('status', '==', 'active').limit(2).get();
      if (matches.size !== 1) fail(403, 'FORBIDDEN', 'Session reference requires review');
      sessionId = matches.docs[0].id;
    }
    const session = await resources.activeSession(sessionId, p);
    if (payload.tableNumber !== session.tableName) fail(403, 'FORBIDDEN', 'Access denied');
    return { ...paymentClaim,
      restaurantId: p.restaurantId, tableNumber: session.tableName, sessionId };
  }

  async function projectOrderEvent(name, value, p, tenant, read) {
    if (p.kind !== 'guest' && !p.capabilities.includes('order.read')) return null;
    if (name === 'kitchen_updated' && !p.capabilities.includes('kitchen.update')) return null;
    const resource = await resources.owned('orders', name === 'item_ready' ? value?.orderId : value?._id, p, read);
    await resources.orderReadScope(resource, p, read);
    if (name === 'new_order' && !await publishableOrder(resource, resource._id, tenant, dataReader(read))) return null;
    if (name === 'order_updated' && value.preparationEvent && p.kind === 'guest' && resource.status !== value.status) return null;
    if (name !== 'item_ready') {
      const project = p.capabilities.includes('kitchen.update') ? projectKitchenOrder : projectOrder;
      const payload = project(resource, p);
      return { payload: value.preparationEvent ? { ...payload, eventId: value.preparationEvent } : payload };
    }
    const item = value.lineId && resource.items?.find((item, index) =>
      (item.lineId ?? `${resource._id}:legacy-${index}`) === value.lineId);
    const progress = resource.kitchen?.progress;
    if (value.lineId && (!Number.isSafeInteger(item?.quantity) || item.quantity < 1 || item.quantity > 1000 ||
        !Array.isArray(progress) || !progress.some(line => line?.lineId === value.lineId &&
          line.completedAt && line.completedQuantity === item.quantity))) return null;
    return { payload: { orderId: resource._id, restaurantId: tenant, tableNumber: resource.tableNumber,
      itemName: item ? item.name || item.title : value.itemName, sessionId: resource.sessionId,
      ...pick(value, ['lineId', 'eventId']) } };
  }

  // Financial events carry locators. Rebuild the payload from the same snapshot
  // used to authorize this recipient, including the active assignment if any.
  async function projectPaymentEvent(name, value, p, tenant, tx, read) {
    if (p.application === 'kitchen') return null;
    const confirmed = name === 'payment_confirmed';
    if (p.restaurantId !== tenant || value?.restaurantId !== tenant) return null;
    if (p.kind === 'guest') {
      if (!confirmed || p.tableSessionId !== value.sessionId || !p.capabilities.includes('bill.read')) return null;
    } else if (!p.capabilities.includes('payment.settle')) return null;

    const sessionId = identifier(value.sessionId);
    let sitting, tableId, orders;
    let source = value;
    if (confirmed) {
      sitting = await resources.owned('tableSessions', sessionId, p, read);
      if (sitting.status !== 'closed' || !sitting.paymentId || sitting.paymentId !== value.paymentId) return null;
      tableId = sitting.tableDocId;
      if (p.kind === 'guest' && p.tableDocId !== tableId) return null;
      const proof = await committedPaymentInTransaction(db, tx, tenant, sessionId, sitting);
      if (proof.state !== 'committed') return null;
      source = proof.payment;
      orders = proof.orders;
    } else {
      const state = await sessions.activeInTransaction(tx, sessionId, tenant);
      sitting = state.session;
      tableId = state.tableDoc.id;
    }
    const scope = await resources.assignmentScope(p, read);
    if (scope && !scope.ids.has(tableId)) return null;

    if (!confirmed) {
      if (!validPaymentOrderIds(source.orderIds) || !['Cash', 'UPI'].includes(source.method)) return null;
      orders = await Promise.all(source.orderIds.map(id => resources.owned('orders', id, p, read)));
      if (!orders.every(row => billRowKind(row, tenant, sessionId, sitting, tableId) === 'order')) return null;
    }

    const payload = { restaurantId: tenant, sessionId, tableName: sitting.tableName, tableNumber: sitting.tableName,
      method: source.method };
    if (p.kind !== 'guest') Object.assign(payload, { orderIds: source.orderIds, orderNumber: orders[0].orderNumber });
    if (confirmed) Object.assign(payload, { paymentId: source.paymentId, amount: source.amountMinor / 100, paidAt: source.paidAt });
    return { payload };
  }

  function dataReader(read) {
    return async (name, key) => (await read(db.collection(name).doc(identifier(key)))).data();
  }
  async function project(name, value, p, tenant, read) {
    if (!Object.hasOwn(EVENTS, name) || ['disabled', 'direct'].includes(EVENTS[name])) return null;
    if (value?.restaurantId !== undefined && value.restaurantId !== tenant) return null;
    const type = EVENTS[name];
    if (type === 'notification' && p.application !== 'admin') return null;
    if (['catalog', 'layout', 'staff', 'report', 'notification'].includes(type)) {
      const permitted = type === 'catalog' || (p.kind !== 'guest' && (
        type === 'layout' && p.capabilities.some(c => ['order.read', 'layout.manage', 'service.request'].includes(c)) ||
        type === 'staff' && p.capabilities.some(c => ['staff.read', 'table.assigned'].includes(c)) ||
        type === 'report' && p.capabilities.includes('report.read') ||
        type === 'notification' && p.capabilities.includes('notification.manage')));
      if (!permitted) return null;
      if (type !== 'notification') return { payload: undefined };
      const notice = await resources.owned('notifications', value.id, p, read);
      if (notice.deletedAt) return null;
      if (notice.type === 'cash_payment' || value.id.startsWith('sitting-')) {
        const payload = await currentPaymentNotice(tenant, value.id, notice, dataReader(read), (tenant, sid) => readSittingPaymentRows(db, read, tenant, sid));
        return payload ? { payload } : null;
      }
      if (notice.type === 'new_order' || value.id.startsWith('order-')) {
        const id = notice.meta?.orderId;
        if (notice.type !== 'new_order' || !id || value.id !== 'order-' + id) return null;
        const order = await resources.owned('orders', id, p, read);
        if (!await publishableOrder(order, id, tenant, dataReader(read))) return null;
      }
      return { payload: { ...pick(notice, ['restaurantId', 'type', 'title', 'message', 'link', 'meta', 'read', 'createdAt']), id: value.id } };
    }
    const resource = await resources.owned('tableSessions', value?.sessionId, p, read);
    if (p.kind === 'guest') {
      if (resource._id !== p.tableSessionId || resource.tableDocId !== p.tableDocId) return null;
    } else {
      await resources.physicalTableReadScope(resource.tableDocId, p, read);
    }
    if (p.kind !== 'guest') {
      const allowed = type === 'service' ? ['order.create', 'service.request'] : type === 'payment' ?
        ['payment.request', 'payment.settle'] : ['order.create', 'bill.read'];
      if (!p.capabilities.some(c => allowed.includes(c))) return null;
    } else if (['waiter_call', 'cash_payment_request'].includes(name)) return null;
    // Service and session refreshes expose only the sitting and table.
    return { payload: { sessionId: resource._id,
      restaurantId: tenant, tableNumber: resource.tableName, tableName: resource.tableName } };
  }
  function broadcast(room, name, value, { staff = true, guestIds } = {}) {
    if (typeof room !== 'string' || !room.startsWith('restaurant:')) throw new Error('Tenant destination required');
    const tenant = identifier(room.slice('restaurant:'.length));
    if (!Object.hasOwn(EVENTS, name)) throw new Error('Unclassified socket emission');
    if (['disabled', 'direct'].includes(EVENTS[name])) return Promise.resolve([]);
    const targets = guestIds && new Set(guestIds);
    const deliveries = [];
    for (const socket of rawIO.sockets.sockets.values()) {
      const c = contexts.get(socket);
      if (!c?.joined || c.principal.restaurantId !== tenant) continue;
      const guestId = c.guestSession ? c.principal.userId : null;
      if (guestId ? targets && !targets.has(guestId) : !staff) continue;
      const outcome = { guestId, completed: false, retryable: false };
      if (c.queued >= 128) {
        socket.disconnect(true);
        deliveries.push({ ...outcome, retryable: true });
        continue;
      }
      c.queued++;
      const financial = name === 'payment_confirmed' || name === 'payment_pending';
      let authorityFailure;
      c.queue = c.queue.then(async () => {
        if (!socket.connected || !c.joined) return outcome;
        const terminal = name === 'session_closed' || name === 'payment_confirmed' || name === 'order_updated' && ['Paid', 'Completed'].includes(value?.status);
        // Closing a sitting must not let an unrelated queued invalidation
        // disconnect the guest before its own terminal notifications arrive.
        // Expiry, revocation, QR rotation and membership still fail closed.
        const result = await db.runTransaction(async tx => {
          authorityFailure = undefined;
          const principal = await security.readPrincipal(tx, c.principal, true).catch(error => {
            authorityFailure = error;
            throw error;
          });
          if (principal.restaurantId !== tenant || (value?.restaurantId !== undefined && value.restaurantId !== tenant)) return null;
          if (principal.kind === 'guest' && principal.tableSessionStatus !== 'active' && !terminal) return null;
          const read = ref => tx.get(ref);
          const projection = EVENTS[name] === 'order' ? await projectOrderEvent(name, value, principal, tenant, read)
            : financial ? await projectPaymentEvent(name, value, principal, tenant, tx, read)
            : await project(name, value, principal, tenant, read);
          return { projection };
        }, { readOnly: true });
        if (!result) return outcome;
        if (!socket.connected || !c.joined) return { ...outcome, retryable: true };
        if (result.projection) socket.emit(name, result.projection.payload);
        return { ...outcome, completed: true };
      }).catch(error => {
        // A resource outside the recipient's scope is simply not delivered.
        const retryable = !(error instanceof SecurityError) || error.status >= 500;
        const authorityLost = error === authorityFailure || error instanceof SecurityError && error.status === 401;
        if (retryable || authorityLost) {
          const invalidation = ['catalog', 'layout', 'staff', 'report'].includes(EVENTS[name]);
          denied(socket, error, authorityLost ? 'authority' : 'delivery', undefined, invalidation);
        }
        return { ...outcome, retryable };
      }).finally(() => { c.queued--; });
      deliveries.push(c.queue);
    }
    return Promise.all(deliveries);
  }
  const facade = {
    on(event, listener) {
      if (event !== 'connection') throw new Error('Unsupported realtime lifecycle');
      rawIO.on('connection', socket => {
        let timer;
        const monitor = async () => {
          try { await fresh(socket, true); }
          catch (error) { denied(socket, error, 'authority'); }
          if (socket.connected) { timer = setTimeout(monitor, RECHECK_MS); timer.unref(); }
        };
        timer = setTimeout(monitor, RECHECK_MS); timer.unref();
        socket.on('disconnect', () => {
          clearTimeout(timer);
          employeePresence?.remove(contexts.get(socket).principal.restaurantId, socket);
        });
        socket.use(async (packet, next) => {
          const ack = typeof packet.at(-1) === 'function' ? packet.at(-1) : undefined;
          let principal;
          try { principal = await fresh(socket); }
          catch (error) { return denied(socket, error, 'authority', ack); }
          try { packet[1] = await authorize(principal, packet[0], packet[1]); }
          catch (error) {
            const scope = ['join_restaurant', 'leave_restaurant'].includes(packet[0]) ? 'room' : 'operation';
            return denied(socket, error, scope, ack);
          }
          next();
        });
        const wrapped = {
          id: socket.id,
          on(name, handler) {
            if (!Object.hasOwn(COMMANDS, name)) throw new Error('Unclassified socket command');
            socket.on(name, (payload, ack) => {
              if (name === 'join_restaurant' || name === 'leave_restaurant') {
                const c = contexts.get(socket); const room = roomFor(c.principal);
                c.joined = name === 'join_restaurant';
                if (c.joined && socket.connected) {
                  if (c.presenceVerified) employeePresence?.verify(socket, c.presenceVerified);
                  socket.join(room);
                  socket.emit('joined_restaurant', { restaurantId: c.principal.restaurantId, room });
                } else {
                  employeePresence?.remove(c.principal.restaurantId, socket);
                  socket.leave(room);
                }
                if (typeof ack === 'function') ack({ ok: true });
                return;
              }
              Promise.resolve().then(() => handler(payload, contexts.get(socket).principal)).then(result => {
                if (typeof ack === 'function' && result !== undefined) ack(result);
              }).catch(async error => {
                // A transactional 403 can also mean that the session lost authority
                // after middleware ran. Separate that case from a denied business action.
                if (error instanceof SecurityError && error.status === 403) {
                  try { await fresh(socket); }
                  catch (authorityError) { return denied(socket, authorityError, 'authority', ack); }
                }
                denied(socket, error, 'operation', ack);
              });
            });
          },
          // Retained legacy join/helper handlers are intercepted above. Only
          // explicitly classified, non-sensitive direct errors may be sent.
          emit(name) {
            if (!['join_error', 'helper_request_error'].includes(name)) throw new Error('Unclassified direct socket emission');
            socket.emit(name, { message: 'Request unavailable' });
          },
        };
        listener(wrapped);
      });
      return facade;
    },
    to(room) { return { emit(name, value, audience) { return broadcast(room, name, value, audience); } }; },
    close(callback) { return rawIO.close(callback); },
  };
  return Object.freeze(facade);
}

module.exports = { secureRealtime, validPaymentOrderIds, COMMANDS, EVENTS, RECHECK_MS };
