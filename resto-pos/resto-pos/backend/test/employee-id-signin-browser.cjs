'use strict';

// Focused real-browser workflow using the existing production-entry harness.
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { createRequire } = require('node:module');
const path = require('node:path');
const { compileFunction } = require('node:vm');
const backend = path.resolve(__dirname, '..');
const endpoint = '127.0.0.1:18085';
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, endpoint);

function run(source, filename) {
  compileFunction(source, ['require', '__dirname'], { filename })(createRequire(filename), path.dirname(filename));
}

if (process.argv.length === 2) {
  const runner = path.join(backend, 'scripts/run-emulator.cjs');
  const source = readFileSync(runner, 'utf8');
  const quote = String.fromCharCode(96);
  const start = source.indexOf(quote + 'node scripts/emulator-child.cjs --emulator');
  const end = source.indexOf(quote, start + 1);
  assert.ok(start > 0 && end > start);
  run(source.slice(0, start) + JSON.stringify('node test/employee-id-signin-browser.cjs --guarded') + source.slice(end + 1), runner);
} else {
  assert.equal(process.argv[2], '--guarded');
  assert.equal(process.env.FIREBASE_PROJECT_ID, 'demo-reztro-test');
  require('../scripts/emulator-child.cjs').stripDemoCliConfig(process.env);
  require('./network-guard.cjs');
  Object.assign(process.env, { JWT_SECRET: randomBytes(32).toString('hex'), METADATA_SERVER_DETECTION: 'none', ALLOWED_ORIGINS: 'http://localhost:5173' });
  const filename = path.join(__dirname, 'frontend-security.test.cjs');
  const source = readFileSync(filename, 'utf8');
  const start = source.indexOf("    await step('staff receipt title treats hostile table names as text");
  const cleanup = source.lastIndexOf('  } finally {');
  assert.ok(start > 0 && cleanup > start);
  const factory = "    application = require('../server').createApplication({ db, config });";
  const harness = source.slice(0, start) + '    await (' + verifySignIn.toString() +
    ')({ t, assert, base, db, digest, security, pageFor, password, randomUUID, path, screenshotDir, socketRoutes, socketEvents, pageErrors, until, employeeClock });\n' + source.slice(cleanup);
  assert.equal(harness.split(factory).length, 2);
  // Only the auth factories capture the clock during synchronous app creation.
  // Restore the real clock before browser, Firestore or transport work runs.
  run(harness.replace(factory, `    const employeeClock = { offset: 0, now: Date.now };
    Date.now = () => employeeClock.now() + employeeClock.offset;
    try {
${factory}
    } finally { Date.now = employeeClock.now; }`), filename);
}

