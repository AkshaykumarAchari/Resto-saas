'use strict';
const { applicationForRole, fixtureApplication } = require('./application-fixture.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID, randomBytes } = require('node:crypto');
const { loadRuntimeConfig, initializeDatabase } = require('../config/runtime');
const { createSecurity, hashPassword, digest } = require('../security');

test('area creation fences suspension at commit', { timeout: 60000 }, async t => {
  const config = loadRuntimeConfig(), runtime = initializeDatabase(config), db = runtime.db;
  const security = createSecurity({ db, config });
  const password = randomBytes(24).toString('hex'), suffix = randomUUID();
  const platformLogin = `area-platform-${suffix}@example.invalid`;
  const rateRefs = ['ip:127.0.0.1', 'platform:ip:127.0.0.1'].map(key => db.collection('authRateLimits').doc(digest(key)));
  const originalRates = await Promise.all(rateRefs.map(ref => ref.get()));
  const tenants = [`rst_${randomUUID()}`, `rst_${randomUUID()}`];
  let application, base, armed, observeTenantRead;
  // Pause only the explicitly armed area transaction. Real HTTP auth, SDK
  // transactions and suspension commands remain intact; no mocked responses.
  const wrapped = new Proxy(db, { get(target, key) {
    if (key === 'runTransaction') return (fn, ...options) => {
      const control = armed; armed = null;
      if (!control) return target.runTransaction(async tx => {
        if (!observeTenantRead) return fn(tx);
        const observed = new Proxy(tx, { get(target, key) {
          if (key === 'get') return ref => { if (ref.path === `restaurantTenants/${tenants[0]}`) observeTenantRead?.(); return target.get(ref); };
          const value = Reflect.get(target, key); return typeof value === 'function' ? value.bind(target) : value;
        } });
        return fn(observed);
      }, ...options);
      return target.runTransaction(async tx => {
        control.attempts++;
        if (control.lock && control.attempts === 1) {
          const value = await fn(tx); control.enter(); await control.gate; return value;
        }
        if (control.retry && control.attempts === 1) {
          await fn(tx);
          const error = new Error('Test-only ABORTED after reads and buffered write'); error.code = 10; throw error;
        }
        control.enter(); await control.gate; return fn(tx);
      }, ...options);
    };
    const value = Reflect.get(target, key); return typeof value === 'function' ? value.bind(target) : value;
  } });
  const call = async (method, route, body, auth) => {
    const res = await fetch(base + route, { method, headers: { Origin: config.origins[0], 'Content-Type': 'application/json', 'X-Reztro-Client': fixtureApplication(auth?.cookie, route),
      ...(auth ? { Cookie: auth.cookie, 'X-Reztro-CSRF': auth.csrf, 'X-Reztro-Client': auth.client } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: res.status, data: await res.json(), cookies: res.headers.getSetCookie() };
  };
  const login = async (name, platform = false) => {
    const r = await call('POST', platform ? '/api/platform/auth/login' : '/api/auth/admin-login', { login: name, password });
    assert.equal(r.status, 200);
    return { cookie: r.cookies.map(c => c.split(';')[0]).join('; '), csrf: r.data.csrfToken, client: platform ? 'platform' : 'admin' };
  };
  const count = async name => (await db.collection('areas').where('name', '==', name).get()).size;
  let platform, owners = [];
  const status = async value => {
    const current = (await db.collection('restaurantTenants').doc(tenants[0]).get()).data();
    const r = await call('POST', `/api/platform/tenants/${tenants[0]}/status`, { commandId: randomUUID(), expectedVersion: current.version, status: value, reason: 'Deterministic area suspension verification' }, platform);
    assert.equal(r.status, 200); return r;
  };
  const create = (name, index = 0) => call('POST', `/api/areas/${tenants[index]}`, { name }, owners[index]);
  try {
    application = require('../server').createApplication({ db: wrapped, config });
    await new Promise(r => application.httpServer.listen(0, '127.0.0.1', r)); base = `http://127.0.0.1:${application.httpServer.address().port}`;
    await db.collection('platformUsers').doc(digest(platformLogin)).set({ login: platformLogin, role: 'platform_admin', capabilities: ['platform.tenants.manage'], passwordHash: await hashPassword(password), version: 1, enabled: true });
    platform = await login(platformLogin, true);
    for (const id of tenants) {
      await db.collection('restaurantTenants').doc(id).set({ restaurantId: id, status: 'active', setupStatus: 'complete', version: 1 });
      await db.collection('tenantSubscriptions').doc(id).set({ restaurantId: id, plan: 'STANDARD', subscriptionStatus: 'configured' });
      const adminId = randomUUID(), name = `area-owner-${id}@example.invalid`;
      await db.collection('admins').doc(adminId).set({ restaurantId: id });
      await security.provision({ restaurantId: id, adminId, login: name, password, role: 'owner', reason: 'Disposable area test fixture' }, null, true);
      owners.push(await login(name));
    }
    await t.test('active mutation commits before suspension', async () => {
      const name = `before-${suffix}`; assert.equal((await create(name)).status, 201); await status('suspended'); assert.equal(await count(name), 1);
      await status('active');
    });
    for (const retry of [false, true]) await t.test(retry ? 'SDK retries recheck suspension after ABORTED' : 'admitted write cannot persist after suspension acknowledgement', async () => {
      const control = { retry, attempts: 0 }; let enter, release;
      const entered = new Promise(r => { enter = r; }); control.enter = enter; control.gate = new Promise(r => { release = r; });
      armed = control; const name = `${retry ? 'retry' : 'inflight'}-${suffix}`; const pending = create(name);
      try {
        await entered; await status('suspended'); release();
        const r = await pending; assert.equal(r.status, 401); assert.equal(r.data.code, 'TENANT_UNAVAILABLE');
        assert.equal(await count(name), 0); assert.equal(control.attempts, retry ? 2 : 1);
      } finally { release(); await pending; armed = null; await status('active'); }
    });
    await t.test('concurrent suspension and a transaction holding tenant reads serialize safely', async () => {
      let enter, release, observed;
      const entered = new Promise(r => { enter = r; }), gate = new Promise(r => { release = r; });
      const reading = new Promise(r => { observed = r; });
      const control = { lock: true, attempts: 0, enter, gate };
      armed = control; const name = `conflict-${suffix}`, pending = create(name);
      let suspending;
      try {
        await entered;
        observeTenantRead = observed;
        suspending = status('suspended');
        await reading; release();
        const [mutation] = await Promise.all([pending, suspending]);
        // Pessimistic SDK locking may commit the admitted mutation first;
        // optimistic conflict/retry may reject it. Neither may persist later.
        assert.ok([201, 401].includes(mutation.status));
        assert.equal(await count(name), mutation.status === 201 ? 1 : 0);
        if (mutation.status === 201) {
          const area = (await db.collection('areas').where('name', '==', name).get()).docs[0];
          const tenant = await db.collection('restaurantTenants').doc(tenants[0]).get();
          const created = area.createTime, suspended = tenant.updateTime;
          assert.ok(created.seconds < suspended.seconds || created.seconds === suspended.seconds && created.nanoseconds <= suspended.nanoseconds, 'area commit precedes suspension commit');
        }
        assert.equal((await db.collection('restaurantTenants').doc(tenants[0]).get()).data().status, 'suspended');
        assert.equal((await create(`after-conflict-${suffix}`)).status, 401);
        assert.equal(await count(`after-conflict-${suffix}`), 0);
      } finally {
        release(); observeTenantRead = null; await pending; if (suspending) await suspending; armed = null; await status('active');
      }
    });
    await t.test('suspended requests deny persistence while second tenant stays operational', async () => {
      await status('suspended'); const name = `denied-${suffix}`;
      assert.equal((await create(name)).status, 401); assert.equal(await count(name), 0);
      const other = `other-${suffix}`; assert.equal((await create(other, 1)).status, 201); assert.equal(await count(other), 1);
      assert.equal((await call('POST', `/api/areas/${tenants[1]}`, { name: `forged-${suffix}` }, owners[0])).status, 401);
      const current = (await db.collection('restaurantTenants').doc(tenants[0]).get()).data();
      assert.equal((await call('POST', `/api/platform/tenants/${tenants[0]}/status`, { commandId: randomUUID(), status: 'active', expectedVersion: current.version, reason: 'Owner must not reactivate self' }, owners[0])).status, 403);
    });
    await t.test('authorized reactivation restores writes without allowing foreign tenant claims', async () => {
      await status('active'); const name = `restored-${suffix}`; assert.equal((await create(name)).status, 201); assert.equal(await count(name), 1);
      assert.equal((await call('POST', `/api/areas/${tenants[1]}`, { name: `foreign-${suffix}` }, owners[0])).status, 403);
      assert.equal(await count(`foreign-${suffix}`), 0);
    });
    await t.test('revoked owner session cannot commit a previously admitted area write', async () => {
      let enter, release; const entered = new Promise(r => { enter = r; }); const gate = new Promise(r => { release = r; });
      armed = { enter, gate, attempts: 0, retry: false };
      const name = `revoked-${suffix}`, pending = create(name);
      try {
        await entered; const principal = await security.authenticate(owners[0].cookie.split('=')[1]);
        await db.collection('authSessions').doc(principal.sessionId).update({ revokedAt: new Date() });
        release(); assert.equal((await pending).status, 401); assert.equal(await count(name), 0);
      } finally { release(); await pending; armed = null; }
    });
  } finally {
    if (application) await application.close();
    // Leave the shared disposable project's first-admin bootstrap precondition
    // intact and restore only this serial fixture's added IP quota usage.
    await db.collection('platformUsers').doc(digest(platformLogin)).delete();
    for (let i = 0; i < rateRefs.length; i++) {
      if (originalRates[i].exists) await rateRefs[i].set(originalRates[i].data()); else await rateRefs[i].delete();
    }
    await runtime.close();
  }
});
