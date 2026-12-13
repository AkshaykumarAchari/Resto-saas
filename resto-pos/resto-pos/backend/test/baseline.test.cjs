'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const { loadRuntimeConfig, initializeDatabase } = require('../config/runtime');
const valid = () => ({ ...process.env, NODE_ENV: 'test', REZTRO_ENV: 'test' });

test('assigned order visibility uses physical identity and checks every supplied parent', () => {
  const { assignedOrderVisible } = require('../order-history');
  const own = new Set(['physical-a']);
  const sitting = { restaurantId: 'r', tableDocId: 'physical-a' };
  const order = { restaurantId: 'r', sessionId: 's', tableDocId: 'physical-a', tableNumber: 'old name' };
  const visible = (row, parent) => assignedOrderVisible(row, 'r', own, parent);
  assert.equal(visible(order, sitting), true);
  assert.equal(visible({ ...order, tableDocId: undefined }, sitting), true);
  assert.equal(visible({ ...order, sessionId: undefined }), true);
  for (const [row, parent] of [
    [order, undefined], [order, { ...sitting, restaurantId: 'other' }],
    [order, { ...sitting, tableDocId: 'physical-b' }], [{ ...order, restaurantId: 'other' }, sitting],
    [{ ...order, tableDocId: 'physical-b' }, sitting], [{ ...order, tableDocId: '', sessionId: undefined }],
    [{ restaurantId: 'r', tableNumber: 'physical-a' }], [{ ...order, sessionId: '' }, sitting],
  ]) assert.equal(visible(row, parent), false);
});

test('sitting views require the referenced sitting as well as its verified table', () => {
  const { orderInSitting } = require('../order-history');
  const parent = { restaurantId: 'tenant', tableDocId: 'table' };
  const row = { restaurantId: 'tenant', sessionId: 'sitting' };
  const visible = data => orderInSitting(data, 'tenant', 'sitting', parent, 'table');
  assert.equal(visible(row), true);
  assert.equal(visible({ ...row, tableDocId: 'table' }), true);
  for (const changes of [{ sessionId: null }, { sessionId: 'other' }, { tableDocId: 'other' }, { restaurantId: 'other' }]) {
    assert.equal(visible({ ...row, ...changes }), false);
  }
});

test('order-command replay returns only orders belonging to the transaction’s physical table and sitting', async () => {
  const { createOrdering } = require('../ordering');
  const { digest } = require('../security');
  const actor = { kind: 'guest', userId: 'guest', restaurantId: 'r', tableSessionId: 's', capabilities: ['order.create'] };
  const input = { commandId: 'cmd', restaurantId: 'r', sessionId: 's', tableNumber: 'Current', items: [{ id: 'item', quantity: 1 }] };
  const state = { doc: { id: 's' }, tableDoc: { id: 't' }, table: { tableName: 'Current' },
    session: { restaurantId: 'r', tableDocId: 't', tableName: 'Current' } };
  const fingerprint = digest(JSON.stringify({ items: [{ id: 'item', quantity: 1, notes: '' }], orderType: 'dine-in', name: '', phone: '' }));
  const receiptId = digest(JSON.stringify(['order', 'r', 's', 'guest', 'guest', 'cmd']));
  const legacy = { restaurantId: 'r', sessionId: 's', tableNumber: 'Historical', customerName: 'Fixture', commandReceiptId: receiptId, createdBy: { kind: 'guest', userId: 'guest' } };
  let stored;
  const db = { collection: name => ({ doc: id => ({ name, id }) }),
    runTransaction: fn => fn({ get: ({ name, id }) => {
      if (name === 'sessionCommands') return { exists: true, data: () => ({ fingerprint, operation: 'order', restaurantId: 'r', sessionId: 's', actorId: 'guest', orderId: 'original' }) };
      assert.equal(name, 'orders'); assert.equal(id, 'original');
      return { exists: !!stored, id, data: () => stored };
    } }) };
  const ordering = createOrdering({ db, sessions: { activeInTransaction: () => state },
    security: { revalidate: () => actor }, resources: { serviceScope() {} } });
  for (stored of [legacy, { ...legacy, tableDocId: 't' }]) {
    assert.deepEqual(await ordering.create(input, actor), { id: 'original', order: stored, replayed: true });
  }
  for (const fields of [{ tableDocId: 'different' }, { tableDocId: null }, { tableDocId: '' }, { tableDocId: {} },
    { restaurantId: 'different' }, { sessionId: 'different' }]) {
    stored = { ...legacy, ...fields, tableNumber: input.tableNumber };
    await assert.rejects(ordering.create(input, actor), { status: 409, code: 'ORDER_RECONCILIATION_REQUIRED' });
  }
  stored = undefined;
  await assert.rejects(ordering.create(input, actor), { status: 409, code: 'ORDER_RECONCILIATION_REQUIRED' });
});

