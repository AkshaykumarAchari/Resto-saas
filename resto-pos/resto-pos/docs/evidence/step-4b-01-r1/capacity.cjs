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
  writeFileSync(join(__dirname, 'capacity-measurement.json'), JSON.stringify(evidence, null, 2) + '\n');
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

});
