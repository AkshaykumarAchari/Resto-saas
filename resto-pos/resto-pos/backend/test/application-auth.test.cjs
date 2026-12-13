'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID, randomBytes } = require('node:crypto');
const { io } = require('socket.io-client');
const { loadRuntimeConfig, initializeDatabase } = require('../config/runtime');
const { createSecurity, digest } = require('../security');

test('explicit login and application-bound sessions share one authority service', { timeout: 80000 }, async t => {
  const config = loadRuntimeConfig(), runtime = initializeDatabase(config), db = runtime.db;
  const security = createSecurity({ db, config });
  // The full regression shares a loopback address between serial suites.
  const loginRate = db.collection('authRateLimits').doc(digest('ip:127.0.0.1'));
  const priorLoginRate = await loginRate.get();
  const app = require('../server').createApplication({ db, config });
  const tenant = randomUUID(), password = randomBytes(24).toString('base64url');
  const sockets = [];
  let url;
  const session = '/api/auth/session', logout = '/api/auth/logout';
  const raw = cookie => cookie.split('=')[1];
  async function request(client, path, auth, body) {
    const res = await fetch(url + path, { method: body === undefined ? 'GET' : 'POST',
      headers: { Origin: config.origins[0], 'Content-Type': 'application/json', 'X-Reztro-Client': client,
        ...(auth ? { Cookie: auth.cookie, 'X-Reztro-CSRF': auth.csrf } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body) });
    const data = await res.json();
    return { status: res.status, data, cookie: res.headers.getSetCookie()[0]?.split(';')[0], csrf: data.csrfToken };
  }
  const login = (client, name, current) => request(client, '/api/auth/admin-login', current, { login: name, password });
  async function provision(role, actor) {
    const id = randomUUID(), name = `${id}@example.invalid`, owner = role === 'owner';
    await db.collection(owner ? 'admins' : 'staff').doc(id).set({ restaurantId: tenant, name: role, restaurantTimezone: 'UTC' });
    await security.provision({ login: name, password, restaurantId: tenant, role,
      [owner ? 'adminId' : 'staffId']: id, reason: 'Disposable application test' }, actor, owner);
    return name;
  }
  async function connect(client, auth) {
    const socket = io(url, { autoConnect: false, reconnection: false, forceNew: true, transports: ['websocket'],
      extraHeaders: { Origin: config.origins[0], Cookie: auth.cookie }, auth: { client, csrfToken: auth.csrf } });
    sockets.push(socket);
    await new Promise((resolve, reject) => {
      socket.once('connect', resolve);
      socket.once('connect_error', reject);
      socket.connect();
    });
    return socket;
  }
  try {
    await new Promise(resolve => app.httpServer.listen(0, '127.0.0.1', resolve));
    url = `http://127.0.0.1:${app.httpServer.address().port}`;
    const owner = await provision('owner');
    const admin = await login('admin', owner);
    assert.equal(admin.status, 200);
    const staffWithAdmin = await request('staff-dashboard', session, admin);
    const kitchenWithAdmin = await request('kitchen', session, admin);
    t.diagnostic(`Admin cookie ${admin.cookie.split('=')[0]}; Staff selector returned ${staffWithAdmin.status}; Kitchen selector returned ${kitchenWithAdmin.status}`);
    assert.equal(staffWithAdmin.status, 401);
    assert.equal(kitchenWithAdmin.status, 401);
    assert.match(admin.cookie, /^reztro_admin=[a-f0-9]{64}$/);
    const principal = await security.authenticate(raw(admin.cookie));
    const waiter = await provision('waiter', principal), cook = await provision('kitchen', principal);
    const staff = await login('staff-dashboard', waiter), kitchen = await login('kitchen', cook);
    assert.equal(staff.status, 200);
    assert.equal(kitchen.status, 200);
    const jar = [admin.cookie, staff.cookie, kitchen.cookie].join('; ');
    await t.test('shared cookie jar selects only the requested issued authority', async () => {
      for (const [client, auth] of [['admin', admin], ['staff-dashboard', staff], ['kitchen', kitchen]]) {
        const result = await request(client, session, { ...auth, cookie: jar });
        assert.equal(result.data.principal.application, client);
        assert.equal(result.data.principal.userId, auth.data.principal.userId);
        assert.equal(result.csrf, auth.csrf);
      }
      assert.equal((await login('admin', waiter)).status, 403);
      assert.equal((await login('staff-dashboard', cook)).status, 403);
      assert.equal((await request('staff-dashboard', session, { ...admin, cookie: `reztro_staff=${raw(admin.cookie)}` })).status, 401);
      assert.equal((await request('admin', session, { ...admin, cookie: `reztro_auth=${raw(admin.cookie)}` })).status, 401);
      assert.equal((await request('spoofed', session, { ...admin, cookie: jar })).status, 400);
      assert.equal((await request('staff', session, { ...staff, cookie: jar })).status, 400);
      assert.equal((await request('staff-dashboard', logout, { cookie: jar, csrf: admin.csrf }, {})).data.code, 'CSRF_REJECTED');
      const old = randomBytes(32).toString('hex');
      const { application, ...legacy } = (await db.collection('authSessions').doc(digest(raw(admin.cookie))).get()).data();
      assert.equal(application, 'admin');
      await db.collection('authSessions').doc(digest(old)).set(legacy);
      assert.equal((await request('admin', session, { cookie: `reztro_admin=${old}` })).status, 401);
      const ownerStaff = await login('staff-dashboard', owner);
      assert.equal((await request('staff-dashboard', `/api/admin/profile/${tenant}`, ownerStaff)).status, 403);
      const table = db.collection('tables').doc(randomUUID());
      const legacyTable = db.collection('tables').doc(randomUUID());
      const qrToken = randomBytes(16).toString('hex');
      await table.set({ restaurantId: tenant, tableName: 'Issued table', qrToken });
      await db.collection('areas').doc(randomUUID()).set({ restaurantId: tenant, name: 'Floor' });
      await legacyTable.set({ restaurantId: tenant, tableName: 'Legacy table', area: 'Floor' });
      const listing = `/api/tables/all/${tenant}`;
      const floorListing = await request('staff-dashboard', listing, ownerStaff);
      assert.equal(floorListing.status, 200);
      assert.equal(floorListing.data.tables.find(row => row.id === table.id).tableName, 'Issued table');
      assert.ok(floorListing.data.tables.every(row => !Object.hasOwn(row, 'qrToken')));
      assert.equal((await legacyTable.get()).data().qrToken, undefined);
      const adminListing = await request('admin', listing, admin);
      assert.equal(adminListing.status, 200);
      assert.equal(adminListing.data.tables.find(row => row.id === table.id).qrToken, qrToken);
      assert.match(adminListing.data.tables.find(row => row.id === legacyTable.id).qrToken, /^[a-f0-9]{32}$/);
      const start = { restaurantId: tenant, tableDocId: table.id, commandId: randomUUID() };
      const ownerKitchen = await login('kitchen', owner);
      assert.equal((await request('kitchen', '/api/sessions/join', ownerKitchen, start)).status, 403);
      assert.equal((await request('staff-dashboard', '/api/sessions/join', ownerStaff, start)).status, 201);
    });
    await t.test('live sockets use their selected application and CSRF', async () => {
      const floor = await connect('staff-dashboard', staff), kitchenSocket = await connect('kitchen', kitchen);
      for (const socket of [floor, kitchenSocket]) {
        assert.equal((await socket.timeout(5000).emitWithAck('join_restaurant', { restaurantId: tenant })).ok, true);
      }
      await assert.rejects(connect('kitchen', staff), error => error.data?.status === 401);
      await assert.rejects(connect('kitchen', { cookie: jar, csrf: staff.csrf }), error => error.data?.code === 'CSRF_REJECTED');
      assert.equal((await floor.timeout(5000).emitWithAck('join_restaurant', { restaurantId: randomUUID() })).status, 403);
    });
    await t.test('concurrent logout and login preserve the replacement and unrelated applications', async () => {
      const ownerKitchen = await login('kitchen', owner);
      const [signedOut, replacement] = await Promise.all([request('admin', logout, admin, {}), login('admin', owner, admin)]);
      assert.ok([200, 401].includes(signedOut.status));
      assert.equal(signedOut.cookie, undefined);
      assert.equal(replacement.status, 200);
      assert.equal((await request('admin', session, admin)).status, 401);
      assert.equal((await request('admin', session, replacement)).status, 200);
      assert.equal((await request('staff-dashboard', session, staff)).status, 200);
      assert.equal((await request('kitchen', session, ownerKitchen)).status, 200);
      assert.equal((await request('admin', '/api/auth/logout-all', replacement, {})).status, 200);
      assert.equal((await request('kitchen', session, ownerKitchen)).status, 401);
      assert.equal((await request('kitchen', session, kitchen)).status, 200);
      await assert.rejects(connect('kitchen', ownerKitchen), error => error.data?.status === 401);
    });
  } finally {
    for (const socket of sockets) socket.disconnect();
    await app.close();
    if (priorLoginRate.exists) await loginRate.set(priorLoginRate.data()); else await loginRate.delete();
    await runtime.close();
  }
});