test('realtime guest order scope binds both capability parents using the snapshot reader', async () => {
  const { createResourcePolicy } = require('../security-policy');
  const resources = createResourcePolicy({ db: { collection: name => ({ doc: id => ({ name, id }) }) } });
  const principal = { kind: 'guest', restaurantId: 'r', tableSessionId: 's', tableDocId: 't' };
  const read = async ref => {
    assert.deepEqual(ref, { name: 'tableSessions', id: 's' });
    return { exists: true, id: 's', data: () => ({ restaurantId: 'r', tableDocId: 't' }) };
  };
  const order = { restaurantId: 'r', sessionId: 's' };
  await resources.orderReadScope(order, principal, read);
  for (const row of [{ ...order, tableDocId: 'other' }, { ...order, restaurantId: 'foreign' }, { restaurantId: 'r', tableDocId: 't' }]) {
    await assert.rejects(resources.orderReadScope(row, principal, read), { status: 403 });
  }
});

test('unassigned historical events retain tenant-wide role visibility only', async () => {
  const { createResourcePolicy } = require('../security-policy');
  const policy = createResourcePolicy({ db: {} });
  const order = { restaurantId: 'r', tableNumber: 'historical name' };
  const staff = { kind: 'staff', restaurantId: 'r', capabilities: ['order.read'] };
  await policy.orderReadScope(order, staff);
  for (const actor of [{ ...staff, restaurantId: 'other' }, { ...staff, capabilities: ['table.assigned', 'order.read'] }]) {
    await assert.rejects(policy.orderReadScope(order, actor), { status: 403 });
  }
});

test('physical scope accepts only a current assigned document ID or a tenant-owned table', async () => {
  const db = { collection(name) {
    return { name, where() { return this; }, limit() { return this; }, doc(id) { return { name, id }; } };
  } };
  const rows = {
    admins: [{ restaurantTimezone: 'UTC' }], staffAssignments: [{ scopeType: 'table', tableDocId: 'physical-0', areaId: 'physical-0' }], areas: [{}],
    tables: [{ tableName: 'All', areaId: 'physical-0' }, { tableName: 'Old label', areaId: 'physical-0' }],
  };
  const read = async ref => ref.id
    ? { exists: true, id: ref.id, data: () => ({ restaurantId: ref.id === 'foreign' ? 'b' : 'a' }) }
    : { docs: rows[ref.name].map((row, i) => ({ id: 'physical-' + i, data: () => row })) };
  const { physicalTableReadScope } = require('../security-policy').createResourcePolicy({ db });
  const assigned = { restaurantId: 'a', staffId: 'waiter', capabilities: ['table.assigned'] };
  await physicalTableReadScope('physical-0', assigned, read);
  for (const key of ['Old label', 'physical-1', undefined]) {
    await assert.rejects(physicalTableReadScope(key, assigned, read), { status: 403 });
  }
  rows.staffAssignments = [{ area: 'Floor', tableId: 'Old label' }];
  await assert.rejects(physicalTableReadScope('physical-1', assigned, read), { status: 403 });
  delete rows.tables[1].areaId;
  for (const grant of [
    { scopeType: 'area', areaId: 'physical-0' },
    { scopeType: 'table', areaId: 'physical-0', tableDocId: 'physical-1' },
    { scopeType: 'table', tableDocId: 'physical-1' }
  ]) {
    rows.staffAssignments = [grant];
    await assert.rejects(physicalTableReadScope('physical-1', assigned, read), { status: 403 });
  }
  for (const grant of [{ tableDocId: 'physical-1' }, { tableDocId: 'physical-1', areaId: null }]) {
    rows.staffAssignments = [grant];
    await physicalTableReadScope('physical-1', assigned, read);
  }
  rows.tables[1].areaId = 'physical-0';
  rows.staffAssignments = [{ scopeType: 'area', areaId: 'physical-0' }];
  await physicalTableReadScope('physical-1', assigned, read);
  rows.tables[1].deletedAt = 'archived';
  await assert.rejects(physicalTableReadScope('physical-1', assigned, read), { status: 403 });
  const manager = { restaurantId: 'a', capabilities: ['notification.manage'] };
  await physicalTableReadScope('physical-1', manager, read);
  await assert.rejects(physicalTableReadScope('foreign', manager, read), { status: 403 });
});

