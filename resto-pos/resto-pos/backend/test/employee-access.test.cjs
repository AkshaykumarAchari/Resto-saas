'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID, randomBytes } = require('node:crypto');
const { io } = require('socket.io-client');
const { initializeDatabase, loadRuntimeConfig } = require('../config/runtime');
const { createSecurity, digest } = require('../security');

test('employee department access over guarded HTTP, Socket.IO and Firestore', { timeout: 120000 }, async t => {
  const config = loadRuntimeConfig();
  const runtime = initializeDatabase(config);
  const db = runtime.db;
  const security = createSecurity({ db, config });
  const app = require('../server').createApplication({ db, config });
  const password = randomBytes(24).toString('base64url');
  const nextPassword = randomBytes(24).toString('base64url');
  const reason = 'Approved synthetic employee access change';
  const tenant = `access-${randomUUID()}`;
  const foreign = `access-${randomUUID()}`;
  const origin = config.origins[0];
  const endpoint = '/api/access/employees';
  const ipRate = db.collection('authRateLimits').doc(digest('ip:127.0.0.1'));
  const priorRate = await ipRate.get();
  let base;

  async function request(path, { application = 'admin', auth, body } = {}) {
    const response = await fetch(base + path, { method: body === undefined ? 'GET' : 'POST', headers: {
      Origin: origin, 'X-Reztro-Client': application, 'Content-Type': 'application/json',
      ...(auth ? { Cookie: auth.cookie, 'X-Reztro-CSRF': auth.body.csrfToken, 'X-Reztro-Binding': auth.body.binding } : {}),
    }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    return { status: response.status, body: await response.json(), cookie: response.headers.get('set-cookie')?.split(';')[0] };
  }
  const login = (profile, application, restaurantId = tenant, secret = password) => request('/api/auth/admin-login', {
    application, body: { login: profile.login, password: secret, restaurantId },
  });
  const roster = auth => request(endpoint, { auth });
  const employee = async (owner, id) => (await roster(owner)).body.employees.find(row => row.id === id);
  const change = (owner, profile, values, account) => request(`${endpoint}/${profile.id}`, {
    auth: owner, body: { reason, version: account?.version, credentialVersion: account?.credentialVersion, ...values },
  });
  async function addOwner(restaurantId, name) {
    const profile = db.collection('admins').doc();
    const loginId = `${profile.id.toLowerCase()}@example.invalid`;
    await profile.create({ name, restaurantId, restaurantName: 'Verified Restaurant' });
    await security.provision({ restaurantId, adminId: profile.id, role: 'owner', login: loginId, password, reason }, null, true);
    return login({ login: loginId }, 'admin', restaurantId);
  }
  async function createProfile(restaurantId, index) {
    const ref = db.collection('staff').doc();
    const data = { restaurantId, name: `Synthetic Employee ${index}`, employeeId: `EMP-${index}`, phone: '0000000000', isActive: true, historicalMarker: ref.id };
    await ref.create(data);
    return { id: ref.id, ref, data, login: `${ref.id.toLowerCase()}@example.invalid` };
  }
  const create = (owner, profile, departments, manageAccess = false) => change(owner, profile, { action: 'create', login: profile.login, password, departments, manageAccess });
  function openSocket(auth, client) {
    const socket = io(base, { transports: ['websocket'], reconnection: false, extraHeaders: { Origin: origin, Cookie: auth.cookie },
      auth: { client, csrfToken: auth.body.csrfToken, binding: auth.body.binding } });
    return new Promise((resolve, reject) => {
      socket.once('connect', () => resolve(socket));
      socket.once('connect_error', error => { socket.disconnect(); reject(error); });
    });
  }

  try {
    await ipRate.delete();
    await new Promise(resolve => app.httpServer.listen(0, '127.0.0.1', resolve));
    base = `http://127.0.0.1:${app.httpServer.address().port}`;
    const owner = await addOwner(tenant, 'Synthetic Owner');
    const otherOwner = await addOwner(foreign, 'Foreign Owner');
    const people = await Promise.all(Array.from({ length: 10 }, (_, index) => createProfile(tenant, index + 1)));
    const [first, second, third, fourth, fifth, sixth] = people;
    const foreignEmployee = await createProfile(foreign, 11);
    let oldKitchen, oldStaff;
    await t.test('ten existing profiles start without authorization and only five selected employees gain Kitchen access', async () => {
      const initial = await roster(owner);
      assert.equal(initial.status, 200);
      assert.equal(initial.body.employees.length, 10);
      assert.ok(initial.body.employees.every(row => !row.account));
      for (const [index, person] of people.entries()) {
        const departments = { ...(index < 5 ? { kitchen: 'kitchen' } : {}), ...(index === 0 ? { 'staff-dashboard': 'waiter' } : {}) };
        assert.equal((await create(owner, person, departments)).status, 200);
      }
      for (const [index, person] of people.entries()) {
        const session = await login(person, 'kitchen');
        assert.equal(session.status, index < 5 ? 200 : 403);
        if (index === 0) oldKitchen = session;
      }
      assert.equal(oldKitchen.body.principal.profile.restaurantName, 'Verified Restaurant');
      assert.equal(oldKitchen.body.principal.profile.employeeId, 'EMP-1');
      assert.equal(oldKitchen.body.principal.profile.phone, first.data.phone);
      assert.equal(oldKitchen.body.principal.capabilities.includes('payment.settle'), false);
      oldStaff = await login(first, 'staff-dashboard');
      assert.equal(oldStaff.status, 200);
      assert.equal(oldStaff.body.principal.role, 'waiter');
      assert.notEqual(oldKitchen.cookie.split('=')[0], oldStaff.cookie.split('=')[0]);
      assert.equal((await login(first, 'staff-dashboard', foreign)).status, 401);
      const noContext = await request('/api/auth/admin-login', { application: 'staff-dashboard', body: { login: first.login, password } });
      assert.equal(noContext.body.code, 'RESTAURANT_REQUIRED');
      assert.equal((await login(first, 'admin')).status, 403);
    });
    await t.test('department removal fences old HTTP and socket authority and leaves other access and history intact', async () => {
      const before = await employee(owner, first.id);
      const socket = await openSocket(oldKitchen, 'kitchen');
      try {
        assert.equal((await change(owner, first, { action: 'departments', departments: { 'staff-dashboard': 'waiter' }, manageAccess: false }, before.account)).status, 200);
        assert.equal((await request('/api/auth/session', { application: 'kitchen', auth: oldKitchen })).status, 401);
        assert.equal((await request('/api/auth/session', { application: 'staff-dashboard', auth: oldStaff })).status, 401);
        assert.equal((await socket.timeout(4000).emitWithAck('join_restaurant', { restaurantId: tenant })).ok, false);
      } finally { socket.disconnect(); }
      await assert.rejects(openSocket(oldKitchen, 'kitchen'));
      assert.equal((await login(first, 'staff-dashboard')).status, 200);
      assert.equal((await login(first, 'kitchen')).status, 403);
      const { account } = await employee(owner, sixth.id);
      assert.equal((await change(owner, sixth, { action: 'departments', departments: { kitchen: 'kitchen' }, manageAccess: false }, account)).status, 200);
      assert.equal((await login(sixth, 'kitchen')).status, 200);
      assert.deepEqual((await first.ref.get()).data(), first.data);
      const history = await request(`${endpoint}/${first.id}/history`, { auth: owner });
      assert.equal(history.status, 200);
      assert.equal(history.body.records[0].event, 'employee_access_departments');
      assert.equal(history.body.records[0].before.departments.kitchen, 'kitchen');
      assert.equal(history.body.records[0].after.departments.kitchen, undefined);
      assert.equal(history.body.records[0].actorId, owner.body.principal.userId);
    });
    await t.test('credential reset, deactivation and reactivation revoke sessions without changing staff history', async () => {
      await ipRate.delete();
      const active = await login(second, 'kitchen');
      const before = await employee(owner, second.id);
      assert.equal((await change(owner, second, { action: 'reset', password: nextPassword }, before.account)).status, 200);
      assert.equal((await request('/api/auth/session', { application: 'kitchen', auth: active })).status, 401);
      assert.equal((await login(second, 'kitchen')).status, 401);
      assert.equal((await login(second, 'kitchen', tenant, nextPassword)).status, 200);
      assert.equal((await change(owner, second, { action: 'deactivate' }, before.account)).body.code, 'VERSION_CONFLICT');
      assert.equal((await change(owner, second, { action: 'deactivate' }, (await employee(owner, second.id)).account)).status, 200);
      assert.equal((await login(second, 'kitchen', tenant, nextPassword)).status, 401);
      assert.equal((await change(owner, second, { action: 'activate' }, (await employee(owner, second.id)).account)).status, 200);
      assert.equal((await login(second, 'kitchen', tenant, nextPassword)).status, 200);
      assert.deepEqual((await second.ref.get()).data(), second.data);
      assert.equal(JSON.stringify((await request(`${endpoint}/${second.id}/history`, { auth: owner })).body).includes(nextPassword), false);
    });
    await t.test('owner-controlled delegation retains tenant and management boundaries', async () => {
      const manager = await employee(owner, third.id);
      const setManager = (row, manageAccess) => change(owner, third, { action: 'departments', departments: { admin: 'manager' }, manageAccess }, row.account);
      assert.equal((await setManager(manager, false)).status, 200);
      assert.equal((await roster(await login(third, 'admin'))).status, 403);
      assert.equal((await setManager(await employee(owner, third.id), true)).status, 200);
      const delegate = await login(third, 'admin');
      assert.equal((await roster(delegate)).status, 200);
      assert.equal((await change(delegate, third, { action: 'deactivate' }, (await employee(owner, third.id)).account)).status, 403);
      assert.equal((await change(delegate, fourth, { action: 'departments', departments: { admin: 'manager' }, manageAccess: true }, (await employee(owner, fourth.id)).account)).status, 403);
      assert.equal((await create(delegate, foreignEmployee, { kitchen: 'kitchen' })).status, 403);
      assert.equal((await change(otherOwner, fifth, { action: 'deactivate' }, (await employee(owner, fifth.id)).account)).status, 403);
      assert.equal((await change(delegate, fifth, { action: 'departments', departments: { kitchen: 'kitchen', 'staff-dashboard': 'cleaner' }, manageAccess: false }, (await employee(owner, fifth.id)).account)).status, 200);
      const cleaner = await login(fifth, 'staff-dashboard');
      assert.equal(cleaner.status, 200);
      assert.equal(cleaner.body.principal.capabilities.includes('order.create'), false);
      assert.equal((await request(`/api/auth/accounts/${owner.body.principal.userId}/disable`, { auth: owner, body: { reason } })).body.code, 'OWNER_PROTECTED');
    });
    await t.test('concurrent provisioning creates one account per existing employee profile', async () => {
      const profile = await createProfile(tenant, 12);
      const left = create(owner, profile, { kitchen: 'kitchen' });
      const right = create(owner, { ...profile, login: `${randomUUID()}@example.invalid` }, { kitchen: 'kitchen' });
      const attempts = await Promise.all([left, right]);
      assert.deepEqual(attempts.map(item => item.status).sort(), [200, 409]);
      assert.equal((await db.collection('memberships').where('staffId', '==', profile.id).get()).size, 1);
      assert.deepEqual((await profile.ref.get()).data(), profile.data);
    });
    await t.test('ambiguous historical links require review while other employees remain manageable', async () => {
      const profile = await createProfile(tenant, 13);
      assert.equal((await create(owner, profile, { kitchen: 'kitchen' })).status, 200);
      const duplicate = db.collection('memberships').doc();
      await duplicate.create({ restaurantId: tenant, staffId: profile.id, userId: randomUUID(), role: 'waiter', enabled: true, version: 1 });
      const row = await employee(owner, profile.id);
      assert.equal(row.requiresReview, true);
      const blocked = await change(owner, profile, { action: 'deactivate' });
      assert.equal(blocked.body.code, 'ACCOUNT_CONFLICT');
      assert.equal((await employee(owner, first.id)).account.active, true);
      assert.equal((await duplicate.get()).exists, true);
      assert.deepEqual((await profile.ref.get()).data(), profile.data);
    });
  } finally {
    await app.close();
    if (priorRate.exists) await ipRate.set(priorRate.data()); else await ipRate.delete();
    await runtime.close();
  }
});
