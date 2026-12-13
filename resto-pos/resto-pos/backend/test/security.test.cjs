'use strict';
const { applicationForRole, fixtureApplication } = require('./application-fixture.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID, randomBytes } = require('node:crypto');
const { loadRuntimeConfig, initializeDatabase } = require('../config/runtime');
const { createSecurity, hashPassword, verifyPassword, capabilities, requireCapability, digest, SESSION_MS } = require('../security');

test('credential/session service uses actual disposable Firestore and preserves historical profiles', { timeout: 90000 }, async t => {
  const runtime = initializeDatabase(loadRuntimeConfig());
  const db = runtime.db;
  const suffix = randomUUID();
  const tenant = `security-${suffix}`;
  const profileId = `admin-${suffix}`;
  const login = `owner-${suffix}@example.invalid`;
  const password = randomBytes(24).toString('base64url');
  let currentTime = Date.now();
  const security = createSecurity({ db, config: loadRuntimeConfig(), now: () => currentTime });
  const request = body => ({ body, socket: { remoteAddress: `test-${suffix}` }, headers: { origin: 'http://localhost:5173', 'x-reztro-client': 'admin' } });
  const response = () => ({ cookies: [], cookie(name, raw, options) { this.cookies.push({ name, raw, options }); }, set() {}, clearCookie() {} });
  let identity; let auth; let raw;
  const loggedIn = async () => {
    const res = response();
    const data = await security.login(request({ email: login, password }), res);
    return { data, raw: res.cookies[0].raw, cookie: res.cookies[0] };
  };
  const sessionRequest = session => ({ ...request({}), headers: { origin: 'http://localhost:5173',
    cookie: `${security.cookieNameFor('admin')}=${session}`, 'x-reztro-client': 'admin', 'x-reztro-csrf': security.csrfFor(session) } });
  try {
    await db.collection('admins').doc(profileId).set({ restaurantId: tenant, name: 'Synthetic owner',
      restaurantName: 'Synthetic restaurant', password: 'legacy-value-must-not-authenticate', historicalMarker: suffix });
    await t.test('salted scrypt accepts only the correct password', async () => {
      const first = await hashPassword(password); const second = await hashPassword(password);
      assert.notEqual(first, second);
      assert.equal(await verifyPassword(password, first), true);
      assert.equal(await verifyPassword('wrong-password', first), false);
      assert.equal(await verifyPassword(password, password), false);
      await assert.rejects(hashPassword('short'), { status: 400 });
    });
    await t.test('controlled provisioning resets credentials and preserves profile/history', async () => {
      identity = await security.provision({ login, password, restaurantId: tenant, role: 'owner', adminId: profileId,
        reason: 'Synthetic controlled owner provisioning' }, null, true);
      const profile = (await db.collection('admins').doc(profileId).get()).data();
      assert.equal(profile.password, undefined); assert.equal(profile.historicalMarker, suffix);
      assert.equal(profile.restaurantName, 'Synthetic restaurant');
      await assert.rejects(security.provision({ login, password, restaurantId: tenant, role: 'owner', adminId: profileId,
        reason: 'Unauthenticated attempt' }, null), { status: 401 });
    });
    await t.test('valid login produces opaque HttpOnly session; password errors do not authenticate', async () => {
      auth = await loggedIn(); raw = auth.raw;
      assert.match(raw, /^[a-f0-9]{64}$/);
      assert.equal(auth.cookie.options.httpOnly, true);
      assert.equal(auth.cookie.options.sameSite, 'strict');
      assert.equal(auth.cookie.options.secure, false);
      assert.equal(createSecurity({ db, config: { ...loadRuntimeConfig(), local: false } }).cookieOptions.secure, true);
      assert.equal(auth.data.principal.restaurantId, tenant);
      assert.equal(auth.data.principal.role, 'owner');
      assert.equal(JSON.stringify(auth.data).includes(raw), false);
      assert.equal(JSON.stringify(auth.data).includes('passwordHash'), false);
      const stored = (await db.collection('authSessions').doc(digest(raw)).get()).data();
      assert.equal(stored.userId, identity.userId);
      assert.equal(stored.restaurantId, tenant);
      assert.equal(JSON.stringify(stored).includes(raw), false);
      await assert.rejects(security.login(request({ email: login, password: 'wrong-password' }), response()), { status: 401 });
      await assert.rejects(security.login(request({ email: login, phone: '1234567890' }), response()), { status: 401 });
    });
    await t.test('trusted principal and explicit capabilities do not inherit client roles', async () => {
      const principal = await security.authenticate(raw);
      assert.equal(principal.authenticated, true); assert.equal(principal.revoked, false);
      assert.equal(principal.userId, identity.userId);
      assert.equal(Object.isFrozen(principal), true);
      for (const role of ['waiter', 'kitchen', 'helper', 'cleaner', 'guest']) {
        assert.equal(capabilities(role).includes('payment.settle'), false);
        assert.throws(() => requireCapability({ capabilities: capabilities(role) }, 'access.manage'), { status: 403 });
      }
      assert.equal(capabilities('waiter', ['payment.settle']).includes('payment.settle'), true);
      assert.equal(capabilities('manager').includes('payment.settle'), true);
      assert.throws(() => capabilities('helper', ['payment.settle']), { status: 403 });
      assert.throws(() => requireCapability(null, 'access.manage'), { status: 401 });
    });
    await t.test('CSRF and untrusted/missing origins are rejected', async () => {
      security.csrf(sessionRequest(raw), raw);
      for (const headers of [{ origin: 'http://untrusted.invalid' }, {}, { origin: 'http://localhost:5173' },
        { origin: 'http://localhost:5173', 'x-reztro-csrf': 'a'.repeat(64) }]) {
        assert.throws(() => security.csrf({ headers }, raw), { status: 403 });
      }
    });
    await t.test('logout and user-wide revocation invalidate issued sessions', async () => {
      await security.logout(sessionRequest(raw), response());
      await assert.rejects(security.authenticate(raw), { status: 401 });
      const first = await loggedIn(); const second = await loggedIn();
      await security.logout(sessionRequest(first.raw), response(), true);
      await assert.rejects(security.authenticate(first.raw), { status: 401 });
      await assert.rejects(security.authenticate(second.raw), { status: 401 });
    });
    await t.test('expiry, invalid sessions and disabled accounts fail closed', async () => {
      const active = await loggedIn();
      currentTime += SESSION_MS + 1;
      await assert.rejects(security.authenticate(active.raw), { status: 401 });
      await assert.rejects(security.authenticate(randomBytes(32).toString('hex')), { status: 401 });
      currentTime -= SESSION_MS + 1;
      const principal = await security.authenticate(active.raw);
      await assert.rejects(security.disable(identity.userId, principal, 'Synthetic last owner guard'), { code: 'OWNER_PROTECTED' });
      const backup = db.collection('admins').doc();
      await backup.create({ restaurantId: tenant, name: 'Synthetic backup owner' });
      await security.provision({ login: `backup-${suffix}@example.invalid`, password, restaurantId: tenant, role: 'owner',
        adminId: backup.id, reason: 'Synthetic backup owner provisioning' }, null, true);
      await security.disable(identity.userId, principal, 'Synthetic disable test');
      await assert.rejects(security.authenticate(active.raw), { status: 401 });
      await assert.rejects(security.login(request({ email: login, password }), response()), { status: 401 });
      assert.equal((await db.collection('admins').doc(profileId).get()).exists, true);
    });
    await t.test('operator CLI reset revokes prior credentials/sessions, preserves history and fails closed', async () => {
      const { spawnSync } = require('node:child_process');
      const path = require('node:path');
      const nextPassword = randomBytes(24).toString('base64url');
      const args = ['--require', path.resolve(__dirname, 'network-guard.cjs'), path.resolve(__dirname, '../scripts/provision-account.cjs'), '--bootstrap-owner', 'test'];
      const input = { login, password, restaurantId: tenant, role: 'owner', adminId: profileId, reason: 'Synthetic CLI controlled recovery' };
      const run = (value, argv = args, env = process.env) => spawnSync(process.execPath, argv, { input: JSON.stringify(value), env, encoding: 'utf8', timeout: 20000 });
      const created = run(input); assert.equal(created.status, 0, 'CLI must provision against the emulator');
      const before = await loggedIn();
      const reset = run({ ...input, password: nextPassword }); assert.equal(reset.status, 0, 'CLI must reset against the emulator');
      assert.equal((reset.stdout + reset.stderr).includes(nextPassword), false);
      assert.equal((reset.stdout + reset.stderr).includes(login), false);
      await assert.rejects(security.authenticate(before.raw), { status: 401 });
      await assert.rejects(security.login(request({ login, password }), response()), { status: 401 });
      const verified = await security.login(request({ login, password: nextPassword }), response());
      assert.equal(verified.principal.role, 'owner');
      const profile = (await db.collection('admins').doc(profileId).get()).data();
      assert.equal(profile.historicalMarker, suffix); assert.equal(profile.password, undefined);
      assert.notEqual(run({ ...input, capabilities: ['access.manage'] }).status, 0);
      assert.notEqual(run(input, [...args.slice(0, -1), 'production']).status, 0);
      const missing = { ...process.env }; delete missing.FIRESTORE_EMULATOR_HOST;
      assert.notEqual(run(input, args, missing).status, 0);
    });
    await t.test('shared rate limits reject excess attempts and reset only after their window', async () => {
      const key = `audit-window-${suffix}`;
      await security.limit(key, 2); await security.limit(key, 2);
      await assert.rejects(security.limit(key, 2), { status: 429 });
      currentTime += 15 * 60 * 1000 + 1;
      await security.limit(key, 2);
      currentTime -= 15 * 60 * 1000 + 1;
    });
    await t.test('security audit contains events without credentials/session secrets', async () => {
      const logs = await db.collection('securityAudit').where('restaurantId', '==', tenant).get();
      assert.ok(logs.size >= 5);
      const serialized = JSON.stringify(logs.docs.map(d => d.data()));
      assert.equal(serialized.includes(password), false);
      assert.equal(serialized.includes(raw), false);
    });
  } finally { await runtime.close(); }
});

test('restaurant account writes require current owner authority at commit', { timeout: 120000 }, async t => {
  const config = loadRuntimeConfig(), runtime = initializeDatabase(config), db = runtime.db;
  const security = createSecurity({ db, config });
  const password = randomBytes(24).toString('base64url');
  const nextPassword = randomBytes(24).toString('base64url');
  const reason = 'Disposable account management verification';
  const accountsPath = '/api/auth/accounts';
  let app, base, armed;
  const wrapped = new Proxy(db, { get(target, key) {
    if (key === 'runTransaction') return (fn, ...options) => {
      const control = armed; armed = null;
      if (!control) return target.runTransaction(fn, ...options);
      return target.runTransaction(async tx => {
        control.attempts++;
        if (control.attempts === 1 && control.mode === 'retry') {
          await fn(tx);
          const error = new Error('Synthetic Firestore ABORTED before commit'); error.code = 10;
          throw error;
        }
        if (control.attempts === 1 && control.mode === 'after-reads') {
          const result = await fn(tx);
          control.entered.resolve(); await control.release.promise;
          return result;
        }
        control.entered.resolve(); await control.release.promise;
        return fn(tx);
      }, ...options);
    };
    const value = Reflect.get(target, key); return typeof value === 'function' ? value.bind(target) : value;
  } });
  async function call(path, body, auth) {
    const response = await fetch(base + path, { method: 'POST', headers: { Origin: config.origins[0],
      'Content-Type': 'application/json', 'X-Reztro-Client': fixtureApplication(auth.cookie), Cookie: auth.cookie, 'X-Reztro-CSRF': auth.csrf }, body: JSON.stringify(body) });
    return { status: response.status, data: await response.json() };
  }
  async function login(email, secret, application = 'admin') {
    let name, raw;
    const result = await security.login({ body: { login: email, password: secret }, headers: { origin: config.origins[0], 'x-reztro-client': application },
      socket: { remoteAddress: '127.0.0.42' } }, { set() {}, cookie(key, value) { name = key; raw = value; } });
    return { cookie: `${name}=${raw}`, csrf: result.csrfToken, principal: await security.authenticate(raw) };
  }
  async function setupOwner() {
    const id = `rst_${randomUUID()}`, email = `${id}@example.invalid`;
    const tenant = db.collection('restaurantTenants').doc(id);
    await tenant.set({ restaurantId: id, status: 'active', setupStatus: 'complete', version: 1 });
    await db.collection('tenantSubscriptions').doc(id).set({ restaurantId: id, plan: 'STANDARD', subscriptionStatus: 'configured' });
    const admin = db.collection('admins').doc();
    await admin.set({ restaurantId: id });
    await security.provision({ restaurantId: id, login: email, password, role: 'owner', adminId: admin.id, reason }, null, true);
    const auth = await login(email, password);
    return { id, tenant, auth, session: db.collection('authSessions').doc(auth.principal.sessionId),
      membership: db.collection('memberships').doc(auth.principal.membershipId) };
  }
  async function staff(owner, existing) {
    const profile = db.collection('staff').doc(), email = `${profile.id.toLowerCase()}@example.invalid`;
    const user = db.collection('authUsers').doc(digest(email));
    const membership = db.collection('memberships').doc(digest(`${user.id}:${owner.id}`));
    await profile.set({ restaurantId: owner.id, historicalMarker: 'retain', password: 'synthetic legacy field' });
    const body = { login: email, password, role: 'waiter', staffId: profile.id, reason };
    if (existing) assert.equal((await call(accountsPath, body, owner.auth)).status, 201);
    return { body, user, membership, profile };
  }
  const records = async target => {
    const docs = await db.getAll(target.user, target.membership, target.profile);
    const audit = await db.collection('securityAudit').where('targetUserId', '==', target.user.id).get();
    return { docs: docs.map(doc => doc.data()), audit: audit.docs.map(doc => doc.id).sort() };
  };
  const disable = (target, owner) => call(`${accountsPath}/${target.user.id}/disable`, { reason }, owner.auth);
  async function paused(mode, start, verify) {
    const control = { mode, attempts: 0, entered: Promise.withResolvers(), release: Promise.withResolvers() };
    armed = control;
    const pending = start();
    try {
      await Promise.race([control.entered.promise, pending.then(result => assert.fail(`Completed before commit barrier (${result.status})`))]);
      await verify(pending, control);
    } finally {
      control.release.resolve(); armed = null;
      await pending;
    }
  }
  try {
    app = require('../server').createApplication({ db: wrapped, config });
    await new Promise(resolve => app.httpServer.listen(0, '127.0.0.1', resolve));
    base = `http://127.0.0.1:${app.httpServer.address().port}`;
    const owner = await setupOwner(), other = await setupOwner();
    const cases = [
      ['suspension', owner.tenant, { status: 'suspended' }, 401, 'TENANT_UNAVAILABLE'],
      ['session revocation', owner.session, { revokedAt: new Date() }, 401, 'UNAUTHENTICATED'],
      ['role downgrade', owner.membership, { role: 'manager' }, 403, 'FORBIDDEN'],
      ['membership version change', owner.membership, { version: 2 }, 401, 'UNAUTHENTICATED'],
    ];
    for (const operation of ['provision', 'reset', 'disable']) {
      const target = await staff(owner, operation !== 'provision');
      const start = () => operation === 'disable' ? disable(target, owner) :
        call(accountsPath, { ...target.body, password: nextPassword, role: 'cashier' }, owner.auth);
      for (const [label, authority, change, status, code] of cases) {
        await t.test(`${operation} leaves identity, membership, profile and success audit unchanged after ${label}`, async () => {
          const before = await records(target), previous = (await authority.get()).data();
          try {
            await paused('before-reads', start, async (pending, control) => {
              await authority.update(change);
              control.release.resolve();
              const result = await pending;
              assert.equal(result.status, status); assert.equal(result.data.code, code);
              assert.deepEqual(await records(target), before);
            });
          } finally { await authority.set(previous); }
        });
      }
      await t.test(`${operation} revalidates after an aborted transaction attempt`, async () => {
        const before = await records(target), previous = (await owner.session.get()).data();
        try {
          await paused('retry', start, async (pending, control) => {
            await owner.session.update({ revokedAt: new Date() });
            control.release.resolve();
            assert.equal((await pending).status, 401);
            assert.equal(control.attempts, 2);
            assert.deepEqual(await records(target), before);
          });
        } finally { await owner.session.set(previous); }
      });
      await t.test(`${operation} cannot commit after concurrent authority revocation`, async () => {
        const before = await records(target), previous = (await owner.session.get()).data();
        try {
          await paused('after-reads', start, async (pending, control) => {
            const readingActor = Promise.withResolvers();
            const revoked = db.runTransaction(async tx => {
              const read = tx.get(owner.session);
              readingActor.resolve();
              await read;
              tx.update(owner.session, { revokedAt: new Date() });
            });
            await readingActor.promise;
            control.release.resolve();
            const [result, revokedAt] = await Promise.all([pending, revoked.then(() => owner.session.get().then(doc => doc.updateTime))]);
            if (result.status === 401) {
              assert.deepEqual(await records(target), before);
            } else {
              assert.equal(result.status, operation === 'disable' ? 200 : 201);
              const committed = (await target.user.get()).updateTime;
              assert.ok(committed.valueOf() <= revokedAt.valueOf(), 'authorized write committed before revocation');
              assert.equal((await records(target)).audit.length, before.audit.length + 1);
            }
          });
        } finally { await owner.session.set(previous); }
      });
    }
    await t.test('target ownership is reread before writing an admitted account request', async () => {
      const createTarget = await staff(owner, false), disableTarget = await staff(owner, true);
      const operations = [
        [createTarget, createTarget.profile, () => call(accountsPath, createTarget.body, owner.auth)],
        [disableTarget, disableTarget.membership, () => disable(disableTarget, owner)],
      ];
      for (const [target, ownership, start] of operations) {
        const previous = (await ownership.get()).data();
        try {
          await paused('before-reads', start, async (pending, control) => {
            await ownership.update({ restaurantId: other.id });
            const afterOwnershipChange = await records(target);
            control.release.resolve();
            assert.equal((await pending).status, 403);
            assert.deepEqual(await records(target), afterOwnershipChange);
          });
        } finally { await ownership.set(previous); }
      }
    });
    await t.test('a current owner can provision, reset and disable only an owned account', async () => {
      const owned = await staff(owner, true), foreign = await staff(other, true);
      const before = await records(foreign);
      assert.equal((await call(accountsPath, foreign.body, owner.auth)).status, 403);
      assert.equal((await disable(foreign, owner)).status, 403);
      assert.deepEqual(await records(foreign), before);
      const prior = await login(owned.body.login, password, 'staff-dashboard');
      await paused('retry', () => call(accountsPath, { ...owned.body, password: nextPassword, role: 'cashier' }, owner.auth),
        async (pending, control) => {
          control.release.resolve();
          assert.equal((await pending).status, 201);
          assert.equal(control.attempts, 2);
          assert.equal((await owned.user.get()).data().version, 2);
          assert.equal((await owned.membership.get()).data().version, 2);
        });
      assert.equal((await owned.profile.get()).data().historicalMarker, 'retain');
      assert.equal((await owned.membership.get()).data().role, 'cashier');
      const priorToken = prior.cookie.split('=')[1];
      await assert.rejects(security.authenticate(priorToken), { status: 401 });
      const current = await login(owned.body.login, nextPassword, 'staff-dashboard');
      assert.equal(current.principal.role, 'cashier');
      assert.equal((await disable(owned, owner)).status, 200);
      await assert.rejects(security.authenticate(current.cookie.split('=')[1]), { status: 401 });
      assert.equal((await owned.user.get()).data().enabled, false);
      assert.equal((await owned.membership.get()).data().restaurantId, owner.id);
      assert.equal((await owned.profile.get()).exists, true);
      assert.equal((await records(owned)).audit.length, 3);
    });
  } finally {
    if (app) await app.close();
    await runtime.close();
  }
});

test('actual HTTP routes enforce two-tenant roles, guest scope and legitimate workflows', { timeout: 120000 }, async t => {
  const runtime = initializeDatabase(loadRuntimeConfig());
  const db = runtime.db; const config = loadRuntimeConfig();
  const service = createSecurity({ db, config });
  const suffix = randomUUID(); const a = `a-${suffix}`; const b = `b-${suffix}`;
  const password = randomBytes(24).toString('base64url');
  const app = require('../server').createApplication({ db, config });
  await new Promise(resolve => app.httpServer.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${app.httpServer.address().port}`;
  async function call(method, path, body, session, headers = {}) {
    if (body && (path === '/api/orders' || path === '/api/sessions/join' || path.endsWith('/regenerate-qr'))) body = { commandId: randomUUID(), ...body };
    const response = await fetch(base + path, { method, headers: { Origin: config.origins[0], 'X-Reztro-Client': fixtureApplication(session?.cookie, path),
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(session ? { Cookie: session.cookie, 'X-Reztro-CSRF': session.csrf,
        ...(session.tableSessionId ? { 'X-Reztro-Client': 'guest', 'X-Reztro-Session': session.tableSessionId } : {}) } : {}), ...headers },
      body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: response.status, data: await response.json(), cookies: response.headers.getSetCookie() };
  }
  function session(result, tableSessionId) { return { cookie: result.cookies.map(c => c.split(';')[0]).join('; '), csrf: result.data.csrfToken, tableSessionId }; }
  async function login(email, role = 'owner') { const result = await call('POST', '/api/auth/admin-login', { email, password }, null, { 'X-Reztro-Client': applicationForRole(role) }); assert.equal(result.status, 200); return session(result); }
  async function fixture(tenant) {
    const adminId = `admin-${tenant}`; const login = `${tenant}@example.invalid`;
    await db.collection('admins').doc(adminId).set({ restaurantId: tenant, restaurantName: 'Synthetic restaurant', restaurantTimezone: 'UTC', historicalMarker: suffix });
    await service.provision({ login, password, restaurantId: tenant, role: 'owner', adminId, reason: 'Synthetic HTTP owner fixture' }, null, true);
    const tableId = `table-${tenant}`; const qrToken = randomBytes(16).toString('hex');
    await db.collection('areas').doc(`area-${tenant}`).set({ restaurantId: tenant, name: 'Floor' });
    await db.collection('tables').doc(tableId).set({ restaurantId: tenant, tableName: 'T1', area: 'Floor', areaId: `area-${tenant}`, qrToken });
    await db.collection('categories').doc(`cat-${tenant}`).set({ restaurantId: tenant, name: 'Food' });
    await db.collection('menuItems').doc(`item-${tenant}`).set({ restaurantId: tenant, name: 'Meal', price: '₹10', category: `cat-${tenant}`, inStock: true, ingredients: [{ name: 'private recipe' }] });
    return { adminId, login, tableId, qrToken };
  }
  try {
    const fa = await fixture(a); const fb = await fixture(b);
    const ownerA = await login(fa.login); const ownerB = await login(fb.login);
    const actorA = await service.authenticate(ownerA.cookie.split('=')[1]);
    const actors = {};
    for (const role of ['waiter', 'kitchen', 'manager', 'cashier', 'helper', 'cleaner']) {
      const staffId = `${role}-${suffix}`; const email = `${role}-${suffix}@example.invalid`;
      await db.collection('staff').doc(staffId).set({ restaurantId: a, name: role, employeeId: staffId, role, isActive: false });
      await service.provision({ login: email, password, restaurantId: a, role, staffId, reason: 'Synthetic HTTP staff fixture' }, actorA);
      actors[role] = await login(email, role);
      await db.collection('staffAssignments').add({ restaurantId: a, staffId, areaId: `area-${a}`, scopeType: 'table', tableDocId: fa.tableId, date: new Date().toISOString().slice(0, 10), isHelper: false });
    }
    let guest; let guestB; let orderId;
    await t.test('all protected/deferred registrations deny requests without authentication', async () => {
      const { POLICIES } = require('../security-policy');
      for (const [key, policy] of POLICIES) {
        if (!['PROTECTED', 'DEFERRED_DISABLED'].includes(policy.classification)) continue;
        const [method, path] = key.split(' ');
        const concrete = path.replace(/:[A-Za-z]+/g, 'untrusted');
        const result = await call(method, concrete, method === 'GET' ? undefined : {});
        assert.equal(result.status, 401, key);
      }
    });
    await t.test('owner can manage own category; foreign path/body/query/document are rejected', async () => {
      assert.equal((await call('POST', `/api/categories/${a}`, { name: 'Authorized category' }, ownerA)).status, 201);
      assert.equal((await call('GET', `/api/admin/profile/${b}`, undefined, ownerA)).status, 403);
      assert.equal((await call('GET', `/api/admin/profile/${a}?restaurantId=${b}`, undefined, ownerA)).status, 403);
      assert.equal((await call('POST', `/api/categories/${a}`, { name: 'Forbidden', restaurantId: b }, ownerA)).status, 403);
      assert.equal((await call('DELETE', `/api/categories/${a}/cat-${b}`, undefined, ownerA)).status, 403);
      assert.equal((await db.collection('categories').doc(`cat-${b}`).get()).exists, true);
      assert.equal((await call('GET', `/api/admin/profile/${b}`, undefined, ownerB)).status, 200);
    });
    await t.test('staff roles cannot acquire owner authority; kitchen cannot read finance', async () => {
      for (const role of ['waiter', 'kitchen', 'cashier', 'helper', 'cleaner']) {
        assert.equal((await call('PUT', `/api/billing-config/${a}`, {}, actors[role])).status, 403, role);
        assert.equal((await call('POST', '/api/auth/accounts', { restaurantId: a, role: 'owner' }, actors[role])).status, 403, role);
      }
      assert.equal((await call('GET', `/api/billing-config/${a}`, undefined, actors.kitchen)).status, 403);
      assert.equal((await call('GET', `/api/staff/${a}`, undefined, actors.kitchen)).status, 403);
    });
    await t.test('QR discovery and capability issuance preserve scan-to-order without OTP', async () => {
      const discovery = await call('GET', `/api/tables/resolve/${fa.qrToken}`);
      assert.equal(discovery.status, 200); assert.equal(discovery.data.tableDocId, fa.tableId);
      assert.equal((await call('POST', '/api/sessions/join', { restaurantId: a, tableDocId: fa.tableId, tableName: 'T1', phone: '1234567890' }, null, { 'X-Reztro-Client': 'guest' })).status, 403);
      for (const [tenant, fixtureData] of [[a, fa], [b, fb]]) {
        const result = await call('POST', '/api/sessions/join', { restaurantId: tenant, tableDocId: fixtureData.tableId, qrToken: fixtureData.qrToken }, null, { 'X-Reztro-Client': 'guest' });
        assert.equal(result.status, 201);
        const auth = session(result, result.data.sessionId);
        if (tenant === a) guest = auth; else guestB = auth;
        assert.equal(result.data.session.participants, undefined); assert.equal(result.data.session.qrToken, undefined);
      }
      assert.equal((await call('POST', `/api/sessions/${guest.tableSessionId}/login`, { name: 'Synthetic guest', phone: '1234567890' }, guest)).status, 200);
      const menu = await call('GET', `/api/menu/${a}`);
      assert.equal(menu.status, 200); assert.equal(menu.data.items[0].ingredients, undefined);
      const order = await call('POST', '/api/orders', { restaurantId: a, tableNumber: 'T1', sessionId: guest.tableSessionId,
        items: [{ id: `item-${a}`, name: 'Meal', price: 10, quantity: 1 }], totalAmount: 10, name: 'Synthetic guest', phone: '1234567890' }, guest);
      assert.equal(order.status, 201); orderId = order.data._id;
      assert.equal(order.data.customerPhone, undefined);
      assert.equal((await db.collection('orders').doc(orderId).get()).data().restaurantId, a);
      const bill = await call('GET', `/api/sessions/${guest.tableSessionId}/bill`, undefined, guest);
      assert.equal(bill.status, 200); assert.equal(bill.data.orders.length, 1);
      assert.equal(bill.data.orders[0].customerPhone, undefined); assert.equal(bill.data.session.hostPhone, undefined);
    });
    await t.test('guest cannot change session/tenant or perform staff/admin operations', async () => {
      assert.equal((await call('GET', `/api/tables/active/${a}`, undefined, guest)).status, 403);
      assert.equal((await call('GET', `/api/sessions/${guestB.tableSessionId}/bill`, undefined, guest)).status, 403);
      assert.equal((await call('GET', `/api/staff/${a}`, undefined, guest)).status, 403);
      assert.equal((await call('PATCH', `/api/orders/${orderId}/status`, { status: 'Ready' }, guest)).status, 403);
      assert.equal((await call('POST', `/api/payments/${a}`, { orderIds: [orderId], tableNumber: 'T1' }, guest)).status, 403);
      assert.equal((await call('POST', '/api/orders', { restaurantId: a, sessionId: guest.tableSessionId, tableNumber: 'T1', items: [{ id: `item-${b}`, quantity: 1 }] }, guest)).status, 403);
    });
    await t.test('catalog editors retain and edit recipes only in their own tenant', async () => {
      const own = await call('GET', `/api/menu/${a}`, undefined, ownerA);
      assert.deepEqual(own.data.items[0].ingredients, [{ name: 'private recipe' }]);
      const foreign = await call('GET', `/api/menu/${b}`, undefined, ownerA);
      assert.equal(foreign.data.items[0].ingredients, undefined);
      const ingredients = [{ name: 'updated private recipe', weight: '10g' }];
      assert.equal((await call('PUT', `/api/menu/${a}/item-${a}`, { ingredients: JSON.stringify(ingredients) }, ownerA)).status, 200);
      assert.deepEqual((await db.collection('menuItems').doc(`item-${a}`).get()).data().ingredients, ingredients);
      assert.deepEqual((await call('GET', `/api/menu/${a}`, undefined, ownerA)).data.items[0].ingredients, ingredients);
      for (const path of [`/api/menu/${b}/item-${b}`, `/api/menu/${a}/item-${b}`]) {
        assert.equal((await call('PUT', path, { ingredients: JSON.stringify(ingredients) }, ownerA)).status, 403);
      }
      assert.deepEqual((await db.collection('menuItems').doc(`item-${b}`).get()).data().ingredients, [{ name: 'private recipe' }]);
      assert.equal((await call('GET', `/api/menu/${a}`, undefined, guest)).data.items[0].ingredients, undefined);
    });
    await t.test('session bills exclude malformed foreign references and private item fields', async () => {
      const ref = db.collection('orders').doc(`bad-reference-${suffix}`);
      await ref.set({ restaurantId: b, sessionId: guest.tableSessionId, tableNumber: 'T1', status: 'New', items: [{ id: 'foreign', quantity: 1, price: 500 }] });
      const ownOrder = db.collection('orders').doc(orderId);
      const originalItems = (await ownOrder.get()).data().items;
      await ownOrder.update({ items: originalItems.map(item => ({ ...item, privateRecipe: 'must-not-leak' })) });
      try {
        const bill = await call('GET', `/api/sessions/${guest.tableSessionId}/bill`, undefined, guest);
        assert.equal(bill.status, 200);
        assert.equal(bill.data.orders.some(o => o.restaurantId === b), false);
        assert.equal(bill.data.items.some(i => i.id === 'foreign'), false);
        assert.equal(JSON.stringify(bill.data).includes('must-not-leak'), false);
        assert.equal((await call('GET', `/api/sessions/${guestB.tableSessionId}/bill`, undefined, ownerA)).status, 403);
      } finally { await ref.delete(); await ownOrder.update({ items: originalItems }); }
    });
    await t.test('manager rebinds legacy scope, distinguishes All, and archives without transferring table history', async () => {
      const waiter = await service.authenticate(actors.waiter.cookie.split('=')[1]);
      const areaId = 'area-' + a, route = '/api/tables/' + a;
      async function createTable(name) {
        const result = await call('POST', route, { tableName: name, area: 'Floor', areaId }, ownerA);
        assert.equal(result.status, 201); return result.data.table;
      }
      const target = await createTable('All'), neighbor = await createTable('Neighbor');
      const grant = db.collection('staffAssignments').doc();
      const historical = { restaurantId: a, staffId: waiter.staffId, date: new Date().toISOString().slice(0, 10),
        area: 'Floor', tableId: 'All', assignedAt: 'original assignment' };
      await grant.create(historical);
      const tables = async () => {
        const result = await call('GET', '/api/tables/all/' + a, undefined, actors.waiter);
        assert.equal(result.status, 200); return result.data.tables.map(row => row.id);
      };
      const assign = (scopeType, tableDocId) => call('PUT', '/api/staff-assignments/' + grant.id, { areaId, scopeType, tableDocId }, ownerA);
      assert.ok(!(await tables()).includes(target.id));
      assert.equal((await assign('table', target.id)).status, 200);
      const reviews = await db.collection('securityAudit').where('assignmentId', '==', grant.id).get();
      assert.deepEqual(reviews.docs.map(doc => doc.data().previous), [historical]);
      assert.ok((await tables()).includes(target.id)); assert.ok(!(await tables()).includes(neighbor.id));
      assert.equal((await assign('area', null)).status, 200);
      assert.ok((await tables()).includes(neighbor.id));
      const unbound = db.collection('tables').doc();
      await unbound.create({ restaurantId: a, tableName: 'All', area: 'Historical floor' });
      assert.ok(!(await tables()).includes(unbound.id));
      assert.equal((await assign('table', unbound.id)).data.code, 'SCOPE_CONFIGURATION_REQUIRED');
      assert.equal((await unbound.get()).data().areaId, undefined);
      const bind = { areaId, scopeType: 'table', tableDocId: unbound.id, confirmAreaBinding: true };
      assert.equal((await call('PUT', '/api/staff-assignments/' + grant.id, bind, actors.waiter)).status, 403);
      assert.equal((await call('PUT', '/api/staff-assignments/' + grant.id, bind, actors.manager)).status, 200);
      assert.equal((await unbound.get()).data().areaId, areaId);
      assert.ok((await tables()).includes(unbound.id)); assert.ok(!(await tables()).includes(neighbor.id));
      assert.equal((await assign('area', null)).status, 200);
      assert.ok((await tables()).includes(unbound.id));
      assert.equal((await assign('table', target.id)).status, 200);
      assert.equal((await assign('table', fb.tableId)).status, 403);
      const unchanged = (await grant.get()).data();
      const renamed = await call('PATCH', route + '/' + target.id, { tableName: 'Window' }, ownerA);
      assert.equal(renamed.status, 200);
      const reused = await createTable('All');
      assert.ok(!(await tables()).includes(reused.id));
      assert.deepEqual((await grant.get()).data(), unchanged);
      const discovery = await call('GET', '/api/tables/resolve/' + target.qrToken);
      assert.equal(discovery.data.tableDocId, target.id); assert.equal(discovery.data.tableName, 'Window');
      const paid = db.collection('orders').doc(), payment = db.collection('payments').doc();
      const sale = { restaurantId: a, tableDocId: target.id, tableNumber: 'All', status: 'Paid', paymentId: payment.id, invoiceNumber: 'H1' };
      const ledger = { restaurantId: a, amountMinor: 1600, orderIds: [paid.id], invoiceNumber: 'H1' };
      await db.batch().create(paid, sale).create(payment, ledger).commit();
      const [archive, assignment] = await Promise.all([
        call('DELETE', route + '/' + target.id, undefined, ownerA), assign('table', target.id)
      ]);
      assert.equal(archive.status, 200); assert.ok([200, 403].includes(assignment.status));
      const newTable = await createTable('Window');
      assert.notEqual(newTable.id, target.id); assert.notEqual(newTable.qrToken, target.qrToken);
      assert.ok(!(await tables()).includes(newTable.id)); assert.ok(!(await tables()).includes(target.id));
      assert.equal((await call('GET', '/api/tables/resolve/' + target.qrToken)).status, 404);
      assert.equal((await call('POST', '/api/sessions/join', { restaurantId: a, tableDocId: target.id, qrToken: target.qrToken },
        null, { 'X-Reztro-Client': 'guest' })).status, 403);
      assert.deepEqual((await paid.get()).data(), sale); assert.deepEqual((await payment.get()).data(), ledger);
      assert.equal((await db.collection('tables').doc(target.id).get()).data().qrToken, null);
      await grant.delete();
    });
    await t.test('assignment display roles preserve CRUD without granting identity or capabilities', async () => {
      const waiter = await service.authenticate(actors.waiter.cookie.split('=')[1]);
      const memberRef = db.collection('memberships').doc(waiter.membershipId);
      const before = (await memberRef.get()).data();
      const payload = { staffId: waiter.staffId, staffName: 'Waiter display', role: 'Waiter', areaId: `area-${a}`, scopeType: 'table', tableDocId: fa.tableId,
        date: new Date().toISOString().slice(0, 10), time: '09:00', isHelper: false };
      const created = await call('POST', `/api/staff-assignments/${a}`, payload, ownerA);
      assert.equal(created.status, 201);
      const id = created.data.assignment.id;
      const path = `/api/staff-assignments/${id}`;
      assert.equal((await call('PUT', path, { ...payload, role: 'Owner' }, ownerA)).status, 200);
      assert.equal((await db.collection('staffAssignments').doc(id).get()).data().role, 'Owner');
      assert.equal((await call('PUT', `/api/staff/${waiter.staffId}`, { role: 'Owner' }, ownerA)).status, 200);
      for (const extra of [{ capabilities: ['access.manage'] }, { permissions: ['payment.settle'] }, { membershipId: 'forged' }, { 'restaurantId.nested': b }]) {
        assert.equal((await call('PUT', path, { ...payload, ...extra }, ownerA)).status, 400);
      }
      assert.equal((await call('PUT', path, { ...payload, restaurantId: b }, ownerA)).status, 403);
      assert.equal((await call('PUT', path, { ...payload, role: 'Owner' }, actors.waiter)).status, 403);
      assert.equal((await call('POST', `/api/staff-assignments/${a}`, payload, actors.waiter)).status, 403);
      const after = (await call('GET', '/api/auth/session', undefined, actors.waiter)).data.principal;
      assert.equal(after.role, 'waiter'); assert.equal(after.restaurantId, a);
      assert.deepEqual(after.capabilities, [...waiter.capabilities]);
      assert.deepEqual((await memberRef.get()).data(), before);
      assert.equal((await call('PUT', `/api/billing-config/${a}`, {}, actors.waiter)).status, 403);
      assert.equal((await call('DELETE', path, undefined, ownerA)).status, 200);
      await db.collection('staff').doc(waiter.staffId).update({ role: 'waiter' });
    });
    await t.test('assigned floor scope rejects another local table and helper projections omit finance', async () => {
      const tableId = `unassigned-${suffix}`;
      await db.collection('tables').doc(tableId).set({ restaurantId: a, tableName: 'T2', area: 'Floor', qrToken: randomBytes(16).toString('hex') });
      assert.equal((await call('POST', '/api/sessions/join', { restaurantId: a, tableDocId: tableId }, actors.waiter)).status, 403);
      const tables = await call('GET', `/api/tables/all/${a}`, undefined, actors.waiter);
      assert.equal(tables.status, 200); assert.deepEqual(tables.data.tables.map(table => table.tableName), ['T1']);
      assert.equal(tables.data.tables[0].qrToken, undefined);
      const history = await call('GET', `/api/orders/history/${a}`, undefined, actors.helper);
      assert.equal(history.status, 200); assert.ok(history.data.orders.length);
      assert.equal(history.data.orders[0].totalAmount, undefined);
      assert.equal(history.data.orders[0].items[0].price, undefined);
    });
    await t.test('HTTP policy denies foreign path and document references for every classified business route', async () => {
      const { POLICIES } = require('../security-policy');
      for (const [key, policy] of POLICIES) {
        // Platform routes have a separate identity realm, covered by platform.test.cjs.
        if (policy.classification !== 'PROTECTED' || policy.operation || policy.realm === 'platform') continue;
        const [method, template] = key.split(' ');
        const references = Object.fromEntries((policy.references || []).map(([collection, field]) => [field, collection]));
        const foreignIds = {};
        for (const [field, collection] of Object.entries(references)) {
          const id = `foreign-${collection}-${suffix}`;
          await db.collection(collection).doc(id).set({ restaurantId: b, marker: suffix });
          foreignIds[field] = id;
        }
        const body = method === 'GET' || method === 'DELETE' ? undefined : {};
        if (/:(restId|restaurantId)\b/.test(template)) {
          const path = template.replace(/:(restId|restaurantId)\b/g, b).replace(/:[A-Za-z]+/g, 'foreign');
          assert.equal((await call(method, path, body, ownerA)).status, 403, key);
        }
        if (Object.keys(references).length) {
          const path = template.replace(/:([A-Za-z]+)/g, (_, field) => foreignIds[field] || a);
          assert.equal((await call(method, path, body, ownerA)).status, 403, key);
          for (const [field, collection] of Object.entries(references)) {
            assert.deepEqual((await db.collection(collection).doc(foreignIds[field]).get()).data(), { restaurantId: b, marker: suffix }, key);
          }
        }
      }
    });
    await t.test('multipart and parser boundaries reject unauthorized or malformed input safely', async () => {
      const form = () => { const data = new FormData(); data.append('image', new Blob(['not-an-image'], { type: 'image/png' }), 'fake.png'); return data; };
      for (const [auth, tenant, expected] of [[null, a, 401], [ownerA, b, 403], [ownerA, a, 400]]) {
        const response = await fetch(`${base}/api/upload/image/${tenant}`, { method: 'POST', headers: { Origin: config.origins[0], 'X-Reztro-Client': 'admin',
          ...(auth ? { Cookie: auth.cookie, 'X-Reztro-CSRF': auth.csrf } : {}) }, body: form() });
        assert.equal(response.status, expected);
      }
      const response = await fetch(`${base}/api/categories/${a}`, { method: 'POST', headers: { Origin: config.origins[0], 'X-Reztro-Client': 'admin', 'Content-Type': 'application/json', Cookie: ownerA.cookie, 'X-Reztro-CSRF': ownerA.csrf }, body: '{"password":"synthetic-sensitive-marker"' });
      assert.equal(response.status, 400);
      assert.equal((await response.text()).includes('synthetic-sensitive-marker'), false);
    });
    await t.test('assigned waiter can join/order and kitchen can read/update preparation', async () => {
      const join = await call('POST', '/api/sessions/join', { restaurantId: a, tableDocId: fa.tableId }, actors.waiter);
      assert.equal(join.status, 200);
      const order = await call('POST', '/api/orders', { restaurantId: a, tableNumber: 'T1', sessionId: join.data.sessionId,
        items: [{ id: `item-${a}`, name: 'Meal', quantity: 1, price: 10 }], totalAmount: 10 }, actors.waiter);
      assert.equal(order.status, 201);
      assert.equal((await call('PATCH', `/api/orders/${orderId}/status`, { status: 'In-Progress', prepTime: 20 }, actors.kitchen)).status, 200);
      const history = await call('GET', `/api/orders/history/${a}`, undefined, actors.kitchen);
      assert.equal(history.status, 200); assert.equal(history.data.orders[0].customerPhone, undefined); assert.equal(history.data.orders[0].totalAmount, undefined);
      assert.equal((await call('POST', '/api/sessions/join', { restaurantId: b, tableDocId: fb.tableId }, actors.waiter)).status, 403);
      assert.equal((await call('PATCH', `/api/orders/${orderId}/status`, { status: 'Paid' }, actors.waiter)).status, 403);
    });
    await t.test('trusted Origin/CSRF works; untrusted, missing and invalid protections fail', async () => {
      for (const headers of [{ Origin: 'http://untrusted.invalid' }, { Origin: '' }, { 'X-Reztro-CSRF': '' }]) {
        assert.equal((await call('POST', `/api/categories/${a}`, { name: 'Rejected' }, ownerA, headers)).status, 403);
      }
      assert.equal((await call('POST', '/api/auth/google-login', { credential: 'untrusted' }, ownerA)).status, 403);
      assert.equal((await call('POST', `/api/inventory/${a}`, {}, ownerA)).status, 403);
      assert.equal((await call('POST', '/api/auth/table-login', { phone: '1234567890', restaurantId: a }, guest)).status, 403);
    });
    await t.test('explicit cashier settlement is allowed; disabled downstream features stay untouched', async () => {
      const bill = await db.collection('orders').where('restaurantId', '==', a).where('sessionId', '==', guest.tableSessionId).get();
      const result = await call('POST', `/api/payments/${a}`, { orderIds: bill.docs.map(doc => doc.id),
        commandId: randomUUID(), verifiedFullBill: true, method: 'Cash', amount: 10, tableNumber: 'T1' }, actors.cashier);
      assert.equal(result.status, 200);
      assert.equal((await db.collection('orders').doc(orderId).get()).data().status, 'Paid');
      assert.equal((await db.collection('inventoryLogs').where('restaurantId', '==', a).get()).size, 0);
      assert.equal((await db.collection('tableSessions').doc(guest.tableSessionId).get()).data().status, 'closed');
      assert.equal((await call('POST', '/api/orders', { restaurantId: a, sessionId: guest.tableSessionId, tableNumber: 'T1', items: [{ id: `item-${a}` }] }, guest)).status, 401);
    });
    await t.test('QR rotation cannot bypass the reason/audit boundary for closing a sitting', async () => {
      const tableId = `rotation-${suffix}`; const sitting = `rotation-session-${suffix}`;
      const qrToken = randomBytes(16).toString('hex');
      await db.collection('tables').doc(tableId).set({ restaurantId: a, tableName: 'Rotation', area: 'Floor', qrToken });
      await db.collection('tableSessions').doc(sitting).set({ restaurantId: a, tableDocId: tableId, tableName: 'Rotation', status: 'active' });
      const unpaid = { restaurantId: a, sessionId: sitting, tableNumber: 'Rotation', status: 'New', totalAmount: 10, items: [] };
      await db.collection('orders').doc(`rotation-order-${suffix}`).set(unpaid);
      const foreignSession = { restaurantId: b, tableDocId: tableId, tableName: 'Foreign', status: 'active' };
      await db.collection('tableSessions').doc(`foreign-rotation-${suffix}`).set(foreignSession);
      const route = `/api/tables/${a}/${tableId}/regenerate-qr`;
      const missing = await call('POST', route, {}, actors.manager);
      assert.equal(missing.status, 400, 'QR rotation must not close a sitting without a reason');
      assert.equal((await db.collection('tables').doc(tableId).get()).data().qrToken, qrToken);
      assert.equal((await db.collection('tableSessions').doc(sitting).get()).data().status, 'active');
      assert.equal((await call('POST', route, { reason: 'short' }, actors.manager)).status, 400);
      assert.equal((await call('POST', `/api/tables/${b}/${tableId}/regenerate-qr`, { reason: 'Synthetic rotation review' }, actors.manager)).status, 403);
      assert.equal((await call('POST', route, { reason: 'Synthetic rotation review' }, actors.waiter)).status, 403);
      assert.equal((await call('POST', route, { reason: 'Synthetic rotation review' }, actors.manager)).status, 200);
      assert.equal((await db.collection('tableSessions').doc(sitting).get()).data().status, 'closed');
      const logs = await db.collection('securityAudit').where('restaurantId', '==', a).where('tableDocId', '==', tableId).get();
      const manager = await service.authenticate(actors.manager.cookie.split('=')[1]);
      assert.ok(logs.docs.some(d => d.data().event === 'qr_rotation_authorized' && d.data().actorId === manager.userId && d.data().reason === 'Synthetic rotation review'));
      assert.deepEqual((await db.collection('orders').doc(`rotation-order-${suffix}`).get()).data(), unpaid, 'force closure must not mark unpaid orders paid or delete history');
      assert.deepEqual((await db.collection('tableSessions').doc(`foreign-rotation-${suffix}`).get()).data(), foreignSession);
      const idle = await call('POST', route, { reason: 'Synthetic idle rotation' }, actors.manager);
      assert.equal(idle.status, 200); assert.equal(idle.data.closedSessions, 0);
      assert.equal((await call('POST', `/api/sessions/${sitting}/force-close`, {}, actors.manager)).status, 400);

    });
    await t.test('manager capabilities, helper/cleaner finance denial and dated assignment expiry remain server-derived', async () => {
      assert.equal((await call('GET', `/api/dashboard-stats/${a}`, undefined, actors.manager)).status, 200);
      assert.equal((await call('POST', `/api/categories/${a}`, { name: 'Manager category' }, actors.manager)).status, 201);
      assert.equal((await call('PUT', `/api/billing-config/${a}`, {}, actors.manager)).status, 403);
      assert.equal((await call('POST', '/api/auth/accounts', {}, actors.manager)).status, 403);
      for (const role of ['helper', 'cleaner']) {
        assert.equal((await call('GET', `/api/tables/active/${a}`, undefined, actors[role])).status, 403);
        assert.equal((await call('GET', `/api/dashboard-stats/${a}`, undefined, actors[role])).status, 403);
        assert.equal((await call('POST', `/api/payments/${a}`, { orderIds: [orderId], tableNumber: 'T1' }, actors[role])).status, 403);
      }
      const waiter = await service.authenticate(actors.waiter.cookie.split('=')[1]);
      const assignments = await db.collection('staffAssignments').where('staffId', '==', waiter.staffId).get();
      for (const assignment of assignments.docs) await assignment.ref.update({ date: '2000-01-01' });
      assert.equal((await call('POST', '/api/sessions/join', { restaurantId: a, tableDocId: fa.tableId }, actors.waiter)).status, 403);
      assert.deepEqual((await call('GET', `/api/tables/all/${a}`, undefined, actors.waiter)).data.tables, []);
    });
    await t.test('HTTP logout invalidates cookie and does not authenticate from browser tenant hints', async () => {
      assert.equal((await call('POST', '/api/auth/logout', {}, ownerA)).status, 200);
      assert.equal((await call('GET', `/api/admin/profile/${a}`, undefined, ownerA)).status, 401);
      assert.equal((await call('GET', `/api/admin/profile/${a}?role=owner`, undefined)).status, 401);
    });
  } finally { await app.close(); await runtime.close(); }
});
