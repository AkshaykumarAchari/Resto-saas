'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { kitchenDisplay, readIntent, transition } = require('../kitchen-preparation');

const first = '2026-12-03T06:00:00.000Z';
const second = '2026-12-03T06:01:00.000Z';
const items = [
  { id: 'menu', lineId: 'order:0', name: 'Meal', quantity: 3, notes: 'First' },
  { id: 'menu', lineId: 'order:1', name: 'Meal', quantity: 2, notes: 'Second' },
];
const fresh = () => ({ _id: 'order', schemaVersion: 2, status: 'New', prepTime: 0, items, readyItemNames: [] });
const update = (order, intent, at = first) => ({ ...order, ...transition(order, intent, at).patch });
const start = { operation: 'start', expectedRevision: 0 };
const advance = (lineId, completedQuantity, expectedRevision) => ({ operation: 'advance', lineId, completedQuantity, expectedRevision });
const error = code => ({ code });

test('start is explicit, preserves frozen lines and timestamps, and fences stale revisions', () => {
  const order = fresh();
  assert.equal(kitchenDisplay(order).revision, 0);
  assert.equal(kitchenDisplay(order).startedAt, null);
  assert.throws(() => transition(order, { operation: 'ready' }, first), error('INVALID_PREPARATION_TRANSITION'));
  assert.throws(() => transition(order, advance('order:0', 1, 0), first), error('INVALID_PREPARATION_TRANSITION'));
  const started = update(order, start);
  assert.equal(started.status, 'In-Progress');
  assert.equal(started.prepTime, 20);
  assert.equal(started.kitchen.acceptedAt, first);
  assert.equal(started.kitchen.startedAt, first);
  assert.strictEqual(started.items, items);
  assert.throws(() => transition(started, start, second), error('PREPARATION_CHANGED'));
  const retargeted = update(started, { operation: 'target', targetMinutes: 35, expectedRevision: 1 }, second);
  assert.equal(retargeted.prepTime, 35);
  assert.equal(retargeted.kitchen.acceptedAt, first);
  assert.equal(retargeted.kitchen.startedAt, first);
  assert.throws(() => transition({ ...retargeted, items: items.slice().reverse() }, advance('order:0', 1, 2), second),
    error('PREPARATION_REVIEW_REQUIRED'));
});

test('partial preparation uses distinct line IDs, monotonic quantities and an explicit Ready transition', () => {
  const started = update(fresh(), start);
  const partial = update(started, advance('order:0', 1, 1));
  assert.deepEqual(kitchenDisplay(partial).lines.map(line => line.completedQuantity), [1, 0]);
  assert.equal(transition(partial, advance('order:0', 1, 2), second).patch, undefined);
  assert.throws(() => transition(partial, advance('order:1', 2, 1), second), error('PREPARATION_CHANGED'));
  assert.throws(() => transition(partial, advance('order:0', 0, 2), second), error('INVALID_PREPARATION_QUANTITY'));
  assert.throws(() => transition(partial, advance('order:0', 4, 2), second), error('INVALID_PREPARATION_QUANTITY'));
  assert.throws(() => transition(partial, { operation: 'ready', expectedRevision: 2 }, second), error('INVALID_PREPARATION_TRANSITION'));
  const completeOne = update(partial, advance('order:0', 3, 2), second);
  assert.deepEqual(completeOne.readyItemNames, []);
  assert.equal(completeOne.kitchen.progress[0].completedAt, second);
  const completeBoth = update(completeOne, advance('order:1', 2, 3), second);
  assert.deepEqual(completeBoth.readyItemNames, ['Meal']);
  const ready = update(completeBoth, { operation: 'ready', expectedRevision: 4 }, second);
  assert.equal(ready.kitchen.readyAt, second);
  assert.equal(ready.status, 'Ready');
  assert.throws(() => transition(ready, advance('order:0', 1, 5), second), error('INVALID_PREPARATION_TRANSITION'));
});

test('Clear is display-only, including after verified advance payment', () => {
  const unpaid = update(fresh(), start);
  const paid = { ...unpaid, status: 'Paid', financialStatus: 'Paid', preparationStatus: 'In-Progress', paymentId: 'payment', paidAt: first };
  assert.throws(() => transition(paid, { operation: 'clear', expectedRevision: 1 }, first), error('INVALID_PREPARATION_TRANSITION'));
  const cooked = update(update(paid, advance('order:0', 3, 1)), advance('order:1', 2, 2));
  const ready = update(cooked, { operation: 'ready', expectedRevision: 3 });
  const clearing = transition(ready, { operation: 'clear', expectedRevision: 4 }, second);
  assert.deepEqual(Object.keys(clearing.patch), ['kitchen']);
  const cleared = { ...ready, ...clearing.patch };
  assert.equal(cleared.kitchen.clearedAt, second);
  assert.equal(cleared.status, 'Paid');
  assert.equal(cleared.preparationStatus, 'Ready');
  assert.equal(kitchenDisplay(cleared).active, false);
  assert.equal(transition(cleared, { operation: 'clear', expectedRevision: 4 }, first).patch, undefined);
});

