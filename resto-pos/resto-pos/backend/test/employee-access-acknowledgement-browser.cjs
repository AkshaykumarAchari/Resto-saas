'use strict';

const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { createRequire } = require('node:module');
const path = require('node:path');
const { compileFunction } = require('node:vm');

const backend = path.resolve(__dirname, '..');
const harness = path.join(backend, 'test/frontend-security.test.cjs');

function runSource(source, filename) {
  compileFunction(source, ['require', '__dirname'], { filename })(createRequire(filename), path.dirname(filename));
}

function launch() {
  const runner = path.join(backend, 'scripts/run-emulator.cjs');
  const source = readFileSync(runner, 'utf8');
  const delimiter = String.fromCharCode(96);
  const start = source.indexOf(delimiter + 'node scripts/emulator-child.cjs --emulator');
  const end = source.indexOf(delimiter, start + 1);
  assert.ok(start > 0 && end > start);
  const child = 'node ' + path.relative(backend, __filename).split(path.sep).join('/') + ' --guarded';
  runSource(source.slice(0, start) + JSON.stringify(child) + source.slice(end + 1), runner);
}

function guarded() {
  assert.equal(process.argv[2], '--guarded');
  assert.equal(process.env.FIREBASE_PROJECT_ID, 'demo-reztro-test');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:8085');
  require(path.join(backend, 'scripts/emulator-child.cjs')).stripDemoCliConfig(process.env);
  require(path.join(backend, 'test/network-guard.cjs'));
  Object.assign(process.env, { JWT_SECRET: randomBytes(32).toString('hex'),
    METADATA_SERVER_DETECTION: 'none', ALLOWED_ORIGINS: 'http://localhost:5173' });
  const source = readFileSync(harness, 'utf8');
  const start = source.indexOf("    await step('staff receipt title treats hostile table names as text");
  const cleanup = source.lastIndexOf('  } finally {');
  assert.ok(start > 0 && cleanup > start);
  const caseLine = '    await require(' + JSON.stringify(__filename) +
    ').workflow({ t, browserCall, db, pageFor, password, randomUUID, security, signIn, tenant, accounts, screenshotDir });\n';
  runSource(source.slice(0, start) + caseLine + source.slice(cleanup), harness);
}

