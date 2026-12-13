'use strict';
const { applicationForRole, fixtureApplication } = require('./application-fixture.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID, randomBytes } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const { io } = require('socket.io-client');
const { loadRuntimeConfig, initializeDatabase } = require('../config/runtime');
const { createSecurity, digest, verifyPassword } = require('../security');
const { entitlements } = require('../platform');

test('platform onboarding uses separate authority and one atomic tenant per approved client', { timeout: 240000 }, async t => {
  const config = loadRuntimeConfig(), runtime = initializeDatabase(config), db = runtime.db;
  const restaurantSecurity = createSecurity({ db, config });
  const platformSecurity = createSecurity({ db, config, realm: 'platform' });
  const suffix = randomUUID(), password = randomBytes(24).toString('base64url'), ownerPassword = randomBytes(24).toString('base64url');
  const platformLogin = `platform-${suffix}@example.invalid`, legacyTenant = `legacy-${suffix}`;
  let application, base, platform, owner, approved, clientId, guest, tableId, qrToken; const sockets = [];
  const ref = (collection, id) => db.collection(collection).doc(id);
  const read = async (collection, id) => (await ref(collection, id).get()).data();
  // Suites run serially but share localhost. Restore only this fixture's added
  // login attempts so later independent suites do not inherit its IP quota.
  const ipRateRef = ref('authRateLimits', digest('ip:127.0.0.1'));
  const initialIpRate = (await ipRateRef.get()).data();
  async function start(database = db) {
    application = require('../server').createApplication({ db: database, config });
    await new Promise(resolve => application.httpServer.listen(0, '127.0.0.1', resolve));
    base = `http://127.0.0.1:${application.httpServer.address().port}`;
  }
  async function call(method, route, body, auth, extra = {}) {
    const response = await fetch(base + route, { method, headers: { Origin: config.origins[0], 'Content-Type': 'application/json', 'X-Reztro-Client': fixtureApplication(auth?.cookie, route),
      ...(auth ? { Cookie: auth.cookie, 'X-Reztro-CSRF': auth.csrf, 'X-Reztro-Client': auth.client || 'admin',
        ...(auth.sid ? { 'X-Reztro-Session': auth.sid } : {}) } : {}), ...extra }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: response.status, body: await response.json(), cookies: response.headers.getSetCookie() };
  }
  const auth = (result, client = 'admin', sid) => ({ cookie: result.cookies.map(c => c.split(';')[0]).join('; '), csrf: result.body.csrfToken, client, sid });
  async function login(login, password, application = 'admin') {
    const result = await call('POST', application === 'platform' ? '/api/platform/auth/login' : '/api/auth/admin-login',
      { login, password }, undefined, { 'X-Reztro-Client': application });
    assert.equal(result.status, 200); return auth(result, application);
  }
  function draft(extra = {}) { return { commandId: randomUUID(), restaurantName: 'Disposable Restaurant', brandName: 'Disposable Brand', ownerName: 'Synthetic Owner',
    ownerEmail: `owner-${randomUUID()}@example.invalid`, ownerPhone: '+1 000 000 0000', country: 'Synthetic Country', state: 'Synthetic State', city: 'Synthetic City', address: 'Synthetic Address', notes: 'Disposable onboarding test',
    subscription: { plan: 'STANDARD', billingCycle: 'monthly', agreedPrice: 100.25, currency: 'INR', startDate: '2026-10-08', renewalDate: '2026-11-08', trialEnd: '2026-10-15' }, ...extra }; }
  const approveBody = () => ({ commandId: randomUUID(), ownerPassword, reason: 'Synthetic onboarding approval' });
  async function createDraft(body = draft()) {
    const result = await call('POST', '/api/platform/clients', body, platform); assert.equal(result.status, 201); return { id: result.body.clientId, body };
  }
  const event = (socket, name) => new Promise((resolve, reject) => {
    const timeout = setTimeout(() => { socket.off(name, done); reject(new Error(`Expected socket ${name}`)); }, 8000);
    function done(value) { clearTimeout(timeout); resolve(value); } socket.once(name, done);
  });
  async function connect(auth, restaurantId) {
    const socket = io(base, { autoConnect: false, reconnection: false, transports: ['websocket'], extraHeaders: { Origin: config.origins[0], Cookie: auth.cookie },
      auth: { client: auth.client, sessionId: auth.sid, csrfToken: auth.csrf } }); sockets.push(socket);
    const connected = event(socket, 'connect'); socket.connect(); await connected;
    const joined = event(socket, 'joined_restaurant'); socket.emit('join_restaurant', { restaurantId }); await joined; return socket;
  }
  try {
    await start();
    await t.test('stdin-only operator bootstrap creates first platform identity; repeated bootstrap fails closed', async () => {
      const input = { login: platformLogin, password, name: 'Synthetic Platform Admin', reason: 'Disposable bootstrap verification' };
      const command = ['--require', path.resolve(__dirname, 'network-guard.cjs'), 'scripts/provision-account.cjs', '--bootstrap-platform', 'test'];
      const first = spawnSync(process.execPath, command, { cwd: path.resolve(__dirname, '..'), env: process.env, input: JSON.stringify(input), encoding: 'utf8', timeout: 20000 });
      assert.equal(first.status, 0, first.stderr); assert.equal(first.stdout.includes(password), false);
      const row = await read('platformUsers', digest(platformLogin)); assert.equal(row.role, 'platform_admin'); assert.equal(row.membershipId, undefined);
      assert.equal(await verifyPassword(password, row.passwordHash), true);
      assert.equal(await read('authUsers', digest(platformLogin)), undefined);
      const again = spawnSync(process.execPath, command, { cwd: path.resolve(__dirname, '..'), env: process.env, input: JSON.stringify(input), encoding: 'utf8', timeout: 20000 });
      assert.notEqual(again.status, 0); assert.deepEqual(await read('platformUsers', digest(platformLogin)), row);
      const args = spawnSync(process.execPath, [...command, '--password', 'not-a-secret'], { cwd: path.resolve(__dirname, '..'), env: process.env, input: '{}', encoding: 'utf8' });
      assert.notEqual(args.status, 0);
    });
    await t.test('platform login/session is server-derived, HttpOnly and separate from restaurant authentication', async () => {
      const result = await call('POST', '/api/platform/auth/login', { login: platformLogin, password, role: 'owner', capabilities: ['admin'] });
      assert.equal(result.status, 200); assert.match(result.cookies[0], /reztro_platform=.*HttpOnly.*SameSite=Strict/);
      assert.equal(result.body.principal.kind, 'platform'); assert.equal(result.body.principal.role, 'platform_admin');
      assert.equal(result.body.restaurantId, undefined); assert.equal(result.body.principal.capabilities.includes('admin'), false);
      platform = auth(result, 'platform');
      assert.equal((await call('GET', '/api/platform/auth/session', undefined, platform)).status, 200);
      assert.equal((await call('POST', '/api/auth/admin-login', { login: platformLogin, password })).status, 401);
      assert.equal((await call('GET', '/api/auth/session', undefined, { ...platform, client: 'staff-dashboard' })).status, 401);
      const forged = { ...platform, cookie: platform.cookie.replace('reztro_platform=', 'reztro_admin='), client: 'admin' };
      assert.equal((await call('GET', '/api/auth/session', undefined, forged)).status, 401);
    });
    const restaurantRoles = {};
    let restaurantActor;
    for (const role of ['owner', 'manager', 'waiter', 'kitchen']) {
      const profileId = randomUUID(), loginName = `${role}-${suffix}@example.invalid`;
      await ref(role === 'owner' ? 'admins' : 'staff', profileId).set({ restaurantId: legacyTenant, name: role, restaurantTimezone: 'UTC' });
      await restaurantSecurity.provision({ login: loginName, password, restaurantId: legacyTenant, role, [role === 'owner' ? 'adminId' : 'staffId']: profileId, reason: 'Synthetic legacy compatibility' }, restaurantActor, role === 'owner');
      restaurantRoles[role] = await login(loginName, password, applicationForRole(role));
      if (role === 'owner') restaurantActor = await restaurantSecurity.authenticate(restaurantRoles.owner.cookie.split('=')[1]);
    }
    await t.test('every platform management route denies restaurant roles, guests and unauthenticated callers', async () => {
      const table = randomUUID(), qr = randomBytes(16).toString('hex');
      await ref('tables', table).set({ restaurantId: legacyTenant, tableName: 'Legacy', area: 'Floor', qrToken: qr });
      const joined = await call('POST', '/api/sessions/join', { restaurantId: legacyTenant, tableDocId: table, qrToken: qr, commandId: randomUUID() }, null, { 'X-Reztro-Client': 'guest' });
      assert.equal(joined.status, 201); const guest = auth(joined, 'guest', joined.body.sessionId);
      const { POLICIES } = require('../security-policy');
      for (const [key, policy] of POLICIES) if (policy.realm === 'platform' && !policy.operation) {
        const [method, template] = key.split(' '), route = template.replace(/:[A-Za-z]+/g, 'untrusted');
        for (const denied of [undefined, ...Object.values(restaurantRoles), guest]) {
          const result = await call(method, route, method === 'GET' ? undefined : {}, denied);
          assert.ok([401, 403].includes(result.status), `${key} denied`);
        }
      }
      assert.equal((await call('POST', '/api/platform/bootstrap', {}, platform)).status, 404);
    });
    await t.test('platform mutations enforce Origin/CSRF and reject privileged/unknown draft fields', async () => {
      assert.equal((await call('POST', '/api/platform/clients', draft(), platform, { 'X-Reztro-CSRF': '' })).status, 403);
      assert.equal((await call('POST', '/api/platform/clients', draft(), platform, { Origin: 'https://foreign.invalid' })).status, 403);
      assert.equal((await call('POST', '/api/platform/auth/login', { login: platformLogin, password }, null, { Origin: '' })).status, 403);
      for (const extra of [{ restaurantId: 'rst_injected' }, { status: 'approved' }, { createdBy: 'forged' }, { role: 'owner' }]) {
        assert.equal((await call('POST', '/api/platform/clients', draft(extra), platform)).status, 400);
      }
    });
    let draftInput;
    await t.test('pending client captures bounded details with no tenant ID; creation retry is durable', async () => {
      draftInput = draft(); const before = (await db.collection('restaurantTenants').get()).size;
      const first = await call('POST', '/api/platform/clients', draftInput, platform); assert.equal(first.status, 201); clientId = first.body.clientId;
      const retry = await call('POST', '/api/platform/clients', draftInput, platform); assert.equal(retry.status, 200); assert.equal(retry.body.clientId, clientId);
      const stored = await read('platformClients', clientId); assert.equal(stored.restaurantId, undefined); assert.equal(stored.status, 'pending');
      assert.equal(stored.ownerLogin, draftInput.ownerEmail); assert.equal(stored.subscription.plan, 'STANDARD'); assert.equal(stored.createdBy, digest(platformLogin));
      assert.equal((await db.collection('restaurantTenants').get()).size, before);
      assert.equal((await call('POST', '/api/platform/clients', { ...draftInput, restaurantName: 'Conflict' }, platform)).status, 409);
    });
    await t.test('different clients with the same restaurant name receive unique permanent aliases concurrently', async () => {
      const drafts = await Promise.all([createDraft(), createDraft()]);
      const responses = await Promise.all(drafts.map(client => call('POST', '/api/platform/clients/' + client.id + '/approve', {
        commandId: randomUUID(), activation: true, reason: 'Concurrent public identifier fixture' }, platform)));
      assert.ok(responses.every(row => row.status >= 200 && row.status < 300));
      const ids = responses.map(row => row.body.restaurantAlias);
      assert.equal(new Set(ids).size, 2);
      for (const row of responses) assert.equal((await read('restaurantAliases', row.body.restaurantAlias)).target, row.body.restaurantId);
    });
    let approvalInput;
    await t.test('twelve concurrent approval retries atomically create exactly one complete tenant and command result', async () => {
      approvalInput = approveBody();
      const responses = await Promise.all(Array.from({ length: 12 }, () => call('POST', `/api/platform/clients/${clientId}/approve`, approvalInput, platform)));
      assert.ok(responses.every(r => [200, 201].includes(r.status)), JSON.stringify(responses.map(r => ({ status: r.status, code: r.body.code }))));
      assert.equal(responses.filter(r => r.status === 201).length, 1); assert.equal(new Set(responses.map(r => r.body.restaurantId)).size, 1);
      approved = responses[0].body; assert.match(approved.restaurantId, /^rst_[a-f0-9]{32}$/);
      const tenant = await read('restaurantTenants', approved.restaurantId), user = await read('authUsers', approved.ownerUserId), membership = await read('memberships', approved.membershipId);
      assert.match(tenant.restaurantAlias, /^[A-Z]{3}-\d{6}$/);
      assert.ok(responses.every(response => response.body.restaurantAlias === tenant.restaurantAlias));
      assert.equal((await read('restaurantAliases', tenant.restaurantAlias)).target, approved.restaurantId);
      assert.equal((await read('restaurantAliasOwners', approved.restaurantId)).alias, tenant.restaurantAlias);
      assert.equal(tenant.setupStatus, 'incomplete'); assert.equal(tenant.status, 'active'); assert.equal(tenant.ownerUserId, approved.ownerUserId);
      assert.equal(user.membershipId, approved.membershipId); assert.equal(await verifyPassword(ownerPassword, user.passwordHash), true);
      assert.equal(membership.restaurantId, approved.restaurantId); assert.equal(membership.role, 'owner');
      assert.equal((await read('admins', membership.adminId)).restaurantId, approved.restaurantId);
      for (const collection of ['restaurantTenants', 'memberships', 'admins', 'tenantSubscriptions']) assert.equal((await db.collection(collection).where('restaurantId', '==', approved.restaurantId).get()).size, 1, collection);
      assert.equal((await db.collection('platformCommands').where('result.restaurantId', '==', approved.restaurantId).get()).size, 1);
      const events = (await db.collection('platformAudit').where('restaurantId', '==', approved.restaurantId).get()).docs.map(d => d.data().event).sort();
      assert.deepEqual(events, ['client_approved', 'owner_created', 'subscription_created', 'tenant_generated']);
    });
    await t.test('same command changed request conflicts; separate commands on one client converge', async () => {
      for (const changed of [{ reason: 'Changed approval reason' }, { ownerPassword: ownerPassword + 'x' }]) {
        assert.equal((await call('POST', `/api/platform/clients/${clientId}/approve`, { ...approvalInput, ...changed }, platform)).status, 409);
      }
      assert.equal((await call('POST', '/api/platform/clients/not-existing/approve', approvalInput, platform)).status, 409);
      const f = await createDraft(); const input = approveBody();
      const outcomes = await Promise.all([input, { ...input, commandId: randomUUID() }].map(body => call('POST', `/api/platform/clients/${f.id}/approve`, body, platform)));
      assert.deepEqual(outcomes.map(o => o.status).sort(), [200, 201]); assert.equal(outcomes[0].body.restaurantId, outcomes[1].body.restaurantId);
      assert.equal((await db.collection('restaurantTenants').where('ownerUserId', '==', digest(f.body.ownerEmail)).get()).size, 1);
    });
    await t.test('lost response and backend factory restart recover original restaurant ID', async () => {
      const fresh = await createDraft(), input = approveBody();
      const response = await fetch(base + `/api/platform/clients/${fresh.id}/approve`, { method: 'POST', headers: {
        Origin: config.origins[0], Cookie: platform.cookie, 'X-Reztro-Client': 'platform', 'X-Reztro-CSRF': platform.csrf, 'Content-Type': 'application/json',
      }, body: JSON.stringify(input) });
      assert.equal(response.status, 201);
      await response.body.cancel(); // Lose the real committed response body, including its generated tenant ID.
      await application.close(); await start();
      const recovered = await call('POST', `/api/platform/clients/${fresh.id}/approve`, input, platform);
      assert.equal(recovered.status, 200); assert.equal(recovered.body.restaurantId, (await read('platformClients', fresh.id)).restaurantId);
      assert.equal((await db.collection('restaurantTenants').where('ownerUserId', '==', digest(fresh.body.ownerEmail)).get()).size, 1);
    });
    await t.test('existing or ambiguous legacy login fails atomically; simultaneous distinct drafts cannot share one owner', async () => {
      const dup = await createDraft(draft({ ownerEmail: draftInput.ownerEmail.toUpperCase() }));
      assert.equal((await call('POST', `/api/platform/clients/${dup.id}/approve`, approveBody(), platform)).body.code, 'ACCOUNT_CONFLICT');
      assert.equal((await read('platformClients', dup.id)).status, 'pending');
      const legacyLogin = `raw-${suffix}@example.invalid`;
      await ref('admins', randomUUID()).set({ restaurantId: legacyTenant, email: legacyLogin.toUpperCase() });
      const legacy = await createDraft(draft({ ownerEmail: legacyLogin }));
      assert.equal((await call('POST', `/api/platform/clients/${legacy.id}/approve`, approveBody(), platform)).body.code, 'ACCOUNT_CONFLICT');
      assert.equal(await read('authUsers', digest(legacyLogin)), undefined);
      const email = `racing-${suffix}@example.invalid`, a = await createDraft(draft({ ownerEmail: email })), b = await createDraft(draft({ ownerEmail: email }));
      const result = await Promise.all([a, b].map(f => call('POST', `/api/platform/clients/${f.id}/approve`, approveBody(), platform)));
      assert.deepEqual(result.map(r => r.status).sort(), [201, 409]);
      assert.equal((await db.collection('memberships').where('userId', '==', digest(email)).get()).size, 1);
    });
    await t.test('owner login derives generated tenant and safe incomplete setup; rename never replaces identity', async () => {
      owner = await login(draftInput.ownerEmail, ownerPassword);
      const session = await call('GET', '/api/auth/session', undefined, owner);
      assert.equal(session.body.principal.restaurantId, approved.restaurantId); assert.equal(session.body.principal.setupStatus, 'incomplete');
      assert.equal((await call('PUT', `/api/admin/profile/${approved.restaurantId}`, { restaurantName: 'Renamed Synthetic Restaurant', restaurantTimezone: 'UTC' }, owner)).status, 200);
      const tenant = await read('restaurantTenants', approved.restaurantId); assert.equal(tenant.restaurantName, 'Renamed Synthetic Restaurant'); assert.equal(tenant.restaurantId, approved.restaurantId);
      assert.equal((await call('PUT', `/api/admin/profile/${approved.restaurantId}`, { restaurantId: legacyTenant }, owner)).status, 403);
      assert.equal((await call('PUT', `/api/admin/profile/${approved.restaurantId}`, { setupStatus: 'complete' }, owner)).status, 400);
      assert.equal((await read('restaurantTenants', approved.restaurantId)).setupStatus, 'incomplete');
      assert.equal((await call('POST', '/api/auth/admin-login', { login: draftInput.ownerEmail, password: ownerPassword, restaurantId: legacyTenant })).status, 401);
    });
    await t.test('employee profile and login membership inherit authenticated tenant; foreign injection is denied', async () => {
      const result = await call('POST', `/api/staff/${approved.restaurantId}`, { name: 'New employee', role: 'Waiter' }, owner);
      assert.equal(result.status, 201); assert.equal(result.body.staff.restaurantId, approved.restaurantId);
      const staffId = result.body.staff.id;
      const account = await call('POST', '/api/auth/accounts', { login: `employee-${suffix}@example.invalid`, password, role: 'waiter', staffId, reason: 'Synthetic staff onboarding' }, owner);
      assert.equal(account.status, 201); const employee = await login(`employee-${suffix}@example.invalid`, password, 'staff-dashboard');
      assert.equal((await call('GET', '/api/auth/session', undefined, employee)).body.principal.restaurantId, approved.restaurantId);
      const before = (await db.collection('staff').where('restaurantId', '==', legacyTenant).get()).size;
      for (const [route, body] of [[`/api/staff/${approved.restaurantId}`, { name: 'forged', restaurantId: legacyTenant }], [`/api/staff/${legacyTenant}`, { name: 'forged' }]]) {
        assert.equal((await call('POST', route, body, owner)).status, 403);
      }
      assert.equal((await call('POST', `/api/staff/${legacyTenant}`, { name: 'manager cannot exceed existing capabilities' }, restaurantRoles.manager)).status, 403);
      assert.equal((await db.collection('staff').where('restaurantId', '==', legacyTenant).get()).size, before);
    });
    await t.test('subscription metadata, trial intent and centralized plans never enable deferred features or write POS revenue', async () => {
      const sub = await read('tenantSubscriptions', approved.restaurantId); assert.equal(sub.agreedPrice, 100.25); assert.equal(sub.subscriptionStatus, 'configured');
      assert.equal(sub.trialEnd, '2026-10-15'); assert.equal(sub.currency, 'INR');
      const result = await call('GET', '/api/platform/plans', undefined, platform); assert.equal(result.status, 200);
      assert.deepEqual(Object.keys(result.body.plans), ['STANDARD', 'PREMIUM', 'ELITE']);
      for (const plan of Object.keys(result.body.plans)) {
        const values = entitlements(plan, { inventory: true, promotions: true, multiOutlet: true, aiAnalytics: true });
        assert.equal(values.qrOrdering.enabled, true); assert.equal(values.kds.enabled, true);
        for (const key of ['inventory', 'promotions', 'multiOutlet', 'aiAnalytics']) { assert.equal(values[key].entitled, true); assert.equal(values[key].enabled, false); }
      }
      for (const collection of ['payments', 'orders', 'billingConfig', 'inventoryLogs']) assert.equal((await db.collection(collection).where('restaurantId', '==', approved.restaurantId).get()).size, 0);
      assert.equal((await call('GET', `/api/platform/tenants/${approved.restaurantId}`, undefined, platform)).status, 200);
      assert.equal((await call('GET', `/api/inventory/${approved.restaurantId}`, undefined, owner)).body.code, 'FEATURE_DISABLED');
    });
    await t.test('invalid plan/cycle/price/dates and oversized fields fail without creating drafts', async () => {
      for (const change of [{ plan: 'UNKNOWN' }, { billingCycle: 'daily' }, { agreedPrice: -1 }, { agreedPrice: '1.001' }, { currency: 'xx' }, { startDate: '2026-02-30' }, { renewalDate: '2026-01-01' }, { trialEnd: '2027-01-01' }]) {
        const input = draft(); input.subscription = { ...input.subscription, ...change };
        assert.equal((await call('POST', '/api/platform/clients', input, platform)).status, 400);
      }
      assert.equal((await call('POST', '/api/platform/clients', draft({ notes: 'x'.repeat(1001) }), platform)).status, 400);
    });
    await t.test('suspension denies current/login/guest/socket authority and preserves orders, staff and session history', async () => {
      tableId = randomUUID(); qrToken = randomBytes(16).toString('hex');
      await ref('tables', tableId).set({ restaurantId: approved.restaurantId, tableName: 'T1', qrToken, area: 'Floor' });
      const joined = await call('POST', '/api/sessions/join', { restaurantId: approved.restaurantId, tableDocId: tableId, qrToken, commandId: randomUUID() }, null, { 'X-Reztro-Client': 'guest' });
      assert.equal(joined.status, 201); guest = auth(joined, 'guest', joined.body.sessionId);
      const menuId = randomUUID(); await ref('menuItems', menuId).set({ restaurantId: approved.restaurantId, name: 'Synthetic Meal', price: '₹10', inStock: true });
      const order = await call('POST', '/api/orders', { restaurantId: approved.restaurantId, tableNumber: 'T1', sessionId: guest.sid, commandId: randomUUID(), items: [{ id: menuId, quantity: 1 }] }, guest);
      assert.equal(order.status, 201); const storedOrder = await read('orders', order.body._id), sitting = await read('tableSessions', guest.sid);
      const staff = (await db.collection('staff').where('restaurantId', '==', approved.restaurantId).get()).docs.map(d => d.data());
      const so = await connect(owner, approved.restaurantId), sg = await connect(guest, approved.restaurantId);
      const disconnected = [event(so, 'disconnect'), event(sg, 'disconnect')];
      const tenant = await read('restaurantTenants', approved.restaurantId);
      const body = { commandId: randomUUID(), status: 'suspended', expectedVersion: tenant.version, reason: 'Synthetic suspension verification' };
      assert.equal((await call('POST', `/api/platform/tenants/${approved.restaurantId}/status`, body, platform)).status, 200);
      application.io.to(`restaurant:${approved.restaurantId}`).emit('menu_updated'); await Promise.all(disconnected);
      for (const session of [owner, guest]) assert.equal((await call('GET', '/api/auth/session', undefined, session)).status, 401);
      assert.equal((await call('POST', '/api/auth/admin-login', { login: draftInput.ownerEmail, password: ownerPassword })).status, 401);
      assert.equal((await call('POST', `/api/staff/${approved.restaurantId}`, { name: 'No write' }, owner)).status, 401);
      assert.equal((await call('POST', '/api/sessions/join', { restaurantId: approved.restaurantId, tableDocId: tableId, qrToken, commandId: randomUUID() }, null, { 'X-Reztro-Client': 'guest' })).status, 401);
      assert.deepEqual(await read('orders', order.body._id), storedOrder); assert.deepEqual(await read('tableSessions', guest.sid), sitting);
      assert.deepEqual((await db.collection('staff').where('restaurantId', '==', approved.restaurantId).get()).docs.map(d => d.data()), staff);
      assert.equal((await call('POST', `/api/platform/tenants/${approved.restaurantId}/status`, body, platform)).body.replayed, true);
    });
    await t.test('reactivation restores original scope; stale status command cannot overwrite a later decision', async () => {
      const tenant = await read('restaurantTenants', approved.restaurantId);
      const input = { commandId: randomUUID(), expectedVersion: tenant.version, status: 'active', reason: 'Synthetic reactivation verification' };
      assert.equal((await call('POST', `/api/platform/tenants/${approved.restaurantId}/status`, input, platform)).status, 200);
      assert.equal((await call('GET', '/api/auth/session', undefined, owner)).body.principal.restaurantId, approved.restaurantId);
      assert.equal((await call('GET', '/api/auth/session', undefined, guest)).status, 200);
      assert.equal((await call('POST', `/api/platform/tenants/${approved.restaurantId}/status`, { ...input, commandId: randomUUID(), status: 'suspended' }, platform)).status, 409);
      const so = await connect(owner, approved.restaurantId); so.disconnect();
    });
    await t.test('platform audit and API projections contain no credential material; actor/actions remain durable', async () => {
      const rows = (await db.collection('platformAudit').get()).docs.map(d => d.data());
      for (const event of ['platform_admin_bootstrapped', 'client_draft_created', 'client_approved', 'tenant_generated', 'owner_created', 'subscription_created', 'tenant_suspended', 'tenant_reactivated']) assert.ok(rows.some(r => r.event === event), event);
      const payload = JSON.stringify([rows, (await call('GET', `/api/platform/clients/${clientId}`, undefined, platform)).body, (await call('GET', `/api/platform/tenants/${approved.restaurantId}`, undefined, platform)).body]);
      for (const forbidden of [password, ownerPassword, 'passwordHash', 'ownerPassword', platform.cookie.split('=')[1], platform.csrf, 'approvalFingerprint']) assert.equal(payload.includes(forbidden), false);
    });
    let portalClient, portalApproval, activation, activatedOwner;
    await t.test('01B twelve different command IDs converge to one activation-pending owner without any password', async () => {
      portalClient = await createDraft(draft({ restaurantName: 'Portal Needle Restaurant', ownerName: 'Portal Owner', city: 'Portal City' }));
      const outcomes = await Promise.all(Array.from({ length: 12 }, () => call('POST', `/api/platform/clients/${portalClient.id}/approve`, { commandId: randomUUID(), activation: true, reason: 'Approve secure owner activation' }, platform)));
      assert.ok(outcomes.every(o => [200, 201].includes(o.status)), JSON.stringify(outcomes.map(o => [o.status, o.body.code])));
      assert.equal(outcomes.filter(o => o.status === 201).length, 1);
      assert.equal(new Set(outcomes.map(o => o.body.restaurantId)).size, 1); portalApproval = outcomes[0].body;
      const user = await read('authUsers', portalApproval.ownerUserId);
      assert.equal(user.enabled, false); assert.equal(user.passwordHash, null); assert.equal(user.activationPending, true);
      assert.equal((await db.collection('restaurantTenants').where('ownerUserId', '==', portalApproval.ownerUserId).get()).size, 1);
      for (const name of ['memberships', 'admins', 'tenantSubscriptions']) assert.equal((await db.collection(name).where('restaurantId', '==', portalApproval.restaurantId).get()).size, 1);
      assert.equal((await call('POST', '/api/auth/admin-login', { login: portalClient.body.ownerEmail, password: ownerPassword })).status, 401);
      assert.equal((await call('POST', `/api/platform/clients/${portalClient.id}/approve`, { commandId: randomUUID(), activation: true, reason: 'A changed approval intention' }, platform)).status, 409);
    });
    await t.test('01B activation issuance is protected, retryable, expiring, rotatable and stores no raw secret', async () => {
      const route = `/api/platform/clients/${portalClient.id}/activation`, input = { commandId: randomUUID() };
      assert.equal((await call('POST', route, input, owner)).status, 403);
      assert.equal((await call('POST', route, input, platform, { 'X-Reztro-CSRF': '' })).status, 403);
      const issued = await call('POST', route, input, platform); assert.equal(issued.status, 200); activation = issued.body;
      assert.match(activation.activationToken, /^[a-f0-9]{64}$/);
      assert.equal((await call('POST', route, input, platform)).body.activationToken, activation.activationToken);
      const row = await read('ownerActivations', digest(activation.activationToken)); assert.ok(row.expiresAt.toMillis() > Date.now()); assert.ok(row.expiresAt.toMillis() <= Date.now() + 30 * 60000);
      const serialized = JSON.stringify([row, await read('authUsers', portalApproval.ownerUserId), (await db.collection('platformCommands').get()).docs.map(d => d.data()), (await db.collection('platformAudit').get()).docs.map(d => d.data())]);
      assert.equal(serialized.includes(activation.activationToken), false);
      const rotated = await call('POST', route, { commandId: randomUUID() }, platform); assert.equal(rotated.status, 200);
      assert.equal((await call('POST', '/api/auth/activate-owner', { token: activation.activationToken, password: ownerPassword })).status, 410);
      activation = rotated.body;
      await ref('ownerActivations', digest(activation.activationToken)).update({ expiresAt: new Date(0) });
      assert.equal((await call('POST', '/api/auth/activate-owner', { token: activation.activationToken, password: ownerPassword })).status, 410);
      activation = (await call('POST', route, { commandId: randomUUID() }, platform)).body;
    });
    await t.test('01B owner activation validates Origin, tenant suspension and password then consumes capability once under a race', async () => {
      const body = { token: activation.activationToken, password: ownerPassword };
      assert.equal((await call('POST', '/api/auth/activate-owner', body, null, { Origin: 'https://foreign.invalid' })).status, 403);
      assert.equal((await call('POST', '/api/auth/activate-owner', { ...body, password: 'short' })).status, 400);
      assert.equal((await call('POST', '/api/auth/activate-owner', { ...body, restaurantId: legacyTenant })).status, 400);
      for (const status of ['suspended', 'active']) {
        const tenant = await read('restaurantTenants', portalApproval.restaurantId);
        assert.equal((await call('POST', `/api/platform/tenants/${portalApproval.restaurantId}/status`, { commandId: randomUUID(), expectedVersion: tenant.version, status, reason: 'Verify activation tenant status' }, platform)).status, 200);
        if (status === 'suspended') assert.equal((await call('POST', '/api/auth/activate-owner', body)).status, 410);
      }

      const results = await Promise.all([call('POST', '/api/auth/activate-owner', body), call('POST', '/api/auth/activate-owner', body)]);
      assert.deepEqual(results.map(r => r.status).sort(), [200, 410]);
      assert.ok(results.every(r => !JSON.stringify(r.body).includes(ownerPassword)));
      assert.equal((await call('POST', '/api/auth/activate-owner', body)).status, 410);
      const user = await read('authUsers', portalApproval.ownerUserId); assert.equal(user.activationPending, false); assert.equal(user.enabled, true); assert.equal(await verifyPassword(ownerPassword, user.passwordHash), true);
      assert.ok((await read('ownerActivations', digest(activation.activationToken))).usedAt);
      assert.equal((await call('POST', `/api/platform/clients/${portalClient.id}/activation`, { commandId: randomUUID() }, platform)).status, 409);
      activatedOwner = await login(portalClient.body.ownerEmail, ownerPassword);
      assert.equal((await call('GET', '/api/auth/session', undefined, activatedOwner)).body.principal.setupStatus, 'incomplete');
    });
    await t.test('01B owner setup validates profile, denies injected tenant/role, completes same tenant and refreshes session', async () => {
      const input = { restaurantName: 'Portal Needle Renamed', brandName: '', phone: '00000000', businessEmail: 'business@example.invalid', country: 'India', state: 'Test State', city: 'Portal City', address: 'Test address', restaurantTimezone: 'Asia/Kolkata', openingHours: '09:00–22:00' };
      const before = await read('restaurantTenants', portalApproval.restaurantId);
      assert.equal((await call('GET', '/api/admin/setup', undefined, activatedOwner)).body.restaurantId, portalApproval.restaurantId);
      for (const change of [{ restaurantId: legacyTenant }, { setupStatus: 'complete' }, { role: 'platform_admin' }, { restaurantTimezone: 'Not/AZone' }, { businessEmail: 'invalid' }]) {
        assert.ok([400, 403].includes((await call('POST', '/api/admin/setup', { ...input, ...change }, activatedOwner)).status));
      }
      assert.equal((await call('POST', '/api/admin/setup', input, restaurantRoles.manager)).status, 403);
      assert.equal((await call('POST', '/api/admin/setup', input, platform)).status, 400); // Restaurant transport rejects the platform client selector.
      assert.equal((await call('POST', '/api/admin/setup', input, activatedOwner, { 'X-Reztro-CSRF': '' })).status, 403);
      const result = await call('POST', '/api/admin/setup', input, activatedOwner); assert.equal(result.status, 200); assert.equal(result.body.restaurantId, portalApproval.restaurantId);
      const after = await read('restaurantTenants', portalApproval.restaurantId); assert.equal(after.setupStatus, 'complete'); assert.equal(after.ownerUserId, before.ownerUserId); assert.equal(after.restaurantId, before.restaurantId);
      const member = await read('memberships', portalApproval.membershipId); assert.equal((await read('admins', member.adminId)).restaurantTimezone, 'Asia/Kolkata');
      assert.equal((await call('GET', '/api/auth/session', undefined, activatedOwner)).body.principal.setupStatus, 'complete');
      assert.equal((await call('GET', `/api/admin/profile/${portalApproval.restaurantId}`, undefined, activatedOwner)).status, 200);
    });
    await t.test('01B bounded server client search and filters use current tenant data; pages do not repeat records', async () => {
      for (const search of ['Portal Needle Renamed', 'Portal Owner', portalClient.body.ownerEmail, portalClient.body.ownerPhone, portalApproval.restaurantId]) {
        const result = await call('GET', `/api/platform/clients?search=${encodeURIComponent(search)}&limit=50`, undefined, platform);
        assert.equal(result.status, 200); assert.ok(result.body.items.some(c => c.id === portalClient.id)); assert.ok(result.body.scanned <= 200);
      }
      const q = `search=${encodeURIComponent(portalApproval.restaurantId)}&plan=STANDARD&status=active&subscription=configured&setup=complete&renewalFrom=2026-11-01&renewalTo=2026-11-30`;
      assert.equal((await call('GET', `/api/platform/clients?${q}`, undefined, platform)).body.items.length, 1);
      assert.equal((await call('GET', `/api/platform/clients?${q.replace('STANDARD', 'ELITE')}`, undefined, platform)).body.items.length, 0);
      const ids = new Set(); let cursor = '', pages = 0;
      do { const result = await call('GET', `/api/platform/clients?limit=2${cursor ? '&cursor=' + cursor : ''}`, undefined, platform);
        assert.equal(result.status, 200); assert.ok(result.body.items.length <= 2);
        for (const c of result.body.items) { assert.equal(ids.has(c.id), false); ids.add(c.id); }
        cursor = result.body.nextCursor; pages++;
      } while (cursor && pages < 100);
      assert.ok(pages > 1); assert.equal(ids.size, (await db.collection('platformClients').get()).size);
      for (const q of ['limit=1000', 'status=forged', 'plan=unknown', 'cursor=bad/path']) assert.equal((await call('GET', `/api/platform/clients?${q}`, undefined, platform)).status, 400);
    });
    await t.test('01B detail, users, activity and history expose only safe account data', async () => {
      for (const suffix of ['detail', 'users', 'activity']) {
        const result = await call('GET', `/api/platform/clients/${portalClient.id}/${suffix}`, undefined, platform); assert.equal(result.status, 200);
        const json = JSON.stringify(result.body); for (const forbidden of ['passwordHash', 'activationToken', activation.activationToken, ownerPassword, 'approvalFingerprint', 'csrfToken']) assert.equal(json.includes(forbidden), false);
      }
      const users = (await call('GET', `/api/platform/clients/${portalClient.id}/users`, undefined, platform)).body;
      assert.equal(users.count, 1); assert.equal(users.items[0].role, 'owner'); assert.equal(users.items[0].activationPending, false);
      const legacyEvents = (await call('GET', `/api/platform/clients/${clientId}/activity`, undefined, platform)).body.items;
      assert.ok(legacyEvents.some(r => r.event === 'client_draft_created')); assert.ok(legacyEvents.some(r => r.event === 'tenant_suspended')); assert.ok(legacyEvents.some(r => r.event === 'tenant_reactivated'));
      const events = (await call('GET', `/api/platform/clients/${portalClient.id}/activity`, undefined, platform)).body.items;
      assert.ok(events.some(r => r.event === 'owner_activated')); assert.ok(events.some(r => r.event === 'owner_setup_completed'));
      for (let i = 1; i < events.length; i++) assert.ok(events[i - 1].createdAt >= events[i].createdAt);
      const seen = new Set(); let cursor = '', pageCount = 0;
      do {
        const page = await call('GET', `/api/platform/clients/${portalClient.id}/activity?limit=2${cursor ? '&cursor=' + cursor : ''}`, undefined, platform);
        assert.equal(page.status, 200);
        for (const row of page.body.items) { assert.equal(seen.has(row.id), false); seen.add(row.id); }
        cursor = page.body.nextCursor; pageCount++;
      } while (cursor && pageCount < 30);
      assert.equal(seen.size, events.length); assert.ok(pageCount > 1);
      assert.ok(events.every(row => row.restaurantId === null || row.restaurantId === portalApproval.restaurantId));
      assert.equal((await call('GET', `/api/platform/clients/${portalClient.id}/activity?cursor=${legacyEvents[0].id}`, undefined, platform)).status, 400);
      assert.equal(events.some(row => legacyEvents.some(other => other.id === row.id)), false);
      const pendingClient = await createDraft();
      const pendingHistory = await call('GET', `/api/platform/clients/${pendingClient.id}/activity`, undefined, platform);
      assert.equal(pendingHistory.status, 200); assert.equal(pendingHistory.body.items.length, 1);
      assert.equal(pendingHistory.body.items[0].event, 'client_draft_created');

    });
    await t.test('01B SaaS metric normalization is currency-separated, date/trial-aware and never asserts collected cash', async () => {
      const { calculateMetrics } = require('../platform-reporting');
      const row = (cycle, price, extra = {}) => ({ status: 'approved', accountStatus: 'active', setupStatus: 'incomplete', createdAt: '2026-10-01', subscription: { plan: 'STANDARD', billingCycle: cycle, agreedPrice: price, currency: 'INR', subscriptionStatus: 'configured', startDate: '2026-10-01', renewalDate: '2027-10-01', ...extra } });
      const fixtures = [row('monthly', 100), row('quarterly', 300), row('annual', 1200), row('monthly', 99, { currency: 'USD' }), row('monthly', 500, { trialEnd: '2026-10-15' }), row('monthly', 500, { startDate: '2026-11-01' }), row('monthly', 500, { renewalDate: '2026-10-02' }), { ...row('monthly', 500), accountStatus: 'suspended' }];
      for (const [range, length] of [['1M', 1], ['3M', 3], ['6M', 6], ['1Y', 12]]) {
        const m = calculateMetrics(fixtures, range, '2026-10-09'); const inr = m.currencies.find(c => c.currency === 'INR'), usd = m.currencies.find(c => c.currency === 'USD');
        assert.equal(inr.mrrMinor, 30000); assert.equal(inr.arrMinor, 360000); assert.equal(usd.mrrMinor, 9900); assert.equal(inr.collectedMinor, null);
        assert.equal(inr.bookedThisMonthMinor, 310000); assert.equal(inr.revenue.length, length); assert.equal(m.counts.trial, 1); assert.equal(m.counts.pendingSetup, 8);
      }
      assert.throws(() => calculateMetrics([], '__proto__', '2026-10-09'), e => e.status === 400);
      assert.throws(() => calculateMetrics([row('monthly', Number.MAX_SAFE_INTEGER / 100)], '1M', '2026-10-09'), e => e.code === 'REPORT_CAPACITY');
      const empty = calculateMetrics([], '1M', '2026-10-09'); assert.equal(empty.counts.total, 0); assert.deepEqual(empty.currencies, []);
      const dashboard = await call('GET', '/api/platform/dashboard?range=1Y', undefined, platform); assert.equal(dashboard.status, 200);
      assert.equal(dashboard.body.counts.total, (await db.collection('platformClients').get()).size); assert.equal(dashboard.body.growth.length, 12);
      const before = dashboard.body.currencies;
      await ref('payments', `pos-decoy-${suffix}`).set({ restaurantId: portalApproval.restaurantId, amount: 999999999, status: 'paid' });
      assert.deepEqual((await call('GET', '/api/platform/dashboard?range=1Y', undefined, platform)).body.currencies, before);
      assert.equal((await call('GET', '/api/platform/dashboard?range=2Y', undefined, platform)).status, 400);
    });

    const today = new Date().toISOString().slice(0, 10), later = days => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
    let controlClient, controlId;
    const routeFor = (id, operation) => `/api/platform/tenants/${id}/${operation}`;
    const controlView = async id => { const r = await call('GET', routeFor(id, 'controls'), undefined, platform); assert.equal(r.status, 200, JSON.stringify(r.body)); return r.body; };
    async function amendment(id, changes, effectiveDate = today) {
      const v = await controlView(id);
      return { commandId: randomUUID(), expectedVersion: v.subscriptionVersion, expectedTenantVersion: v.tenantVersion,
        effectiveDate, changes, reason: 'Synthetic contract amendment verification' };
    }
    async function exception(id, feature, value) {
      const v = await controlView(id);
      return { commandId: randomUUID(), expectedVersion: v.tenantVersion, expectedSubscriptionVersion: v.subscriptionVersion, feature, value, reason: 'Synthetic feature exception verification' };
    }
    await t.test('01C-A controlled registry and previews distinguish product gates and never persist changes', async () => {
      controlClient = await createDraft(draft({ subscription: { plan: 'STANDARD', billingCycle: 'monthly', agreedPrice: 100.25, currency: 'INR', startDate: today, renewalDate: later(365), trialEnd: null } }));
      const result = await call('POST', `/api/platform/clients/${controlClient.id}/approve`, { commandId: randomUUID(), activation: true, reason: 'Approve administrative control fixture' }, platform);
      assert.equal(result.status, 201); controlId = result.body.restaurantId;
      const registry = await call('GET', '/api/platform/features', undefined, platform); assert.equal(registry.status, 200);
      assert.deepEqual(registry.body.features.inventory, { implemented: false, operational: false, securityApproved: false });
      const v = await controlView(controlId); assert.equal(v.subscriptionVersion, 1);
      const compatible = await call('GET', routeFor(controlId, '').slice(0, -1), undefined, platform);
      assert.equal(compatible.status, 200); assert.equal(compatible.body.subscription.restaurantId, controlId); assert.ok(compatible.body.subscription.createdAt);
      assert.equal(v.entitlements.qrOrdering.included, true); assert.equal(v.entitlements.qrOrdering.override, null); assert.equal(v.entitlements.inventory.effective, false);
      const before = await read('tenantSubscriptions', controlId), audits = (await db.collection('platformAudit').get()).size;
      const input = await amendment(controlId, { plan: 'PREMIUM', billingCycle: 'quarterly', agreedPrice: 360 });
      const preview = await call('POST', routeFor(controlId, 'controls/preview'), { operation: 'subscription', change: input }, platform);
      assert.equal(preview.status, 200); assert.equal(preview.body.proposal.after.plan, 'PREMIUM'); assert.equal(preview.body.proposal.entitlements.inventory.enabled, false);
      assert.deepEqual(await read('tenantSubscriptions', controlId), before); assert.equal((await db.collection('platformAudit').get()).size, audits);
      const defaults = (await call('GET', '/api/platform/plans', undefined, platform)).body.plans;
      assert.deepEqual(defaults.STANDARD.features, defaults.ELITE.features);
    });
    await t.test('01C-A duplicate and concurrent subscription amendments commit one revision and one audit', async () => {
      const body = await amendment(controlId, { plan: 'PREMIUM', billingCycle: 'quarterly', agreedPrice: 360 });
      const route = routeFor(controlId, 'subscription');
      const results = await Promise.all(Array.from({ length: 12 }, () => call('POST', route, body, platform)));
      assert.ok(results.every(r => r.status === 200), JSON.stringify(results.map(r => [r.status, r.body.code])));
      assert.equal(results.filter(r => !r.body.replayed).length, 1); assert.equal(new Set(results.map(r => r.body.eventId)).size, 1);
      assert.equal((await controlView(controlId)).subscriptionVersion, 2);
      const revisions = await ref('tenantSubscriptions', controlId).collection('revisions').get(); assert.equal(revisions.size, 2);
      const events = await db.collection('platformAudit').where('restaurantId', '==', controlId).where('event', '==', 'subscription_amended').get(); assert.equal(events.size, 1);
      const eventRow = events.docs[0].data(); assert.equal(eventRow.before.agreedPrice, 100.25); assert.equal(eventRow.after.agreedPrice, 360); assert.equal(eventRow.eventId, results[0].body.eventId); assert.equal(eventRow.commandId, eventRow.eventId); assert.equal(eventRow.actorId, digest(platformLogin));
      const next = await amendment(controlId, { agreedPrice: 390 });
      const races = await Promise.all([call('POST', route, next, platform), call('POST', route, { ...next, commandId: randomUUID(), changes: { agreedPrice: 420 } }, platform)]);
      assert.deepEqual(races.map(r => r.status).sort(), [200, 409]);
      assert.equal((await controlView(controlId)).subscriptionVersion, 3);
      assert.equal((await call('POST', route, { ...next, commandId: randomUUID() }, platform)).body.code, 'VERSION_CONFLICT');
      assert.equal((await call('POST', route, { ...body, changes: { agreedPrice: 999 } }, platform)).body.code, 'COMMAND_CONFLICT');
    });
    await t.test('01C-A cancelled HTTP response and restart recover receipt; amendments never rewrite bookings', async () => {
      const before = (await call('GET', '/api/platform/dashboard?range=1Y', undefined, platform)).body;
      const initialRevision = (await ref('tenantSubscriptions', controlId).collection('revisions').doc('1').get()).data();
      const body = await amendment(controlId, { plan: 'ELITE', billingCycle: 'annual', agreedPrice: 1200.01, currency: 'USD' });
      const response = await fetch(base + routeFor(controlId, 'subscription'), { method: 'POST', headers: { Origin: config.origins[0], Cookie: platform.cookie, 'X-Reztro-Client': 'platform', 'X-Reztro-CSRF': platform.csrf, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      assert.equal(response.status, 200); await response.body.cancel(); await application.close(); await start();
      const retry = await call('POST', routeFor(controlId, 'subscription'), body, platform); assert.equal(retry.status, 200); assert.equal(retry.body.replayed, true); assert.equal(retry.body.version, 4);
      assert.equal((await call('POST', routeFor(portalApproval.restaurantId, 'subscription'), body, platform)).body.code, 'COMMAND_CONFLICT');
      assert.deepEqual((await ref('tenantSubscriptions', controlId).collection('revisions').doc('1').get()).data(), initialRevision);
      const after = (await call('GET', '/api/platform/dashboard?range=1Y', undefined, platform)).body;
      for (const old of before.currencies) {
        const current = after.currencies.find(c => c.currency === old.currency);
        assert.equal(current.bookedTotalMinor, old.bookedTotalMinor); assert.equal(current.bookedThisMonthMinor, old.bookedThisMonthMinor); assert.deepEqual(current.revenue, old.revenue);
      }
      const usd = after.currencies.find(c => c.currency === 'USD'); assert.equal(usd.bookedTotalMinor, 0); assert.equal(usd.arrMinor, 120001); assert.equal(usd.mrrMinor, 10000); assert.equal(usd.collectedMinor, null);
      assert.deepEqual((await controlView(controlId)).originalAgreement, initialRevision.terms);
      assert.equal((await call('GET', `/api/platform/clients/${controlClient.id}/detail`, undefined, platform)).body.client.subscription.plan, 'ELITE');
    });
    await t.test('01C-A invalid contracts, injected authority, stale previews and unsupported exceptions fail closed', async () => {
      const body = await amendment(controlId, { agreedPrice: 123 });
      for (const changes of [{ plan: ['STANDARD'] }, { agreedPrice: [123] }, { currency: ['USD'] }, { trialEnd: [] }, { subscriptionStatus: ['paused'] }, { plan: 'UNKNOWN' }, { billingCycle: 'daily' }, { agreedPrice: -1 }, { agreedPrice: '1.001' }, { currency: 'bad' }, { renewalDate: '2026-02-30' }, { trialEnd: later(1000) }, { subscriptionStatus: 'paid' }, { startDate: '2020-01-01' }, { restaurantId: approved.restaurantId }, { sourceCode: 'anything' }, {}]) {
        assert.ok([400, 409].includes((await call('POST', routeFor(controlId, 'subscription'), { ...body, changes }, platform)).status));
      }
      for (const extra of [{ effectiveDate: '2020-01-01' }, { reason: 'short' }, { expectedVersion: 0 }, { expectedTenantVersion: 0 }, { role: 'platform_admin' }, { restaurantId: approved.restaurantId }]) assert.ok([400, 409].includes((await call('POST', routeFor(controlId, 'subscription'), { ...body, ...extra }, platform)).status));
      for (const operation of ['subscription', 'exceptions', 'controls/preview', 'status']) {
        for (const headers of [{ 'X-Reztro-CSRF': '' }, { Origin: 'https://untrusted.invalid' }]) assert.equal((await call('POST', routeFor(controlId, operation), {}, platform, headers)).status, 403);
      }
      for (const feature of ['inventory', 'promotions', 'advancedAnalytics', 'aiAnalytics', 'multiOutlet']) {
        const input = await exception(controlId, feature, true);
        assert.equal((await call('POST', routeFor(controlId, 'exceptions'), input, platform)).body.code, 'FEATURE_UNAVAILABLE');
      }
      for (const invalid of ['__proto__', ['kds'], null, {}]) assert.equal((await call('POST', routeFor(controlId, 'exceptions'), await exception(controlId, invalid, true), platform)).status, 400);
      assert.equal((await call('POST', routeFor('missing-tenant', 'subscription'), body, platform)).status, 404);
      const tenantRef = ref('restaurantTenants', controlId);
      await tenantRef.update({ restaurantId: approved.restaurantId });
      try {
        assert.equal((await call('GET', routeFor(controlId, 'controls'), undefined, platform)).status, 409);
        assert.equal((await call('POST', routeFor(controlId, 'status'), { commandId: randomUUID(), status: 'suspended', expectedVersion: 1, reason: 'Reject ambiguous tenant binding' }, platform)).body.code, 'RECONCILIATION_REQUIRED');
      } finally { await tenantRef.update({ restaurantId: controlId }); }
      const actor = await platformSecurity.authenticate(platform.cookie.split('=')[1]);
      const service = require('../platform').createPlatform({ db, config, security: platformSecurity });
      await assert.rejects(service.controls.change(controlId, 'subscription', body, { ...actor, capabilities: ['platform.configuration.read'] }), e => e.status === 403);
      const readOnlyPreview = await service.controls.preview(controlId, { operation: 'subscription', change: body }, actor); assert.equal(readOnlyPreview.preview, true);
    });
    await t.test('01C-A feature exceptions and revocation are versioned, retry-safe and enforced on current HTTP/socket principals', async () => {
      const id = approved.restaurantId, body = await exception(id, 'qrOrdering', false), route = routeFor(id, 'exceptions');
      const results = await Promise.all([call('POST', route, body, platform), call('POST', route, body, platform)]);
      assert.ok(results.every(r => r.status === 200)); assert.equal(results.filter(r => !r.body.replayed).length, 1);
      const guestView = (await call('GET', '/api/auth/session', undefined, guest)).body.principal;
      assert.equal(guestView.capabilities.includes('order.create'), false); assert.equal(guestView.capabilities.includes('bill.read'), true);
      assert.equal((await call('POST', '/api/orders', { commandId: randomUUID(), sessionId: guest.sid, items: [] }, guest)).status, 403);
      assert.equal((await call('GET', `/api/sessions/${guest.sid}/bill`, undefined, guest)).status, 200);
      assert.equal((await call('POST', '/api/sessions/join', { restaurantId: id, tableDocId: tableId, qrToken, commandId: randomUUID() }, null, { 'X-Reztro-Client': 'guest' })).body.code, 'FEATURE_UNAVAILABLE');
      assert.equal((await call('POST', route, { ...body, commandId: randomUUID(), value: true }, platform)).status, 409);
      const revoke = await exception(id, 'qrOrdering', null);
      assert.equal((await call('POST', route, revoke, platform)).status, 200); assert.equal((await call('POST', route, revoke, platform)).body.replayed, true);
      assert.equal((await call('GET', '/api/auth/session', undefined, guest)).body.principal.capabilities.includes('order.create'), true);
      const socket = await connect(owner, id);
      const disabled = await exception(id, 'kds', false); assert.equal((await call('POST', route, disabled, platform)).status, 200);
      assert.equal((await call('GET', '/api/auth/session', undefined, owner)).body.principal.capabilities.includes('kitchen.update'), false);
      const rejected = await new Promise(resolve => socket.emit('item_ready', { orderId: 'unused', itemName: 'not-used' }, resolve)); assert.equal(rejected.status, 403);
      assert.equal((await call('POST', route, await exception(id, 'kds', null), platform)).status, 200); socket.disconnect();
      const foreign = await controlView(portalApproval.restaurantId); assert.deepEqual(foreign.overrides, {});
      for (const plan of Object.values((await call('GET', '/api/platform/plans', undefined, platform)).body.plans)) assert.equal(plan.features.qrOrdering, true);
    });
    await t.test('01C-A core restriction preserves history and stops kitchen event delivery until authorized revocation', async () => {
      const id = approved.restaurantId, staffId = randomUUID(), kitchenLogin = `control-kitchen-${suffix}@example.invalid`;
      await ref('staff', staffId).set({ restaurantId: id, name: 'Synthetic control kitchen' });
      const account = await call('POST', '/api/auth/accounts', { login: kitchenLogin, password, role: 'kitchen', staffId, reason: 'Synthetic control audience verification' }, owner); assert.equal(account.status, 201);
      const kitchen = await login(kitchenLogin, password, 'kitchen'), socket = await connect(kitchen, id);
      const orders = await db.collection('orders').where('sessionId', '==', guest.sid).get(), order = orders.docs[0]; assert.ok(order);
      const original = order.data(), scope = routeFor(id, 'exceptions');
      const disabled = await exception(id, 'kds', false); assert.equal((await call('POST', scope, disabled, platform)).status, 200);
      assert.equal((await call('GET', `/api/orders/history/${id}`, undefined, kitchen)).status, 403);
      const menuReceived = event(socket, 'menu_updated'); let deliveries = 0; const count = () => deliveries++; socket.on('new_order', count);
      application.io.to(`restaurant:${id}`).emit('new_order', { _id: order.id, ...original });
      application.io.to(`restaurant:${id}`).emit('menu_updated'); await menuReceived; // Same ordered delivery queue; no timing-only non-delivery assertion.
      assert.equal(deliveries, 0); assert.deepEqual((await order.ref.get()).data(), original);
      assert.equal((await call('GET', `/api/sessions/${guest.sid}/bill`, undefined, guest)).status, 200);
      assert.equal((await call('GET', `/api/orders/history/${id}`, undefined, owner)).status, 200);
      assert.equal((await call('POST', scope, await exception(id, 'kds', null), platform)).status, 200);
      const resumed = event(socket, 'new_order'); application.io.to(`restaurant:${id}`).emit('new_order', { _id: order.id, ...original }); await resumed;
      assert.equal(deliveries, 1); socket.disconnect();
    });
    await t.test('01C-A scheduled effective terms and lifecycle preserve historical contracts without a charging worker', async () => {
      const body = await amendment(controlId, { agreedPrice: 2400, subscriptionStatus: 'paused' }, later(2));
      assert.equal((await call('POST', routeFor(controlId, 'subscription'), body, platform)).status, 200);
      const view = await controlView(controlId); assert.equal(view.subscription.agreedPrice, 1200.01); assert.equal(view.scheduled.terms.agreedPrice, 2400);
      assert.equal((await call('POST', routeFor(controlId, 'subscription'), await amendment(controlId, { agreedPrice: 2500 }), platform)).body.code, 'SCHEDULE_CONFLICT');
      const actor = await platformSecurity.authenticate(platform.cookie.split('=')[1]);
      const clock = () => Date.now() + 3 * 86400000;
      const service = require('../platform').createPlatform({ db, config, security: platformSecurity, now: clock });
      const future = await service.controls.read(controlId, actor); assert.equal(future.subscription.subscriptionStatus, 'paused'); assert.equal(future.entitlements.qrOrdering.enabled, false); assert.equal(future.scheduled, null);
      const reports = require('../platform-reporting').createPlatformReporting({ db, now: clock });
      const dashboard = await reports.dashboard({ range: '1M' }, actor); assert.equal(dashboard.currencies.find(c => c.currency === 'USD').mrrMinor, 0);
      assert.equal((await reports.detail(controlClient.id, actor)).client.subscription.agreedPrice, 2400);
      const resume = { commandId: randomUUID(), expectedVersion: future.subscriptionVersion, expectedTenantVersion: future.tenantVersion, effectiveDate: later(3), changes: { subscriptionStatus: 'configured' }, reason: 'Resume scheduled synthetic subscription' };
      assert.equal((await service.controls.change(controlId, 'subscription', resume, actor)).ok, true);
      const current = await service.controls.read(controlId, actor);
      const cancel = { ...resume, commandId: randomUUID(), expectedVersion: current.subscriptionVersion, changes: { subscriptionStatus: 'cancelled' } };
      assert.equal((await service.controls.change(controlId, 'subscription', cancel, actor)).ok, true);
      await assert.rejects(service.controls.change(controlId, 'subscription', { ...resume, commandId: randomUUID(), expectedVersion: current.subscriptionVersion + 1 }, actor), e => e.code === 'STATE_CONFLICT');
      assert.equal((await ref('tenantSubscriptions', controlId).collection('revisions').doc('1').get()).data().terms.agreedPrice, 100.25);
    });
    await t.test('01C-A failed audit creation atomically rolls back subscription, exception and status mutations', async () => {
      const id = portalApproval.restaurantId;
      for (const kind of ['subscription', 'exceptions', 'tenant-status']) {
        const v = await controlView(id), commandId = randomUUID();
        const input = kind === 'subscription' ? await amendment(id, { agreedPrice: 321, renewalDate: later(30) }) : kind === 'exceptions' ? await exception(id, 'qrOrdering', false) : { expectedVersion: v.tenantVersion, expectedStatus: 'active', status: 'suspended', reason: 'Synthetic audit failure verification' };
        input.commandId = commandId;
        const auditId = digest(JSON.stringify([kind, digest(platformLogin), commandId]));
        const auditRef = ref('platformAudit', auditId); await auditRef.create({ event: 'synthetic_collision', createdAt: new Date(), restaurantId: id });
        const tenantBefore = await read('restaurantTenants', id), subBefore = await read('tenantSubscriptions', id);
        const operation = kind === 'tenant-status' ? 'status' : kind;
        const result = await call('POST', routeFor(id, operation), input, platform); assert.equal(result.status, 503);
        assert.deepEqual(await read('restaurantTenants', id), tenantBefore); assert.deepEqual(await read('tenantSubscriptions', id), subBefore);
        assert.equal(await read('platformCommands', auditId), undefined);
        await auditRef.delete();
      }
    });
    await t.test('01C-A current platform identity is revalidated for mutations and receipt replays', async () => {
      const actor = await platformSecurity.authenticate(platform.cookie.split('=')[1]), userRef = ref('platformUsers', actor.userId);
      const service = require('../platform').createPlatform({ db, config, security: platformSecurity });
      const body = await exception(controlId, 'inventory', false);
      assert.equal((await call('POST', routeFor(controlId, 'exceptions'), body, platform)).status, 200);
      await userRef.update({ enabled: false });
      try {
        for (const operation of ['subscription', 'exceptions', 'controls/preview', 'status']) assert.equal((await call('POST', routeFor(controlId, operation), body, platform)).status, 401);
        await assert.rejects(service.controls.change(controlId, 'exceptions', body, actor), e => e.status === 401);
        await assert.rejects(service.controls.read(controlId, actor), e => e.status === 401);
      } finally { await userRef.update({ enabled: true }); }
      const sessionRef = ref('platformSessions', actor.sessionId); await sessionRef.update({ revokedAt: new Date() });
      try { await assert.rejects(service.controls.change(controlId, 'exceptions', body, actor), e => e.status === 401); }
      finally { await sessionRef.update({ revokedAt: null }); }


      assert.equal((await call('POST', routeFor(controlId, 'exceptions'), body, platform)).body.replayed, true);
    });
    await t.test('01C-A account confirmation, concurrent conflicts, no-op and durable history remain scoped', async () => {
      const id = approved.restaurantId, v = await controlView(id);
      const body = { commandId: randomUUID(), expectedVersion: v.tenantVersion, expectedStatus: 'active', status: 'suspended', reason: 'Administrative suspension verification' };
      assert.equal((await call('POST', routeFor(id, 'status'), { ...body, expectedStatus: 'suspended' }, platform)).status, 409);
      const results = await Promise.all([call('POST', routeFor(id, 'status'), body, platform), call('POST', routeFor(id, 'status'), { ...body, commandId: randomUUID() }, platform)]);
      assert.deepEqual(results.map(r => r.status).sort(), [200, 409]);
      const winning = results.find(r => r.status === 200); assert.equal((await read('restaurantTenants', id)).version, winning.body.version);
      assert.equal((await call('GET', '/api/auth/session', undefined, owner)).status, 401);
      const noOp = { ...body, commandId: randomUUID(), expectedVersion: winning.body.version, expectedStatus: 'suspended' };
      assert.equal((await call('POST', routeFor(id, 'status'), noOp, platform)).body.version, winning.body.version);
      assert.equal((await call('POST', routeFor(id, 'status'), noOp, platform)).body.replayed, true);
      const active = { ...noOp, commandId: randomUUID(), status: 'active' }; assert.equal((await call('POST', routeFor(id, 'status'), active, platform)).status, 200);
      assert.equal((await call('GET', '/api/auth/session', undefined, owner)).status, 200);
      const ids = new Set(); let cursor = '', pages = 0;
      do {
        const history = await call('GET', `/api/platform/clients/${controlClient.id}/activity?limit=2${cursor ? '&cursor=' + cursor : ''}`, undefined, platform); assert.equal(history.status, 200);
        for (const item of history.body.items) { assert.equal(ids.has(item.id), false); ids.add(item.id); assert.ok(item.restaurantId === null || item.restaurantId === controlId); }
        cursor = history.body.nextCursor; pages++;
      } while (cursor && pages < 100);
      const all = await db.collection('platformAudit').where('restaurantId', '==', controlId).get(); assert.equal(ids.size, all.size + 1); assert.ok(pages > 1);
      assert.equal((await call('GET', `/api/platform/clients/${clientId}/activity?cursor=${[...ids][0]}`, undefined, platform)).status, 400);
      const serialized = JSON.stringify(all.docs.map(d => d.data()));
      for (const secret of [password, ownerPassword, 'passwordHash', 'csrfToken', 'activationToken']) assert.equal(serialized.includes(secret), false);
    });
    await t.test('B1 admitted area write is denied after acknowledged suspension', async () => {
      const id = approved.restaurantId;
      let admit, release;
      const admitted = new Promise(resolve => { admit = resolve; }), gate = new Promise(resolve => { release = resolve; });
      // Pause the next area transaction before its authoritative reads. The
      // original pre-fix add barrier and persisted-write result are in the matrix.
      let pauseNext = true;
      const delayed = new Proxy(db, { get(target, key) {
        if (key === 'runTransaction') return async (fn, ...options) => {
          if (pauseNext) { pauseNext = false; admit(); await gate; }
          return target.runTransaction(fn, ...options);
        };
        const value = Reflect.get(target, key); return typeof value === 'function' ? value.bind(target) : value;
      } });
      await application.close(); await start(delayed);
      let pending;
      try {
        pending = call('POST', `/api/areas/${id}`, { name: 'Admitted synthetic legacy write' }, owner);
        await admitted;
        const v = await controlView(id);
        const suspension = await call('POST', routeFor(id, 'status'), { commandId: randomUUID(), status: 'suspended', expectedStatus: 'active', expectedVersion: v.tenantVersion, reason: 'Measure admitted legacy mutation boundary' }, platform);
        assert.equal(suspension.status, 200);
        assert.equal((await call('POST', `/api/areas/${id}`, { name: 'Denied new mutation' }, owner)).status, 401);
        release(); assert.equal((await pending).status, 401);
        assert.equal((await db.collection('areas').where('restaurantId', '==', id).where('name', '==', 'Admitted synthetic legacy write').get()).size, 0);
        const active = await call('POST', routeFor(id, 'status'), { commandId: randomUUID(), status: 'active', expectedStatus: 'suspended', expectedVersion: suspension.body.version, reason: 'Restore measured synthetic tenant' }, platform); assert.equal(active.status, 200);
      } finally { release(); if (pending) await pending; await application.close(); await start(); }
    });
    await t.test('B1 lifecycle commits and transaction retries cannot bypass acknowledged suspension', async () => {
      const { createTableSessions } = require('../table-sessions');
      const id = approved.restaurantId;
      const actor = await restaurantSecurity.authenticate(owner.cookie.split('=')[1]);
      const lifecycle = createTableSessions({ db, security: restaurantSecurity });
      for (const operation of ['open', 'qr-open', 'participate', 'close', 'force', 'expire', 'rotate', 'deactivate', 'recordOrder', 'retry']) {
        const tableDocId = randomUUID(), qrToken = randomBytes(16).toString('hex');
        await ref('tables', tableDocId).set({ restaurantId: id, tableName: tableDocId, qrToken });
        const opened = await lifecycle.open({ restaurantId: id, tableDocId, qrToken, commandId: randomUUID() });
        let reached, release; const paused = new Promise(r => { reached = r; }), gate = new Promise(r => { release = r; });
        let attempts = 0;
        const delayed = new Proxy(db, { get(target, key) {
          if (key === 'runTransaction') return fn => target.runTransaction(async tx => {
            attempts++;
            if (operation === 'retry' && attempts === 1) {
              await fn(tx); const aborted = new Error('Synthetic retry after guarded reads'); aborted.code = 10; throw aborted;
            }
            reached(); await gate; return fn(tx);
          });
          const value = Reflect.get(target, key); return typeof value === 'function' ? value.bind(target) : value;
        } });
        const guarded = createTableSessions({ db: delayed, security: restaurantSecurity });
        const args = { restaurantId: id, tableDocId, sessionId: opened.sessionId, actor, reason: 'Synthetic guarded lifecycle', commandId: randomUUID() };
        const before = await read('tableSessions', opened.sessionId);
        const beforeTable = await read('tables', tableDocId);
        const auditCount = (await db.collection('securityAudit').where('tableDocId', '==', tableDocId).get()).size;
        const commandCount = (await db.collection('sessionCommands').where('tableDocId', '==', tableDocId).get()).size;
        const invoke = () => operation === 'qr-open' ? guarded.open({ ...args, actor: undefined, qrToken }) : operation === 'force' || operation === 'expire' ? guarded.close({ ...args, ...(operation === 'force' ? { force: true } : { actor: undefined, expire: true }) }) : operation === 'open' || operation === 'retry' ? guarded.open(args) : operation === 'participate' ? guarded.participate({ ...args, name: 'Synthetic', phone: '000000' }) : operation === 'recordOrder' ? guarded.recordOrder({ restaurantId: id, sessionId: opened.sessionId, tableNumber: tableDocId, status: 'New' }) : guarded[operation](args);
        const pending = invoke().then(value => ({ value }), error => ({ error }));
        let suspended;
        try {
          await paused;
          const version = (await read('restaurantTenants', id)).version;
          suspended = await call('POST', routeFor(id, 'status'), { commandId: randomUUID(), expectedVersion: version, status: 'suspended', reason: 'Deterministic lifecycle suspension' }, platform);
          assert.equal(suspended.status, 200);
          assert.equal((await call('POST', routeFor(id, 'status'), { commandId: randomUUID(), expectedVersion: suspended.body.version, status: 'active', reason: 'Owner cannot reactivate tenant' }, owner)).status, 403);
          release(); const result = await pending;
          assert.equal(result.error?.code, 'TENANT_UNAVAILABLE', operation);
          assert.deepEqual(await read('tableSessions', opened.sessionId), before);
          assert.deepEqual(await read('tables', tableDocId), beforeTable);
          assert.equal((await db.collection('securityAudit').where('tableDocId', '==', tableDocId).get()).size, auditCount);
          assert.equal((await db.collection('sessionCommands').where('tableDocId', '==', tableDocId).get()).size, commandCount);
          assert.equal((await db.collection('orders').where('sessionId', '==', opened.sessionId).get()).size, 0);
          if (operation === 'retry') assert.ok(attempts >= 2);
          const other = randomUUID(); await ref('tables', other).set({ restaurantId: legacyTenant, tableName: other, qrToken });
          assert.ok((await lifecycle.open({ restaurantId: legacyTenant, tableDocId: other, qrToken, commandId: randomUUID() })).sessionId);
          await assert.rejects(lifecycle.open({ ...args, restaurantId: legacyTenant }), { status: 403 });
        } finally {
          release(); await pending;
          if (suspended?.status === 200) assert.equal((await call('POST', routeFor(id, 'status'), { commandId: randomUUID(), expectedVersion: suspended.body.version, status: 'active', reason: 'Restore synthetic tenant after race' }, platform)).status, 200);
        }
        assert.ok((await lifecycle.open({ ...args, commandId: randomUUID() })).sessionId);
      }
      const sessionRef = ref('authSessions', actor.sessionId);
      await sessionRef.update({ revokedAt: new Date() });
      try { await assert.rejects(lifecycle.close({ restaurantId: id, sessionId: guest.sid, actor, force: true, reason: 'Revoked principal must fail' }), { status: 401 }); }
      finally { await sessionRef.update({ revokedAt: null }); }
      const savedSession = (await sessionRef.get()).data();
      await sessionRef.update({ expiresAt: new Date(0) });
      try { await assert.rejects(lifecycle.close({ restaurantId: id, sessionId: guest.sid, actor }), { status: 401 }); }
      finally { await sessionRef.set(savedSession); }
      const memberRef = ref('memberships', actor.membershipId), savedMember = (await memberRef.get()).data();
      await memberRef.update({ enabled: false });
      try { await assert.rejects(lifecycle.close({ restaurantId: id, sessionId: guest.sid, actor }), { status: 401 }); }
      finally { await memberRef.set(savedMember); }
      await memberRef.update({ role: 'kitchen' });
      try { await assert.rejects(lifecycle.close({ restaurantId: id, sessionId: guest.sid, actor }), { status: 403 }); }
      finally { await memberRef.set(savedMember); }
    });
    await t.test('01C-C-A operation-only platform grants authorize commands and retries without client-read access', async () => {
      const userRef = ref('platformUsers', digest(platformLogin));
      const original = (await userRef.get()).data().capabilities;
      const fixture = await createDraft(draft({ subscription: { plan: 'STANDARD', billingCycle: 'monthly', agreedPrice: 100, currency: 'INR', startDate: today, renewalDate: later(365), trialEnd: null } }));
      try {
        await userRef.update({ capabilities: ['platform.clients.manage'] });
        assert.equal((await call('POST', '/api/platform/clients', draft(), platform)).status, 201);
        const body = { commandId: randomUUID(), activation: true, reason: 'Operation scoped approval audit' };
        const approved = await call('POST', `/api/platform/clients/${fixture.id}/approve`, body, platform);
        assert.equal(approved.status, 201);
        const id = approved.body.restaurantId;
        assert.equal((await call('POST', `/api/platform/clients/${fixture.id}/activation`, { commandId: randomUUID() }, platform)).status, 200);
        const actions = [
          ['platform.tenants.manage', 'status', { status: 'active', expectedVersion: 1 }],
          ['platform.subscriptions.manage', 'subscription', { expectedVersion: 1, expectedTenantVersion: 1, effectiveDate: today, changes: { agreedPrice: 101 } }],
          ['platform.entitlements.manage', 'exceptions', { expectedVersion: 1, expectedSubscriptionVersion: 2, feature: 'qrOrdering', value: false }],
        ];
        for (const [cap, operation, values] of actions) {
          await userRef.update({ capabilities: [cap] });
          assert.equal((await call('GET', '/api/platform/clients', undefined, platform)).status, 403);
          const input = { commandId: randomUUID(), reason: 'Operation scoped receipt verification', ...values };
          const route = routeFor(id, operation);
          assert.equal((await call('POST', route, input, platform)).status, 200, cap);
          assert.equal((await call('POST', route, input, platform)).body.replayed, true);
          await userRef.update({ capabilities: [] });
          assert.equal((await call('POST', route, input, platform)).status, 403, 'revoked operation cannot replay');
        }
      } finally { await userRef.update({ capabilities: original }); }
    });
    const adminPath = '/api/platform/administrators';
    const fullCaps = require('../security').PLATFORM_CAPABILITIES;
    const adminVersion = async id => (await read('platformUsers', id)).version;
    const adminChange = async (id, kind, fields = {}, actor = platform) => call('POST', `${adminPath}/${id}/${kind}`, { commandId: randomUUID(), expectedVersion: await adminVersion(id), reason: 'Synthetic administrator review', ...fields }, actor);
    const invitation = async (caps = fullCaps, extra = {}, actor = platform) => call('POST', `${adminPath}/invite`, { commandId: randomUUID(), login: `invite-${randomUUID()}@example.invalid`, name: 'Invited synthetic administrator', capabilities: caps, reason: 'Synthetic private invitation', ...extra }, actor);
    const consume = (kind, handoffToken, secret = password) => call('POST', `/api/platform/auth/${kind === 'invite' ? 'accept-invitation' : 'complete-recovery'}`, { token: handoffToken, password: secret });
    let limited, limitedId, second, secondId, secondLogin;
    await t.test('01C-B explicit capabilities preserve legacy scope; directory and operator authorization are controlled', async () => {
      const u = await read('platformUsers', digest(platformLogin));
      const legacy = { ...u }; delete legacy.capabilities;
      assert.deepEqual(require('../security').platformCapabilities(legacy), require('../security').PLATFORM_ROLES.platform_admin);
      assert.equal(require('../security').platformCapabilities(legacy).includes('platform.admins.recover'), false);
      assert.equal((await call('GET', adminPath, undefined, platform)).status, 200);
      assert.equal((await call('GET', adminPath, undefined, restaurantRoles.owner)).status, 403);
      assert.equal((await call('GET', adminPath)).status, 401);
      const profile = await call('GET', adminPath, undefined, platform); assert.equal(JSON.stringify(profile.body).includes('passwordHash'), false);
      const refUser = ref('platformUsers', digest(platformLogin));
      await refUser.update({ capabilities: require('../security').PLATFORM_ROLES.platform_admin });
      assert.equal((await call('GET', adminPath, undefined, platform)).status, 403);
      await platformSecurity.recoverPlatform({ login: platformLogin, password, expectedVersion: u.version, capabilities: fullCaps, reason: 'Explicit legacy scope authorization', verificationReference: 'Disposable operator identity review' }, true);
      assert.equal((await call('GET', '/api/platform/auth/session', undefined, platform)).status, 401);
      platform = await login(platformLogin, password, 'platform');
      await assert.rejects(platformSecurity.recoverPlatform({ login: platformLogin, password, expectedVersion: await adminVersion(digest(platformLogin)), capabilities: fullCaps, reason: 'Reject repeated authority bootstrap', verificationReference: 'Disposable operator identity review' }, true), e => e.code === 'AUTHORITY_EXISTS');
    });
    await t.test('01C-B final recovery administrator, self escalation and unauthorized mutations fail closed', async () => {
      assert.equal((await adminChange(digest(platformLogin), 'deactivate')).body.code, 'FINAL_ADMINISTRATOR');
      assert.equal((await adminChange(digest(platformLogin), 'capabilities', { capabilities: fullCaps })).body.code, 'SELF_CHANGE_DENIED');
      const email = `limited-${randomUUID()}@example.invalid`;
      const issued = await invitation(['platform.admins.read', 'platform.admins.invite'], { login: email }); assert.equal(issued.status, 200);
      limitedId = issued.body.userId;
      assert.equal((await consume('invite', issued.body.handoffToken)).status, 200);
      limited = await login(email, password, 'platform');
      assert.equal((await call('GET', adminPath, undefined, limited)).status, 200);
      assert.equal((await call('GET', '/api/platform/clients', undefined, limited)).status, 403);
      assert.equal((await invitation(fullCaps, {}, limited)).body.code, 'CAPABILITY_ESCALATION');
      assert.equal((await adminChange(digest(platformLogin), 'deactivate', {}, limited)).status, 403);
      assert.equal((await adminChange(limitedId, 'capabilities', { capabilities: fullCaps }, limited)).status, 403);
      assert.equal((await invitation([], {}, restaurantRoles.owner)).status, 403);
      // Invitation capability works without any client-management permission.
      const child = await invitation(['platform.admins.read'], {}, limited); assert.equal(child.status, 200);
    });
    await t.test('01C-B invitation lost response returns durable receipt without raw token; reissue rotates it; concurrent acceptance is single-use', async () => {
      secondLogin = `second-${randomUUID()}@example.invalid`;
      const body = { commandId: randomUUID(), login: secondLogin, name: 'Second recovery administrator', capabilities: fullCaps, reason: 'Private verified identity handoff' };
      const issued = await call('POST', `${adminPath}/invite`, body, platform); assert.equal(issued.status, 200); secondId = issued.body.userId;
      const raw = issued.body.handoffToken;
      const stored = await read('platformIdentityTokens', digest(raw)); assert.equal(stored.userId, secondId);
      assert.equal(JSON.stringify(stored).includes(raw), false);
      const again = await call('POST', `${adminPath}/invite`, body, platform); assert.equal(again.body.replayed, true); assert.equal(again.body.handoffToken, undefined);
      assert.equal((await invitation(fullCaps, { login: secondLogin })).body.code, 'IDENTITY_CONFLICT');
      const rotated = await adminChange(secondId, 'reinvite'); assert.equal(rotated.status, 200);
      assert.equal((await consume('invite', raw)).status, 410);
      const results = await Promise.all([consume('invite', rotated.body.handoffToken), consume('invite', rotated.body.handoffToken)]);
      assert.deepEqual(results.map(r => r.status).sort(), [200, 410]);
      assert.equal((await consume('invite', rotated.body.handoffToken)).status, 410);
      second = await login(secondLogin, password, 'platform');
      const serialized = JSON.stringify((await db.collection('platformAudit').get()).docs.map(d => d.data()));
      assert.equal(serialized.includes(raw), false); assert.equal(serialized.includes(rotated.body.handoffToken), false);
      assert.equal((await call('POST', `${adminPath}/invite`, { ...body, name: 'Conflicting retry' }, platform)).status, 409);
    });
    await t.test('01C-B invitation expiry, weak password, wrong Origin and inactive issuer deny acceptance', async () => {
      const item = await invitation(['platform.admins.read']); assert.equal(item.status, 200);
      assert.equal((await consume('invite', item.body.handoffToken, 'short')).status, 400);
      assert.equal((await call('POST', '/api/platform/auth/accept-invitation', { token: item.body.handoffToken, password }, null, { Origin: 'https://foreign.invalid' })).status, 403);
      await ref('platformIdentityTokens', digest(item.body.handoffToken)).update({ expiresAt: new Date(0) });
      assert.equal((await consume('invite', item.body.handoffToken)).status, 410);
      const next = await invitation(['platform.admins.read'], {}, second); assert.equal(next.status, 200);
      await adminChange(secondId, 'capabilities', { capabilities: fullCaps });
      assert.equal((await consume('invite', next.body.handoffToken)).status, 410);
      second = await login(secondLogin, password, 'platform');
    });
    await t.test('01C-B capability version conflicts, atomic audit rollback and duplicate commands', async () => {
      const body = { commandId: randomUUID(), expectedVersion: await adminVersion(limitedId), capabilities: ['platform.admins.read'], reason: 'Remove invitation authority safely' };
      const auditId = digest(JSON.stringify(['administrator-capabilities', digest(platformLogin), body.commandId]));
      await ref('platformAudit', auditId).create({ event: 'synthetic_collision', createdAt: new Date() });
      const before = await read('platformUsers', limitedId);
      assert.equal((await call('POST', `${adminPath}/${limitedId}/capabilities`, body, platform)).status, 503);
      assert.deepEqual(await read('platformUsers', limitedId), before); assert.equal(await read('platformCommands', auditId), undefined);
      await ref('platformAudit', auditId).delete();
      const results = await Promise.all([call('POST', `${adminPath}/${limitedId}/capabilities`, body, platform), call('POST', `${adminPath}/${limitedId}/capabilities`, body, platform)]);
      assert.ok(results.every(r => r.status === 200)); assert.equal(results.filter(r => r.body.replayed).length, 1);
      assert.equal((await call('POST', `${adminPath}/${limitedId}/capabilities`, { ...body, commandId: randomUUID() }, platform)).body.code, 'VERSION_CONFLICT');
      assert.equal((await call('GET', adminPath, undefined, limited)).status, 401);
    });
    await t.test('01C-B recovery is scoped, digest-only, expiring and single-use; password reset revokes sessions', async () => {
      const before = await read('platformUsers', secondId);
      const issued = await adminChange(secondId, 'recovery'); assert.equal(issued.status, 200);
      assert.equal((await call('GET', adminPath, undefined, second)).status, 401);
      const fresh = await login(secondLogin, password, 'platform');
      const nextPassword = randomBytes(24).toString('base64url');
      assert.equal((await consume('recovery', issued.body.handoffToken, nextPassword)).status, 200);
      assert.equal((await consume('recovery', issued.body.handoffToken, nextPassword)).status, 410);
      assert.equal((await call('GET', adminPath, undefined, fresh)).status, 401);
      assert.deepEqual((await read('platformUsers', secondId)).capabilities, before.capabilities);
      second = await login(secondLogin, nextPassword, 'platform');
      const expired = await adminChange(secondId, 'recovery');
      await ref('platformIdentityTokens', digest(expired.body.handoffToken)).update({ expiresAt: new Date(0) });
      assert.equal((await consume('recovery', expired.body.handoffToken)).status, 410);
      // Trusted-host recovery changes the password, never privilege or account status.
      await platformSecurity.recoverPlatform({ login: secondLogin, password, reason: 'Verified operator credential recovery', verificationReference: 'Disposable identity verification reference', expectedVersion: await adminVersion(secondId) });
      second = await login(secondLogin, password, 'platform');
      assert.deepEqual((await read('platformUsers', secondId)).capabilities, before.capabilities);
    });
    await t.test('01C-B audit filtering/detail/history is privileged and cursor scoped', async () => {
      const page = await call('GET', '/api/platform/audit?category=administrators&limit=2', undefined, platform); assert.equal(page.status, 200); assert.equal(page.body.items.length, 2);
      assert.ok(page.body.items.every(e => e.category === 'administrators'));
      const next = await call('GET', `/api/platform/audit?category=administrators&limit=2&cursor=${page.body.nextCursor}`, undefined, platform);
      assert.equal(next.status, 200); assert.ok(next.body.items.every(e => !page.body.items.some(a => a.id === e.id)));
      const target = await call('GET', `/api/platform/audit?targetUserId=${secondId}`, undefined, platform); assert.ok(target.body.items.every(e => e.targetUserId === secondId));
      const foreignCursor = page.body.items.find(e => e.targetUserId !== secondId);
      if (foreignCursor) assert.equal((await call('GET', `/api/platform/audit?targetUserId=${secondId}&cursor=${foreignCursor.id}`, undefined, platform)).status, 400);
      assert.equal((await call('GET', `/api/platform/audit/${page.body.items[0].id}`, undefined, platform)).status, 200);
      assert.equal((await call('GET', '/api/platform/audit', undefined, restaurantRoles.owner)).status, 403);
    });
    await t.test('01C-B concurrent final-administrator removals cannot eliminate recovery authority; disabled recovery fails', async () => {
      const firstId = digest(platformLogin), firstVersion = await adminVersion(firstId), secondVersion = await adminVersion(secondId);
      const [a, b] = await Promise.all([
        adminChange(secondId, 'deactivate', { expectedVersion: secondVersion }, platform),
        adminChange(firstId, 'deactivate', { expectedVersion: firstVersion }, second),
      ]);
      assert.equal([a, b].filter(r => r.status === 200).length, 1);
      const firstActive = (await read('platformUsers', firstId)).enabled;
      const survivor = firstActive ? platform : second, disabledId = firstActive ? secondId : firstId;
      assert.equal((await adminChange(disabledId, 'recovery', {}, survivor)).body.code, 'RECOVERY_UNAVAILABLE');
      const disabledLogin = firstActive ? secondLogin : platformLogin;
      await assert.rejects(platformSecurity.recoverPlatform({ login: disabledLogin, password, reason: 'Cannot bypass deliberate revocation', verificationReference: 'Disposable identity verification', expectedVersion: await adminVersion(disabledId) }), e => e.code === 'RECOVERY_UNAVAILABLE');
      assert.equal((await adminChange(firstActive ? firstId : secondId, 'deactivate', {}, survivor)).body.code, 'FINAL_ADMINISTRATOR');
      // Restore fixture only for the preserved legacy logout test, not as a product recovery path.
      if (!firstActive) await ref('platformUsers', firstId).update({ enabled: true });
      platform = await login(platformLogin, password, 'platform');
    });
    await t.test('platform logout, expiry, version revocation and unsupported future roles fail closed', async () => {
      const current = await platformSecurity.authenticate(platform.cookie.split('=')[1]);
      const userRef = ref('platformUsers', current.userId), user = (await userRef.get()).data();
      await userRef.update({ role: 'platform_super_admin' }); assert.equal((await call('GET', '/api/platform/plans', undefined, platform)).status, 401);
      await userRef.update({ role: user.role, enabled: false }); assert.equal((await call('GET', '/api/platform/plans', undefined, platform)).status, 401);
      await userRef.update({ enabled: true });
      const sessionRef = ref('platformSessions', current.sessionId), session = (await sessionRef.get()).data();
      await sessionRef.update({ expiresAt: new Date(0) }); assert.equal((await call('GET', '/api/platform/plans', undefined, platform)).status, 401);
      await sessionRef.update({ expiresAt: session.expiresAt });
      assert.equal((await call('POST', '/api/platform/auth/logout-all', {}, platform)).status, 200);
      assert.equal((await call('GET', '/api/platform/plans', undefined, platform)).status, 401);
      platform = await login(platformLogin, password, 'platform');
      assert.equal((await call('POST', '/api/platform/auth/logout', {}, platform)).status, 200);
      assert.equal((await call('GET', '/api/platform/plans', undefined, platform)).status, 401);
      assert.equal((await call('GET', '/api/auth/session', undefined, owner)).status, 200);
    });
  } finally {
    for (const socket of sockets) socket.disconnect(); await application?.close();
    if (initialIpRate) await ipRateRef.set(initialIpRate); else await ipRateRef.delete();
    await runtime.close();
  }
});
