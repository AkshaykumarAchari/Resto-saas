'use strict';
const { applicationForRole, fixtureApplication } = require('./application-fixture.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID, randomBytes } = require('node:crypto');
const { io } = require('socket.io-client');
const { loadRuntimeConfig, initializeDatabase } = require('../config/runtime');
const { createSecurity, digest } = require('../security');
const { COMMANDS, EVENTS, RECHECK_MS } = require('../security-realtime');

test('actual Socket.IO enforces principals, tenant/session delivery and current revocation', { timeout: 180000 }, async t => {
  const config = loadRuntimeConfig(); const runtime = initializeDatabase(config); const db = runtime.db;
  const security = createSecurity({ db, config });
  // The test-only marker follows the real packet on the same ordered connection.
  // AsyncLocalStorage identifies the particular broadcast even when queues overlap.
  const broadcastTag = new (require('node:async_hooks').AsyncLocalStorage)();
  const prototype = require('socket.io').Socket.prototype;
  const send = prototype.emit;
  t.mock.method(prototype, 'emit', function (name, ...args) {
    const sent = send.call(this, name, ...args);
    const tag = broadcastTag.getStore();
    if (name === 'menu_updated' && tag) send.call(this, 'audit_barrier', tag);
    return sent;
  });
  let orderReadProbe;
  const observedDb = new Proxy(db, { get(target, key) {
    if (key !== 'runTransaction') {
      const value = Reflect.get(target, key);
      return typeof value === 'function' ? value.bind(target) : value;
    }
    return async (fn, options) => {
      const probe = orderReadProbe;
      if (!probe || probe.completed || !options?.readOnly) return target.runTransaction(fn, options);
      let recipient = false, reachedOrder = false;
      try {
        const result = await target.runTransaction(tx => fn({ get: async ref => {
          const doc = await tx.get(ref);
          if (ref.path === probe.sessionPath) recipient = true;
          if (recipient && ref.path === probe.orderPath) {
            reachedOrder = true;
            await probe.afterOrder();
          }
          return doc;
        } }), options);
        if (reachedOrder && probe.failDelivery) throw new Error('Synthetic read transaction failure');
        return result;
      } catch (error) {
        if (reachedOrder) probe.error = error;
        throw error;
      } finally {
        if (reachedOrder) { await probe.finish(); probe.completed = true; }
      }
    };
  } });
  const application = require('../server').createApplication({ db: observedDb, config });
  await new Promise(resolve => application.httpServer.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${application.httpServer.address().port}`;
  const suffix = randomUUID(); const a = `socket-a-${suffix}`; const b = `socket-b-${suffix}`;
  const password = randomBytes(24).toString('base64url'); const clients = [];
  const event = (socket, name, timeout = 6000, matches = () => true) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => { socket.off(name, listener); reject(new Error(`Timed out waiting for ${name}`)); }, timeout);
    const listener = value => { if (!matches(value)) return; socket.off(name, listener); clearTimeout(timer); socket.off(name, listener); resolve(value); };
    socket.on(name, listener);
  });
  const command = (socket, name, payload) => new Promise((resolve, reject) => {
    socket.timeout(6000).emit(name, payload, (error, result) => error ? reject(error) : resolve(result));
  });
  async function http(method, path, body, auth, application = fixtureApplication(auth?.cookie, path)) {
    const response = await fetch(base + path, { method, headers: { Origin: config.origins[0], 'Content-Type': 'application/json', 'X-Reztro-Client': application,
      ...(auth ? { Cookie: auth.cookie, 'X-Reztro-CSRF': auth.csrf, 'X-Reztro-Client': auth.client || application, ...(auth.sessionId ? { 'X-Reztro-Session': auth.sessionId } : {}) } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: response.status, data: await response.json(), cookies: response.headers.getSetCookie() };
  }
  async function account(tenant, role, actor = null) {
    const profileId = `${role}-${tenant}`; const login = `${profileId}@example.invalid`;
    await db.collection(role === 'owner' ? 'admins' : 'staff').doc(profileId).set({ restaurantId: tenant, name: role, restaurantTimezone: 'UTC' });
    const input = { login, password, restaurantId: tenant, role, [role === 'owner' ? 'adminId' : 'staffId']: profileId, reason: 'Disposable Socket.IO fixture' };
    await security.provision(input, actor, role === 'owner');
    // Use the actual HTTP credential route; no synthetic authentication bypass.
    const result = await http('POST', '/api/auth/admin-login', { email: login, password }, undefined, applicationForRole(role));
    assert.equal(result.status, 200);
    return { cookie: result.cookies[0].split(';')[0], csrf: result.data.csrfToken, principal: result.data.principal };
  }
  async function guest(tenant, name) {
    const tableId = `table-${tenant}-${name}`; const qrToken = randomBytes(16).toString('hex');
    await db.collection('tables').doc(tableId).set({ restaurantId: tenant, tableName: name, area: 'Floor', qrToken });
    const response = await fetch(base + '/api/sessions/join', { method: 'POST', headers: { Origin: config.origins[0], 'Content-Type': 'application/json', 'X-Reztro-Client': 'guest' },
      body: JSON.stringify({ restaurantId: tenant, tableDocId: tableId, qrToken, commandId: randomUUID() }) });
    assert.equal(response.status, 201); const result = await response.json();
    return { cookie: response.headers.getSetCookie()[0].split(';')[0], csrf: result.csrfToken, sessionId: result.sessionId,
      principal: result.principal, client: 'guest', tableId, tableNumber: name, tenant };
  }
  function make(auth, overrides = {}) {
    const socket = io(base, { autoConnect: false, forceNew: true, reconnection: false, timeout: 5000,
      transports: ['websocket'], extraHeaders: { Origin: config.origins[0], ...(auth ? { Cookie: auth.cookie } : {}) },
      auth: { client: auth?.client || fixtureApplication(auth?.cookie), sessionId: auth?.sessionId, csrfToken: auth?.csrf }, ...overrides });
    socket.received = []; socket.onAny((name, payload) => socket.received.push({ name, payload }));
    clients.push(socket); return socket;
  }
  async function connect(auth, overrides) {
    const socket = make(auth, overrides); const connected = event(socket, 'connect'); socket.connect(); await connected;
    const joined = event(socket, 'joined_restaurant');
    assert.equal((await command(socket, 'join_restaurant', { restaurantId: auth.principal.restaurantId })).ok, true);
    socket.joined = await joined; return socket;
  }
  async function rejectConnect(auth, overrides) {
    const socket = make(auth, overrides); const rejected = event(socket, 'connect_error'); socket.connect();
    const result = await rejected; assert.equal(socket.connected, false); socket.disconnect(); return result;
  }
  async function barrier(...sockets) {
    const tag = randomUUID();
    const waits = sockets.map(socket => event(socket, 'audit_barrier', 6000, value => value === tag));
    broadcastTag.run(tag, () => {
      for (const tenant of [a, b]) application.io.to('restaurant:' + tenant).emit('menu_updated');
    });
    await Promise.all(waits);
  }
  async function order(g, name = 'Meal') {
    const result = await http('POST', '/api/orders', { commandId: randomUUID(), restaurantId: g.tenant, tableNumber: g.tableNumber, sessionId: g.sessionId,
      name: 'Synthetic diner', phone: '1234567890', totalAmount: 10,
      items: [{ id: `item-${g.tenant}`, name, quantity: 1, price: 10 }] }, g);
    assert.equal(result.status, 201); return result.data;
  }
  try {
    const ownerA = await account(a, 'owner'); const ownerB = await account(b, 'owner');
    const actor = await security.authenticate(ownerA.cookie.split('=')[1]);
    const kitchen = await account(a, 'kitchen', actor); const waiter = await account(a, 'waiter', actor); const cashier = await account(a, 'cashier', actor);
    const ga = await guest(a, 'T1'); const ga2 = await guest(a, 'T2'); const gb = await guest(b, 'T1');
    for (const tenant of [a, b]) await db.collection('menuItems').doc(`item-${tenant}`).set({ restaurantId: tenant, name: 'Meal', price: '₹10', inStock: true });
    const assignment = db.collection('staffAssignments').doc(`assigned-${suffix}`);
    await assignment.set({ restaurantId: a, staffId: waiter.principal.staffId, area: 'Floor', tableDocId: ga.tableId, tableId: 'T1', date: new Date().toISOString().slice(0, 10) });
    let sa; let sb; let sk; let sw; let sc; let sg; let sg2; let sgb; let oa; let ob; let oa2;
    await t.test('valid staff/guest websocket and polling connections use server-derived rooms', async () => {
      sa = await connect(ownerA); sb = await connect(ownerB); sk = await connect(kitchen); sw = await connect(waiter);
      sc = await connect(cashier); sg = await connect(ga); sg2 = await connect(ga2); sgb = await connect(gb);
      assert.equal(sg.joined.room, `guest:${a}:${ga.sessionId}`);
      assert.match(sk.joined.room, /^staff:.*:kitchen:/);
      assert.notEqual(sa.joined.room, `restaurant:${a}`);
      const polling = await connect(ownerA, { transports: ['polling'] }); polling.disconnect();
    });
    await t.test('missing/forged auth, bad CSRF, spoofed claims and absent/foreign origins fail', async () => {
      assert.equal((await rejectConnect(null)).data.status, 401);
      assert.equal((await rejectConnect({ ...ownerA, cookie: 'reztro_admin=' + 'a'.repeat(64) })).data.status, 401);
      assert.equal((await rejectConnect(ownerA, { auth: { csrfToken: ownerA.csrf } })).data.status, 401);
      assert.equal((await rejectConnect(ownerA, { auth: { client: 'admin', csrfToken: 'b'.repeat(64) } })).data.status, 403);
      assert.equal((await rejectConnect(ownerA, { auth: { csrfToken: ownerA.csrf, role: 'owner', restaurantId: b } })).data.status, 400);
      for (const transports of [['websocket'], ['polling']]) {
        await rejectConnect(ownerA, { transports, extraHeaders: { Origin: 'https://untrusted.invalid', Cookie: ownerA.cookie } });
        await rejectConnect(ownerA, { transports, extraHeaders: { Cookie: ownerA.cookie } });
      }
      assert.equal((await rejectConnect({ ...ga, sessionId: ga2.sessionId })).data.status, 401);
    });
    await t.test('foreign tenant and arbitrary room/session joins are denied', async () => {
      for (const s of [sa, sk, sw, sg]) {
        const roomDenial = event(s, 'join_error');
        const ack = await command(s, 'join_restaurant', { restaurantId: b });
        assert.equal(ack.status, 403);
        assert.equal(Object.hasOwn(ack, 'scope'), false);
        assert.deepEqual(await roomDenial, { ...ack, scope: 'room' });
        assert.equal((await command(s, 'join_restaurant', { restaurantId: a, room: `restaurant:${b}` })).status, 403);
      }
      assert.equal((await command(sg, 'join_restaurant', { restaurantId: a, sessionId: ga2.sessionId })).status, 403);
      assert.equal((await command(sg, 'join_restaurant', { restaurantId: a, room: sa.joined.room })).status, 403);
    });
    await t.test('real HTTP orders deliver to authorized kitchen/floor/guest with tenant and session isolation', async () => {
      const received = [event(sa, 'new_order'), event(sk, 'new_order'), event(sw, 'new_order'), event(sg, 'new_order')];
      oa = await order(ga); const [, kitchenOrder, , guestOrder] = await Promise.all(received);
      assert.equal(kitchenOrder._id, oa._id); assert.equal(kitchenOrder.customerPhone, undefined);
      assert.equal(kitchenOrder.totalAmount, undefined); assert.equal(kitchenOrder.items[0].price, undefined);
      assert.equal(guestOrder.customerPhone, undefined); assert.equal(guestOrder.items[0].price, 10);
      const second = event(sg2, 'new_order'); oa2 = await order(ga2); await second;
      const foreign = event(sgb, 'new_order'); ob = await order(gb); await foreign;
      await barrier(sa, sb, sk, sw, sc, sg, sg2, sgb);
      for (const s of [sa, sk, sw, sc, sg, sg2]) assert.equal(s.received.some(e => e.name === 'new_order' && e.payload?._id === ob._id), false);
      assert.equal(sg.received.some(e => e.name === 'new_order' && e.payload?._id === oa2._id), false);
      assert.equal(sw.received.some(e => e.name === 'new_order' && e.payload?._id === oa2._id), false);
      assert.equal(sg2.received.some(e => e.name === 'new_order' && e.payload?._id === oa._id), false);
    });
    await t.test('authorized item readiness persists and reaches only scoped consumers', async () => {
      const originalSocket = sk.id;
      const orderRef = db.collection('orders').doc(oa._id);
      const unstarted = await orderRef.get();
      const refusal = event(sk, 'join_error');
      const denied = await command(sk, 'item_ready', { orderId: oa._id, itemName: 'Meal' });
      assert.equal(denied.code, 'INVALID_PREPARATION_TRANSITION');
      assert.equal(denied.status, 409);
      assert.deepEqual(await refusal, { ...denied, scope: 'operation' });
      assert.ok((await orderRef.get()).updateTime.isEqual(unstarted.updateTime));
      assert.equal((await http('PATCH', `/api/orders/${oa._id}/status`, { status: 'In-Progress', prepTime: 12 }, kitchen)).status, 200);
      const waits = [event(sk, 'item_ready'), event(sw, 'item_ready'), event(sg, 'item_ready')];
      assert.equal((await command(sk, 'item_ready', { orderId: oa._id, itemName: 'Meal' })).changed, true);
      assert.equal(sk.id, originalSocket);
      const payloads = await Promise.all(waits); assert.ok(payloads.every(p => p.orderId === oa._id));
      assert.ok(payloads.every(p => p.lineId === `${oa._id}:0` && p.eventId === payloads[0].eventId));
      assert.deepEqual((await db.collection('orders').doc(oa._id).get()).data().readyItemNames, ['Meal']);
      assert.equal((await command(sk, 'item_ready', { orderId: oa._id, itemName: 'Meal' })).changed, false);
      await barrier(sk, sw, sg);
      for (const socket of [sk, sw, sg]) assert.equal(socket.received.filter(e => e.name === 'item_ready' && e.payload.orderId === oa._id).length, 1);
      assert.equal((await command(sk, 'item_ready', { orderId: ob._id, itemName: 'Meal' })).status, 403);
      assert.equal((await command(sg, 'item_ready', { orderId: oa._id, itemName: 'Meal' })).status, 403);
      assert.equal((await db.collection('orders').doc(ob._id).get()).data().readyItemNames.length, 0);
    });
    await t.test('guest assistance and payment requests reach assigned floor/cashier only', async () => {
      const help = event(sw, 'waiter_call'); sg.emit('waiter_call', { restaurantId: a, tableNumber: 'T1' });
      assert.equal((await help).sessionId, ga.sessionId);
      const cash = event(sc, 'cash_payment_request'); sg.emit('cash_payment_request', { restaurantId: a, tableNumber: 'T1' }); await cash;
      const pending = event(sc, 'payment_pending');
      sg.emit('payment_confirmation_request', { restaurantId: a, tableNumber: 'T1', orderIds: [oa._id], method: 'Cash', amount: 10, orderNumber: 'socket-bill' });
      const claim = await pending;
      assert.equal(claim.sessionId, ga.sessionId);
      assert.equal(claim.amount, undefined);
      assert.equal(claim.orderNumber, oa.orderNumber);
      await barrier(sk, sw, sg, sg2);
      assert.equal(sk.received.some(e => ['waiter_call', 'cash_payment_request', 'payment_pending'].includes(e.name)), false);
      assert.equal(sw.received.some(e => e.name === 'payment_pending'), false);
      assert.equal(sg2.received.some(e => e.name === 'payment_pending'), false);
    });
    await t.test('every command denies foreign tenant payloads; deferred/unknown/admin escalation fail closed', async () => {
      for (const name of Object.keys(COMMANDS)) {
        const denied = await command(sa, name, { restaurantId: b, orderId: ob._id, sessionId: gb.sessionId, tableNumber: 'T1', orderIds: [ob._id], itemName: 'Meal' });
        assert.equal(denied.status, 403, name);
      }
      for (const name of ['helper_request', 'helper_accepted', 'helper_request_declined', 'end_helper_session']) assert.equal((await command(sa, name, { restaurantId: a })).code, 'FEATURE_DISABLED');
      for (const s of [sg, sk, sw]) assert.equal((await command(s, 'staff_confirm_payment', { restaurantId: a, tableNumber: 'T1', orderIds: [oa._id] })).status, 403);
      assert.equal((await command(sk, 'grant_owner', { restaurantId: a })).status, 403);
      assert.equal((await command(sg, 'waiter_call', { restaurantId: a, tableNumber: 'T2', sessionId: ga2.sessionId })).status, 403);
      assert.equal((await command(sc, 'staff_confirm_payment', { restaurantId: a, tableNumber: 'T1', orderIds: [oa._id, ob._id],
        amount: 10, method: 'Cash', commandId: randomUUID(), verifiedFullBill: true })).status, 403);
      assert.equal((await db.collection('payments').where('restaurantId', '==', b).get()).size, 0);
      assert.equal((await db.collection('helperSessions').where('restaurantId', '==', a).get()).size, 0);
    });
    await t.test('dashboard notifications and layout invalidations retain their authorized audiences', async () => {
      const notification = event(sa, 'new_notification');
      await require('../notificationEngine').createNotification(db, application.io, a, { title: 'Synthetic notice', message: 'Owner only', meta: { marker: suffix } });
      assert.equal((await notification).meta.marker, suffix);
      const layout = event(sw, 'layout_updated');
      assert.equal((await http('POST', `/api/areas/${a}`, { name: 'Additional floor' }, ownerA)).status, 201); await layout;
      await barrier(sk, sg, sg2, sb);
      for (const s of [sk, sg, sg2, sb]) assert.equal(s.received.some(e => e.name === 'new_notification' && e.payload?.meta?.marker === suffix), false);
    });
    await t.test('remaining event families, disabled emissions and leave/rejoin preserve recipient boundaries', async () => {
      const sockets = [sa, sb, sk, sw, sc, sg, sg2, sgb];
      const offsets = sockets.map(s => s.received.length);
      for (const name of ['staff_updated', 'analytics_update']) {
        const delivered = event(sa, name);
        application.io.to(`restaurant:${a}`).emit(name); await delivered;
      }
      for (const name of ['session_started', 'session_participant_joined']) {
        const delivered = Promise.all([event(sw, name), event(sg, name)]);
        application.io.to(`restaurant:${a}`).emit(name, { sessionId: ga.sessionId, name: 'Private participant' });
        const payloads = await delivered;
        assert.ok(payloads.every(p => p.sessionId === ga.sessionId && p.name === undefined));
      }
      const disabled = Object.keys(EVENTS).filter(name => EVENTS[name] === 'disabled');
      for (const name of disabled) application.io.to(`restaurant:${a}`).emit(name, { sessionId: ga.sessionId });
      assert.throws(() => application.io.to(`restaurant:${a}`).emit('unclassified_event'), /Unclassified/);
      assert.throws(() => application.io.to('global').emit('menu_updated'), /Tenant destination/);
      await barrier(...sockets);
      for (const [index, s] of sockets.entries()) {
        const delivered = s.received.slice(offsets[index]).map(e => e.name);
        assert.equal(delivered.some(name => disabled.includes(name)), false);
        if ([sb, sg, sg2, sgb, sk].includes(s)) {
          assert.equal(delivered.includes('staff_updated'), false);
          assert.equal(delivered.includes('analytics_update'), false);
        }
        if ([sb, sg2, sgb, sk].includes(s)) {
          assert.equal(delivered.includes('session_started'), false);
          assert.equal(delivered.includes('session_participant_joined'), false);
        }
      }
      assert.equal((await command(sg, 'leave_restaurant', { restaurantId: a })).ok, true);
      const before = sg.received.filter(e => e.name === 'menu_updated').length;
      await barrier(sa);
      assert.equal(sg.received.filter(e => e.name === 'menu_updated').length, before);
      assert.equal((await command(sg, 'join_restaurant', { restaurantId: a })).ok, true);
      await barrier(sg);
      assert.equal(sg.received.filter(e => e.name === 'menu_updated').length, before + 1);
    });
    await t.test('current assignment removal stops delivery and commands on an existing socket', async () => {
      await assignment.update({ disabled: true });
      const previous = sw.received.filter(e => e.name === 'order_updated').length;
      application.io.to(`restaurant:${a}`).emit('order_updated', oa);
      await barrier(sw, sk);
      assert.equal(sw.received.filter(e => e.name === 'order_updated').length, previous);
      assert.equal((await command(sw, 'waiter_call', { restaurantId: a, tableNumber: 'T1' })).status, 403);
      await assignment.update({ disabled: false });
    });
    await t.test('one order snapshot cannot combine a valid waiter identity with a later table grant', async () => {
      await barrier(sw, sk);
      const session = db.collection('authSessions').doc(digest(waiter.cookie.split('=')[1]));
      const change = (revokedAt, tableDocId) => db.batch().update(session, { revokedAt }).update(assignment, { tableDocId }).commit();
      let changes = 0;
      const probe = { sessionPath: session.path, orderPath: 'orders/' + oa2._id,
        afterOrder: async () => { await change(new Date(), ga2.tableId); changes++; },
        finish: () => change(null, ga.tableId) };
      const start = sw.received.length, kitchenStart = sk.received.length;
      orderReadProbe = probe;
      try {
        // T2 is granted atomically with revocation and removed atomically with restoration.
        // The recipient's real transaction has already read identity and order at the barrier.
        application.io.to('restaurant:' + a).emit('order_updated', oa2);
        await barrier(sw, sk);
        assert.equal(probe.completed, true); assert.equal(changes, 1); assert.equal(probe.error?.status, 403);
        assert.deepEqual(sw.received.slice(start).filter(e => e.name === 'order_updated'), []);
        const kitchenRows = sk.received.slice(kitchenStart).filter(e => e.name === 'order_updated').map(e => e.payload);
        assert.deepEqual(kitchenRows.map(row => row._id), [oa2._id]);
        assert.equal(kitchenRows[0].customerPhone, undefined); assert.equal(kitchenRows[0].totalAmount, undefined);
      } finally { orderReadProbe = undefined; }
      const delivered = event(sw, 'order_updated');
      application.io.to('restaurant:' + a).emit('order_updated', oa);
      const row = await delivered;
      assert.deepEqual([row._id, row.customerName, row.customerPhone, row.totalAmount],
        [oa._id, 'Synthetic diner', '1234567890', 10]);
    });
    await t.test('failed order read never publishes a prepared payload', async () => {
      await barrier(sw); const start = sw.received.length;
      const probe = { sessionPath: 'authSessions/' + digest(waiter.cookie.split('=')[1]), orderPath: 'orders/' + oa._id,
        afterOrder: async () => {}, finish: async () => {}, failDelivery: true };
      orderReadProbe = probe;
      try {
        const disconnected = event(sw, 'disconnect');
        application.io.to('restaurant:' + a).emit('order_updated', oa);
        await disconnected;
        assert.equal(probe.error?.message, 'Synthetic read transaction failure');
        assert.deepEqual(sw.received.slice(start).filter(e => ['order_updated', 'join_error'].includes(e.name)), []);
      } finally { orderReadProbe = undefined; }
      sw = await connect(waiter);
    });
    await t.test('cashier socket settlement retains final confirmation for the correct guest sitting', { timeout: 60000 }, async () => {
      // Capture packets even if delivery precedes the ack. The delivery deadline starts
      // after the contending writes finish, independently of Firestore lock retries.
      const offset = sg.received.length;
      const terminalEvent = name => sg.received.slice(offset).find(row =>
        row.name === name && row.payload?.sessionId === ga.sessionId)?.payload ??
        event(sg, name, 6000, payload => payload?.sessionId === ga.sessionId);
      const rows = await db.collection('orders').where('restaurantId', '==', a).where('sessionId', '==', ga.sessionId).get();
      const data = { restaurantId: a, sessionId: ga.sessionId, orderIds: rows.docs.map(doc => doc.id), method: 'Cash',
        amount: 10, commandId: randomUUID(), verifiedFullBill: true };
      const [socketResult, restResult] = await Promise.all([
        sc.emitWithAck('staff_confirm_payment', data),
        http('POST', `/api/payments/${a}`, { ...data, commandId: randomUUID() }, cashier),
      ]);
      const attempts = [socketResult, restResult.data];
      const settled = attempts.filter(result => result.ok);
      assert.equal(settled.length, 1, JSON.stringify(attempts));
      assert.equal(attempts.find(result => !result.ok).code, 'ALREADY_SETTLED');
      const [confirmed, closed] = await Promise.all([terminalEvent('payment_confirmed'), terminalEvent('session_closed')]);
      assert.equal(confirmed.amount, 10); assert.equal(confirmed.orderIds, undefined); assert.equal(confirmed.customerPhone, undefined);
      assert.equal(confirmed.paymentId, settled[0].paymentId); assert.equal(closed.sessionId, ga.sessionId);
      assert.equal((await db.collection('orders').doc(oa._id).get()).data().status, 'Paid');
      const prep = await http('PATCH', `/api/orders/${oa._id}/status`, { prepTime: 14 }, kitchen);
      assert.equal(prep.status, 200); assert.equal(prep.data.status, 'In-Progress');
      const persisted = (await db.collection('orders').doc(oa._id).get()).data();
      assert.equal(persisted.status, 'Paid'); assert.equal(persisted.preparationStatus, 'In-Progress');
      assert.equal(persisted.prepTime, 14);
      assert.equal((await db.collection('payments').where('orderIds', 'array-contains', oa._id).get()).size, 1);
      assert.equal((await command(sg, 'waiter_call', { restaurantId: a, tableNumber: 'T1' })).status, 401);
      await barrier(sg2, sb);
      assert.equal(sg2.received.some(e => e.name === 'payment_confirmed'), false);
      assert.equal(sb.received.some(e => e.name === 'payment_confirmed'), false);
      assert.equal((await db.collection('inventoryLogs').where('restaurantId', '==', a).get()).size, 0);
    });
    for (const name of ['payment_pending', 'payment_confirmed']) {
      await t.test(name + ' delivery uses one authorization snapshot and emits only the committed projection', async () => {
        const confirmed = name === 'payment_confirmed';
        const target = confirmed ? ga : ga2, meal = confirmed ? oa : oa2;
        const other = confirmed ? ga2 : ga;
        const session = db.collection('authSessions').doc(digest(waiter.cookie.split('=')[1]));
        const membership = db.collection('memberships').doc((await session.get()).data().membershipId);
        const savedGrants = (await membership.get()).data().grants || [];
        const paymentId = (await db.collection('tableSessions').doc(target.sessionId).get()).data().paymentId;
        const input = { restaurantId: a, sessionId: target.sessionId, orderIds: [meal._id], method: 'Cash',
          amount: 500, customerPhone: 'private', orderNumber: 'untrusted', ...(confirmed ? { paymentId } : {}) };
        const publish = data => application.io.to('restaurant:' + a).emit(name, data);
        const financial = (socket, start) => socket.received.slice(start).filter(row => row.name === name);
        const change = (revokedAt, tableDocId) => db.batch().update(session, { revokedAt }).update(assignment, { tableDocId }).commit();
        try {
          await membership.update({ grants: ['payment.settle'] });
          await assignment.update({ tableDocId: target.tableId });
          await barrier(sw, sk, sc, sb);
          const offsets = [sw, sk, sc, sb].map(socket => socket.received.length);
          publish(input); await barrier(sw, sk, sc, sb);
          const expected = { restaurantId: a, sessionId: target.sessionId, tableName: target.tableNumber,
            tableNumber: target.tableNumber, orderIds: [meal._id], method: 'Cash', orderNumber: meal.orderNumber };
          if (confirmed) Object.assign(expected, { amount: 10, paymentId,
            paidAt: (await db.collection('payments').doc(paymentId).get()).data().paidAt });
          for (const [i, socket] of [sw, sk, sc, sb].entries()) {
            assert.deepEqual(financial(socket, offsets[i]).map(row => row.payload), [sw, sc].includes(socket) ? [expected] : []);
          }
          let start = sw.received.length;
          const cashierStart = sc.received.length;
          publish(confirmed ? { ...input, paymentId: 'unrelated' } : { ...input, orderIds: [ob._id] });
          await barrier(sw, sc);
          assert.deepEqual(financial(sc, cashierStart), []);
          await membership.update({ grants: [] });
          publish(input); await barrier(sw);
          assert.deepEqual(financial(sw, start), []);
          await membership.update({ grants: ['payment.settle'] });
          await assignment.update({ tableDocId: other.tableId });
          start = sw.received.length;
          publish(input); await barrier(sw);
          assert.deepEqual(financial(sw, start), []);

          // Grant this table atomically with revocation after the snapshot has read identity and table.
          let changes = 0;
          const probe = { sessionPath: session.path, orderPath: 'tables/' + target.tableId,
            afterOrder: async () => { await change(new Date(), target.tableId); changes++; },
            finish: () => change(null, other.tableId) };
          orderReadProbe = probe;
          publish(input); await barrier(sw);
          assert.equal(probe.completed, true); assert.equal(changes, 1); assert.deepEqual(financial(sw, start), []);
          orderReadProbe = undefined;

          await assignment.update({ tableDocId: target.tableId });
          const failure = { sessionPath: session.path, orderPath: probe.orderPath, afterOrder: async () => {},
            finish: async () => {}, failDelivery: true };
          orderReadProbe = failure;
          const disconnected = event(sw, 'disconnect');
          publish(input); await disconnected;
          assert.equal(failure.error?.message, 'Synthetic read transaction failure');
          assert.deepEqual(sw.received.slice(start).filter(row => [name, 'join_error'].includes(row.name)), []);
        } finally {
          orderReadProbe = undefined;
          await change(null, ga.tableId);
          await membership.update({ grants: savedGrants });
          if (!sw.connected) sw = await connect(waiter);
        }
      });
    }
    for (const name of ['cash_payment_request', 'waiter_call', 'session_started', 'session_participant_joined', 'session_closed']) {
      await t.test(name + ' uses a single physical assignment snapshot for the actual recipient', async () => {
        const target = name === 'session_closed' ? ga : ga2;
        const outside = target === ga ? ga2.tableId : ga.tableId;
        const session = db.collection('authSessions').doc(digest(waiter.cookie.split('=')[1]));
        const change = (revokedAt, tableDocId) => db.batch().update(session, { revokedAt }).update(assignment, { tableDocId }).commit();
        const publish = () => application.io.to('restaurant:' + a).emit(name, { sessionId: target.sessionId,
          tableNumber: 'untrusted', orderIds: [oa._id], amount: 16, customerPhone: 'private' });
        const payloads = (socket, offset) => socket.received.slice(offset).filter(e => e.name === name).map(e => e.payload);
        try {
          await assignment.update({ tableDocId: outside });
          await barrier(sw, sk, sb);
          const offset = sw.received.length;
          const probe = { sessionPath: session.path, orderPath: 'tableSessions/' + target.sessionId,
            afterOrder: () => change(new Date(), target.tableId), finish: () => change(null, outside) };
          orderReadProbe = probe;
          publish(); await barrier(sw);
          assert.equal(probe.completed, true); assert.equal(probe.error?.status, 403);
          assert.deepEqual(payloads(sw, offset), []);
          orderReadProbe = undefined;
          await assignment.update({ tableDocId: target.tableId });
          const offsets = [sw, sk, sb].map(s => s.received.length);
          publish(); await barrier(sw, sk, sb);
          assert.deepEqual(payloads(sw, offsets[0]), [{ restaurantId: a, sessionId: target.sessionId,
            tableNumber: target.tableNumber, tableName: target.tableNumber }]);
          assert.deepEqual(payloads(sk, offsets[1]), []); assert.deepEqual(payloads(sb, offsets[2]), []);
        } finally {
          orderReadProbe = undefined;
          await change(null, ga.tableId);
        }
      });
    }
    await t.test('payment notices require management and owned notice in the same successful snapshot', async () => {
      const session = db.collection('authSessions').doc(digest(ownerA.cookie.split('=')[1]));
      const membership = db.collection('memberships').doc((await session.get()).data().membershipId);
      const closed = (await db.collection('tableSessions').doc(ga.sessionId).get()).data();
      const header = db.collection('payments').doc(closed.paymentId);
      const amount = (await header.get()).data().amount;
      const notice = db.collection('notifications').doc(closed.paymentId);
      const fields = (await notice.get()).data();
      assert.equal(fields.type, 'cash_payment');
      assert.deepEqual(fields.meta, { orderIds: [oa._id], method: 'Cash' });
      await barrier(sa, sw, sb);
      await notice.update({ restaurantId: b, internal: 'private' });
      const change = (role, restaurantId) => db.batch().update(membership, { role }).update(notice, { restaurantId }).commit();
      const publish = () => application.io.to('restaurant:' + a).emit('new_notification', { id: notice.id,
        restaurantId: a, meta: { customerPhone: 'untrusted' } });
      const notices = (s, n) => s.received.slice(n).filter(e => e.name === 'new_notification').map(e => e.payload);
      try {
        await barrier(sa, sw, sb);
        const offset = sa.received.length;
        const probe = { sessionPath: session.path, orderPath: membership.path,
          afterOrder: () => change('cashier', a), finish: () => change('owner', b) };
        orderReadProbe = probe;
        publish(); await barrier(sa);
        assert.equal(probe.completed, true); assert.equal(probe.error?.status, 403);
        assert.deepEqual(notices(sa, offset), []);
        orderReadProbe = undefined;
        await notice.update({ restaurantId: a });
        const offsets = [sa, sw, sb].map(s => s.received.length);
        publish(); await barrier(sa, sw, sb);
        assert.deepEqual(notices(sa, offsets[0]), [{ ...fields, restaurantId: a, id: notice.id }]);
        assert.deepEqual(notices(sw, offsets[1]), []); assert.deepEqual(notices(sb, offsets[2]), []);
        await header.update({ amount: amount + 1 });
        const inconsistent = sa.received.length;
        publish(); await barrier(sa);
        assert.deepEqual(notices(sa, inconsistent), []);
        await header.update({ amount });
        const failure = { sessionPath: session.path, orderPath: notice.path, failDelivery: true,
          afterOrder: async () => {}, finish: async () => {} };
        const start = sa.received.length;
        orderReadProbe = failure;
        const disconnected = event(sa, 'disconnect'); publish(); await disconnected;
        assert.equal(failure.completed, true); assert.equal(failure.error?.message, 'Synthetic read transaction failure');
        assert.deepEqual(sa.received.slice(start).filter(e => ['new_notification', 'join_error'].includes(e.name)), []);
      } finally {
        orderReadProbe = undefined;
        await change('owner', a);
        await header.update({ amount });
        await notice.set(fields);
        if (!sa.connected) sa = await connect(ownerA);
      }
    });
    const history = (auth, tenant = a, query = '') => http('GET', '/api/orders/history/' + tenant + query, undefined, auth);
    await t.test('assigned history and realtime agree across renames, reused labels and legacy parents', async () => {
      const orders = db.collection('orders');
      const saved = (await orders.doc(oa._id).get()).data();
      const own = await history(waiter);
      assert.deepEqual(own.data.orders.map(row => row._id), [oa._id]);
      assert.equal(own.data.orders[0].customerPhone, saved.customerPhone);
      const denied = await history(waiter, b);
      assert.equal(denied.status, 403); assert.equal(denied.data.orders, undefined);

      await db.collection('tables').doc(ga.tableId).update({ tableName: 'Renamed' });
      assert.equal((await assignment.get()).data().tableDocId, ga.tableId);
      await db.collection('tables').doc(ga2.tableId).update({ tableName: 'T1' });
      const rows = [
        { tableDocId: ga2.tableId, sessionId: ga2.sessionId },
        { sessionId: ga.sessionId }, { tableDocId: ga.tableId }, {},
        { tableDocId: ga.tableId, sessionId: ga2.sessionId },
        { tableDocId: ga.tableId, sessionId: gb.sessionId },
        { tableDocId: ga.tableId, sessionId: randomUUID() },
      ].map((refs, index) => ({ id: randomUUID(), data: { restaurantId: a, tableNumber: 'T1',
        customerPhone: 'private-' + index, totalAmount: 49, items: [], ...refs } }));
      const batch = db.batch();
      for (const row of rows) batch.create(orders.doc(row.id), row.data);
      await batch.commit();

      async function checkScope(expected) {
        const result = await history(waiter);
        assert.equal(result.status, 200); assert.deepEqual(Object.keys(result.data).sort(), ['ok', 'orders']);
        assert.deepEqual(result.data.orders.map(row => row._id).sort(), [...expected].sort());
        const start = sw.received.length;
        const testIds = [oa._id, oa2._id, ...rows.map(row => row.id)];
        for (const id of testIds) application.io.to('restaurant:' + a).emit('order_updated', { _id: id });
        await barrier(sw);
        const delivered = sw.received.slice(start).filter(e => e.name === 'order_updated').map(e => e.payload);
        assert.deepEqual(delivered.map(row => row._id).sort(), [...expected].sort());
        for (const row of rows) {
          assert.equal(JSON.stringify(result.data).includes(row.data.customerPhone), expected.includes(row.id));
          assert.equal(JSON.stringify(delivered).includes(row.data.customerPhone), expected.includes(row.id));
        }
      }
      await checkScope([oa._id, rows[1].id, rows[2].id]);
      await assignment.update({ tableDocId: ga2.tableId });
      await checkScope([oa2._id, rows[0].id]);
      for (const [auth, view] of [[ownerA, ''], [kitchen, '?view=kitchen']]) {
        const result = await history(auth, a, view);
        assert.deepEqual(result.data.orders.map(row => row._id).sort(), [oa._id, oa2._id, ...rows.map(row => row.id)].sort());
        const row = result.data.orders.find(order => order._id === rows[0].id);
        assert.equal(row.customerPhone, auth === kitchen ? undefined : 'private-0');
        assert.equal(row.totalAmount, auth === kitchen ? undefined : 49);
      }
      assert.deepEqual((await orders.doc(oa._id).get()).data(), saved);
      for (const row of rows) assert.deepEqual((await orders.doc(row.id).get()).data(), row.data);
    });
    await t.test('financial reviews require the current physical assignment and reviewer capability', async () => {
      const session = db.collection('authSessions').doc(digest(waiter.cookie.split('=')[1]));
      const membership = db.collection('memberships').doc((await session.get()).data().membershipId);
      const original = (await membership.get()).data().grants || [];
      async function missingSitting(refs) {
        const row = await db.collection('orders').add({ restaurantId: a, status: 'Ready', tableNumber: 'T1', ...refs });
        const result = await http('POST', '/api/payments/' + a, { commandId: randomUUID(), orderIds: [row.id],
          verifiedFullBill: true, amount: 16, method: 'Cash' }, ownerA);
        assert.equal(result.data.code, 'PAYMENT_RECONCILIATION_REQUIRED');
        const reviewId = result.data.error.match(/\(([a-f0-9]{64})\)/)[1];
        return { row, reviewId };
      }
      const get = (auth, reviewId, tenant = a) => http('GET', '/api/payments/' + tenant + '/review/' + reviewId, undefined, auth);
      const denied = result => {
        assert.equal(result.status, 403);
        for (const key of ['orderIds', 'sessionId', 'reason', 'reviewId']) assert.equal(result.data[key], undefined);
      };
      try {
        await membership.update({ grants: ['payment.settle'] });
        // T1 now names ga2. Historical orders on ga keep their original display label.
        const ambiguous = await missingSitting({}), old = await missingSitting({ tableDocId: ga.tableId });
        const current = await missingSitting({ tableDocId: ga2.tableId });
        assert.deepEqual((await get(ownerA, ambiguous.reviewId)).data.orderIds, [ambiguous.row.id]);
        denied(await get(waiter, ambiguous.reviewId)); denied(await get(waiter, old.reviewId));
        denied(await get(ownerB, current.reviewId, b));
        assert.deepEqual((await get(waiter, current.reviewId)).data, { ok: true, sessionId: null, orderIds: [current.row.id],
          reviewId: current.reviewId, reason: 'missing_sitting', state: 'review_required' });
        await assignment.update({ tableDocId: ga.tableId });
        denied(await get(waiter, current.reviewId));
        assert.deepEqual((await get(waiter, old.reviewId)).data.orderIds, [old.row.id]);
        await membership.update({ grants: [] });
        denied(await get(waiter, old.reviewId));
      } finally {
        await assignment.update({ tableDocId: ga2.tableId });
        await membership.update({ grants: original });
      }
    });
    await t.test('cash settlement fences an expired or replaced checkout across REST and socket', async () => {
      const diner = await guest(a, 'Hold-identity'), sid = diner.sessionId;
      const row = db.collection('orders').doc();
      await row.create({ restaurantId: a, sessionId: sid, status: 'New', totalAmount: 16, items: [] });
      const route = '/api/payments/' + a;
      const open = async () => (await http('POST', route + '/checkout', { action: 'hold', sessionId: sid }, cashier)).data;
      const first = await open();
      const intent = { commandId: randomUUID(), sessionId: sid, orderIds: [row.id], method: 'Cash', amount: 16, verifiedFullBill: true, holdId: first.holdId };
      const sitting = db.collection('tableSessions').doc(sid);
      await sitting.update({ 'checkoutHold.expiresAt': 1 });
      assert.equal((await command(sc, 'staff_confirm_payment', intent)).code, 'CHECKOUT_CHANGED');
      await row.update({ totalAmount: 20 });
      const second = await open();
      assert.notEqual(first.holdId, second.holdId); assert.deepEqual(first.orderIds, second.orderIds);
      assert.equal((await http('POST', route, intent, cashier)).data.code, 'CHECKOUT_CHANGED');
      assert.equal((await command(sc, 'staff_confirm_payment', { ...intent, holdId: undefined })).code, 'CHECKOUT_CHANGED');
      const payments = db.collection('payments').where('sessionId', '==', sid);
      assert.equal((await payments.get()).size, 0); assert.equal((await row.get()).data().status, 'New');
      const current = { ...intent, holdId: second.holdId, amount: 20 };
      const result = await command(sc, 'staff_confirm_payment', current);
      assert.equal(result.ok, true);
      const replay = await http('POST', route, current, cashier);
      assert.deepEqual(replay.data, { ...result, replayed: true });
      const saved = await payments.get();
      assert.equal(saved.size, 1); assert.equal(saved.docs[0].data().amountMinor, 2000);
      assert.equal(saved.docs[0].data().holdId, second.holdId);
      assert.equal((await row.get()).data().paymentId, result.paymentId);
    });
    await t.test('historical payment evidence withdraws a verified bill without rewriting the order', async () => {
      const diner = await guest(a, 'Historical-marker'), sid = diner.sessionId;
      const row = db.collection('orders').doc();
      const source = { restaurantId: a, sessionId: sid, status: 'Ready', totalAmount: 16, items: [] };
      await row.create(source);
      const route = '/api/payments/' + a;
      const open = () => http('POST', route + '/checkout', { action: 'hold', sessionId: sid }, cashier);
      const first = await open();
      await db.collection('billingConfig').doc(a).set({ restaurantId: a, header: { upiId: 'fixture@bank' } });
      const verify = await http('POST', route + '/checkout', { action: 'verify-upi', sessionId: sid,
        holdId: first.data.holdId, verifiedFullBill: true, amount: 16 }, cashier);
      assert.equal(verify.data.amountMinor, 1600);
      const historical = '2020-01-01T10:00:00.000Z';
      await row.update({ paidAt: historical });
      const bill = path => http('GET', '/api/sessions/' + sid + '/' + path, undefined, diner);
      assert.deepEqual((await bill('bill')).data.orders, []);
      assert.deepEqual((await bill('upi')).data, { ok: true, payment: null });
      assert.deepEqual((await bill('receipt')).data, { ok: true, receipt: null });
      const intent = { commandId: randomUUID(), holdId: first.data.holdId, sessionId: sid, orderIds: [row.id],
        amount: 16, method: 'UPI', verifiedFullBill: true };
      for (const result of [await open(), await open(), await http('POST', route, intent, cashier)]) {
        assert.equal(result.status, 409); assert.equal(result.data.code, 'PAYMENT_RECONCILIATION_REQUIRED');
      }
      const reviews = await db.collection('paymentReviews').where('sessionId', '==', sid).get();
      assert.equal(reviews.size, 1); assert.equal(reviews.docs[0].data().restaurantId, a);
      assert.equal((await db.collection('payments').where('sessionId', '==', sid).get()).size, 0);
      assert.deepEqual((await row.get()).data(), { ...source, paidAt: historical });
      const sitting = db.collection('tableSessions').doc(sid);
      await row.set(source);
      await sitting.update({ paymentId: 'missing-original', paidAt: historical });
      for (const result of [await open(), await http('POST', route, intent, cashier)]) {
        assert.equal(result.data.code, 'PAYMENT_RECONCILIATION_REQUIRED');
      }
      assert.equal((await sitting.get()).data().paidAt, historical);
      assert.equal((await bill('upi')).data.payment, null);
      assert.equal((await db.collection('paymentReviews').where('sessionId', '==', sid).get()).size, 1);
      assert.equal((await db.collection('payments').where('sessionId', '==', sid).get()).size, 0);
      await sitting.update({ paymentId: null, paidAt: null });
      const historicPayment = { restaurantId: a, sessionId: sid, paidAt: historical };
      const originalPayment = await db.collection('payments').add(historicPayment);
      assert.equal((await open()).data.code, 'PAYMENT_RECONCILIATION_REQUIRED');
      assert.equal((await http('POST', route, intent, cashier)).data.code, 'PAYMENT_RECONCILIATION_REQUIRED');
      assert.equal((await db.collection('payments').where('sessionId', '==', sid).get()).size, 1);
      assert.deepEqual((await originalPayment.get()).data(), historicPayment);
      const canonical = db.collection('payments').doc('sitting-' + digest(JSON.stringify([a, sid])));
      await canonical.create({ ...historicPayment, paymentId: canonical.id });
      const countBefore = (await db.collection('payments').where('sessionId', '==', sid).get()).size;
      assert.equal((await open()).data.code, 'PAYMENT_RECONCILIATION_REQUIRED');
      assert.equal((await http('POST', route, intent, cashier)).data.code, 'PAYMENT_RECONCILIATION_REQUIRED');
      assert.equal((await bill('upi')).data.payment, null);
      assert.equal((await db.collection('payments').where('sessionId', '==', sid).get()).size, countBefore);
      assert.equal((await db.collection('paymentReviews').where('sessionId', '==', sid).get()).size, 1);
      assert.deepEqual((await canonical.get()).data(), { ...historicPayment, paymentId: canonical.id });
    });
    await t.test('sitting-only legacy meal settles the external 1600 paise bill once and preserves redemption history', async () => {
      const diner = await guest(a, 'Legacy-bill');
      const sid = diner.sessionId, orders = db.collection('orders');
      const meal = orders.doc(), adjustment = orders.doc();
      const items = [{ id: 'meal', name: 'Meal', price: 10, quantity: 2 }];
      const redemption = { restaurantId: a, sessionId: sid, tableDocId: diner.tableId, status: 'Redeemed',
        totalAmount: 0, items: [], discountApplied: 4, pointsRedeemed: 8, consumed: false };
      await meal.create({ restaurantId: a, sessionId: sid, status: 'New', totalAmount: 20, items });
      await adjustment.create(redemption);
      const bill = await http('GET', '/api/sessions/' + sid + '/bill', undefined, cashier);
      assert.equal(bill.status, 200); assert.deepEqual(bill.data.orders.map(row => row._id), [meal.id]);
      assert.deepEqual(bill.data.items, items);
      const floor = await http('GET', '/api/tables/active/' + a, undefined, cashier);
      const card = floor.data.tables.find(row => row.sessionId === sid);
      assert.deepEqual([card.tableTotalAmount, card.pendingDiscount, card.pendingPointsRedeemed], [20, 4, 8]);
      const route = '/api/payments/' + a, checkout = route + '/checkout';
      await db.collection('billingConfig').doc(a).set({ restaurantId: a, header: { upiId: 'fixture@bank' } });
      const hold = await http('POST', checkout, { sessionId: sid, action: 'hold' }, cashier);
      assert.equal(hold.status, 200); assert.deepEqual(hold.data.orderIds, [meal.id]);
      const verified = await http('POST', checkout, { sessionId: sid, action: 'verify-upi', holdId: hold.data.holdId,
        amount: 16, verifiedFullBill: true }, cashier);
      assert.equal(verified.status, 200); assert.equal(verified.data.amountMinor, 1600);
      const upi = await http('GET', '/api/sessions/' + sid + '/upi', undefined, diner);
      assert.equal(upi.data.payment.amountMinor, 1600); assert.equal(new URL(upi.data.payment.url).searchParams.get('am'), '16.00');
      const intent = { commandId: randomUUID(), sessionId: sid, orderIds: [meal.id], amount: 16,
        method: 'UPI', verifiedFullBill: true, upiVerificationId: hold.data.holdId };
      const settled = await http('POST', route, intent, cashier);
      assert.equal(settled.status, 200); assert.equal(settled.data.replayed, false);
      const replay = await command(sc, 'staff_confirm_payment', intent);
      const recovered = await http('GET', route + '/' + intent.commandId, undefined, cashier);
      assert.deepEqual(replay, { ...settled.data, replayed: true }); assert.deepEqual(recovered.data, replay);
      const receipt = await http('GET', '/api/sessions/' + sid + '/receipt', undefined, diner);
      assert.deepEqual(receipt.data, { ok: true, receipt: { paidAt: settled.data.paidAt } });
      const payments = await db.collection('payments').where('sessionId', '==', sid).get();
      assert.equal(payments.size, 1); const stored = payments.docs[0].data();
      assert.deepEqual([stored.orderIds, stored.amountMinor, stored.paymentId], [[meal.id], 1600, settled.data.paymentId]);
      assert.equal((await db.collection('paymentReviews').where('sessionId', '==', sid).get()).size, 0);
      const paid = (await meal.get()).data();
      assert.deepEqual([paid.items, paid.totalAmount, paid.status, paid.preparationStatus], [items, 20, 'Paid', 'New']);
      assert.deepEqual((await adjustment.get()).data(), redemption);
    });
    await t.test('historical evidence gives the same receipt, command replay and confirmed event decision', async () => {
      const diner = await guest(a, 'Receipt-evidence'), sid = diner.sessionId;
      const meal = db.collection('orders').doc();
      await meal.create({ restaurantId: a, sessionId: sid, status: 'New', items: [], totalAmount: 20, orderNumber: 'P-B' });
      const route = '/api/payments/' + a;
      const intent = { commandId: randomUUID(), sessionId: sid, orderIds: [meal.id], method: 'UPI', amount: 16, verifiedFullBill: true };
      const settled = await http('POST', route, intent, cashier);
      assert.equal(settled.status, 200);
      const { paymentId, paidAt } = settled.data;
      const header = db.collection('payments').doc(paymentId);
      const sitting = db.collection('tableSessions').doc(sid);
      const receipt = () => http('GET', '/api/sessions/' + sid + '/receipt', undefined, diner);
      const recover = () => http('GET', route + '/' + intent.commandId, undefined, cashier);
      const commands = db.collection('paymentCommands').where('result.paymentId', '==', paymentId);
      const reviews = db.collection('paymentReviews').where('sessionId', '==', sid);
      const payments = db.collection('payments').where('sessionId', '==', sid);
      const saved = (await header.get()).data(), paid = (await meal.get()).data();
      const closed = (await sitting.get()).data(), originalCommand = (await commands.get()).docs[0];
      assert.deepEqual([saved.amount, saved.amountMinor, paid.status, paid.preparationStatus], [16, 1600, 'Paid', 'New']);
      const confirmation = async () => {
        const offset = sc.received.length;
        application.io.to('restaurant:' + a).emit('payment_confirmed', { restaurantId: a, sessionId: sid, paymentId });
        await barrier(sc);
        return sc.received.slice(offset).filter(e => e.name === 'payment_confirmed' && e.payload.sessionId === sid).map(e => e.payload);
      };
      await barrier(sc);
      assert.deepEqual(await confirmation(), [{ restaurantId: a, sessionId: sid, tableName: diner.tableNumber,
        tableNumber: diner.tableNumber, method: 'UPI', orderIds: [meal.id], orderNumber: paid.orderNumber, paymentId, paidAt, amount: 16 }]);
      assert.deepEqual((await receipt()).data, { ok: true, receipt: { paidAt } });
      let reviewId;
      for (const [headerFields, orderFields] of [
        [{ amount: 20 }, {}], [{ orderIds: [randomUUID()] }, {}], [{ orderIds: [ob._id] }, {}],
        [{}, { sessionId: ga2.sessionId }], [{}, { tableDocId: ga2.tableId }], [{}, { financialStatus: 'Unpaid' }],
        [{}, { paymentId: 'another-payment' }], [{}, { paidAt: '2000-01-01T00:00:00Z' }],
        [{ orderIds: [meal.id, meal.id] }, {}], [{ orderIds: ['bad/id'] }, {}],
      ]) {
        const historical = { ...saved, ...headerFields }, order = { ...paid, ...orderFields };
        await db.batch().set(header, historical).set(meal, order).commit();
        const before = (await reviews.get()).docs.map(doc => doc.updateTime);
        const guestResponse = await receipt();
        assert.equal(guestResponse.status, 200); assert.deepEqual(guestResponse.data, { ok: true, receipt: null });
        const staff = await recover();
        assert.equal(staff.status, 409); assert.equal(staff.data.code, 'PAYMENT_RECONCILIATION_REQUIRED');
        assert.equal(staff.data.paymentId, undefined);
        assert.deepEqual(await confirmation(), []);
        assert.deepEqual((await reviews.get()).docs.map(doc => doc.updateTime), before);
        const replay = await command(sc, 'staff_confirm_payment', intent);
        assert.equal(replay.status, 409); assert.equal(replay.code, 'PAYMENT_RECONCILIATION_REQUIRED');
        assert.equal(replay.paymentId, undefined);
        if (!reviewId) {
          const fresh = await http('POST', route, { ...intent, commandId: randomUUID() }, cashier);
          assert.equal(fresh.status, 409); assert.equal(fresh.data.code, replay.code);
        }
        const flagged = await reviews.get(); assert.equal(flagged.size, 1);
        reviewId ??= flagged.docs[0].id;
        assert.equal(flagged.docs[0].id, reviewId); assert.ok(replay.message.includes(reviewId));
        assert.equal(flagged.docs[0].data().restaurantId, a);
        assert.deepEqual(flagged.docs[0].data().orderIds, []);
        assert.deepEqual((await payments.get()).docs.map(doc => doc.id), [paymentId]);
        assert.deepEqual((await header.get()).data(), historical);
        assert.deepEqual((await meal.get()).data(), order);
        assert.deepEqual((await sitting.get()).data(), closed);
        assert.deepEqual((await commands.get()).docs.map(doc => doc.data()), [originalCommand.data()]);
      }
    });

    await t.test('malformed ownership after verification withdraws UPI and creates one authorized review', async () => {
      const diner = await guest(a, 'Changed-bill'), sid = diner.sessionId, ref = db.collection('orders').doc();
      const row = { restaurantId: a, sessionId: sid, status: 'Ready', totalAmount: 16, items: [], customerPhone: 'private-contact' };
      await ref.create(row);
      const route = '/api/payments/' + a;
      const checkout = (action, auth, fields = {}) => http('POST', route + '/checkout', { action, sessionId: sid, ...fields }, auth);
      const hold = await checkout('hold', cashier);
      assert.deepEqual(hold.data.orderIds, [ref.id]);
      assert.equal((await checkout('verify-upi', cashier, { holdId: hold.data.holdId, verifiedFullBill: true, amount: 16 })).status, 200);
      await ref.update({ tableDocId: '' });
      assert.deepEqual((await http('GET', '/api/sessions/' + sid + '/upi', undefined, diner)).data, { ok: true, payment: null });
      assert.deepEqual((await http('GET', '/api/sessions/' + sid + '/bill', undefined, cashier)).data.orders, []);
      const reviews = db.collection('paymentReviews').where('sessionId', '==', sid);
      for (const other of [diner, ownerB, waiter]) assert.equal((await checkout('hold', other)).status, 403);
      assert.equal((await reviews.get()).size, 0);
      const confirmation = await http('POST', route, { commandId: randomUUID(), sessionId: sid, orderIds: [ref.id], amount: 16,
        method: 'UPI', verifiedFullBill: true, upiVerificationId: hold.data.holdId }, cashier);
      const attempts = await Promise.all([checkout('hold', cashier), checkout('hold', cashier)]);
      const snapshot = await reviews.get(); assert.equal(snapshot.size, 1);
      const review = snapshot.docs[0];
      for (const result of [confirmation, ...attempts]) {
        assert.equal(result.status, 409); assert.equal(result.data.code, 'PAYMENT_RECONCILIATION_REQUIRED');
        assert.ok(result.data.error.includes(review.id)); assert.ok(!JSON.stringify(result.data).includes(row.customerPhone));
        assert.ok(!JSON.stringify(result.data).includes(ref.id));
      }
      assert.equal(review.data().restaurantId, a); assert.deepEqual(review.data().orderIds, []);
      const lookup = await http('GET', route + '/review/' + review.id, undefined, cashier);
      assert.deepEqual(lookup.data, { ok: true, reviewId: review.id, sessionId: sid, orderIds: [],
        reason: 'historical_payment_or_order_state', state: 'review_required' });
      assert.equal((await db.collection('payments').where('sessionId', '==', sid).get()).size, 0);
      assert.deepEqual((await ref.get()).data(), { ...row, tableDocId: '' });
    });
    await t.test('bill, floor and history exclude conflicting orders before projection and aggregation', async () => {
      const diner = await guest(a, 'Ownership-check');
      const table = diner.tableId, sid = diner.sessionId, collection = db.collection('orders');
      const rows = [
        ['New', table, 2, 16], ['Ready', null, 3, 24], ['New', ga2.tableId, 50, 400],
        ['Redeemed', table, 0, 4], ['Redeemed', ga2.tableId, 0, 70],
      ].map(([status, tableDocId, quantity, amount], i) => ({
        ref: collection.doc(), data: { restaurantId: a, sessionId: sid, tableNumber: diner.tableNumber, ...(tableDocId && { tableDocId }),
          status, customerName: 'Customer ' + i, customerPhone: 'contact-' + i, totalAmount: amount,
          items: [{ id: 'dish', name: 'Dish', price: 8, quantity }], discountApplied: status === 'Redeemed' ? amount : 0,
          pointsRedeemed: status === 'Redeemed' ? amount * 2 : 0 },
      }));
      const batch = db.batch();
      rows.forEach(row => batch.create(row.ref, row.data)); await batch.commit();
      await assignment.update({ tableDocId: diner.tableId });
      try {
        const valid = rows.slice(0, 2);
        const ids = list => list.map(r => r._id).sort();
        const details = list => list.map(r => [r._id, r.customerName, r.customerPhone, r.totalAmount, r.items, r.discountApplied])
          .sort((x, y) => x[0].localeCompare(y[0]));
        const expected = details(valid.map(r => ({ ...r.data, _id: r.ref.id })));
        const h = await history(waiter);
        assert.deepEqual(ids(h.data.orders), [...valid, rows[3]].map(r => r.ref.id).sort());
        assert.deepEqual(details(h.data.orders.filter(r => r.status !== 'Redeemed')), expected);
        for (const reader of [waiter, ownerA]) {
          const bill = await http('GET', '/api/sessions/' + sid + '/bill', undefined, reader);
          assert.equal(bill.status, 200); assert.deepEqual(details(bill.data.orders), expected);
          assert.deepEqual(bill.data.items, [{ id: 'dish', name: 'Dish', price: 8, quantity: 5 }]);
          const floor = await http('GET', '/api/tables/active/' + a, undefined, reader);
          const card = floor.data.tables.find(row => row.sessionId === sid);
          assert.deepEqual(details(card.orders), expected);
          assert.deepEqual(card.items.map(i => i.quantity).sort(), [2, 3]);
          assert.equal(card.tableTotalAmount, 40); assert.equal(card.pendingDiscount, 4);
          assert.equal(card.pendingPointsRedeemed, 8);
        }
        const guestBill = await http('GET', '/api/sessions/' + sid + '/bill', undefined, diner);
        assert.deepEqual(ids(guestBill.data.orders), valid.map(r => r.ref.id).sort());
        assert.ok(guestBill.data.orders.every(r => r.customerPhone === undefined && r.customerName === undefined));
        const settlement = await http('POST', '/api/payments/' + a, { restaurantId: a, sessionId: sid,
          orderIds: valid.map(r => r.ref.id), amount: 40, verifiedFullBill: true, method: 'Cash', commandId: randomUUID() }, cashier);
        assert.equal(settlement.status, 409); assert.equal(settlement.data.code, 'PAYMENT_RECONCILIATION_REQUIRED');
        assert.equal((await db.collection('payments').where('sessionId', '==', sid).get()).size, 0);
        for (const row of rows) assert.deepEqual((await row.ref.get()).data(), row.data);
      } finally { await assignment.update({ tableDocId: ga2.tableId }); }
    });
    for (const client of ['guest', 'staff']) await t.test(client + ' order replay verifies physical ownership before returning or dispatching', async () => {
      const diner = await guest(a, 'Replay-' + client);
      const guestSocket = await connect(diner);
      const recipients = [sa, sk, sw, guestSocket];
      const savedAssignment = (await assignment.get()).data().tableDocId;
      try {
        await assignment.update({ tableDocId: diner.tableId });
        const auth = client === 'guest' ? diner : waiter;
        const body = { restaurantId: a, tableNumber: diner.tableNumber, sessionId: diner.sessionId, commandId: randomUUID(),
          name: 'Replay fixture', phone: '9000000001', items: [{ id: 'item-' + a, quantity: 1 }] };
        const submit = (fields = {}) => http('POST', '/api/orders', { ...body, ...fields }, auth);
        const created = await submit();
        assert.equal(created.status, 201);
        const id = created.data._id, ref = db.collection('orders').doc(id);
        const stored = (await ref.get()).data();
        assert.equal(stored.tableDocId, diner.tableId); assert.equal(stored.customerPhone, body.phone);
        const checkout = await http('POST', '/api/payments/' + a + '/checkout', { action: 'hold', sessionId: diner.sessionId }, cashier);
        assert.equal(checkout.status, 200); assert.deepEqual(checkout.data.orderIds, [id]);
        const blocked = await submit({ commandId: randomUUID() });
        assert.equal(blocked.status, 409); assert.equal(blocked.data.code, 'CHECKOUT_IN_PROGRESS');
        const paymentState = await db.collection('payments').where('sessionId', '==', diner.sessionId).get();
        const financialConflict = event(sc, 'join_error');
        const refusedSettlement = await command(sc, 'staff_confirm_payment', {
          orderIds: [id], sessionId: diner.sessionId, commandId: randomUUID(), holdId: randomUUID(),
          method: 'Cash', amount: 10, verifiedFullBill: true,
        });
        assert.equal(refusedSettlement.status, 409);
        assert.equal(refusedSettlement.code, 'CHECKOUT_CHANGED');
        assert.deepEqual(await financialConflict, { ...refusedSettlement, scope: 'operation' });
        assert.equal((await db.collection('payments').where('sessionId', '==', diner.sessionId).get()).size, paymentState.size);
        assert.deepEqual((await ref.get()).data(), stored);
        if (client === 'staff') {
          await assignment.update({ tableDocId: ga2.tableId });
          const reassigned = await submit();
          assert.equal(reassigned.status, 403); assert.equal(reassigned.data.code, 'FORBIDDEN');
          assert.deepEqual(Object.keys(reassigned.data).sort(), ['code', 'error', 'ok']);
          await assignment.update({ tableDocId: diner.tableId });
        }
        const replay = await submit();
        assert.equal(replay.status, 200); assert.deepEqual(replay.data, created.data);
        const { tableDocId, ...legacy } = stored;
        legacy.tableNumber = 'Previous label';
        await ref.set(legacy);
        const historical = await submit();
        const expected = { ...created.data, tableNumber: legacy.tableNumber };
        delete expected.tableDocId;
        assert.equal(historical.status, 200); assert.deepEqual(historical.data, expected);

        const outbox = db.collection('orderOutbox').doc(id);
        // An unsent entry makes accidental dispatch observable even on an otherwise idempotent replay.
        await outbox.update({ sent: false, dueAt: 0 });
        const receipt = db.collection('sessionCommands').doc(stored.commandReceiptId);
        const effects = async () => {
          const queries = [db.collection('sessionCommands').where('sessionId', '==', diner.sessionId),
            db.collection('securityAudit').where('tableSessionId', '==', diner.sessionId).where('event', '==', 'order_created'),
            db.collection('notifications').where('restaurantId', '==', a).where('type', '==', 'new_order')];
          const docs = await Promise.all([receipt, outbox, db.collection('tableSessions').doc(diner.sessionId)].map(r => r.get()));
          const sets = await Promise.all(queries.map(q => q.get()));
          return { docs: docs.map(d => [d.data(), d.updateTime]), sets: sets.map(s => s.docs.map(d => [d.id, d.updateTime])) };
        };
        const before = await effects();
        assert.equal(before.docs[0][0].orderId, id);
        assert.deepEqual(before.sets[1].map(([key]) => key), ['order-' + id]);
        assert.ok(before.sets[2].some(([key]) => key === 'order-' + id));
        await barrier(...recipients);
        const offsets = recipients.map(s => s.received.length);
        const orders = db.collection('orders').where('sessionId', '==', diner.sessionId);
        for (const fields of [{ tableDocId: ga2.tableId }, { tableDocId: null }, { tableDocId: '' }, { tableDocId: {} },
          { restaurantId: b }, { sessionId: ga2.sessionId }, null]) {
          if (fields) await ref.set({ ...stored, ...fields });
          else await ref.delete();
          const original = await ref.get();
          const denied = await submit();
          assert.equal(denied.status, 409);
          assert.deepEqual(denied.data, { ok: false, code: 'ORDER_RECONCILIATION_REQUIRED', error: 'Order recovery requires staff review' });
          const after = await ref.get();
          assert.deepEqual(after.data(), original.data()); assert.deepEqual(after.updateTime, original.updateTime);
          assert.deepEqual((await orders.get()).docs.map(d => d.id), original.data()?.sessionId === diner.sessionId ? [id] : []);
        }
        const conflict = await submit({ items: [{ id: 'item-' + a, quantity: 2 }] });
        assert.equal(conflict.status, 409); assert.equal(conflict.data.code, 'COMMAND_CONFLICT');
        await barrier(...recipients);
        for (const [index, socket] of recipients.entries()) {
          assert.deepEqual(socket.received.slice(offsets[index]).filter(e => ['new_order', 'new_notification'].includes(e.name)), []);
        }
        assert.deepEqual(await effects(), before);
      } finally {
        guestSocket.disconnect();
        await assignment.update({ tableDocId: savedAssignment });
      }
    });
    await t.test('history window contains 150 authorized rows independent of hidden orders and metadata', async () => {
      const orders = db.collection('orders'); const batch = db.batch(); const expected = [];
      const sittings = Array.from({ length: 31 }, () => randomUUID());
      for (const id of sittings) batch.create(db.collection('tableSessions').doc(id), {
        restaurantId: a, tableDocId: ga2.tableId, tableName: 'Historical', status: 'closed' });
      for (let i = 0; i < 151; i++) {
        const suffixId = suffix + '-' + String(i).padStart(3, '0');
        const id = '-1-' + suffixId;
        if (i < 150) expected.push(id);
        const refs = i % 2 ? { sessionId: sittings[i % sittings.length] } : { tableDocId: ga2.tableId };
        batch.create(orders.doc(id), { restaurantId: a, ...refs,
          tableNumber: 'Old name', receivedAt: new Date(i * 1000).toISOString() });
        // Early document IDs include contradictory parents returned by the table query.
        batch.create(orders.doc('-0-' + suffixId), { restaurantId: a, tableDocId: ga2.tableId, sessionId: ga.sessionId,
          tableNumber: 'T1', customerPhone: 'private-window' });
      }
      await batch.commit();
      const result = await history(waiter);
      assert.equal(result.status, 200); assert.deepEqual(Object.keys(result.data).sort(), ['ok', 'orders']);
      assert.deepEqual(result.data.orders.map(row => row._id), expected.reverse());
      assert.equal(JSON.stringify(result.data).includes('private-window'), false);
    });
    await t.test('truncated full-bill membership suppresses guest and staff receipts and actual recipient delivery', async () => {
      const diner = await guest(a, 'Full-bill-membership'), sid = diner.sessionId;
      const orders = db.collection('orders'); const meal = orders.doc(), second = orders.doc(), adjustment = orders.doc();
      await db.batch().create(meal, { restaurantId: a, sessionId: sid, status: 'New', items: [], totalAmount: 10, orderNumber: 'Full-1' })
        .create(second, { restaurantId: a, sessionId: sid, status: 'New', items: [], totalAmount: 10, orderNumber: 'Full-2' })
        .create(adjustment, { restaurantId: a, sessionId: sid, tableDocId: diner.tableId, status: 'Redeemed', totalAmount: 0, items: [], discountApplied: 4, pointsRedeemed: 8 }).commit();
      const route = '/api/payments/' + a;
      const intent = { commandId: randomUUID(), sessionId: sid, orderIds: [meal.id, second.id], method: 'UPI', amount: 16, verifiedFullBill: true };
      const settled = await http('POST', route, intent, cashier); assert.equal(settled.status, 200, JSON.stringify(settled.data));
      const { paymentId, paidAt } = settled.data;
      const header = db.collection('payments').doc(paymentId), outbox = db.collection('paymentOutbox').doc(paymentId), notice = db.collection('notifications').doc(paymentId);
      const receipt = () => http('GET', '/api/sessions/' + sid + '/receipt', undefined, diner);
      const recover = () => http('GET', route + '/' + intent.commandId, undefined, cashier);
      // Let the initial durable worker finish before making the disposable historical fixture inconsistent.
      const deadline = Date.now() + 6000;
      while (!(await outbox.get()).data()?.sent && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 50));
      assert.equal((await outbox.get()).data().sent, true);
      await barrier(sc, sa);
      const originalNotice = (await notice.get()).data(); assert.ok(originalNotice);
      const originalHeader = (await header.get()).data();
      const projected = async () => {
        const start = [sc.received.length, sa.received.length];
        application.io.to('restaurant:' + a).emit('payment_confirmed', { restaurantId: a, sessionId: sid, paymentId });
        application.io.to('restaurant:' + a).emit('new_notification', { restaurantId: a, id: notice.id });
        await barrier(sc, sa);
        return [sc.received.slice(start[0]).filter(e => e.name === 'payment_confirmed' && e.payload.sessionId === sid),
          sa.received.slice(start[1]).filter(e => e.name === 'new_notification' && e.payload.id === notice.id)];
      };
      assert.deepEqual((await receipt()).data, { ok: true, receipt: { paidAt } });
      assert.deepEqual(new Set((await recover()).data.orderIds), new Set(intent.orderIds));
      const [confirmations, notices] = await projected();
      assert.equal(confirmations.length, 1);
      assert.equal(confirmations[0].payload.amount, 16);
      assert.equal(confirmations[0].payload.paymentId, paymentId);
      assert.deepEqual(new Set(confirmations[0].payload.orderIds), new Set(intent.orderIds));
      assert.equal(notices.length, 1);
      assert.deepEqual(new Set(notices[0].payload.meta.orderIds), new Set(intent.orderIds));
      await db.batch().update(header, { orderIds: [meal.id] }).update(outbox, { sent: false, dueAt: 0, leaseUntil: 0 }).commit();
      const refs = [header, meal, second, adjustment, notice];
      const before = await Promise.all(refs.map(ref => ref.get()));
      assert.deepEqual((await receipt()).data, { ok: true, receipt: null });
      const denied = await recover(); assert.equal(denied.status, 409); assert.equal(denied.data.code, 'PAYMENT_RECONCILIATION_REQUIRED');
      assert.deepEqual((await projected()).map(events => events.length), [0, 0]);
      const worker = require('../payments').createPayments({ db });
      await worker.dispatch(paymentId, () => assert.fail('incomplete payment published'));
      const held = (await outbox.get()).data();
      assert.equal(held.reconciliationRequired, true);
      const reviewPath = route + '/review/' + held.reviewId;
      const review = await http('GET', reviewPath, undefined, cashier);
      assert.equal(review.status, 200);
      assert.equal(review.data.sessionId, sid);
      assert.equal(review.data.reason, 'payment_evidence_inconsistent');
      const foreign = await http('GET', reviewPath, undefined, ownerB);
      assert.equal(foreign.status, 403);
      assert.equal(foreign.data.sessionId, undefined);
      const after = await Promise.all(refs.map(ref => ref.get()));
      for (let i = 0; i < refs.length; i++) { assert.deepEqual(after[i].data(), before[i].data()); assert.deepEqual(after[i].updateTime, before[i].updateTime); }
      assert.deepEqual((await notice.get()).data(), originalNotice);
      assert.equal(originalHeader.orderIds.length, 2);
    });
    await t.test('valid reconnect reauthenticates; revoked guest cannot reconnect or receive events', async () => {
      sg2.disconnect(); sg2 = await connect(ga2);
      const disconnected = event(sg2, 'disconnect');
      await db.collection('guestCapabilities').doc(digest(ga2.cookie.split('=')[1])).update({ revokedAt: new Date() });
      application.io.to(`restaurant:${a}`).emit('new_order', oa2); await disconnected;
      assert.equal((await rejectConnect(ga2)).data.status, 401);
      assert.equal(sg2.received.some(e => e.name === 'new_order'), false);
    });
    await t.test('current application authority 403 closes command and recipient connections', async () => {
      const secondary = await connect(ownerB);
      const principal = await security.authenticate(ownerB.cookie.split('=')[1]);
      const membership = db.collection('memberships').doc(principal.membershipId);
      const commandError = event(secondary, 'join_error');
      const commandClosed = event(secondary, 'disconnect');
      const recipientError = event(sb, 'join_error');
      const recipientClosed = event(sb, 'disconnect');
      await membership.update({ departmentGrants: {} });
      const denied = await command(secondary, 'join_restaurant', { restaurantId: b });
      assert.equal(denied.status, 403);
      assert.deepEqual(await commandError, { ...denied, scope: 'authority' });
      await commandClosed;
      await application.io.to('restaurant:' + b).emit('menu_updated');
      assert.equal((await recipientError).scope, 'authority');
      await recipientClosed;
      assert.equal((await rejectConnect(ownerB)).data.status, 403);
    });
    await t.test('HTTP logout invalidates connected sockets and reconnect immediately', async () => {
      const disconnected = event(sa, 'disconnect');
      assert.equal((await http('POST', '/api/auth/logout', {}, ownerA)).status, 200);
      application.io.to(`restaurant:${a}`).emit('menu_updated'); await disconnected;
      assert.equal((await rejectConnect(ownerA)).data.status, 401);
    });
    await t.test('membership revocation rejects commands; disabled users lose outgoing delivery', async () => {
      const kp = await security.authenticate(kitchen.cookie.split('=')[1]);
      await db.collection('memberships').doc(kp.membershipId).update({ enabled: false });
      assert.equal((await command(sk, 'item_ready', { orderId: oa2._id, itemName: 'Meal' })).status, 401);
      assert.equal((await rejectConnect(kitchen)).data.status, 401);
      const disconnected = event(sc, 'disconnect');
      await db.collection('authUsers').doc(cashier.principal.userId).update({ enabled: false });
      application.io.to(`restaurant:${a}`).emit('menu_updated'); await disconnected;
      assert.equal((await rejectConnect(cashier)).data.status, 401);
    });
    await t.test('idle expired sessions are disconnected without waiting for a command', async () => {
      const disconnected = event(sw, 'disconnect', RECHECK_MS + 8000);
      await db.collection('authSessions').doc(digest(waiter.cookie.split('=')[1])).update({ expiresAt: new Date(Date.now() - 1) });
      await disconnected; assert.equal((await rejectConnect(waiter)).data.status, 401);
      assert.equal(sw.received.filter(row => row.name === 'join_error').at(-1)?.payload.scope, 'authority');
      const expired = await history(waiter);
      assert.equal(expired.status, 401); assert.equal(expired.data.orders, undefined);
      await db.collection('authSessions').doc(digest(waiter.cookie.split('=')[1])).update({
        expiresAt: new Date(Date.now() + 60000), revokedAt: new Date() });
      const revoked = await history(waiter);
      assert.equal(revoked.status, 401); assert.equal(revoked.data.orders, undefined);
    });
  } finally {
    for (const socket of clients) socket.disconnect();
    await application.close(); await runtime.close();
  }
});
