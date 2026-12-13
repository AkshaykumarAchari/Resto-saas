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
const host = '127.0.0.1:8085';

function launch() {
  assert.ok(!process.env.REZTRO_ENV || ['local', 'test'].includes(process.env.REZTRO_ENV));
  assert.ok(!process.env.FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID === project);
  assert.ok(!process.env.FIRESTORE_EMULATOR_HOST || process.env.FIRESTORE_EMULATOR_HOST === host);
  assertEmulatorEnvironment({ ...process.env, FIREBASE_PROJECT_ID: project, FIRESTORE_EMULATOR_HOST: host });
  assert.notEqual(process.env.NODE_TLS_REJECT_UNAUTHORIZED, '0');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'reztro-4a-reacceptance-'));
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
    FIREBASE_PROJECT_ID: project, FIRESTORE_EMULATOR_HOST: host, METADATA_SERVER_DETECTION: 'none',
    REZTRO_ENV: 'test', NODE_ENV: 'test', JWT_SECRET: randomBytes(32).toString('hex'),
    ALLOWED_ORIGINS: 'http://localhost:5173',
  });
  const run = spawnSync(process.execPath, [require.resolve('firebase-tools/lib/bin/firebase'),
    'emulators:exec', '--only', 'firestore', '--project', project, '--config', configPath,
    'node test/phase4a-reacceptance.cjs --guarded'], { cwd: path.resolve(__dirname, '..'), env, stdio: 'inherit' });
  if (run.error) throw run.error;
  process.exitCode = run.status ?? 1;
}

