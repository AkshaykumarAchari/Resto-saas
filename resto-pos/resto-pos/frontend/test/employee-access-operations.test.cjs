'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const ts = require('typescript');

const source = readFileSync(path.join(__dirname, '../src/pages/admin/sub-pages/StaffManagement/employeeAccessOperations.ts'), 'utf8');
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });

const principal = (userId = 'owner', restaurantId = 'restaurant-a', overrides = {}) => ({
  application: 'admin', kind: 'staff', userId, restaurantId, capabilities: ['access.manage'], ...overrides,
});
const employee = (id = 'staff-doc') => ({
  id, employeeId: 'EMP-010', name: 'Synthetic Employee',
  account: { login: 'unneeded-login', version: 13, credentialVersion: 7, manageAccess: true,
    departments: { admin: 'manager', 'staff-dashboard': 'waiter', kitchen: 'kitchen' },
    privateFixtureData: 'must-not-be-persisted' },
});
const id = number => number.toString(16).padStart(32, '0');

function load(storage = new Map(), window = new EventTarget()) {
  const faults = new Map();
  const fail = (method, times = 1) => faults.set(method, times);
  const check = method => {
    const remaining = faults.get(method) || 0;
    if (!remaining) return;
    faults.set(method, remaining - 1);
    throw Error('Injected ' + method + ' failure');
  };
  const area = {
    getItem: key => { check('getItem'); return storage.get(key) ?? null; },
    setItem: (key, value) => { check('setItem'); storage.set(key, value); },
    removeItem: key => { check('removeItem'); storage.delete(key); },
  };
  const module = { exports: {} };
  new Function('exports', 'require', 'sessionStorage', 'window', outputText)(module.exports,
    () => ({ departments: ['admin', 'staff-dashboard', 'kitchen'] }), area, window);
  return { ...module.exports, storage, window, fail };
}

test('separate writes retain their own outcome through unrelated acknowledgements and later observations', () => {
  const model = load();
  const row = employee();
  const pending = [1, 2, 3, 4].map(number => model.createAccessAttempt(id(number), number, row, 'departments',
    { admin: 'manager', 'staff-dashboard': 'cashier' }, true));
  const events = [
    ...pending.map(attempt => ({ type: 'begin', attempt })),
    { type: 'finish', id: id(1), outcome: 'Unconfirmed' },
    { type: 'finish', id: id(2), outcome: 'Updated' },
    { type: 'finish', id: id(3), outcome: 'Unconfirmed' },
    { type: 'finish', id: id(4), outcome: 'Rejected' },
    { type: 'finish', id: id(12), outcome: 'Updated' },
  ];
  const unresolved = events.reduce(model.updateAccessAttempts, []);
  assert.deepEqual(unresolved.map(operation => [operation.id, operation.status]), [[id(1), 'Unconfirmed'], [id(3), 'Unconfirmed']]);
  assert.deepEqual(unresolved[0].roles, { 'staff-dashboard': 'cashier', kitchen: null });
  const laterRead = { ...row.account, departments: { admin: 'manager', 'staff-dashboard': 'cashier' }, version: 14 };
  assert.equal(laterRead.departments['staff-dashboard'], unresolved[0].roles['staff-dashboard']);
  assert.equal(unresolved[0].status, 'Unconfirmed');
  assert.deepEqual(model.updateAccessAttempts(unresolved, { type: 'dismiss', id: id(1) }).map(operation => operation.id), [id(3)]);
});

test('navigation keeps a live pending attempt and tab reload presents an abandoned pending attempt as unconfirmed', () => {
  const model = load();
  const scope = model.employeeAccessRecoveryScope(principal(), 'restaurant-a');
  const attempt = model.createAccessAttempt(id(1), 1, employee(), 'reset');
  const changes = [];
  const unsubscribe = model.subscribeAccessRecovery(() => changes.push(model.readAccessRecovery(scope).attempts.map(item => item.status)));
  model.beginAccessAttempt(scope, attempt);
  assert.equal(model.readAccessRecovery(scope).attempts[0].status, 'Pending');
  model.dismissAccessAttempt(scope, attempt.id);
  assert.equal(model.readAccessRecovery(scope).attempts[0].status, 'Pending');
  const afterReload = load(model.storage);
  assert.equal(afterReload.readAccessRecovery(scope).attempts[0].status, 'Unconfirmed');
  model.finishAccessAttempt(scope, attempt.id, 'Updated');
  assert.deepEqual(afterReload.readAccessRecovery(scope).attempts, []);
  unsubscribe();
  assert.deepEqual(changes, [['Pending'], []]);
});

