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

async function workflow({ t, browserCall, db, pageFor, password, randomUUID, security, signIn, tenant, accounts, screenshotDir }) {
  const endpoint = '/api/access/employees';
  const suffix = randomUUID();
  const owner = await pageFor('reacceptance-owner');
  await signIn(owner, 'owner', 'admin');
  await owner.getByRole('button', { name: 'Access Management', exact: true }).click();
  const people = await Promise.all([
    ['Allocation Employee', 'ALLOC-ONE', { 'staff-dashboard': 'waiter', kitchen: 'kitchen' }],
    ['Allocation Employee', 'ALLOC-TWO', { 'staff-dashboard': 'helper' }],
    ['Delegated Operator', 'ALLOC-PEER', { admin: 'manager' }],
    ['Kitchen Reviewer', 'ALLOC-KITCHEN', { 'staff-dashboard': 'waiter', kitchen: 'kitchen' }],
  ].map(async ([name, employeeId, departments], index) => {
    const ref = db.collection('staff').doc();
    const profile = { restaurantId: tenant, name, employeeId, phone: '0000000000', isActive: true };
    const login = 'allocation-' + index + '-' + suffix + '@example.invalid';
    await ref.create(profile);
    return { ref, profile, login, departments, manageAccess: index === 2 };
  }));
  for (const person of people) {
    const provision = await browserCall(owner, 'POST', endpoint + '/' + person.ref.id, {
      action: 'create', reason: 'Independent allocation fixture setup', login: person.login, password,
      departments: person.departments, manageAccess: person.manageAccess,
    });
    assert.equal(provision.status, 200);
  }
  const [first, second, operator, kitchenEmployee] = people;
  accounts.allocationPeer = { login: operator.login };
  const peer = await pageFor('reacceptance-authorized-peer');
  await signIn(peer, 'allocationPeer', 'admin');
  const principal = async page => {
    const response = await browserCall(page, 'GET', '/api/auth/session');
    assert.equal(response.status, 200);
    return response.data.principal;
  };
  const author = await principal(owner);
  const concurrent = await principal(peer);
  assert.equal(author.restaurantId, tenant);
  assert.equal(concurrent.restaurantId, tenant);
  assert.notEqual(concurrent.userId, author.userId);
  assert.ok(concurrent.capabilities.includes('access.manage'));

  const writes = [];
  owner.on('request', request => {
    if (request.method() === 'POST' && new URL(request.url()).pathname.startsWith(endpoint + '/')) {
      writes.push(new URL(request.url()).pathname);
    }
  });
  const search = owner.getByLabel('Search employees', { exact: true });
  const capture = (page, name) => page.screenshot({ path: path.join(screenshotDir, name), animations: 'disabled',
    mask: [page.locator('input[type=password]')] });
  async function roster(page, person) {
    const response = await browserCall(page, 'GET', endpoint);
    assert.equal(response.status, 200);
    return response.data.employees.find(employee => employee.id === person.ref.id).account;
  }
  async function history(page, person) {
    const response = await browserCall(page, 'GET', endpoint + '/' + person.ref.id + '/history');
    assert.equal(response.status, 200);
    return response.data.records;
  }

  const editPanel = owner.locator('form').filter({ has: owner.getByRole('button', { name: 'Save department access', exact: true }) });
  const staffRole = owner.getByLabel('Staff Dashboard role');
  const reason = owner.getByLabel('Reason for change', { exact: true });
  const save = owner.getByRole('button', { name: 'Save department access', exact: true });
  const cancel = owner.getByRole('button', { name: 'Cancel', exact: true });
  const status = owner.locator('.employee-access [role=status]');
  const recovery = owner.getByRole('region', { name: 'Employee access recovery', exact: true });
  const attemptRows = person => recovery.getByRole('listitem').filter({ hasText: person.profile.employeeId });
  const accessTab = () => owner.getByRole('button', { name: 'Access Management', exact: true }).click();
  const refresh = () => owner.getByRole('button', { name: 'Refresh roster', exact: true }).click();
  const open = async person => {
    await search.fill(person.profile.employeeId);
    const employeeRow = owner.getByRole('row').filter({ hasText: person.profile.employeeId });
    await employeeRow.getByRole('button', { name: /Manage/ }).click();
    await editPanel.getByRole('heading').filter({ hasText: person.profile.employeeId }).waitFor();
  };
  const routeFor = person => '**' + endpoint + '/' + person.ref.id;
  async function peerRole(person, staffRole, reasonText) {
    const initial = await roster(peer, person);
    const next = { ...initial.departments, 'staff-dashboard': staffRole };
    const response = await browserCall(peer, 'POST', endpoint + '/' + person.ref.id, {
      action: 'departments', departments: next, manageAccess: false, reason: reasonText,
      version: initial.version, credentialVersion: initial.credentialVersion,
    });
    assert.equal(response.status, 200);
    const current = await roster(peer, person);
    assert.equal(current.version, initial.version + 1);
    assert.deepEqual(current.departments, next);
    return current;
  }

  await t.test('an individual change after preflight is rejected by the existing transaction and retains the proposal', async () => {
    await refresh();
    await open(second);
    await staffRole.selectOption('cashier');
    const ownerReason = 'Independent individual stale write after preflight';
    const peerReason = 'Independent delegated change after individual preflight';
    await reason.fill(ownerReason);
    const target = routeFor(second);
    const initialCount = writes.length;
    let peerResult;
    await owner.route(target, async route => {
      if (route.request().method() !== 'POST') return route.continue();
      peerResult = await peerRole(second, 'cleaner', peerReason);
      await route.continue();
    }, { times: 1 });
    await save.click();
    const rejected = editPanel.getByRole('alert').filter({ hasText: /Rejected.*account changed/i });
    await rejected.waitFor();
    assert.equal(await staffRole.inputValue(), 'cashier');
    assert.equal(await reason.inputValue(), ownerReason);
    assert.deepEqual(writes.slice(initialCount), [endpoint + '/' + second.ref.id]);
    assert.deepEqual(await roster(peer, second), peerResult);
    const events = await history(peer, second);
    assert.ok(events.some(event => event.actorId === concurrent.userId && event.reason === peerReason));
    assert.equal(events.some(event => event.actorId === author.userId && event.reason === ownerReason), false);
    await rejected.evaluate(element => element.scrollIntoView({ block: 'center' }));
    await capture(owner, 'individual-post-preflight-rejected.png');
    await cancel.click();
    assert.deepEqual(await roster(peer, second), peerResult);
    assert.deepEqual(await history(peer, second), events);
  });

  await t.test('explicit cancellation sends no further command after an unconfirmed save', async () => {
    await open(kitchenEmployee);
    await staffRole.selectOption('cashier');
    const ownerReason = 'Independent cancel following lost acknowledgement';
    await reason.fill(ownerReason);
    const target = routeFor(kitchenEmployee);
    const initialCount = writes.length;
    await owner.route(target, async route => {
      if (route.request().method() !== 'POST') return route.continue();
      const committed = await route.fetch();
      assert.equal(committed.status(), 200);
      await route.abort('failed');
    }, { times: 1 });
    await save.click();
    await editPanel.getByRole('alert').filter({ hasText: /Unconfirmed/ }).waitFor();
    const beforeCancel = await roster(peer, kitchenEmployee);
    assert.equal(beforeCancel.departments['staff-dashboard'], 'cashier');
    await cancel.click();
    await editPanel.waitFor({ state: 'hidden' });
    assert.deepEqual(writes.slice(initialCount), [endpoint + '/' + kitchenEmployee.ref.id]);
    assert.deepEqual(await roster(peer, kitchenEmployee), beforeCancel);
    assert.equal((await history(peer, kitchenEmployee)).filter(event => event.reason === ownerReason && event.actorId === author.userId).length, 1);
    await open(kitchenEmployee);
    assert.equal(await reason.inputValue(), '');
    await cancel.click();
    const dismiss = owner.getByRole('button', { name: 'Dismiss message', exact: true });
    if (await dismiss.isVisible()) await dismiss.click();
  });

  await t.test('a verified no-change follow-up keeps the earlier unconfirmed save distinct', async () => {
    await open(first);
    assert.equal(await staffRole.inputValue(), 'waiter');
    await staffRole.selectOption('cashier');
    const ownerReason = 'Independent Cashier proposal with an uncertain write';
    const peerReason = 'Independent manager assigns Cashier separately';
    await reason.fill(ownerReason);
    const target = routeFor(first);
    const initialCount = writes.length;
    const initial = await roster(peer, first);
    let stoppedRequests = 0;
    await owner.route(target, async route => {
      if (route.request().method() !== 'POST') return route.continue();
      stoppedRequests++;
      await route.abort('failed');
    }, { times: 1 });
    await save.click();
    const unconfirmed = editPanel.getByRole('alert').filter({ hasText: /Unconfirmed/ });
    await unconfirmed.waitFor();
    assert.deepEqual(await roster(peer, first), initial);
    const dismiss = owner.getByRole('button', { name: 'Dismiss message', exact: true });
    if (await dismiss.isVisible()) await dismiss.click();
    await unconfirmed.evaluate(element => element.scrollIntoView({ block: 'center' }));
    await capture(owner, 'individual-unconfirmed-before-roster.png');

    const updated = await peerRole(first, 'cashier', peerReason);
    await refresh();
    await editPanel.getByRole('alert').filter({ hasText: /Fresh review required/ }).waitFor();
    const earlierStatus = status.filter({ hasText: /earlier save is unconfirmed/i });
    await earlierStatus.waitFor();
    assert.equal(await staffRole.inputValue(), 'cashier');
    assert.equal(await reason.inputValue(), ownerReason);
    assert.deepEqual(writes.slice(initialCount), [endpoint + '/' + first.ref.id]);
    await earlierStatus.evaluate(element => element.scrollIntoView({ block: 'center' }));
    await capture(owner, 'individual-unconfirmed-during-review.png');

    await save.click();
    const verified = status.filter({ hasText: /verified no change at the time of the roster check/i });
    await verified.waitFor();
    await editPanel.waitFor({ state: 'hidden' });
    const finalStatus = await verified.innerText();
    const historicalUncertaintyVisible = await owner.locator('.employee-access').getByText(/earlier save is unconfirmed|previous (save|write) remains unconfirmed/i).first().isVisible();
    assert.equal(stoppedRequests, 1);
    assert.deepEqual(writes.slice(initialCount), [endpoint + '/' + first.ref.id]);
    assert.deepEqual(await roster(peer, first), updated);
    assert.deepEqual((await first.ref.get()).data(), first.profile);
    const events = await history(peer, first);
    const matchingPeer = events.filter(event => event.reason === peerReason && event.actorId === concurrent.userId);
    const ownerAudit = events.filter(event => event.reason === ownerReason && event.actorId === author.userId);
    assert.equal(matchingPeer.length, 1);
    assert.equal(ownerAudit.length, 0);
    await verified.evaluate(element => element.scrollIntoView({ block: 'center' }));
    await capture(owner, 'individual-unconfirmed-after-no-change.png');
    console.log(JSON.stringify({ case: 'unconfirmed-after-no-change', ownerRequests: writes.length - initialCount,
      firstWriteReachedServer: false, peerAudit: matchingPeer.length, ownerAudit: ownerAudit.length,
      originalRole: initial.departments['staff-dashboard'], currentRole: updated.departments['staff-dashboard'],
      originalVersion: initial.version, finalVersion: updated.version, historicalUncertaintyVisible, finalStatus }));
    assert.equal(historicalUncertaintyVisible, true,
      'A later roster check cannot resolve who made the earlier uncertain change. Preserve the earlier uncertainty alongside Verified no change.');
    await attemptRows(first).getByText('Unconfirmed save', { exact: true }).waitFor();
    await attemptRows(first).getByText('Staff Dashboard · Cashier', { exact: true }).waitFor();
  });

  await t.test('repeated unresolved attempts survive mixed bulk completion, a failed roster read, filters and explicit dismissal', async () => {
    await search.fill('Allocation Employee');
    await owner.getByRole('checkbox', { name: /Select Allocation Employee ALLOC-ONE/ }).check();
    await owner.getByRole('checkbox', { name: /Select Allocation Employee ALLOC-TWO/ }).check();
    await owner.getByLabel('Department for selected employees').selectOption('staff-dashboard');
    await owner.getByLabel('Role for selected employees').selectOption('waiter');
    await owner.getByLabel('Reason for selected change').fill('Independent mixed batch acknowledgement test');
    const startingWrites = writes.length;
    const target = routeFor(first);
    const rosterRoute = url => url.pathname === endpoint;
    let failedRead = 0;
    await owner.route(rosterRoute, async route => {
      if (route.request().method() !== 'GET' || writes.length === startingWrites) return route.continue();
      failedRead++;
      await route.abort('failed');
    });
    await owner.route(target, async route => {
      if (route.request().method() !== 'POST') return route.continue();
      assert.equal((await route.fetch()).status(), 200);
      await route.abort('failed');
    }, { times: 1 });
    try {
      await owner.getByRole('button', { name: 'Confirm changes to 2 employees', exact: true }).click();
      const result = owner.getByRole('region', { name: 'Bulk update results', exact: true });
      await result.getByRole('listitem').filter({ hasText: first.profile.employeeId }).getByText('Unconfirmed', { exact: true }).waitFor();
      await result.getByRole('listitem').filter({ hasText: second.profile.employeeId }).getByText('Updated', { exact: true }).waitFor();
      await attemptRows(first).getByText('Staff Dashboard · Waiter', { exact: true }).waitFor();
      assert.equal(await attemptRows(first).count(), 2);
      assert.equal(await attemptRows(second).count(), 0);
      assert.equal(failedRead, 1);
      assert.deepEqual(writes.slice(startingWrites), [endpoint + '/' + first.ref.id, endpoint + '/' + second.ref.id]);
      for (const person of [first, second]) {
        assert.equal((await roster(peer, person)).departments['staff-dashboard'], 'waiter');
        assert.equal((await history(peer, person)).filter(event =>
          event.actorId === author.userId && event.reason === 'Independent mixed batch acknowledgement test').length, 1);
      }
      await recovery.evaluate(element => element.scrollIntoView({ block: 'start' }));
      await capture(owner, 'bulk-mixed-recovery.png');
    } finally {
      await owner.unroute(rosterRoute);
    }
    await search.fill(second.profile.employeeId);
    assert.equal(await attemptRows(first).count(), 2);
    await refresh();
    await attemptRows(first).getByText('Staff Dashboard · Waiter', { exact: true }).waitFor();
    const beforeDismiss = await roster(peer, first);
    const historyBefore = await history(peer, first);
    const toDismiss = attemptRows(first).filter({ hasText: 'Staff Dashboard · Cashier' });
    await toDismiss.getByRole('button', { name: /Dismiss unresolved notice/ }).click();
    await status.filter({ hasText: /Dismissed the notice.*still unconfirmed/ }).waitFor();
    assert.equal(await attemptRows(first).count(), 1);
    assert.deepEqual(await roster(peer, first), beforeDismiss);
    assert.deepEqual(await history(peer, first), historyBefore);
    assert.equal(writes.length, startingWrites + 2);
  });

  await t.test('a pending request survives navigation and its acknowledgement settles only that attempt', async () => {
    await open(first);
    assert.equal(await staffRole.inputValue(), 'waiter');
    await staffRole.selectOption('helper');
    const intended = 'Independent acknowledged follow-up after pending navigation';
    await reason.fill(intended);
    const startingWrites = writes.length;
    let release;
    const held = new Promise(resolve => { release = resolve; });
    const target = routeFor(first);
    await owner.route(target, async route => {
      if (route.request().method() !== 'POST') return route.continue();
      await held;
      await route.continue();
    }, { times: 1 });
    const pending = attemptRows(first).filter({ hasText: 'Pending save' });
    try {
      await save.click();
      await pending.getByText('Staff Dashboard · Helper', { exact: true }).waitFor();
      assert.equal(await pending.getByRole('button', { name: /Dismiss/ }).count(), 0);
      await owner.locator('.sidebar-nav .nav-item').filter({ hasText: /^\s*Dashboard\s*$/ }).click();
      await recovery.waitFor({ state: 'hidden' });
      await accessTab();
      await pending.getByText('Staff Dashboard · Helper', { exact: true }).waitFor();
      assert.equal(await attemptRows(first).count(), 2);
      await capture(owner, 'pending-after-navigation.png');
    } finally {
      release();
    }
    await pending.waitFor({ state: 'hidden' });
    assert.deepEqual(writes.slice(startingWrites), [endpoint + '/' + first.ref.id]);
    assert.equal((await roster(peer, first)).departments['staff-dashboard'], 'helper');
    assert.equal((await history(peer, first)).filter(event => event.actorId === author.userId && event.reason === intended).length, 1);
    assert.equal(await attemptRows(first).count(), 1);
    await attemptRows(first).getByText('Staff Dashboard · Waiter', { exact: true }).waitFor();
    await owner.reload();
    await accessTab();
    await attemptRows(first).getByText('Unconfirmed save', { exact: true }).waitFor();
    assert.equal(await attemptRows(first).count(), 1);
    assert.equal((await roster(peer, first)).departments['staff-dashboard'], 'helper');
    await capture(owner, 'unresolved-after-reload.png');
  });

  await t.test('recovery remains scoped to the authenticated actor and restaurant in the same tab', async () => {
    await attemptRows(first).getByText('Unconfirmed save', { exact: true }).waitFor();
    const unresolved = recovery.getByRole('listitem').filter({ hasText: 'Unconfirmed save' });
    const originalCount = await unresolved.count();
    const switchOwner = async login => {
      assert.equal((await browserCall(owner, 'POST', '/api/auth/logout', {})).status, 200);
      await signIn(owner, login, 'admin');
      await accessTab();
      await search.waitFor();
    };
    await switchOwner('allocationPeer');
    assert.equal((await principal(owner)).userId, concurrent.userId);
    assert.equal((await principal(owner)).restaurantId, tenant);
    assert.equal(await recovery.count(), 0);
    const otherRestaurant = 'recovery-scope-' + randomUUID();
    const otherOwner = db.collection('admins').doc();
    await otherOwner.create({ restaurantId: otherRestaurant, name: 'Recovery scope owner',
      restaurantName: 'Independent recovery scope tenant', restaurantTimezone: 'Asia/Kolkata' });
    accounts.recoveryOther = { login: 'recovery-other-' + suffix + '@example.invalid' };
    await security.provision({ restaurantId: otherRestaurant, adminId: otherOwner.id, login: accounts.recoveryOther.login,
      role: 'owner', password, reason: 'Independent local recovery scope verification' }, null, true);
    await switchOwner('recoveryOther');
    assert.equal((await principal(owner)).restaurantId, otherRestaurant);
    assert.equal(await recovery.count(), 0);
    await switchOwner('owner');
    assert.equal((await principal(owner)).userId, author.userId);
    await attemptRows(first).getByText('Unconfirmed save', { exact: true }).waitFor();
    assert.equal(await unresolved.count(), originalCount);
  });
}

module.exports = { workflow };
if (require.main === module) {
  if (process.argv.length === 2) launch();
  else guarded();
}