function runProbes() {
  assert.equal(process.env.FIREBASE_PROJECT_ID, project);
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST, host);
  require('../scripts/emulator-child.cjs').stripDemoCliConfig(process.env);
  require('./network-guard.cjs');
  const test = require('node:test');
  const { setTimeout: delay } = require('node:timers/promises');
  const { io } = require('socket.io-client');
  const { FieldValue } = require('firebase-admin/firestore');
  const { loadRuntimeConfig, initializeDatabase } = require('../config/runtime');
  const { createApplication } = require('../server');
  const { digest, createSecurity } = require('../security');
  const { createResourcePolicy } = require('../security-policy');
  const { createKitchenPreparation } = require('../kitchen-preparation');

  test('Phase 4A independent failure-class probes', { timeout: 120000 }, async t => {
    const config = loadRuntimeConfig();
    const runtime = initializeDatabase(config);
    const db = runtime.db;
    const security = createSecurity({ db, config });
    const resources = createResourcePolicy({ db });
    const tenant = `reaccept-${randomUUID()}`;
    const sockets = [];
    const doc = (collection, id) => db.collection(collection).doc(id);
    const read = async (collection, id) => (await doc(collection, id).get()).data();
    const intent = (operation, expectedRevision, fields = {}) => ({ operation, expectedRevision, commandId: randomUUID(), ...fields });
    const token = auth => auth.cookie.split('=')[1];
    const capability = guest => doc('guestCapabilities', digest(token(guest)));
    const outbox = result => doc('kitchenOutbox', result.eventId);
    const service = now => createKitchenPreparation({ db, security, resources, now });
    let app, base, cook, principal;

    async function restart() {
      for (const socket of sockets.splice(0)) socket.disconnect();
      await app?.close();
      app = createApplication({ db, config });
      await new Promise(resolve => app.httpServer.listen(0, '127.0.0.1', resolve));
      base = `http://127.0.0.1:${app.httpServer.address().port}`;
    }
    async function call(route, body, auth, application = fixtureApplication(auth?.cookie)) {
      const response = await fetch(base + route, {
        method: 'POST',
        headers: { Origin: config.origins[0], 'Content-Type': 'application/json', 'X-Reztro-Client': application,
          ...(auth?.cookie ? { Cookie: auth.cookie, 'X-Reztro-CSRF': auth.csrf } : {}),
          ...(auth?.guest ? { 'X-Reztro-Client': 'guest' } : {}),
          ...(auth?.sid ? { 'X-Reztro-Session': auth.sid } : {}) },
        body: JSON.stringify(body),
      });
      const data = await response.json();
      const cookie = response.headers.getSetCookie().map(value => value.split(';')[0]).join('; ');
      return { status: response.status, data, cookie, csrf: data.csrfToken, sid: data.sessionId };
    }
    async function account(role, owner) {
      const id = randomUUID();
      const login = `${id}@example.invalid`;
      const password = randomBytes(24).toString('base64url');
      const isOwner = role === 'owner';
      await doc(isOwner ? 'admins' : 'staff', id).set({ restaurantId: tenant, name: role, restaurantTimezone: 'UTC' });
      await security.provision({ login, password, role, restaurantId: tenant,
        [isOwner ? 'adminId' : 'staffId']: id, reason: 'Disposable reacceptance fixture' }, owner, isOwner);
      const result = await call('/api/auth/admin-login', { login, password }, undefined, applicationForRole(role));
      assert.equal(result.status, 200, result.data.code);
      return result;
    }
    async function enroll(tableDocId, qrToken) {
      return { ...await call('/api/sessions/join', { restaurantId: tenant, tableDocId, qrToken, commandId: randomUUID() },
        { guest: true }), guest: true };
    }
    async function preparingTicket() {
      const tableDocId = randomUUID(), itemId = randomUUID(), qrToken = randomBytes(16).toString('hex');
      const tableNumber = `Audit ${tableDocId.slice(0, 8)}`;
      await Promise.all([
        doc('tables', tableDocId).set({ restaurantId: tenant, tableName: tableNumber, qrToken }),
        doc('menuItems', itemId).set({ restaurantId: tenant, name: 'Audit dish', inStock: true, price: '10.00' }),
      ]);
      const guest = await enroll(tableDocId, qrToken);
      assert.equal(guest.status, 201, guest.data.code);
      const order = await call('/api/orders', { restaurantId: tenant, sessionId: guest.sid, tableNumber, commandId: randomUUID(),
        items: [{ id: itemId, quantity: 1 }] }, guest);
      assert.equal(order.status, 201, order.data.code);
      const id = order.data._id;
      const start = await call(`/api/orders/${id}/preparation`, intent('start', 0), cook);
      assert.equal(start.status, 200, start.data.code);
      return { id, lineId: order.data.items[0].lineId, guest, tableDocId, qrToken };
    }
    async function itemReadyNotices(guest) {
      const notices = [];
      const socket = io(base, { autoConnect: false, forceNew: true, reconnection: false, timeout: 5000,
        transports: ['websocket'], extraHeaders: { Origin: config.origins[0], Cookie: guest.cookie },
        auth: { client: 'guest', sessionId: guest.sid, csrfToken: guest.csrf } });
      sockets.push(socket);
      socket.on('item_ready', event => notices.push(event.eventId));
      await new Promise((resolve, reject) => { socket.once('connect', resolve); socket.once('connect_error', reject); socket.connect(); });
      assert.equal((await socket.timeout(5000).emitWithAck('join_restaurant', { restaurantId: tenant })).ok, true);
      return notices;
    }
    const finishLine = (ticket, now) => service(now).execute(ticket.id,
      intent('advance', 1, { lineId: ticket.lineId, completedQuantity: 1 }), principal);
    const runWorker = () => app.background.kitchenProjectionTask.run();

    try {
      await restart();
      const owner = await account('owner');
      cook = await account('kitchen', await security.authenticate(token(owner)));
      principal = await security.authenticate(token(cook));

      await t.test('an offline guest does not block unrelated work and expiry retires its own obligation', async t => {
        const held = await preparingTicket();
        const flowing = await preparingTicket();
        const notices = await itemReadyNotices(flowing.guest);
        const pending = outbox(await finishLine(held));
        const independent = outbox(await finishLine(flowing));
        await runWorker();
        assert.equal((await pending.get()).data().sent, false);
        assert.equal((await independent.get()).data().sent, true);
        for (let i = 0; i < 20 && !notices.length; i++) await delay(25);
        assert.deepEqual(notices, [independent.id]);
        await capability(held.guest).update({ expiresAt: new Date(Date.now() - 1000) });
        await pending.update({ dueAt: 0 });
        await restart();
        await assert.rejects(itemReadyNotices(held.guest),
          error => error.data?.status === 401 && error.data?.code === 'UNAUTHENTICATED');
        await runWorker();
        assert.equal((await pending.get()).data().sent, true);
        t.diagnostic('Unrelated event was delivered while the earlier guest was offline; the expired guest could not reconnect.');
      });

      await t.test('a backward clock preserves a legitimately enrolled guest’s delivery obligation', async t => {
        await restart();
        const ticket = await preparingTicket();
        const enrolled = (await capability(ticket.guest).get()).data().createdAt.toMillis();
        const committed = await finishLine(ticket, () => enrolled - 60000);
        const event = outbox(committed);
        const order = await read('orders', ticket.id);
        assert.ok(Date.parse(order.kitchen.progress[0].completedAt) >= Date.parse(order.kitchen.startedAt));
        await runWorker();
        const first = (await event.get()).data();
        await restart();
        const notices = await itemReadyNotices(ticket.guest);
        await event.update({ dueAt: 0 });
        await runWorker();
        const second = (await event.get()).data();
        for (let i = 0; i < 20 && !notices.length; i++) await delay(25);
        t.diagnostic(`Guest enrolled before the action, event clock delta=${Date.parse(first.createdAt) - enrolled}ms; offline sent=${first.sent}; attempts=${first.attempts}->${second.attempts}; delivered=${notices.length}`);
        assert.deepEqual({ sentBeforeReconnect: first.sent, delivered: notices }, { sentBeforeReconnect: false, delivered: [event.id] });
      });

      await t.test('concurrent Clear preserves ambiguous historical evidence and a valid Ready timestamp', async t => {
        const id = randomUUID();
        const readyAt = '2025-12-03T12:04:00.000Z';
        const before = { restaurantId: tenant, orderType: 'dine-in', tableNumber: 'Archived', status: 'Ready',
          items: [{ name: 'Soup' }, { name: 'Soup', quantity: 4 }], readyItemNames: ['Soup'], kitchen: { readyAt, revision: 5 } };
        await doc('orders', id).set(before);
        const reviewer = service(() => Date.parse(readyAt) - 1000);
        const commands = await Promise.all([intent('clear', 5), intent('clear', 5)].map(command => reviewer.execute(id, command, principal)));
        assert.equal(commands.filter(command => command.result.changed).length, 1);
        const stored = await read('orders', id);
        assert.deepEqual(stored, { ...before, kitchen: { ...before.kitchen, revision: 6, clearedAt: readyAt } });
        assert.equal((await db.collection('kitchenOutbox').where('orderId', '==', id).get()).size, 1);
        t.diagnostic('Two command IDs committed one display clear and one outbox event; all original lines and Ready evidence matched.');
      });

      await t.test('malformed persisted recipient-delivery evidence is reconciled', async t => {
        await restart();
        const ticket = await preparingTicket();
        const event = outbox(await finishLine(ticket));
        await event.update({ deliveredGuests: { unexpectedShape: true } });
        await runWorker();
        const first = (await event.get()).data();
        await restart();
        await runWorker();
        const second = (await event.get()).data();
        t.diagnostic(`Malformed recipient evidence after two worker instances: sent=${second.sent}; attempts=${first.attempts}->${second.attempts}; dueAt=${second.dueAt}; review=${second.reconciliationRequired ?? false}`);
        assert.equal(second.reconciliationRequired, true, 'Permanently invalid recipient evidence must leave the active retry queue');
      });

      await t.test('concurrent workers reconcile malformed future schedules and claim legacy work once', async () => {
        const malformedDue = outbox(await finishLine(await preparingTicket()));
        const original = (await malformedDue.get()).data();
        const event = outbox(await finishLine(await preparingTicket()));
        const malformedLease = doc('kitchenOutbox', randomUUID());
        const future = String(Date.now() + 3600000);
        const erase = FieldValue.delete();
        await Promise.all([
          malformedDue.update({ dueAt: future }),
          malformedLease.create({ ...original, leaseUntil: future }),
          event.update({ attempts: erase, dueAt: erase, leaseUntil: erase, createdAt: erase }),
        ]);
        const delivered = [];
        const publish = async row => {
          delivered.push(row.eventId);
          return { staffDelivered: true, deliveredGuests: row.guestIds };
        };
        // Two independent cursors scan the same available rows. Only a transaction claim can publish.
        await Promise.all([service().drain(publish), service().drain(publish)]);
        for (const invalid of [malformedDue, malformedLease]) {
          const row = (await invalid.get()).data();
          assert.equal(row.reconciliationRequired, true);
          assert.equal(row.sent, false);
          assert.equal(row.attempts, 0);
          assert.equal(row.leaseUntil, 0);
          assert.equal(row.dueAt, Number.MAX_SAFE_INTEGER);
          assert.equal(delivered.includes(invalid.id), false);
        }
        assert.equal(delivered.filter(id => id === event.id).length, 1);
        const saved = (await event.get()).data();
        assert.equal(saved.sent, true);
        assert.equal(saved.attempts, 1);
        assert.equal(saved.createdAt, undefined);
      });

      await t.test('Firestore creation times scope delivery to committed guest capabilities', async t => {
        await restart();
        const ticket = await preparingTicket();
        const [result, racing] = await Promise.all([
          finishLine(ticket, () => Date.now() + 60000),
          enroll(ticket.tableDocId, ticket.qrToken),
        ]);
        assert.equal(racing.status, 200);
        const event = outbox(result);
        const late = await enroll(ticket.tableDocId, ticket.qrToken);
        assert.equal(late.status, 200);
        // Updates and missing application timestamps cannot change Firestore document creation order.
        await Promise.all([
          capability(ticket.guest).update({ createdAt: FieldValue.delete() }),
          capability(late).update({ createdAt: new Date(0) }),
          event.update({ createdAt: FieldValue.delete() }),
        ]);
        const [eventSnap, initial, concurrent, last] = await Promise.all([
          event.get(), capability(ticket.guest).get(), capability(racing).get(), capability(late).get(),
        ]);
        assert.ok(initial.createTime.valueOf() < eventSnap.createTime.valueOf());
        assert.ok(last.createTime.valueOf() > eventSnap.createTime.valueOf());
        const racingCommittedFirst = concurrent.createTime.valueOf() < eventSnap.createTime.valueOf();
        const notices = await Promise.all([ticket.guest, racing, late].map(itemReadyNotices));
        await runWorker();
        for (let i = 0; i < 20 && (!notices[0].includes(event.id) ||
          (racingCommittedFirst && !notices[1].includes(event.id))); i++) await delay(25);
        assert.deepEqual(notices.map(events => events.filter(id => id === event.id)),
          [[event.id], racingCommittedFirst ? [event.id] : [], []]);
        assert.equal((await event.get()).data().sent, true);
        t.diagnostic(`Concurrent enrollment committed ${racingCommittedFirst ? 'before' : 'at or after'} the event; only eligible guests received it.`);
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
