'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

test('employee launch links keep public and canonical restaurant contexts distinct', async t => {
  const entry = await import('../src/utils/employeeSignIn.ts');
  const previous = global.window;
  global.window = { location: new URL('http://localhost/admin.html') };
  t.after(() => { if (previous === undefined) delete global.window; else global.window = previous; });
  const principal = { restaurantId: 'rst_fixture', restaurantAlias: 'BAN-000079' };
  for (const app of ['kitchen', 'staff-dashboard']) {
    global.window.location = new URL(entry.employeeLaunchUrl(app, principal.restaurantId, principal.restaurantAlias));
    assert.deepEqual(entry.employeeLoginContext(entry.employeeLaunchContext(), '', false), { type: 'restaurantAlias', value: principal.restaurantAlias });
    assert.equal(entry.matchesLaunch(principal), true);
    assert.equal(entry.matchesLaunch({ restaurantId: principal.restaurantId, restaurantAlias: 'EMP-000079' }), false);
    global.window.location.searchParams.set('restaurantId', principal.restaurantId);
    assert.equal(entry.matchesLaunch(principal), false);
    global.window.location = new URL(entry.employeeLaunchUrl(app, 'OLD-000001'));
    assert.deepEqual(entry.employeeLoginContext(entry.employeeLaunchContext(), '', false), { type: 'restaurantId', value: 'OLD-000001' });
    assert.equal(entry.matchesLaunch({ restaurantId: 'OLD-000001' }), true);
    global.window.location.search = '';
    assert.deepEqual(entry.employeeLoginContext(entry.employeeLaunchContext(), ' ban-000079 ', false), { type: 'restaurantAlias', value: principal.restaurantAlias });
    assert.equal(entry.matchesLaunch(principal), true);
  }
});

test('onboarding requests a reviewed rendering for non-Latin and mixed names', async () => {
  const { needsLatinRendering } = await import('../src/utils/publicIdentifier.ts');
  assert.equal(needsLatinRendering('Li'), false);
  assert.equal(needsLatinRendering('\u00c9.m-p ire'), false);
  for (const name of ['123', '\u6771\u4eac', '\u6771\u4eac Cafe']) assert.equal(needsLatinRendering(name), true);
});

test('explicit legacy selection overrides alias-shaped input without losing canonical case', async () => {
  const { employeeLaunchContext, employeeLoginContext } = await import('../src/utils/employeeSignIn.ts');
  const standalone = employeeLaunchContext('');
  assert.deepEqual(employeeLoginContext(standalone, ' old-000001 ', false), { type: 'restaurantAlias', value: 'OLD-000001' });
  assert.deepEqual(employeeLoginContext(standalone, 'Old-000001', true), { type: 'restaurantId', value: 'Old-000001' });
  assert.deepEqual(employeeLoginContext(standalone, 'resto_AbC', false), { type: 'restaurantId', value: 'resto_AbC' });
  assert.deepEqual(employeeLoginContext(standalone, '', false), { type: 'restaurantId', value: '' });
  assert.equal(employeeLoginContext(standalone, '', true), null);
  assert.equal(employeeLoginContext(standalone, 'tenant/child', false), null);
});

test('linked context is fixed and malformed or competing launch fields never resolve to a login context', async () => {
  const { employeeLaunchContext, employeeLoginContext, matchesLaunch } = await import('../src/utils/employeeSignIn.ts');
  const canonical = employeeLaunchContext('?restaurantId=Old-000001');
  const alias = employeeLaunchContext('?restaurantAlias=old-000001');
  const principal = { restaurantId: 'Old-000001', restaurantAlias: 'ABC-123456' };
  assert.deepEqual(employeeLoginContext(canonical, 'IGN-000001', false), { type: 'restaurantId', value: 'Old-000001' });
  assert.deepEqual(employeeLoginContext(alias, 'ignored', true), { type: 'restaurantAlias', value: 'OLD-000001' });
  assert.equal(matchesLaunch(principal, canonical), true);
  assert.equal(matchesLaunch(principal, alias), false);
  assert.equal(matchesLaunch({ restaurantId: 'tenant', restaurantAlias: 'OLD-000001' }, alias), true);
  for (const search of ['?restaurantId=&restaurantAlias=OLD-000001', '?restaurantId=Old-000001&restaurantAlias=OLD-000001',
    '?restaurantId=Old-000001&restaurantId=Old-000001', '?restaurantAlias=OLD-000001&restaurantAlias=OLD-000001',
    '?restaurantId=', '?restaurantAlias=', '?restaurantAlias=bogus', '?restaurantId=tenant%2Fchild', '?restaurantId=%20Old-000001']) {
    const launch = employeeLaunchContext(search);
    assert.equal(employeeLoginContext(launch, 'Old-000001', true), null, search);
    assert.equal(matchesLaunch(principal, launch), false, search);
  }
});
