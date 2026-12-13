'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { once } = require('node:events');
const { randomUUID } = require('node:crypto');
const { setTimeout: delay } = require('node:timers/promises');
const { io } = require('socket.io-client');
const { createApplication } = require('../server');
const { initializeDatabase, loadRuntimeConfig } = require('../config/runtime');
const { DISCONNECT_BOUND_MS } = require('../employee-presence');
const { createSecurity, digest } = require('../security');

test('verified presence through actual HTTP, Socket.IO and Firestore', { timeout: 180_000 }, async t => {
  const config = loadRuntimeConfig();
  const runtime = initializeDatabase(config);
  const { db } = runtime;
  const terminal = new Set();
  let app, base;
  let offset = 0;
  let fixedTime;
  const wall = Date.now;
  t.mock.method(Date, 'now', () => fixedTime ?? wall() + offset);
  const security = createSecurity({ db, config });
  const tenant = 'presence-' + randomUUID();
  const otherTenant = 'presence-' + randomUUID();
  const path = '/api/staff-presence/' + tenant;
  const password = randomUUID() + 'A!';
  const nextPassword = randomUUID() + 'B!';
  const reason = 'Disposable presence verification';
  const origin = config.origins[0];
  const ipLimit = db.collection('authRateLimits').doc(digest('ip:127.0.0.1'));
  const originalRate = await ipLimit.get();

  async function start(presenceScope = config.presenceScope) {
    app = createApplication({ db, config: { ...config, presenceScope } });
    await new Promise(resolve => app.httpServer.listen(0, '127.0.0.1', resolve));
    base = 'http://127.0.0.1:' + app.httpServer.address().port;
  }

  async function http(route, auth, body, application = auth?.application || 'admin') {
    const response = await fetch(base + route, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { Origin: origin, 'X-Reztro-Client': application, 'Content-Type': 'application/json',
        ...(auth && { Cookie: auth.cookie, 'X-Reztro-Binding': auth.body.binding, 'X-Reztro-CSRF': auth.body.csrfToken }),
        ...(auth?.body.sessionId && { 'X-Reztro-Session': auth.body.sessionId }) },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
    return { status: response.status, body: await response.json(), application,
      cookie: response.headers.getSetCookie()[0]?.split(';')[0], cache: response.headers.get('Cache-Control') };
  }

  async function signIn(login, application, secret = password, expected = 200, restaurantId = tenant) {
    const session = await http('/api/auth/admin-login', null, { login, password: secret, restaurantId }, application);
    assert.equal(session.status, expected, JSON.stringify(session.body));
    return session;
  }

  async function addOwner(restaurantId) {
    const ref = db.collection('admins').doc();
    const login = ref.id.toLowerCase() + '@example.invalid';
    await ref.create({ restaurantId, name: 'Synthetic Owner', restaurantName: 'Presence', restaurantTimezone: 'UTC' });
    await security.provision({ restaurantId, login, password, role: 'owner', adminId: ref.id, reason }, null, true);
    return { login, auth: await signIn(login, 'admin', password, 200, restaurantId) };
  }

  function command(socket, restaurantId = tenant) {
    return socket.timeout(6000).emitWithAck('join_restaurant', { restaurantId });
  }

  async function connect(auth, join = true) {
    const socket = io(base, {
      autoConnect: false, reconnection: false, forceNew: true, transports: ['websocket'],
      extraHeaders: { Origin: origin, Cookie: auth.cookie },
      auth: { client: auth.application, binding: auth.body.binding, csrfToken: auth.body.csrfToken },
    });
    terminal.add(socket);
    const connection = Promise.race([
      once(socket, 'connect', { signal: AbortSignal.timeout(6000) }),
      once(socket, 'connect_error', { signal: AbortSignal.timeout(6000) }).then(([error]) => { throw error; }),
    ]);
    socket.connect();
    await connection;
    if (join) assert.deepEqual(await command(socket), { ok: true });
    return socket;
  }

  let owner, foreignOwner;
  const profile = db.collection('staff').doc();
  const original = { restaurantId: tenant, name: 'Synthetic Employee', employeeId: 'LEGACY-001', isActive: false, keep: 'original' };
  const employeeLogin = profile.id.toLowerCase() + '@example.invalid';
  const access = '/api/access/employees';
  const resetFixtureQuota = () => Promise.all([
    ipLimit.delete(), db.collection('authRateLimits').doc(digest('login:' + employeeLogin)).delete(),
  ]);

  async function change(values) {
    const { body } = await http(access, owner.auth);
    const account = body.employees.find(employee => employee.id === profile.id).account;
    const result = await http(access + '/' + profile.id, owner.auth, {
      version: account?.version, credentialVersion: account?.credentialVersion, reason, ...values,
    });
    assert.equal(result.status, 200, JSON.stringify(result.body));
  }

  async function presence() {
    const result = await http(path, owner.auth);
    assert.equal(result.status, 200, JSON.stringify(result.body));
    assert.equal(result.cache, 'no-store');
    return result.body;
  }

  const expected = applications => ({ status: 'verified', online: applications.length ? [{ staffId: profile.id, applications }] : [] });
  async function expectPresence(applications, maxMs = 4000) {
    const deadline = wall() + maxMs;
    let snapshot;
    do {
      snapshot = await presence();
      if (JSON.stringify(snapshot) === JSON.stringify(expected(applications))) return;
      await delay(100);
    } while (wall() < deadline);
    assert.deepEqual(snapshot, expected(applications));
  }

  try {
    await ipLimit.delete();
    await start();
    owner = await addOwner(tenant);
    foreignOwner = await addOwner(otherTenant);
    await profile.create(original);
    await change({ action: 'create', login: employeeLogin, password, manageAccess: false,
      departments: { 'staff-dashboard': 'waiter', kitchen: 'kitchen' } });

    await t.test('startup stays unknown and authorized reads are scoped to an Admin tenant', async () => {
      assert.deepEqual(await presence(), { status: 'reconnecting', online: [] });
      offset += DISCONNECT_BOUND_MS;
      await expectPresence([]);
      assert.equal((await http(path)).status, 401);
      assert.equal((await http(path, foreignOwner.auth)).status, 403);
      const staff = await signIn(employeeLogin, 'staff-dashboard');
      const kitchen = await signIn(employeeLogin, 'kitchen');
      assert.equal((await http(path, staff)).status, 403);
      assert.equal((await http(path, kitchen)).status, 403);
      assert.equal((await http(path, null, undefined, 'guest')).status, 401);
      assert.equal((await http(path, null, undefined, 'platform')).status, 400);
      const table = db.collection('tables').doc();
      const qrToken = randomUUID().replaceAll('-', '');
      await table.create({ restaurantId: tenant, tableName: 'Synthetic QR', capacity: 4, qrToken });
      const guest = await http('/api/sessions/join', null, {
        restaurantId: tenant, tableDocId: table.id, qrToken, commandId: randomUUID(),
      }, 'guest');
      assert.equal(guest.status, 201);
      assert.equal((await http(path, guest)).status, 403);
      await expectPresence([]);
      const unjoined = await connect(staff, false);
      assert.equal((await command(unjoined, otherTenant)).status, 403);
      await expectPresence([]);
      unjoined.disconnect();
    });

    await t.test('individual and combined presence deduplicate tabs and preserve another connection', async () => {
      const staff = await signIn(employeeLogin, 'staff-dashboard');
      const kitchen = await signIn(employeeLogin, 'kitchen');
      const one = await connect(staff);
      await expectPresence(['staff-dashboard']);
      const two = await connect(staff);
      const cooking = await connect(kitchen);
      await expectPresence(['staff-dashboard', 'kitchen']);
      one.disconnect();
      await expectPresence(['staff-dashboard', 'kitchen']);
      assert.equal((await http('/api/auth/logout', staff, {})).status, 200);
      const revoked = await command(two);
      assert.equal(revoked.status, 401);
      await expectPresence(['kitchen']);
      assert.equal((await http('/api/auth/logout', kitchen, {})).status, 200);
      assert.equal((await command(cooking)).status, 401);
      await expectPresence([]);
    });

    await t.test('a silent transport times out and can reconnect without a new expiry', async () => {
      const staff = await signIn(employeeLogin, 'staff-dashboard');
      const socket = await connect(staff);
      await expectPresence(['staff-dashboard']);
      const engine = socket.io.engine;
      const send = engine._sendPacket.bind(engine);
      engine._sendPacket = (type, ...args) => { if (type !== 'pong') return send(type, ...args); };
      await once(socket, 'disconnect', { signal: AbortSignal.timeout(DISCONNECT_BOUND_MS + 5000) });
      await expectPresence([]);
      const renewed = await http('/api/auth/session', staff);
      assert.equal(renewed.body.principal.expiresAt, staff.body.principal.expiresAt);
      const replacement = await connect(staff);
      await expectPresence(['staff-dashboard']);
      replacement.disconnect();
      await expectPresence([]);
    });

    await t.test('reset, department removal, disable and logout-all follow existing session authority', async () => {
      await resetFixtureQuota();
      const startSession = async (application, secret) => {
        const auth = await signIn(employeeLogin, application, secret);
        return { auth, socket: await connect(auth) };
      };
      const staff = await startSession('staff-dashboard');
      const kitchen = await startSession('kitchen');
      await expectPresence(['staff-dashboard', 'kitchen']);
      await change({ action: 'reset', password: nextPassword });
      assert.equal((await command(staff.socket)).status, 401);
      assert.equal((await command(kitchen.socket)).status, 401);
      await expectPresence([]);
      const staffAfterReset = await startSession('staff-dashboard', nextPassword);
      const kitchenAfterReset = await startSession('kitchen', nextPassword);
      await change({ action: 'departments', manageAccess: false, departments: { 'staff-dashboard': 'waiter' } });
      assert.equal((await command(kitchenAfterReset.socket)).status, 401);
      assert.equal((await command(staffAfterReset.socket)).status, 401);
      await expectPresence([]);
      await signIn(employeeLogin, 'kitchen', nextPassword, 403);
      const staffAfterGrant = await startSession('staff-dashboard', nextPassword);
      await change({ action: 'deactivate' });
      assert.equal((await command(staffAfterGrant.socket)).status, 401);
      await expectPresence([]);
      await change({ action: 'activate' });
      await change({ action: 'departments', manageAccess: false, departments: { 'staff-dashboard': 'waiter', kitchen: 'kitchen' } });
      const finalStaff = await startSession('staff-dashboard', nextPassword);
      const finalKitchen = await startSession('kitchen', nextPassword);
      await expectPresence(['staff-dashboard', 'kitchen']);
      assert.equal((await http('/api/auth/logout-all', finalStaff.auth, {})).status, 200);
      assert.equal((await command(finalStaff.socket)).status, 401);
      assert.equal((await command(finalKitchen.socket)).status, 401);
      await expectPresence([]);
    });

    await t.test('presence expires at the unmodified four-hour deadline before a socket disconnect', async () => {
      await resetFixtureQuota();
      const staff = await signIn(employeeLogin, 'staff-dashboard', nextPassword);
      const deadline = staff.body.principal.expiresAt;
      assert.ok(deadline - Date.now() > 14_399_000);
      offset += deadline - Date.now() - 60_000;
      owner.auth = await signIn(owner.login, 'admin');
      try {
        fixedTime = deadline - 1;
        const socket = await connect(staff);
        assert.deepEqual(await presence(), expected(['staff-dashboard']));
        fixedTime = deadline;
        assert.equal(socket.connected, true);
        assert.deepEqual(await presence(), expected([]));
        assert.equal((await http('/api/auth/session', staff)).status, 401);
        assert.equal((await command(socket)).status, 401);
      } finally {
        fixedTime = undefined;
        offset = deadline - wall();
      }
    });

    await t.test('restart and unsupported deployment never present an unverified offline result', async () => {
      await resetFixtureQuota();
      const kitchen = await signIn(employeeLogin, 'kitchen', nextPassword);
      await connect(kitchen);
      await expectPresence(['kitchen']);
      await app.close();
      await start();
      assert.deepEqual(await presence(), { status: 'reconnecting', online: [] });
      const stale = await connect(kitchen);
      assert.deepEqual(await presence(), { status: 'reconnecting', online: [] });
      offset += DISCONNECT_BOUND_MS;
      assert.deepEqual(await presence(), { status: 'unavailable', online: [] });
      stale.disconnect();
      await connect(kitchen);
      await expectPresence(['kitchen']);
      await app.close();
      await start('unavailable');
      await connect(kitchen);
      offset += DISCONNECT_BOUND_MS;
      assert.deepEqual(await presence(), { status: 'unavailable', online: [] });
      assert.deepEqual((await profile.get()).data(), original);
    });
  } finally {
    for (const socket of terminal) socket.disconnect();
    await app?.close();
    if (originalRate.exists) await ipLimit.set(originalRate.data()); else await ipLimit.delete();
    await runtime.close();
  }
});