test('an actor or tenant switch hides the previous recovery records and returning shows only the matching scope', () => {
  const model = load();
  const scopes = [principal(), principal('delegate'), principal('owner', 'restaurant-b')].map(value =>
    model.employeeAccessRecoveryScope(value, value.restaurantId));
  for (const [index, scope] of scopes.entries()) {
    const row = employee('staff-' + index);
    model.beginAccessAttempt(scope, model.createAccessAttempt(id(1), 1, row, 'departments', { 'staff-dashboard': 'cashier' }, false));
    model.finishAccessAttempt(scope, id(1), 'Unconfirmed');
  }
  assert.equal(new Set(scopes).size, 3);
  assert.deepEqual(scopes.map(scope => model.readAccessRecovery(scope).attempts.map(entry => entry.employeeId)), [['staff-0'], ['staff-1'], ['staff-2']]);
  assert.equal(model.employeeAccessRecoveryScope(principal(), 'restaurant-b'), undefined);
  assert.equal(model.employeeAccessRecoveryScope(principal('owner', 'restaurant-a', { application: 'kitchen' }), 'restaurant-a'), undefined);
  assert.equal(model.employeeAccessRecoveryScope(principal('delegate', 'restaurant-a', { capabilities: [] }), 'restaurant-a'), undefined);
  assert.equal(model.employeeAccessRecoveryScope(undefined, 'restaurant-a'), undefined);
});

test('recovery stores only reviewed non-secret operation details for account and department writes', () => {
  const model = load();
  const scope = model.employeeAccessRecoveryScope(principal(), 'restaurant-a');
  for (const [number, action] of ['create', 'departments', 'reset', 'activate', 'deactivate'].entries()) {
    const row = employee();
    const record = model.createAccessAttempt(id(number), number, row, action,
      action === 'departments' ? { 'staff-dashboard': 'cashier' } : undefined, action === 'departments' ? false : undefined);
    model.beginAccessAttempt(scope, record);
    model.finishAccessAttempt(scope, record.id, 'Unconfirmed');
  }
  const persisted = model.storage.get(scope);
  for (const excluded of ['unneeded-login', 'must-not-be-persisted', 'Synthetic Employee', 'password', 'reason', 'binding']) {
    assert.equal(persisted.includes(excluded), false);
  }
  const records = model.readAccessRecovery(scope).attempts;
  assert.deepEqual(records.map(entry => entry.action), ['create', 'departments', 'reset', 'activate', 'deactivate']);
  assert.deepEqual(records[1].roles, { admin: null, 'staff-dashboard': 'cashier', kitchen: null });
  assert.equal(records[1].delegation, false);
  assert.equal(records[1].membershipVersion, 13);
  assert.equal(records[1].credentialVersion, 7);
  assert.deepEqual(records[2].roles, {});
});

test('bounded recovery never evicts an unresolved notice to make room for another write', () => {
  const model = load();
  const scope = model.employeeAccessRecoveryScope(principal(), 'restaurant-a');
  for (let index = 0; index < 64; index++) {
    model.beginAccessAttempt(scope, model.createAccessAttempt(id(index), index, employee(), 'reset'));
    model.finishAccessAttempt(scope, id(index), 'Unconfirmed');
  }
  const before = model.storage.get(scope);
  const next = model.createAccessAttempt(id(64), 64, employee(), 'reset');
  assert.throws(() => model.beginAccessAttempt(scope, next), /64 unresolved attempts/);
  assert.equal(model.storage.get(scope), before);
  model.dismissAccessAttempt(scope, id(0));
  model.beginAccessAttempt(scope, next);
  assert.equal(model.readAccessRecovery(scope).attempts.length, 64);
  assert.equal(model.readAccessRecovery(scope).attempts.some(attempt => attempt.id === id(1)), true);
});

test('invalid recovery data prevents new tracked writes without overwriting earlier records', () => {
  const model = load();
  const scope = model.employeeAccessRecoveryScope(principal(), 'restaurant-a');
  model.storage.set(scope, '[{"unexpected":"data"}]');
  const attempt = model.createAccessAttempt(id(1), 1, employee(), 'activate');
  assert.equal(model.readAccessRecovery(scope).persistence, 'Unavailable');
  assert.throws(() => model.beginAccessAttempt(scope, attempt), /recovery records are unavailable/);
  assert.equal(model.storage.get(scope), '[{"unexpected":"data"}]');
});