test('financial event references require unique stable order IDs within settlement capacity', () => {
  const { validPaymentOrderIds } = require('../security-realtime');
  const { MAX_SITTING_ORDERS } = require('../table-sessions');
  const maximum = Array.from({ length: MAX_SITTING_ORDERS }, (_, i) => 'order-' + i);
  assert.ok(validPaymentOrderIds(['one']));
  assert.ok(validPaymentOrderIds(maximum));
  for (const invalid of [undefined, 'one', [], [''], ['one', 'one'], ['other/table'], [...maximum, 'extra']]) {
    assert.equal(validPaymentOrderIds(invalid), false);
  }
});

test('only coherent canonical payment, sitting, physical table and paid order evidence proves settlement', async () => {
  const { validateCommittedPayment } = require('../payments');
  const id = 'sitting-' + require('../security').digest(JSON.stringify(['r', 's']));
  const sitting = { status: 'closed', restaurantId: 'r', tableDocId: 't', paymentId: id, paidAt: '2020-01-01T00:00:00Z' };
  const payment = { restaurantId: 'r', sessionId: 's', paymentId: id, paidAt: sitting.paidAt,
    verification: 'staff_verified_external_full_bill', amountMinor: 1600, method: 'UPI', orderIds: ['order'] };
  const order = { restaurantId: 'r', sessionId: 's', financialStatus: 'Paid', paymentId: id, preparationStatus: 'New' };
  const records = { payments: { [id]: payment }, tables: { t: { restaurantId: 'r' } }, orders: { order } };
  const reads = [];
  const check = async (changes = {}, parent = sitting) => {
    reads.length = 0;
    return validateCommittedPayment('r', 's', parent, (collection, key) => {
      reads.push([collection, key]);
      return (changes[collection] ?? records[collection])[key];
    }, (tenant, sid) => {
      reads.push(['sittingOrders', tenant, sid]);
      return Object.entries(changes.orders ?? records.orders).filter(([, order]) => order.restaurantId === tenant && order.sessionId === sid).slice(0, 121).map(([id, order]) => ({ id, order }));
    });
  };
  assert.deepEqual(await check(), { state: 'committed', payment, orders: [order] });
  for (const change of [{ paidAt: 'yesterday' }, { restaurantId: 'other' }, { amountMinor: 1.5 }, { orderIds: [] },
    { verification: null }, { sessionId: 'other' }, { paymentId: 'other' }, { method: 'unknown' }, { amount: 20 },
    { amount: null }, { amount: '16' }, { paymentMode: 'Cash' }, { tableDocId: null }, { orderIds: new Array(1) },
    { orderIds: ['order', 'order'] }, { orderIds: ['bad/id'] }, { orderIds: Array.from({ length: 121 }, (_, i) => String(i)) }]) {
    assert.deepEqual(await check({ payments: { [id]: { ...payment, ...change } } }), { state: 'inconsistent' });
    assert.deepEqual(reads, [['payments', id]]);
  }
  assert.equal((await check({}, { ...sitting, status: 'active' })).state, 'inconsistent');
  assert.equal((await check({ payments: { [id]: { ...payment, paymentId: 'legacy' } } }, { ...sitting, paymentId: 'legacy' })).state, 'inconsistent');
  assert.equal((await check({ payments: {} })).state, 'missing');
  for (const changes of [{ tables: {} }, { tables: { t: { restaurantId: 'foreign' } } }, { orders: {} }]) {
    assert.equal((await check(changes)).state, 'inconsistent');
  }
  for (const change of [{ restaurantId: 'foreign' }, { sessionId: 'other' }, { tableDocId: 'other' }, { tableDocId: null },
    { paymentId: 'other' }, { financialStatus: 'Unpaid' }, { status: 'New' }, { paidAt: null }, { paidAt: '2021-01-01' }]) {
    assert.equal((await check({ orders: { order: { ...order, ...change } } })).state, 'inconsistent');
  }
  const ids = Array.from({ length: 120 }, (_, i) => String(i));
  const complete = { ...order, tableDocId: 't', status: 'Paid', preparationStatus: 'In-Progress', paidAt: payment.paidAt };
  const maximum = await check({ payments: { [id]: { ...payment, orderIds: ids, amount: 16 } },
    orders: Object.fromEntries(ids.map(key => [key, complete])) });
  assert.equal(maximum.state, 'committed');
  assert.equal(maximum.orders.length, 120);
  assert.deepEqual(reads, [['payments', id], ['tables', 't'], ['sittingOrders', 'r', 's']]);
  assert.equal((await check({ payments: { [id]: { ...payment, orderIds: ids } }, orders: { ...Object.fromEntries(ids.map(key => [key, complete])), extra: complete } })).state, 'inconsistent');
  assert.equal((await check({ orders: { order, omitted: order } })).state, 'inconsistent');
  assert.equal((await check({ orders: { order, unpaid: { ...order, financialStatus: 'Unpaid' } } })).state, 'inconsistent');
});

