'use strict';

const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { writeFileSync } = require('node:fs');
const { createRequire } = require('node:module');
const { join, resolve } = require('node:path');
const { performance } = require('node:perf_hooks');
const { test } = require('node:test');
const backend = resolve(__dirname, '../../../backend');
const requireBackend = createRequire(join(backend, 'package.json'));
const { Timestamp } = requireBackend('firebase-admin/firestore');
const { setup, food, commitRows } = requireBackend('./test/kitchen-paging-fixture.cjs');
const { createKitchenReads } = requireBackend('./kitchen-reads');
const { historyMetadata, historyIndexControl, historyIndexQuery, HISTORY_INDEX_FIELD } = requireBackend('./kitchen-history-index');
const { advanceHistory, inspectHistory, withdrawHistory } = requireBackend('./kitchen-history-migration');
const { createResourcePolicy, projectKitchenOrder } = requireBackend('./security-policy');
const { createApplication } = requireBackend('./server');
const { createTableSessions } = requireBackend('./table-sessions');
const { io } = requireBackend('socket.io-client');

const evidence = {};
function checkpoint(key, result) {
  evidence[key] = result;
  writeFileSync(join(__dirname, 'indexed-measurements.json'), JSON.stringify(evidence, null, 2) + '\n');
}

function indexed(order) {
  return { ...order, [HISTORY_INDEX_FIELD]: historyMetadata(order) };
}

async function enroll(f, name) {
  const tenant = name + '-' + randomUUID();
  const owner = await f.enroll(tenant, 'owner', 'owner-' + name);
  const chef = await f.enroll(tenant, 'kitchen', 'chef-' + name, owner.principal);
  return { tenant, owner, chef };
}

async function migrate(db, tenant, size) {
  let steps = 0;
  for (;;) {
    const next = await advanceHistory(db, tenant, size);
    if (next.phase === 'ready') return { ...next, steps: steps + 1 };
    assert.notEqual(next.phase, 'blocked');
    assert.ok(++steps < 750);
  }
}

function statusCode(status, code) {
  return { status, code };
}

function makeReader(f, options = {}) {
  let authorityReads = 0;
  const client = createKitchenReads({ db: f.db, resources: createResourcePolicy({ db: f.db }),
    project: projectKitchenOrder, secret: f.config.jwtSecret, now: options.now,
    security: { async revalidate(tx, actor) {
      const principal = await f.security.revalidate({ get: async ref => {
        const result = await tx.get(ref);
        authorityReads += result.docs ? Math.max(1, result.size) : 1;
        return result;
      } }, actor);
      return options.assigned ? { ...principal, capabilities: [...principal.capabilities, 'table.assigned'] } : principal;
    } },
  });
  return { client, reads: () => authorityReads };
}

function fixtureRows(count, tenant) {
  const base = Date.UTC(2026, 11, 12, 9);
  return Array.from({ length: count }, (_, i) => {
    const id = tenant + '-' + String(i).padStart(6, '0');
    const time = i % 19 && i % 53 ? base - i % 8 * 3600000 : null;
    const orderType = ['pre-booked', 'online'][i % 10] ?? 'dine-in';
    const status = i % 13 === 0 ? 'New' : i % 17 === 0 ? 'Ready' : 'Completed';
    const nano = i % 11 === 0 ? (i % 5) : 0;
    const row = food(tenant, status, { orderType, orderNumber: id, customerPhone: 'synthetic-redacted' });
    if (time === null) {
      if (i % 19 === 0) delete row.receivedAt;
      else row.receivedAt = 'bad time';
    } else {
      const utc = new Date(time).toISOString();
      row.receivedAt = nano ? utc.slice(0, -4) + String(nano).padStart(9, '0') + 'Z' :
        i % 5 === 0 ? Timestamp.fromMillis(time) : i % 7 === 0 ? utc.slice(0, -1) : utc;
    }
    return { id, row, time, nano };
  });
}