const stored = (model, scope) => JSON.parse(model.storage.get(scope) ?? '[]');
const outcomes = rows => rows.map(row => [row.id, row.status]);
const reserve = (model, scope, number) =>
  model.beginAccessAttempt(scope, model.createAccessAttempt(id(number), number, employee(), 'departments'));

for (const [outcome, operation, unrelated] of [
  ['Updated', 'removeItem', false],
  ['Updated', 'setItem', true],
  ['Rejected', 'removeItem', false],
  ['Rejected', 'setItem', true],
  ['Unconfirmed', 'setItem', false],
  ['Unconfirmed', 'setItem', true],
]) {
  test(`${outcome} survives failed ${operation} with ${unrelated ? 'an unrelated notice' : 'a sole record'} and reconciles locally`, () => {
    const model = load();
    const scope = model.employeeAccessRecoveryScope(principal(), 'restaurant-a');
    if (unrelated) {
      reserve(model, scope, 1);
      model.finishAccessAttempt(scope, id(1), 'Unconfirmed');
    }
    reserve(model, scope, 2);
    const earlier = unrelated ? [[id(1), 'Unconfirmed']] : [];
    const before = model.storage.get(scope);
    model.fail(operation, 2);
    model.finishAccessAttempt(scope, id(2), outcome);
    const attemptView = outcome === 'Unconfirmed' ? [...earlier, [id(2), outcome]] : earlier;
    const acknowledgementView = outcome === 'Unconfirmed' ? [] : [[id(2), outcome]];
    const check = () => {
      assert.equal(model.storage.get(scope), before);
      const view = model.readAccessRecovery(scope);
      assert.equal(view.persistence, 'Reconciliation required');
      assert.deepEqual(outcomes(view.attempts), attemptView);
      assert.deepEqual(view.acknowledged.map(entry => [entry.attempt.id, entry.outcome]), acknowledgementView);
    };
    check();
    model.reconcileAccessRecovery(scope);
    check();
    model.reconcileAccessRecovery(scope);
    const view = model.readAccessRecovery(scope);
    assert.equal(view.persistence, 'Synchronized');
    assert.deepEqual(view.acknowledged, []);
    assert.deepEqual(outcomes(view.attempts), attemptView);
    assert.deepEqual(outcomes(stored(model, scope)), attemptView);
  });
}

test('unavailable reads retain the scoped snapshot and known effects through pending and terminal outcomes', () => {
  const model = load();
  const scope = model.employeeAccessRecoveryScope(principal(), 'restaurant-a');
  reserve(model, scope, 1);
  model.finishAccessAttempt(scope, id(1), 'Unconfirmed');
  reserve(model, scope, 2);
  model.fail('getItem', 3);
  let view = model.readAccessRecovery(scope);
  assert.equal(view.persistence, 'Unavailable');
  assert.deepEqual(outcomes(view.attempts), [[id(1), 'Unconfirmed'], [id(2), 'Pending']]);
  model.finishAccessAttempt(scope, id(2), 'Updated');
  view = model.readAccessRecovery(scope);
  assert.equal(view.persistence, 'Unavailable');
  assert.deepEqual(outcomes(view.attempts), [[id(1), 'Unconfirmed']]);
  assert.equal(view.acknowledged[0].outcome, 'Updated');
  assert.deepEqual(outcomes(stored(model, scope)), [[id(1), 'Unconfirmed'], [id(2), 'Pending']]);
  model.reconcileAccessRecovery(scope);
  assert.deepEqual(outcomes(stored(model, scope)), [[id(1), 'Unconfirmed']]);
  assert.equal(model.readAccessRecovery(scope).persistence, 'Synchronized');
});

for (const fault of ['getItem', 'setItem']) {
  test(`failed reservation on ${fault} creates no pending record and is safe to retry locally`, () => {
    const model = load();
    const scope = model.employeeAccessRecoveryScope(principal(), 'restaurant-a');
    reserve(model, scope, 1);
    model.finishAccessAttempt(scope, id(1), 'Unconfirmed');
    const before = model.storage.get(scope);
    model.fail(fault, 2);
    assert.throws(() => reserve(model, scope, 2), /Injected/);
    assert.equal(model.readAccessRecovery(scope).persistence, fault === 'getItem' ? 'Unavailable' : 'Reconciliation required');
    model.finishAccessAttempt(scope, id(2), 'Updated');
    assert.equal(model.storage.get(scope), before);
    model.reconcileAccessRecovery(scope);
    model.reconcileAccessRecovery(scope);
    assert.equal(model.readAccessRecovery(scope).persistence, 'Synchronized');
    assert.deepEqual(outcomes(stored(model, scope)), [[id(1), 'Unconfirmed']]);
  });
}