test('guest receipt recovery uses only reads for both valid and contradictory evidence', async () => {
  const { createPayments } = require('../payments');
  const paymentId = 'sitting-' + require('../security').digest(JSON.stringify(['r', 's']));
  const paidAt = '2020-01-01T00:00:00Z';
  const sitting = { restaurantId: 'r', tableDocId: 't', status: 'closed', paidAt, paymentId };
  const payment = { restaurantId: 'r', sessionId: 's', method: 'UPI', verification: 'staff_verified_external_full_bill',
    amount: 16, amountMinor: 1600, paymentId, paidAt, orderIds: ['o'] };
  const rows = { 'tableSessions/s': sitting, ['payments/' + paymentId]: payment, 'tables/t': { restaurantId: 'r' },
    'orders/o': { restaurantId: 'r', sessionId: 's', status: 'Paid', financialStatus: 'Paid', paymentId, paidAt } };
  function query(name, filters = [], max = Infinity) {
    return { doc: id => name + '/' + id, where: (field, op, value) => { assert.equal(op, '=='); return query(name, [...filters, [field, value]], max); },
      limit: n => query(name, filters, n), docs: () => Object.entries(rows).filter(([key, row]) => key.startsWith(name + '/') && filters.every(([field, value]) => row[field] === value)).slice(0, max).map(([key, row]) => ({ id: key.slice(name.length + 1), data: () => row })) };
  }
  const db = { collection: name => query(name),
    runTransaction: (fn, options) => {
      assert.deepEqual(options, { readOnly: true });
      return fn({ get: key => typeof key === 'string' ? { data: () => rows[key] } : { docs: key.docs() } });
    } };
  const guest = { restaurantId: 'r', tableDocId: 't', tableSessionStatus: 'closed', capabilities: ['bill.read'] };
  const security = { revalidateGuestReceipt: (_tx, actor, sid) => {
    assert.equal(actor, guest); assert.equal(sid, 's'); return guest;
  } };
  const payments = createPayments({ db, security });
  assert.deepEqual(await payments.recoverGuest(guest, 's'), { ok: true, receipt: { paidAt } });
  rows['orders/o'] = { ...rows['orders/o'], financialStatus: 'Unpaid' };
  assert.deepEqual(await payments.recoverGuest(guest, 's'), { ok: true, receipt: null });
});

