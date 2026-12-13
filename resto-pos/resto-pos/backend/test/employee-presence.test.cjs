'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { createEmployeePresence, DISCONNECT_BOUND_MS } = require('../employee-presence');

function fixture(enabled = true) {
  let time = 100_000;
  const presence = createEmployeePresence({ enabled, recheckMs: 15_000, now: () => time });
  const staff = {
    kind: 'staff', authenticated: true, restaurantId: 'tenant-a', staffId: 'employee-a',
    membershipId: 'membership-a', application: 'staff-dashboard', expiresAt: time + 14_400_000,
  };
  return { presence, staff, advance: ms => { time += ms; }, setTime: value => { time = value; } };
}

test('presence starts unknown and an unsupported topology stays unavailable', () => {
  const { presence, advance, staff } = fixture();
  assert.equal(presence.snapshot(staff.restaurantId).status, 'reconnecting');
  advance(DISCONNECT_BOUND_MS - 1);
  assert.equal(presence.snapshot(staff.restaurantId).status, 'reconnecting');
  advance(1);
  assert.deepEqual(presence.snapshot(staff.restaurantId), { status: 'verified', online: [] });
  const unavailable = fixture(false);
  unavailable.presence.verify({}, unavailable.staff);
  unavailable.advance(DISCONNECT_BOUND_MS);
  assert.deepEqual(unavailable.presence.snapshot(staff.restaurantId), { status: 'unavailable', online: [] });
});

test('counts employees once and tracks each application and connection independently', () => {
  const { presence, advance, staff } = fixture();
  advance(DISCONNECT_BOUND_MS);
  const tab = {}, duplicate = {}, kitchen = {};
  presence.verify(tab, staff);
  presence.verify(duplicate, staff);
  presence.verify(kitchen, { ...staff, application: 'kitchen' });
  presence.verify({}, { ...staff, restaurantId: 'tenant-b' });
  assert.deepEqual(presence.snapshot(staff.restaurantId).online,
    [{ staffId: staff.staffId, applications: ['staff-dashboard', 'kitchen'] }]);
  presence.remove(staff.restaurantId, tab);
  presence.remove(staff.restaurantId, tab);
  assert.deepEqual(presence.snapshot(staff.restaurantId).online[0].applications, ['staff-dashboard', 'kitchen']);
  presence.remove(staff.restaurantId, duplicate);
  assert.deepEqual(presence.snapshot(staff.restaurantId).online[0].applications, ['kitchen']);
  presence.remove(staff.restaurantId, kitchen);
  assert.deepEqual(presence.snapshot(staff.restaurantId).online, []);
  assert.equal(presence.snapshot('tenant-b').online.length, 1);
});

test('ignores legacy status flags and prevents administrative or unverified connections from appearing', () => {
  const { presence, advance, staff } = fixture();
  advance(DISCONNECT_BOUND_MS);
  for (const principal of [{ ...staff, application: 'admin' }, { ...staff, authenticated: false },
    { ...staff, membershipId: undefined }, { ...staff, kind: 'guest' }]) {
    presence.verify({}, principal);
  }
  assert.deepEqual(presence.snapshot(staff.restaurantId).online, []);
  const socket = {};
  presence.verify(socket, { ...staff, isActive: false });
  assert.deepEqual(presence.snapshot(staff.restaurantId).online, [{ staffId: staff.staffId, applications: ['staff-dashboard'] }]);
  presence.verify(socket, { ...staff, membershipId: 'different-membership' });
  assert.deepEqual(presence.snapshot(staff.restaurantId).online, []);
});

test('reports stale authority as unavailable and expires at the original precise deadline', () => {
  const { presence, advance, setTime, staff } = fixture();
  const socket = {};
  advance(DISCONNECT_BOUND_MS);
  presence.verify(socket, staff);
  advance(20_000);
  assert.deepEqual(presence.snapshot(staff.restaurantId), { status: 'unavailable', online: [] });
  presence.verify(socket, staff);
  presence.unverify(staff.restaurantId, socket);
  assert.equal(presence.snapshot(staff.restaurantId).status, 'unavailable');
  setTime(staff.expiresAt - 1);
  presence.verify(socket, staff);
  assert.equal(presence.snapshot(staff.restaurantId).online.length, 1);
  advance(1);
  assert.deepEqual(presence.snapshot(staff.restaurantId), { status: 'verified', online: [] });
});
