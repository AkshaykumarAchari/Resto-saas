'use strict';
const { applicationForRole, fixtureApplication } = require('./application-fixture.cjs');

const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { randomBytes, randomUUID } = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { assertEmulatorEnvironment } = require('../config/runtime');

const project = 'demo-reztro-test';
const endpoint = '127.0.0.1:8085';

function launch() {
  assert.ok(!process.env.REZTRO_ENV || ['local', 'test'].includes(process.env.REZTRO_ENV));
  assert.ok(!process.env.FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID === project);
  assert.ok(!process.env.FIRESTORE_EMULATOR_HOST || process.env.FIRESTORE_EMULATOR_HOST === endpoint);
  assertEmulatorEnvironment({ ...process.env, FIREBASE_PROJECT_ID: project, FIRESTORE_EMULATOR_HOST: endpoint });
  assert.notEqual(process.env.NODE_TLS_REJECT_UNAUTHORIZED, '0');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'reztro-v2-independent-'));
  const config = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../firebase.json'), 'utf8'));
  for (const key of ['rules', 'indexes']) config.firestore[key] = path.resolve(__dirname, '../..', config.firestore[key]);
  config.emulators.firestore = { ...config.emulators.firestore, host: '127.0.0.1', port: 8085 };
  const configPath = path.join(dir, 'firebase.json');
  fs.writeFileSync(configPath, JSON.stringify(config));
  const env = {};
  for (const key of ['PATH', 'HOME', 'TMPDIR', 'TEMP', 'SystemRoot', 'JAVA_HOME']) {
    if (process.env[key]) env[key] = process.env[key];
  }
  Object.assign(env, {
    CI: 'true', FIREBASE_CLI_DISABLE_TELEMETRY: '1', XDG_CONFIG_HOME: dir,
    FIREBASE_EMULATORS_PATH: path.join(os.tmpdir(), 'reztro-firestore-emulators'),
    FIREBASE_PROJECT_ID: project, FIRESTORE_EMULATOR_HOST: endpoint, METADATA_SERVER_DETECTION: 'none',
    REZTRO_ENV: 'test', NODE_ENV: 'test', JWT_SECRET: randomBytes(32).toString('hex'),
    ALLOWED_ORIGINS: 'http://localhost:5173',
  });
  const child = spawnSync(process.execPath, [require.resolve('firebase-tools/lib/bin/firebase'),
    'emulators:exec', '--only', 'firestore', '--project', project, '--config', configPath,
    'node test/phase4a-reacceptance-v2.cjs --guarded'], { cwd: path.resolve(__dirname, '..'), env, stdio: 'inherit' });
  if (child.error) throw child.error;
  process.exitCode = child.status ?? 1;
}

