'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

class ApiError extends Error {
  constructor(status, code) { super(code); this.status = status; this.code = code; }
}
const source = readFileSync(path.join(__dirname, '../src/pages/admin/sub-pages/StaffManagement/employeeBulkAccess.ts'), 'utf8');
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
const reviewModule = { exports: {} };
new Function('exports', 'require', outputText)(reviewModule.exports, () => ({ ApiError }));
const { buildBulkReview, bulkReviewChanges, canChangeDepartment, classifyBulkFailure,
  departmentProposal, openDepartmentEdit, reviewedEmployeeChanges, updateDepartmentEdit } = reviewModule.exports;

const employee = (id, departments, overrides = {}) => ({
  id, name: 'Same Name', employeeId: `EMP-${id}`, unavailable: false,
  account: { login: `${id}@example.invalid`, active: true, version: 3, credentialVersion: 5, departments, manageAccess: Boolean(departments.admin) },
  ...overrides,
});
const roster = (employees, canManageAdmin = true) => ({ employees, canManageAdmin, departmentRoles: { admin: ['manager'], 'staff-dashboard': ['waiter', 'cashier'], kitchen: ['kitchen'] } });
const cooking = { department: 'kitchen', role: 'kitchen', reason: 'Review the Kitchen assignment' };

test('bulk department review derives requests from exactly the selected employee IDs', () => {
  const first = employee('one', { 'staff-dashboard': 'waiter' });
  const second = employee('two', { 'staff-dashboard': 'cashier' });
  const unselected = employee('three', {});
  const data = roster([unselected, second, first]);
  const all = buildBulkReview([first, second], data, cooking);
  assert.deepEqual(all.map(row => row.employee.id), ['one', 'two']);
  assert.ok(all.every(row => row.eligible && row.action === 'Grant'));
  assert.deepEqual(all.map(row => row.grants), [
    { 'staff-dashboard': 'waiter', kitchen: 'kitchen' }, { 'staff-dashboard': 'cashier', kitchen: 'kitchen' },
  ]);
  assert.deepEqual(first.account.departments, { 'staff-dashboard': 'waiter' });
  assert.deepEqual(buildBulkReview([second], data, cooking).map(row => row.employee.id), ['two']);
});

test('role and department changes recompute reassignment, removal, no-op and delegation', () => {
  const target = employee('one', { 'staff-dashboard': 'waiter', kitchen: 'kitchen', admin: 'manager' });
  const data = roster([target]);
  assert.equal(buildBulkReview([target], data, cooking)[0].action, 'No change');
  const reassigned = buildBulkReview([target], data, { ...cooking, department: 'staff-dashboard', role: 'cashier' })[0];
  assert.equal(reassigned.action, 'Reassign');
  assert.equal(reassigned.oldRole, 'waiter');
  assert.deepEqual(reassigned.grants, { 'staff-dashboard': 'cashier', kitchen: 'kitchen', admin: 'manager' });
  assert.equal(reassigned.manageAccess, true);
  const removed = buildBulkReview([target], data, { ...cooking, department: 'admin', role: '' })[0];
  assert.equal(removed.action, 'Remove');
  assert.deepEqual(removed.grants, { 'staff-dashboard': 'waiter', kitchen: 'kitchen' });
  assert.equal(removed.manageAccess, false);
});

test('an unresolved or restricted employee stays in review and blocks the proposed batch', () => {
  const selected = employee('one', {});
  assert.equal(buildBulkReview([selected], roster([]), cooking)[0].employee, selected);
  for (const params of [{ unavailable: true }, { ownerManaged: true }, { requiresReview: true }, { account: undefined }]) {
    const updated = { ...selected, ...params };
    assert.equal(canChangeDepartment(updated), false);
    assert.equal(buildBulkReview([selected], roster([updated]), cooking)[0].eligible, false);
  }
  const delegated = roster([selected], false);
  assert.equal(buildBulkReview([selected], delegated, { ...cooking, department: 'admin', role: 'manager' })[0].eligible, false);
  assert.equal(buildBulkReview([selected], delegated, { ...cooking, role: 'cashier' })[0].eligible, false);
});

test('bulk outcomes distinguish an authoritative rejection from a missing acknowledgement', () => {
  assert.equal(classifyBulkFailure(new ApiError(409, 'VERSION_CONFLICT')), 'Rejected');
  assert.equal(classifyBulkFailure(new ApiError(403, 'FORBIDDEN')), 'Rejected');
  assert.equal(classifyBulkFailure(new ApiError(401, 'SESSION_CHANGED')), 'Unconfirmed');
  assert.equal(classifyBulkFailure(new ApiError(408, 'REQUEST_TIMEOUT')), 'Unconfirmed');
  assert.equal(classifyBulkFailure(new ApiError(503, 'SERVICE_UNAVAILABLE')), 'Unconfirmed');
  assert.equal(classifyBulkFailure(new TypeError('No response')), 'Unconfirmed');
});