function expected(rows, filter) {
  return rows.filter(({ row }) => filter === 'history' ? row.status !== 'New' :
    filter === 'online' ? ['online', 'pre-booked'].includes(row.orderType) : row.orderType === 'dine-in')
    .sort((a, b) => {
      if (a.time === null || b.time === null) {
        if (a.time !== b.time) return a.time === null ? 1 : -1;
      } else if (a.time !== b.time || a.nano !== b.nano) {
        return b.time - a.time || b.nano - a.nano;
      }
      return a.id.localeCompare(b.id);
    });
}

async function measuredPage(reader, principal, filter, cursor) {
  const started = performance.now();
  const authority = reader.reads();
  const page = await reader.client.readPage('history', principal.restaurantId, principal, { filter, ...(cursor && { cursor }) });
  const elapsed = performance.now() - started;
  assert.equal(page.historySource, 'indexed');
  assert.equal(page.complete, !page.nextCursor);
  assert.ok(page.cost.documentReads <= 45);
  return { page, metrics: { ...page.cost, requests: 1, rows: page.orders.length, authorityDocLookups: reader.reads() - authority,
    bytes: Buffer.byteLength(JSON.stringify(page)), ms: Math.round(elapsed) } };
}

function assertIds(page, wanted) {
  assert.deepEqual(page.orders.map(row => row._id), wanted.map(row => row.id));
}

async function fullIndexedKeys(db, tenant, filter, wanted) {
  const baseQuery = historyIndexQuery(db, tenant, filter).select(HISTORY_INDEX_FIELD + '.sort');
  const expectedIds = wanted.map(row => row.id);
  const started = performance.now();
  let at;
  let cursor;
  let visited = 0;
  let requests = 0;
  let size;
  do {
    const query = (cursor ? baseQuery.startAfter(...cursor) : baseQuery).limit(400);
    const page = await db.runTransaction(tx => tx.get(query), { readOnly: true, ...(at && { readTime: at }) });
    at ??= page.readTime;
    size = page.size;
    assert.deepEqual(page.docs.map(doc => doc.id), expectedIds.slice(visited, visited + size));
    if (size) cursor = [page.docs.at(-1).get(HISTORY_INDEX_FIELD + '.sort'), page.docs.at(-1).id];
    visited += size;
    requests++;
    assert.ok(visited <= expectedIds.length, 'Traversal has no extra matches');
  } while (size === 400);
  assert.equal(visited, expectedIds.length);
  return { rows: visited, requests, documentReads: visited + (size ? 0 : 1), ms: Math.round(performance.now() - started) };
}

async function startApplication(f, db = f.db) {
  const application = createApplication({ db, config: f.config });
  await new Promise(resolve => application.httpServer.listen(0, '127.0.0.1', resolve));
  return { application, url: 'http://127.0.0.1:' + application.httpServer.address().port };
}

function historyPath(tenant, filter, cursor) {
  return '/api/kitchen/' + tenant + '/history?filter=' + filter + (cursor ? '&cursor=' + encodeURIComponent(cursor) : '');
}

