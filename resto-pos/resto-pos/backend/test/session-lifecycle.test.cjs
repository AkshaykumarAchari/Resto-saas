'use strict';
const { applicationForRole, fixtureApplication } = require('./application-fixture.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID, randomBytes } = require('node:crypto');
const { loadRuntimeConfig, initializeDatabase } = require('../config/runtime');
const { createSecurity } = require('../security');
const { createTableSessions, IDLE_MS } = require('../table-sessions');

test('authoritative sittings serialize concurrent commands and recover durable state', { timeout: 120000 }, async t => {
  const config = loadRuntimeConfig(); const runtime = initializeDatabase(config); const db = runtime.db;
  const security = createSecurity({ db, config }); const lifecycle = createTableSessions({ db, security });
  const tenant = `sitting-${randomUUID()}`; const foreign = `foreign-${randomUUID()}`;
  let app; let base; let owner; const password = randomBytes(24).toString('base64url');
  async function start() {
    app = require('../server').createApplication({ db, config });
    await new Promise(resolve => app.httpServer.listen(0, '127.0.0.1', resolve));
    base = `http://127.0.0.1:${app.httpServer.address().port}`;
  }
  async function call(method, path, body, auth, guest = false, application = fixtureApplication(auth?.cookie, path)) {
    if (method === 'POST' && path === '/api/orders') body = { commandId: randomUUID(), ...body };
    const res = await fetch(base + path, { method, headers: { Origin: config.origins[0], 'Content-Type': 'application/json',
      'X-Reztro-Client': guest ? 'guest' : application, ...(auth ? { Cookie: auth.cookie, 'X-Reztro-CSRF': auth.csrf,
        ...(auth.sid ? { 'X-Reztro-Client': 'guest', 'X-Reztro-Session': auth.sid } : {}) } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: res.status, data: await res.json(), cookie: res.headers.getSetCookie().map(c => c.split(';')[0]).join('; ') };
  }
  const auth = r => ({ cookie: r.cookie, csrf: r.data.csrfToken, sid: r.data.sessionId });
  async function table(restaurantId = tenant) {
    const id = randomUUID(); const qrToken = randomBytes(16).toString('hex');
    await db.collection('tables').doc(id).set({ restaurantId, tableName: `T-${id.slice(0, 5)}`, area: 'Floor', qrToken });
    return { restaurantId, tableDocId: id, qrToken };
  }
  const open = (table, actor, commandId = randomUUID()) => call('POST', '/api/sessions/join', { ...table, commandId }, actor, !actor);
  async function simultaneous(tasks) {
    let release; const gate = new Promise(resolve => { release = resolve; });
    const pending = tasks.map(task => (async () => { await gate; return task(); })());
    release(); return Promise.all(pending); // explicit start barrier; no sleeps
  }
  const get = (collection, id) => db.collection(collection).doc(id).get();
  let first; let opened; let guest; let principal;
  try {
    await start();
    const profile = randomUUID(); const login = `${tenant}@example.invalid`;
    await db.collection('admins').doc(profile).set({ restaurantId: tenant, restaurantTimezone: 'UTC', name: 'Synthetic owner' });
    await security.provision({ restaurantId: tenant, login, password, role: 'owner', adminId: profile, reason: 'Disposable sitting verification' }, null, true);
    const loginResult = await call('POST', '/api/auth/admin-login', { login, password });
    assert.equal(loginResult.status, 200); owner = auth(loginResult); principal = await security.authenticate(owner.cookie.split('=')[1]);
    await t.test('simultaneous first QR scans commit one active sitting and one pointer', async () => {
      first = await table();
      const results = await simultaneous(Array.from({ length: 6 }, () => () => open(first)));
      assert.ok(results.every(r => [200, 201].includes(r.status)), JSON.stringify(results.map(r => r.data)));
      assert.equal(new Set(results.map(r => r.data.sessionId)).size, 1);
      assert.equal(results.filter(r => r.status === 201).length, 1);
      opened = results[0]; guest = auth(opened);
      const sittings = await db.collection('tableSessions').where('tableDocId', '==', first.tableDocId).where('status', '==', 'active').get();
      assert.equal(sittings.size, 1); assert.equal((await get('tables', first.tableDocId)).data().activeSessionId, opened.data.sessionId);
    });
    await t.test('mixed staff/customer opens and independent tables serialize separately', async () => {
      const a = await table(); const b = await table();
      const results = await simultaneous([() => open(a, owner), () => open(a), () => open(a, owner), () => open(b), () => open(b, owner)]);
      assert.ok(results.every(r => [200, 201].includes(r.status)));
      assert.equal(new Set(results.slice(0, 3).map(r => r.data.sessionId)).size, 1);
      assert.equal(results[3].data.sessionId, results[4].data.sessionId);
      assert.notEqual(results[0].data.sessionId, results[3].data.sessionId);
    });
    await t.test('uncertain enrollment retries recover one capability and participant identity', async () => {
      const target = await table(); const commandId = randomUUID();
      const requests = await simultaneous([() => open(target, null, commandId), () => open(target, null, commandId)]);
      assert.equal(requests[0].data.sessionId, requests[1].data.sessionId);
      assert.equal(requests[0].cookie, requests[1].cookie);
      const actor = auth(requests[0]);
      const contacts = await simultaneous(Array.from({ length: 5 }, () => () => call('POST', `/api/sessions/${actor.sid}/login`, { name: 'Guest', phone: '0000000000' }, actor)));
      assert.ok(contacts.every(r => r.status === 200));
      assert.equal(new Set(contacts.map(r => r.data.participantId)).size, 1);
      assert.equal((await get('tableSessions', actor.sid)).data().participants.length, 1);
      assert.equal((await db.collection('guestCapabilities').where('tableSessionId', '==', actor.sid).get()).size, 1);
      assert.equal((await call('POST', `/api/sessions/${actor.sid}/login`, { name: 'Changed', phone: '0000000000' }, actor)).status, 409);
    });
    await t.test('same phone on separate capabilities remains contact, not shared authority', async () => {
      const second = auth(await open(first));
      for (const actor of [guest, second]) assert.equal((await call('POST', `/api/sessions/${guest.sid}/login`, { name: 'Guest', phone: '0000000000' }, actor)).status, 200);
      assert.equal((await get('tableSessions', guest.sid)).data().participants.length, 2);
      assert.equal((await call('POST', `/api/sessions/${guest.sid}/login`, { name: 'Guest', phone: '0000000000' })).status, 401);
    });
    await t.test('scoped snapshot survives transport loss and a backend factory restart', async () => {
      const before = (await call('GET', `/api/sessions/${guest.sid}`, undefined, guest)).data;
      assert.equal(before.session.status, 'active'); assert.equal(before.session.participants, undefined);
      await app.close(); await start();
      const after = await call('GET', `/api/sessions/${guest.sid}`, undefined, guest);
      assert.equal(after.status, 200); assert.deepEqual(after.data, before);
      assert.equal((await call('GET', '/api/auth/session', undefined, owner)).status, 200);
    });
    await t.test('foreign table/sitting and copied session IDs do not establish authority', async () => {
      const other = await table(foreign); const otherGuest = auth(await open(other));
      assert.equal((await open(other, owner)).status, 403);
      assert.equal((await call('GET', `/api/sessions/${otherGuest.sid}`, undefined, guest)).status, 403);
      assert.equal((await call('POST', `/api/sessions/${otherGuest.sid}/force-close`, { reason: 'Synthetic reconciliation' }, owner)).status, 403);
      assert.equal((await call('GET', `/api/sessions/${guest.sid}`, undefined)).status, 401);
      assert.equal((await get('tableSessions', otherGuest.sid)).data().status, 'active');
    });
    await t.test('ordinary close blocks persisted unpaid or unknown obligations without changing history', async () => {
      const id = randomUUID(); const data = { restaurantId: tenant, sessionId: guest.sid, tableNumber: opened.data.session.tableName, status: 'New', totalAmount: 10, items: [] };
      await db.collection('orders').doc(id).set(data);
      assert.equal((await call('POST', `/api/sessions/${guest.sid}/close`, {}, owner)).status, 409);
      assert.equal((await get('tableSessions', guest.sid)).data().status, 'active');
      assert.deepEqual((await get('orders', id)).data(), data);
      await db.collection('orders').doc(id).update({ status: 'Unknown' });
      assert.equal((await call('POST', `/api/sessions/${guest.sid}/close`, {}, owner)).status, 409);
      await db.collection('orders').doc(id).update({ status: 'Paid' });
      assert.equal((await call('POST', `/api/sessions/${guest.sid}/close`, {}, owner)).status, 200);
    });
    await t.test('closed/old sitting cannot receive operations; a later sitting has fresh scope', async () => {
      assert.equal((await call('POST', `/api/sessions/${guest.sid}/login`, { name: 'Old', phone: '0000000000' }, guest)).status, 401);
      const next = auth(await open(first)); assert.notEqual(next.sid, guest.sid);
      assert.deepEqual((await get('tableSessions', next.sid)).data().participants, []);
      assert.equal((await call('GET', `/api/sessions/${next.sid}`, undefined, guest)).status, 401);
      assert.equal((await get('tableSessions', guest.sid)).data().participants.length, 2);
    });
    await t.test('replaying old open after closure never creates another sitting', async () => {
      const target = await table(); const commandId = randomUUID(); const firstOpen = await open(target, owner, commandId);
      assert.equal((await call('POST', `/api/sessions/${firstOpen.data.sessionId}/close`, {}, owner)).status, 200);
      assert.equal((await open(target, owner, commandId)).status, 409);
      assert.equal((await db.collection('tableSessions').where('tableDocId', '==', target.tableDocId).get()).size, 1);
      assert.equal((await get('tables', target.tableDocId)).data().activeSessionId, null);
    });
    await t.test('force close requires capability/reason, commits one audit, preserves unpaid history', async () => {
      const target = await table(); const enrollment = await open(target); const member = auth(enrollment); const sid = member.sid;
      const orderId = randomUUID(); const order = { restaurantId: tenant, tableDocId: target.tableDocId, tableNumber: enrollment.data.session.tableName, sessionId: sid, status: 'New', totalAmount: 7 };
      await db.collection('orders').doc(orderId).set(order);
      assert.equal((await call('POST', `/api/sessions/${sid}/force-close`, { reason: 'Synthetic reconciliation' }, member)).status, 403);
      assert.equal((await call('POST', `/api/sessions/${sid}/force-close`, { reason: 'short' }, owner)).status, 400);
      const results = await simultaneous([0, 1].map(() => () => call('POST', `/api/sessions/${sid}/force-close`, { reason: 'Synthetic reconciliation' }, owner)));
      assert.ok(results.every(r => r.status === 200));
      assert.equal((await get('tableSessions', sid)).data().status, 'closed');
      assert.deepEqual((await get('orders', orderId)).data(), order);
      const audits = await db.collection('securityAudit').where('tableSessionId', '==', sid).where('event', '==', 'session_force_close_authorized').get();
      assert.equal(audits.size, 1); assert.equal(audits.docs[0].data().actorId, principal.userId);
      assert.equal(audits.docs[0].data().reason, 'Synthetic reconciliation');
    });
    await t.test('QR rotation is atomic, idempotent and invalidates old discovery/capability only', async () => {
      const target = await table(); const enrolled = auth(await open(target));
      const history = { restaurantId: tenant, sessionId: enrolled.sid, status: 'Paid', totalAmount: 12 };
      const paymentId = randomUUID(); await db.collection('payments').doc(paymentId).set(history);
      const body = { reason: 'Synthetic QR reconciliation', commandId: randomUUID() };
      const route = `/api/tables/${tenant}/${target.tableDocId}/regenerate-qr`;
      assert.equal((await call('POST', route, { commandId: body.commandId }, owner)).status, 400);
      const results = await simultaneous([() => call('POST', route, body, owner), () => call('POST', route, body, owner)]);
      assert.ok(results.every(r => r.status === 200)); assert.equal(results[0].data.qrToken, results[1].data.qrToken);
      assert.equal((await get('tableSessions', enrolled.sid)).data().status, 'closed');
      assert.equal((await call('GET', `/api/tables/resolve/${target.qrToken}`)).status, 404);
      assert.equal((await call('GET', '/api/auth/session', undefined, enrolled)).status, 401);
      assert.deepEqual((await get('payments', paymentId)).data(), history);
      const next = await open({ ...target, qrToken: results[0].data.qrToken }); assert.equal(next.status, 201);
      assert.notEqual(next.data.sessionId, enrolled.sid);
      assert.equal((await call('POST', route, body, owner)).status, 200);
      assert.equal((await get('tableSessions', next.data.sessionId)).data().status, 'active', 'late rotation retry must not close the new sitting');
    });
    await t.test('active floor projection excludes closed-sitting debts and follows stable table identity', async () => {
      const target = await table(); const original = await open(target, owner); const oldId = original.data.sessionId;
      const oldOrder = { restaurantId: tenant, sessionId: oldId, tableNumber: original.data.session.tableName, status: 'New', totalAmount: 15, items: [] };
      const orderId = await lifecycle.recordOrder(oldOrder);
      await lifecycle.close({ restaurantId: tenant, sessionId: oldId, actor: principal, force: true, reason: 'Synthetic reconciliation exception' });
      const fresh = await open(target, owner); const freshId = fresh.data.sessionId;
      await lifecycle.recordOrder({ ...oldOrder, sessionId: freshId, totalAmount: 7 });
      await db.collection('tables').doc(target.tableDocId).update({ tableName: 'Current label' });
      const response = await call('GET', `/api/tables/active/${tenant}`, undefined, owner);
      const row = response.data.tables.find(t => t.tableDocId === target.tableDocId);
      assert.equal(row.sessionId, freshId); assert.equal(row.tableNumber, 'Current label');
      assert.equal(row.tableTotalAmount, 7); assert.equal(row.orders.length, 1);
      assert.equal(row.orders[0].sessionId, freshId);
      assert.equal((await get('orders', orderId)).data().status, 'New', 'old debt remains recorded');
    });
    await t.test('same display names never merge two physical tables or sitting bills', async () => {
      const a = await table(); const b = await table();
      for (const target of [a, b]) await db.collection('tables').doc(target.tableDocId).update({ tableName: 'Duplicate label' });
      const opened = await Promise.all([open(a, owner), open(b, owner)]);
      for (let i = 0; i < 2; i++) await lifecycle.recordOrder({ restaurantId: tenant, sessionId: opened[i].data.sessionId,
        tableNumber: 'Duplicate label', status: 'New', totalAmount: i + 1, items: [] });
      const response = await call('GET', `/api/tables/active/${tenant}`, undefined, owner);
      const rows = response.data.tables.filter(t => t.tableNumber === 'Duplicate label');
      assert.equal(rows.length, 2);
      for (let i = 0; i < 2; i++) {
        const row = rows.find(r => r.tableDocId === [a, b][i].tableDocId);
        assert.equal(row.sessionId, opened[i].data.sessionId); assert.equal(row.orders.length, 1);
        assert.equal(row.tableTotalAmount, i + 1);
        assert.equal(row.orders[0].sessionId, row.sessionId);
      }
    });
    await t.test('table rename retains historical identity; deletion is a tombstone with preserved history', async () => {
      const target = await table(); const enrollment = await open(target, owner); const sid = enrollment.data.sessionId;
      assert.equal((await call('POST', `/api/sessions/${sid}/close`, {}, owner)).status, 200);
      const before = (await get('tableSessions', sid)).data();
      await db.collection('tables').doc(target.tableDocId).update({ tableName: 'Renamed' });
      assert.equal((await call('GET', `/api/sessions/${sid}`, undefined, owner)).status, 200);
      assert.deepEqual((await get('tableSessions', sid)).data(), before);
      const next = await open(target, owner); assert.notEqual(next.data.sessionId, sid); assert.equal(next.data.session.tableName, 'Renamed');
      assert.equal((await call('DELETE', `/api/tables/${tenant}/${target.tableDocId}`, undefined, owner)).data.code, 'ACTIVE_SITTING');
      assert.equal((await get('tables', target.tableDocId)).data().qrToken, target.qrToken);
      assert.equal((await call('POST', `/api/sessions/${next.data.sessionId}/close`, {}, owner)).status, 200);
      assert.equal((await call('DELETE', `/api/tables/${tenant}/${target.tableDocId}`, undefined, owner)).status, 200);
      assert.equal((await get('tables', target.tableDocId)).data().disabled, true);
      assert.deepEqual((await get('tableSessions', sid)).data(), before);
      assert.equal((await open(target, owner)).status, 409);
      assert.equal((await call('GET', `/api/tables/resolve/${target.qrToken}`)).status, 404);
    });
    await t.test('renamed active sitting retains guest ordering and current assigned-staff scope', async () => {
      const target = await table(); const enrollment = await open(target); const actor = auth(enrollment);
      const historicalName = enrollment.data.session.tableName;
      const staffId = randomUUID(); const login = `${staffId}@example.invalid`; const itemId = randomUUID();
      await db.collection('staff').doc(staffId).set({ restaurantId: tenant, name: 'Synthetic waiter' });
      await security.provision({ restaurantId: tenant, login, password, role: 'waiter', staffId, reason: 'Disposable rename verification' }, principal);
      const staff = auth(await call('POST', '/api/auth/admin-login', { login, password }, undefined, false, 'staff-dashboard'));
      const assignment = db.collection('staffAssignments').doc(randomUUID());
      await assignment.set({ restaurantId: tenant, staffId, area: 'Floor', tableDocId: target.tableDocId, tableId: historicalName, date: new Date().toISOString().slice(0, 10) });
      await db.collection('tables').doc(target.tableDocId).update({ tableName: 'Renamed active' });
      await db.collection('menuItems').doc(itemId).set({ restaurantId: tenant, name: 'Synthetic meal', price: '₹10', inStock: true });
      for (const [authn, tableNumber] of [[actor, historicalName], [staff, 'Renamed active']]) {
        const result = await call('POST', '/api/orders', { restaurantId: tenant, sessionId: actor.sid, tableNumber,
          items: [{ id: itemId, name: 'Synthetic meal', price: 10, quantity: 1 }], totalAmount: 10 }, authn);
        assert.equal(result.status, 201);
        const order = (await get('orders', result.data._id)).data();
        assert.equal(order.sessionId, actor.sid); assert.equal(order.tableDocId, target.tableDocId);
        assert.equal(order.tableNumber, historicalName);
      }
      const bill = await call('GET', `/api/sessions/${actor.sid}/bill`, undefined, staff);
      assert.equal(bill.status, 200); assert.equal(bill.data.orders.length, 2);
      await assignment.update({ tableDocId: randomUUID() });
      assert.equal((await call('GET', `/api/sessions/${actor.sid}/bill`, undefined, staff)).status, 403);
      assert.equal((await get('tableSessions', actor.sid)).data().tableName, historicalName);
    });
    await t.test('rename retains the archival fence for unpaid label-only history', async () => {
      const target = await table(), path = `/api/tables/${tenant}/${target.tableDocId}`;
      const before = (await get('tables', target.tableDocId)).data(), order = db.collection('orders').doc();
      const legacy = { restaurantId: tenant, tableNumber: before.tableName, status: 'Ready', totalAmount: 16 };
      await order.create(legacy);
      assert.equal((await call('PATCH', path, { tableName: 'New label' }, owner)).status, 200);
      assert.equal((await call('DELETE', path, undefined, owner)).data.code, 'UNPAID_SESSION');
      assert.deepEqual((await order.get()).data(), legacy);
      assert.deepEqual((await get('tables', target.tableDocId)).data(), { ...before, tableName: 'New label' });
      const dangling = { ...legacy, sessionId: randomUUID() };
      await order.set(dangling);
      assert.equal((await call('DELETE', path, undefined, owner)).data.code, 'UNPAID_SESSION');
      assert.deepEqual((await order.get()).data(), dangling);
      const other = await table();
      const independent = { ...legacy, tableDocId: other.tableDocId };
      await order.set(independent);
      assert.equal((await call('DELETE', path, undefined, owner)).status, 200);
      assert.deepEqual((await order.get()).data(), independent);
    });
    await t.test('an outstanding checkout on a force-closed sitting fences archival', async () => {
      const target = await table(), joined = await open(target, owner);
      const sid = joined.data.sessionId, ref = db.collection('tableSessions').doc(sid);
      const hold = { id: randomUUID(), expiresAt: Date.now() + 600000 };
      await ref.update({ checkoutHold: hold });
      assert.equal((await call('POST', `/api/sessions/${sid}/force-close`, { reason: 'Synthetic archive verification' }, owner)).status, 200);
      const before = (await get('tables', target.tableDocId)).data();
      const denied = await call('DELETE', `/api/tables/${tenant}/${target.tableDocId}`, undefined, owner);
      assert.equal(denied.data.code, 'CHECKOUT_IN_PROGRESS');
      assert.deepEqual((await get('tables', target.tableDocId)).data(), before);
      assert.deepEqual((await ref.get()).data().checkoutHold, hold);
    });
    await t.test('deletion cannot evade unpaid history by renaming a force-closed table', async () => {
      const target = await table(); const joined = await open(target, owner); const sid = joined.data.sessionId;
      await db.collection('orders').doc(randomUUID()).set({ restaurantId: tenant, sessionId: sid, tableNumber: joined.data.session.tableName, status: 'New' });
      assert.equal((await call('DELETE', `/api/tables/${tenant}/${target.tableDocId}`, undefined, owner)).status, 409);
      await call('POST', `/api/sessions/${sid}/force-close`, { reason: 'Synthetic reconciliation' }, owner);
      await db.collection('tables').doc(target.tableDocId).update({ tableName: 'Renamed unpaid' });
      assert.equal((await call('DELETE', `/api/tables/${tenant}/${target.tableDocId}`, undefined, owner)).status, 409);
    });
    await t.test('empty expiry is transactional and never expires persisted work', async () => {
      const target = await table(); const joined = await open(target, owner); const sid = joined.data.sessionId;
      const later = createTableSessions({ db, security, now: () => Date.now() + IDLE_MS + 1000 });
      assert.equal((await later.close({ restaurantId: tenant, sessionId: sid, expire: true })).status, 'expired');
      assert.equal((await get('tables', target.tableDocId)).data().activeSessionId, null);
      const work = await open(target, owner);
      await db.collection('orders').doc(randomUUID()).set({ restaurantId: tenant, sessionId: work.data.sessionId, status: 'New' });
      await assert.rejects(later.close({ restaurantId: tenant, sessionId: work.data.sessionId, expire: true }), { code: 'UNPAID_SESSION' });
      assert.equal((await get('tableSessions', work.data.sessionId)).data().status, 'active');
    });
    await t.test('order admission vs closure cannot leave an order in a normally closed sitting', async () => {
      const target = await table(); const joined = await open(target, owner); const sid = joined.data.sessionId;
      const data = { restaurantId: tenant, sessionId: sid, tableNumber: joined.data.session.tableName, status: 'New', totalAmount: 5, items: [] };
      const results = await simultaneous([
        () => lifecycle.recordOrder(data).then(value => ({ order: value }), error => ({ orderError: error.code })),
        () => lifecycle.close({ restaurantId: tenant, sessionId: sid, actor: principal }).then(value => ({ close: value }), error => ({ closeError: error.code })),
      ]);
      const session = (await get('tableSessions', sid)).data();
      const orders = await db.collection('orders').where('sessionId', '==', sid).get();
      if (session.status === 'closed') { assert.equal(orders.size, 0); assert.equal(results[0].orderError, 'SESSION_CLOSED'); }
      else { assert.equal(orders.size, 1); assert.equal(results[1].closeError, 'UNPAID_SESSION'); }
    });
    await t.test('expiry racing an order preserves either expired emptiness or active work', async () => {
      const target = await table(); const joined = await open(target, owner); const sid = joined.data.sessionId;
      const later = createTableSessions({ db, security, now: () => Date.now() + IDLE_MS + 1000 });
      const results = await simultaneous([
        () => lifecycle.recordOrder({ restaurantId: tenant, sessionId: sid, tableNumber: joined.data.session.tableName, status: 'New' })
          .then(order => ({ order }), error => ({ error: error.code })),
        () => later.close({ restaurantId: tenant, sessionId: sid, expire: true })
          .then(close => ({ close }), error => ({ error: error.code })),
      ]);
      const sitting = (await get('tableSessions', sid)).data();
      const orders = await db.collection('orders').where('sessionId', '==', sid).get();
      if (sitting.status === 'expired') {
        assert.equal(orders.size, 0); assert.equal(results[0].error, 'SESSION_CLOSED');
        assert.equal((await get('tables', target.tableDocId)).data().activeSessionId, null);
      } else {
        assert.equal(sitting.status, 'active'); assert.equal(orders.size, 1);
        assert.equal(results[1].error, 'UNPAID_SESSION');
      }
    });
    await t.test('participant racing closure never writes after the terminal revision', async () => {
      const target = await table(); const joined = await open(target); const actor = auth(joined); const sid = actor.sid;
      const results = await simultaneous([
        () => call('POST', `/api/sessions/${sid}/login`, { name: 'Concurrent guest', phone: '0000000000' }, actor),
        () => call('POST', `/api/sessions/${sid}/close`, {}, owner),
      ]);
      assert.equal(results[1].status, 200);
      const sitting = (await get('tableSessions', sid)).data();
      assert.equal(sitting.status, 'closed');
      if (results[0].status === 200) {
        assert.equal(sitting.participants.length, 1); assert.equal(sitting.revision, 2);
      } else {
        assert.ok([401, 403, 409].includes(results[0].status));
        assert.equal(sitting.participants.length, 0); assert.equal(sitting.revision, 1);
      }
      assert.equal((await call('POST', `/api/sessions/${sid}/close`, {}, owner)).status, 200);
      assert.deepEqual((await get('tableSessions', sid)).data(), sitting, 'close retry is a durable no-op');
    });
    await t.test('legacy single sitting is adopted; duplicates fail closed without deleting either', async () => {
      const target = await table(); const firstId = randomUUID(); const legacy = { restaurantId: tenant, tableDocId: target.tableDocId, tableName: 'Legacy', status: 'active', participants: [] };
      await db.collection('tableSessions').doc(firstId).set(legacy);
      assert.equal((await open(target, owner)).data.sessionId, firstId);
      assert.equal((await get('tables', target.tableDocId)).data().activeSessionId, firstId);
      const duplicateId = randomUUID(); await db.collection('tableSessions').doc(duplicateId).set(legacy);
      const result = await open(target, owner); assert.equal(result.status, 409); assert.equal(result.data.code, 'SESSION_RECONCILIATION_REQUIRED');
      assert.equal((await get('tableSessions', firstId)).data().status, 'active');
      assert.deepEqual((await get('tableSessions', duplicateId)).data(), legacy);
    });
    await t.test('lifecycle commit holding tenant reads serializes before concurrent suspension', async () => {
      const tenantRef = db.collection('restaurantTenants').doc(tenant);
      await tenantRef.set({ restaurantId: tenant, status: 'active', setupStatus: 'complete', version: 1 });
      await db.collection('tenantSubscriptions').doc(tenant).set({ restaurantId: tenant, plan: 'STANDARD', subscriptionStatus: 'configured' });
      const target = await table(); const opened = await open(target, owner); const sid = opened.data.sessionId;
      let reached, release; const entered = new Promise(r => { reached = r; }), gate = new Promise(r => { release = r; });
      let attempts = 0;
      const delayed = new Proxy(db, { get(target, key) {
        if (key === 'runTransaction') return fn => target.runTransaction(async tx => {
          attempts++; const result = await fn(tx);
          if (attempts === 1) { reached(); await gate; }
          return result;
        });
        const value = Reflect.get(target, key); return typeof value === 'function' ? value.bind(target) : value;
      } });
      const guarded = createTableSessions({ db: delayed, security });
      const closing = guarded.close({ restaurantId: tenant, sessionId: sid, actor: principal }).then(value => ({ value }), error => ({ error }));
      let suspension;
      try {
        await entered; suspension = tenantRef.update({ status: 'suspended', version: 2 }); release();
        const [result] = await Promise.all([closing, suspension]);
        const sitting = await get('tableSessions', sid), suspended = await tenantRef.get();
        if (result.value) {
          assert.equal(sitting.data().status, 'closed');
          const a = sitting.updateTime, b = suspended.updateTime;
          assert.ok(a.seconds < b.seconds || a.seconds === b.seconds && a.nanoseconds <= b.nanoseconds);
        } else { assert.equal(result.error.code, 'TENANT_UNAVAILABLE'); assert.equal(sitting.data().status, 'active'); }
        const snapshot = sitting.data();
        await assert.rejects(lifecycle.close({ restaurantId: tenant, sessionId: sid, actor: principal }), { code: 'TENANT_UNAVAILABLE' });
        assert.deepEqual((await get('tableSessions', sid)).data(), snapshot);
      } finally { release(); await closing; if (suspension) await suspension; await tenantRef.update({ status: 'active', version: 3 }); }
    });
  } finally { await app?.close(); await runtime.close(); }
});