test('settlement identifies the exact live checkout independently of the selected method', () => {
  const { settlementHold } = require('../payments');
  const active = { id: 'current', actorId: 'cashier', expiresAt: 10, billVersion: 'version' };
  assert.equal(settlementHold({}, {}, 'cashier', 5), null);
  assert.equal(settlementHold({ checkoutHold: active }, { holdId: 'current' }, 'cashier', 5), active);
  for (const id of [undefined, 'old']) assert.throws(() => settlementHold({ checkoutHold: active }, { holdId: id }, 'cashier', 5), { code: 'CHECKOUT_CHANGED' });
  assert.throws(() => settlementHold({ checkoutHold: active }, { holdId: 'current' }, 'cashier', 10), { code: 'CHECKOUT_CHANGED' });
  assert.throws(() => settlementHold({}, { holdId: 'released' }, 'cashier', 5), { code: 'CHECKOUT_CHANGED' });
});

test('checkout cancellation clears only the exact live hold owned by the actor', async () => {
  const { createPayments } = require('../payments');
  const cashier = { kind: 'staff', userId: 'cashier', restaurantId: 'r', capabilities: ['payment.settle'] };
  const session = { restaurantId: 'r', status: 'active', checkoutHold: null };
  const writes = [];
  const tx = { update: (ref, fields) => writes.push([ref, fields]) };
  const payments = createPayments({ db: { runTransaction: fn => fn(tx) }, now: () => 10,
    security: { revalidate: (_tx, actor) => actor },
    sessions: { activeInTransaction: () => ({ session, doc: { ref: 's' } }) },
    resources: { serviceScope: () => {} } });
  const release = (holdId, actor = cashier) => payments.checkout(actor, { action: 'release', sessionId: 's', holdId });
  for (const fields of [{}, { upi: { amountMinor: 1600 } }]) {
    session.checkoutHold = { id: 'current', actorId: cashier.userId, expiresAt: 11, ...fields };
    for (const id of [undefined, 'replaced']) await assert.rejects(release(id), { code: 'CHECKOUT_CHANGED' });
    for (const id of [null, '', {}, 'bad/id']) await assert.rejects(release(id), { code: 'INVALID_INPUT' });
    await assert.rejects(release('current', { ...cashier, userId: 'other' }), { code: 'CHECKOUT_IN_PROGRESS' });
    assert.deepEqual(writes, []);
    assert.deepEqual(await release('current'), { ok: true });
    assert.deepEqual(writes.splice(0), [['s', { checkoutHold: null }]]);
  }
  session.checkoutHold = { actorId: cashier.userId, expiresAt: 11 };
  await assert.rejects(release(), { code: 'CHECKOUT_CHANGED' });
  for (const inactive of [null, { id: 'elapsed', actorId: cashier.userId, expiresAt: 10 }]) {
    session.checkoutHold = inactive;
    assert.deepEqual(await release(), { ok: true });
    assert.deepEqual(await release('elapsed'), { ok: true });
  }
  assert.deepEqual(writes, []);
});

test('financial eligibility follows stable ownership including sitting-only legacy food and adjustment rows', () => {
  const { billRowKind } = require('../order-history');
  const classify = data => billRowKind({ restaurantId: 'r', sessionId: 's', status: 'Ready', ...data }, 'r','s',
    { restaurantId: 'r', tableDocId: 't' }, 't');
  assert.equal(classify({}), 'order');
  assert.equal(classify({ tableDocId: 't', tableNumber: 'old' }), 'order');
  assert.equal(classify({ status: 'Redeemed', totalAmount: 0, items: [], discountApplied: 4, pointsRedeemed: 8 }), 'adjustment');
  for (const data of [{ tableDocId: '' }, { tableDocId: null }, { tableDocId: [] }, { tableDocId: false }, { tableDocId: 'other' }, { sessionId: 'other' },
    { restaurantId: 'foreign' }, { status: 'Paid' }, { financialStatus: 'Paid' }, { paidAt: '2020-01-01' }, { paymentId: '' },
    { preparationStatus: 'New' }, { paidAt: false }, { status: 'Redeemed', totalAmount: 5 }]) {
    assert.equal(classify(data), 'invalid');
  }
});

