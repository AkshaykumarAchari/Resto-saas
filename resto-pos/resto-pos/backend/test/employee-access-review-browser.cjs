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
    ').workflow({ t, browserCall, db, digest, pageFor, password, randomUUID, signIn, tenant, accounts, screenshotDir });\n';
  runSource(source.slice(0, start) + caseLine + source.slice(cleanup), harness);
}

async function workflow({ t, browserCall, db, digest, pageFor, password, randomUUID, signIn, tenant, accounts, screenshotDir }) {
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
  const reviewHeading = owner.getByRole('heading', { name: 'Change access for selected employees', exact: true });
  const list = owner.getByRole('list', { name: 'Complete selection', exact: true });
  const row = person => list.getByRole('listitem').filter({ hasText: person.profile.employeeId });
  const checkbox = person => owner.getByRole('checkbox', { name: 'Select ' + person.profile.name + ' ' + person.profile.employeeId, exact: true });
  const search = owner.getByLabel('Search employees', { exact: true });
  const filters = owner.locator('.employee-access-filters');
  const departmentFilter = filters.locator('select').filter({ has: owner.locator('option[value=admin]') });
  const statusFilter = owner.getByLabel('Account status');
  const department = owner.getByLabel('Department for selected employees');
  const role = owner.getByLabel('Role for selected employees');
  const reason = owner.getByLabel('Reason for selected change', { exact: true });
  const result = owner.getByRole('region', { name: 'Bulk update results', exact: true });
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

  await t.test('independent selection review keeps both similarly named employees visible under all roster filters', async () => {
    await owner.getByRole('button', { name: 'Refresh roster', exact: true }).click();
    await search.fill('Allocation Employee');
    await checkbox(first).check();
    await checkbox(second).check();
    await departmentFilter.selectOption('admin');
    await owner.getByText('2 selected · 2 hidden by filters', { exact: true }).waitFor();
    for (const person of [first, second]) {
      await row(person).getByText('Hidden by filters', { exact: false }).waitFor();
      await row(person).getByText(person.login, { exact: false }).waitFor();
    }
    await departmentFilter.selectOption('');
    await statusFilter.selectOption('Inactive');
    await owner.getByText('2 selected · 2 hidden by filters', { exact: true }).waitFor();
    await statusFilter.selectOption('');
    await search.fill(first.profile.employeeId);
    await owner.getByText('2 selected · 1 hidden by filters', { exact: true }).waitFor();
    await row(first).getByText('No change', { exact: true }).waitFor();
    await row(second).getByText('Grant', { exact: true }).waitFor();
    await row(first).getByText(/Current access:.*Staff Dashboard.*Kitchen Dashboard/).waitFor();
    await row(second).getByText('Current access: Staff Dashboard (Helper)', { exact: true }).waitFor();
    await reason.fill('Independent filtered allocation review');
    await capture(owner, 'selected-under-filter.png');
    await row(second).getByRole('button', { name: /Remove Allocation Employee \(ALLOC-TWO\) from selection/ }).click();
    assert.equal(await list.getByRole('listitem').count(), 1);
    await department.selectOption('staff-dashboard');
    await role.selectOption('cashier');
    await row(first).getByText('Reassign', { exact: true }).waitFor();
    await row(first).getByText(/Waiter → Cashier/).waitFor();
    await role.selectOption('');
    await row(first).getByText('Remove', { exact: true }).waitFor();
    await row(first).getByText(/Waiter → No access/).waitFor();
    await owner.getByRole('button', { name: 'Cancel selection', exact: true }).click();
    await reviewHeading.waitFor({ state: 'hidden' });
    assert.deepEqual(writes, []);
    assert.deepEqual((await roster(owner, first)).departments, first.departments);
    assert.deepEqual((await roster(owner, second)).departments, second.departments);
    console.log('Selection verified in Chrome: both hidden by department and status, one hidden by search, distinct IDs and logins, four action labels, hidden removal, and zero cancellation writes.');
  });

  await t.test('concurrent removal cannot leave a reviewed no-change result that misstates current permissions', async () => {
    await search.fill(first.profile.employeeId);
    await checkbox(first).check();
    await department.selectOption('kitchen');
    await role.selectOption('kitchen');
    await row(first).getByText('No change', { exact: true }).waitFor();
    await reason.fill('Independent attempt to keep Kitchen assigned');
    await capture(owner, 'stale-before.png');

    const before = await roster(peer, first);
    assert.deepEqual(before.departments, first.departments);
    const peerReason = 'Independent concurrent removal by delegated manager';
    const response = await browserCall(peer, 'POST', endpoint + '/' + first.ref.id, {
      action: 'departments', reason: peerReason, departments: { 'staff-dashboard': 'waiter' },
      manageAccess: false, version: before.version, credentialVersion: before.credentialVersion,
    });
    assert.equal(response.status, 200);
    const afterPeer = await roster(peer, first);
    assert.equal(afterPeer.version, before.version + 1);
    assert.deepEqual(afterPeer.departments, { 'staff-dashboard': 'waiter' });
    await row(first).getByText('No change', { exact: true }).waitFor();

    const observedRead = owner.waitForResponse(response => new URL(response.url()).pathname === endpoint &&
      response.request().method() === 'GET');
    const confirm = owner.getByRole('button', { name: 'Confirm changes to 1 employees', exact: true });
    await confirm.click();
    const preflight = await observedRead;
    assert.equal(preflight.status(), 200);
    const current = (await preflight.json()).employees.find(employee => employee.id === first.ref.id);
    assert.equal(current.account.version, afterPeer.version);
    assert.deepEqual(current.account.departments, afterPeer.departments);
    const warning = owner.locator('.employee-access [role=alert]').filter({ hasText: /changed|review|stale/i }).first();
    await result.or(warning).first().waitFor();
    const claimsNoChange = await result.getByText('No change', { exact: true }).isVisible();
    const displayedResult = (await result.isVisible()) ? (await result.innerText()).split('\n').filter(Boolean).slice(0, 4) : [];
    await capture(owner, 'stale-after.png');

    const final = await roster(peer, first);
    const firstHistory = await history(peer, first);
    assert.ok(firstHistory.some(event => event.reason === peerReason && event.actorId === concurrent.userId));
    assert.deepEqual(final.departments, afterPeer.departments);
    assert.equal(final.version, afterPeer.version);
    assert.deepEqual((await first.ref.get()).data(), first.profile);
    assert.deepEqual((await second.ref.get()).data(), second.profile);
    assert.deepEqual(writes, []);
    console.log(JSON.stringify({ case: 'stale-no-change', beforeVersion: before.version,
      preflightVersion: current.account.version, finalVersion: final.version, originalKitchen: before.departments.kitchen,
      preflightKitchen: current.account.departments.kitchen ?? null, finalKitchen: final.departments.kitchen ?? null,
      peerTransaction: response.status, preflightStatus: preflight.status(), ownerMutationRequests: writes.length,
      staffGrant: final.departments['staff-dashboard'], peerAudit: true, displayedResult, claimsNoChange }));
    assert.equal(claimsNoChange, false,
      'A fresh roster shows the reviewed Kitchen grant was removed. Report that the selection changed and require review before another write.');
    await row(first).getByText('Fresh review required', { exact: true }).waitFor();
    await row(first).getByText('Grant', { exact: true }).waitFor();
    assert.equal(await reason.inputValue(), 'Independent attempt to keep Kitchen assigned');
    assert.deepEqual(writes, []);
    await confirm.click();
    await result.getByText('Updated', { exact: true }).waitFor();
    assert.deepEqual(writes, [endpoint + '/' + first.ref.id]);
    assert.deepEqual((await roster(peer, first)).departments, first.departments);
    assert.ok((await history(peer, first)).some(event => event.reason === 'Independent attempt to keep Kitchen assigned' && event.actorId === author.userId));
  });

  await t.test('mixed completion verifies no-change rows after mutations and retains a named row for fresh review', async () => {
    const confirm = count => owner.getByRole('button', { name: 'Confirm changes to ' + count + ' employees', exact: true });
    await search.fill('Allocation Employee');
    await checkbox(first).check();
    await checkbox(second).check();
    await row(first).getByText('No change', { exact: true }).waitFor();
    await row(second).getByText('Grant', { exact: true }).waitFor();
    await reason.fill('Independent mixed review check');
    const before = await roster(peer, first);
    const target = '**' + endpoint + '/' + second.ref.id;
    const priorWriteCount = writes.length;
    await owner.route(target, async route => {
      if (route.request().method() !== 'POST') return route.continue();
      const changed = await browserCall(peer, 'POST', endpoint + '/' + first.ref.id, {
        action: 'departments', reason: 'Independent removal during another employee update',
        departments: { 'staff-dashboard': 'waiter' }, manageAccess: false,
        version: before.version, credentialVersion: before.credentialVersion,
      });
      assert.equal(changed.status, 200);
      await route.continue();
    });
    try {
      await confirm(2).click();
      const firstResult = result.getByRole('listitem').filter({ hasText: first.profile.employeeId });
      const secondResult = result.getByRole('listitem').filter({ hasText: second.profile.employeeId });
      await firstResult.getByText('Fresh review required', { exact: true }).waitFor();
      await secondResult.getByText('Updated', { exact: true }).waitFor();
      assert.deepEqual(writes.slice(priorWriteCount), [endpoint + '/' + second.ref.id]);
      assert.deepEqual((await roster(peer, first)).departments, { 'staff-dashboard': 'waiter' });
      assert.deepEqual((await roster(peer, second)).departments, { ...second.departments, kitchen: 'kitchen' });
      await capture(owner, 'mixed-result.png');
    } finally {
      await owner.unroute(target);
    }

    await search.fill(second.profile.employeeId);
    await checkbox(second).check();
    await reason.fill('Verify already assigned Kitchen role');
    const saved = await roster(peer, second);
    const auditBefore = await history(peer, second);
    await confirm(1).click();
    await result.getByText('Verified no change', { exact: true }).waitFor();
    await result.getByText(/at the time of the roster check/).waitFor();
    assert.equal(writes.length, priorWriteCount + 1);
    assert.deepEqual(await roster(peer, second), saved);
    assert.deepEqual(await history(peer, second), auditBefore);
    await capture(owner, 'verified-no-change.png');
  });

  await t.test('individual permission editor requires fresh review and preserves an unrelated concurrent grant', async () => {
    await search.fill(first.profile.employeeId);
    await owner.getByRole('row').filter({ hasText: first.profile.employeeId }).getByRole('button', { name: /Manage/ }).click();
    await owner.getByLabel('Staff Dashboard role').selectOption('cashier');
    const reasonText = 'Independent individually reviewed Staff role';
    await owner.getByLabel('Reason for change', { exact: true }).fill(reasonText);
    const before = await roster(peer, first);
    const changed = await browserCall(peer, 'POST', endpoint + '/' + first.ref.id, {
      action: 'departments', reason: 'Independent concurrent Staff reassignment and Kitchen grant',
      departments: { 'staff-dashboard': 'helper', kitchen: 'kitchen' }, manageAccess: false,
      version: before.version, credentialVersion: before.credentialVersion,
    });
    assert.equal(changed.status, 200);
    const priorWrites = writes.length;
    const save = owner.getByRole('button', { name: 'Save department access', exact: true });
    await save.click();
    await owner.getByRole('alert').filter({ hasText: 'Review the current and proposed access before saving again' }).waitFor();
    assert.equal(writes.length, priorWrites);
    assert.equal(await owner.getByLabel('Staff Dashboard role').inputValue(), 'cashier');
    assert.equal(await owner.getByLabel('Kitchen Dashboard role').inputValue(), 'kitchen');
    assert.equal(await owner.getByLabel('Reason for change', { exact: true }).inputValue(), reasonText);
    await capture(owner, 'individual-review.png');
    await save.click();
    await owner.getByText(/Allocation Employee updated/).waitFor();
    assert.deepEqual(writes.slice(priorWrites), [endpoint + '/' + first.ref.id]);
    assert.deepEqual((await roster(peer, first)).departments, { 'staff-dashboard': 'cashier', kitchen: 'kitchen' });
    assert.equal((await history(peer, first)).filter(event => event.reason === reasonText && event.actorId === author.userId).length, 1);
    assert.deepEqual((await first.ref.get()).data(), first.profile);
  });

  async function changeOperationalRoles(person, grants, reason) {
    const state = await roster(peer, person);
    const response = await browserCall(peer, 'POST', endpoint + '/' + person.ref.id, {
      action: 'departments', departments: grants, manageAccess: false, reason,
      version: state.version, credentialVersion: state.credentialVersion,
    });
    assert.equal(response.status, 200);
  }
  const refreshRoster = () => owner.getByRole('button', { name: 'Refresh roster', exact: true }).click();
  const manage = person => owner.getByRole('row').filter({ hasText: person.profile.employeeId }).getByRole('button', { name: /Manage/ });
  const staffRole = owner.getByLabel('Staff Dashboard role');
  const kitchenRole = owner.getByLabel('Kitchen Dashboard role');
  const changeReason = owner.getByLabel('Reason for change', { exact: true });
  const saveDepartment = owner.getByRole('button', { name: 'Save department access', exact: true });
  const cancelEdit = owner.getByRole('button', { name: 'Cancel', exact: true });

  await t.test('the individual editor keeps an explicit role choice across successive authoritative reviews', async () => {
    await changeOperationalRoles(first, first.departments, 'Prepare the original Waiter role');
    await refreshRoster();
    await search.fill(first.profile.employeeId);
    await manage(first).click();
    assert.equal(await staffRole.inputValue(), 'waiter');
    await staffRole.selectOption('cashier');
    const intendedReason = 'Independent explicit Cashier choice across reviews';
    await changeReason.fill(intendedReason);
    const startingWrites = writes.length;
    const sequence = [
      ['cashier', 'Cashier', false], ['helper', 'Helper', true],
      ['cashier', 'Cashier', false], ['cleaner', 'Cleaner', true],
    ];
    for (const [index, [role, display, kitchen]] of sequence.entries()) {
      const grants = { 'staff-dashboard': role, ...(kitchen ? { kitchen: 'kitchen' } : {}) };
      await changeOperationalRoles(first, grants, 'Manager review change ' + (index + 1));
      const actual = await roster(peer, first);
      await saveDepartment.click();
      await owner.getByText(new RegExp('Current access:.*Staff Dashboard \\(' + display + '\\)')).waitFor();
      await owner.getByRole('alert').filter({ hasText: /Review the current and proposed access before saving again/ }).waitFor();
      assert.equal(await staffRole.inputValue(), 'cashier', 'The owner never changed the explicit Cashier proposal. A refresh must leave that proposal available for review.');
      assert.equal(await kitchenRole.inputValue(), kitchen ? 'kitchen' : '');
      assert.equal(await changeReason.inputValue(), intendedReason);
      assert.equal(writes.length, startingWrites);
      assert.deepEqual(await roster(peer, first), actual);
      if (index === 1) await capture(owner, 'individual-successive-review.png');
    }
    await saveDepartment.click();
    await owner.getByText(/Allocation Employee updated/).waitFor();
    assert.deepEqual(writes.slice(startingWrites), [endpoint + '/' + first.ref.id]);
    assert.deepEqual((await roster(peer, first)).departments, { 'staff-dashboard': 'cashier', kitchen: 'kitchen' });
    const events = await history(peer, first);
    assert.equal(events.filter(event => event.reason === intendedReason && event.actorId === author.userId).length, 1);
    for (let index = 1; index <= sequence.length; index++) {
      assert.ok(events.some(event => event.reason === 'Manager review change ' + index && event.actorId === concurrent.userId));
    }
    assert.deepEqual((await first.ref.get()).data(), first.profile);
  });

  await t.test('explicit original choice, reset, delegation, cancellation and verified individual no change remain distinct', async () => {
    await search.fill(second.profile.employeeId);
    await manage(second).click();
    const initial = await roster(peer, second);
    await owner.getByRole('button', { name: 'Keep this Staff Dashboard role', exact: true }).click();
    await kitchenRole.selectOption('');
    const adminRole = owner.getByLabel('Restaurant Admin role');
    await adminRole.selectOption('manager');
    const delegation = owner.getByLabel('May manage operational employee access');
    await delegation.check();
    await adminRole.selectOption('');
    await owner.getByText(/delegation requires a Restaurant Admin role/).waitFor();
    assert.equal(await delegation.isChecked(), true);
    assert.equal(await saveDepartment.isDisabled(), true);
    await owner.getByRole('button', { name: 'Use current delegation', exact: true }).click();
    await owner.getByRole('button', { name: 'Use current Restaurant Admin role', exact: true }).click();
    await changeReason.fill('Distinct explicit and reset role choices');

    await changeOperationalRoles(second, { ...initial.departments, 'staff-dashboard': 'waiter' }, 'Manager changes an explicitly retained original role');
    await refreshRoster();
    await owner.getByText(/Current access:.*Staff Dashboard \(Waiter\)/).waitFor();
    assert.equal(await staffRole.inputValue(), initial.departments['staff-dashboard']);
    assert.equal(await kitchenRole.inputValue(), '');
    await owner.getByRole('button', { name: 'Use current Staff Dashboard role', exact: true }).click();
    assert.equal(await staffRole.inputValue(), 'waiter');
    await capture(owner, 'individual-reset.png');
    const before = await roster(peer, second);
    const priorAudit = await history(peer, second);
    const startingWrites = writes.length;
    await cancelEdit.click();
    await manage(second).click();
    assert.equal(await changeReason.inputValue(), '');
    assert.equal(await staffRole.inputValue(), 'waiter');
    assert.equal(await kitchenRole.inputValue(), 'kitchen');
    await changeReason.fill('Verify current individual permissions without writing');
    await saveDepartment.click();
    await owner.getByText(/verified no change at the time of the roster check/).waitFor();
    assert.equal(await saveDepartment.count(), 0);
    assert.equal(writes.length, startingWrites);
    assert.deepEqual(await roster(peer, second), before);
    assert.deepEqual(await history(peer, second), priorAudit);
    await capture(owner, 'individual-verified-no-change.png');
  });

  await t.test('a pending preflight isolates drafts and an unconfirmed acknowledgement retains explicit choices', async () => {
    await search.fill('Allocation Employee');
    await manage(second).click();
    await staffRole.selectOption('cashier');
    await kitchenRole.selectOption('');
    const intendedReason = 'Preserve explicit choices after missing acknowledgement';
    await changeReason.fill(intendedReason);
    const started = writes.length;
    let release;
    let arrived;
    const hold = new Promise(resolve => { release = resolve; });
    const pending = new Promise(resolve => { arrived = resolve; });
    const matchesRoster = url => url.pathname === endpoint;
    await owner.route(matchesRoster, async route => {
      arrived();
      await hold;
      await route.continue();
    }, { times: 1 });
    const target = '**' + endpoint + '/' + second.ref.id;
    let attempts = 0;
    await owner.route(target, async route => {
      if (route.request().method() !== 'POST') return route.continue();
      attempts++;
      const acknowledgement = await route.fetch();
      assert.equal(acknowledgement.status(), 200);
      await route.abort('failed');
    });
    try {
      await saveDepartment.click();
      await pending;
      assert.equal(await staffRole.isDisabled(), true);
      assert.equal(await manage(first).isDisabled(), true);
      assert.equal(await cancelEdit.isDisabled(), true);
    } finally {
      release();
    }
    try {
      await owner.getByRole('alert').filter({ hasText: /Unconfirmed.*Check the roster and access history/ }).waitFor();
      assert.equal(attempts, 1);
      assert.deepEqual(writes.slice(started), [endpoint + '/' + second.ref.id]);
      assert.equal(await staffRole.inputValue(), 'cashier');
      assert.equal(await kitchenRole.inputValue(), '');
      assert.equal(await changeReason.inputValue(), intendedReason);
      assert.deepEqual((await roster(peer, second)).departments, { 'staff-dashboard': 'cashier' });
      assert.equal((await history(peer, second)).filter(event => event.reason === intendedReason && event.actorId === author.userId).length, 1);
      await capture(owner, 'individual-unconfirmed.png');
    } finally {
      await owner.unroute(target);
    }
    await manage(first).click();
    await owner.getByText(/Closed the department edit.*earlier save is unconfirmed/).waitFor();
    assert.equal(await changeReason.inputValue(), '');
    assert.equal(await staffRole.inputValue(), 'cashier');
    assert.equal(await kitchenRole.inputValue(), 'kitchen');
    assert.equal(await owner.getByRole('alert').filter({ hasText: 'Unconfirmed' }).count(), 0);
    await cancelEdit.click();
  });

  await t.test('Kitchen initial sign-in is quiet and genuine failures remain visible', async () => {
    const kitchen = await pageFor('reacceptance-kitchen', owner.context());
    const launch = await owner.getByRole('link', { name: 'Kitchen sign-in link', exact: true }).getAttribute('href');
    assert.equal(new URL(launch).searchParams.get('restaurantId'), tenant);
    await kitchen.goto(launch);
    await kitchen.getByRole('heading', { name: 'Kitchen Staff Login', exact: true }).waitFor();
    assert.equal(await kitchen.getByRole('alert').count(), 0);
    await capture(kitchen, 'kitchen-initial.png');
    await kitchen.getByLabel('Login', { exact: true }).fill(kitchenEmployee.login);
    await kitchen.getByLabel('Password', { exact: true }).fill('Incorrect-synthetic-password');
    const connect = kitchen.getByRole('button', { name: 'Connect Kitchen Display', exact: true });
    await connect.click();
    await kitchen.getByRole('alert').filter({ hasText: 'Invalid credentials' }).first().waitFor();
    await kitchen.context().setOffline(true);
    try {
      await connect.click();
      await kitchen.getByRole('alert').filter({ hasText: /Connection failed|Failed to fetch/ }).first().waitFor();
    } finally {
      await kitchen.context().setOffline(false);
    }
    async function signIntoKitchen(page) {
      await page.getByLabel('Login', { exact: true }).fill(kitchenEmployee.login);
      await page.getByLabel('Password', { exact: true }).fill(password);
      await page.getByRole('button', { name: 'Connect Kitchen Display', exact: true }).click();
      await page.getByRole('button', { name: 'Open staff profile', exact: true }).waitFor();
    }
    await signIntoKitchen(kitchen);
    await kitchen.getByRole('button', { name: 'Open staff profile', exact: true }).click();
    await kitchen.getByText(kitchenEmployee.profile.name, { exact: true }).waitFor();
    await kitchen.getByText(kitchenEmployee.profile.employeeId, { exact: true }).waitFor();
    await capture(kitchen, 'kitchen-profile.png');
    const currentCookie = (await kitchen.context().cookies()).find(cookie => cookie.name === 'reztro_kitchen');
    assert.ok(currentCookie);
    await db.collection('authSessions').doc(digest(currentCookie.value)).update({ expiresAt: new Date(Date.now() - 1000) });
    await kitchen.reload();
    await kitchen.getByRole('alert').filter({ hasText: /Invalid or expired session/ }).first().waitFor();
    await capture(kitchen, 'kitchen-expired.png');

    await signIntoKitchen(kitchen);
    const replacement = await pageFor('reacceptance-kitchen-replacement', kitchen.context());
    await replacement.goto(launch);
    const prior = (await kitchen.context().cookies()).find(cookie => cookie.name === 'reztro_kitchen');
    const signedIn = await browserCall(replacement, 'POST', '/api/auth/admin-login', {
      login: kitchenEmployee.login, password, restaurantId: tenant,
    });
    const updated = (await kitchen.context().cookies()).find(cookie => cookie.name === 'reztro_kitchen');
    assert.equal(signedIn.status, 200);
    assert.equal(signedIn.data.principal.restaurantId, tenant);
    assert.ok(prior && updated && prior.value !== updated.value);
    await kitchen.reload();
    await kitchen.getByRole('alert').filter({ hasText: /This tab's session changed/ }).first().waitFor();
    await capture(kitchen, 'kitchen-changed.png');
    assert.equal((await principal(owner)).userId, author.userId);
    assert.equal((await principal(peer)).userId, concurrent.userId);
    console.log('Kitchen: initial alert absent. Invalid credentials, connection failure, expiry and replaced binding displayed. Own profile and independent Admin sessions verified.');
  });
}

module.exports = { workflow };
if (require.main === module) {
  if (process.argv.length === 2) launch();
  else guarded();
}