test('confirmation rejects reviewed permission drift for every operation, including no change', () => {
  const cases = [
    [{}, { kitchen: 'kitchen' }, cooking, 'Grant'],
    [{ kitchen: 'kitchen' }, {}, cooking, 'No change'],
    [{ kitchen: 'kitchen' }, {}, { ...cooking, role: '' }, 'Remove'],
    [{ 'staff-dashboard': 'waiter' }, { 'staff-dashboard': 'cashier' }, { ...cooking, department: 'staff-dashboard', role: 'cashier' }, 'Reassign'],
    [{ kitchen: 'kitchen' }, { kitchen: 'kitchen', 'staff-dashboard': 'waiter' }, cooking, 'No change'],
  ];
  for (const [oldGrants, newGrants, intended, action] of cases) {
    const target = employee('one', oldGrants);
    const unrelated = employee('two', {});
    const current = employee('one', newGrants);
    const review = buildBulkReview([target, unrelated], roster([target, unrelated]), intended);
    assert.equal(review[0].action, action);
    assert.deepEqual(bulkReviewChanges(review, roster([unrelated, target]), intended), {});
    assert.match(bulkReviewChanges(review, roster([unrelated, current]), intended).one, /department permissions changed/);
    assert.equal(bulkReviewChanges(review, roster([unrelated, current]), intended).two, undefined);
  }
});

test('preflight compares identity, status, account versions, delegation, eligibility and applicable roles', () => {
  const original = employee('one', { kitchen: 'kitchen', admin: 'manager' });
  const review = buildBulkReview([original], roster([original]), cooking);
  const withAccount = overrides => ({ ...original, account: { ...original.account, ...overrides } });
  const cases = [
    [undefined, /missing from the current roster/],
    [{ ...original, name: 'Changed name' }, /name, ID or login changed/],
    [{ ...original, employeeId: 'Changed ID' }, /name, ID or login changed/],
    [withAccount({ login: 'new@example.invalid' }), /name, ID or login changed/],
    [withAccount({ active: false }), /now inactive/],
    [withAccount({ version: 4 }), /Membership version changed/],
    [withAccount({ credentialVersion: 6 }), /Credential or account version changed/],
    [withAccount({ manageAccess: false }), /delegation changed/],
    [withAccount({ explicit: true }), /access model changed/],
    [{ ...original, unavailable: true }, /profile is unavailable/],
    [{ ...original, requiresReview: true, account: undefined }, /link requires review/],
    [{ ...original, ownerManaged: true }, /Only the owner/],
  ];
  for (const [current, description] of cases) {
    assert.match(bulkReviewChanges(review, roster(current ? [current] : []), cooking).one, description);
  }
  assert.match(reviewedEmployeeChanges(withAccount({ active: false }), original).join(), /now active/);
  const limited = roster([original]);
  limited.departmentRoles.kitchen = [];
  assert.match(bulkReviewChanges(review, limited, cooking).one, /proposed department change/);
});

test('individual draft re-review preserves explicit edits and never restores a removed untouched grant or delegation', () => {
  const reviewed = employee('one', { admin: 'manager', kitchen: 'kitchen', 'staff-dashboard': 'waiter' });
  const current = { ...reviewed, account: { ...reviewed.account, departments: { admin: 'manager', 'staff-dashboard': 'helper' }, manageAccess: false } };
  const draft = openDepartmentEdit(reviewed);
  function project(events = []) {
    const { delegationNeedsAdmin, ...proposal } = departmentProposal(
      [...events, { type: 'review', current }].reduce(updateDepartmentEdit, draft));
    assert.equal(delegationNeedsAdmin, false);
    return proposal;
  }
  assert.deepEqual(project(), {
    departments: { admin: 'manager', 'staff-dashboard': 'helper' }, manageAccess: false,
  });
  assert.deepEqual(project([{ type: 'role', department: 'staff-dashboard', value: 'cashier' }]), {
    departments: { admin: 'manager', 'staff-dashboard': 'cashier' }, manageAccess: false,
  });
  assert.deepEqual(project([{ type: 'role', department: 'admin', value: null }, { type: 'delegation', value: false }]), {
    departments: { 'staff-dashboard': 'helper' }, manageAccess: false,
  });
});

