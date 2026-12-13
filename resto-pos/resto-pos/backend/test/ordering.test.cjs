'use strict';
const { applicationForRole, fixtureApplication } = require('./application-fixture.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID, randomBytes } = require('node:crypto');
const { loadRuntimeConfig, initializeDatabase } = require('../config/runtime');
const { createSecurity, digest } = require('../security');
const { createTableSessions, IDLE_MS, MAX_SITTING_ORDERS } = require('../table-sessions');
const { createResourcePolicy } = require('../security-policy');
const { createOrdering } = require('../ordering');

test('authoritative ordering has one durable result per scoped command', { timeout: 180000 }, async t => {
  const config = loadRuntimeConfig(); const runtime = initializeDatabase(config); const db = runtime.db;
  const loginRate = db.collection('authRateLimits').doc(digest('ip:127.0.0.1'));
  const priorLoginRate = await loginRate.get();
  const security = createSecurity({ db, config }); const sessions = createTableSessions({ db, security }); const resources = createResourcePolicy({ db });
  let clock = Date.now(); const ordering = createOrdering({ db, sessions, security, resources, now: () => clock });
  const tenant = `ordering-${randomUUID()}`; const foreign = `other-${randomUUID()}`;
  const password = randomBytes(24).toString('base64url'); let app; let base; let owner;
  const doc = (collection, id) => db.collection(collection).doc(id);
  const data = async (collection, id) => (await doc(collection, id).get()).data();
  async function start(backgroundTasks = false) {
    app = require('../server').createApplication({ db, config, backgroundTasks });
    await new Promise(resolve => app.httpServer.listen(0, '127.0.0.1', resolve)); base = `http://127.0.0.1:${app.httpServer.address().port}`;
  }
  async function call(method, path, body, auth, application = fixtureApplication(auth?.cookie, path)) {
    const r = await fetch(base + path, { method, headers: { Origin: config.origins[0], 'Content-Type': 'application/json', 'X-Reztro-Client': application,
      ...(auth ? { Cookie: auth.cookie, 'X-Reztro-CSRF': auth.csrf } : {}),
      ...(auth?.sid ? { 'X-Reztro-Client': 'guest', 'X-Reztro-Session': auth.sid } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: r.status, data: await r.json(), cookie: r.headers.getSetCookie().map(c => c.split(';')[0]).join('; ') };
  }
  async function fixture(restaurantId = tenant) {
    const tableId = randomUUID(), itemId = randomUUID(), qr = randomBytes(16).toString('hex');
    await doc('tables', tableId).set({ restaurantId, tableName: `T-${tableId.slice(0, 6)}`, area: 'Floor', qrToken: qr });
    await doc('menuItems', itemId).set({ restaurantId, name: 'Trusted meal', price: '₹100.25', inStock: true, ingredients: [{ secret: 'private recipe' }], isVeg: true });
    const opened = await sessions.open({ restaurantId, tableDocId: tableId, qrToken: qr, commandId: randomUUID() });
    const res = { set() {}, cookie(name, raw) { this.cookieValue = `${name}=${raw}`; this.raw = raw; } };
    const issued = await security.issueGuest(opened.sessionId, qr, res);
    const principal = await security.authenticateGuest(res.raw, opened.sessionId);
    return { tableId, itemId, sid: opened.sessionId, principal, auth: { cookie: res.cookieValue, csrf: issued.csrfToken, sid: opened.sessionId },
      body: { restaurantId, sessionId: opened.sessionId, tableNumber: opened.session.tableName, commandId: randomUUID(),
        name: 'Disposable diner', phone: '0000000000', items: [{ id: itemId, quantity: 2, name: 'Forged name', price: 0.01 }], totalAmount: 0.02 } };
  }
  async function concurrent(tasks) { let go; const barrier = new Promise(r => { go = r; }); const work = tasks.map(f => barrier.then(f)); go(); return Promise.all(work); }
  const ownOrders = f => db.collection('orders').where('restaurantId', '==', f.body.restaurantId).where('sessionId', '==', f.sid).get();
  async function seedOrders(f, count, restaurantId = f.body.restaurantId) {
    const batch = db.batch();
    const refs = Array.from({ length: count }, () => db.collection('orders').doc());
    for (const ref of refs) batch.create(ref, { restaurantId, sessionId: f.sid, tableDocId: f.tableId,
      tableNumber: f.body.tableNumber, orderNumber: ref.id, status: 'New', totalAmount: 10, items: [] });
    await batch.commit();
    return refs;
  }
  try {
    await start(); const login = `${tenant}@example.invalid`; const profile = randomUUID();
    await doc('admins', profile).set({ restaurantId: tenant, name: 'Owner', restaurantTimezone: 'UTC' });
    await security.provision({ restaurantId: tenant, role: 'owner', login, password, adminId: profile, reason: 'Disposable ordering verification' }, null, true);
    const signed = await call('POST', '/api/auth/admin-login', { login, password }); owner = { cookie: signed.cookie, csrf: signed.data.csrfToken, principal: signed.data.principal };
    await t.test('two simultaneous HTTP requests commit one trusted order, receipt, audit and notification', async () => {
      const f = await fixture();
      const results = await concurrent([() => call('POST', '/api/orders', f.body, f.auth), () => call('POST', '/api/orders', f.body, f.auth)]);
      assert.deepEqual(results.map(r => r.status).sort(), [200, 201]); assert.equal(results[0].data._id, results[1].data._id);
      const order = await data('orders', results[0].data._id);
      assert.equal((await ownOrders(f)).size, 1); assert.equal(order.totalAmount, 200.5); assert.equal(order.subtotalMinor, 20050);
      assert.equal(order.items[0].name, 'Trusted meal'); assert.equal(order.items[0].price, 100.25); assert.equal(order.items[0].ingredients, undefined);
      assert.equal(order.items[0].lineAmountMinor, 20050); assert.ok(order.items[0].lineId);
      assert.equal(order.tableDocId, f.tableId); assert.equal(order.status, 'New'); assert.equal(order.createdBy.userId, f.principal.userId);
      assert.equal((await db.collection('sessionCommands').where('orderId', '==', results[0].data._id).get()).size, 1);
      assert.ok(await data('securityAudit', `order-${results[0].data._id}`)); assert.ok(await data('notifications', `order-${results[0].data._id}`));
      assert.equal(JSON.stringify(results[0].data).includes('private recipe'), false);
    });
    await t.test('twelve simultaneous retries have one durable order and one sitting revision', async () => {
      const f = await fixture(); const results = await concurrent(Array.from({ length: 12 }, () => () => ordering.create(f.body, f.principal)));
      assert.equal(new Set(results.map(r => r.id)).size, 1); assert.equal(results.filter(r => !r.replayed).length, 1);
      assert.equal((await ownOrders(f)).size, 1); assert.equal((await data('tableSessions', f.sid)).revision, 1);
    });
    await t.test('conflicting contents fail; price/name/total hints do not change semantic replay', async () => {
      const f = await fixture(); const first = await ordering.create(f.body, f.principal);
      await assert.rejects(ordering.create({ ...f.body, items: [{ id: f.itemId, quantity: 3 }] }, f.principal), { code: 'COMMAND_CONFLICT' });
      const again = await ordering.create({ ...f.body, totalAmount: 999999, items: [{ id: f.itemId, quantity: 2, price: 9999, name: 'Different hint' }] }, f.principal);
      assert.equal(again.id, first.id); assert.deepEqual(again.order, first.order); assert.equal((await ownOrders(f)).size, 1);
    });
    await t.test('two distinct commands remain two orders and both replay independently', async () => {
      const f = await fixture(); const secondBody = { ...f.body, commandId: randomUUID() };
      const a = await ordering.create(f.body, f.principal), b = await ordering.create(secondBody, f.principal);
      assert.notEqual(a.id, b.id); assert.equal((await ordering.create(f.body, f.principal)).id, a.id);
      assert.equal((await ordering.create(secondBody, f.principal)).id, b.id); assert.equal((await ownOrders(f)).size, 2);
    });
    await t.test('concurrent admissions fill exactly 120 orders and allow replay and full settlement', async () => {
      const f = await fixture(), other = await fixture(foreign);
      assert.equal(MAX_SITTING_ORDERS, 120);
      await seedOrders(f, MAX_SITTING_ORDERS - 1);
      const [foreignOrder] = await seedOrders(f, 1, foreign);
      assert.equal((await call('POST', '/api/orders', f.body, other.auth)).status, 403);
      assert.equal((await call('POST', '/api/orders', f.body)).status, 401);
      const bodies = [f.body, { ...f.body, commandId: randomUUID() }];
      const results = await concurrent(bodies.map(body => () => call('POST', '/api/orders', body, f.auth)));
      assert.deepEqual(results.map(r => r.status).sort(), [201, 409]);
      assert.equal(results.find(r => r.status === 409).data.code, 'ORDER_CAPACITY');
      const index = results.findIndex(r => r.status === 201);
      const replay = await call('POST', '/api/orders', bodies[index], f.auth);
      assert.equal(replay.status, 200);
      assert.equal(replay.data._id, results[index].data._id);
      assert.equal(replay.data.totalAmount, 200.5);
      const denied = await call('POST', '/api/orders', { ...f.body, commandId: randomUUID() }, f.auth);
      assert.equal(denied.status, 409); assert.equal(denied.data.code, 'ORDER_CAPACITY');
      assert.equal((await data('tableSessions', f.sid)).revision, 1);
      const rows = await ownOrders(f);
      assert.equal(rows.size, MAX_SITTING_ORDERS);
      const pay = { commandId: randomUUID(), sessionId: f.sid, orderIds: rows.docs.map(doc => doc.id),
        method: 'Cash', amount: 1234.56, verifiedFullBill: true };
      const hold = await call('POST', `/api/payments/${tenant}/checkout`, { sessionId: f.sid, action: 'hold' }, owner);
      assert.equal(hold.status, 200);
      assert.deepEqual(new Set(hold.data.orderIds), new Set(pay.orderIds));
      const paid = await call('POST', `/api/payments/${tenant}`, { ...pay, holdId: hold.data.holdId }, owner);
      assert.equal(paid.status, 200, JSON.stringify(paid.data));
      assert.equal((await data('payments', paid.data.paymentId)).amountMinor, 123456);
      assert.equal((await data('tableSessions', f.sid)).status, 'closed');
      assert.ok((await ownOrders(f)).docs.every(doc => doc.data().paymentId === paid.data.paymentId &&
        doc.data().status === 'Paid' && doc.data().preparationStatus === 'New'));
      assert.equal((await foreignOrder.get()).data().status, 'New');
    });
    await t.test('historical oversized sitting is preserved and flagged once for scoped staff review', async () => {
      const f = await fixture(), other = await fixture(foreign);
      await seedOrders(f, MAX_SITTING_ORDERS + 1);
      const original = (await ownOrders(f)).docs.map(doc => doc.data());
      const sitting = await data('tableSessions', f.sid);
      const checkout = `/api/payments/${tenant}/checkout`;
      assert.equal((await call('POST', checkout, { sessionId: f.sid, action: 'hold' }, other.auth)).status, 403);
      assert.equal((await call('POST', '/api/orders', f.body, f.auth)).data.code, 'ORDER_CAPACITY');
      const flagged = await call('POST', checkout, { sessionId: f.sid, action: 'hold' }, owner);
      assert.equal(flagged.status, 409); assert.equal(flagged.data.code, 'PAYMENT_RECONCILIATION_REQUIRED');
      const reviewId = /\(([a-f0-9]{64})\)$/.exec(flagged.data.error)[1];
      const orderIds = (await ownOrders(f)).docs.map(doc => doc.id);
      const settle = await call('POST', `/api/payments/${tenant}`, { commandId: randomUUID(), sessionId: f.sid,
        orderIds: orderIds.slice(0, MAX_SITTING_ORDERS), method: 'Cash', amount: 1210, verifiedFullBill: true }, owner);
      assert.equal(settle.status, 409); assert.equal(settle.data.error, flagged.data.error);
      const reviewPath = `/api/payments/${tenant}/review/${reviewId}`;
      assert.equal((await call('GET', reviewPath, undefined, other.auth)).status, 403);
      const review = await call('GET', reviewPath, undefined, owner);
      assert.deepEqual(review.data, { ok: true, reviewId, sessionId: f.sid, orderIds: [],
        reason: 'sitting_order_capacity_exceeded', state: 'review_required', supportedLimit: 120, minimumOrderCount: 121 });
      assert.equal((await db.collection('paymentReviews').where('sessionId', '==', f.sid).get()).size, 1);
      assert.equal((await db.collection('payments').where('sessionId', '==', f.sid).get()).size, 0);
      assert.deepEqual((await ownOrders(f)).docs.map(doc => doc.data()), original);
      assert.deepEqual(await data('tableSessions', f.sid), sitting);
    });
    await t.test('key scope separates tenants, sittings and principals', async () => {
      const a = await fixture(), b = await fixture(), c = await fixture(foreign); const key = randomUUID();
      const results = [];
      for (const f of [a, b, c]) results.push(await ordering.create({ ...f.body, commandId: key }, f.principal));
      results.push(await ordering.create({ ...a.body, commandId: key }, await security.authenticate(owner.cookie.split('=')[1])));
      assert.equal(new Set(results.map(r => r.id)).size, 4);
    });
    await t.test('foreign item/session, copied session and table-name bypass fail without writes', async () => {
      const f = await fixture(), other = await fixture(foreign);
      for (const body of [{ ...f.body, items: [{ id: other.itemId, quantity: 1 }] }, { ...f.body, sessionId: other.sid }, { ...f.body, tableNumber: 'Forged' }]) {
        assert.equal((await call('POST', '/api/orders', body, f.auth)).status, 403);
      }
      assert.equal((await call('POST', '/api/orders', f.body)).status, 401); assert.equal((await ownOrders(f)).size, 0);
    });
    await t.test('quantities, item arrays, command IDs and unsupported options fail before persistence', async () => {
      const f = await fixture();
      for (const quantity of [0, -1, 1.5, '2', null, 1001, Number.MAX_SAFE_INTEGER]) {
        await assert.rejects(ordering.create({ ...f.body, items: [{ id: f.itemId, quantity }] }, f.principal), { status: 400 });
      }
      for (const items of [null, [], 'bad', [null], [{ id: '../bad', quantity: 1 }], [{ id: f.itemId, quantity: 1, addons: [{ price: 1 }] }]]) {
        await assert.rejects(ordering.create({ ...f.body, items }, f.principal), { status: 400 });
      }
      await assert.rejects(ordering.create({ ...f.body, commandId: undefined }, f.principal), { status: 400 });
      assert.equal((await ownOrders(f)).size, 0);
    });
    await t.test('client protected fields never become commercial or operational authority', async () => {
      const f = await fixture(); const r = await call('POST', '/api/orders', { ...f.body, status: 'Paid', paid: true, settlementId: 'forged',
        receivedAt: '2000-01-01', createdBy: { role: 'owner' }, prepTime: 99, readyItemNames: ['Trusted meal'], refund: true }, f.auth);
      assert.equal(r.status, 201); const order = await data('orders', r.data._id);
      assert.equal(order.status, 'New'); assert.equal(order.paid, undefined); assert.equal(order.settlementId, undefined); assert.equal(order.refund, undefined);
      assert.equal(order.prepTime, 0); assert.deepEqual(order.readyItemNames, []); assert.notEqual(order.receivedAt, '2000-01-01');
      assert.equal(order.createdBy.kind, 'guest'); assert.equal(order.totalAmount, 200.5);
    });
    await t.test('menu updates price the new snapshot; later edits/deletion do not reprice retries or history', async () => {
      const f = await fixture(); await doc('menuItems', f.itemId).update({ price: '₹120', name: 'Updated trusted meal' });
      const first = await ordering.create(f.body, f.principal); assert.equal(first.order.totalAmount, 240);
      await doc('menuItems', f.itemId).update({ price: '₹130' });
      const second = await ordering.create({ ...f.body, commandId: randomUUID() }, f.principal); assert.equal(second.order.totalAmount, 260);
      const bill = await call('GET', `/api/sessions/${f.sid}/bill`, undefined, f.auth);
      assert.equal(bill.data.items.length, 2); assert.equal(bill.data.items.reduce((sum, i) => sum + i.price * i.quantity, 0), 500);
      await doc('menuItems', f.itemId).delete();
      const replay = await call('POST', '/api/orders', f.body, f.auth); assert.equal(replay.status, 200); assert.equal(replay.data._id, first.id);
      assert.deepEqual(await data('orders', first.id), first.order);
    });
    await t.test('unavailable/deleted/invalid-price catalog refuses new commands', async () => {
      const f = await fixture();
      await doc('menuItems', f.itemId).update({ inStock: false });
      await assert.rejects(ordering.create(f.body, f.principal), { code: 'ITEM_UNAVAILABLE' });
      await doc('menuItems', f.itemId).update({ inStock: true, price: '₹12oops' });
      await assert.rejects(ordering.create(f.body, f.principal), { code: 'CATALOG_PRICE_INVALID' });
      await doc('menuItems', f.itemId).delete(); await assert.rejects(ordering.create(f.body, f.principal), { status: 403 });
      assert.equal((await ownOrders(f)).size, 0);
    });
    await t.test('uncertain response and backend factory restart recover the existing order', async () => {
      const f = await fixture(); const first = await call('POST', '/api/orders', f.body, f.auth); assert.equal(first.status, 201);
      await app.close(); await start(); const retry = await call('POST', '/api/orders', f.body, f.auth);
      assert.equal(retry.status, 200); assert.equal(retry.data._id, first.data._id); assert.equal((await ownOrders(f)).size, 1);
    });
    for (const transition of ['ordinary', 'force', 'expiry', 'rotation']) await t.test(`order versus ${transition} has a valid durable serial outcome`, async () => {
      const f = await fixture(); const actor = await security.authenticate(owner.cookie.split('=')[1]);
      const later = createTableSessions({ db, security, now: () => Date.now() + IDLE_MS + 1000 });
      const ending = () => transition === 'rotation' ? sessions.rotate({ restaurantId: tenant, tableDocId: f.tableId, actor, reason: 'Synthetic rotation race', commandId: randomUUID() }) :
        (transition === 'expiry' ? later : sessions).close({ restaurantId: tenant, sessionId: f.sid, actor, force: transition === 'force', expire: transition === 'expiry', reason: 'Synthetic force-close race' });
      const result = await concurrent([
        () => ordering.create(f.body, f.principal).then(order => ({ order }), error => ({ error })),
        () => ending().then(close => ({ close }), error => ({ error })),
      ]);
      const persisted = await ownOrders(f); const sitting = await data('tableSessions', f.sid);
      if (!persisted.size) { assert.ok(result[0].error); assert.ok(['closed', 'expired'].includes(sitting.status)); assert.equal(sitting.revision, 1); }
      else {
        assert.equal(persisted.size, 1); assert.ok(result[0].order);
        if (['ordinary', 'expiry'].includes(transition)) { assert.equal(sitting.status, 'active'); assert.equal(result[1].error.code, 'UNPAID_SESSION'); }
        else { assert.equal(sitting.status, 'closed'); assert.equal(sitting.revision, 2, 'order committed before the authorized terminal transition'); }
      }
      if (sitting.status !== 'active') await assert.rejects(ordering.create({ ...f.body, commandId: randomUUID() }, f.principal), { code: 'SESSION_CLOSED' });
    });
    await t.test('revoked guest capability is rechecked in the commit transaction', async () => {
      const f = await fixture(); await doc('guestCapabilities', f.principal.sessionId).update({ revokedAt: new Date() });
      await assert.rejects(ordering.create(f.body, f.principal), { status: 401 }); assert.equal((await ownOrders(f)).size, 0);
    });
    await t.test('staff assignment is checked again at commit even for a previously authenticated principal', async () => {
      const f = await fixture(); const staffId = randomUUID(), login = `${staffId}@example.invalid`;
      await doc('staff', staffId).set({ restaurantId: tenant, name: 'Disposable waiter' });
      await security.provision({ restaurantId: tenant, role: 'waiter', staffId, login, password, reason: 'Disposable assignment test' },
        await security.authenticate(owner.cookie.split('=')[1]));
      const signed = await call('POST', '/api/auth/admin-login', { login, password }, undefined, 'staff-dashboard'); assert.equal(signed.status, 200);
      const principal = await security.authenticate(signed.cookie.split('=')[1]);
      const assignment = doc('staffAssignments', randomUUID());
      await assignment.set({ restaurantId: tenant, staffId, area: 'Floor', tableDocId: f.tableId, tableId: f.body.tableNumber, date: new Date().toISOString().slice(0, 10) });
      const auth = { cookie: signed.cookie, csrf: signed.data.csrfToken };
      const rename = name => call('PATCH', `/api/tables/${tenant}/${f.tableId}`, { tableName: name }, owner);
      assert.equal((await rename('Recovery B')).status, 200);
      const intent = { ...f.body, tableNumber: 'Recovery B' };
      const accepted = await ordering.create(intent, principal); assert.equal(accepted.order.createdBy.kind, 'staff');
      assert.equal((await rename('Recovery C')).status, 200);
      const recovered = await call('POST', '/api/orders', intent, auth);
      assert.equal(recovered.status, 200, JSON.stringify(recovered.data)); assert.equal(recovered.data._id, accepted.id);
      assert.equal((await call('POST', '/api/orders', { ...intent, commandId: randomUUID() }, auth)).status, 403);
      await assignment.update({ disabled: true });
      await assert.rejects(ordering.create({ ...f.body, commandId: randomUUID() }, principal), { status: 403 });
      assert.equal((await call('POST', '/api/orders', intent, auth)).status, 403);
      assert.equal((await ownOrders(f)).size, 1);
      assert.equal((await db.collection('sessionCommands').where('orderId', '==', accepted.id).get()).size, 1);
      assert.equal((await data('orders', accepted.id)).subtotalMinor, 20050);
    });
    await t.test('inconsistent durable command linkage withholds replay and deferred order delivery', async () => {
      const f = await fixture();
      const first = await ordering.create(f.body, f.principal);
      const second = await ordering.create({ ...f.body, commandId: randomUUID(),
        items: [{ id: f.itemId, quantity: 3 }] }, f.principal);
      const receipt = doc('sessionCommands', first.order.commandReceiptId);
      await receipt.update({ orderId: second.id });
      const refs = [receipt, doc('orders', first.id), doc('orders', second.id), doc('notifications', `order-${first.id}`)];
      const before = await Promise.all(refs.map(ref => ref.get()));
      await assert.rejects(ordering.create(f.body, f.principal), { status: 409, code: 'ORDER_RECONCILIATION_REQUIRED' });
      let deliveries = 0;
      assert.equal(await ordering.dispatch(first.id, () => { deliveries++; }), false);
      assert.equal(deliveries, 0);
      const held = await data('orderOutbox', first.id);
      assert.equal(held.sent, false);
      assert.equal(held.reconciliationRequired, true);
      assert.equal(held.reconciliationReason, 'order_command_inconsistent');
      assert.equal(await ordering.dispatch(second.id, ({ id }) => { assert.equal(id, second.id); deliveries++; }), true);
      assert.equal(deliveries, 1);
      const after = await Promise.all(refs.map(ref => ref.get()));
      for (let i = 0; i < refs.length; i++) {
        assert.deepEqual(after[i].data(), before[i].data());
        assert.deepEqual(after[i].updateTime, before[i].updateTime);
      }
      assert.equal((await ownOrders(f)).size, 2);
    });
    await t.test('the pending queue scans past a full page of held rows and includes a legacy entry without scheduling fields', async () => {
      const collection = 'queueTest-' + randomUUID();
      const pending = db.collection(collection);
      const batch = db.batch();
      for (let i = 0; i < 51; ++i) batch.create(pending.doc('a-' + i), { sent: false, reconciliationRequired: true });
      batch.create(pending.doc('z-legacy'), { sent: false });
      await batch.commit();
      const seen = [];
      const drain = require('../outbox').createOutboxDrain(db, collection, async id => {
        seen.push(id);
        await pending.doc(id).update({ sent: true });
      }, () => clock);
      await drain();
      assert.deepEqual(seen, []);
      await drain();
      await drain();
      assert.deepEqual(seen, ['z-legacy']);
      assert.equal((await pending.where('sent', '==', false).get()).size, 51);
    });
    await t.test('durable delivery failure, leased retry and restart never duplicate the order or notification', async () => {
      const f = await fixture(); const accepted = await ordering.create(f.body, f.principal);
      assert.equal(await ordering.dispatch(accepted.id, () => { throw new Error('Synthetic transport outage'); }), false);
      assert.equal((await data('orderOutbox', accepted.id)).sent, false); assert.equal((await ownOrders(f)).size, 1);
      clock += 10000; let deliveries = 0;
      const recovered = createOrdering({ db, sessions, security, resources, now: () => clock });
      await concurrent([0, 1].map(() => () => recovered.dispatch(accepted.id, ({ id, order, notification }) => {
        assert.equal(id, accepted.id); assert.equal(order.status, 'New'); assert.equal(notification.meta.orderId, id); deliveries++;
      })));
      assert.equal(deliveries, 1); assert.equal((await data('orderOutbox', accepted.id)).sent, true);
      assert.equal((await recovered.create(f.body, f.principal)).id, accepted.id);
      assert.equal((await db.collection('notifications').where('meta.orderId', '==', accepted.id).get()).size, 1);
    });
    const kitchenLogin = await call('POST', '/api/auth/admin-login', { login, password }, undefined, 'kitchen');
    assert.equal(kitchenLogin.status, 200);
    const kitchenOwner = { cookie: kitchenLogin.cookie, csrf: kitchenLogin.data.csrfToken };
    await t.test('kitchen commands preserve duplicate lines, exact receipts and monotonic quantities across restart', async () => {
      const f = await fixture();
      const accepted = await ordering.create({ ...f.body, items: [
        { id: f.itemId, quantity: 3, notes: 'First' }, { id: f.itemId, quantity: 2, notes: 'Second' },
      ] }, f.principal);
      const [lineA, lineB] = accepted.order.items;
      assert.equal(lineA.name, lineB.name);
      assert.notEqual(lineA.lineId, lineB.lineId);
      const path = `/api/orders/${accepted.id}/preparation`;
      const intent = (operation, expectedRevision, detail) => ({ commandId: randomUUID(), operation, expectedRevision, ...detail });
      const send = body => call('POST', path, body, kitchenOwner);
      assert.equal((await send(intent('ready', 0))).data.code, 'INVALID_PREPARATION_TRANSITION');
      assert.equal((await call('POST', path, intent('start', 0), f.auth)).status, 403);
      const started = intent('start', 0, { targetMinutes: 15 });
      // Discard the original body after the real HTTP response commits.
      const lost = await fetch(base + path, { method: 'POST', headers: { Origin: config.origins[0], Cookie: kitchenOwner.cookie, 'X-Reztro-Client': 'kitchen',
        'Content-Type': 'application/json', 'X-Reztro-CSRF': kitchenOwner.csrf }, body: JSON.stringify(started) });
      assert.equal(lost.status, 200);
      await lost.body.cancel();
      const first = await call('GET', `${path}/commands/${started.commandId}`, undefined, kitchenOwner);
      assert.equal(first.data.revision, 1);
      await app.close(); await start();
      assert.deepEqual((await call('GET', `${path}/commands/${started.commandId}`, undefined, kitchenOwner)).data, first.data);
      assert.deepEqual((await send(started)).data, first.data);
      assert.equal((await send({ ...started, targetMinutes: 16 })).data.code, 'COMMAND_CONFLICT');
      const one = intent('advance', 1, { lineId: lineA.lineId, completedQuantity: 1 });
      const stale = intent('advance', 1, { lineId: lineB.lineId, completedQuantity: 1 });
      const raced = await concurrent([() => send(one), () => send(stale)]);
      assert.deepEqual(raced.map(r => r.status).sort(), [200, 409]);
      assert.equal(raced.find(r => r.status === 409).data.code, 'PREPARATION_CHANGED');
      const [winning] = raced.filter(r => r.status === 200);
      const state = await data('orders', accepted.id);
      assert.equal(state.kitchen.progress.reduce((count, line) => count + line.completedQuantity, 0), 1);
      assert.equal(state.kitchen.progress.find(line => line.lineId === (winning.data.commandId === one.commandId ? one.lineId : stale.lineId)).completedQuantity, 1);
      assert.deepEqual(state.items, accepted.order.items);
      assert.equal((await send(intent('ready', 2))).data.code, 'INVALID_PREPARATION_TRANSITION');
      assert.equal((await send(intent('advance', 2, { lineId: lineA.lineId, completedQuantity: 999 }))).data.code, 'INVALID_PREPARATION_QUANTITY');
      const duplicates = await concurrent([() => send(intent('advance', 2, { lineId: lineA.lineId, completedQuantity: 3 })),
        () => send(intent('advance', 2, { lineId: lineA.lineId, completedQuantity: 3 }))]);
      assert.deepEqual(duplicates.map(r => r.status).sort(), [200, 409]);
      assert.equal((await send(intent('advance', 3, { lineId: lineB.lineId, completedQuantity: 2 }))).status, 200);
      assert.equal((await send(intent('ready', 4))).status, 200);
      assert.equal((await db.collection('kitchenOutbox').where('orderId', '==', accepted.id).get()).size, 5);
      assert.equal((await db.collection('securityAudit').where('orderId', '==', accepted.id).get()).size, 6);
      assert.equal((await db.collection('notifications').where('meta.orderId', '==', accepted.id).get()).size, 1);
    });
    await t.test('D05 settlement before and during cooking preserves both outcomes and allows shared display clear', async () => {
      for (const payFirst of [true, false]) {
        const f = await fixture();
        const { id, order } = await ordering.create(f.body, f.principal);
        const path = `/api/orders/${id}/preparation`;
        const advance = (operation, expectedRevision, fields) => call('POST', path,
          { commandId: randomUUID(), operation, expectedRevision, ...fields }, kitchenOwner);
        const startCooking = () => advance('start', 0);
        const pay = () => call('POST', `/api/payments/${tenant}`, { commandId: randomUUID(), sessionId: f.sid,
          orderIds: [id], verifiedFullBill: true, method: 'Cash', amount: 200.5 }, owner);
        let paid, started;
        if (payFirst) {
          paid = await pay();
          assert.equal((await data('orders', id)).preparationStatus, 'New');
          const view = await call('GET', `/api/orders/history/${tenant}?view=kitchen&orderId=${id}`, undefined, kitchenOwner);
          assert.equal(view.data.orders[0].kitchen.active, true);
          started = await startCooking();
        } else {
          assert.equal((await startCooking()).status, 200);
          [started, paid] = await concurrent([() => advance('advance', 1, { lineId: order.items[0].lineId, completedQuantity: 1 }), pay]);
        }
        assert.equal(paid.status, 200); assert.equal(started.status, 200);
        const kitchenOrder = await data('orders', id);
        assert.equal(kitchenOrder.status, 'Paid');
        assert.equal(kitchenOrder.preparationStatus, 'In-Progress');
        assert.equal(kitchenOrder.kitchen.progress[0].completedQuantity, payFirst ? 0 : 1);
        assert.equal((await advance('advance', started.data.revision, { lineId: order.items[0].lineId, completedQuantity: 2 })).status, 200);
        const ready = await advance('ready', started.data.revision + 1); assert.equal(ready.status, 200);
        const paymentBefore = await data('payments', paid.data.paymentId);
        const sittingBefore = await data('tableSessions', f.sid);
        const tableBefore = await data('tables', f.tableId);
        const clear = { commandId: randomUUID(), operation: 'clear', expectedRevision: ready.data.revision };
        const cleared = await call('POST', path, clear, kitchenOwner);
        assert.equal(cleared.status, 200);
        assert.deepEqual((await call('GET', `${path}/commands/${clear.commandId}`, undefined, kitchenOwner)).data, cleared.data);
        assert.deepEqual((await call('POST', path, clear, kitchenOwner)).data, cleared.data);
        const replay = await advance('clear', ready.data.revision);
        assert.equal(replay.data.changed, false);
        const saved = await data('orders', id);
        assert.equal(saved.status, 'Paid'); assert.equal(saved.preparationStatus, 'Ready');
        assert.ok(saved.kitchen.clearedAt); assert.deepEqual(saved.items, order.items);
        const history = await call('GET', `/api/orders/history/${tenant}?view=kitchen`, undefined, kitchenOwner);
        const ticket = history.data.orders.find(ticket => ticket._id === id);
        assert.equal(ticket.kitchen.active, false); assert.equal(ticket.kitchen.status, 'Ready');
        assert.equal(ticket.kitchen.clearedAt, saved.kitchen.clearedAt);
        assert.deepEqual(await data('payments', paid.data.paymentId), paymentBefore);
        assert.deepEqual(await data('tableSessions', f.sid), sittingBefore);
        assert.deepEqual(await data('tables', f.tableId), tableBefore);
      }
    });
    await t.test('acceptance races reject unauthorized amendments and corroborate the frozen original lines', async () => {
      const f = await fixture(); const { id, order } = await ordering.create(f.body, f.principal);
      const path = `/api/orders/${id}`;
      const startCommand = { commandId: randomUUID(), operation: 'start', expectedRevision: 0 };
      const results = await concurrent([
        () => call('POST', `${path}/preparation`, startCommand, kitchenOwner),
        () => call('PATCH', path, { items: [] }, f.auth),
        () => call('DELETE', path, undefined, owner),
        () => call('PATCH', `${path}/status`, { status: 'Cancelled' }, owner),
      ]);
      assert.deepEqual(results.map(r => r.status), [200, 404, 404, 400]);
      assert.deepEqual((await data('orders', id)).items, order.items);
      const second = await fixture(); const changed = await ordering.create(second.body, second.principal);
      // Simulate inconsistent historical data already committed by an external
      // writer. The production application exposes no such order-line mutation.
      await doc('orders', changed.id).update({ items: [{ ...changed.order.items[0], quantity: 3 }] });
      const rejected = await call('POST', `/api/orders/${changed.id}/preparation`,
        { ...startCommand, commandId: randomUUID() }, kitchenOwner);
      assert.equal(rejected.data.code, 'PREPARATION_REVIEW_REQUIRED');
      assert.equal((await data('orders', changed.id)).kitchen, undefined);
      assert.equal((await data('orders', changed.id)).status, 'New');
    });
    await t.test('production background scheduling leaves a new ticket unaccepted after 30 seconds', async () => {
      await app.close(); await start(true);
      const f = await fixture();
      const accepted = await call('POST', '/api/orders', f.body, f.auth);
      assert.equal(accepted.status, 201);
      await new Promise(resolve => setTimeout(resolve, 31000));
      const order = await data('orders', accepted.data._id);
      assert.equal(order.status, 'New'); assert.equal(order.kitchen, undefined);
    });
  } finally {
    await app?.close();
    if (priorLoginRate.exists) await loginRate.set(priorLoginRate.data()); else await loginRate.delete();
    await runtime.close();
  }
});