async function verifySignIn({ t, assert, base, db, digest, security, pageFor, password, randomUUID, path, screenshotDir, socketRoutes, socketEvents, pageErrors, until, employeeClock }) {
  const legacyId = 'OLD-000001';
  const otherId = 'rst_MixedCase';
  const fourHours = 4 * 60 * 60 * 1000;
  const grants = { 'staff-dashboard': 'waiter', kitchen: 'kitchen' };
  const reason = 'Synthetic employee sign-in verification';
  const sessions = db.collection('authSessions');
  const entries = ['staff-dashboard', 'kitchen'];
  let pageNumber = 0;

  async function employee(restaurantId) {
    const login = randomUUID() + '@example.invalid';
    const staff = db.collection('staff').doc();
    const admin = db.collection('admins').doc();
    const profile = { restaurantId, restaurantName: 'Synthetic sign-in restaurant' };
    await admin.create({ ...profile, name: 'Synthetic Owner', restaurantTimezone: 'UTC' });
    await staff.create({ ...profile, name: 'Synthetic Employee', employeeId: 'Original employee number' });
    const ownerLogin = randomUUID() + '@example.invalid';
    await security.provision({ restaurantId, adminId: admin.id, role: 'owner', login: ownerLogin, password, reason }, null, true);
    const reply = await fetch(base + '/api/auth/admin-login', { method: 'POST',
      headers: { Origin: base, 'X-Reztro-Client': 'admin', 'Content-Type': 'application/json' },
      body: JSON.stringify({ login: ownerLogin, password }) });
    assert.equal(reply.status, 200);
    const owner = await reply.json();
    const cookie = reply.headers.getSetCookie()[0].split(';')[0];
    const headers = { Origin: base, 'X-Reztro-Client': 'admin', Cookie: cookie,
      'X-Reztro-Binding': owner.binding, 'X-Reztro-CSRF': owner.csrfToken, 'Content-Type': 'application/json' };
    const change = data => fetch(base + '/api/access/employees/' + staff.id, { method: 'POST', headers, body: JSON.stringify({ ...data, reason }) });
    assert.equal((await change({ action: 'create', login, password, departments: grants, manageAccess: false })).status, 200);
    return { login, userId: digest(login), restaurantId, staffId: staff.id, change };
  }

  async function resetRateLimits(...people) {
    await Promise.all(['ip:127.0.0.1', ...people.map(person => 'login:' + person.login)]
      .map(key => db.collection('authRateLimits').doc(digest(key)).delete()));
  }

  async function form(entry, person, options) {
    const { search = '', input, legacy = false, field, value, status = 200, wrong = false, keep = false, screenshot } = options;
    const name = entry + '-signin-' + (++pageNumber);
    const page = await pageFor(name);
    try {
      if (keep) await page.clock.install();
      const before = (await sessions.get()).size;
      await page.goto(base + '/' + entry + '.html' + search);
      const choice = page.getByRole('checkbox', { name: 'Use a legacy Restaurant ID' });
      if (search) assert.equal(await choice.count(), 0);
      if (legacy) await choice.check();
      if (input !== undefined) await page.getByLabel('Restaurant ID', { exact: true }).fill(input);
      if (screenshot) await page.screenshot({ path: path.join(screenshotDir, screenshot) });
      await page.getByLabel('Login', { exact: true }).fill(person.login);
      await page.getByLabel('Password', { exact: true }).fill(wrong ? password + '-incorrect' : password);
      const posts = [];
      page.on('request', request => {
        if (request.method() === 'POST' && request.url() === base + '/api/auth/admin-login') {
          const { restaurantId, restaurantAlias } = request.postDataJSON();
          posts.push({ ...(restaurantId !== undefined && { restaurantId }), ...(restaurantAlias !== undefined && { restaurantAlias }) });
        }
      });
      const finished = page.waitForResponse(response => response.request().method() === 'POST' && response.url() === base + '/api/auth/admin-login');
      await page.locator('button[type=submit]').click();
      const response = await finished;
      const body = await response.json();
      assert.equal(await response.finished(), null);
      assert.equal(response.status(), status, body.code);
      assert.deepEqual(posts, [{ [field]: value }]);
      const cookieName = entry === 'kitchen' ? 'reztro_kitchen' : 'reztro_staff';
      const cookie = (await page.context().cookies()).find(row => row.name === cookieName);
      if (status !== 200) {
        await page.locator('p[role=alert]').first().waitFor();
        assert.deepEqual(posts, [{ [field]: value }], 'Rejection must never trigger a retry as another identifier type');
        assert.equal(cookie, undefined);
        assert.equal((await sessions.get()).size, before);
        return;
      }
      assert.equal((await sessions.get()).size, before + 1);
      assert.equal(body.principal.userId, person.userId);
      assert.equal(body.principal.staffId, person.staffId);
      assert.equal(body.principal.restaurantId, person.restaurantId);
      assert.equal(body.principal.application, entry);
      assert.ok(cookie?.httpOnly);
      const ref = sessions.doc(digest(cookie.value));
      const session = (await ref.get()).data();
      assert.equal(session.userId, person.userId);
      assert.equal(session.restaurantId, person.restaurantId);
      assert.equal(session.application, entry);
      assert.equal(session.expiresAt.toMillis(), body.principal.expiresAt);
      assert.equal(session.expiresAt.toMillis() - session.createdAt.toMillis(), fourHours);
      return { name, page, ref, session, binding: body.binding, cookie };
    } finally {
      if (!keep) await page.context().close();
    }
  }

  const old = await employee(legacyId);
  assert.equal((await db.collection('restaurantAliases').doc(legacyId).get()).exists, false);
  for (const entry of entries) {
    await t.test(entry + ' retains the historical canonical link and explicitly entered alias-shaped legacy ID', async () => {
      await resetRateLimits(old);
      await form(entry, old, { search: '?restaurantId=' + legacyId, field: 'restaurantId', value: legacyId });
      await form(entry, old, { input: legacyId, field: 'restaurantAlias', value: legacyId, status: 401 });
      await form(entry, old, { input: legacyId, legacy: true, field: 'restaurantId', value: legacyId, screenshot: entry + '-legacy-option.png' });
    });
  }

  await db.collection('restaurantTenants').doc(otherId).create({ restaurantId: otherId, restaurantAlias: legacyId, status: 'active', setupStatus: 'complete' });
  await db.collection('tenantSubscriptions').doc(otherId).create({ restaurantId: otherId, plan: 'STANDARD', subscriptionStatus: 'configured' });
  await db.collection('restaurantAliases').doc(legacyId).create({ target: otherId, normalizationVersion: 1 });
  await db.collection('restaurantAliasOwners').doc(otherId).create({ alias: legacyId });
  const other = await employee(otherId);
  const removed = await employee(legacyId);
  assert.equal((await removed.change({ action: 'departments', departments: {}, manageAccess: false, version: 1, credentialVersion: 1 })).status, 200);

  for (const entry of entries) {
    await t.test(entry + ' binds selected identifier type to the verified tenant and current employee', async () => {
      await resetRateLimits(old, other, removed);
      await form(entry, other, { input: 'old-000001', field: 'restaurantAlias', value: legacyId, screenshot: entry + '-public-entry.png' });
      await form(entry, other, { search: '?restaurantAlias=old-000001', field: 'restaurantAlias', value: legacyId });
      await form(entry, other, { input: otherId, field: 'restaurantId', value: otherId });
      await form(entry, other, { input: otherId, legacy: true, field: 'restaurantId', value: otherId });
      await form(entry, old, { input: legacyId, legacy: true, field: 'restaurantId', value: legacyId });
      await form(entry, old, { input: legacyId, field: 'restaurantAlias', value: legacyId, status: 401 });
      await form(entry, other, { input: legacyId, legacy: true, field: 'restaurantId', value: legacyId, status: 401 });
      await form(entry, old, { search: '?restaurantId=' + otherId, field: 'restaurantId', value: otherId, status: 401 });
      await form(entry, old, { search: '?restaurantAlias=' + legacyId, field: 'restaurantAlias', value: legacyId, status: 401 });
      await form(entry, old, { input: legacyId, legacy: true, field: 'restaurantId', value: legacyId, wrong: true, status: 401 });
      await form(entry, removed, { input: legacyId, legacy: true, field: 'restaurantId', value: legacyId, status: 403 });
    });

    await t.test(entry + ' invalid links render no sign-in form and create no session', async () => {
      const before = (await sessions.get()).size;
      const page = await pageFor(entry + '-invalid-link');
      try {
        let submissions = 0;
        page.on('request', request => {
          if (request.method() === 'POST' && request.url() === base + '/api/auth/admin-login') submissions++;
        });
        for (const query of ['restaurantId=OLD-000001&restaurantAlias=OLD-000001', 'restaurantId=&restaurantAlias=OLD-000001',
          'restaurantId=OLD-000001&restaurantId=OLD-000001', 'restaurantAlias=broken', 'restaurantId=', 'restaurantId=invalid%2Fpath']) {
          await page.goto(base + '/' + entry + '.html?' + query);
          await page.getByText('This sign-in link is invalid. Ask your owner for a new link.', { exact: true }).waitFor();
          assert.equal(await page.getByLabel('Password', { exact: true }).count(), 0);
          assert.equal(await page.locator('button[type=submit]').count(), 0);
        }
        assert.equal(submissions, 0);
        assert.equal((await sessions.get()).size, before);
      } finally {
        await page.context().close();
      }
    });

    await t.test(entry + ' keeps the original four-hour expiry through activity, focus, refresh and realtime reconnect', async () => {
      await resetRateLimits(old);
      const { name, page, ref, session, binding, cookie } = await form(entry, old, { input: legacyId, legacy: true, field: 'restaurantId', value: legacyId, keep: true });
      const expiresAt = session.expiresAt.toMillis();
      const verifyAuthority = async () => (await fetch(base + '/api/auth/verify-tenant/' + legacyId, {
        headers: { Origin: base, Cookie: cookie.name + '=' + cookie.value, 'X-Reztro-Client': entry, 'X-Reztro-Binding': binding },
      })).status;
      const sessionRead = async () => {
        const result = await fetch(base + '/api/auth/session', { headers: { Origin: base, Cookie: cookie.name + '=' + cookie.value,
          'X-Reztro-Client': entry, 'X-Reztro-Binding': binding } });
        return { status: result.status, expiresAt: (await result.json()).principal?.expiresAt };
      };
      const socketJoins = () => socketEvents.filter(event => event.name === name && event.event === 'joined_restaurant').length;
      try {
        await until(() => socketJoins() > 0, 'authenticated initial realtime join');
        const originalJoins = socketJoins();
        employeeClock.offset = expiresAt - employeeClock.now() - 60000;
        await page.mouse.move(100, 100);
        await page.evaluate(() => {
          document.body.dispatchEvent(new Event('touchstart', { bubbles: true }));
          window.dispatchEvent(new Event('focus'));
        });
        await page.reload();
        await until(() => socketJoins() > originalJoins, 'authenticated join after refresh');
        const afterRefresh = socketJoins();
        await page.context().setOffline(true);
        socketRoutes.get(name).close({ code: 1001, reason: 'Synthetic transport interruption' });
        await page.context().setOffline(false);
        await until(() => socketJoins() > afterRefresh, 'authenticated realtime reconnect');
        const reopened = await page.context().newPage();
        try {
          const restored = reopened.waitForResponse(response => response.url() === base + '/api/auth/session' && response.status() === 200);
          await reopened.goto(base + '/' + entry + '.html');
          assert.equal((await (await restored).json()).principal.expiresAt, expiresAt);
        } finally { await reopened.close(); }
        assert.deepEqual(await sessionRead(), { status: 200, expiresAt });
        assert.equal(await verifyAuthority(), 200);
        assert.deepEqual((await ref.get()).data(), session);
        assert.equal((await page.context().cookies()).find(row => row.name === cookie.name)?.expires, cookie.expires);
        await page.clock.fastForward(fourHours + 1000);
        await page.getByText('Session expired. Please sign in again.', { exact: true }).waitFor();
        employeeClock.offset = expiresAt - employeeClock.now() + 1000;
        assert.equal((await sessionRead()).status, 401);
        assert.equal(await verifyAuthority(), 401);
        const joined = socketJoins();
        await page.reload();
        await page.getByLabel('Password', { exact: true }).waitFor();
        await page.evaluate(() => window.dispatchEvent(new Event('online')));
        assert.equal(socketJoins(), joined);
        assert.deepEqual((await ref.get()).data(), session);
        await form(entry, old, { input: legacyId, legacy: true, field: 'restaurantId', value: legacyId });
        t.diagnostic(entry + ' persisted four-hour lifetime; pre-expiry refresh and socket reconnect kept the exact stored timestamp; expired HTTP returned 401');
      } finally {
        employeeClock.offset = 0;
        await page.context().close();
      }
    });
  }
  assert.deepEqual(pageErrors, []);
}
