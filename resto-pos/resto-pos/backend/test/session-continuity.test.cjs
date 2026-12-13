'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID, randomBytes } = require('node:crypto');
const { io } = require('socket.io-client');
const { loadRuntimeConfig, initializeDatabase } = require('../config/runtime');
const { createSecurity, digest, hashPassword } = require('../security');

test('session continuity fences protected authority across applications', { timeout: 80000 }, async t => {
  const config = loadRuntimeConfig();
  const runtime = initializeDatabase(config);
  const { db } = runtime;
  const app = require('../server').createApplication({ db, config });
  const security = createSecurity({ db, config });
  const rates = ['ip:127.0.0.1', 'platform:ip:127.0.0.1'].map(key => db.collection('authRateLimits').doc(digest(key)));
  const prior = await Promise.all(rates.map(ref => ref.get()));
  const password = randomBytes(24).toString('hex');
  const sockets = [];
  const tenant = randomUUID(), foreign = randomUUID();
  let base;

  async function request(client, path, auth = {}, body) {
    const headers = { Origin: config.origins[0], 'X-Reztro-Client': client, 'Content-Type': 'application/json' };
    if (auth.cookie) headers.Cookie = auth.cookie;
    if (auth.binding) headers['X-Reztro-Binding'] = auth.binding;
    if (auth.csrf) headers['X-Reztro-CSRF'] = auth.csrf;
    if (auth.sitting) headers['X-Reztro-Session'] = auth.sitting;
    const response = await fetch(base + path, {
      method: body === undefined ? 'GET' : 'POST', headers, body: JSON.stringify(body),
    });
    const data = await response.json();
    return { status: response.status, data, cookie: response.headers.getSetCookie()[0]?.split(';')[0],
      binding: data.binding, csrf: data.csrfToken, sitting: data.sessionId };
  }
  async function owner(restaurantId) {
    const id = randomUUID(), login = id + '@example.invalid';
    await db.collection('admins').doc(id).create({ restaurantId, name: 'Continuity fixture', restaurantTimezone: 'UTC' });
    await security.provision({ restaurantId, login, password, role: 'owner', adminId: id,
      reason: 'Disposable continuity review' }, null, true);
    return login;
  }
  async function operator() {
    const login = randomUUID() + '@example.invalid';
    await db.collection('platformUsers').doc(digest(login)).create({
      login, name: 'Continuity operator', role: 'platform_admin', enabled: true, version: 1, passwordHash: await hashPassword(password),
    });
    return login;
  }
  const authPath = client => client === 'platform' ? '/api/platform/auth/' : '/api/auth/';
  const login = (client, name, priorSession) => request(client,
    authPath(client) + (client === 'platform' ? 'login' : 'admin-login'), priorSession, { login: name, password });
  function connection(client, auth) {
    const socket = io(base, { autoConnect: false, forceNew: true, reconnection: false, transports: ['websocket'],
      extraHeaders: { Origin: config.origins[0], Cookie: auth.cookie },
      auth: { client, binding: auth.binding, csrfToken: auth.csrf, ...(auth.sitting ? { sessionId: auth.sitting } : {}) } });
    sockets.push(socket);
    return socket;
  }
  function connect(socket) {
    return new Promise((resolve, reject) => {
      socket.once('connect', resolve);
      socket.once('connect_error', reject);
      socket.connect();
    });
  }
  const denied = result => assert.deepEqual([result.status, result.data.code], [401, 'SESSION_CHANGED']);
  function stale(old, current) { return { ...current, binding: old.binding }; }

  try {
    await new Promise(resolve => app.httpServer.listen(0, '127.0.0.1', resolve));
    base = 'http://127.0.0.1:' + app.httpServer.address().port;
    const a = await owner(tenant), b = await owner(tenant), c = await owner(foreign);
    await t.test('Admin rejects same-tenant, cross-tenant and same-account replacement requests', async () => {
      let previous = await login('admin', a);
      const categories = [tenant, foreign].map(id => db.collection('categories').where('restaurantId', '==', id));
      const categoryRecords = async () => Promise.all(categories.map(async query =>
        (await query.get()).docs.map(doc => [doc.id, doc.data()])));
      const initial = await categoryRecords();
      for (const [name, target] of [[b, tenant], [c, foreign], [c, foreign]]) {
        assert.equal((await request('admin', authPath('admin') + 'session', previous)).data.binding, previous.binding);
        assert.match(previous.binding, /^[a-f0-9]{64}$/);
        const current = await login('admin', name, previous);
        assert.equal(current.status, 200);
        assert.equal(current.data.previousBinding, previous.binding);
        assert.notEqual(current.binding, previous.binding);
        assert.notEqual(current.binding, current.cookie.split('=')[1]);
        assert.notEqual(current.binding, current.csrf);
        const oldRecord = await db.collection('authSessions').doc(digest(previous.cookie.split('=')[1])).get();
        assert.ok(oldRecord.data().revokedAt);
        const path = '/api/admin/profile/' + target;
        const staleContext = stale(previous, current);
        denied(await request('admin', path, staleContext));
        denied(await request('admin', path, { ...current, binding: 'unbound' }));
        denied(await request('admin', '/api/categories/' + target, staleContext, { name: 'Disposable category' }));
        denied(await request('admin', authPath('admin') + 'logout', staleContext, {}));
        await assert.rejects(connect(connection('admin', staleContext)), error => error.data?.code === 'SESSION_CHANGED');
        assert.equal((await request('admin', path, current)).status, 200);
        assert.equal((await request('admin', authPath('admin') + 'session', current)).data.binding, current.binding);
        previous = current;
      }
      assert.deepEqual(await categoryRecords(), initial);
    });

    await t.test('Staff and Kitchen replacements preserve independent application authority and reject reconnects', async () => {
      const staff = await login('staff-dashboard', a);
      const kitchen = await login('kitchen', a);
      for (const [client, previous, unaffectedClient, unaffected] of [
        ['staff-dashboard', staff, 'kitchen', kitchen],
        ['kitchen', kitchen, 'staff-dashboard', null],
      ]) {
        const active = connection(client, previous);
        await connect(active);
        assert.equal((await active.timeout(4000).emitWithAck('join_restaurant', { restaurantId: tenant })).ok, true);
        const seen = [];
        active.on('menu_updated', () => seen.push(true));
        const current = await login(client, c, previous);
        assert.equal(current.status, 200);
        const context = stale(previous, current);
        denied(await request(client, authPath(client) + 'session', context));
        denied(await request(client, '/api/auth/verify-tenant/' + foreign, context));
        denied(await request(client, authPath(client) + 'logout', context, {}));
        if (client === 'staff-dashboard') {
          const table = db.collection('tables').doc();
          await table.create({ restaurantId: foreign, tableName: 'Continuity staff table', qrToken: randomBytes(16).toString('hex') });
          const before = (await table.get()).data();
          denied(await request(client, '/api/sessions/join', context, {
            restaurantId: foreign, tableDocId: table.id, commandId: randomUUID(),
          }));
          assert.deepEqual((await table.get()).data(), before);
          assert.equal((await db.collection('tableSessions').where('tableDocId', '==', table.id).get()).size, 0);
        } else {
          const order = db.collection('orders').doc();
          await order.create({ restaurantId: foreign, status: 'New', items: [{ id: 'meal', name: 'Meal', quantity: 1 }] });
          const before = (await order.get()).data();
          denied(await request(client, '/api/orders/' + order.id + '/preparation', context, {
            operation: 'start', expectedRevision: 0, commandId: randomUUID(),
          }));
          assert.deepEqual((await order.get()).data(), before);
        }
        assert.equal((await request(client, authPath(client) + 'session', current)).status, 200);
        await assert.rejects(connect(connection(client, context)), error => error.data?.code === 'SESSION_CHANGED');
        const replacement = connection(client, current);
        await connect(replacement);
        assert.equal((await replacement.timeout(4000).emitWithAck('join_restaurant', { restaurantId: foreign })).ok, true);
        const delivered = new Promise(resolve => replacement.once('menu_updated', resolve));
        app.io.to('restaurant:' + foreign).emit('menu_updated', { restaurantId: foreign });
        await delivered;
        assert.deepEqual(seen, []);
        if (unaffected) assert.equal((await request(unaffectedClient, authPath(unaffectedClient) + 'session', unaffected)).status, 200);
      }
    });

    await t.test('Company Portal distinguishes administrator replacement and stale logout', async () => {
      const old = await login('platform', await operator());
      const current = await login('platform', await operator(), old);
      const context = stale(old, current);
      denied(await request('platform', '/api/platform/clients', context));
      const clients = db.collection('platformClients');
      const clientRecords = async () => (await clients.get()).docs.map(doc => [doc.id, doc.data()]);
      const before = await clientRecords();
      denied(await request('platform', '/api/platform/clients', context, {
        commandId: randomUUID(), restaurantName: 'Continuity fixture', ownerName: 'Disposable owner',
      }));
      assert.deepEqual(await clientRecords(), before);
      denied(await request('platform', authPath('platform') + 'logout', context, {}));
      assert.equal((await request('platform', '/api/platform/clients', current)).status, 200);
      assert.equal((await request('platform', authPath('platform') + 'session', current)).data.binding, current.binding);
    });

    await t.test('guest enrollment replaces only its sitting binding', async () => {
      const open = async (table, qr, old) => request('guest', '/api/sessions/join', old,
        { restaurantId: tenant, tableDocId: table, qrToken: qr, commandId: randomUUID() });
      const tables = await Promise.all([0, 1].map(async () => {
        const ref = db.collection('tables').doc(), qr = randomBytes(16).toString('hex');
        await ref.create({ restaurantId: tenant, tableName: 'Continuity table', qrToken: qr });
        return [ref.id, qr];
      }));
      const previous = await open(...tables[0]);
      const unaffected = await open(...tables[1]);
      const replacement = await open(...tables[0], previous);
      assert.ok(previous.binding && unaffected.binding && replacement.binding);
      assert.equal(previous.sitting, replacement.sitting);
      assert.notEqual(previous.binding, replacement.binding);
      assert.equal(replacement.data.previousBinding, previous.binding);
      const currentPath = '/api/sessions/' + replacement.sitting;
      const context = stale(previous, replacement);
      denied(await request('guest', currentPath, context));
      const sitting = db.collection('tableSessions').doc(replacement.sitting);
      const before = (await sitting.get()).data();
      denied(await request('guest', currentPath + '/login', context, { name: 'Guest', phone: '0000000000' }));
      assert.deepEqual((await sitting.get()).data(), before);
      denied(await request('guest', authPath('guest') + 'logout', context, {}));
      assert.equal((await request('guest', currentPath, replacement)).status, 200);
      assert.equal((await request('guest', '/api/sessions/' + unaffected.sitting, unaffected)).status, 200);
      await assert.rejects(connect(connection('guest', stale(previous, replacement))), error => error.data?.code === 'SESSION_CHANGED');
      assert.equal((await request('guest', authPath('guest') + 'logout', replacement, {})).status, 200);
      assert.equal((await request('guest', currentPath, replacement)).status, 401);
      assert.equal((await request('guest', '/api/sessions/' + unaffected.sitting, unaffected)).status, 200);
    });
  } finally {
    for (const socket of sockets) socket.disconnect();
    await app.close();
    await Promise.all(rates.map((ref, index) => prior[index].exists ? ref.set(prior[index].data()) : ref.delete()));
    await runtime.close();
  }
});

