'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Timestamp } = require('firebase-admin/firestore');
const { historyMetadata, metadataMatches } = require('../kitchen-history-index');
const { kitchenDisplay } = require('../kitchen-preparation');
const { createHistoryAdmission } = require('../kitchen-history-admission');
const { pageOptions } = require('../kitchen-reads');

test('canonical key preserves zone rules and sub-microsecond precision, and keeps unknown values distinct', () => {
  const sort = receivedAt => historyMetadata({ receivedAt }).sort;
  const equal = '2026-12-12T00:30:00.123456Z';
  assert.equal(sort(equal), sort('2026-12-12T06:00:00.123456+05:30'));
  assert.equal(sort(equal), sort('2026-12-12 00:30:00.123456'));
  assert.equal(sort(equal), sort(new Timestamp(Date.parse(equal) / 1000 | 0, 123456000)));
  assert.ok(sort('2026-12-12T00:30:00.123456001Z') > sort(equal));
  assert.ok(sort('1969-12-31T23:59:59.999999999Z') < sort('1970-01-01T00:00:00Z'));
  for (const value of [undefined, null, '', 0, '7404', '2026-02-30T12:00:00Z', { seconds: 1 }]) assert.equal(sort(value), '0');
  assert.ok(sort('1969-12-31') > sort(null));
});

test('indexed view membership equals accepted display authority, including valid settlement invariance', () => {
  for (const status of [undefined, 'New', 'In-Progress', 'Ready', 'Paid', 'Completed', 'Redeemed']) {
    for (const preparationStatus of [undefined, 'New', 'In-Progress', 'Ready']) {
      for (const clearedAt of [null, 'legacy cleared']) {
        const row = { status, preparationStatus, kitchen: { clearedAt }, orderType: 'pre-booked' };
        const display = kitchenDisplay(row);
        assert.deepEqual(historyMetadata(row).views, display.active && display.status !== 'Ready' ? ['online'] : ['history', 'online']);
        const valid = { ...row, preparationStatus: undefined, orderType: 'dine-in' };
        if (['New', 'In-Progress', 'Ready'].includes(status)) {
          const paid = { ...valid, status: 'Paid', preparationStatus: status, paidAt: 'trusted', financialStatus: 'Paid', paymentId: 'receipt' };
          assert.deepEqual(historyMetadata(paid), historyMetadata(valid));
        }
      }
    }
  }
  assert.equal(metadataMatches({ sort: '0', views: ['history'] }, historyMetadata({})), true);
  assert.equal(metadataMatches({ sort: '0', views: ['dine-in'] }, historyMetadata({})), false);
});

test('history admission limits sessions, tenants, repeated work and process-wide concurrency', () => {
  let now = 100;
  const take = createHistoryAdmission(() => now);
  const denied = { status: 429, code: 'KITCHEN_HISTORY_BUSY' };
  const one = take('a', 'one');
  assert.throws(() => take('a', 'one'), denied);
  const two = take('a', 'two');
  assert.throws(() => take('a', 'three'), denied);
  const other = Array.from({ length: 6 }, (_, i) => take('tenant-' + i, 'session-' + i));
  assert.throws(() => take('unrelated', 'live-history'), denied);
  for (const release of [one, two, ...other]) release();
  for (let i = 0; i < 14; i++) take('a', 'loop')();
  assert.throws(() => take('a', 'loop'), denied);
  now += 125;
  take('a', 'loop')();
  take('unrelated', 'live-history')();
});

test('only History accepts the indexed cursor version', () => {
  const cursor = 'k2.' + 'a'.repeat(80);
  assert.equal(pageOptions({ cursor }, 'history').cursor, cursor);
  assert.throws(() => pageOptions({ cursor }, 'active'), { code: 'INVALID_KITCHEN_CURSOR' });
});