test('local/test config fails closed on missing emulator, credentials and cloud targets', () => {
  assert.equal(loadRuntimeConfig(valid()).projectId, 'demo-reztro-test');
  for (const changes of [
    { FIREBASE_PROJECT_ID: 'live-restaurant' }, { FIREBASE_PROJECT_ID: '' },
    { FIRESTORE_EMULATOR_HOST: '' }, { FIRESTORE_EMULATOR_HOST: 'firestore.googleapis.com:443' },
    { FIRESTORE_EMULATOR_HOST: '127.0.0.1:99999' },
    { GOOGLE_APPLICATION_CREDENTIALS: '/never/read/credentials.json' },
    { FIREBASE_CONFIG: '{}' }, { FIREBASE_TOKEN: 'not-a-real-token' },
    { GCLOUD_PROJECT: 'live-restaurant' }, { GOOGLE_CLOUD_PROJECT: 'live-restaurant' },
    { REZTRO_ENV: 'production' }, { REZTRO_ENV: 'staging' },
  ]) assert.throws(() => loadRuntimeConfig({ ...valid(), ...changes }));
});

test('missing/fallback secret, disabled TLS and invalid origins fail closed', () => {
  for (const changes of [
    { JWT_SECRET: '' }, { JWT_SECRET: 'default-secret-change-me-in-env' },
    { JWT_SECRET: 'short' }, { NODE_TLS_REJECT_UNAUTHORIZED: '0' },
    { ALLOWED_ORIGINS: 'https://example.test/path' }, { ALLOWED_ORIGINS: '*' },
    { ALLOWED_ORIGINS: 'https://user:password@example.test' }, { PORT: 'not-a-port' },
  ]) assert.throws(() => loadRuntimeConfig({ ...valid(), ...changes }));
});

test('explicit cloud configuration validates without loading a credential or connecting', () => {
  const env = { REZTRO_ENV: 'production', FIREBASE_PROJECT_ID: 'unverified-staging-placeholder',
    GOOGLE_APPLICATION_CREDENTIALS: '/not-read-by-validation.json', JWT_SECRET: process.env.JWT_SECRET,
    ALLOWED_ORIGINS: 'https://restaurant.example' };
  const config = loadRuntimeConfig(env);
  assert.equal(config.local, false);
  assert.throws(() => loadRuntimeConfig({ ...env, GOOGLE_APPLICATION_CREDENTIALS: '' }));
  assert.throws(() => loadRuntimeConfig({ ...env, ALLOWED_ORIGINS: 'http://restaurant.example' }));
});

test('DB initialization rejects unsafe input before any SDK initialization', () => {
  let calls = 0;
  const sdk = { initializeApp() { calls++; throw new Error('must never reach SDK'); } };
  assert.throws(() => initializeDatabase(loadRuntimeConfig(valid()), { ...valid(), FIREBASE_PROJECT_ID: 'live-restaurant' }, sdk));
  assert.equal(calls, 0);
});