test('authoritative convergence and divergence never consume explicit intent across a deterministic sequence', () => {
  const original = employee('one', { 'staff-dashboard': 'waiter', kitchen: 'kitchen' });
  const code = 'Keep my explicit Cashier proposal';
  let edit = [
    { type: 'role', department: 'staff-dashboard', value: 'cashier' },
    { type: 'reason', value: code },
  ].reduce(updateDepartmentEdit, openDepartmentEdit(original));
  const serverRoles = ['cashier', 'helper', 'cashier', 'manager', undefined, 'cashier', 'waiter', 'cleaner'];
  for (const [index, role] of serverRoles.entries()) {
    const grants = { ...(role ? { 'staff-dashboard': role } : {}), ...(index % 2 ? { kitchen: 'kitchen' } : {}) };
    const fresh = employee('one', grants);
    fresh.account.version += index + 1;
    fresh.account.credentialVersion += index;
    edit = updateDepartmentEdit(edit, { type: 'review', current: fresh, notice: { kind: 'Fresh review required', detail: 'Review changes' } });
    assert.equal(departmentProposal(edit).departments['staff-dashboard'], 'cashier');
    assert.equal(departmentProposal(edit).departments.kitchen, grants.kitchen);
    assert.equal(edit.reason, code);
    assert.equal(edit.original, original);
    assert.equal(edit.current.account.version, fresh.account.version);
    assert.equal(edit.current.account.credentialVersion, fresh.account.credentialVersion);
    assert.equal(edit.notice.kind, 'Fresh review required');
  }
});

test('original choice, explicit removal, reset and untouched fields have distinct transitions', () => {
  const original = employee('one', { 'staff-dashboard': 'waiter', kitchen: 'kitchen' });
  const current = employee('one', { 'staff-dashboard': 'helper', kitchen: 'kitchen', admin: 'manager' });
  const untouched = openDepartmentEdit(original);
  const events = [
    { type: 'role', department: 'staff-dashboard', value: 'cashier' },
    { type: 'role', department: 'staff-dashboard', value: 'waiter' },
    { type: 'role', department: 'kitchen', value: null },
    { type: 'review', current },
  ];
  const chosen = events.reduce(updateDepartmentEdit, untouched);
  assert.deepEqual(chosen.roles, { 'staff-dashboard': 'waiter', kitchen: null });
  assert.deepEqual(departmentProposal(chosen).departments, { 'staff-dashboard': 'waiter', admin: 'manager' });
  const reset = [
    { type: 'role', department: 'staff-dashboard', value: undefined },
    { type: 'role', department: 'kitchen', value: undefined },
  ].reduce(updateDepartmentEdit, chosen);
  assert.deepEqual(reset.roles, {});
  assert.deepEqual(departmentProposal(reset).departments, current.account.departments);
  assert.deepEqual(untouched.roles, {});
});

test('explicit delegation is retained through temporary convergence, removal and reset without restoring Admin', () => {
  const original = employee('one', { admin: 'manager' });
  const grant = updateDepartmentEdit(openDepartmentEdit(original), { type: 'delegation', value: true });
  const absent = updateDepartmentEdit(grant, { type: 'review', current: employee('one', {}) });
  assert.equal(absent.delegation, true);
  assert.deepEqual(departmentProposal(absent), { departments: {}, manageAccess: false, delegationNeedsAdmin: true });
  const eligible = updateDepartmentEdit(absent, { type: 'review', current: original });
  assert.equal(departmentProposal(eligible).manageAccess, true);
  const removed = updateDepartmentEdit(eligible, { type: 'delegation', value: false });
  assert.equal(departmentProposal(removed).manageAccess, false);
  const reset = updateDepartmentEdit(removed, { type: 'delegation', value: undefined });
  assert.equal(departmentProposal(reset).manageAccess, true);
});

test('eligibility loss and unresolved outcomes retain the reasons and intent while reopening starts clean', () => {
  const original = employee('one', { 'staff-dashboard': 'waiter' });
  let edit = [
    { type: 'role', department: 'staff-dashboard', value: 'cashier' },
    { type: 'role', department: 'kitchen', value: 'kitchen' },
    { type: 'reason', value: 'Retain both explicit choices' },
  ].reduce(updateDepartmentEdit, openDepartmentEdit(original));
  for (const current of [undefined, { ...original, account: undefined, requiresReview: true }, { ...original, unavailable: true }, original]) {
    edit = updateDepartmentEdit(edit, { type: 'review', current });
    assert.equal(edit.current, current);
    assert.deepEqual(departmentProposal(edit).departments, { 'staff-dashboard': 'cashier', kitchen: 'kitchen' });
  }
  for (const kind of ['Unconfirmed', 'Rejected']) {
    const unresolved = updateDepartmentEdit(edit, { type: 'outcome', notice: { kind, detail: 'Review the roster' } });
    assert.equal(unresolved.notice.kind, kind);
    assert.equal(unresolved.roles, edit.roles);
    assert.equal(unresolved.reason, 'Retain both explicit choices');
    if (kind === 'Unconfirmed') {
      const reviewed = updateDepartmentEdit(unresolved, { type: 'review', current: original });
      assert.equal(reviewed.roles, edit.roles);
      assert.equal(reviewed.reason, edit.reason);
    }
  }
  assert.deepEqual(openDepartmentEdit(employee('two', {})).roles, {});
  assert.equal(openDepartmentEdit(original).reason, '');
});