test('mixed outcomes for the same employee reconcile exact attempts and keep a delayed request pending', () => {
  const model = load();
  const scope = model.employeeAccessRecoveryScope(principal(), 'restaurant-a');
  for (const number of [1, 2, 3, 4]) reserve(model, scope, number);
  model.fail('setItem', 3);
  model.finishAccessAttempt(scope, id(1), 'Updated');
  model.finishAccessAttempt(scope, id(2), 'Unconfirmed');
  model.finishAccessAttempt(scope, id(3), 'Rejected');
  model.finishAccessAttempt(scope, id(3), 'Updated'); // A second completion cannot replace the acknowledgement.
  assert.deepEqual(outcomes(stored(model, scope)), [1, 2, 3, 4].map(number => [id(number), 'Pending']));
  const view = model.readAccessRecovery(scope);
  assert.deepEqual(outcomes(view.attempts), [[id(2), 'Unconfirmed'], [id(4), 'Pending']]);
  assert.deepEqual(view.acknowledged.map(entry => [entry.attempt.id, entry.outcome]), [[id(1), 'Updated'], [id(3), 'Rejected']]);
  model.reconcileAccessRecovery(scope);
  assert.deepEqual(outcomes(stored(model, scope)), [[id(2), 'Unconfirmed'], [id(4), 'Pending']]);
  assert.equal(model.readAccessRecovery(scope).persistence, 'Synchronized');
  model.finishAccessAttempt(scope, id(4), 'Updated');
  assert.deepEqual(outcomes(stored(model, scope)), [[id(2), 'Unconfirmed']]);
});

test('failed dismissal keeps an unresolved notice and only a subsequent explicit dismissal removes it', () => {
  const model = load();
  const scope = model.employeeAccessRecoveryScope(principal(), 'restaurant-a');
  reserve(model, scope, 1);
  model.fail('setItem');
  model.finishAccessAttempt(scope, id(1), 'Unconfirmed');
  model.fail('removeItem');
  assert.equal(model.dismissAccessAttempt(scope, id(1)), false);
  assert.deepEqual(outcomes(model.readAccessRecovery(scope).attempts), [[id(1), 'Unconfirmed']]);
  assert.deepEqual(outcomes(stored(model, scope)), [[id(1), 'Pending']]);
  model.reconcileAccessRecovery(scope);
  assert.deepEqual(outcomes(stored(model, scope)), [[id(1), 'Unconfirmed']]);
  assert.equal(model.dismissAccessAttempt(scope, id(1)), true);
  assert.deepEqual(stored(model, scope), []);
  assert.deepEqual(model.readAccessRecovery(scope).attempts, []);
});

test('terminal evidence and warnings are scope-bound and the live registry refuses overflow without evicting evidence', () => {
  const model = load();
  const scope = model.employeeAccessRecoveryScope(principal(), 'restaurant-a');
  const anotherActor = model.employeeAccessRecoveryScope(principal('delegate'), 'restaurant-a');
  const anotherTenant = model.employeeAccessRecoveryScope(principal('owner', 'restaurant-b'), 'restaurant-b');
  reserve(model, scope, 1);
  model.fail('removeItem');
  model.finishAccessAttempt(scope, id(1), 'Rejected');
  assert.equal(model.readAccessRecovery(anotherActor).persistence, 'Synchronized');
  assert.deepEqual(model.readAccessRecovery(anotherTenant).acknowledged, []);
  const reconciled = [];
  for (let number = 1; number < 8; number++) {
    const other = model.employeeAccessRecoveryScope(principal('actor-' + number), 'restaurant-a');
    reserve(model, other, 1);
    reconciled.push(other);
  }
  assert.equal(model.readAccessRecovery(anotherActor).persistence, 'Unavailable');
  assert.throws(() => reserve(model, anotherActor, 1), /unavailable/);
  assert.equal(model.readAccessRecovery(scope).acknowledged[0].outcome, 'Rejected');
  assert.deepEqual(outcomes(stored(model, anotherActor)), []);
  model.finishAccessAttempt(reconciled[0], id(1), 'Updated');
  reserve(model, anotherActor, 1);
  assert.deepEqual(outcomes(model.readAccessRecovery(anotherActor).attempts), [[id(1), 'Pending']]);
  model.reconcileAccessRecovery(scope);
  assert.equal(model.readAccessRecovery(scope).persistence, 'Synchronized');
  assert.deepEqual(stored(model, scope), []);
});