function runProbes() {
  assert.equal(process.env.FIREBASE_PROJECT_ID, project);
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST, endpoint);
  require('../scripts/emulator-child.cjs').stripDemoCliConfig(process.env);
  require('./network-guard.cjs');
  const test = require('node:test');
  const { setTimeout: delay } = require('node:timers/promises');
  const { io } = require('socket.io-client');
  const { loadRuntimeConfig, initializeDatabase } = require('../config/runtime');
  const { createApplication } = require('../server');
  const { createSecurity, digest } = require('../security');
  const { createResourcePolicy } = require('../security-policy');
  const { createKitchenPreparation } = require('../kitchen-preparation');

  test('Independent V2 recipient and dispatch probes', { timeout: 120000 }, async t => {
    const config = loadRuntimeConfig();
    const runtime = initializeDatabase(config);
    const db = runtime.db;
    const resources = createResourcePolicy({ db });
    const security = createSecurity({ db, config });
    const tenant = `independent-v2-${randomUUID()}`;
    const doc = (collection, id) => db.collection(collection).doc(id);
    const token = auth => auth.cookie.split('=')[1];
    const cap = auth => doc('guestCapabilities', digest(token(auth)));
    const outbox = result => doc('kitchenOutbox', result.eventId);
    const intent = (operation, expectedRevision, fields = {}) => ({ operation, expectedRevision, commandId: randomUUID(), ...fields });
    const sockets = [];
    let app, url, cook, principal;

    async function startApp() {
      for (const socket of sockets.splice(0)) socket.disconnect();
      await app?.close();
      app = createApplication({ db, config });
      await new Promise(resolve => app.httpServer.listen(0, '127.0.0.1', resolve));
      url = `http://127.0.0.1:${app.httpServer.address().port}`;
    }

    async function post(route, body, auth, application = fixtureApplication(auth?.cookie)) {
      const response = await fetch(url + route, {
        method: 'POST',
        headers: { Origin: config.origins[0], 'Content-Type': 'application/json', 'X-Reztro-Client': application,
          ...(auth?.cookie ? { Cookie: auth.cookie, 'X-Reztro-CSRF': auth.csrf } : {}),
          ...(auth?.guest ? { 'X-Reztro-Client': 'guest' } : {}),
          ...(auth?.sid ? { 'X-Reztro-Session': auth.sid } : {}) },
        body: JSON.stringify(body),
      });
      const data = await response.json();
      return { status: response.status, data, cookie: response.headers.getSetCookie().map(x => x.split(';')[0]).join('; '),
        csrf: data.csrfToken, sid: data.sessionId };
    }

    async function account(role, owner) {
      const id = randomUUID();
      const login = `${id}@example.invalid`;
      const password = randomBytes(24).toString('base64url');
      const isOwner = role === 'owner';
      await doc(isOwner ? 'admins' : 'staff', id).set({ restaurantId: tenant, name: role, restaurantTimezone: 'UTC' });
      await security.provision({ login, password, role, restaurantId: tenant, reason: 'Guarded acceptance fixture',
        [isOwner ? 'adminId' : 'staffId']: id }, owner, isOwner);
      const result = await post('/api/auth/admin-login', { login, password }, undefined, applicationForRole(role));
      assert.equal(result.status, 200, result.data.code);
      return result;
    }

    async function enroll(tableDocId, qrToken, status) {
      const guest = await post('/api/sessions/join', { restaurantId: tenant, tableDocId, qrToken, commandId: randomUUID() },
        { guest: true });
      assert.equal(guest.status, status, guest.data.code);
      return { ...guest, guest: true };
    }

    async function ticket() {
      const tableId = randomUUID(), meal = randomUUID(), qrToken = randomBytes(16).toString('hex');
      const tableNumber = `Independent ${tableId.slice(0, 6)}`;
      const table = doc('tables', tableId);
      await Promise.all([
        table.set({ restaurantId: tenant, tableName: tableNumber, qrToken }),
        doc('menuItems', meal).set({ restaurantId: tenant, name: 'Acceptance meal', inStock: true, price: '10.00' }),
      ]);
      const guest = await enroll(tableId, qrToken, 201);
      const order = await post('/api/orders', { restaurantId: tenant, sessionId: guest.sid, tableNumber, commandId: randomUUID(),
        items: [{ id: meal, quantity: 1 }] }, guest);
      assert.equal(order.status, 201, order.data.code);
      const id = order.data._id;
      const started = await post(`/api/orders/${id}/preparation`, intent('start', 0), cook);
      assert.equal(started.status, 200, started.data.code);
      return { id, guest, tableId, qrToken, table, lineId: order.data.items[0].lineId };
    }

    async function connect(guest) {
      const socket = io(url, { autoConnect: false, forceNew: true, reconnection: false, timeout: 5000,
        transports: ['websocket'], extraHeaders: { Origin: config.origins[0], Cookie: guest.cookie },
        auth: { client: 'guest', sessionId: guest.sid, csrfToken: guest.csrf } });
      sockets.push(socket);
      const packets = [];
      socket.on('item_ready', event => packets.push(event.eventId));
      await new Promise((resolve, reject) => { socket.once('connect', resolve); socket.once('connect_error', reject); socket.connect(); });
      assert.equal((await socket.timeout(5000).emitWithAck('join_restaurant', { restaurantId: tenant })).ok, true);
      return { socket, packets };
    }

    function service(now, database = db) { return createKitchenPreparation({ db: database, resources, security, now }); }
    function complete(order, now) {
      return service(now).execute(order.id,
        intent('advance', 1, { lineId: order.lineId, completedQuantity: 1 }), principal);
    }
    async function barrier(...clients) {
      for (const { socket } of clients) {
        assert.equal((await socket.timeout(5000).emitWithAck('join_restaurant', { restaurantId: tenant })).ok, true);
      }
      await delay(50);
    }

    try {
      await startApp();
      const owner = await account('owner');
      cook = await account('kitchen', await security.authenticate(token(owner)));
      principal = await security.authenticate(token(cook));

      await t.test('a forward command clock still includes a guest enrolled during cooking and excludes later enrollment', async t => {
        const order = await ticket();
        const middle = await enroll(order.tableId, order.qrToken, 200);
        const completion = outbox(await complete(order, () => Date.now() + 300000));
        const late = await enroll(order.tableId, order.qrToken, 200);
        const [event, mid, last, startedRows] = await Promise.all([
          completion.get(), cap(middle).get(), cap(late).get(),
          db.collection('kitchenOutbox').where('orderId', '==', order.id).get(),
        ]);
        const started = startedRows.docs.find(row => row.data().operation === 'start');
        assert.ok(started.createTime.valueOf() < mid.createTime.valueOf());
        assert.ok(mid.createTime.valueOf() < event.createTime.valueOf());
        assert.ok(event.createTime.valueOf() < last.createTime.valueOf());
        assert.ok(last.data().createdAt.toMillis() < Date.parse(event.data().createdAt));
        const clients = await Promise.all([order.guest, middle, late].map(connect));
        await app.background.kitchenProjectionTask.run();
        await barrier(...clients);
        assert.deepEqual(clients.map(client => client.packets), [[completion.id], [completion.id], []]);
        assert.equal((await completion.get()).data().sent, true);
        t.diagnostic('Late guest was inside the misleading wall-clock cutoff and outside the Firestore creation cutoff.');
      });

      await t.test('expiry of QR proof on the same still-active sitting retires the old capability', async () => {
        await startApp();
        const order = await ticket();
        const event = outbox(await complete(order));
        await app.background.kitchenProjectionTask.run();
        assert.equal((await event.get()).data().sent, false);
        const qrToken = randomBytes(16).toString('hex');
        // Change only the QR proof in the fixture. Keeping the sitting active tests this check independently.
        await order.table.update({ qrToken });
        const current = await enroll(order.tableId, qrToken, 200);
        assert.equal(current.sid, order.guest.sid);
        assert.equal((await doc('tableSessions', current.sid).get()).data().status, 'active');
        await startApp();
        await assert.rejects(connect(order.guest), error =>
          error.data?.status === 401 && error.data?.code === 'UNAUTHENTICATED');
        const fresh = await connect(current);
        await event.update({ dueAt: 0 });
        await app.background.kitchenProjectionTask.run();
        await barrier(fresh);
        assert.deepEqual(fresh.packets, []);
        assert.equal((await event.get()).data().sent, true);
      });

      await t.test('invalid delivery identifiers enter reconciliation while transient claim reads remain retryable', async () => {
        await startApp();
        const order = await ticket();
        const pending = outbox(await complete(order));
        const corrupt = doc('kitchenOutbox', randomUUID());
        await corrupt.create({ ...(await pending.get()).data(), deliveredGuests: ['invalid/recipient'],
          dueAt: Date.now() + 300000 });
        const failingDb = Object.create(db);
        failingDb.runTransaction = (fn, options) => db.runTransaction(tx => fn({
          get(ref) {
            if (ref.path === `orders/${order.id}`) throw new Error('Fixture claim read interrupted');
            return tx.get(ref);
          },
        }), options);
        await assert.rejects(service(undefined, failingDb).dispatch(pending.id, () => assert.fail('claim failed before emission')),
          /Fixture claim read interrupted/);
        const beforeRetry = (await pending.get()).data();
        assert.equal(beforeRetry.reconciliationRequired, undefined);
        assert.equal(beforeRetry.attempts, 0);
        assert.equal(beforeRetry.sent, false);
        const client = await connect(order.guest);
        await app.background.kitchenProjectionTask.run();
        await barrier(client);
        assert.deepEqual(client.packets, [pending.id]);
        assert.equal((await pending.get()).data().sent, true);
        const review = (await corrupt.get()).data();
        assert.equal(review.sent, false);
        assert.equal(review.reconciliationRequired, true);
        assert.equal(review.attempts, 0);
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