test('compatible historical preparations have stable keys and ambiguous flags leave orders untouched', () => {
  const legacy = { _id: 'old', status: 'In-Progress', items: [{ title: 'Soup', quantity: 1 }, { name: 'Meal', quantity: 2 }], readyItemNames: ['Meal'] };
  const projected = require('../security-policy').projectKitchenOrder(
    { ...legacy, items: [{ ...legacy.items[0], price: 20 }, legacy.items[1]], customerPhone: 'private' },
    { kind: 'staff', role: 'kitchen' });
  assert.equal(projected.items[0].title, 'Soup');
  assert.equal(projected.items[0].price, undefined);
  assert.equal(projected.customerPhone, undefined);
  assert.deepEqual(kitchenDisplay(legacy).lines.map(line => [line.lineId, line.quantity, line.completedQuantity]),
    [['old:legacy-0', 1, 0], ['old:legacy-1', 2, 2]]);
  assert.equal(kitchenDisplay(legacy).startedAt, null);
  const ambiguous = { ...legacy, items: [{ name: 'Meal', quantity: 3 }, { name: 'Meal', quantity: 2 }] };
  assert.equal(kitchenDisplay(ambiguous).requiresReview, true);
  assert.throws(() => transition(ambiguous, advance('old:legacy-0', 1, 0), first), error('PREPARATION_REVIEW_REQUIRED'));
  assert.throws(() => transition({ ...ambiguous, readyItemNames: [] }, { operation: 'advance', itemName: 'Meal' }, first),
    error('PREPARATION_REVIEW_REQUIRED'));
  assert.equal(kitchenDisplay({ ...legacy, status: 'Paid' }).active, false);
  assert.throws(() => transition({ ...legacy, status: 'Cancelled' }, start, first), error('INVALID_PREPARATION_TRANSITION'));
  assert.equal(kitchenDisplay({ ...legacy, status: 'Ready' }).readyAt, null);
});

test('historical Ready and Paid Clear updates display metadata without synthesizing progress', () => {
  const original = { _id: 'old', status: 'Ready', items: [{ title: 'Meal' }, { name: 'Meal', quantity: 3 }],
    readyItemNames: ['Meal'] };
  const paid = { ...original, status: 'Paid', financialStatus: 'Paid', preparationStatus: 'Ready',
    paidAt: first, paymentId: 'legacy-payment' };
  for (const order of [original, paid]) {
    assert.equal(kitchenDisplay(order).requiresReview, true);
    assert.deepEqual(kitchenDisplay(order).lines, []);
    const cleared = update(order, { operation: 'clear', expectedRevision: 0 }, second);
    assert.deepEqual(cleared, { ...order, kitchen: { revision: 1, clearedAt: second } });
    assert.equal(kitchenDisplay(cleared).status, 'Ready');
    assert.equal(kitchenDisplay(cleared).readyAt, null);
    assert.equal(kitchenDisplay(cleared).requiresReview, true);
    assert.equal(kitchenDisplay(cleared).active, false);
    assert.equal(kitchenDisplay(cleared).clearedAt, second);
    assert.equal(transition(cleared, { operation: 'clear', expectedRevision: 0 }, first).patch, undefined);
  }
  const validLegacy = { ...original, items: [{ name: 'Meal', quantity: 3 }] };
  assert.equal(kitchenDisplay(validLegacy).lines[0].completedQuantity, 3);
  assert.equal(update(validLegacy, { operation: 'clear', expectedRevision: 0 }, second).kitchen.progress, undefined);
});

test('a missing historical ordered quantity cannot authorize preparation or completion', () => {
  const order = { _id: 'old', status: 'In-Progress', items: [{ title: 'Soup' }], readyItemNames: ['Soup'] };
  assert.equal(kitchenDisplay(order).requiresReview, true);
  assert.deepEqual(kitchenDisplay(order).lines, []);
  assert.throws(() => transition(order, advance('old:legacy-0', 1, 0), first), error('PREPARATION_REVIEW_REQUIRED'));
  assert.throws(() => transition(order, { operation: 'advance', itemName: 'Soup' }, first), error('PREPARATION_REVIEW_REQUIRED'));
  assert.throws(() => transition(order, { operation: 'ready', expectedRevision: 0 }, first), error('PREPARATION_REVIEW_REQUIRED'));
  assert.throws(() => transition({ ...order, status: 'New', readyItemNames: [] }, start, first),
    error('PREPARATION_REVIEW_REQUIRED'));
});

test('lifecycle timestamps stay ordered when the server clock moves backward', () => {
  const third = '2026-12-03T06:02:00.000Z';
  const original = { ...fresh(), receivedAt: second };
  const started = update(original, start, first);
  assert.equal(started.kitchen.acceptedAt, second);
  assert.equal(started.kitchen.startedAt, second);
  const one = update(started, advance('order:0', 3, 1), third);
  const both = update(one, advance('order:1', 2, 2), first);
  assert.deepEqual(both.kitchen.progress.map(line => line.completedAt), [third, third]);
  const ready = update(both, { operation: 'ready', expectedRevision: 3 }, first);
  assert.equal(ready.kitchen.readyAt, third);
  const clear = { operation: 'clear', expectedRevision: 4 };
  const cleared = update(ready, clear, second);
  assert.equal(cleared.kitchen.clearedAt, third);
  assert.equal(transition(cleared, clear, first).patch, undefined);
  assert.throws(() => transition(original, start, 'invalid'), error('PREPARATION_CLOCK_UNAVAILABLE'));
});

test('request validation allows bounded explicit input only', () => {
  const intent = { ...advance('order:0', 1, 1), commandId: 'command' };
  assert.equal(readIntent(intent).completedQuantity, 1);
  for (const bad of [{ completedQuantity: 1.5 }, { completedQuantity: -1 }, { completedQuantity: '1' }, { completedQuantity: 1001 },
    { expectedRevision: -1 }, { lineId: 'foreign/path' }, { status: 'Paid' }, { operation: 'served' }]) {
    assert.throws(() => readIntent({ ...intent, ...bad }), error('INVALID_INPUT'));
  }
  for (const targetMinutes of [0, 1.5, 1441, '20']) {
    assert.throws(() => readIntent({ ...start, targetMinutes, commandId: 'command' }), error('INVALID_INPUT'));
  }
});
