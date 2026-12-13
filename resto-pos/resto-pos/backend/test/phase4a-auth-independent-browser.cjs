'use strict';

const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { createRequire } = require('node:module');
const path = require('node:path');
const { compileFunction } = require('node:vm');

function runSource(source, filename) {
  compileFunction(source, ['require', '__dirname'], { filename })(createRequire(filename), path.dirname(filename));
}

function launch() {
  const runner = path.resolve(__dirname, '../scripts/run-emulator.cjs');
  const source = readFileSync(runner, 'utf8');
  const quote = String.fromCharCode(96);
  const start = source.indexOf(quote + 'node scripts/emulator-child.cjs --emulator');
  const end = source.indexOf(quote, start + 1);
  assert.ok(start > 0 && end > start, 'Guarded launcher entry must be present');
  const child = "'node test/phase4a-auth-independent-browser.cjs --guarded'";
  runSource(source.slice(0, start) + child + source.slice(end + 1), runner);
}

async function verifyTabContinuity({ assert, base, browserCall, db, digest, pageFor, password, randomUUID, security, signIn, tenant }) {
  const tab = await pageFor('independent-admin-first');
  const context = tab.context();
  const originalProfile = tab.waitForResponse(response =>
    response.url() === base + '/api/admin/profile/' + tenant && response.status() === 200);
  await signIn(tab, 'owner', 'admin');
  assert.equal((await (await originalProfile).json()).ok, true);
  const before = await browserCall(tab, 'GET', '/api/auth/session');
  assert.equal(before.status, 200);
  assert.equal(before.data.principal.restaurantId, tenant);

  const secondTenant = 'review-restaurant-' + randomUUID();
  const secondOwner = randomUUID();
  const secondLogin = secondOwner + '@example.invalid';
  const marker = 'Zulu Independent Review Owner';
  await db.collection('admins').doc(secondOwner).set({
    restaurantId: secondTenant, name: marker, restaurantName: 'Second Review Restaurant', restaurantTimezone: 'UTC',
  });
  await security.provision({ login: secondLogin, password, restaurantId: secondTenant, role: 'owner',
    adminId: secondOwner, reason: 'Disposable acceptance review' }, null, true);

  const second = await pageFor('independent-admin-second', context);
  await second.goto(base + '/admin.html');
  const previousCookie = (await context.cookies()).find(cookie => cookie.name === 'reztro_admin');
  assert.ok(previousCookie);
  const observedProfile = tab.waitForResponse(response =>
    response.url() === base + '/api/admin/profile/' + secondTenant && response.status() === 200,
    { timeout: 9000 }).catch(error => {
      if (error.name === 'TimeoutError') return null;
      throw error;
    });
  const signedIn = await browserCall(second, 'POST', '/api/auth/admin-login', { login: secondLogin, password });
  assert.equal(signedIn.status, 200);
  assert.equal(signedIn.data.principal.restaurantId, secondTenant);
  assert.notEqual(signedIn.data.principal.userId, before.data.principal.userId);

  const currentCookie = (await context.cookies()).find(cookie => cookie.name === 'reztro_admin');
  assert.ok(currentCookie);
  assert.notEqual(currentCookie.value, previousCookie.value);
  const [oldRecord, newRecord] = await Promise.all([previousCookie, currentCookie].map(cookie =>
    db.collection('authSessions').doc(digest(cookie.value)).get().then(snapshot => snapshot.data())));
  assert.equal(oldRecord.userId, before.data.principal.userId);
  assert.ok(oldRecord.revokedAt);
  assert.equal(newRecord.application, 'admin');
  assert.equal(newRecord.userId, signedIn.data.principal.userId);
  assert.equal(newRecord.restaurantId, secondTenant);
  console.log('Independent review: prior Admin session revoked, replacement Admin session persisted for a different synthetic owner and tenant.');

  await tab.bringToFront();
  await tab.evaluate(() => window.dispatchEvent(new Event('focus')));
  const profile = await observedProfile;
  if (profile) {
    const response = await profile.json();
    assert.equal(response.profile.name, marker);
    await tab.locator('.topbar-avatar-fallback').getByText('Z', { exact: true }).waitFor();
    console.log('Independent review: first Admin tab rendered the replacement owner profile after a successful protected profile read.');
  }
  assert.equal(Boolean(profile), false, 'An existing Admin tab must not obtain the replacement account profile without signing in there');
}

function runBrowser() {
  assert.equal(process.argv[2], '--guarded');
  assert.equal(process.env.FIREBASE_PROJECT_ID, 'demo-reztro-test');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:8085');
  require('../scripts/emulator-child.cjs').stripDemoCliConfig(process.env);
  require('./network-guard.cjs');
  Object.assign(process.env, { JWT_SECRET: randomBytes(32).toString('hex'),
    METADATA_SERVER_DETECTION: 'none', ALLOWED_ORIGINS: 'http://localhost:5173' });
  const harness = path.resolve(__dirname, 'frontend-security.test.cjs');
  const source = readFileSync(harness, 'utf8');
  const anchor = "    await step('staff receipt title treats hostile table names as text, never executable HTML'";
  assert.equal(source.split(anchor).length, 2, 'Independent case must precede the existing browser assertions');
  const reviewCase = "    await step('independent Admin tab preserves identity continuity after an account replacement', " +
    '(' + verifyTabContinuity.toString() +
    ').bind(null, { assert, base, browserCall, db, digest, pageFor, password, randomUUID, security, signIn, tenant }));\n';
  runSource(source.replace(anchor, reviewCase + anchor), harness);
}

if (process.argv.length === 2) launch();
else runBrowser();

