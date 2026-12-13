'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { prefixFor, allocate, scope, resolve } = require('../public-identifiers');

function fixture() {
  const rows = new Map();
  function collection(path) {
    return { doc: id => ({ path: path + '/' + id, collection: sub => collection(path + '/' + id + '/' + sub) }) };
  }
  const db = { collection };
  const tx = {
    get: async ref => ({ data: () => rows.get(ref.path) }),
    create(ref, value) { assert.ok(!rows.has(ref.path)); rows.set(ref.path, value); },
    set(ref, value) { rows.set(ref.path, value); },
  };
  async function issue(tenant, staff, name, digit = 0) {
    const ns = scope(db, tenant, staff);
    const subject = rows.get(ns.subject.path) || { restaurantId: tenant };
    const alias = await allocate(tx, ns, subject, name, undefined, () => digit);
    tx.set(ns.subject, { ...subject, [ns.field]: alias });
    return alias;
  }
  return { rows, tx, db, issue };
}

test('alias namespaces reject unsupported canonical IDs before touching storage', async () => {
  assert.throws(() => scope(null, 'legacy.tenant'), { code: 'UNSUPPORTED_CANONICAL_ID' });
  assert.throws(() => scope(null, 'tenant', 'legacy.staff'), { code: 'UNSUPPORTED_CANONICAL_ID' });
  assert.equal(await resolve(null, null, 'AKSH83', 'legacy.tenant'), null);
});

test('version-one prefixes preserve short names, accents, punctuation and reviewed non-Latin names', () => {
  assert.equal(prefixFor(' É.m-p ire!', 3), 'EMP');
  assert.equal(prefixFor('Li', 3), 'LIX');
  assert.equal(prefixFor('Li', 4), 'LIXX');
  assert.throws(() => prefixFor('東京Cafe', 3), { code: 'LATIN_NAME_REQUIRED' });
  assert.equal(prefixFor('東京', 3, 'Tokyo'), 'TOK');
});

test('restaurant allocation is permanent, resolves bidirectionally and collisions have a bounded outcome', async () => {
  const f = fixture();
  assert.equal(await f.issue('r1', undefined, 'NPHA'), 'NPH-000000');
  assert.equal(await f.issue('r1', undefined, 'Changed'), 'NPH-000000');
  assert.equal(await f.issue('r2', undefined, 'NPHA', 12), 'NPH-000012');
  await assert.rejects(f.issue('r3', undefined, 'NPHA'), { code: 'ALIAS_COLLISION_LIMIT' });
  assert.equal(await resolve(f.tx, f.db, 'NPH-000000'), 'r1');
  for (const alias of ['BAD-000000', 'nph-0', null]) assert.equal(await resolve(f.tx, f.db, alias), null);
  f.rows.set('restaurantAliasCapacity/NPH-6', { used: 1000000 });
  await assert.rejects(f.issue('r3', undefined, 'NPHA'), { code: 'ALIAS_NAMESPACE_FULL' });
  f.rows.set('restaurantAliasOwners/r1', { alias: 'NPH-000012' });
  assert.equal(await resolve(f.tx, f.db, 'NPH-000000'), null);
  await assert.rejects(f.issue('r1', undefined, 'NPHA'), { code: 'ALIAS_REVIEW_REQUIRED' });
});

test('employee namespaces widen through all lengths, retain departed reservations and tolerate renames', async () => {
  const f = fixture();
  assert.equal(await f.issue('r1', 's1', 'Akshay'), 'AKSH00');
  assert.equal(await f.issue('r2', 's2', 'Akshay'), 'AKSH00');
  assert.equal(await f.issue('r1', 's3', 'Akshay'), 'AKSH000');
  assert.equal(await f.issue('r1', 's4', 'Akshay'), 'AKSH0000');
  f.rows.set('staff/s3', { ...f.rows.get('staff/s3'), role: 'cashier', department: 'Staff' });
  assert.equal(await f.issue('r1', 's3', 'Renamed'), 'AKSH000');
  assert.equal(await resolve(f.tx, f.db, 'AKSH00', 'r2'), 's2');
  assert.equal(await resolve(f.tx, f.db, 'AKSH0000', 'r2'), null);
  f.rows.delete('staff/s1');
  assert.equal(await resolve(f.tx, f.db, 'AKSH00', 'r1'), null);
  await assert.rejects(f.issue('r1', 's5', 'Akshay'), { code: 'ALIAS_COLLISION_LIMIT' });
});

test('dry eligibility and validated reads do not write, allocation uses bounded point operations', async () => {
  const { tx, db } = fixture();
  const ns = scope(db, 'tenant', 'person');
  const cost = { reads: 0, creates: 0, updates: 0 };
  const counted = {
    get(ref) { cost.reads++; return tx.get(ref); },
    create(ref, value) { cost.creates++; tx.create(ref, value); },
    set(ref, value) { cost.updates++; tx.set(ref, value); },
  };
  assert.equal(await allocate(counted, ns, {}, 'Akshay', undefined, undefined, true), null);
  assert.deepEqual(cost, { reads: 2, creates: 0, updates: 0 });
  const alias = await allocate(counted, ns, {}, 'Akshay', undefined, () => 83);
  assert.deepEqual(cost, { reads: 5, creates: 2, updates: 1 });
  tx.create(ns.subject, { restaurantId: 'tenant', employeeAlias: alias });
  assert.equal(await resolve(counted, db, alias, 'tenant'), 'person');
  assert.deepEqual(cost, { reads: 8, creates: 2, updates: 1 });
  assert.equal(await allocate(counted, ns, { employeeAlias: alias }, 'Renamed'), alias);
  assert.deepEqual(cost, { reads: 10, creates: 2, updates: 1 });
});
