'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Timestamp } = require('firebase-admin/firestore');
const { pageOptions, compareKeys, receivedKey } = require('../kitchen-reads');

test('Kitchen selectors reject unknown fields, duplicate values, malformed cursors and active filters', () => {
  assert.deepEqual(pageOptions({}, 'active'), { cursor: undefined, filter: 'active' });
  assert.equal(pageOptions({ filter: 'online' }, 'history').filter, 'online');
  for (const [query, view] of [[{ limit: '999' }, 'active'], [{ filter: '' }, 'history'],
    [{ filter: ['history','online'] }, 'history'], [{ cursor: ['a','b'] }, 'active'],
    [{ cursor: 'invalid' }, 'active'], [{ filter: 'history' }, 'active']]) {
    assert.throws(() => pageOptions(query, view), { status: 400, code: 'INVALID_KITCHEN_CURSOR' });
  }
});

test('valid instants order newest first, then stable document ID, with true unknowns excluded', () => {
  for (const value of [null, undefined, '', {}, 0, '123', 'not a time', '2026-02-30T12:00:00Z']) {
    assert.equal(receivedKey(value, 'a'), null);
  }
  const time = '2026-12-11T18:30:00.000Z';
  const keys = [
    receivedKey('2026-12-12T00:00:00+05:30', 'b'),
    receivedKey(time, 'a'),
    receivedKey('2026-12-11T18:30:00.000000001Z', 'newer'),
    receivedKey(Timestamp.fromDate(new Date(time)), 'z'),
    receivedKey('2026-12-10', 'older'),
  ];
  assert.deepEqual(keys.sort(compareKeys).map(key => key[2]), ['newer', 'a', 'b', 'z', 'older']);
});