async function workflow({ t, browserCall, db, pageFor, password, randomUUID, signIn, tenant, accounts, screenshotDir }) {
  const endpoint = '/api/access/employees';
  const owner = await pageFor('storage-acknowledgement-owner');
  await signIn(owner, 'owner', 'admin');
  const author = (await browserCall(owner, 'GET', '/api/auth/session')).data.principal;
  assert.equal(author.restaurantId, tenant);
  const storageKey = 'reztro:employee-access-recovery:v1:' + JSON.stringify([tenant, author.userId]);
  const people = [];
  for (const name of ['Unknown Response', 'Acknowledged Change', 'Rejected Change', 'Access Delegate']) {
    const employee = db.collection('staff').doc();
    const number = 'ACK-' + (people.length + 1);
    const login = randomUUID() + '@example.invalid';
    await employee.create({ restaurantId: tenant, name, employeeId: number, isActive: true });
    const delegate = name === 'Access Delegate';
    const created = await browserCall(owner, 'POST', endpoint + '/' + employee.id, {
      action: 'create', login, password, reason: 'Synthetic acknowledgement fixture account',
      departments: delegate ? { admin: 'manager' } : { 'staff-dashboard': 'waiter', kitchen: 'kitchen' },
      manageAccess: delegate,
    });
    assert.equal(created.status, 200);
    people.push({ id: employee.id, name, number, login });
  }
  const [unknown, updated, rejected, operator] = people;
  accounts.storageDelegate = { login: operator.login };
  const peer = await pageFor('storage-acknowledgement-peer');
  await signIn(peer, 'storageDelegate', 'admin');
  const peerPrincipal = (await browserCall(peer, 'GET', '/api/auth/session')).data.principal;
  assert.equal(peerPrincipal.restaurantId, tenant);
  assert.notEqual(peerPrincipal.userId, author.userId);

  const requests = [];
  owner.on('request', request => {
    const url = new URL(request.url());
    if (request.method() === 'POST' && url.pathname.startsWith(endpoint + '/')) requests.push(url.pathname);
  });
  const recovery = owner.getByRole('region', { name: 'Employee access recovery', exact: true });
  const warning = owner.getByRole('region', { name: 'Recovery storage', exact: true });
  const save = owner.getByRole('button', { name: 'Save department access', exact: true });
  const search = owner.getByLabel('Search employees', { exact: true });
  const refresh = owner.getByRole('button', { name: 'Refresh roster', exact: true });
  const target = person => endpoint + '/' + person.id;
  const stored = () => owner.evaluate(key => JSON.parse(sessionStorage.getItem(key) || '[]'), storageKey);
  const capture = async name => {
    await owner.locator('.employee-access').evaluate(element => element.scrollIntoView({ block: 'start' }));
    await owner.screenshot({ path: path.join(screenshotDir, name), animations: 'disabled' });
  };
  const access = async () => {
    await owner.getByRole('button', { name: 'Access Management', exact: true }).click();
    await search.waitFor();
  };
  const open = async (person, reason) => {
    await search.fill(person.number);
    await owner.getByRole('row').filter({ hasText: person.number }).getByRole('button', { name: /Manage/ }).click();
    await owner.getByLabel('Staff Dashboard role').selectOption('cashier');
    await owner.getByLabel('Reason for change', { exact: true }).fill(reason);
  };
  async function snapshot(page, person) {
    const roster = await browserCall(page, 'GET', endpoint);
    const history = await browserCall(page, 'GET', target(person) + '/history');
    assert.equal(roster.status, 200);
    assert.equal(history.status, 200);
    return { account: roster.data.employees.find(row => row.id === person.id).account, audit: history.data.records };
  }
  const responseFor = person => owner.waitForResponse(response =>
    new URL(response.url()).pathname === target(person) && response.request().method() === 'POST');

  await access();
  await open(unknown, 'Create a separate genuinely uncertain notice');
  await owner.route('**' + target(unknown), route => route.abort('failed'), { times: 1 });
  await save.click();
  await recovery.getByRole('listitem').filter({ hasText: unknown.number }).getByText('Unconfirmed save', { exact: true }).waitFor();
  await owner.getByRole('button', { name: 'Cancel', exact: true }).click();
  const dismiss = owner.getByRole('button', { name: 'Dismiss message', exact: true });
  if (await dismiss.isVisible()) await dismiss.click();
  const [unresolved] = await stored();
  assert.equal(unresolved.employeeId, unknown.id);

  await owner.evaluate(key => {
    const original = Storage.prototype.setItem;
    window.failRecoveryCleanup = true;
    window.recoveryCleanupFailures = 0;
    Storage.prototype.setItem = function (name, data) {
      if (name === key && window.failRecoveryCleanup &&
          JSON.parse(data).length < JSON.parse(this.getItem(name) || '[]').length) {
        window.recoveryCleanupFailures++;
        throw new DOMException('Synthetic recovery cleanup write fault', 'QuotaExceededError');
      }
      return original.call(this, name, data);
    };
  }, storageKey);

  async function verifyWarning(person, outcome) {
    const row = warning.getByRole('listitem').filter({ hasText: person.number });
    await row.getByText(outcome, { exact: true }).waitFor();
    await warning.getByRole('alert').filter({ hasText: /Local recovery bookkeeping could not be synchronized/ }).waitFor();
    assert.equal(await recovery.getByRole('listitem').filter({ hasText: person.number }).count(), 0);
    assert.equal(await recovery.getByRole('listitem').count(), 1);
    await recovery.getByRole('listitem').filter({ hasText: unknown.number }).getByText('Unconfirmed save', { exact: true }).waitFor();
    const records = await stored();
    assert.equal(records[0].id, unresolved.id);
    const stale = records.find(record => record.employeeId === person.id);
    assert.equal(stale.status, 'Pending');
    await row.getByText(new RegExp(stale.id.slice(0, 8))).waitFor();
    return stale.id;
  }

  await t.test('successful acknowledgement remains explicit through failed cleanup, navigation and local retry', async () => {
    const initial = await snapshot(owner, updated);
    const start = requests.length;
    const reason = 'Independent successful acknowledgement with failed cleanup';
    await open(updated, reason);
    const waiting = responseFor(updated);
    await save.click();
    const response = await waiting;
    assert.equal(response.status(), 200);
    assert.deepEqual(await response.json(), { ok: true });
    await owner.locator('.employee-access [role=status]').filter({ hasText: /Acknowledged Change updated/ }).waitFor();
    const attemptId = await verifyWarning(updated, 'Updated');
    const final = await snapshot(owner, updated);
    assert.equal(final.account.version, initial.account.version + 1);
    assert.equal(final.account.departments['staff-dashboard'], 'cashier');
    assert.equal(final.account.departments.kitchen, initial.account.departments.kitchen);
    assert.equal(final.audit.filter(row => row.actorId === author.userId && row.reason === reason).length, 1);
    await capture('updated-with-recovery-storage-warning.png');
    await owner.route(url => url.pathname === endpoint, route => route.fulfill({
      status: 503, json: { error: 'Synthetic roster refresh failure' },
    }), { times: 1 });
    await refresh.click();
    await owner.locator('.employee-access [role=alert]').filter({ hasText: 'Synthetic roster refresh failure' }).waitFor();
    assert.equal(await verifyWarning(updated, 'Updated'), attemptId);
    await refresh.click();
    await owner.locator('.sidebar-nav .nav-item').filter({ hasText: /^\s*Dashboard\s*$/ }).click();
    await access();
    assert.equal(await verifyWarning(updated, 'Updated'), attemptId);
    await warning.getByRole('button', { name: 'Retry recovery storage' }).click();
    assert.equal(await verifyWarning(updated, 'Updated'), attemptId);
    assert.equal(await owner.evaluate(() => window.recoveryCleanupFailures), 2);
    await owner.evaluate(() => { window.failRecoveryCleanup = false; });
    await warning.getByRole('button', { name: 'Retry recovery storage' }).click();
    await warning.waitFor({ state: 'hidden' });
    assert.deepEqual(await stored(), [unresolved]);
    assert.deepEqual(await snapshot(owner, updated), final);
    assert.deepEqual(requests.slice(start), [target(updated)]);
    console.log(JSON.stringify({ case: 'updated-storage-fault', http: 200, writes: 1, version: final.account.version, localRetry: true, unrelatedRetained: true }));
  });

  await t.test('definitive transaction rejection remains explicit until only its own bookkeeping reconciles', async () => {
    const initial = await snapshot(owner, rejected);
    const start = requests.length;
    const ownerReason = 'Independent rejected acknowledgement with failed cleanup';
    const peerReason = 'Separate verified manager update for version fence';
    await open(rejected, ownerReason);
    await owner.evaluate(() => { window.failRecoveryCleanup = true; });
    let peerStatus;
    await owner.route('**' + target(rejected), async intercepted => {
      const update = await browserCall(peer, 'POST', target(rejected), {
        action: 'departments', departments: { ...initial.account.departments, 'staff-dashboard': 'helper' },
        manageAccess: false, version: initial.account.version, credentialVersion: initial.account.credentialVersion, reason: peerReason,
      });
      peerStatus = update.status;
      await intercepted.continue();
    }, { times: 1 });
    const waiting = responseFor(rejected);
    await save.click();
    const response = await waiting;
    assert.equal(peerStatus, 200);
    assert.equal(response.status(), 409);
    assert.equal((await response.json()).code, 'VERSION_CONFLICT');
    await owner.locator('form [role=alert]').getByText('Rejected', { exact: true }).waitFor();
    const attemptId = await verifyWarning(rejected, 'Rejected');
    await owner.getByRole('button', { name: 'Cancel', exact: true }).click();
    assert.equal(await verifyWarning(rejected, 'Rejected'), attemptId);
    const final = await snapshot(owner, rejected);
    assert.equal(final.account.version, initial.account.version + 1);
    assert.equal(final.account.departments['staff-dashboard'], 'helper');
    assert.equal(final.audit.filter(row => row.actorId === peerPrincipal.userId && row.reason === peerReason).length, 1);
    assert.equal(final.audit.some(row => row.reason === ownerReason), false);
    await capture('rejected-with-recovery-storage-warning.png');
    await owner.evaluate(() => { window.failRecoveryCleanup = false; });
    await warning.getByRole('button', { name: 'Retry recovery storage' }).click();
    await warning.waitFor({ state: 'hidden' });
    assert.deepEqual(await stored(), [unresolved]);
    assert.deepEqual(await snapshot(owner, rejected), final);
    assert.deepEqual(requests.slice(start), [target(rejected)]);
    console.log(JSON.stringify({ case: 'rejected-storage-fault', http: 409, writes: 1, version: final.account.version, localRetry: true, unrelatedRetained: true }));
  });
}

module.exports = { workflow };
if (require.main === module) {
  if (process.argv.length === 2) launch();
  else guarded();
}