test('guarded indexed Kitchen History, migration and capacity', { timeout: 1500000 }, async t => {
  const f = await setup();
  t.after(() => f.close());
  await t.test('bounded migration dry run, repairs, refuses inconsistent coverage, and resumes safely', async () => {
    const { tenant, owner, chef } = await enroll(f, 'migration');
    const rows = fixtureRows(224, tenant);
    await commitRows(f.db, rows.map(({ id, row }) => [id, row]));
    const watched = f.db.collection('orders').doc(rows[0].id);
    const original = (await watched.get()).data();
    const report = await inspectHistory(f.db, tenant, { size: 12 });
    assert.equal(report.scanned, 12);
    assert.equal(report.inconsistent.length, 12);
    assert.deepEqual((await watched.get()).data(), original);
    const cli = (mode, ...args) => spawnSync(process.execPath, ['--require', join(backend, 'test/network-guard.cjs'),
      join(backend, 'scripts/migrate-kitchen-history.cjs'), mode, tenant, ...args], { encoding: 'utf8', env: process.env });
    const dry = cli('dry-run', '9', '1');
    assert.equal(dry.status, 0, dry.stderr);
    assert.equal(JSON.parse(dry.stdout).inconsistent.length, 9);
    const broken = cli('verify', '9', '1');
    assert.equal(broken.status, 1, broken.stderr);
    const compat = (await f.get(historyPath(tenant, 'history'), chef)).body;
    assert.equal(compat.historySource, 'compatibility');
    assert.equal(compat.segment, 'scanning');
    assert.match(compat.nextCursor, /^k1\./);
    const first = await advanceHistory(f.db, tenant, 37);
    assert.equal(first.phase, 'backfill');
    assert.equal(first.scanned, 37);
    assert.equal(first.updated, 37);
    const cliResume = cli('advance', '37', '1');
    assert.equal(cliResume.status, 0, cliResume.stderr);
    assert.equal(JSON.parse(cliResume.stdout).scanned, 74);
    const corrupt = f.db.collection('orders').doc(rows[19].id);
    while ((await advanceHistory(f.db, tenant, 37)).phase === 'backfill') {}
    await corrupt.update({ [HISTORY_INDEX_FIELD]: { sort: '0', views: [] } });
    const blocked = await advanceHistory(f.db, tenant, 37);
    assert.equal(blocked.phase, 'blocked');
    assert.deepEqual(blocked.inconsistent, [corrupt.id]);
    assert.equal((await f.get(historyPath(tenant, 'history'), chef)).body.historySource, 'compatibility');
    await withdrawHistory(f.db, tenant);
    const result = await migrate(f.db, tenant, 37);
    assert.equal(result.scanned, rows.length);
    assert.equal(result.verified, rows.length);
    assert.equal(result.updated, 1);
    assert.deepEqual((await watched.get()).data(), indexed(original));
    const after = await advanceHistory(f.db, tenant, 37);
    assert.equal(after.epoch, result.epoch);
    const compatibility = (await f.get(historyPath(tenant, 'history', compat.nextCursor), chef)).body;
    assert.equal(compatibility.historySource, 'compatibility');
    assert.equal(compatibility.snapshotAt, compat.snapshotAt);
    const indexedPage = (await f.get(historyPath(tenant, 'history'), chef)).body;
    assertIds(indexedPage, expected(rows, 'history').slice(0, 15));
    assert.equal(indexedPage.historySource, 'indexed');
    assert.ok(indexedPage.nextCursor.startsWith('k2.'));
    const admin = (await f.get('/api/orders/history/' + tenant, owner)).body;
    assert.ok(admin.orders.length);
    assert.ok(admin.orders.every(row => !Object.hasOwn(row, HISTORY_INDEX_FIELD)));
    await withdrawHistory(f.db, tenant);
    await f.get(historyPath(tenant, 'history', indexedPage.nextCursor), chef, 409);
    const fallback = (await f.get(historyPath(tenant, 'history'), chef)).body;
    assert.equal(fallback.historySource, 'compatibility');
    checkpoint('migration', { dryRun: JSON.parse(dry.stdout), first, cliResume: JSON.parse(cliResume.stdout),
      blocked, completed: result, repeatEpoch: after.epoch });
  });

  await t.test('indexed cursor honors existing authority, sparse physical scope, expiry and pinned metadata', async () => {
    const { tenant, owner, chef } = await enroll(f, 'scoped-indexed');
    const firstTable = 'table-a-' + tenant;
    const secondTable = 'table-b-' + tenant;
    const sitting = 'sitting-' + tenant;
    const grant = f.db.collection('staffAssignments').doc('grant-' + tenant);
    const date = new Date().toISOString().slice(0,10);
    await Promise.all([
      f.db.collection('tables').doc(firstTable).set({ restaurantId: tenant, tableName: 'Same' }),
      f.db.collection('tables').doc(secondTable).set({ restaurantId: tenant, tableName: 'Same' }),
      f.db.collection('tableSessions').doc(sitting).set({ restaurantId: tenant, tableDocId: firstTable }),
      grant.set({ restaurantId: tenant, staffId: chef.principal.staffId, tableDocId: firstTable, date }),
    ]);
    const fixtures = fixtureRows(115, tenant);
    const wanted = fixtures.filter((_, i) => i % 4 === 0);
    await commitRows(f.db, fixtures.map(({ id, row }, i) => [id, indexed({
      ...row, status: 'Completed', ...(i % 4 ? { tableDocId: secondTable } : { sessionId: sitting }),
    })]));
    await migrate(f.db, tenant, 100);
    let offset = 0;
    const scoped = makeReader(f, { assigned: true, now: () => Date.now() + offset });
    const start = await scoped.client.readPage('history', tenant, chef.principal, {});
    assert.equal(start.historySource, 'indexed');
    assert.ok(start.nextCursor);
    const more = await scoped.client.readPage('history', tenant, chef.principal, { cursor: start.nextCursor });
    const ids = [...start.orders, ...more.orders].map(row => row._id);
    assert.ok(ids.length >= 15);
    assert.ok(ids.every(id => wanted.some(row => row.id === id)));

    const first = (await f.get(historyPath(tenant, 'history'), chef)).body;
    await f.get(historyPath(tenant, 'online', first.nextCursor), chef, 400);
    await f.get(historyPath(tenant, 'history', first.nextCursor), owner, 403);
    await f.get('/api/kitchen/' + tenant + '/active?cursor=' + first.nextCursor, chef, 400);
    const changed = first.nextCursor.slice(0,-3) + (first.nextCursor.endsWith('abc') ? 'xyz' : 'abc');
    await f.get(historyPath(tenant, 'history', changed), chef, 400);
    offset = 46 * 60000;
    await assert.rejects(scoped.client.readPage('history', tenant, chef.principal, { cursor: start.nextCursor }),
      statusCode(409, 'KITCHEN_CURSOR_EXPIRED'));
    offset = 0;
    await grant.update({ tableDocId: secondTable });
    await assert.rejects(scoped.client.readPage('history', tenant, chef.principal, { cursor: start.nextCursor }),
      statusCode(400, 'INVALID_KITCHEN_CURSOR'));
    await f.db.collection('restaurantTenants').doc(tenant).set({ restaurantId: tenant, status: 'active', setupStatus: 'complete',
      entitlementOverrides: { kds: false } });
    await f.db.collection('tenantSubscriptions').doc(tenant).set({ restaurantId: tenant, plan: 'STANDARD',
      subscriptionStatus: 'configured' });
    await f.get(historyPath(tenant, 'history', first.nextCursor), chef, 403);
    await f.db.collection('restaurantTenants').doc(tenant).update({ 'entitlementOverrides.kds': true, status: 'suspended' });
    await f.get(historyPath(tenant, 'history', first.nextCursor), chef, 401);
    await f.db.collection('restaurantTenants').doc(tenant).update({ status: 'active' });
    await chef.ref.update({ revokedAt: Timestamp.now() });
    await f.get(historyPath(tenant, 'history', first.nextCursor), chef, 401);
    checkpoint('authorization', { allowedScopedRows: ids.length, sparseCandidatesMaximumPerRequest: 72 });
  });

  await t.test('History saturation, disconnected client cleanup and real live operations across tenants', async () => {
    const a = await enroll(f, 'load-a');
    const b = await enroll(f, 'load-b');
    a.second = await f.enroll(a.tenant, 'kitchen', 'load-a-secondary', a.owner.principal);
    b.second = await f.enroll(b.tenant, 'kitchen', 'load-b-secondary', b.owner.principal);
    const tableId = 'load-table-' + a.tenant;
    const qrToken = randomUUID();
    const menuId = 'load-dish-' + a.tenant;
    await f.db.collection('tables').doc(tableId).set({ restaurantId: a.tenant, tableName: 'T1', qrToken });
    await f.db.collection('menuItems').doc(menuId).set({ restaurantId: a.tenant, name: 'Load Meal', price: 12, inStock: true });
    const session = await createTableSessions({ db: f.db, security: f.security }).open({
      restaurantId: a.tenant, tableDocId: tableId, qrToken, commandId: randomUUID(),
    });
    const cookie = { set() {}, cookie(name, raw) { this.value = name + '=' + raw; } };
    const guest = await f.security.issueGuest(session.sessionId, qrToken, cookie);
    const guestHeaders = { Origin: f.base, Cookie: cookie.value, 'X-Reztro-Client': 'guest',
      'X-Reztro-Session': session.sessionId, 'X-Reztro-CSRF': guest.csrfToken, 'X-Reztro-Binding': guest.binding };
    for (const { tenant } of [a, b]) {
      const oldRows = fixtureRows(92, tenant);
      await commitRows(f.db, oldRows.map(({ id, row }) => [id, row]));
      await advanceHistory(f.db, tenant, 12);
    }
    const pre = (await f.get(historyPath(a.tenant, 'history'), a.chef)).body;
    assert.equal(pre.historySource, 'compatibility');
    let countReached = 0;
    let blocking = false;
    let release;
    let saturated;
    const reached = new Promise(resolve => { saturated = resolve; });
    const block = new Promise(resolve => { release = resolve; });
    const observed = new Proxy(f.db, {
      get(db, key) {
        if (key !== 'runTransaction') {
          const value = Reflect.get(db, key);
          return typeof value === 'function' ? value.bind(db) : value;
        }
        return (work, options) => db.runTransaction(tx => work(new Proxy(tx, {
          get(transaction, txKey) {
            if (txKey !== 'get') {
              const value = Reflect.get(transaction, txKey);
              return typeof value === 'function' ? value.bind(transaction) : value;
            }
            return async ref => {
              if (blocking && ref.path?.startsWith('platformControl/kitchen-history-v1-load-')) {
                if (++countReached === 4) saturated();
                await block;
              }
              return transaction.get(ref);
            };
          },
        })), options);
      },
    });
    const { application, url } = await startApplication(f, observed);
    const clients = [];
    const seen = (socket, event) => require('node:events').once(socket, event, { signal: AbortSignal.timeout(30000) });
    async function client(headers, sessionId) {
      const socket = io(url, { autoConnect: false, forceNew: true, reconnection: false, timeout: 8000,
        transports: ['websocket'], extraHeaders: { Origin: headers.Origin, Cookie: headers.Cookie },
        auth: { client: headers['X-Reztro-Client'], csrfToken: headers['X-Reztro-CSRF'],
          binding: headers['X-Reztro-Binding'], ...(sessionId && { sessionId }) } });
      clients.push(socket);
      const connected = seen(socket, 'connect');
      socket.connect();
      await connected;
      const joined = await socket.timeout(8000).emitWithAck('join_restaurant', { restaurantId: a.tenant });
      assert.equal(joined.ok, true, JSON.stringify(joined));
      return socket;
    }
    const cancelled = new AbortController();
    let pending = [];
    async function live() {
      const metrics = {};
      async function call(key, path, headers, status, payload) {
        const start = performance.now();
        const response = await fetch(url + path, { headers: { ...headers, 'Content-Type': 'application/json' },
          method: payload ? 'POST' : 'GET', body: payload ? JSON.stringify(payload) : undefined });
        const text = await response.text();
        metrics[key] = Math.round(performance.now() - start);
        assert.equal(response.status, status, text);
        return JSON.parse(text);
      }
      const receipt = seen(clients[0], 'new_order');
      const sent = performance.now();
      const order = await call('order', '/api/orders', guestHeaders, 201, {
        sessionId: session.sessionId, restaurantId: a.tenant, tableNumber: 'T1', commandId: randomUUID(),
        items: [{ id: menuId, quantity: 1 }], name: 'Synthetic guest', phone: '1000000000',
      });
      const received = await receipt;
      metrics.socketOrder = Math.round(performance.now() - sent);
      assert.equal(received[0]._id, order._id);
      assert.equal(order[HISTORY_INDEX_FIELD], undefined);
      const ref = f.db.collection('orders').doc(order._id);
      const initial = (await ref.get()).data();
      assert.deepEqual(initial[HISTORY_INDEX_FIELD], historyMetadata(initial));
      const active = await call('active', '/api/kitchen/' + a.tenant + '/active', a.chef.headers, 200);
      assert.ok(active.orders.some(row => row._id === order._id));
      metrics.activeDocumentReads = active.cost.documentReads;
      const endpoint = '/api/orders/' + order._id + '/preparation';
      const prepare = (operation, expectedRevision, args) => call(operation, endpoint, a.chef.headers, 200,
        { commandId: randomUUID(), operation, expectedRevision, ...args });
      const started = await prepare('start', 0, { targetMinutes: 20 });
      const advanced = await prepare('advance', started.revision, { lineId: initial.items[0].lineId, completedQuantity: 1 });
      const readyEvent = seen(clients[1], 'order_updated');
      const ready = await prepare('ready', advanced.revision);
      const notified = await readyEvent;
      assert.equal(notified[0]._id, order._id);
      assert.equal(notified[0].status, 'Ready');
      const clear = await prepare('clear', ready.revision);
      const replay = await call('receipt', endpoint + '/commands/' + clear.commandId, a.chef.headers, 200);
      assert.equal(replay.revision ?? replay.result?.revision, clear.revision);
      const saved = (await ref.get()).data();
      assert.ok(saved.kitchen.clearedAt);
      assert.deepEqual(saved[HISTORY_INDEX_FIELD], historyMetadata(saved));
      assert.equal(saved.totalAmount, 12);
      return metrics;
    }
    try {
      await client(a.chef.headers);
      await client(guestHeaders, session.sessionId);
      const withoutHistory = await live();
      blocking = true;
      pending = [[a, a.chef, cancelled.signal], [a, a.second], [b, b.chef], [b, b.second]].map(([site, user, signal]) =>
        fetch(url + historyPath(site.tenant, 'history'), { headers: user.headers, signal }).then(response => response.status, error => error.name));
      await Promise.race([reached, require('node:timers/promises').setTimeout(12000, null, { ref: false }).then(() => {
        throw new Error('History workload did not reach the guarded hold');
      })]);
      const denied = await fetch(url + historyPath(a.tenant, 'history'), { headers: a.second.headers });
      assert.equal(denied.status, 429);
      assert.equal(denied.headers.get('Retry-After'), '1');
      assert.equal((await denied.json()).code, 'KITCHEN_HISTORY_BUSY');
      cancelled.abort();
      assert.equal(await pending[0], 'AbortError');
      const stillBusy = await fetch(url + historyPath(a.tenant, 'history'), { headers: a.chef.headers });
      assert.equal(stillBusy.status, 429);
      const underHistory = await live();
      blocking = false;
      release();
      assert.deepEqual(await Promise.all(pending), ['AbortError', 200, 200, 200]);
      let recovered;
      for (let retry = 0; retry < 12; retry++) {
        const response = await fetch(url + historyPath(a.tenant, 'history'), { headers: a.chef.headers });
        recovered = response.status;
        if (recovered === 200) break;
        await require('node:timers/promises').setTimeout(100);
      }
      assert.equal(recovered, 200);
      const migration = await migrate(f.db, a.tenant, 40);
      assert.equal(migration.verified, 94);
      checkpoint('capacity', { tenants: 2, concurrentHistoryRequests: countReached, cancelled: 1, overloadStatus: 429,
        retryStatus: recovered, withoutHistory, underHistory, concurrentWriterVerified: migration.verified });
    } finally {
      blocking = false;
      release();
      await Promise.allSettled(pending);
      for (const socket of clients) socket.disconnect();
      await application.close();
    }
  });

  for (const count of [2400, 10000, 50000]) {
    await t.test('representative ' + count + ' record indexed corpus', { timeout: 850000 }, async () => {
      const { tenant, chef } = await enroll(f, 'scale-' + count);
      await f.db.collection('restaurantTenants').doc(tenant).set({ restaurantId: tenant, status: 'active', setupStatus: 'complete' });
      await f.db.collection('tenantSubscriptions').doc(tenant).set({ restaurantId: tenant, plan: 'STANDARD', subscriptionStatus: 'configured' });
      const fixtures = fixtureRows(count, tenant);
      const start = performance.now();
      await commitRows(f.db, fixtures.map(({ id, row }) => [id, count === 2400 ? row : indexed(row)]));
      const seededMs = Math.round(performance.now() - start);
      checkpoint('scale-' + count, { seeded: count, seededMs });
      const state = await migrate(f.db, tenant, 200);
      assert.equal(state.scanned, count);
      assert.equal(state.verified, count);
      assert.equal(state.updated, count === 2400 ? count : 0);
      const history = expected(fixtures, 'history');
      const reader = makeReader(f);
      const before = process.memoryUsage();
      const first = await measuredPage(reader, chef.principal, 'history');
      assertIds(first.page, history.slice(0, 15));
      const replaced = fixtures.find(({ id }) => id === history[18].id);
      const afterInsert = indexed(food(tenant, 'Completed', { receivedAt: '2026-12-31T15:00:00Z' }));
      const inserted = 'latest-' + tenant;
      const changed = indexed({ ...replaced.row, status: 'New', receivedAt: null });
      await Promise.all([
        f.db.collection('orders').doc(inserted).set(afterInsert),
        f.db.collection('orders').doc(replaced.id).set(changed),
      ]);
      const warm = await measuredPage(reader, chef.principal, 'history', first.page.nextCursor);
      const coldReader = makeReader(f);
      const cold = await measuredPage(coldReader, chef.principal, 'history', first.page.nextCursor);
      assert.deepEqual(warm.page.orders, cold.page.orders);
      assertIds(cold.page, history.slice(15, 30));
      assert.equal(cold.page.snapshotAt, first.page.snapshotAt);
      const fresh = await measuredPage(coldReader, chef.principal, 'history');
      assert.equal(fresh.page.orders[0]._id, inserted);
      const after = process.memoryUsage();
      const app1 = await startApplication(f);
      await app1.application.close();
      const restarted = await startApplication(f);
      let restart;
      try {
        const startRestart = performance.now();
        const response = await fetch(restarted.url + historyPath(tenant, 'history', first.page.nextCursor), { headers: chef.headers });
        const text = await response.text();
        assert.equal(response.status, 200, text);
        const page = JSON.parse(text);
        assert.deepEqual(page.orders, cold.page.orders);
        restart = { ...page.cost, ms: Math.round(performance.now() - startRestart), bytes: Buffer.byteLength(text) };
      } finally { await restarted.application.close(); }
      const currentFixtures = fixtures.map(entry => entry.id === replaced.id ?
        { ...entry, row: changed, time: null, nano: 0 } : entry);
      currentFixtures.push({ id: inserted, row: afterInsert, time: Date.parse(afterInsert.receivedAt), nano: 0 });
      const filtered = {};
      for (const filter of ['dine-in', 'online']) {
        const these = expected(currentFixtures, filter);
        const page = await measuredPage(coldReader, chef.principal, filter);
        assertIds(page.page, these.slice(0, 15));
        const continued = await measuredPage(reader, chef.principal, filter, page.page.nextCursor);
        assertIds(continued.page, these.slice(15, 30));
        filtered[filter] = { first: page.metrics, next: continued.metrics };
      }
      const scale = { seeded: count, seededMs, migration: state, first: first.metrics, warm: warm.metrics, cold: cold.metrics, restart,
        filters: filtered, heapDelta: after.heapUsed - before.heapUsed, rssDelta: after.rss - before.rss, full: {} };
      checkpoint('scale-' + count, scale);
      for (const filter of ['history', 'dine-in', 'online']) {
        const wanted = expected(currentFixtures, filter);
        scale.full[filter] = await fullIndexedKeys(f.db, tenant, filter, wanted);
        checkpoint('scale-' + count, scale);
      }
      // Test actual API transition and exhaustion on a bounded longitudinal walk
      // at the smallest scale, and the exact tail on the two larger corpora.
      if (count === 2400) {
        let cursor = null;
        let known = 0;
        let unknown = 0;
        let calls = 0;
        const ids = [];
        const read = makeReader(f);
        do {
          const page = (await measuredPage(read, chef.principal, 'history', cursor)).page;
          if (page.segment === 'unknown') unknown += page.orders.length;
          else known += page.orders.length;
          ids.push(...page.orders.map(row => row._id));
          cursor = page.nextCursor;
          if (++calls % 12 === 0) await new Promise(resolve => setTimeout(resolve, 1500));
        } while (cursor);
        const currentHistory = expected(currentFixtures, 'history');
        assert.deepEqual(ids, currentHistory.map(row => row.id));
        assert.equal(unknown, currentHistory.filter(row => row.time === null).length);
        scale.apiTraversal = { known, unknown, calls, exhausted: true };
      }
      checkpoint('scale-' + count, scale);
    });
  }
});
