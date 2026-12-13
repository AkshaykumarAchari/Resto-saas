'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID, randomBytes } = require('node:crypto');
const { loadRuntimeConfig, initializeDatabase } = require('../config/runtime');
const { allocate, scope, resolve } = require('../public-identifiers');
const { migratePage } = require('../identifier-migration');
const { createSecurity } = require('../security');

test('public identifiers across committed Firestore transactions and individual HTTP sessions', async t => {
  const config = loadRuntimeConfig();
  const runtime = initializeDatabase(config);
  const db = runtime.db;
  const app = require('../server').createApplication({ db, config });
  const security = createSecurity({ db, config });
  const password = randomBytes(28).toString('hex');
  const tenants = ['rst_' + randomUUID(), 'rst_' + randomUUID()];
  const restaurantAliases = [];
  const profileIds = [];
  const loginIds = [];
  const initialClock = performance.now();
  async function get(collection, id) { return (await db.collection(collection).doc(id).get()).data(); }
  async function call(route, application, body, auth) {
    const response = await fetch('http://127.0.0.1:' + app.httpServer.address().port + '/api/' + route, {
      method: body ? 'POST' : 'GET', headers: { Origin: config.origins[0], 'X-Reztro-Client': application,
        'Content-Type': 'application/json', ...(auth?.sessionId ? { 'X-Reztro-Session': auth.sessionId } : {}), ...(auth ? { Cookie: auth.cookie, 'X-Reztro-Binding': auth.binding, 'X-Reztro-CSRF': auth.csrfToken } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    return { status: response.status, value: await response.json(), cookie: response.headers.get('set-cookie')?.split(';')[0] };
  }
  const migrate = (kind, record, apply = false) => migratePage(db, { kind, record, apply });
  const rateRef = db.collection('authRateLimits').doc(require('../security').digest('ip:127.0.0.1'));
  const previousRate = await rateRef.get();
  let admin, cook, employeeLogin;
  try {
    await new Promise(done => app.httpServer.listen(0, '127.0.0.1', done));
    for (const tenant of tenants) {
      const client = randomUUID(), adminId = randomUUID(), login = randomUUID() + '@example.invalid';
      await db.collection('admins').doc(adminId).create({ name: 'Owner', restaurantId: tenant });
      const owner = await security.provision({ restaurantId: tenant, adminId, role: 'owner', login, password, reason: 'Synthetic owner provisioning' }, null, true);
      await db.collection('restaurantTenants').doc(tenant).create({ restaurantId: tenant, restaurantName: 'NPHA', clientId: client, ownerUserId: owner.userId, setupStatus: 'complete', status: 'active' });
      await db.collection('platformClients').doc(client).create({ restaurantId: tenant, status: 'approved' });
      await db.collection('tenantSubscriptions').doc(tenant).create({ restaurantId: tenant, plan: 'STANDARD', subscriptionStatus: 'configured' });
      loginIds.push(login);
    }
    await t.test('dry run, parallel migration and retry preserve canonical tenant and allocate one alias per subject', async () => {
      assert.equal((await migrate('restaurant', tenants[0])).rows[0].outcome, 'eligible');
      assert.equal((await get('restaurantTenants', tenants[0])).restaurantAlias, undefined);
      const pages = await Promise.all([tenants[0], tenants[1], tenants[0]].map(id => migrate('restaurant', id, true)));
      pages.forEach(page => assert.ok(['allocated', 'verified'].includes(page.rows[0].outcome), JSON.stringify(page)));
      restaurantAliases.push(pages[0].rows[0].alias, pages[1].rows[0].alias);
      assert.notEqual(restaurantAliases[0], restaurantAliases[1]);
      assert.equal(pages[2].rows[0].alias, restaurantAliases[0]);
      assert.equal((await migrate('restaurant', tenants[0], true)).rows[0].outcome, 'verified');
    });
    await t.test('concurrent employee creation, authenticated search and legacy number preservation', async () => {
      const session = await call('auth/admin-login', 'admin', { login: loginIds[0], password });
      assert.equal(session.status, 200);
      admin = { ...session.value, cookie: session.cookie };
      const responses = await Promise.all(['legacy-1', 'legacy-2'].map(employeeId => call('staff/' + tenants[0], 'admin', { name: 'Akshay', employeeId }, admin)));
      for (const response of responses) assert.equal(response.status, 201, JSON.stringify(response.value));
      for (const [i, response] of responses.entries()) {
        const staff = response.value.staff; profileIds.push(staff.id);
        assert.equal((await get('staff', staff.id)).employeeId, 'legacy-' + (i + 1));
        assert.match(staff.employeeAlias, /^AKSH\d{2,4}$/);
        assert.equal(await db.runTransaction(tx => resolve(tx, db, staff.employeeAlias, tenants[0])), staff.id);
        assert.equal(await db.runTransaction(tx => resolve(tx, db, staff.employeeAlias, tenants[1])), null);
        const lookup = await call('access/employees?employeeAlias=' + staff.employeeAlias, 'admin', null, admin);
        assert.equal(lookup.status, 200); assert.deepEqual(lookup.value.employees.map(row => row.id), [staff.id]);
      }
      assert.notEqual(responses[0].value.staff.employeeAlias, responses[1].value.staff.employeeAlias);
    });
    await t.test('same employee alias resolves independently at two tenants and cannot be reassigned locally', async () => {
      const subjects = tenants.map(() => randomUUID());
      for (const [i, tenant] of tenants.entries()) {
        const ns = scope(db, tenant, subjects[i]);
        await db.runTransaction(async tx => {
          const alias = await allocate(tx, ns, null, 'Hemanth', undefined, () => 49);
          tx.create(ns.subject, { name: 'Hemanth', employeeAlias: alias, restaurantId: tenant });
        });
        assert.equal(await db.runTransaction(tx => resolve(tx, db, 'HEMA49', tenant)), subjects[i]);
      }
      const ns = scope(db, tenants[0], randomUUID());
      await db.runTransaction(async tx => {
        const alias = await allocate(tx, ns, null, 'Hemanth', undefined, () => 49);
        assert.equal(alias, 'HEMA049');
        tx.create(ns.subject, { name: 'Hemanth', employeeAlias: alias, restaurantId: tenants[0] });
      });
      assert.equal(await db.runTransaction(tx => resolve(tx, db, 'HEMA49', tenants[0])), subjects[0]);
      for (const [kind, tenant, alias] of [['restaurant', undefined, restaurantAliases[0]], ['employee', tenants[0], 'HEMA49']]) {
        const times = [];
        for (let i = 0; i < 12; i++) {
          const begin = performance.now();
          assert.ok(await db.runTransaction(tx => resolve(tx, db, alias, tenant), { readOnly: true }));
          times.push(performance.now() - begin);
        }
        times.sort((a,b) => a-b);
        t.diagnostic(kind + ' direct validated lookup ms, n=12 median=' + times[6].toFixed(1) + ' max=' + times.at(-1).toFixed(1));
      }
    });
    await t.test('alias login preserves individual scope, old launch links and suspension', async () => {
      const login = randomUUID() + '@example.invalid';
      const created = await call('access/employees/' + profileIds[0], 'admin', { action: 'create', reason: 'Synthetic alias test', departments: { kitchen: 'kitchen', 'staff-dashboard': 'cashier' }, manageAccess: false, login, password }, admin);
      assert.equal(created.status, 200);
      const signIn = context => call('auth/admin-login', 'kitchen', { login, password, ...context });
      const started = performance.now();
      const canonical = await signIn({ restaurantId: tenants[0] });
      const middle = performance.now();
      const matched = await signIn({ restaurantAlias: restaurantAliases[0] });
      t.diagnostic('Local password login ms, canonical ' + Math.round(middle - started) + ', public ' + Math.round(performance.now() - middle));
      assert.equal(canonical.status, 200); assert.equal(matched.status, 200);
      assert.equal(matched.value.principal.staffId, profileIds[0]); assert.equal(matched.value.principal.restaurantId, tenants[0]);
      employeeLogin = login;
      cook = { ...matched.value, cookie: matched.cookie };
      const sessions = db.collection('authSessions').where('userId', '==', matched.value.principal.userId);
      const before = (await sessions.get()).size;
      for (const context of [{ restaurantAlias: restaurantAliases[1] }, { restaurantAlias: 'ZZZ-000000' }, { restaurantAlias: 'bad' }]) {
        assert.equal((await signIn(context)).status, 401);
      }
      assert.equal((await sessions.get()).size, before);
      const ref = db.collection('restaurantTenants').doc(tenants[0]);
      await ref.update({ status: 'suspended' });
      assert.equal((await signIn({ restaurantAlias: restaurantAliases[0] })).status, 401);
      await ref.update({ status: 'active', restaurantName: 'Renamed' });
      assert.equal((await migrate('restaurant', tenants[0])).rows[0].alias, restaurantAliases[0]);
    });
    await t.test('original QR, Kitchen command and cash settlement retain their canonical actors after alias login', async () => {
      const tenant = tenants[0], table = db.collection('tables').doc(), item = db.collection('menuItems').doc();
      const qrToken = randomBytes(16).toString('hex');
      const tableNumber = 'F1 Table';
      await table.create({ restaurantId: tenant, tableName: tableNumber, qrToken });
      await item.create({ restaurantId: tenant, name: 'F1 meal', inStock: true, price: '10.00' });
      const resolved = await call('tables/resolve/' + qrToken, 'guest');
      assert.equal(resolved.status, 200);
      assert.equal(resolved.value.restaurantId, tenant);
      const joined = await call('sessions/join', 'guest', { restaurantId: tenant, tableDocId: table.id, qrToken, commandId: randomUUID() });
      assert.ok([200, 201].includes(joined.status), joined.value.code);
      const guest = { ...joined.value, cookie: joined.cookie };
      const ordered = await call('orders', 'guest', { restaurantId: tenant, sessionId: guest.sessionId, tableNumber,
        commandId: randomUUID(), items: [{ id: item.id, quantity: 1 }] }, guest);
      assert.equal(ordered.status, 201, ordered.value.code);
      const orderId = ordered.value._id;
      const commandId = randomUUID();
      const prep = 'orders/' + orderId + '/preparation';
      assert.equal((await call(prep, 'kitchen', { operation: 'start', expectedRevision: 0, commandId }, cook)).status, 200);
      assert.equal((await call(prep + '/commands/' + commandId, 'kitchen', null, cook)).status, 200);
      const rows = await db.collection('kitchenCommands').where('orderId', '==', orderId).get();
      assert.equal(rows.size, 1);
      assert.equal(rows.docs[0].data().actorId, cook.principal.userId);
      assert.equal(rows.docs[0].data().restaurantId, tenant);
      const login = await call('auth/admin-login', 'staff-dashboard', { login: employeeLogin, password, restaurantAlias: restaurantAliases[0] });
      assert.equal(login.status, 200);
      const cashier = { ...login.value, cookie: login.cookie };
      const payment = { commandId: randomUUID(), sessionId: guest.sessionId, orderIds: [orderId], method: 'Cash', amount: 10, verifiedFullBill: true };
      const paid = await call('payments/' + tenant, 'staff-dashboard', payment, cashier);
      assert.equal(paid.status, 200, paid.value.code);
      assert.equal((await call('payments/' + tenant + '/' + payment.commandId, 'staff-dashboard', null, cashier)).status, 200);
      const record = await get('payments', paid.value.paymentId);
      assert.equal(record.restaurantId, tenant);
      assert.equal(record.verifiedBy, cook.principal.userId);
      assert.equal(record.amountMinor, 1000);
      assert.equal((await get('orders', orderId)).paymentId, paid.value.paymentId);
      assert.equal((await get('tables', table.id)).qrToken, qrToken);
      const account = (await call('access/employees', 'admin', null, admin)).value.employees.find(row => row.id === profileIds[0]).account;
      const reset = await call('access/employees/' + profileIds[0], 'admin', { action: 'reset', reason: 'Verify linked credential reset',
        password: randomBytes(28).toString('hex'), version: account.version, credentialVersion: account.credentialVersion }, admin);
      assert.equal(reset.status, 200);
      assert.equal((await call('auth/session', 'kitchen', null, cook)).status, 401);
      assert.equal((await call('auth/session', 'staff-dashboard', null, cashier)).status, 401);
      assert.deepEqual(await get('payments', paid.value.paymentId), record);
    });
    await t.test('interrupted transaction, collision, retirement and bounded migration outcomes', async () => {
      const id = randomUUID(), ns = scope(db, tenants[1], id);
      await assert.rejects(db.runTransaction(async tx => {
        await allocate(tx, ns, null, 'Pramila', undefined, () => 7);
        throw new Error('synthetic interruption');
      }), /synthetic interruption/);
      assert.equal((await ns.forward.doc('PRAM07').get()).exists, false);
      await ns.subject.create({ restaurantId: tenants[1], name: 'Pramila', employeeId: 'preserved' });
      assert.equal((await migrate('employee', id)).rows[0].outcome, 'eligible');
      const updated = await migrate('employee', id, true);
      assert.equal(updated.rows[0].outcome, 'allocated');
      assert.equal((await get('staff', id)).employeeId, 'preserved');
      const alias = updated.rows[0].alias;
      await ns.subject.delete();
      assert.equal(await db.runTransaction(tx => resolve(tx, db, alias, tenants[1])), null);
      assert.equal((await ns.forward.doc(alias).get()).exists, true);
      const unknown = db.collection('staff').doc();
      await unknown.create({ restaurantId: 'unmanaged', name: 'Unreviewed' });
      assert.equal((await migrate('employee', unknown.id, true)).rows[0].reason, 'TENANT_ANCHOR');
      const missingName = db.collection('staff').doc();
      await missingName.create({ restaurantId: tenants[0] });
      const needsReview = await migrate('employee', missingName.id, true);
      assert.deepEqual(needsReview.rows, [{ id: missingName.id, outcome: 'review', reason: 'NAME_REQUIRED' }]);
      assert.equal((await get('staff', missingName.id)).employeeAlias, undefined);
      const orphan = db.collection('staff').doc();
      const orphanScope = scope(db, tenants[1], orphan.id);
      await orphan.create({ restaurantId: tenants[1], name: 'Orphaned' });
      await orphanScope.forward.doc('ORPH00').create({ target: orphan.id, normalizationVersion: 1 });
      const conflict = await migrate('employee', orphan.id, true);
      assert.equal(conflict.rows[0].reason, 'RESERVATION_CONFLICT');
      assert.equal((await orphanScope.reverse.doc(orphan.id).get()).exists, false);
      const first = await migratePage(db, { kind: 'employee', limit: 1 });
      assert.equal(first.rows.length, 1); assert.ok(first.nextAfter);
      const next = await migratePage(db, { kind: 'employee', limit: 1, after: first.nextAfter });
      assert.notEqual(next.rows[0].id, first.rows[0].id);
    });
    for (const kind of ['employee', 'restaurant']) {
      await t.test(`${kind} migration reviews historical keys and consumes their exact cursors`, async () => {
        const employee = kind === 'employee';
        const collection = db.collection(employee ? 'staff' : 'restaurantTenants');
        const start = 'f1-review-A';
        const historicalId = 'f1-review-B.legacy';
        const nextId = 'f1-review-C';
        const historical = collection.doc(historicalId);
        const next = collection.doc(nextId);
        const old = employee
          ? { restaurantId: tenants[0], name: 'Boundary', employeeId: 'Historical number' }
          : { ...(await get('restaurantTenants', tenants[0])), restaurantId: historicalId, restaurantName: 'Boundary' };
        if (!employee) delete old.restaurantAlias;
        await historical.create(old);
        const ns = scope(db, employee ? tenants[0] : nextId, employee ? nextId : undefined);
        if (employee) {
          await next.create({ ...old, name: 'Eligible', employeeId: 'Original number' });
        } else {
          await db.collection('platformClients').doc('f1-boundary-client').create({ restaurantId: nextId, status: 'approved' });
          await db.collection('authUsers').doc('f1-boundary-owner').create({ membershipId: 'f1-boundary-membership', enabled: true });
          await db.collection('memberships').doc('f1-boundary-membership').create({ userId: 'f1-boundary-owner', restaurantId: nextId, role: 'owner' });
          await next.create({ ...old, restaurantId: nextId, restaurantName: 'Eligible', clientId: 'f1-boundary-client', ownerUserId: 'f1-boundary-owner' });
          await db.collection('tenantSubscriptions').doc(nextId).create({ restaurantId: nextId, plan: 'STANDARD', subscriptionStatus: 'configured' });
        }
        const originalNext = (await next.get()).data();
        const snapshot = async () => Promise.all([ns.forward, ns.reverse, ns.counts].map(async group =>
          (await group.get()).docs.map(doc => [doc.id, doc.data()])));
        const originalReservations = await snapshot();
        const reviewRow = { id: historicalId, outcome: 'review', reason: 'UNSUPPORTED_CANONICAL_ID' };
        const mixed = await migratePage(db, { kind, after: start, limit: 2 });
        assert.deepEqual(mixed.rows, [reviewRow, { id: nextId, outcome: 'eligible' }]);
        const page = await migratePage(db, { kind, after: start, limit: 1 });
        assert.deepEqual(page.rows, [reviewRow]);
        assert.equal(page.nextAfter, historicalId);
        assert.deepEqual(await snapshot(), originalReservations);
        assert.deepEqual((await historical.get()).data(), old);
        assert.deepEqual((await next.get()).data(), originalNext);

        const applied = await migratePage(db, { kind, after: start, limit: 1, apply: true });
        assert.deepEqual(applied.rows, [reviewRow]);
        assert.equal(applied.nextAfter, page.nextAfter);
        assert.deepEqual(await snapshot(), originalReservations);
        assert.deepEqual((await historical.get()).data(), old);
        assert.deepEqual((await next.get()).data(), originalNext);
        assert.deepEqual((await migratePage(db, { kind, record: historicalId, apply: true })).rows, [reviewRow]);
        const nextPage = await migratePage(db, { kind, after: applied.nextAfter, limit: 1, apply: true });
        const [{ alias, outcome }] = nextPage.rows;
        assert.equal(outcome, 'allocated');
        assert.equal(await db.runTransaction(tx => resolve(tx, db, alias, employee ? tenants[0] : undefined)), nextId);
        assert.deepEqual((await next.get()).data(), { ...originalNext, [ns.field]: alias });
        assert.equal((await ns.forward.doc(alias).get()).data().target, nextId);
        assert.equal((await ns.reverse.doc(nextId).get()).data().alias, alias);
        const costRef = ns.counts.doc(employee ? 'ELIG-2' : 'ELI-6');
        assert.equal((await costRef.get()).data().used, 1);
        assert.deepEqual((await migratePage(db, { kind, after: applied.nextAfter, limit: 1, apply: true })).rows,
          [{ id: nextId, alias, outcome: 'verified' }]);
        assert.equal((await costRef.get()).data().used, 1);
        await ns.reverse.doc(nextId).update({ alias: employee ? 'DIFF00' : 'DIF-000000' });
        const conflict = await snapshot();
        assert.equal(await db.runTransaction(tx => resolve(tx, db, alias, employee ? tenants[0] : undefined)), null);
        assert.equal((await migratePage(db, { kind, record: nextId, apply: true })).rows[0].reason, 'ALIAS_REVIEW_REQUIRED');
        assert.deepEqual(await snapshot(), conflict);
        assert.deepEqual((await historical.get()).data(), old);
        for (const after of ['', '.', '..', 'parent/child', 'x'.repeat(1501), '\uD800', { id: nextId }]) {
          await assert.rejects(migratePage(db, { kind, after, apply: true }), /Invalid migration scope/);
        }
        assert.deepEqual(await snapshot(), conflict);
      });
    }
    t.diagnostic('Focused fixture wall time ms ' + Math.round(performance.now() - initialClock));
  } finally {
    await app.close();
    if (previousRate.exists) await rateRef.set(previousRate.data()); else await rateRef.delete();
    await runtime.close();
  }
});