test('import is inert: no listeners, timers, credentials or Firebase SDK load', () => {
  const result = spawnSync(process.execPath, ['-e', `
    const Module = require('node:module');
    const load = Module._load;
    Module._load = function(id, ...args) {
      if (/firebase-admin|service-account|dotenv/.test(id)) throw new Error('Forbidden import: ' + id);
      return load.call(this, id, ...args);
    };
    require('node:net').Server.prototype.listen = () => { throw new Error('listen on import'); };
    global.setInterval = global.setTimeout = () => { throw new Error('timer on import'); };
    if (typeof require('./server').createApplication !== 'function') process.exit(1);
  `], { cwd: require('node:path').resolve(__dirname, '..'), env: process.env, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
});

test('factory registers all routes with injected DB, no listening or background work', async () => {
  const { createApplication } = require('../server');
  const db = new Proxy({}, { get() { throw new Error('Database access during route registration'); } });
  const original = global.setInterval;
  const originalTimeout = global.setTimeout;
  global.setInterval = () => { throw new Error('Application interval started'); };
  global.setTimeout = () => { throw new Error('Application timeout started'); };
  let app;
  try { app = createApplication({ db, config: loadRuntimeConfig(valid()) }); }
  finally { global.setInterval = original; global.setTimeout = originalTimeout; }
  assert.equal(app.httpServer.listening, false);
  const routes = app.app.router.stack.filter(layer => layer.route);
  assert.equal(routes.length, 138);
  const keys = routes.flatMap(layer => Object.keys(layer.route.methods).map(m => `${m.toUpperCase()} ${layer.route.path}`));
  const inventory = JSON.parse(readFileSync(require('node:path').resolve(__dirname, '../../docs/route-event-inventory.json')));
  assert.deepEqual(keys.sort(), inventory.http.filter(r => r.source === 'backend/server.js').map(r => `${r.method} ${r.path}`).sort());
  assert.equal(new Set(keys).size, 136);
  const { POLICIES } = require('../security-policy');
  assert.deepEqual([...new Set(keys)].sort(), [...POLICIES.keys()].sort());
  assert.equal(POLICIES.get('GET /api/staff-presence/:restId').capability, 'staff.read');
  assert.equal(POLICIES.get('GET /api/kitchen/:restId/active').capability, 'kitchen.update');
  assert.equal(POLICIES.get('GET /api/kitchen/:restId/history').capability, 'kitchen.update');
  assert.throws(() => app.app.get('/api/unclassified', () => {}), /Unclassified HTTP registration/);
  // Exercise only the no-database health handler, without listening.
  const health = routes.find(layer => layer.route.path === '/health');
  let result;
  health.route.stack.at(-1).handle({}, { json: value => { result = value; } });
  assert.equal(result.status, 'ok');
  await app.close();
});

test('inventory locates every HTTP registration and every literal realtime emission', () => {
  const root = require('node:path').resolve(__dirname, '../..');
  const read = file => readFileSync(require('node:path').join(root, file), 'utf8');
  const inventory = JSON.parse(read('docs/route-event-inventory.json'));
  for (const source of ['backend/server.js', 'backend/routes/integrations.js', 'backend/notificationEngine.js', 'backend/security-realtime.js']) {
    const lines = read(source).split(/\r?\n/);
    const sites = lines.flatMap((line, index) => Array.from(line.matchAll(/\.emit\(\s*['"]([^'"]+)['"]/g),
      match => ({ name: match[1], line: index + 1 })));
    assert.deepEqual(inventory.serverEvents.filter(event => event.source === source)
      .map(({ name, line }) => ({ name, line })), sites, source);
    for (const route of inventory.http.filter(route => route.source === source)) {
      const literal = lines.slice(route.line - 1, route.line + 1).join('\n').match(/^[ \t]*(?:app|router)\.(get|post|put|patch|delete)\(\s*['"]([^'"]+)['"]/);
      assert.ok(literal, source + ' line ' + route.line);
      assert.equal(literal[1].toUpperCase(), route.method);
      assert.equal((source.endsWith('integrations.js') ? '/api/integrations' : '') + literal[2], route.path);
    }
  }
});

test('network guard blocks accidental production requests', () => {
  assert.throws(() => require('node:net').connect({ host: 'firestore.googleapis.com', port: 443 }), /non-loopback/);
  assert.throws(() => require('node:dns').lookup('oauth2.googleapis.com', () => {}), /non-loopback/);
});

test('legacy live probe is never an npm test entry and TLS/credential fallback is absent', () => {
  const pkg = require('../package.json');
  assert.equal(pkg.scripts.test, 'node scripts/run-tests.cjs');
  const source = readFileSync(require.resolve('../server'), 'utf8');
  assert.doesNotMatch(source, /require\(["']\.\/firebase-service-account/);
  assert.doesNotMatch(source, /NODE_TLS_REJECT_UNAUTHORIZED\s*=\s*['"]0/);
  assert.doesNotMatch(source, /default-secret-change-me/);
  assert.doesNotMatch(source, /require\(['"]\.\/routes\/integrations/);
});


test('test launcher refuses inherited production configuration before any test runs', () => {
  for (const overrides of [
    { FIREBASE_PROJECT_ID: 'production-restaurant' },
    { GOOGLE_APPLICATION_CREDENTIALS: '/never-read.json' },
    { REZTRO_ENV: 'production' },
  ]) {
    const result = spawnSync(process.execPath, ['scripts/run-tests.cjs'], {
      cwd: require('node:path').resolve(__dirname, '..'), env: { ...process.env, ...overrides }, encoding: 'utf8',
    });
    assert.notEqual(result.status, 0);
    assert.doesNotMatch(result.stdout, /tests [0-9]/);
  }
});


test('CLI metadata exception accepts only exact disposable project metadata', () => {
  const { stripDemoCliConfig } = require('../scripts/emulator-child.cjs');
  const project = 'demo-reztro-test';
  const metadata = { projectId: project, storageBucket: `${project}.appspot.com`, databaseURL: `https://${project}.firebaseio.com` };
  const env = { FIREBASE_PROJECT_ID: project, GCLOUD_PROJECT: project, FIREBASE_CONFIG: JSON.stringify(metadata) };
  const safe = { ...env };
  stripDemoCliConfig(safe);
  assert.equal(safe.FIREBASE_CONFIG, undefined);
  for (const changes of [{ projectId: 'live-project' }, { databaseURL: 'https://live-project.firebaseio.com' }, { credential: 'unexpected' }]) {
    assert.throws(() => stripDemoCliConfig({ ...env, FIREBASE_CONFIG: JSON.stringify({ ...metadata, ...changes }) }));
  }
});

test('integration launcher requires explicit disposable project and emulator before starting tests', () => {
  for (const key of ['FIREBASE_PROJECT_ID', 'FIRESTORE_EMULATOR_HOST']) {
    for (const missing of [undefined, '']) {
      const env = { ...process.env, [key]: missing };
      if (missing === undefined) delete env[key];
      const result = spawnSync(process.execPath, ['scripts/run-tests.cjs', '--emulator'], {
        cwd: require('node:path').resolve(__dirname, '..'), env, encoding: 'utf8',
      });
      assert.notEqual(result.status, 0);
      assert.match(result.stderr, /requires (a disposable demo-reztro-\* project|an explicit loopback FIRESTORE_EMULATOR_HOST)/);
      assert.doesNotMatch(result.stdout, /real SDK|tests [0-9]/);
    }
  }
});


test('test process cannot read packaged or cached ADC credentials or live .env', () => {
  const fs = require('node:fs');
  for (const file of ['firebase-service-account.json', '/never/.config/gcloud/application_default_credentials.json', '.env']) {
    assert.throws(() => fs.readFileSync(file), /credential guard/);
  }
});

test('dependency worker prevents overlap, backs off, logs safe causes and reports recovery', async () => {
  const { createBackgroundTask } = require('../server');
  let clock = 0, calls = 0, reject; const logs = [];
  const task = createBackgroundTask({ name: 'Synthetic worker', interval: 5000, now: () => clock, log: message => logs.push(message),
    run: () => { calls++; return new Promise((resolve, fail) => { reject = fail; }); } });
  const first = task.run(); await Promise.resolve(); await Promise.resolve();
  await task.run(); assert.equal(calls, 1);
  const error = Object.assign(new Error('14 UNAVAILABLE: ECONNREFUSED; sensitive detail must not log'), { code: 14 });
  reject(error); await first;
  assert.match(logs[0], /code=14 connection refused/); assert.doesNotMatch(logs[0], /sensitive detail/);
  await task.run(); assert.equal(calls, 1);
  clock = 5000; const second = task.run(); await Promise.resolve(); await Promise.resolve(); reject(error); await second;
  assert.equal(calls, 2); assert.equal(logs.length, 1);
  let fail = true;
  const recovered = createBackgroundTask({ name: 'Recovery', interval: 5000, now: () => clock, log: message => logs.push(message), run: async () => { if (fail) throw error; } });
  await recovered.run(); fail = false; clock += 5000; await recovered.run();
  assert.match(logs.at(-1), /dependency recovered/);
});
