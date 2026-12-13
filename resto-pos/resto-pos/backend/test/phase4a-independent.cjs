'use strict';
const { applicationForRole, fixtureApplication } = require('./application-fixture.cjs');

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { randomBytes, randomUUID } = require('node:crypto');
const { assertEmulatorEnvironment } = require('../config/runtime');

const project = 'demo-reztro-test';
const endpoint = '127.0.0.1:8085';

function launch() {
  assert.ok(!process.env.REZTRO_ENV || ['test', 'local'].includes(process.env.REZTRO_ENV));
  assert.ok(!process.env.FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID === project);
  assert.ok(!process.env.FIRESTORE_EMULATOR_HOST || process.env.FIRESTORE_EMULATOR_HOST === endpoint);
  assertEmulatorEnvironment({ ...process.env, FIREBASE_PROJECT_ID: project, FIRESTORE_EMULATOR_HOST: endpoint });
  assert.notEqual(process.env.NODE_TLS_REJECT_UNAUTHORIZED, '0');
  const java = spawnSync('java', ['-version'], { encoding: 'utf8' });
  assert.equal(java.status, 0, 'Java is required for disposable Firestore');
  assert.ok(Number((java.stderr + java.stdout).match(/version "(\d+)/)?.[1]) >= 21, 'Java 21+ is required');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'reztro-independent-emulator-'));
  const config = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../firebase.json'), 'utf8'));
  for (const key of ['rules', 'indexes']) config.firestore[key] = path.resolve(__dirname, '../..', config.firestore[key]);
  config.emulators.firestore = { ...config.emulators.firestore, host: '127.0.0.1', port: 8085 };
  const configPath = path.join(dir, 'firebase.json');
  fs.writeFileSync(configPath, JSON.stringify(config));
  const env = {};
  for (const key of ['PATH', 'HOME', 'TEMP', 'TMPDIR', 'SystemRoot', 'JAVA_HOME']) if (process.env[key]) env[key] = process.env[key];
  Object.assign(env, {
    CI: 'true', FIREBASE_CLI_DISABLE_TELEMETRY: '1', XDG_CONFIG_HOME: dir,
    FIREBASE_EMULATORS_PATH: path.join(os.tmpdir(), 'reztro-firestore-emulators'),
    FIREBASE_PROJECT_ID: project, FIRESTORE_EMULATOR_HOST: endpoint,
    REZTRO_ENV: 'test', NODE_ENV: 'test', METADATA_SERVER_DETECTION: 'none',
    JWT_SECRET: randomBytes(32).toString('hex'), ALLOWED_ORIGINS: 'http://localhost:5173',
  });
  const result = spawnSync(process.execPath, [require.resolve('firebase-tools/lib/bin/firebase'), 'emulators:exec',
    '--only', 'firestore', '--project', project, '--config', configPath, 'node test/phase4a-independent.cjs --guarded'],
  { cwd: path.resolve(__dirname, '..'), env, stdio: 'inherit' });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
}

function runProbes() {
  assert.equal(process.env.FIREBASE_PROJECT_ID, project);
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST, endpoint);
  require('../scripts/emulator-child.cjs').stripDemoCliConfig(process.env);
  require('./network-guard.cjs');
  const test = require('node:test');
  const { io } = require('socket.io-client');
  const { loadRuntimeConfig, initializeDatabase } = require('../config/runtime');
  const { createApplication } = require('../server');
  const { createSecurity, digest } = require('../security');
  const { createResourcePolicy } = require('../security-policy');
  const { createKitchenPreparation } = require('../kitchen-preparation');
  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

  test('Phase 4A independent probes on disposable Firestore', { timeout: 150000 }, async t => {
    const config = loadRuntimeConfig();
    const runtime = initializeDatabase(config);
    const db = runtime.db;
    const security = createSecurity({ db, config });
    const resources = createResourcePolicy({ db });
    const tenant = `audit-${randomUUID()}`;
    const password = randomBytes(24).toString('base64url');
    const sockets = [];
    let app, base, failedOrder, failedGuest, projectionFailures = 0;

    const guardedDb = new Proxy(db, {
      get(target, key) {
        if (key !== 'runTransaction') {
          const member = Reflect.get(target, key);
          return typeof member === 'function' ? member.bind(target) : member;
        }
        return (callback, options) => target.runTransaction(tx => {
          if (!options?.readOnly || !failedOrder) return callback(tx);
          let recipientMatches = !failedGuest;
          return callback(new Proxy(tx, {
            get(transaction, property) {
              if (property !== 'get') {
                const member = Reflect.get(transaction, property);
                return typeof member === 'function' ? member.bind(transaction) : member;
              }
              return async ref => {
                if (ref.path === `guestCapabilities/${failedGuest}`) recipientMatches = true;
                if (recipientMatches && ref.path === `orders/${failedOrder}`) {
                  projectionFailures++;
                  failedOrder = undefined;
                  throw new Error('Independent probe: transient recipient projection read failure');
                }
                return transaction.get(ref);
              };
            },
          }));
        }, options);
      },
    });
    const doc = (collection, id) => db.collection(collection).doc(id);
    const read = async (collection, id) => (await doc(collection, id).get()).data();
    const endpointFor = id => `/api/orders/${id}/preparation`;
    const command = (operation, expectedRevision, fields = {}) => ({ operation, expectedRevision, commandId: randomUUID(), ...fields });
    async function startApp() {
      app = createApplication({ db: guardedDb, config });
      await new Promise(resolve => app.httpServer.listen(0, '127.0.0.1', resolve));
      base = `http://127.0.0.1:${app.httpServer.address().port}`;
    }
    async function call(method, route, body, auth, application = fixtureApplication(auth?.cookie)) {
      const response = await fetch(base + route, {
        method,
        headers: {
          Origin: config.origins[0], 'Content-Type': 'application/json', 'X-Reztro-Client': application,
          ...(auth?.cookie ? { Cookie: auth.cookie, 'X-Reztro-CSRF': auth.csrf } : {}),
          ...(auth?.client === 'guest' || auth?.sid ? { 'X-Reztro-Client': 'guest' } : {}),
          ...(auth?.sid ? { 'X-Reztro-Session': auth.sid } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      return { status: response.status, data: await response.json(), cookie: response.headers.getSetCookie().map(c => c.split(';')[0]).join('; ') };
    }
    async function account(role, actor) {
      const id = randomUUID(), login = `${id}@example.invalid`;
      const owner = role === 'owner';
      await doc(owner ? 'admins' : 'staff', id).set({ restaurantId: tenant, name: role, restaurantTimezone: 'UTC' });
      await security.provision({ login, password, restaurantId: tenant, role,
        [owner ? 'adminId' : 'staffId']: id, reason: 'Independent disposable scope fixture' }, actor, owner);
      const result = await call('POST', '/api/auth/admin-login', { login, password }, undefined, applicationForRole(role));
      assert.equal(result.status, 200);
      return { cookie: result.cookie, csrf: result.data.csrfToken };
    }
    async function order(quantities = [1]) {
      const tableId = randomUUID(), itemId = randomUUID(), qrToken = randomBytes(16).toString('hex');
      const tableNumber = `Table ${tableId.slice(0, 6)}`;
      await doc('tables', tableId).set({ restaurantId: tenant, tableName: tableNumber, qrToken });
      await doc('menuItems', itemId).set({ restaurantId: tenant, name: 'Shared dish name', inStock: true, price: '10.00' });
      const guest = await enroll(tableId, qrToken);
      const placed = await call('POST', '/api/orders', { restaurantId: tenant, sessionId: guest.sid, tableNumber,
        commandId: randomUUID(), items: quantities.map((quantity, index) => ({ id: itemId, quantity, notes: `Line ${index}` })) }, guest);
      assert.equal(placed.status, 201, placed.data.code);
      return { id: placed.data._id, guest, tableId, qrToken, lines: placed.data.items };
    }
    async function enroll(tableId, qrToken) {
      const join = await call('POST', '/api/sessions/join', { restaurantId: tenant, tableDocId: tableId, qrToken, commandId: randomUUID() },
        { client: 'guest' });
      assert.ok([200, 201].includes(join.status), `Guest enrollment returned ${join.status} ${join.data.code ?? ''}`);
      return { cookie: join.cookie, csrf: join.data.csrfToken, sid: join.data.sessionId };
    }
    async function connectGuest(guest) {
      const socket = io(base, { autoConnect: false, forceNew: true, reconnection: false, timeout: 5000, transports: ['websocket'],
        extraHeaders: { Origin: config.origins[0], Cookie: guest.cookie },
        auth: { client: 'guest', sessionId: guest.sid, csrfToken: guest.csrf } });
      sockets.push(socket);
      await new Promise((resolve, reject) => { socket.on('connect', resolve); socket.on('connect_error', reject); socket.connect(); });
      const joined = await socket.timeout(5000).emitWithAck('join_restaurant', { restaurantId: tenant });
      assert.equal(joined.ok, true);
      return socket;
    }

    try {
      await startApp();
      const owner = await account('owner');
      const ownerPrincipal = await security.authenticate(owner.cookie.split('=')[1]);
      const cook = await account('kitchen', ownerPrincipal);
      const peer = await account('kitchen', ownerPrincipal);
      const cookPrincipal = await security.authenticate(cook.cookie.split('=')[1]);
      const send = (id, body, auth = cook) => call('POST', endpointFor(id), body, auth);
      const history = id => call('GET', `/api/orders/history/${tenant}?view=kitchen&orderId=${id}`, undefined, cook);
      const receipt = (id, intent, auth = cook) => call('GET', `${endpointFor(id)}/commands/${intent.commandId}`, undefined, auth);

      await t.test('two principals, paid preparation, exact replay and shared Clear survive a server restart', async () => {
        const ticket = await order([2, 2]);
        const original = await read('orders', ticket.id);
        const start = command('start', 0);
        assert.equal((await send(ticket.id, command('clear', 0))).status, 409);
        assert.equal((await send(ticket.id, start, ticket.guest)).status, 403);
        assert.equal((await send(ticket.id, start)).status, 200);
        assert.equal((await receipt(ticket.id, start, peer)).status, 404);
        assert.equal((await send(ticket.id, { ...start, targetMinutes: 31 })).data.code, 'COMMAND_CONFLICT');
        const lineA = ticket.lines[0].lineId, lineB = ticket.lines[1].lineId;
        assert.notEqual(lineA, lineB);
        const intents = [lineA, lineB].map(lineId => command('advance', 1, { lineId, completedQuantity: 1 }));
        const race = await Promise.all([send(ticket.id, intents[0]), send(ticket.id, intents[1], peer)]);
        assert.deepEqual(race.map(result => result.status).sort(), [200, 409]);
        assert.equal(race.find(result => result.status === 409).data.code, 'PREPARATION_CHANGED');
        const won = race.findIndex(result => result.status === 200);
        const state = await read('orders', ticket.id);
        assert.deepEqual(state.kitchen.progress.map(line => line.completedQuantity), won ? [0, 1] : [1, 0]);
        for (const value of [-1, 1.5, 1001]) {
          assert.equal((await send(ticket.id, command('advance', 2, { lineId: lineA, completedQuantity: value }))).status, 400);
        }
        assert.equal((await send(ticket.id, command('advance', 2, { lineId: won ? lineB : lineA, completedQuantity: 0 }))).status, 409);
        assert.equal((await send(ticket.id, command('ready', 2))).status, 409);
        const [paid, completed] = await Promise.all([
          call('POST', `/api/payments/${tenant}`, { commandId: randomUUID(), sessionId: ticket.guest.sid, orderIds: [ticket.id],
            method: 'Cash', amount: 40, verifiedFullBill: true }, owner),
          send(ticket.id, command('advance', 2, { lineId: lineA, completedQuantity: 2 })),
        ]);
        assert.equal(paid.status, 200, JSON.stringify(paid.data));
        assert.equal(completed.status, 200);
        assert.equal((await history(ticket.id)).data.orders[0].kitchen.active, true);
        assert.equal((await send(ticket.id, command('target', 3, { targetMinutes: 35 }))).status, 200);
        assert.equal((await read('orders', ticket.id)).kitchen.startedAt, state.kitchen.startedAt);
        assert.equal((await send(ticket.id, command('advance', 4, { lineId: lineB, completedQuantity: 2 }), peer)).status, 200);
        assert.equal((await send(ticket.id, command('ready', 5))).status, 200);
        const before = await read('orders', ticket.id);
        const payment = await read('payments', paid.data.paymentId);
        const sitting = await read('tableSessions', ticket.guest.sid);
        const table = await read('tables', ticket.tableId);
        const clear = command('clear', 6);
        const written = await send(ticket.id, clear);
        assert.equal(written.status, 200);
        const stored = await read('orders', ticket.id);
        assert.ok(stored.kitchen.clearedAt);
        assert.deepEqual({ ...stored, kitchen: before.kitchen }, before);
        assert.deepEqual(stored.items, original.items);
        assert.equal(stored.status, 'Paid');
        assert.equal(stored.preparationStatus, 'Ready');
        assert.equal(sitting.status, 'closed');
        await app.close();
        await startApp();
        assert.deepEqual((await receipt(ticket.id, clear)).data, written.data);
        assert.deepEqual((await send(ticket.id, clear)).data, written.data);
        assert.equal((await send(ticket.id, command('clear', 7), peer)).data.changed, false);
        const after = (await history(ticket.id)).data.orders[0].kitchen;
        assert.equal(after.active, false);
        assert.equal(after.status, 'Ready');
        assert.equal(after.clearedAt, stored.kitchen.clearedAt);
        assert.deepEqual(await read('payments', paid.data.paymentId), payment);
        assert.deepEqual(await read('tableSessions', ticket.guest.sid), sitting);
        assert.deepEqual(await read('tables', ticket.tableId), table);
      });

      await t.test('an ambiguous historical Ready ticket can clear without assigning line quantities', async () => {
        const [readyId, preparingId] = [randomUUID(), randomUUID()];
        const historical = { restaurantId: tenant, orderType: 'dine-in', tableNumber: 'Historical',
          receivedAt: '2025-12-03T12:00:00.000Z', totalAmount: 40, readyItemNames: ['Ambiguous meal'],
          items: [{ name: 'Ambiguous meal', quantity: 1 }, { name: 'Ambiguous meal', quantity: 3 }] };
        const ready = { ...historical, status: 'Ready' };
        const preparing = { ...historical, status: 'In-Progress' };
        await Promise.all([doc('orders', readyId).set(ready), doc('orders', preparingId).set(preparing)]);
        assert.equal((await send(preparingId, command('advance', 0, { lineId: `${preparingId}:legacy-0`, completedQuantity: 1 }))).data.code,
          'PREPARATION_REVIEW_REQUIRED');
        assert.deepEqual(await read('orders', preparingId), preparing);
        const clear = command('clear', 0);
        const result = await send(readyId, clear);
        assert.equal(result.status, 200);
        const saved = await read('orders', readyId);
        assert.ok(saved.kitchen.clearedAt);
        assert.deepEqual({ ...saved, kitchen: undefined }, { ...ready, kitchen: undefined });
        assert.equal((await history(readyId)).data.orders[0].kitchen.active, false);
        t.diagnostic(`Historical Clear persisted line quantities ${JSON.stringify(saved.kitchen.progress?.map(line => line.completedQuantity))}`);
        assert.ok(!saved.kitchen.progress?.some(line => line.completedQuantity > 0),
          'Clear must preserve historical Ready without assigning ambiguous item-level quantities');
        assert.deepEqual(saved.kitchen, { revision: 1, clearedAt: saved.kitchen.clearedAt });
        assert.equal((await history(readyId)).data.orders[0].kitchen.requiresReview, true);
      });

      await t.test('Clear preserves a historical paid record with missing quantities and existing preparation fields', async () => {
        const [id, paymentId] = [randomUUID(), randomUUID()];
        const paidAt = '2025-12-03T12:04:00.000Z';
        const historical = { restaurantId: tenant, orderType: 'dine-in', tableNumber: 'Archived',
          status: 'Paid', financialStatus: 'Paid', preparationStatus: 'Ready', paidAt, paymentId,
          items: [{ title: 'Same dish' }, { name: 'Same dish', quantity: 3 }],
          readyItemNames: ['Same dish'], totalAmount: 40, kitchen: { revision: 4, sourceMarker: 'preserve' } };
        const payment = { restaurantId: tenant, paidAt, amount: 40, orderIds: [id] };
        await Promise.all([doc('orders', id).set(historical), doc('payments', paymentId).set(payment)]);
        const before = (await history(id)).data.orders[0].kitchen;
        assert.equal(before.requiresReview, true);
        assert.equal(before.active, false);
        const clear = command('clear', 4);
        const result = await send(id, clear);
        assert.equal(result.status, 200);
        const saved = await read('orders', id);
        assert.ok(saved.kitchen.clearedAt);
        assert.deepEqual(saved, { ...historical, kitchen: { ...historical.kitchen, revision: 5, clearedAt: saved.kitchen.clearedAt } });
        assert.deepEqual(await read('payments', paymentId), payment);
        assert.deepEqual((await send(id, clear)).data, result.data);
        assert.equal((await send(id, command('clear', 4), peer)).data.changed, false);
        assert.deepEqual(await read('orders', id), saved);
        const after = (await history(id)).data.orders[0].kitchen;
        assert.equal(after.status, 'Ready');
        assert.equal(after.readyAt, null);
        assert.equal(after.requiresReview, true);
        assert.equal(after.clearedAt, saved.kitchen.clearedAt);
      });

      await t.test('a transient realtime projection read leaves the durable event eligible for recovery', async () => {
        const ticket = await order();
        assert.equal((await send(ticket.id, command('start', 0))).status, 200);
        const socket = await connectGuest(ticket.guest);
        const deliveries = [];
        socket.on('item_ready', event => deliveries.push(event));
        const disconnected = new Promise(resolve => socket.once('disconnect', resolve));
        failedOrder = ticket.id;
        const done = command('advance', 1, { lineId: ticket.lines[0].lineId, completedQuantity: 1 });
        const response = await send(ticket.id, done);
        assert.equal(response.status, 200);
        const outcome = await Promise.race([disconnected.then(() => 'disconnected'), delay(4000).then(() => 'still connected')]);
        assert.equal(projectionFailures, 1, 'the specific recipient projection read was faulted once');
        assert.equal((await read('orders', ticket.id)).kitchen.progress[0].completedQuantity, 1);
        assert.deepEqual((await receipt(ticket.id, done)).data, response.data);
        const events = await db.collection('kitchenOutbox').where('orderId', '==', ticket.id).get();
        const completion = events.docs.find(d => d.data().operation === 'advance');
        assert.ok(completion);
        await app.close();
        await startApp();
        const recoveredGuest = await connectGuest(ticket.guest);
        recoveredGuest.on('item_ready', event => deliveries.push(event));
        await completion.ref.update({ dueAt: 0 });
        await app.background.kitchenProjectionTask.run();
        const retried = (await completion.ref.get()).data();
        for (let i = 0; i < 20 && retried.attempts > completion.data().attempts && !deliveries.length; i++) await delay(50);
        t.diagnostic(`Recipient ${outcome}; stored outbox sent=${completion.data().sent}; retry attempted=${retried.attempts > completion.data().attempts}; item_ready received=${deliveries.length}`);
        assert.equal(deliveries.filter(event => event.eventId === completion.id).length, 1,
          'A committed completion must remain recoverable when its authorized realtime projection fails');
      });

      await t.test('partial delivery retains offline work through an expired lease and rechecks revoked guests', async () => {
        const ticket = await order();
        const healthy = await enroll(ticket.tableId, ticket.qrToken);
        const offline = await enroll(ticket.tableId, ticket.qrToken);
        const anotherSitting = await order();
        assert.equal((await send(ticket.id, command('start', 0))).status, 200);
        const healthyNotices = [], offlineNotices = [], unrelated = [];
        (await connectGuest(healthy)).on('item_ready', event => healthyNotices.push(event));
        (await connectGuest(anotherSitting.guest)).on('item_ready', event => unrelated.push(event));
        await connectGuest(ticket.guest);
        failedGuest = digest(ticket.guest.cookie.split('=')[1]);
        const capability = doc('guestCapabilities', failedGuest);
        failedOrder = ticket.id;
        const failuresBefore = projectionFailures;
        const intent = command('advance', 1, { lineId: ticket.lines[0].lineId, completedQuantity: 1 });
        const completed = await send(ticket.id, intent);
        assert.equal(completed.status, 200);
        assert.equal(projectionFailures, failuresBefore + 1);
        const events = await db.collection('kitchenOutbox').where('orderId', '==', ticket.id).get();
        const event = events.docs.find(row => row.data().operation === 'advance');
        assert.ok(event);
        for (let i = 0; i < 20 && !healthyNotices.length; i++) await delay(50);
        assert.deepEqual(healthyNotices.map(notice => notice.eventId), [event.id]);
        assert.equal(event.data().sent, false);
        assert.deepEqual(event.data().deliveredGuests, [digest(healthy.cookie.split('=')[1])]);
        assert.equal(event.data().staffDelivered, true);
        assert.deepEqual((await send(ticket.id, intent)).data, completed.data);
        assert.equal((await db.collection('kitchenOutbox').where('orderId', '==', ticket.id).get()).size, events.size);
        await capability.update({ revokedAt: new Date() });
        await event.ref.update({ dueAt: 0, lease: 'expired-lease-fixture', leaseUntil: Date.now() - 1 });
        await app.close();
        await startApp();
        await assert.rejects(connectGuest(ticket.guest));
        (await connectGuest(healthy)).on('item_ready', notice => healthyNotices.push(notice));
        (await connectGuest(offline)).on('item_ready', notice => offlineNotices.push(notice));
        (await connectGuest(anotherSitting.guest)).on('item_ready', notice => unrelated.push(notice));
        const malformed = db.collection('kitchenOutbox').doc();
        await malformed.set({ ...event.data(), completedLine: { lineId: 'missing-line' }, dueAt: 0, leaseUntil: 0 });
        await app.background.kitchenProjectionTask.run();
        for (let i = 0; i < 20 && !offlineNotices.length; i++) await delay(50);
        const recovered = (await event.ref.get()).data();
        assert.equal(recovered.sent, true);
        assert.notEqual(recovered.lease, 'expired-lease-fixture');
        assert.equal(recovered.attempts, event.data().attempts + 1);
        assert.deepEqual(offlineNotices.map(notice => notice.eventId), [event.id]);
        assert.deepEqual(healthyNotices.map(notice => notice.eventId), [event.id]);
        assert.deepEqual(unrelated, []);
        assert.equal((await malformed.get()).data().reconciliationRequired, true);
      });

      await t.test('server timestamps follow committed Ready and Clear ordering across an admitted delayed command', async () => {
        const ticket = await order();
        assert.equal((await send(ticket.id, command('start', 0))).status, 200);
        assert.equal((await send(ticket.id, command('advance', 1, { lineId: ticket.lines[0].lineId, completedQuantity: 1 }))).status, 200);
        let instant = Date.now() + 1000;
        const requestTime = instant;
        let admit, release;
        const admitted = new Promise(resolve => { admit = resolve; });
        const released = new Promise(resolve => { release = resolve; });
        const laggedDb = new Proxy(db, {
          get(target, key) {
            if (key === 'runTransaction') return async (...args) => { admit(); await released; return target.runTransaction(...args); };
            const member = Reflect.get(target, key);
            return typeof member === 'function' ? member.bind(target) : member;
          },
        });
        const lagged = createKitchenPreparation({ db: laggedDb, security, resources, now: () => instant });
        const normal = createKitchenPreparation({ db, security, resources, now: () => instant });
        const clear = lagged.execute(ticket.id, command('clear', 3), cookPrincipal);
        await admitted;
        instant += 1000;
        try { await normal.execute(ticket.id, command('ready', 2), cookPrincipal); }
        finally { release(); }
        await clear;
        const saved = await read('orders', ticket.id);
        t.diagnostic(`Clear request clock ${new Date(requestTime).toISOString()}, Ready ${saved.kitchen.readyAt}, Clear ${saved.kitchen.clearedAt}`);
        assert.ok(Date.parse(saved.kitchen.clearedAt) >= Date.parse(saved.kitchen.readyAt),
          'The server must not record Clear before the Ready transition that made it eligible');
      });

      await t.test('transaction retry resamples the clock and commits one Ready event', async () => {
        const ticket = await order();
        assert.equal((await send(ticket.id, command('start', 0))).status, 200);
        assert.equal((await send(ticket.id, command('advance', 1, { lineId: ticket.lines[0].lineId, completedQuantity: 1 }))).status, 200);
        let instant = Date.now() + 1000;
        let attempts = 0;
        const retryDb = new Proxy(db, {
          get(target, key) {
            if (key === 'runTransaction') return (callback, options) => target.runTransaction(async tx => {
              attempts++;
              const result = await callback(tx);
              if (attempts === 1) {
                instant += 1000;
                throw Object.assign(new Error('Injected transaction abort'), { code: 10 });
              }
              return result;
            }, options);
            const member = Reflect.get(target, key);
            return typeof member === 'function' ? member.bind(target) : member;
          },
        });
        const retried = createKitchenPreparation({ db: retryDb, security, resources, now: () => instant });
        const normal = createKitchenPreparation({ db, security, resources, now: () => instant });
        const ready = command('ready', 2);
        const result = await retried.execute(ticket.id, ready, cookPrincipal);
        const readyAt = new Date(instant).toISOString();
        assert.equal(attempts, 2);
        assert.equal((await read('orders', ticket.id)).kitchen.readyAt, readyAt);
        const events = await db.collection('kitchenOutbox').where('orderId', '==', ticket.id).get();
        assert.deepEqual(events.docs.filter(row => row.data().operation === 'ready').map(row => row.id), [result.eventId]);
        assert.equal((await read('securityAudit', `kitchen-${result.eventId}`)).revision, 3);
        assert.deepEqual(await normal.recover(ticket.id, ready.commandId, cookPrincipal), result.result);
        instant -= 500;
        const clear = command('clear', 3);
        const cleared = await normal.execute(ticket.id, clear, cookPrincipal);
        assert.equal((await read('orders', ticket.id)).kitchen.clearedAt, readyAt);
        assert.deepEqual((await normal.execute(ticket.id, clear, cookPrincipal)).result, cleared.result);
        t.diagnostic(`Ready transaction attempts=${attempts}; one Ready outbox event; rollback Clear held at ${readyAt}`);
      });
    } finally {
      for (const socket of sockets) socket.disconnect();
      await app?.close();
      await runtime.close();
    }
  });
}

if (process.argv[2] === '--guarded') runProbes();
else launch();
