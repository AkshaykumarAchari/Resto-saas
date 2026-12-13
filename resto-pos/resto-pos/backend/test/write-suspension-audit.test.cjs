'use strict';
// Guarded suspension races and B1-E settlement/upload boundaries.
const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID, randomBytes } = require('node:crypto');
const { loadRuntimeConfig, initializeDatabase } = require('../config/runtime');
const { createSecurity, hashPassword, digest } = require('../security');

test('local write suspension, settlement, and upload integrity', { timeout: 360000 }, async t => {
  const config = loadRuntimeConfig(), runtime = initializeDatabase(config), db = runtime.db;
  const security = createSecurity({ db, config });
  const tenants = [0, 1].map(() => `rst_${randomUUID()}`);
  const password = randomBytes(24).toString('hex'), platformLogin = `audit-${randomUUID()}@example.invalid`;
  const staffFixtureIp = '127.0.0.43';
  const kitchenFixtureIp = '127.0.0.44';
  const rates = ['ip:127.0.0.1', 'platform:ip:127.0.0.1', `ip:${staffFixtureIp}`, `ip:${kitchenFixtureIp}`]
    .map(key => db.collection('authRateLimits').doc(digest(key)));
  const oldRates = await Promise.all(rates.map(ref => ref.get()));
  let application, base, platform, armed, failPaymentNotification = false, failPaymentBroadcast = false;
  let paymentNotificationFailures = 0;
  const owners = [], events = [], uploads = [];
  const successfulAudits = async () => (await db.collection('securityAudit').where('restaurantId', '==', tenants[0]).get()).docs.filter(doc => doc.data().outcome === 'allowed').length;
  const waitAt = async boundary => {
    if (armed?.boundary !== boundary) return;
    const control = armed; armed = null; control.enter(); await control.gate;
  };
  const wrapDoc = ref => new Proxy(ref, { get(target, key) {
    if (key === 'create' && failPaymentNotification && target.path.startsWith('notifications/sitting-')) {
      return async () => { paymentNotificationFailures++; throw new Error('Synthetic notification store failure'); };
    }
    if (['update', 'delete', 'set'].includes(key)) return async (...args) => {
      await waitAt(`${target.path}:${key}`); return target[key](...args);
    };
    const value = Reflect.get(target, key); return typeof value === 'function' ? value.bind(target) : value;
  } });
  const wrapped = new Proxy(db, { get(target, key) {
    if (key === 'runTransaction') return (fn, ...options) => {
      // Payment notification creation now shares the worker's validation transaction.
      // Inject the same store failure at that boundary, not just at DocumentReference.create.
      const original = fn;
      fn = tx => original(new Proxy(tx, { get(target, key) {
        if (key === 'create') return (ref, ...args) => {
          if (failPaymentNotification && ref.path.startsWith('notifications/sitting-')) {
            paymentNotificationFailures++;
            throw new Error('Synthetic notification store failure');
          }
          return target.create(ref, ...args);
        };
        const value = Reflect.get(target, key);
        return typeof value === 'function' ? value.bind(target) : value;
      } }));
      const control = armed?.transaction ? armed : null;
      if (!control) return target.runTransaction(fn, ...options);
      if (control.skip > 0) { control.skip--; return target.runTransaction(fn, ...options); }
      armed = null;
      return target.runTransaction(async tx => {
        control.attempts++;
        if (control.retry && control.attempts === 1) {
          await fn(tx);
          const error = new Error('Test-only ABORTED after authorized reads and buffered write'); error.code = 10; throw error;
        }
        if (control.lock && control.attempts === 1) {
          const result = await fn(tx);
          control.enter(); await control.gate;
          if (control.conflictingCreate) tx.create(control.conflictingCreate, { fixture: true });
          return result;
        }
        control.enter(); await control.gate; return fn(tx);
      }, ...options);
    };
    if (key === 'collection') return name => {
      const collection = target.collection(name);
      return new Proxy(collection, { get(target, key) {
        if (key === 'doc') return (...args) => wrapDoc(target.doc(...args));
        if (key === 'add') return async value => { await waitAt(`${name}:add`); return target.add(value); };
        const value = Reflect.get(target, key); return typeof value === 'function' ? value.bind(target) : value;
      } });
    };
    const value = Reflect.get(target, key); return typeof value === 'function' ? value.bind(target) : value;
  } });
  const realtime = require('../security-realtime'), originalRealtime = realtime.secureRealtime;
  // Observe emission attempts while retaining the real authorization/delivery facade.
  realtime.secureRealtime = (...args) => {
    const real = originalRealtime(...args);
    return { ...real, to(room) { return { emit(name, value, audience) {
      if (failPaymentBroadcast && name === 'order_updated') throw new Error('Synthetic realtime delivery failure');
      events.push({ room, name }); return real.to(room).emit(name, value, audience);
    } }; } };
  };
  const cloudinary = require('cloudinary').v2, originalUpload = cloudinary.uploader.upload;
  const originalDestroy = cloudinary.uploader.destroy;
  const assetDeletions = [];
  cloudinary.uploader.destroy = async publicId => { assetDeletions.push(publicId); return { result: 'ok' }; };
  cloudinary.uploader.upload = async (_data, options) => {
    await waitAt('upload:effect');
    uploads.push(options.folder);
    return { secure_url: 'https://example.invalid/synthetic-image.png' };
  };
  const call = async (method, route, body, auth, application = route.startsWith('/api/platform/') ? 'platform' : 'admin') => {
    const multipart = body instanceof FormData;
    const response = await fetch(base + route, { method, headers: {
      Origin: config.origins[0], 'X-Reztro-Client': application, ...(!multipart ? { 'Content-Type': 'application/json' } : {}),
      ...(auth ? { Cookie: auth.cookie, 'X-Reztro-CSRF': auth.csrf, 'X-Reztro-Client': auth.client,
        ...(auth.sessionId ? { 'X-Reztro-Session': auth.sessionId } : {}) } : {}),
    }, body: body === undefined ? undefined : multipart ? body : JSON.stringify(body) });
    return { status: response.status, data: await response.json(), cookies: response.headers.getSetCookie(),
      cacheControl: response.headers.get('cache-control') };
  };
  const login = async (name, isPlatform = false, application = isPlatform ? 'platform' : 'admin') => {
    const r = await call('POST', isPlatform ? '/api/platform/auth/login' : '/api/auth/admin-login', { login: name, password }, undefined, application);
    assert.equal(r.status, 200);
    return { cookie: r.cookies.map(c => c.split(';')[0]).join('; '), csrf: r.data.csrfToken, client: application };
  };
  // Authenticate disposable staff with the real service in the suite's own IP bucket.
  async function loginStaffFixture(name, remoteAddress = staffFixtureIp, application = 'staff-dashboard') {
    let cookie;
    const { csrfToken } = await security.login({
      body: { login: name, password }, headers: { origin: config.origins[0], 'x-reztro-client': application }, socket: { remoteAddress },
    }, { cookie(key, value) { cookie = `${key}=${value}`; }, set() {} });
    return { cookie, csrf: csrfToken, client: application };
  }
  const status = async value => {
    const current = (await db.collection('restaurantTenants').doc(tenants[0]).get()).data();
    const r = await call('POST', `/api/platform/tenants/${tenants[0]}/status`, {
      commandId: randomUUID(), expectedVersion: current.version, status: value, reason: 'Disposable write-boundary audit',
    }, platform);
    assert.equal(r.status, 200);
    assert.equal((await db.collection('restaurantTenants').doc(tenants[0]).get()).data().status, value);
  };
  const race = async (boundary, start, inspect, skip = 0) => {
    let enter, release;
    const entered = new Promise(r => { enter = r; }), gate = new Promise(r => { release = r; });
    const control = { boundary, transaction: boundary === 'transaction', attempts: 0, enter, gate, skip };
    armed = control;
    const beforeEvents = events.length;
    const pending = start();
    try {
      await Promise.race([entered, pending.then(r => { throw new Error(`Request completed before barrier: HTTP ${r.status}`); })]);
      await status('suspended'); release();
      const result = await pending;
      if (control.transaction) { assert.equal(result.data.code, 'TENANT_UNAVAILABLE'); assert.equal(events.length, beforeEvents); }
      await inspect(result);
      const count = events.length, uploadCount = uploads.length;
      const denied = await start(); assert.equal(denied.status, 401); assert.equal(denied.data.code, 'TENANT_UNAVAILABLE');
      assert.equal(events.length, count, 'denied fresh request emits no success event');
      assert.equal(uploads.length, uploadCount, 'denied fresh request has no external effect');
    } finally { release(); await pending; armed = null; await status('active'); }
  };
  const area = async i => { const ref = db.collection('areas').doc(); await ref.set({ restaurantId: tenants[i], name: 'Synthetic audit area' }); return ref; };
  const order = async i => {
    const table = db.collection('tables').doc(), sitting = db.collection('tableSessions').doc(), ref = db.collection('orders').doc();
    await table.set({ restaurantId: tenants[i], tableName: table.id, activeSessionId: sitting.id, qrToken: randomBytes(16).toString('hex') });
    await sitting.set({ restaurantId: tenants[i], tableDocId: table.id, tableName: table.id, status: 'active', revision: 1, participants: [] });
    await ref.set({ restaurantId: tenants[i], sessionId: sitting.id, tableDocId: table.id, tableNumber: table.id, orderNumber: ref.id,
      status: 'New', items: [{ id: 'synthetic', name: 'Synthetic item', price: 1, quantity: 1 }], totalAmount: 1, receivedAt: new Date().toISOString() });
    return { ref, sitting, table };
  };
  const form = () => { const f = new FormData(); f.set('name', 'Synthetic menu'); f.set('image', new Blob([Buffer.from([137,80,78,71,13,10,26,10])], { type: 'image/png' }), 'audit.png'); return f; };
  try {
    application = require('../server').createApplication({ db: wrapped, config });
    realtime.secureRealtime = originalRealtime;
    await new Promise(r => application.httpServer.listen(0, '127.0.0.1', r)); base = `http://127.0.0.1:${application.httpServer.address().port}`;
    await db.collection('platformUsers').doc(digest(platformLogin)).set({ login: platformLogin, role: 'platform_admin', capabilities: ['platform.tenants.manage'], passwordHash: await hashPassword(password), version: 1, enabled: true });
    platform = await login(platformLogin, true);
    for (const id of tenants) {
      await db.collection('restaurantTenants').doc(id).set({ restaurantId: id, status: 'active', setupStatus: 'complete', version: 1 });
      await db.collection('tenantSubscriptions').doc(id).set({ restaurantId: id, plan: 'STANDARD', subscriptionStatus: 'configured' });
      const adminId = randomUUID(), name = `owner-${id}@example.invalid`;
      await db.collection('admins').doc(adminId).set({ restaurantId: id });
      await security.provision({ restaurantId: id, adminId, login: name, password, role: 'owner', reason: 'Disposable audit fixture' }, null, true);
      owners.push(await login(name));
    }
    await t.test('area deletion rejects acknowledged suspension', async () => {
      const a = await area(0), b = await area(1);
      assert.equal((await call('DELETE', `/api/areas/${tenants[0]}/${b.id}`, undefined, owners[0])).status, 403);
      assert.equal((await b.get()).exists, true);
      await race('transaction', () => call('DELETE', `/api/areas/${tenants[0]}/${a.id}`, undefined, owners[0]), async r => {
        assert.equal(r.status, 401); assert.equal((await a.get()).exists, true);
        assert.equal((await call('DELETE', `/api/areas/${tenants[1]}/${b.id}`, undefined, owners[1])).status, 200);
        assert.equal((await b.get()).exists, false);
      });
    });
    await t.test('manual order status rejects acknowledged suspension', async () => {
      const a = await order(0), b = await order(1);
      const update = (ref, auth) => call('PATCH', `/api/orders/${ref.id}/status`, { status: 'In-Progress', prepTime: 12 }, auth);
      assert.equal((await update(b.ref, owners[0])).status, 403); assert.equal((await b.ref.get()).data().status, 'New');
      await race('transaction', () => update(a.ref, owners[0]), async r => {
        assert.equal(r.status, 401); assert.equal((await a.ref.get()).data().status, 'New');
        assert.equal((await update(b.ref, owners[1])).status, 200); assert.equal((await b.ref.get()).data().status, 'In-Progress');
      });
    });
    await t.test('kitchen command commit and receipt recovery revalidate tenant, role and current assignment', async () => {
      const ownerCook = await login(`owner-${tenants[0]}@example.invalid`, false, 'kitchen');
      const foreignCook = await login(`owner-${tenants[1]}@example.invalid`, false, 'kitchen');
      const fixture = await order(0);
      const path = `/api/orders/${fixture.ref.id}/preparation`;
      const blocked = { commandId: randomUUID(), operation: 'start', expectedRevision: 0 };
      assert.equal((await call('PATCH', `/api/orders/${fixture.ref.id}/status`, { status: 'Ready' }, owners[0])).data.code,
        'INVALID_PREPARATION_TRANSITION');
      await race('transaction', () => call('POST', path, blocked, ownerCook), async result => {
        assert.equal(result.status, 401);
        assert.equal((await fixture.ref.get()).data().kitchen, undefined);
        assert.equal((await db.collection('kitchenCommands').where('orderId', '==', fixture.ref.id).get()).size, 0);
      });

      const staffId = randomUUID(), name = `cook-${staffId}@example.invalid`;
      await db.collection('staff').doc(staffId).set({ restaurantId: tenants[0], name: 'Synthetic cook' });
      const initialOwner = await security.authenticate(owners[0].cookie.split('=')[1]);
      await security.provision({ login: name, password, restaurantId: tenants[0], role: 'kitchen', staffId,
        reason: 'Disposable preparation authority fixture' }, initialOwner);
      const cook = await loginStaffFixture(name, kitchenFixtureIp, 'kitchen');
      const principal = await security.authenticate(cook.cookie.split('=')[1]);
      const started = { ...blocked, commandId: randomUUID() };
      assert.equal((await call('POST', path, started, cook)).status, 200);
      const receipt = `${path}/commands/${started.commandId}`;
      assert.equal((await call('GET', receipt, undefined, cook)).status, 200);
      assert.equal((await call('GET', receipt, undefined, ownerCook)).status, 404);
      assert.equal((await call('GET', receipt, undefined, foreignCook)).status, 403);
      await status('suspended');
      try {
        assert.equal((await call('GET', receipt, undefined, cook)).status, 401);
        assert.equal((await call('POST', path, started, cook)).status, 401);
      } finally { await status('active'); }
      const member = db.collection('memberships').doc(principal.membershipId);
      await member.update({ role: 'waiter', version: (await member.get()).data().version + 1 });
      await db.collection('staffAssignments').doc(randomUUID()).set({ restaurantId: tenants[0], staffId,
        tableDocId: fixture.table.id, date: new Date().toISOString().slice(0, 10) });
      const scopedWaiter = await loginStaffFixture(name, kitchenFixtureIp);
      assert.equal((await call('GET', receipt, undefined, cook)).status, 401);
      const admin = await db.collection('admins').doc(initialOwner.adminId).get();
      await admin.ref.update({ restaurantTimezone: 'UTC' });
      try {
        const history = await call('GET', `/api/orders/history/${tenants[0]}`, undefined, scopedWaiter);
        assert.equal(history.status, 200);
        assert.ok(history.data.orders.some(row => row._id === fixture.ref.id));
      } finally { await admin.ref.set(admin.data()); }
      assert.equal((await call('GET', receipt, undefined, scopedWaiter)).status, 403);
      assert.equal((await call('POST', path, started, scopedWaiter)).status, 403);
      assert.equal((await fixture.ref.get()).data().kitchen.revision, 1);
      assert.equal((await db.collection('kitchenCommands').where('orderId', '==', fixture.ref.id).get()).size, 1);
    });
    await t.test('settlement rechecks suspension, retains committed receipts, and rejects a second command', async () => {
      const a = await order(0), b = await order(1);
      const payload = o => ({ commandId: randomUUID(), sessionId: o.sitting.id, orderIds: [o.ref.id], method: 'Cash',
        verifiedFullBill: true, amount: 1, tableNumber: o.table.id });
      const pay = (data, i, auth = owners[i]) => call('POST', `/api/payments/${tenants[i]}`, data, auth);
      const records = o => db.collection('payments').where('orderIds', 'array-contains', o.ref.id).get();
      const first = payload(a);
      assert.equal((await pay(payload(b), 0)).status, 403);
      assert.equal((await call('PATCH', `/api/orders/${a.ref.id}/status`, { status: 'Paid' }, owners[0])).data.code, 'SETTLEMENT_REQUIRED');
      await race('transaction', () => pay(first, 0), async result => {
        assert.equal(result.status, 401);
        assert.equal((await records(a)).size, 0);
        assert.equal((await a.ref.get()).data().status, 'New');
        assert.equal((await a.sitting.get()).data().status, 'active');
        assert.equal((await pay(payload(b), 1)).status, 200);
      });
      const confirmed = await pay(first, 0);
      assert.equal(confirmed.status, 200, JSON.stringify(confirmed.data));
      assert.equal((await a.ref.get()).data().status, 'Paid');
      assert.equal((await a.ref.get()).data().preparationStatus, 'New');
      assert.equal((await a.sitting.get()).data().status, 'closed');
      assert.equal((await a.table.get()).data().activeSessionId, null);
      assert.equal((await pay(first, 0)).data.paymentId, confirmed.data.paymentId);
      assert.equal((await pay({ ...first, commandId: randomUUID() }, 0)).data.code, 'ALREADY_SETTLED');
      assert.equal((await pay({ ...first, amount: 2 }, 0)).data.code, 'COMMAND_CONFLICT');
      await status('suspended');
      try {
        assert.equal((await pay(first, 0)).status, 401);
        const recovery = await call('GET', `/api/payments/${tenants[0]}/${first.commandId}`, undefined, owners[0]);
        assert.equal(recovery.status, 200, JSON.stringify(recovery.data));
        assert.equal(recovery.data.paymentId, confirmed.data.paymentId);
        assert.equal((await call('GET', `/api/payments/${tenants[0]}/${first.commandId}`, undefined, owners[1])).status, 403);
      } finally { await status('active'); }
      assert.equal((await records(a)).size, 1);
    });
    await t.test('settlement rejects omitted orders and exposes an authorized historical review flag', async () => {
      const a = await order(0);
      const other = db.collection('orders').doc();
      await other.set({ ...(await a.ref.get()).data(), status: 'Ready' });
      const route = `/api/payments/${tenants[0]}`;
      const body = { orderIds: [a.ref.id], sessionId: a.sitting.id, amount: 2, method: 'Cash', verifiedFullBill: true, commandId: randomUUID() };
      assert.equal((await call('POST', route, body, owners[0])).data.code, 'BILL_CHANGED');
      await other.update({ status: 'Paid' });
      const denied = await call('POST', route, { ...body, orderIds: [a.ref.id, other.id] }, owners[0]);
      assert.equal(denied.data.code, 'PAYMENT_RECONCILIATION_REQUIRED');
      const reviewId = denied.data.error.match(/\(([a-f0-9]{64})\)/)[1];
      const review = await call('GET', `${route}/review/${reviewId}`, undefined, owners[0]);
      assert.equal(review.data.reason, 'historical_payment_or_order_state');
      assert.equal((await a.ref.get()).data().status, 'New');
    });
    await t.test('checkout hold blocks new orders, and a lost response can recover despite notification failure', async () => {
      const a = await order(0), route = `/api/payments/${tenants[0]}`, actor = owners[0];
      const checkout = (action, holdId) => call('POST', `${route}/checkout`, { sessionId: a.sitting.id, action, holdId }, actor);
      const tenantPayments = db.collection('payments').where('restaurantId', '==', tenants[0]);
      const paymentHistory = async () => (await tenantPayments.get()).docs.map(doc => [doc.id, doc.data(), doc.updateTime]);
      const prior = await order(0);
      const priorPayment = await call('POST', route, { commandId: randomUUID(), sessionId: prior.sitting.id,
        orderIds: [prior.ref.id], method: 'Cash', amount: 1, verifiedFullBill: true }, actor);
      assert.equal(priorPayment.status, 200);
      const history = await paymentHistory();
      assert.ok(history.some(([id]) => id === priorPayment.data.paymentId));
      const orderBody = { restaurantId: tenants[0], commandId: randomUUID(), sessionId: a.sitting.id,
        tableNumber: a.table.id, items: [{ id: 'unavailable-fixture', quantity: 1 }] };
      const first = await checkout('hold');
      assert.equal(first.status, 200);
      const original = (await a.sitting.get()).data().checkoutHold;
      assert.equal(original.id, first.data.holdId);
      assert.equal((await call('POST', '/api/orders', orderBody, actor)).data.code, 'CHECKOUT_IN_PROGRESS');
      const missing = await checkout('release');
      assert.equal(missing.status, 409); assert.equal(missing.data.code, 'CHECKOUT_CHANGED');
      const malformed = await checkout('release', 'invalid/id');
      assert.equal(malformed.status, 400); assert.equal(malformed.data.code, 'INVALID_INPUT');
      assert.deepEqual((await a.sitting.get()).data().checkoutHold, original);
      assert.equal((await checkout('release', first.data.holdId)).status, 200);
      assert.equal((await a.sitting.get()).data().checkoutHold, null);
      assert.equal((await checkout('release', first.data.holdId)).status, 200);
      const hold = await checkout('hold');
      const replacement = (await a.sitting.get()).data().checkoutHold;
      assert.equal(replacement.id, hold.data.holdId); assert.notEqual(replacement.id, original.id);
      assert.equal((await checkout('release', original.id)).data.code, 'CHECKOUT_CHANGED');
      assert.equal((await checkout('release')).data.code, 'CHECKOUT_CHANGED');
      assert.deepEqual((await a.sitting.get()).data().checkoutHold, replacement);
      assert.equal((await call('POST', '/api/orders', orderBody, actor)).data.code, 'CHECKOUT_IN_PROGRESS');
      assert.deepEqual((await db.collection('orders').where('sessionId', '==', a.sitting.id).get()).docs.map(d => d.id), [a.ref.id]);
      assert.deepEqual(await paymentHistory(), history);
      const commandId = randomUUID();
      const settlement = { commandId, sessionId: a.sitting.id, orderIds: hold.data.orderIds, holdId: hold.data.holdId,
        amount: 1, method: 'UPI', verifiedFullBill: true };
      const failuresBefore = paymentNotificationFailures;
      failPaymentNotification = true;
      try {
        const response = await fetch(base + route, { method: 'POST', headers: { Origin: config.origins[0],
          'Content-Type': 'application/json', Cookie: actor.cookie, 'X-Reztro-CSRF': actor.csrf, 'X-Reztro-Client': actor.client },
        body: JSON.stringify(settlement) });
        assert.equal(response.status, 200);
        await response.body.cancel();
      } finally { failPaymentNotification = false; }
      assert.ok(paymentNotificationFailures > failuresBefore, 'Notification store failure must actually occur');
      const recovered = await call('GET', `${route}/${commandId}`, undefined, actor);
      assert.equal(recovered.data.amount, 1);
      assert.equal(recovered.data.replayed, true);
      assert.equal((await a.sitting.get()).data().status, 'closed');
      assert.equal((await db.collection('paymentOutbox').doc(recovered.data.paymentId).get()).data().sent, false);
      const committed = await paymentHistory();
      assert.deepEqual(committed.filter(([id]) => id !== recovered.data.paymentId), history);
      assert.equal(committed.length, history.length + 1);
      assert.equal(committed.find(([id]) => id === recovered.data.paymentId)[1].holdId, replacement.id);
      assert.deepEqual((await call('POST', route, settlement, actor)).data, recovered.data);
      assert.deepEqual(await paymentHistory(), committed);
    });
    await t.test('uploaded asset is flagged when suspension wins the authorization race', async () => {
      const commandId = randomUUID();
      const upload = (i, auth = owners[i]) => {
        const body = form(); body.delete('name'); body.set('purpose', 'invoice-logo'); body.set('commandId', commandId);
        return call('POST', `/api/upload/image/${tenants[i]}`, body, auth);
      };
      const before = uploads.length;
      assert.equal((await upload(1, owners[0])).status, 403);
      await race('upload:effect', () => upload(0), async r => {
        assert.equal(r.status, 401);
        assert.equal(uploads.length, before + 1);
        const ops = await db.collection('uploadOperations').where('restaurantId', '==', tenants[0]).get();
        const orphan = ops.docs.find(doc => doc.data().state === 'orphaned');
        assert.equal(orphan.data().reviewRequired, true);
        assert.equal(orphan.data().assets.image.url, 'https://example.invalid/synthetic-image.png');
        assert.equal((await upload(1)).status, 200);
        const beforeRetry = uploads.length;
        assert.equal((await upload(1)).status, 200);
        assert.equal(uploads.length, beforeRetry);
      });
      assert.equal((await upload(0)).data.code, 'UPLOAD_REVIEW_REQUIRED');
    });
    await t.test('menu metadata rejects suspension after a completed fake upload', async () => {
      const create = (i, auth = owners[i]) => call('POST', `/api/menu/${tenants[i]}`, form(), auth);
      const before = uploads.length;
      assert.equal((await create(1, owners[0])).status, 403); assert.equal(uploads.length, before);
      await race('transaction', () => create(0), async r => {
        assert.equal(r.status, 401);
        assert.equal(uploads.length, before + 1);
        assert.equal((await db.collection('menuItems').where('restaurantId', '==', tenants[0]).get()).size, 0);
        const other = await create(1); assert.equal(other.status, 201);
        assert.equal((await db.collection('menuItems').doc(other.data.item.id).get()).data().restaurantId, tenants[1]);
      }, 1);
    });
    await t.test('media links are bound to purpose and target, and menu image/video retry uses the same operation', async () => {
      const tenant = tenants[0], auth = owners[0], path = `/api/upload/image/${tenant}`;
      const stage = async purpose => {
        const body = form(); body.delete('name'); body.set('purpose', purpose);
        const response = await call('POST', path, body, auth);
        assert.equal(response.status, 200, JSON.stringify(response.data));
        return response.data;
      };
      const [logo, qr, photo] = await Promise.all(['invoice-logo', 'upi-qr', 'profile-photo'].map(stage));
      const billing = `/api/billing-config/${tenant}`;
      assert.equal((await call('PUT', billing, { header: { logoUrl: qr.imageUrl, logoUploadId: qr.uploadId } }, auth)).status, 403);
      assert.equal((await call('PUT', billing, { header: { logoUrl: logo.imageUrl, logoUploadId: logo.uploadId,
        upiQrUrl: qr.imageUrl, upiQrUploadId: qr.uploadId } }, auth)).status, 200);
      assert.equal((await call('PUT', `/api/admin/profile/${tenant}`, { profileImage: photo.imageUrl, profileUploadId: photo.uploadId }, auth)).status, 200);
      assert.equal((await call('PUT', billing, { header: { logoUrl: logo.imageUrl, upiQrUrl: '' } }, auth)).status, 200);
      assert.equal((await stage('upi-qr')).uploadId, qr.uploadId);
      assert.equal((await call('PUT', billing, { header: { logoUrl: logo.imageUrl, upiQrUrl: qr.imageUrl, upiQrUploadId: qr.uploadId } }, auth)).status, 200);
      for (const id of [logo.uploadId, qr.uploadId, photo.uploadId]) {
        assert.equal((await db.collection('uploadOperations').doc(id).get()).data().state, 'linked');
      }
      const commandId = randomUUID();
      const media = () => {
        const body = form(); body.set('commandId', commandId);
        body.set('model', new Blob([Buffer.from('0000ftyp')], { type: 'video/mp4' }), 'menu.mp4');
        return body;
      };
      const count = uploads.length;
      const first = await call('POST', `/api/menu/${tenant}`, media(), auth);
      assert.equal(first.status, 201);
      assert.ok(first.data.item.modelUrl);
      assert.equal((await call('POST', `/api/menu/${tenant}`, media(), auth)).data.item.id, first.data.item.id);
      assert.equal(uploads.length, count + 2);
    });
    // Reuse the same real HTTP fixtures for all three commit boundaries.
    const fixture = async kind => {
      if (kind === 'area') {
        const ref = await area(0), table = db.collection('tables').doc();
        await table.set({ restaurantId: tenants[0], areaId: ref.id, area: 'Synthetic audit area', tableName: 'Retained table' });
        return { start: () => call('DELETE', `/api/areas/${tenants[0]}/${ref.id}`, undefined, owners[0]), ok: 200,
          check: async changed => { assert.equal((await ref.get()).exists, !changed); assert.equal((await table.get()).data().area, 'Synthetic audit area'); } };
      }
      if (kind === 'order') {
        const { ref } = await order(0);
        // Seed an eligible Preparing order even when the fixture is created
        // after suspension. The operation under test is Ready, not fixture setup.
        await ref.update({ status: 'In-Progress', readyItemNames: ['Synthetic item'] });
        return { start: () => call('PATCH', `/api/orders/${ref.id}/status`, { status: 'Ready', prepTime: 8 }, owners[0]), ok: 200,
          check: async changed => { assert.equal((await ref.get()).data().status, changed ? 'Ready' : 'In-Progress'); } };
      }
      const name = `metadata-${randomUUID()}`;
      return { start: () => { const body = form(); body.set('name', name); return call('POST', `/api/menu/${tenants[0]}`, body, owners[0]); }, ok: 201,
        check: async changed => { assert.equal((await db.collection('menuItems').where('name', '==', name).get()).size, changed ? 1 : 0); } };
    };
    for (const kind of ['area', 'order', 'menu']) {
      await t.test(`${kind}: committed-before-suspension remains valid and reactivation restores writes`, async () => {
        const first = await fixture(kind); assert.equal((await first.start()).status, first.ok); await first.check(true);
        await status('suspended'); await first.check(true);
        const next = await fixture(kind); assert.equal((await next.start()).status, 401); await next.check(false);
        await status('active'); assert.equal((await next.start()).status, next.ok); await next.check(true);
        if (kind === 'order') { assert.equal((await next.start()).status, next.ok); await next.check(true); }
        if (kind === 'area') assert.equal((await next.start()).status, 403, 'existing missing-area ownership semantics preserved');
      });
      for (const mode of ['retry', 'revoked', 'expired', 'membership', 'role']) await t.test(`${kind}: ${mode} is rechecked at commit with no success emission`, async () => {
        const f = await fixture(kind), principal = await security.authenticate(owners[0].cookie.split('=')[1]);
        const sessionRef = db.collection('authSessions').doc(principal.sessionId), memberRef = db.collection('memberships').doc(principal.membershipId);
        const oldSession = (await sessionRef.get()).data(), oldMember = (await memberRef.get()).data();
        let enter, release; const entered = new Promise(r => { enter = r; }), gate = new Promise(r => { release = r; });
        const control = { transaction: true, skip: kind === 'menu' ? 1 : 0, retry: mode === 'retry', attempts: 0, enter, gate };
        const beforeAudits = await successfulAudits();
        armed = control; const beforeEvents = events.length, beforeUploads = uploads.length, pending = f.start();
        try {
          await Promise.race([entered, pending.then(r => { throw new Error(`Request completed before barrier: HTTP ${r.status}`); })]);
          if (mode === 'retry') await status('suspended');
          if (mode === 'revoked') await sessionRef.update({ revokedAt: new Date() });
          if (mode === 'expired') await sessionRef.update({ expiresAt: new Date(0) });
          if (mode === 'membership') await memberRef.update({ enabled: false });
          // Same version deliberately tests capability derivation independently of version invalidation.
          if (mode === 'role') await memberRef.update({ role: 'cashier', grants: [] });
          release(); const result = await pending;
          assert.equal(result.status, mode === 'role' ? 403 : 401);
          await f.check(false); assert.equal(events.length, beforeEvents);
          assert.equal(await successfulAudits(), beforeAudits, 'rejected write creates no successful business audit');
          assert.equal(control.attempts, mode === 'retry' ? 2 : 1);
          if (kind === 'menu') assert.equal(uploads.length, beforeUploads + 1, 'provider call happens once outside Firestore retries');
        } finally {
          release(); await pending; armed = null;
          await sessionRef.set(oldSession); await memberRef.set(oldMember);
          if (mode === 'retry') await status('active');
        }
        const retryEvents = events.length, retryUploads = uploads.length;
        const activeRetry = { transaction: true, retry: true, attempts: 0, enter() {}, gate: Promise.resolve() };
        if (mode === 'retry') armed = activeRetry;
        assert.equal((await f.start()).status, f.ok); await f.check(true);
        if (mode === 'retry') {
          assert.equal(activeRetry.attempts, 2);
          if (kind === 'order') {
            assert.deepEqual(events.slice(retryEvents).map(event => event.name), ['kitchen_updated', 'order_updated'],
              'each scoped projection emits once after a successful retry');
          } else {
            assert.equal(events.length - retryEvents, kind === 'menu' ? 0 : 1, 'emit once after successful retry, never inside callback');
          }
          if (kind === 'menu') assert.equal(uploads.length, retryUploads + 1, 'successful SDK retry also uploads only once');
        }
      });
    }
    const assignmentsPath = '/api/staff-assignments';
    const assignments = db.collection('staffAssignments');
    const staff = db.collection('staff');
    const floor = db.collection('areas').doc(), table = db.collection('tables').doc();
    const foreignFloor = db.collection('areas').doc(), foreignTable = db.collection('tables').doc();
    await Promise.all([
      floor.set({ restaurantId: tenants[0], name: 'Assignment Floor' }),
      table.set({ restaurantId: tenants[0], areaId: floor.id, area: 'Assignment Floor', tableName: 'Assignment Table' }),
      foreignFloor.set({ restaurantId: tenants[1], name: 'Foreign Floor' }),
      foreignTable.set({ restaurantId: tenants[1], areaId: foreignFloor.id, area: 'Foreign Floor', tableName: 'Foreign Table' }),
    ]);
    const managerStaff = staff.doc(), managerName = `manager-${randomUUID()}@example.invalid`;
    await managerStaff.set({ restaurantId: tenants[0], name: 'Assignment manager' });
    const owner = await security.authenticate(owners[0].cookie.split('=')[1]);
    await security.provision({ login: managerName, password, role: 'manager', staffId: managerStaff.id, reason: 'Disposable assignment fixture' }, owner);
    const manager = await login(managerName);
    const assignmentFixture = async (operation, tenant = 0) => {
      const person = staff.doc(), ref = assignments.doc();
      await person.set({ restaurantId: tenants[tenant], name: 'Assignment staff' });
      const body = { staffId: person.id, staffName: 'Assignment staff', role: 'Waiter', isHelper: false,
        areaId: tenant ? foreignFloor.id : floor.id, scopeType: 'table', tableDocId: tenant ? foreignTable.id : table.id,
        date: new Date().toISOString().slice(0, 10), time: '09:00' };
      if (operation !== 'create') await ref.set({ ...body, restaurantId: tenants[tenant], assignedAt: 'Historical timestamp' });
      const path = `${assignmentsPath}/${operation === 'create' ? tenants[tenant] : ref.id}`;
      const query = assignments.where('staffId', '==', person.id);
      const state = async (read = q => q.get()) => (await read(query)).docs.map(doc => ({ id: doc.id, ...doc.data() }));
      const start = auth => call({ create: 'POST', update: 'PUT', delete: 'DELETE' }[operation], path,
        operation === 'create' ? body : operation === 'update' ? { time: '10:00' } : undefined, auth);
      async function checkSuccess(result) {
        assert.equal(result.status, operation === 'create' ? 201 : 200, JSON.stringify(result.data));
        const rows = await state();
        assert.equal(rows.length, operation === 'delete' ? 0 : 1);
        if (operation === 'create') assert.equal(rows[0].id, result.data.assignment.id);
        if (operation === 'update') {
          assert.equal(rows[0].time, '10:00');
          assert.equal(rows[0].assignedAt, 'Historical timestamp');
        }
      }
      return { person, ref, body, path, state, start, checkSuccess };
    };
    const pauseWrite = async (start, inspect, options = {}) => {
      const entered = Promise.withResolvers(), release = Promise.withResolvers();
      const control = { transaction: true, attempts: 0, enter: entered.resolve, gate: release.promise, ...options };
      armed = control;
      const beforeEvents = events.length, pending = start();
      try {
        await Promise.race([entered.promise, pending.then(r => assert.fail(`Request completed before the write barrier: HTTP ${r.status}`))]);
        assert.equal(events.length, beforeEvents, 'no event from an uncommitted attempt');
        await inspect(pending, control, release.resolve, beforeEvents);
      } finally { release.resolve(); await pending; armed = null; }
    };
    await t.test('logout-all fences current authority in both identity realms', async t => {
      const platformSecurity = createSecurity({ db, config, realm: 'platform' });
      const email = randomUUID() + '@example.invalid', id = digest(email);
      const profile = staff.doc(), platformUser = db.collection('platformUsers').doc(id);
      const credentials = { restaurant: password, platform: password };
      const reason = 'Disposable logout verification';
      await profile.create({ restaurantId: tenants[0], name: 'Logout fixture' });
      const input = { restaurantId: tenants[0], login: email, role: 'waiter', staffId: profile.id, reason };
      await security.provision({ ...input, password }, owner);
      await platformUser.create({ login: email, passwordHash: await hashPassword(password), version: 1,
        enabled: true, role: 'platform_admin', capabilities: ['platform.tenants.manage'] });
      async function signIn(realm) {
        const service = realm === 'platform' ? platformSecurity : security;
        const application = realm === 'platform' ? 'platform' : 'staff-dashboard';
        let cookie;
        const result = await service.login({ body: { login: email, password: credentials[realm] },
          headers: { origin: config.origins[0], 'x-reztro-client': application },
          socket: { remoteAddress: 'logout-' + id } }, {
          cookie(key, raw) { cookie = key + '=' + raw; }, set() {},
        });
        return { cookie, csrf: result.csrfToken, client: application };
      }
      for (const realm of ['restaurant', 'platform']) {
        const isPlatform = realm === 'platform', other = isPlatform ? 'restaurant' : 'platform';
        const authPath = isPlatform ? '/api/platform/auth/' : '/api/auth/';
        const user = db.collection(isPlatform ? 'platformUsers' : 'authUsers').doc(id);
        const audit = db.collection(isPlatform ? 'platformAudit' : 'securityAudit').where('actorId', '==', id);
        const allowed = async () => (await audit.get()).docs.filter(doc =>
          doc.data().event === 'logout_all' && doc.data().outcome === 'allowed').map(doc => doc.id).sort();
        const logoutAll = auth => call('POST', authPath + 'logout-all', {}, auth);
        const active = async auth => (await call('GET', authPath + 'session', undefined, auth)).status;
        const otherSession = await signIn(other);
        for (const change of ['reset', 'revocation']) {
          await t.test(realm + ' logout-all rejects an initiating session superseded by ' + change, async () => {
            const start = await signIn(realm), before = await allowed();
            await pauseWrite(() => logoutAll(start), async (pending, control, release) => {
              if (change === 'reset') {
                credentials[realm] = randomBytes(24).toString('hex');
                if (isPlatform) await platformSecurity.recoverPlatform({ login: email, password: credentials[realm],
                  expectedVersion: (await user.get()).data().version, reason, verificationReference: 'Disposable verified operator' });
                else await security.provision({ ...input, password: credentials[realm] }, owner);
              } else {
                assert.equal((await call('POST', authPath + 'logout', {}, start)).status, 200);
              }
              const fresh = await signIn(realm), currentVersion = (await user.get()).data().version;
              release();
              const denied = await pending;
              assert.equal(denied.status, 401, JSON.stringify(denied.data));
              assert.equal(denied.data.code, 'UNAUTHENTICATED');
              assert.equal(control.attempts, change === 'revocation' ? 2 : 1);
              assert.equal((await user.get()).data().version, currentVersion);
              assert.deepEqual(await allowed(), before);
              assert.equal(await active(fresh), 200);
            }, { retry: change === 'revocation' });
          });
        }
        await t.test(realm + ' logout-all rolls back a failed commit and revokes only its own realm on success', async () => {
          const first = await signIn(realm), second = await signIn(realm);
          const before = await allowed(), version = (await user.get()).data().version;
          await pauseWrite(() => logoutAll(first), async (pending, control, release) => {
            release();
            assert.equal((await pending).status, 503);
          }, { lock: true, conflictingCreate: profile });
          assert.deepEqual(await allowed(), before);
          assert.equal((await user.get()).data().version, version);
          assert.equal(await active(first), 200);
          assert.equal((await logoutAll(first)).status, 200);
          assert.equal((await allowed()).length, before.length + 1);
          assert.equal((await user.get()).data().version, version + 1);
          assert.equal(await active(first), 401);
          assert.equal(await active(second), 401);
          assert.equal((await call('GET', isPlatform ? '/api/auth/session' : '/api/platform/auth/session', undefined, otherSession)).status, 200);
        });
      }
    });
    await t.test('sitting assignment is current for creation, participation and replay', async t => {
      const tenant = tenants[0], profile = staff.doc(), assignment = assignments.doc();
      const loginName = profile.id + '@example.invalid';
      await profile.create({ restaurantId: tenant, name: 'Floor waiter' });
      const admin = (await db.collection('admins').where('restaurantId', '==', tenant).get()).docs[0];
      await admin.ref.update({ restaurantTimezone: 'UTC' });
      await security.provision({ restaurantId: tenant, login: loginName, password, role: 'waiter',
        staffId: profile.id, reason: 'Disposable sitting scope verification' }, owner);
      const actor = await loginStaffFixture(loginName);
      const currentAssignment = { restaurantId: tenant, staffId: profile.id, area: 'Assignment Floor',
        scopeType: 'table', areaId: floor.id, tableDocId: table.id, date: new Date().toISOString().slice(0, 10) };
      const commandId = randomUUID();
      const open = () => call('POST', '/api/sessions/join', { restaurantId: tenant, tableDocId: table.id, commandId }, actor);
      let sessionId;
      const join = () => call('POST', '/api/sessions/' + sessionId + '/login', { name: 'Waiter', phone: 'fixture' }, actor);
      const state = async () => {
        const scan = async name => (await db.collection(name).where('tableDocId', '==', table.id).get()).docs
          .map(doc => [doc.id, doc.data()]);
        return [(await table.get()).data(), await scan('tableSessions'), await scan('sessionCommands')];
      };
      async function denied(start, change, retry = false) {
        await assignment.set(currentAssignment);
        const before = await state();
        await pauseWrite(start, async (pending, control, release, eventCount) => {
          await change(); release();
          const result = await pending;
          assert.equal(result.status, 403, JSON.stringify(result.data));
          assert.equal(control.attempts, retry ? 2 : 1);
          assert.deepEqual(await state(), before);
          assert.equal(events.length, eventCount);
        }, { retry });
      }
      await t.test('removed assignment leaves no new sitting, pointer, receipt or event', () =>
        denied(open, () => assignment.delete()));
      await assignment.set(currentAssignment);
      const opened = await open();
      assert.equal(opened.status, 201, JSON.stringify(opened.data));
      sessionId = opened.data.sessionId;
      await t.test('stale sitting command replay rereads a reassigned table on retry', () =>
        denied(open, () => assignment.update({ tableDocId: foreignTable.id }), true));
      await t.test('expired dated assignment leaves participant and sitting unchanged', () =>
        denied(join, () => assignment.update({ date: '2000-01-01' })));
      await assignment.set(currentAssignment);
      const joined = await join();
      assert.equal(joined.status, 200, JSON.stringify(joined.data));
      assert.equal((await db.collection('tableSessions').doc(sessionId).get()).data().participants.length, 1);
      await t.test('participant replay checks current assignment on transaction retry', () =>
        denied(join, () => assignment.delete(), true));
    });
    const staffEvents = (beforeEvents, count) => assert.deepEqual(events.slice(beforeEvents),
      count ? [{ room: `restaurant:${tenants[0]}`, name: 'staff_updated' }] : []);
    for (const operation of ['create', 'update', 'delete']) {
      const auth = operation === 'update' ? owners[0] : manager;
      const principal = await security.authenticate(auth.cookie.split('=')[1]);
      const session = db.collection('authSessions').doc(principal.sessionId);
      const membership = db.collection('memberships').doc(principal.membershipId);
      const fixture = await assignmentFixture(operation);
      const denials = [
        ['suspension', () => status('suspended'), () => status('active'), 401, 'TENANT_UNAVAILABLE'],
        ['revocation', () => session.update({ revokedAt: new Date() }), () => session.update({ revokedAt: null }), 401, 'UNAUTHENTICATED'],
        ['role downgrade', () => membership.update({ role: 'cashier' }), () => membership.update({ role: principal.role }), 403, 'FORBIDDEN'],
        ['membership version change', () => membership.update({ version: 2 }), () => membership.update({ version: 1 }), 401, 'UNAUTHENTICATED'],
      ];
      for (const [label, change, restore, httpStatus, code] of denials) {
        await t.test(`assignment ${operation} rejects ${label} after HTTP admission`, async () => {
          const before = await fixture.state();
          try {
            await pauseWrite(() => fixture.start(auth), async (pending, _control, release, beforeEvents) => {
              await change(); release();
              const result = await pending;
              assert.equal(result.status, httpStatus);
              assert.equal(result.data.code, code);
              assert.deepEqual(await fixture.state(), before);
              staffEvents(beforeEvents, 0);
            });
          } finally { await restore(); }
        });
      }
      await t.test(`assignment ${operation} rechecks authority on SDK retry and emits only after commit`, async () => {
        const before = await fixture.state();
        try {
          await pauseWrite(() => fixture.start(auth), async (pending, control, release, beforeEvents) => {
            await session.update({ revokedAt: new Date() }); release();
            assert.equal((await pending).status, 401);
            assert.equal(control.attempts, 2);
            assert.deepEqual(await fixture.state(), before);
            staffEvents(beforeEvents, 0);
          }, { retry: true });
        } finally { await session.update({ revokedAt: null }); }
        await pauseWrite(() => fixture.start(auth), async (pending, control, release, beforeEvents) => {
          release(); await fixture.checkSuccess(await pending);
          assert.equal(control.attempts, 2);
          staffEvents(beforeEvents, 1);
        }, { retry: true });
      });
      await t.test(`assignment ${operation} serializes with concurrent revocation`, async () => {
        const concurrent = await assignmentFixture(operation);
        const before = await concurrent.state();
        try {
          await pauseWrite(() => concurrent.start(auth), async (pending, _control, release, beforeEvents) => {
            const started = Promise.withResolvers();
            const revoking = db.runTransaction(async tx => {
              const sessionRead = tx.get(session);
              started.resolve(); await sessionRead;
              const prior = await concurrent.state(query => tx.get(query));
              tx.update(session, { revokedAt: new Date() });
              return prior;
            });
            await started.promise; release();
            const [result, atRevocation] = await Promise.all([pending, revoking]);
            if (result.status === 401) {
              assert.deepEqual(await concurrent.state(), before);
              staffEvents(beforeEvents, 0);
            } else {
              await concurrent.checkSuccess(result);
              assert.deepEqual(await concurrent.state(), atRevocation, 'the assignment was visible before revocation committed');
              staffEvents(beforeEvents, 1);
            }
          }, { lock: true });
        } finally { await session.update({ revokedAt: null }); }
      });
    }
    await t.test('assignment writes reject cross-tenant or mismatched scope and preserve all-tables and stale deletion', async () => {
      const local = await assignmentFixture('create'), foreign = await assignmentFixture('update', 1);
      const beforeEvents = events.length, foreignBefore = await foreign.state();
      for (const body of [
        { ...local.body, staffId: foreign.person.id },
        { ...local.body, areaId: foreign.body.areaId, tableDocId: foreign.body.tableDocId },
        { ...local.body, tableDocId: foreign.body.tableDocId },
      ]) assert.equal((await call('POST', local.path, body, manager)).status, 403);
      assert.equal((await call('POST', `${assignmentsPath}/${tenants[1]}`, foreign.body, manager)).status, 403);
      assert.equal((await foreign.start(manager)).status, 403);
      assert.equal((await call('DELETE', foreign.path, undefined, manager)).status, 403);
      staffEvents(beforeEvents, 0);
      assert.deepEqual(await local.state(), []);
      assert.deepEqual(await foreign.state(), foreignBefore);

      const all = await call('POST', local.path, { ...local.body, scopeType: 'area', tableDocId: null }, manager);
      assert.equal(all.status, 201);
      assert.equal((await local.state())[0].tableId, 'All');
      const path = `${assignmentsPath}/${all.data.assignment.id}`;
      await local.person.delete();
      assert.equal((await call('DELETE', path, undefined, manager)).status, 200);
      assert.deepEqual(await local.state(), []);
    });
    await t.test('assignment target, table scope and current record ownership are checked after admission', async () => {
      const creating = await assignmentFixture('create'), updating = await assignmentFixture('update'), deleting = await assignmentFixture('delete');
      for (const [fixture, changedRef, updates] of [
        [creating, creating.person, { restaurantId: tenants[1] }],
        [updating, table, { areaId: foreignFloor.id }],
        [deleting, deleting.ref, { restaurantId: tenants[1] }],
      ]) {
        const old = (await changedRef.get()).data();
        try {
          await pauseWrite(() => fixture.start(manager), async (pending, _control, release, beforeEvents) => {
            await changedRef.update(updates);
            const before = await fixture.state();
            release(); assert.equal((await pending).status, 403);
            assert.deepEqual(await fixture.state(), before);
            staffEvents(beforeEvents, 0);
          });
        } finally { await changedRef.set(old); }
      }
    });
    await t.test('an admitted assignment update cannot recreate a record deleted by another manager', async () => {
      const fixture = await assignmentFixture('update');
      await pauseWrite(() => fixture.start(manager), async (pending, _control, release, beforeEvents) => {
        assert.equal((await call('DELETE', fixture.path, undefined, owners[0])).status, 200);
        release(); assert.equal((await pending).status, 403);
        assert.deepEqual(await fixture.state(), []);
        staffEvents(beforeEvents, 1);
      });
    });
    const ownerSession = db.collection('authSessions').doc(owner.sessionId);
    const ownerMembership = db.collection('memberships').doc(owner.membershipId);
    const staffProfileFixture = async () => {
      const profile = staff.doc(), history = assignments.doc();
      const name = `profile-delete-${randomUUID()}@example.invalid`;
      await profile.set({ restaurantId: tenants[0], name: 'Staff profile fixture', createdAt: 'Historical profile' });
      await security.provision({ login: name, password, role: 'kitchen', staffId: profile.id, reason: 'Disposable staff deletion fixture' }, owner);
      await history.set({ restaurantId: tenants[0], staffId: profile.id, date: '2025-01-01', area: 'Assignment Floor', tableId: 'Assignment Table' });
      const auth = await loginStaffFixture(name, kitchenFixtureIp, 'kitchen');
      const principal = await security.authenticate(auth.cookie.split('=')[1]);
      const user = db.collection('authUsers').doc(principal.userId);
      const membership = db.collection('memberships').doc(principal.membershipId);
      return { profile, user,
        access: () => call('GET', '/api/auth/session', undefined, auth),
        remove: actor => call('DELETE', `/api/staff/${profile.id}`, undefined, actor),
        records: async () => (await db.getAll(profile, user, membership, history)).map(doc => doc.data()),
      };
    };
    const targetStaff = await staffProfileFixture();
    const staffBefore = await targetStaff.records();
    const removeStaff = () => targetStaff.remove(owners[0]);
    const originalMembership = (await ownerMembership.get()).data();
    const staffAuthorityChanges = [
      ['suspension', () => status('suspended'), () => status('active'), 401, 'TENANT_UNAVAILABLE', {}],
      ['owner revocation', () => ownerSession.update({ revokedAt: new Date() }), () => ownerSession.update({ revokedAt: null }), 401, 'UNAUTHENTICATED', {}],
      ['downgrade to manager', () => ownerMembership.update({ role: 'manager' }), () => ownerMembership.set(originalMembership), 403, 'FORBIDDEN', {}],
      ['membership version change', () => ownerMembership.update({ version: originalMembership.version + 1 }), () => ownerMembership.set(originalMembership), 401, 'UNAUTHENTICATED', {}],
      ['owner revocation during an SDK retry', () => ownerSession.update({ revokedAt: new Date() }), () => ownerSession.update({ revokedAt: null }), 401, 'UNAUTHENTICATED', { retry: true }],
    ];
    for (const [label, change, restore, expected, code, options] of staffAuthorityChanges) {
      await t.test(`staff profile deletion rejects ${label} and preserves access`, async () => {
        try {
          await pauseWrite(removeStaff, async (pending, control, release, beforeEvents) => {
            await change(); release();
            const result = await pending;
            assert.equal(result.status, expected);
            assert.equal(result.data.code, code);
            assert.equal(control.attempts, options.retry ? 2 : 1);
            assert.deepEqual(await targetStaff.records(), staffBefore);
            staffEvents(beforeEvents, 0);
          }, options);
        } finally { await restore(); }
        assert.equal((await targetStaff.access()).status, 200);
      });
    }
    await t.test('staff profile deletion rejects cross-tenant requests, lost target ownership, and managers without staff.manage', async () => {
      const beforeEvents = events.length;
      assert.equal((await targetStaff.remove(owners[1])).status, 403);
      assert.equal((await targetStaff.remove(manager)).status, 403);
      staffEvents(beforeEvents, 0);
      try {
        await pauseWrite(removeStaff, async (pending, _control, release, beforeEvents) => {
          await targetStaff.profile.update({ restaurantId: tenants[1] });
          const moved = await targetStaff.records();
          release();
          assert.equal((await pending).status, 403);
          assert.deepEqual(await targetStaff.records(), moved);
          staffEvents(beforeEvents, 0);
        });
      } finally { await targetStaff.profile.set(staffBefore[0]); }
      assert.deepEqual(await targetStaff.records(), staffBefore);
      assert.equal((await targetStaff.access()).status, 200);
    });
    await t.test('staff profile deletion serializes with a concurrent permission change', async () => {
      const concurrent = await staffProfileFixture();
      const before = await concurrent.records();
      try {
        await pauseWrite(() => concurrent.remove(owners[0]), async (pending, _control, release, beforeEvents) => {
          const started = Promise.withResolvers();
          const changing = db.runTransaction(async tx => {
            const membershipRead = tx.get(ownerMembership);
            started.resolve(); await membershipRead;
            const profile = await tx.get(concurrent.profile);
            tx.update(ownerMembership, { role: 'manager' });
            return profile.exists;
          });
          await started.promise; release();
          const [result, existedAtChange] = await Promise.all([pending, changing]);
          assert.equal(result.status, existedAtChange ? 403 : 200);
          assert.deepEqual(await concurrent.records(), existedAtChange ? before : [undefined, ...before.slice(1)]);
          assert.equal((await concurrent.access()).status, existedAtChange ? 200 : 401);
          staffEvents(beforeEvents, existedAtChange ? 0 : 1);
        }, { lock: true });
      } finally { await ownerMembership.set(originalMembership); }
    });
    await t.test('a failed Firestore staff deletion commit preserves the profile and emits no invalidation', async () => {
      // A create precondition rejects the whole real emulator commit, including the queued deletion.
      await pauseWrite(removeStaff, async (pending, control, release, beforeEvents) => {
        release();
        const result = await pending;
        assert.equal(result.status, 503);
        assert.equal(result.data.code, 'SERVICE_UNAVAILABLE');
        assert.equal(control.attempts, 1);
        assert.deepEqual(await targetStaff.records(), staffBefore);
        assert.equal((await targetStaff.access()).status, 200);
        staffEvents(beforeEvents, 0);
      }, { lock: true, conflictingCreate: targetStaff.user });
    });
    await t.test('authorized staff deletion keeps history and emits exactly once after a successful retry', async () => {
      await pauseWrite(removeStaff, async (pending, control, release, beforeEvents) => {
        release();
        assert.equal((await pending).status, 200);
        assert.equal(control.attempts, 2);
        assert.deepEqual(await targetStaff.records(), [undefined, ...staffBefore.slice(1)]);
        assert.equal((await targetStaff.access()).status, 401);
        staffEvents(beforeEvents, 1);
        assert.equal((await removeStaff()).status, 403);
        staffEvents(beforeEvents, 1);
      }, { retry: true });
    });
    const staffWriteFixture = async operation => {
      const editing = operation === 'edit';
      const account = editing ? await staffProfileFixture() : null;
      const employeeId = randomUUID();
      const body = editing ? { name: 'Updated staff profile', role: 'Owner' } :
        { name: 'New staff profile', employeeId, role: 'Waiter', isActive: true };
      const ref = editing ? account.profile : staff.where('employeeId', '==', employeeId);
      const path = `/api/staff/${editing ? ref.id : tenants[0]}`;
      const start = (auth = owners[0], extra = {}) => call(editing ? 'PUT' : 'POST', path, { ...body, ...extra }, auth);
      const state = async (read = ref => ref.get()) => {
        const snap = await read(ref);
        return (editing ? (snap.exists ? [snap] : []) : snap.docs).map(doc => ({ id: doc.id, ...doc.data() }));
      };
      return { account, body, start, state };
    };
    for (const operation of ['create', 'edit']) {
      const f = await staffWriteFixture(operation);
      const before = await f.state();
      for (const [label, change, restore, expected, code, options] of staffAuthorityChanges) {
        await t.test(`staff profile ${operation} rejects ${label} at commit`, async () => {
          try {
            await pauseWrite(f.start, async (pending, control, release, beforeEvents) => {
              await change(); release();
              const result = await pending;
              assert.equal(result.status, expected);
              assert.equal(result.data.code, code);
              assert.equal(control.attempts, options.retry ? 2 : 1);
              assert.deepEqual(await f.state(), before);
              staffEvents(beforeEvents, 0);
            }, options);
          } finally { await restore(); }
          if (f.account) assert.equal((await f.account.access()).status, 200);
        });
      }
      await t.test(`staff profile ${operation} serializes with a concurrent permission change`, async () => {
        const concurrent = await staffWriteFixture(operation);
        const prior = await concurrent.state();
        try {
          await pauseWrite(concurrent.start, async (pending, _control, release, beforeEvents) => {
            const started = Promise.withResolvers();
            const changing = db.runTransaction(async tx => {
              const membershipRead = tx.get(ownerMembership);
              started.resolve(); await membershipRead;
              const state = await concurrent.state(ref => tx.get(ref));
              tx.update(ownerMembership, { role: 'manager' });
              return state;
            });
            await started.promise; release();
            const [result, stateAtChange] = await Promise.all([pending, changing]);
            const committed = stateAtChange[0]?.name === concurrent.body.name;
            assert.equal(result.status, committed ? (operation === 'create' ? 201 : 200) : 403);
            assert.deepEqual(await concurrent.state(), committed ? stateAtChange : prior);
            staffEvents(beforeEvents, committed ? 1 : 0);
          }, { lock: true });
        } finally { await ownerMembership.set(originalMembership); }
      });
      await t.test(`failed staff profile ${operation} commit preserves the database and emits no refresh`, async () => {
        await pauseWrite(f.start, async (pending, control, release, beforeEvents) => {
          release();
          const result = await pending;
          assert.equal(result.status, 503);
          assert.equal(result.data.code, 'SERVICE_UNAVAILABLE');
          assert.equal(control.attempts, 1);
          assert.deepEqual(await f.state(), before);
          staffEvents(beforeEvents, 0);
        }, { lock: true, conflictingCreate: managerStaff });
      });
      await t.test(`authorized staff profile ${operation} commits and emits once after an SDK retry`, async () => {
        const history = f.account ? (await f.account.records()).slice(1) : null;
        await pauseWrite(f.start, async (pending, control, release, beforeEvents) => {
          release();
          const result = await pending;
          const creating = operation === 'create';
          assert.equal(result.status, creating ? 201 : 200);
          assert.equal(control.attempts, 2);
          const rows = await f.state();
          assert.equal(rows.length, 1);
          const [profile] = rows;
          assert.equal(profile.restaurantId, tenants[0]);
          assert.equal(profile.name, f.body.name);
          assert.equal(profile.role, f.body.role);
          if (creating) {
            assert.deepEqual(profile, result.data.staff);
            assert.equal(profile.isActive, false);
            assert.equal((await db.collection('memberships').where('staffId', '==', profile.id).get()).empty, true);
          } else {
            assert.equal(profile.createdAt, before[0].createdAt);
            assert.deepEqual((await f.account.records()).slice(1), history);
            const access = await f.account.access();
            assert.equal(access.status, 200);
            assert.equal(access.data.principal.role, 'kitchen');
            assert.equal(access.data.principal.capabilities.includes('staff.manage'), false);
          }
          staffEvents(beforeEvents, 1);
        }, { retry: true });
      });
    }
    await t.test('staff profile writes deny cross-tenant targets and privileged fields without changing profiles', async () => {
      const creating = await staffWriteFixture('create'), editing = await staffWriteFixture('edit');
      const beforeEvents = events.length, editBefore = await editing.state();
      assert.equal((await call('POST', `/api/staff/${tenants[1]}`, creating.body, owners[0])).status, 403);
      assert.equal((await editing.start(owners[1])).status, 403);
      for (const f of [creating, editing]) {
        assert.equal((await f.start(manager)).status, 403);
        assert.equal((await f.start(owners[0], { restaurantId: tenants[1] })).status, 403);
        for (const extra of [{ capabilities: ['staff.manage'] }, { disabled: true }, { 'restaurantId.other': tenants[1] }]) {
          assert.equal((await f.start(owners[0], extra)).status, 400);
        }
      }
      assert.deepEqual(await creating.state(), []);
      assert.deepEqual(await editing.state(), editBefore);
      staffEvents(beforeEvents, 0);
    });
    await t.test('staff profile edit rechecks current ownership on SDK retry', async () => {
      const f = await staffWriteFixture('edit');
      const before = (await f.account.profile.get()).data();
      try {
        await pauseWrite(f.start, async (pending, control, release, beforeEvents) => {
          await f.account.profile.update({ restaurantId: tenants[1] });
          const moved = await f.state();
          release();
          assert.equal((await pending).status, 403);
          assert.equal(control.attempts, 2);
          assert.deepEqual(await f.state(), moved);
          staffEvents(beforeEvents, 0);
        }, { retry: true });
      } finally { await f.account.profile.set(before); }
      assert.equal((await f.account.access()).status, 200);
    });
    await t.test('concurrent authorized staff edits preserve each change and emit after commit', async () => {
      const f = await staffWriteFixture('edit');
      const beforeEvents = events.length;
      const results = await Promise.all([
        call('PUT', `/api/staff/${f.account.profile.id}`, { phone: '9000000000' }, owners[0]),
        call('PUT', `/api/staff/${f.account.profile.id}`, { address: 'Synthetic address' }, owners[0]),
      ]);
      assert.deepEqual(results.map(result => result.status), [200, 200]);
      const [profile] = await f.state();
      assert.equal(profile.phone, '9000000000');
      assert.equal(profile.address, 'Synthetic address');
      assert.deepEqual(events.slice(beforeEvents), Array.from({ length: 2 }, () =>
        ({ room: `restaurant:${tenants[0]}`, name: 'staff_updated' })));
    });
    const categories = db.collection('categories'), menuItems = db.collection('menuItems');
    const catalogUpdated = { room: `restaurant:${tenants[0]}`, name: 'menu_updated' };
    const catalogEvents = (from, count) => assert.deepEqual(events.slice(from), count ? [catalogUpdated] : []);
    const catalogFixture = async operation => {
      const category = categories.doc(), item = menuItems.doc();
      const name = `Category ${randomUUID()}`;
      const creating = operation === 'category create', menuDeletion = operation === 'menu delete';
      const deleting = operation.endsWith('delete');
      const tenant = tenants[0];
      const related = [];
      if (!creating) {
        await category.set({ restaurantId: tenant, name, priority: 10, icon: 'Utensils', createdAt: 'Historical category' });
        await item.set({ restaurantId: tenant, category: category.id, name: 'Fixture menu item',
          imageUrl: 'https://example.invalid/catalog-photo.webp', modelUrl: 'https://example.invalid/catalog-video.mp4' });
        related.push(menuDeletion ? category : item);
      }
      if (menuDeletion) {
        const upload = db.collection('uploadOperations').doc();
        await upload.set({ restaurantId: tenant, target: item.id, purpose: 'menu-create', state: 'linked', reviewRequired: false,
          assets: {
            image: { publicId: 'catalog-photo', url: 'https://example.invalid/catalog-photo.webp' },
            model: { publicId: 'catalog-video', url: 'https://example.invalid/catalog-video.mp4' },
          },
        });
        related.push(upload);
      }
      const ref = menuDeletion ? item : category;
      const path = `/api/${menuDeletion ? 'menu' : 'categories'}/${tenant}${creating ? '' : '/' + ref.id}`;
      const method = creating ? 'POST' : deleting ? 'DELETE' : 'PUT';
      const body = deleting ? undefined : { name: creating ? name : name + ' edited', icon: 'ChefHat', priority: '5' };
      const start = (auth = owners[0]) => call(method, path, body, auth);
      const state = async () => {
        const snapshots = creating ? (await categories.where('name', '==', name).get()).docs : [await ref.get()];
        return snapshots.filter(doc => doc.exists).map(doc => ({ id: doc.id, ...doc.data() }));
      };
      const relatedState = async () => related.length ? (await db.getAll(...related)).map(doc => doc.data()) : [];
      return { ref, path, method, body, start, state, relatedState, creating, deleting };
    };
    const catalogAuthorityChanges = [
      ['suspension', () => status('suspended'), () => status('active'), 401, 'TENANT_UNAVAILABLE', {}],
      ['revocation', () => ownerSession.update({ revokedAt: new Date() }), () => ownerSession.update({ revokedAt: null }), 401, 'UNAUTHENTICATED', {}],
      ['role downgrade', () => ownerMembership.update({ role: 'cashier' }), () => ownerMembership.set(originalMembership), 403, 'FORBIDDEN', {}],
      ['membership version change', () => ownerMembership.update({ version: originalMembership.version + 1 }), () => ownerMembership.set(originalMembership), 401, 'UNAUTHENTICATED', {}],
      ['revocation during an SDK retry', () => ownerSession.update({ revokedAt: new Date() }), () => ownerSession.update({ revokedAt: null }), 401, 'UNAUTHENTICATED', { retry: true }],
    ];
    for (const operation of ['category create', 'category update', 'category delete', 'menu delete']) {
      const f = await catalogFixture(operation);
      const before = await f.state(), relatedBefore = await f.relatedState();
      for (const [label, change, restore, statusCode, code, options] of catalogAuthorityChanges) {
        await t.test(`${operation} rejects ${label} at commit`, async () => {
          try {
            await pauseWrite(f.start, async (pending, control, release, beforeEvents) => {
              await change(); release();
              const result = await pending;
              assert.equal(result.status, statusCode);
              assert.equal(result.data.code, code);
              assert.equal(control.attempts, options.retry ? 2 : 1);
              assert.deepEqual(await f.state(), before);
              assert.deepEqual(await f.relatedState(), relatedBefore);
              catalogEvents(beforeEvents, 0);
            }, options);
          } finally { await restore(); }
        });
      }
      await t.test(`failed ${operation} commit leaves the catalog intact and emits no refresh`, async () => {
        await pauseWrite(f.start, async (pending, control, release, beforeEvents) => {
          release();
          const result = await pending;
          assert.equal(result.status, 503);
          assert.equal(result.data.code, 'SERVICE_UNAVAILABLE');
          assert.equal(control.attempts, 1);
          assert.deepEqual(await f.state(), before);
          assert.deepEqual(await f.relatedState(), relatedBefore);
          catalogEvents(beforeEvents, 0);
        }, { lock: true, conflictingCreate: managerStaff });
      });
      await t.test(`authorized ${operation} commits once and refreshes the catalog after SDK retry`, async () => {
        await pauseWrite(() => f.start(manager), async (pending, control, release, beforeEvents) => {
          release();
          const result = await pending;
          assert.equal(result.status, f.creating ? 201 : 200);
          assert.equal(control.attempts, 2);
          const rows = await f.state();
          assert.equal(rows.length, f.deleting ? 0 : 1);
          if (!f.deleting) {
            const [persisted] = rows;
            assert.equal(persisted.restaurantId, tenants[0]);
            assert.equal(persisted.name, f.body.name);
            assert.equal(persisted.icon, f.body.icon);
            assert.equal(persisted.priority, 5);
            if (f.creating) assert.deepEqual(result.data.category, persisted);
            else assert.equal(persisted.createdAt, before[0].createdAt);
          }
          assert.deepEqual(await f.relatedState(), relatedBefore);
          assert.deepEqual(assetDeletions, []);
          catalogEvents(beforeEvents, 1);
        }, { retry: true });
      });
    }
    await t.test('catalog writes reject foreign tenant paths and resources', async () => {
      const beforeEvents = events.length;
      for (const operation of ['category create', 'category update', 'category delete', 'menu delete']) {
        const f = await catalogFixture(operation), before = await f.state();
        assert.equal((await f.start(owners[1])).status, 403);
        if (!f.creating) {
          const foreignPath = f.path.replace(tenants[0], tenants[1]);
          assert.equal((await call(f.method, foreignPath, f.body, owners[1])).status, 403);
        }
        assert.deepEqual(await f.state(), before);
      }
      catalogEvents(beforeEvents, 0);
    });
    await t.test('category updates and catalog deletions recheck target ownership on SDK retry', async () => {
      for (const operation of ['category update', 'category delete', 'menu delete']) {
        const f = await catalogFixture(operation);
        try {
          await pauseWrite(f.start, async (pending, control, release, beforeEvents) => {
            await f.ref.update({ restaurantId: tenants[1] });
            const moved = await f.state();
            release();
            assert.equal((await pending).status, 403);
            assert.equal(control.attempts, 2);
            assert.deepEqual(await f.state(), moved);
            catalogEvents(beforeEvents, 0);
          }, { retry: true });
        } finally { await f.ref.update({ restaurantId: tenants[0] }); }
      }
    });
    await t.test('a committed catalog deletion wins over a pending update without reviving the record', async () => {
      for (const operation of ['category delete', 'menu delete']) {
        const f = await catalogFixture(operation), relatedBefore = await f.relatedState();
        await pauseWrite(() => call('PUT', f.path, { name: 'Pending update' }, owners[0]), async (pending, _control, release, beforeEvents) => {
          assert.equal((await f.start()).status, 200);
          release();
          assert.equal((await pending).status, 403);
          assert.deepEqual(await f.state(), []);
          assert.deepEqual(await f.relatedState(), relatedBefore);
          assert.deepEqual(assetDeletions, []);
          catalogEvents(beforeEvents, 1);
        });
      }
    });
    const tables = db.collection('tables'), layoutAreas = db.collection('areas');
    const tablePath = `/api/tables/${tenants[0]}`, tableList = `/api/tables/all/${tenants[0]}`;
    const layoutEvent = { room: `restaurant:${tenants[0]}`, name: 'layout_updated' };
    const checkLayoutEvents = (from, count) => assert.deepEqual(events.slice(from), Array(count).fill(layoutEvent));
    const layoutArea = layoutAreas.doc(), layoutAreaName = `Synthetic layout ${randomUUID()}`;
    await layoutArea.create({ restaurantId: tenants[0], name: layoutAreaName });
    const tableRows = async name => (await tables.where('tableName', '==', name).get()).docs.map(doc => ({ id: doc.id, ...doc.data() }));
    const createTable = (name, auth = owners[0], area = layoutAreaName) =>
      call('POST', tablePath, { tableName: name, area, capacity: '4' }, auth);
    const backfill = (auth = owners[0]) => call('GET', tableList, undefined, auth);
    const tableFixture = async (fields = {}) => {
      const ref = tables.doc();
      const data = { restaurantId: tenants[0], tableName: ref.id, area: layoutAreaName, capacity: 4, ...fields };
      await ref.create(data);
      return { ref, data };
    };
    for (const creating of [true, false]) {
      const operation = creating ? 'table create' : 'QR backfill';
      const fixture = creating ? null : await tableFixture();
      const name = creating ? `Synthetic table ${randomUUID()}` : fixture.data.tableName;
      const start = (auth = owners[0]) => creating ? createTable(name, auth) : backfill(auth);
      const before = await tableRows(name);
      for (const [label, change, restore, statusCode, code, options] of catalogAuthorityChanges) {
        await t.test(`${operation} rejects ${label} at commit`, async () => {
          try {
            await pauseWrite(start, async (pending, control, release, beforeEvents) => {
              await change(); release();
              const result = await pending;
              assert.equal(result.status, statusCode);
              assert.equal(result.data.code, code);
              assert.equal(control.attempts, options.retry ? 2 : 1);
              assert.deepEqual(await tableRows(name), before);
              checkLayoutEvents(beforeEvents, 0);
            }, options);
          } finally { await restore(); }
        });
      }
      await t.test(`failed ${operation} commit preserves table state and emits no refresh`, async () => {
        await pauseWrite(start, async (pending, control, release, beforeEvents) => {
          release();
          const result = await pending;
          assert.equal(result.status, 503);
          assert.equal(result.data.code, 'SERVICE_UNAVAILABLE');
          assert.equal(control.attempts, 1);
          assert.deepEqual(await tableRows(name), before);
          checkLayoutEvents(beforeEvents, 0);
        }, { lock: true, conflictingCreate: managerStaff });
      });
      await t.test(`authorized ${operation} commits once and refreshes after SDK retry`, async () => {
        await pauseWrite(() => start(manager), async (pending, control, release, beforeEvents) => {
          assert.deepEqual(await tableRows(name), before);
          release();
          const result = await pending;
          assert.equal(result.status, creating ? 201 : 200);
          assert.equal(control.attempts, 2);
          const rows = await tableRows(name);
          assert.equal(rows.length, 1);
          const [row] = rows;
          assert.match(row.qrToken, /^[a-f0-9]{32}$/);
          if (creating) assert.deepEqual(result.data.table, row);
          else {
            assert.deepEqual(row, { ...before[0], qrToken: row.qrToken });
            assert.deepEqual(result.data.tables.find(table => table.id === fixture.ref.id), row);
          }
          checkLayoutEvents(beforeEvents, 1);
          const resolved = await call('GET', `/api/tables/resolve/${row.qrToken}`);
          assert.equal(resolved.status, 200);
          assert.deepEqual(resolved.data, { ok: true, restaurantId: tenants[0], tableName: name, tableDocId: row.id });
        }, { retry: true });
      });
    }
    await t.test('table creation and QR backfill enforce tenant and area ownership', async () => {
      const areaName = `Foreign area ${randomUUID()}`;
      const foreignArea = layoutAreas.doc();
      await foreignArea.create({ restaurantId: tenants[1], name: areaName });
      const foreign = await tableFixture({ restaurantId: tenants[1] });
      const unresolved = await tableFixture({ area: areaName });
      const name = `Rejected table ${randomUUID()}`, beforeEvents = events.length;
      assert.equal((await createTable(name, owners[1])).status, 403);
      assert.equal((await backfill(owners[1])).status, 403);
      assert.equal((await createTable(name, owners[0], areaName)).status, 403);
      assert.deepEqual(await tableRows(name), []);
      const result = await backfill();
      assert.equal(result.status, 200);
      assert.equal(result.data.tables.some(table => table.id === foreign.ref.id), false);
      assert.deepEqual((await foreign.ref.get()).data(), foreign.data);
      assert.deepEqual((await unresolved.ref.get()).data(), unresolved.data);
      checkLayoutEvents(beforeEvents, 0);
    });
    await t.test('table creation and backfill recheck area and table ownership on retry', async () => {
      const area = layoutAreas.doc(), areaName = `Movable area ${randomUUID()}`;
      await area.create({ restaurantId: tenants[0], name: areaName });
      const name = `Pending table ${randomUUID()}`;
      await pauseWrite(() => createTable(name, owners[0], areaName), async (pending, control, release, beforeEvents) => {
        await area.update({ restaurantId: tenants[1] });
        release();
        assert.equal((await pending).status, 403);
        assert.equal(control.attempts, 2);
        assert.deepEqual(await tableRows(name), []);
        checkLayoutEvents(beforeEvents, 0);
      }, { retry: true });
      await area.update({ restaurantId: tenants[0] });
      const changedArea = await tableFixture({ area: areaName });
      const movedTable = await tableFixture();
      await pauseWrite(backfill, async (pending, control, release, beforeEvents) => {
        await area.update({ restaurantId: tenants[1] });
        await movedTable.ref.update({ restaurantId: tenants[1] });
        release();
        const result = await pending;
        assert.equal(result.status, 200);
        assert.equal(control.attempts, 2);
        assert.equal(result.data.tables.some(table => table.id === movedTable.ref.id), false);
        assert.deepEqual((await changedArea.ref.get()).data(), changedArea.data);
        assert.deepEqual((await movedTable.ref.get()).data(), { ...movedTable.data, restaurantId: tenants[1] });
        checkLayoutEvents(beforeEvents, 0);
      }, { retry: true });
    });
    await t.test('independent concurrent table requests get distinct IDs and valid QR tokens', async () => {
      const name = `Concurrent table ${randomUUID()}`, beforeEvents = events.length;
      const results = await Promise.all([createTable(name), createTable(name, manager)]);
      assert.deepEqual(results.map(result => result.status), [201, 201]);
      const rows = await tableRows(name);
      assert.equal(rows.length, 2);
      assert.deepEqual(new Set(rows.map(table => table.id)), new Set(results.map(result => result.data.table.id)));
      assert.equal(new Set(rows.map(table => table.qrToken)).size, 2);
      rows.forEach(table => assert.match(table.qrToken, /^[a-f0-9]{32}$/));
      checkLayoutEvents(beforeEvents, 2);
    });
    await t.test('QR backfill changes only genuinely absent tokens on unoccupied owned tables', async () => {
      const sitting = db.collection('tableSessions').doc();
      const eligible = await Promise.all([tableFixture(), tableFixture({ qrToken: null }), tableFixture({ qrToken: '' })]);
      const withLegacySitting = await tableFixture();
      await sitting.create({ restaurantId: tenants[0], tableDocId: withLegacySitting.ref.id, status: 'active', revision: 1 });
      const untouched = await Promise.all([tableFixture({ qrToken: randomBytes(16).toString('hex') }),
        tableFixture({ qrToken: false }), tableFixture({ qrToken: 0 }), tableFixture({ disabled: true }),
        tableFixture({ deletedAt: 'historical' }), tableFixture({ activeSessionId: sitting.id })]);
      untouched.push(withLegacySitting);
      const beforeEvents = events.length, sittingBefore = (await sitting.get()).data();
      assert.equal((await backfill({ ...owners[0], csrf: '' })).status, 200);
      for (const { ref, data } of eligible) assert.deepEqual((await ref.get()).data(), data);
      checkLayoutEvents(beforeEvents, 0);
      const result = await backfill();
      assert.equal(result.status, 200);
      for (const { ref, data } of eligible) {
        const persisted = (await ref.get()).data();
        assert.match(persisted.qrToken, /^[a-f0-9]{32}$/);
        assert.deepEqual(persisted, { ...data, qrToken: persisted.qrToken });
        assert.deepEqual(result.data.tables.find(table => table.id === ref.id), { id: ref.id, ...persisted });
      }
      for (const { ref, data } of untouched) assert.deepEqual((await ref.get()).data(), data);
      assert.deepEqual((await sitting.get()).data(), sittingBefore);
      assert.equal((await backfill()).status, 200);
      checkLayoutEvents(beforeEvents, 1);
    });
    await t.test('concurrent QR rotation wins over QR backfill on transaction retry', async () => {
      const { ref, data } = await tableFixture();
      await pauseWrite(backfill, async (pending, control, release, beforeEvents) => {
        const rotated = await call('POST', `${tablePath}/${ref.id}/regenerate-qr`,
          { reason: 'Synthetic concurrent QR rotation', commandId: randomUUID() }, owners[0]);
        assert.equal(rotated.status, 200, JSON.stringify(rotated.data));
        assert.match(rotated.data.qrToken, /^[a-f0-9]{32}$/);
        release();
        const result = await pending;
        assert.equal(result.status, 200);
        assert.equal(control.attempts, 2);
        const persisted = (await ref.get()).data();
        assert.deepEqual(persisted, { ...data, qrToken: rotated.data.qrToken, activeSessionId: null, sessionSchemaVersion: 1 });
        assert.equal(result.data.tables.find(table => table.id === ref.id).qrToken, rotated.data.qrToken);
        checkLayoutEvents(beforeEvents, 1);
      }, { retry: true });
    });
    const reviewsFor = async target => (await db.collection('mediaDetachmentReviews').where('target', '==', target).get()).docs.map(d => d.data());
    await t.test('media replacement and deletion preserve shared and legacy references for review', async () => {
      const f = await catalogFixture('menu delete'), before = (await f.ref.get()).data();
      const shared = menuItems.doc();
      await shared.set({ restaurantId: tenants[0], imageUrl: before.imageUrl });
      await f.ref.update({ modelUrl: 'https://example.invalid/legacy-video.mp4' });
      const upload = form(); upload.set('commandId', randomUUID());
      const replace = () => call('PUT', f.path, upload, owners[0]);
      assert.equal((await replace()).status, 200);
      assert.equal((await replace()).status, 200);
      const [image] = await reviewsFor(f.ref.id);
      assert.equal(image.url, before.imageUrl);
      assert.equal(image.sharedReferenceObserved, true);
      assert.ok(image.uploadOperationId);
      assert.equal(image.restaurantId, tenants[0]);
      assert.equal((await f.start(owners[1])).status, 403);
      const result = await f.start();
      assert.deepEqual(result.data, { ok: true });
      const rows = await reviewsFor(f.ref.id);
      assert.equal(rows.length, 3);
      const video = rows.find(row => row.field === 'modelUrl');
      assert.equal(video.url, 'https://example.invalid/legacy-video.mp4');
      assert.equal(video.uploadOperationId, null);
      assert.equal(video.state, 'review_required');
      assert.equal((await shared.get()).data().imageUrl, before.imageUrl);
      assert.deepEqual(assetDeletions, []);
    });
    await t.test('media clear rolls back with a failed commit and rereads the current URL on retry', async () => {
      const f = await catalogFixture('menu delete');
      const clear = () => call('PUT', f.path, { modelUrl: '' }, owners[0]);
      await pauseWrite(clear, async (pending, _control, release) => {
        release(); assert.equal((await pending).status, 503);
        assert.deepEqual(await reviewsFor(f.ref.id), []);
        assert.ok((await f.ref.get()).data().modelUrl);
      }, { lock: true, conflictingCreate: managerStaff });
      const latest = 'https://example.invalid/concurrent-video.mp4';
      await pauseWrite(clear, async (pending, control, release) => {
        await f.ref.update({ modelUrl: latest });
        release(); assert.equal((await pending).status, 200);
        assert.equal(control.attempts, 2);
        const rows = await reviewsFor(f.ref.id);
        assert.equal(rows.length, 1);
        assert.equal(rows[0].url, latest);
        assert.equal((await f.ref.get()).data().modelUrl, '');
      }, { retry: true });
    });
    await t.test('profile photo, invoice logo and UPI QR clears retain private review history', async () => {
      const tenant = tenants[0];
      const profile = (await db.collection('admins').where('restaurantId', '==', tenant).limit(1).get()).docs[0];
      const url = 'https://example.invalid/shared-header-photo.png';
      await profile.ref.update({ profileImage: url });
      await db.collection('billingConfig').doc(tenant).set({ header: { logoUrl: url, upiQrUrl: url } }, { merge: true });
      assert.equal((await call('PUT', `/api/billing-config/${tenant}`, { header: { storeName: 'Updated store' } }, owners[0])).status, 200);
      const header = (await db.collection('billingConfig').doc(tenant).get()).data().header;
      assert.equal(header.logoUrl, url);
      assert.equal(header.upiQrUrl, url);
      assert.equal((await call('PUT', `/api/admin/profile/${tenant}`, { profileImage: '' }, owners[0])).status, 200);
      assert.ok((await reviewsFor(profile.id)).some(row => row.url === url && row.sharedReferenceObserved));
      assert.equal((await call('PUT', `/api/billing-config/${tenant}`, { header: { logoUrl: '', upiQrUrl: '' } }, owners[0])).status, 200);
      const rows = (await reviewsFor(tenant)).filter(row => row.url === url);
      assert.deepEqual(rows.map(row => row.field).sort(), ['logoUrl', 'upiQrUrl']);
      assert.ok(rows.every(row => !row.sharedReferenceObserved && row.uploadOperationId === null));
    });
    const notices = db.collection('notifications');
    for (const operation of ['read', 'read-all', 'delete']) {
      const notice = notices.doc(), foreign = notices.doc();
      const data = { restaurantId: tenants[0], title: 'Historical notice', read: false, createdAt: new Date().toISOString() };
      await notice.create(data);
      await foreign.create({ ...data, restaurantId: tenants[1] });
      const path = '/api/notifications/' + (operation === 'read-all' ? tenants[0] + '/mark-all-read' :
        notice.id + (operation === 'read' ? '/read' : ''));
      const mutate = (auth = owners[0]) => call(operation === 'delete' ? 'DELETE' : 'PUT', path, undefined, auth);
      for (const [label, change, restore, statusCode, code, options] of catalogAuthorityChanges) {
        await t.test(`notification ${operation} rejects ${label} before commit`, async () => {
          try {
            await pauseWrite(mutate, async (pending, control, release, start) => {
              await change(); release();
              const result = await pending;
              assert.equal(result.status, statusCode); assert.equal(result.data.code, code);
              assert.deepEqual((await notice.get()).data(), data);
              assert.equal(events.length, start);
              assert.equal(control.attempts, options.retry ? 2 : 1);
            }, options);
          } finally { await restore(); }
        });
      }
      await t.test(`notification ${operation} rolls back on commit failure and follows current ownership on retry`, async () => {
        assert.equal((await mutate(owners[1])).status, 403);
        await pauseWrite(mutate, async (pending, _control, release, start) => {
          release();
          assert.equal((await pending).status, 503);
          assert.deepEqual((await notice.get()).data(), data);
          assert.equal(events.length, start);
        }, { lock: true, conflictingCreate: managerStaff });
        await pauseWrite(mutate, async (pending, control, release) => {
          await notice.update({ restaurantId: tenants[1] }); release();
          assert.equal((await pending).status, operation === 'read-all' ? 200 : 403);
          assert.equal(control.attempts, 2);
          assert.deepEqual((await notice.get()).data(), { ...data, restaurantId: tenants[1] });
        }, { retry: true });
        await notice.update({ restaurantId: tenants[0] });
      });
      await t.test(`notification ${operation} preserves history across concurrent requests and replay`, async () => {
        const results = await Promise.all([mutate(), mutate(manager)]);
        assert.deepEqual(results.map(r => r.status), [200, 200]);
        const stored = (await notice.get()).data();
        assert.equal(stored.read, true); assert.equal(stored.title, data.title);
        assert.ok(operation === 'delete' ? stored.deletedBy && stored.deletedAt : stored.readBy && stored.readAt);
        assert.equal((await mutate()).status, 200);
        assert.deepEqual((await notice.get()).data(), stored);
        assert.equal((await foreign.get()).data().read, false);
        if (operation === 'delete') {
          const list = await call('GET', '/api/notifications/' + tenants[0] + '?limit=200', undefined, owners[0]);
          assert.equal(list.status, 200);
          assert.ok(!list.data.notifications.some(row => row.id === notice.id));
        }
      });
    }
    const upiConfig = db.collection('billingConfig').doc(tenants[0]);
    await upiConfig.set({ header: { upiId: 'local-merchant@fixture', storeName: 'Local & Fixture' } }, { merge: true });
    const upiFixture = async (index = 0) => {
      const f = await order(index);
      const sessionId = f.sitting.id;
      const issue = async () => {
        let name, raw;
        const { csrfToken } = await security.issueGuest(sessionId, (await f.table.get()).data().qrToken, {
          cookie(key, value) { name = key; raw = value; }, set() {},
        });
        return { sessionId, cookie: `${name}=${raw}`, csrf: csrfToken, client: 'guest',
          ref: db.collection('guestCapabilities').doc(digest(raw)) };
      };
      const guest = await issue();
      const route = `/api/payments/${tenants[index]}`;
      const checkout = (action, fields = {}, auth = owners[index]) => call('POST', route + '/checkout', { sessionId, action, ...fields }, auth);
      const verify = (holdId, amount, fields = {}) => checkout('verify-upi', { holdId, amount, verifiedFullBill: true, ...fields });
      const path = `/api/sessions/${sessionId}/upi`;
      const lookup = (auth = guest, query = '') => call('GET', path + query, undefined, auth);
      const settle = (amount, upiVerificationId) => call('POST', route, { commandId: randomUUID(),
        sessionId, orderIds: [f.ref.id], method: 'UPI', amount, verifiedFullBill: true, upiVerificationId }, owners[index]);
      return { ...f, issue, guest, checkout, verify, lookup, settle };
    };
    await t.test('billing ownership is validated for configuration, checkout and guest initiation', async () => {
      const original = (await upiConfig.get()).data();
      const path = '/api/billing-config/' + tenants[0];
      try {
        for (const config of [original, { ...original, restaurantId: tenants[0] }]) {
          await upiConfig.set(config);
          const f = await upiFixture();
          assert.equal((await call('GET', path, undefined, owners[0])).data.config.header.upiId, config.header.upiId);
          assert.equal((await call('GET', path, undefined, owners[1])).status, 403);
          const hold = await f.checkout('hold');
          assert.equal((await f.verify(hold.data.holdId, 11)).status, 200);
          assert.equal(new URL((await f.lookup()).data.payment.url).searchParams.get('pa'), config.header.upiId);
          const ambiguous = { ...config, restaurantId: tenants[1], header: { ...config.header, upiId: 'foreign@fixture' } };
          await upiConfig.set(ambiguous);
          for (const denied of [await call('GET', path, undefined, owners[0]), await call('GET', path, undefined, f.guest),
            await f.lookup(), await f.verify(hold.data.holdId, 11)]) {
            assert.equal(denied.status, 403);
            assert.equal(denied.data.code, 'FORBIDDEN');
            assert.doesNotMatch(JSON.stringify(denied.data), /foreign@fixture|upi:\/\/pay/);
          }
          assert.deepEqual((await upiConfig.get()).data(), ambiguous);
        }
      } finally { await upiConfig.set(original); }
    });
    await t.test('partial billing header preserves untouched fields, UPI initiation and media history', async () => {
      const original = (await upiConfig.get()).data(), path = '/api/billing-config/' + tenants[0];
      const put = header => call('PUT', path, { header }, owners[0]);
      const header = { storeName: 'Old name', address: 'Saved address', phone: '01234', gstin: 'GST',
        fssai: '1234567', upiId: 'local@fixture', logoUrl: 'https://example.invalid/logo',
        upiQrUrl: 'https://example.invalid/qr', legacyField: 'historical' };
      try {
        await upiConfig.set({ ...original, header });
        const reviews = await reviewsFor(tenants[0]);
        assert.equal((await put({ storeName: ' Updated ' })).status, 200);
        assert.deepEqual((await upiConfig.get()).data().header, { ...header, storeName: 'Updated' });
        assert.deepEqual(await reviewsFor(tenants[0]), reviews);
        const f = await upiFixture();
        const hold = await f.checkout('hold');
        assert.equal((await f.verify(hold.data.holdId, 12)).status, 200);
        assert.equal(new URL((await f.lookup()).data.payment.url).searchParams.get('pa'), header.upiId);
        assert.equal((await put({ upiId: '' })).status, 200);
        assert.deepEqual((await upiConfig.get()).data().header, { ...header, storeName: 'Updated', upiId: '' });
        assert.equal((await f.lookup()).data.payment, null);
        assert.equal((await f.verify(hold.data.holdId, 12)).data.code, 'UPI_UNAVAILABLE');
        assert.deepEqual(await reviewsFor(tenants[0]), reviews);
        assert.equal((await put({ logoUrl: '' })).status, 200);
        const newReviews = (await reviewsFor(tenants[0])).filter(row => row.url === header.logoUrl);
        assert.equal(newReviews.length, 1);
        assert.equal(newReviews[0].field, 'logoUrl');
        assert.equal((await upiConfig.get()).data().header.upiQrUrl, header.upiQrUrl);
      } finally { await upiConfig.set(original); }
    });
    await t.test('guest UPI has no payable amount until staff verify the current external bill', async () => {
      const f = await upiFixture();
      assert.deepEqual((await f.lookup(f.guest, '?amount=1&am=1')).data, { ok: true, payment: null });
      const { data: hold } = await f.checkout('hold');
      assert.equal((await f.checkout('verify-upi', { holdId: hold.holdId, amount: 1, verifiedFullBill: true }, f.guest)).status, 403);
      for (const [amount, extra] of [[42.75, { verifiedFullBill: false }], [42.755, {}], [0, {}], ['42.75', {}]]) {
        assert.equal((await f.verify(hold.holdId, amount, extra)).status, 400);
      }
      assert.deepEqual((await f.lookup()).data, { ok: true, payment: null });
      const verified = await f.verify(hold.holdId, 42.75);
      assert.equal(verified.status, 200);
      assert.equal(verified.data.amountMinor, 4275);
      assert.deepEqual((await f.verify(hold.holdId, 42.75)).data, verified.data);
      const { data: { payment } } = await f.lookup(f.guest, '?amount=1&am=1&pa=other%40fixture');
      assert.equal(payment.amountMinor, 4275);
      assert.equal(payment.id, hold.holdId);
      const url = new URL(payment.url), qr = new URL(payment.qr);
      assert.equal(url.protocol, 'upi:');
      assert.equal(url.searchParams.get('am'), '42.75');
      assert.equal(url.searchParams.get('pa'), 'local-merchant@fixture');
      assert.equal(url.searchParams.get('pn'), 'Local & Fixture');
      assert.equal(qr.searchParams.has('am'), false);
      assert.equal((await f.ref.get()).data().totalAmount, 1);
      assert.equal((await f.ref.get()).data().financialStatus, undefined);
    });
    await t.test('UPI cancellation, expiration and delayed checkout retries cannot revive an old amount', async () => {
      const f = await upiFixture();
      const { data: first } = await f.checkout('hold');
      assert.equal((await f.verify(first.holdId, 15.25)).status, 200);
      const verified = (await f.sitting.get()).data().checkoutHold;
      assert.equal(verified.id, first.holdId);
      assert.equal((await f.checkout('release')).data.code, 'CHECKOUT_CHANGED');
      const other = await f.checkout('release', { holdId: first.holdId }, manager);
      assert.equal(other.status, 409); assert.equal(other.data.code, 'CHECKOUT_IN_PROGRESS');
      assert.deepEqual((await f.sitting.get()).data().checkoutHold, verified);
      let next;
      await pauseWrite(() => f.checkout('release', { holdId: first.holdId }), async (pending, control, resume) => {
        assert.equal((await f.checkout('release', { holdId: first.holdId })).status, 200);
        assert.equal((await f.sitting.get()).data().checkoutHold, null);
        assert.equal((await f.lookup()).data.payment, null);
        assert.equal((await f.verify(first.holdId, 15.25)).data.code, 'CHECKOUT_CHANGED');
        next = (await f.checkout('hold')).data;
        const replacement = (await f.sitting.get()).data().checkoutHold;
        assert.equal(replacement.id, next.holdId);
        resume();
        const delayed = await pending;
        assert.equal(control.attempts, 2); assert.equal(delayed.status, 409);
        assert.equal(delayed.data.code, 'CHECKOUT_CHANGED');
        assert.deepEqual((await f.sitting.get()).data().checkoutHold, replacement);
      }, { retry: true });
      assert.notEqual(next.holdId, first.holdId);
      assert.equal((await f.checkout('release', { holdId: first.holdId })).status, 409);
      assert.equal((await f.verify(next.holdId, 22.25)).status, 200);
      await f.sitting.update({ 'checkoutHold.expiresAt': Date.now() - 1 });
      assert.equal((await f.lookup()).data.payment, null);
      assert.equal((await f.settle(22.25, next.holdId)).data.code, 'CHECKOUT_CHANGED');
      assert.equal((await f.ref.get()).data().status, 'New');
      const expired = await f.sitting.get();
      assert.equal((await f.checkout('release', { holdId: next.holdId })).status, 200);
      assert.deepEqual((await f.sitting.get()).updateTime, expired.updateTime);
      const reopened = await f.checkout('hold');
      assert.equal(reopened.status, 200); assert.notEqual(reopened.data.holdId, next.holdId);
      assert.equal((await f.sitting.get()).data().checkoutHold.id, reopened.data.holdId);
      assert.equal((await db.collection('payments').where('sessionId', '==', f.sitting.id).get()).size, 0);
    });
    await t.test('UPI verification follows the bill and sitting revision while kitchen work continues', async () => {
      const f = await upiFixture();
      const { data: first } = await f.checkout('hold');
      assert.equal((await f.verify(first.holdId, 45)).status, 200);
      assert.equal((await call('PATCH', `/api/orders/${f.ref.id}/status`, { status: 'In-Progress', prepTime: 8 }, owners[0])).status, 200);
      assert.equal((await f.lookup()).data.payment.amountMinor, 4500);
      await f.ref.update({ totalAmount: 6 });
      assert.equal((await f.lookup()).data.payment, null);
      assert.equal((await f.verify(first.holdId, 45)).data.code, 'BILL_CHANGED');
      assert.equal((await f.settle(45, first.holdId)).data.code, 'BILL_CHANGED');
      const { data: next } = await f.checkout('hold');
      assert.notEqual(next.holdId, first.holdId);
      assert.equal((await f.verify(next.holdId, 49)).status, 200);
      await f.sitting.update({ revision: 2 });
      assert.equal((await f.lookup()).data.payment, null);
    });
    await t.test('UPI lookups enforce sitting, tenant and current guest capability', async () => {
      const f = await upiFixture(), sameTenant = await upiFixture(), foreign = await upiFixture(1);
      const { data: hold } = await f.checkout('hold');
      assert.equal((await f.verify(hold.holdId, 10)).status, 200);
      assert.equal((await f.lookup(null)).status, 401);
      for (const actor of [sameTenant.guest, foreign.guest, owners[0], owners[1]]) {
        const result = await f.lookup(actor);
        assert.equal(result.status, 403);
        assert.equal(result.data.payment, undefined);
      }
      for (const change of [{ revokedAt: new Date() }, { expiresAt: new Date(0) }]) {
        const guest = await f.issue();
        await guest.ref.update(change);
        const result = await f.lookup(guest);
        assert.equal(result.status, 401);
        assert.equal(result.data.payment, undefined);
      }
    });
    await t.test('concurrent UPI verification and initiation have one amount and cannot settle unfinished orders', async () => {
      const f = await upiFixture();
      const { data: hold } = await f.checkout('hold');
      const verified = await Promise.all([f.verify(hold.holdId, 17.15), f.verify(hold.holdId, 28.25)]);
      assert.deepEqual(verified.map(r => r.status).sort(), [200, 409]);
      const winning = verified.find(r => r.status === 200).data.amountMinor;
      const lookups = await Promise.all([f.lookup(), f.lookup()]);
      for (const result of lookups) {
        assert.equal(result.data.payment.amountMinor, winning);
        assert.equal(result.data.payment.url, lookups[0].data.payment.url);
      }
      assert.equal((await f.sitting.get()).data().status, 'active');
      assert.equal((await f.settle(winning / 100 + 5, hold.holdId)).data.code, 'BILL_CHANGED');
      const settled = await f.settle(winning / 100, hold.holdId);
      assert.equal(settled.status, 200);
      const payment = (await db.collection('payments').doc(settled.data.paymentId).get()).data();
      assert.equal(payment.amountMinor, winning);
      assert.equal(payment.upiVerificationId, hold.holdId);
      const orderRow = (await f.ref.get()).data();
      assert.equal(orderRow.financialStatus, 'Paid');
      assert.equal(orderRow.preparationStatus, 'New');
      assert.equal((await f.sitting.get()).data().status, 'closed');
      assert.equal((await f.lookup()).status, 401);
    });
    await t.test('suspension and payee changes invalidate pending guest UPI initiation', async () => {
      const f = await upiFixture();
      const { data: hold } = await f.checkout('hold');
      await race('transaction', () => f.verify(hold.holdId, 21), async r => {
        assert.equal(r.status, 401);
        assert.equal((await f.sitting.get()).data().checkoutHold.upi, undefined);
        assert.equal((await f.lookup()).status, 401);
      });
      assert.equal((await f.verify(hold.holdId, 21)).status, 200);
      await upiConfig.update({ 'header.upiId': 'replacement@fixture' });
      assert.equal((await f.lookup()).data.payment, null);
      assert.equal((await f.verify(hold.holdId, 21)).data.code, 'UPI_AMOUNT_LOCKED');
    });
    const guestReceipt = (f, auth = f.guest, query = '') =>
      call('GET', `/api/sessions/${f.sitting.id}/receipt${query}`, undefined, auth);
    const cashSettlement = (f, commandId = randomUUID()) => call('POST', `/api/payments/${tenants[0]}`, {
      commandId, sessionId: f.sitting.id, orderIds: [f.ref.id], method: 'Cash', amount: 42.75, verifiedFullBill: true,
    }, owners[0]);
    await t.test('a disconnected guest can recover only confirmation after payment commits without a broadcast', async () => {
      const f = await upiFixture();
      assert.deepEqual((await guestReceipt(f)).data, { ok: true, receipt: null });
      const commandId = randomUUID(), before = events.length;
      let settled;
      failPaymentBroadcast = true;
      try { settled = await cashSettlement(f, commandId); }
      finally { failPaymentBroadcast = false; }
      assert.equal(settled.status, 200);
      assert.deepEqual(events.slice(before), []);
      const id = settled.data.paymentId, outbox = db.collection('paymentOutbox').doc(id);
      assert.equal((await outbox.get()).data().sent, false);
      const expected = { ok: true, receipt: { paidAt: settled.data.paidAt } };
      const outboxBefore = (await outbox.get()).data();
      const sittingBefore = (await f.sitting.get()).data();
      assert.equal(sittingBefore.status, 'closed');
      for (const result of await Promise.all([guestReceipt(f), guestReceipt(f), guestReceipt(f, f.guest,
        `?restaurantId=${tenants[0]}&tableDocId=${f.table.id}`)])) {
        assert.equal(result.status, 200);
        assert.deepEqual(result.data, expected);
        assert.equal(result.cacheControl, 'no-store');
      }
      assert.equal((await call('GET', `/api/sessions/${f.sitting.id}/bill`, undefined, f.guest)).status, 401);
      assert.equal((await call('POST', `/api/sessions/${f.sitting.id}/login`,
        { name: 'Synthetic', phone: '0000000000' }, f.guest)).status, 401);
      assert.equal((await call('POST', '/api/orders', { sessionId: f.sitting.id }, f.guest)).status, 401);
      assert.deepEqual((await outbox.get()).data(), outboxBefore);
      assert.deepEqual((await f.sitting.get()).data(), sittingBefore);
      assert.equal((await f.ref.get()).data().preparationStatus, 'New');
      assert.equal((await db.collection('payments').where('sessionId', '==', f.sitting.id).get()).size, 1);
      const staffRecovery = await call('GET', `/api/payments/${tenants[0]}/${commandId}`, undefined, owners[0]);
      assert.equal(staffRecovery.data.paymentId, id);
      assert.equal(staffRecovery.data.replayed, true);
    });
    await t.test('deferred payment notice requires coherent canonical evidence in its creation transaction', async () => {
      const f = await upiFixture();
      const failuresBefore = paymentNotificationFailures;
      let settled;
      failPaymentNotification = true;
      try { settled = await cashSettlement(f); }
      finally { failPaymentNotification = false; }
      assert.equal(settled.status, 200);
      assert.ok(paymentNotificationFailures > failuresBefore);
      const id = settled.data.paymentId;
      const payment = db.collection('payments').doc(id);
      const outbox = db.collection('paymentOutbox').doc(id);
      const notice = db.collection('notifications').doc(id);
      assert.equal((await notice.get()).exists, false);
      assert.equal((await outbox.get()).data().sent, false);
      // Model an already-inconsistent historical record using disposable data.
      await payment.update({ amount: settled.data.amount + 1 });
      const refs = [payment, f.ref, f.sitting];
      const before = await Promise.all(refs.map(ref => ref.get()));
      const worker = require('../payments').createPayments({ db });
      let publications = 0;
      await worker.dispatch(id, () => { publications++; });
      await worker.dispatch(id, () => { publications++; });
      assert.equal(publications, 0);
      assert.equal((await notice.get()).exists, false);
      const held = (await outbox.get()).data();
      assert.equal(held.sent, false);
      assert.equal(held.reconciliationRequired, true);
      assert.equal(held.reconciliationReason, 'payment_evidence_inconsistent');
      const lookup = '/api/payments/' + tenants[0] + '/review/' + held.reviewId;
      const own = await call('GET', lookup, undefined, owners[0]);
      assert.equal(own.status, 200);
      assert.equal(own.data.reason, held.reconciliationReason);
      assert.equal(own.data.sessionId, f.sitting.id);
      assert.equal((await call('GET', lookup, undefined, owners[1])).status, 403);
      const closedGuest = await call('GET', lookup, undefined, f.guest);
      assert.equal(closedGuest.status, 401);
      const activeGuest = await call('GET', lookup, undefined, (await upiFixture()).guest);
      assert.equal(activeGuest.status, 403);
      for (const denied of [closedGuest, activeGuest]) {
        assert.equal(denied.data.reviewId, undefined);
        assert.equal(denied.data.sessionId, undefined);
      }
      const after = await Promise.all(refs.map(ref => ref.get()));
      for (let i = 0; i < refs.length; i++) {
        assert.deepEqual(after[i].data(), before[i].data());
        assert.deepEqual(after[i].updateTime, before[i].updateTime);
      }
      assert.equal((await db.collection('payments').where('sessionId', '==', f.sitting.id).get()).size, 1);
    });
    await t.test('guest receipt denies expired, revoked, forged, staff and foreign-sitting access', async () => {
      const f = await upiFixture(), sameTenant = await upiFixture(), foreign = await upiFixture(1);
      const expired = await f.issue(), revoked = await f.issue();
      assert.equal((await cashSettlement(f)).status, 200);
      await expired.ref.update({ expiresAt: new Date(0) });
      await revoked.ref.update({ revokedAt: new Date() });
      const cookieName = f.guest.cookie.split('=')[0];
      const forged = { ...f.guest, cookie: `${cookieName}=${randomBytes(32).toString('hex')}` };
      const borrowed = { ...f.guest, cookie: `${cookieName}=${foreign.guest.cookie.split('=')[1]}` };
      for (const [auth, query, expected] of [
        [null, '', 401], [expired, '', 401], [revoked, '', 401], [forged, '', 401], [borrowed, '', 401],
        [sameTenant.guest, '', 403], [foreign.guest, '', 403], [owners[0], '', 403], [owners[1], '', 403],
        [f.guest, `?restaurantId=${tenants[1]}`, 403], [f.guest, `?tableDocId=${sameTenant.table.id}`, 403],
      ]) {
        const denied = await guestReceipt(f, auth, query);
        assert.equal(denied.status, expected);
        assert.equal(denied.data.receipt, undefined);
      }
      const receipt = await guestReceipt(f);
      await f.table.update({ qrToken: randomBytes(16).toString('hex') });
      assert.equal((await guestReceipt(f)).status, 401);
      assert.ok(receipt.data.receipt.paidAt);
    });
    await t.test('receipt recovery revalidates an admitted capability and rejects unmatched payment records', async () => {
      const f = await upiFixture(), other = await upiFixture();
      const paid = await cashSettlement(f);
      assert.equal(paid.status, 200);
      const before = (await f.sitting.get()).data();
      await pauseWrite(() => guestReceipt(f), async (pending, control, release, beforeEvents) => {
        await f.guest.ref.update({ revokedAt: new Date() });
        release();
        const result = await pending;
        assert.equal(result.status, 401);
        assert.equal(result.data.receipt, undefined);
        assert.equal(control.attempts, 1);
        assert.equal(events.length, beforeEvents);
      });
      await f.guest.ref.update({ revokedAt: null });
      assert.deepEqual((await f.sitting.get()).data(), before);
      await other.sitting.update({ status: 'closed', paymentId: paid.data.paymentId, paidAt: paid.data.paidAt });
      assert.deepEqual((await guestReceipt(other)).data, { ok: true, receipt: null });
    });
  } finally {
    realtime.secureRealtime = originalRealtime; cloudinary.uploader.upload = originalUpload; cloudinary.uploader.destroy = originalDestroy;
    if (application) await application.close();
    await db.collection('platformUsers').doc(digest(platformLogin)).delete();
    for (let i = 0; i < rates.length; i++) { if (oldRates[i].exists) await rates[i].set(oldRates[i].data()); else await rates[i].delete(); }
    await runtime.close();
  }
});
