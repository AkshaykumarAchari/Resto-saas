'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { transition } = require('../kitchen-preparation');
const { createKitchenReads } = require('../kitchen-reads');
const { createResourcePolicy, projectKitchenOrder } = require('../security-policy');
const { Timestamp } = require('firebase-admin/firestore');
const { setup, food, commitRows, old, tie } = require('./kitchen-paging-fixture.cjs');

test('authorized Kitchen HTTP uses pinned Firestore pages, exact membership, physical scope and bounded cost', { timeout: 250000 }, async t => {
  const f = await setup();
  t.after(() => f.close());
  const suffix = randomUUID();
  const tenant = 'paging-' + suffix;
  const other = 'other-' + suffix;
  const owner = await f.enroll(tenant, 'owner', 'owner');
  const chef = await f.enroll(tenant, 'kitchen', 'chef', owner.principal);
  const second = await f.enroll(tenant, 'kitchen', 'second', owner.principal);
  const waiter = await f.enroll(tenant, 'waiter', 'waiter', owner.principal);
  const outsider = await f.enroll(other, 'owner', 'foreign-owner');
  const foreign = await f.enroll(other, 'kitchen', 'foreign-chef', outsider.principal);
  const rid = name => name + '-' + suffix;
  const prefix = name => '/api/kitchen/' + tenant + '/' + name;

  const preparing = food(tenant, 'New');
  Object.assign(preparing, transition({ _id: rid('z-preparing'), ...preparing }, { operation: 'start', expectedRevision: 0 }, tie).patch);
  assert.equal(preparing.kitchen.startedAt, tie);
  const active = [
    [rid('z-new'), food(tenant, 'New')], [rid('z-preparing'), preparing],
    [rid('z-paid'), food(tenant, 'Paid', { financialStatus: 'Paid', paymentId: 'review-payment', paidAt: tie, preparationStatus: 'In-Progress' })],
    ...Array.from({length: 18}, (_, index) => [rid('z-ready-' + String(index).padStart(2, '0')),
      food(tenant, 'Ready', { readyItemNames: ['Rice'], ...(index % 2 ? { kitchen: { clearedAt: null, readyAt: tie } } : {}) })]),
  ];
  const terminal = Array.from({length: 160}, (_, index) => [rid('a-' + String(index).padStart(3,'0')),
    food(tenant, 'Completed', { receivedAt: index % 3 ? tie : '2026-12-12T14:31:00+05:30',
      orderType: index % 2 ? 'pre-booked' : 'dine-in' })]);
  const knownTimestamp = [rid('q-timestamp'), food(tenant, 'Completed', { receivedAt: Timestamp.fromDate(new Date(tie)) })];
  const invalid = [rid('y-invalid'), food(tenant, 'Completed', { receivedAt: 'invalid-date' })];
  const missing = [rid('y-missing'), food(tenant, 'Completed')]; delete missing[1].receivedAt;
  const cleared = [rid('z-cleared'), food(tenant, 'Ready', { kitchen: { clearedAt: tie, readyAt: old }, readyItemNames: ['Rice'] })];
  const duplicatePredicate = [rid('z-duplicate-predicate'), food(tenant, 'New', { preparationStatus: 'In-Progress' })];
  const all = [...terminal, ...active, knownTimestamp, invalid, missing, cleared, duplicatePredicate];
  await commitRows(f.db, [...all, [rid('z-foreign'), food(other, 'New')]]);

  await t.test('legacy limit omits modern unpaid work, while active covers exact eligible work', async () => {
    const legacy = (await f.get('/api/orders/history/' + tenant + '?view=kitchen', chef)).body;
    assert.deepEqual(Object.keys(legacy).sort(), ['ok', 'orders']);
    assert.equal(legacy.orders.some(row => row._id === rid('z-new')), false);
    assert.equal(legacy.orders.some(row => row._id === rid('z-preparing')), false);
    assert.equal(legacy.orders.some(row => row._id === rid('z-paid')), true);
    const result = await f.collect(prefix('active'), chef);
    assert.deepEqual(result.rows.map(row => row._id).sort(), active.map(([id]) => id).sort());
    assert.ok(result.rows.every(row => row.kitchen.active && row.totalAmount === undefined && row.customerPhone === undefined));
    t.diagnostic(JSON.stringify({ active: result.rows.length, requests: result.requests, reads: result.reads, queries: result.queries, maxBytes: result.maxBytes }));
  });

  await t.test('paged active generation survives insert and change; fresh generation sees them', async () => {
    const first = await f.get(prefix('active'), chef);
    assert.ok(first.body.nextCursor);
    await commitRows(f.db, [[rid('0-inserted'), food(tenant, 'New')]]);
    await f.db.collection('orders').doc(active.at(-1)[0]).update({ status: 'Completed' });
    const original = await f.collect(prefix('active'), chef, first);
    assert.deepEqual(original.rows.map(row => row._id).sort(), active.map(([id]) => id).sort());
    const refreshed = await f.collect(prefix('active'), chef);
    assert.deepEqual(refreshed.rows.map(row => row._id).sort(), [rid('0-inserted'), ...active.slice(0,-1).map(([id]) => id)].sort());
  });

  await t.test('history ties, sort, Unknown segment and preserved order-type filters match independent corpus', async () => {
    // Historical ready is included, as are terminal paid/cleared rows. Current
    // New/Preparing tickets are omitted only in the History view.
    const lastReady = active.at(-1);
    const expected = [...terminal.map(([id]) => id), knownTimestamp[0]].sort();
    const older = [...active.slice(3,-1).map(([id]) => id), lastReady[0], cleared[0], duplicatePredicate[0]].sort();
    const actual = await f.collect(prefix('history'), chef);
    assert.deepEqual(actual.rows.map(row => row._id), [...expected, ...older, invalid[0], missing[0]]);
    const online = await f.collect(prefix('history') + '?filter=online', chef);
    assert.deepEqual(online.rows.map(row => row._id), terminal.filter((_,i) => i % 2).map(([id]) => id).sort());
    t.diagnostic(JSON.stringify({ history: actual.rows.length, requests: actual.requests, reads: actual.reads,
      queries: actual.queries, maxBytes: actual.maxBytes }));
  });

  await t.test('historical generation is stable and high-volume traversal stays bounded', async () => {
    const largeTenant = 'large-' + suffix;
    const largeOwner = await f.enroll(largeTenant, 'owner', 'large-owner');
    const largeChef = await f.enroll(largeTenant, 'kitchen', 'large-chef', largeOwner.principal);
    const large = Array.from({length: 820}, (_, index) => [
      rid('h-' + String(index).padStart(4,'0')),
      food(largeTenant, 'Completed', { receivedAt: index % 17 ? tie : null }),
    ]);
    await commitRows(f.db, large);
    const path = '/api/kitchen/' + largeTenant + '/history';
    const beginning = await f.get(path, largeChef);
    assert.equal(beginning.body.segment, 'scanning');
    await f.db.collection('orders').doc(rid('h-new')).set(food(largeTenant, 'Completed', { receivedAt: '2026-12-12T10:00:00.000Z' }));
    await f.db.collection('orders').doc(large[40][0]).update({ receivedAt: null });
    const result = await f.collect(path, largeChef, beginning);
    const expected = [...large.filter((_,i) => i % 17), ...large.filter((_,i) => i % 17 === 0)].map(([id]) => id);
    assert.deepEqual(result.rows.map(row => row._id), expected);
    assert.ok(result.reads <= large.length * 3 && result.queries < 100, JSON.stringify(result));
    assert.ok(result.maxBytes < 20000);
    t.diagnostic(JSON.stringify({ largeHistory: result.rows.length, requests: result.requests, reads: result.reads,
      queries: result.queries, maxBytes: result.maxBytes }));
  });

  await t.test('current assigned physical scope and signed cursor age are reapplied to every page', async () => {
    const scopedTenant = 'assigned-' + suffix;
    const scopedOwner = await f.enroll(scopedTenant, 'owner', 'assigned-owner');
    const scopedChef = await f.enroll(scopedTenant, 'kitchen', 'assigned-chef', scopedOwner.principal);
    const visible = rid('visible');
    const inaccessible = rid('inaccessible');
    const sitting = rid('legacy-parent');
    const grant = f.db.collection('staffAssignments').doc(rid('grant'));
    const date = new Date().toISOString().slice(0,10);
    await f.db.collection('tables').doc(visible).set({restaurantId:scopedTenant, tableName:'Renamed'});
    await f.db.collection('tables').doc(inaccessible).set({restaurantId:scopedTenant, tableName:'Renamed'});
    await f.db.collection('tableSessions').doc(sitting).set({restaurantId:scopedTenant, tableDocId:visible});
    await grant.set({restaurantId:scopedTenant, staffId:scopedChef.principal.staffId, tableDocId:visible, date});
    const rows = Array.from({length:17}, (_,i) => [rid('visible-' + String(i).padStart(2,'0')),
      food(scopedTenant,'New',{sessionId:sitting})]);
    await commitRows(f.db,[...rows, [rid('blocked'),food(scopedTenant,'New',{tableDocId:inaccessible})],
      [rid('conflict'),food(scopedTenant,'New',{tableDocId:inaccessible,sessionId:sitting})]]);
    let offset = 0;
    // The normal Kitchen role is tenant-wide. Exercise the conditional shared
    // assignment policy with a scoped actor using real membership and Firestore.
    const paging = createKitchenReads({
      db:f.db, project:projectKitchenOrder, resources:createResourcePolicy({db:f.db}),
      security:{ revalidate: async (tx, actor) => {
        const principal = await f.security.revalidate(tx,actor);
        return {...principal,capabilities:[...principal.capabilities,'table.assigned']};
      }},
      secret:'synthetic-unit-cursor-key', now: () => Date.now() + offset,
    });
    const first = await paging.readPage('active',scopedTenant,scopedChef.principal,{});
    assert.ok(first.nextCursor);
    const second = await paging.readPage('active',scopedTenant,scopedChef.principal,{cursor:first.nextCursor});
    const third = second.complete ? null : await paging.readPage('active',scopedTenant,scopedChef.principal,{cursor:second.nextCursor});
    assert.deepEqual([...first.orders,...second.orders,...(third?.orders ?? [])].map(order => order._id),rows.map(([id]) => id));
    offset = 46 * 60 * 1000;
    await assert.rejects(paging.readPage('active',scopedTenant,scopedChef.principal,{cursor:first.nextCursor}),
      {status:409,code:'KITCHEN_CURSOR_EXPIRED'});
    offset = 0;
    await grant.update({tableDocId:inaccessible});
    await assert.rejects(paging.readPage('active',scopedTenant,scopedChef.principal,{cursor:first.nextCursor}),
      {status:400,code:'INVALID_KITCHEN_CURSOR'});
    await f.db.collection('memberships').doc(scopedChef.principal.membershipId).update({role:'waiter',version:2});
    await f.get('/api/kitchen/' + scopedTenant + '/active',scopedChef,401);
  });

  await t.test('each request retains current application, tenant, filter, employee and expiry authority', async () => {
    const activePage = (await f.get(prefix('active'), chef)).body;
    const historyPage = (await f.get(prefix('history') + '?filter=online', chef)).body;
    const continued = prefix('active') + '?cursor=' + activePage.nextCursor;
    const historyCursor = historyPage.nextCursor;
    await f.get(prefix('active'), null, 401);
    await f.get(prefix('active'), owner, 403);
    await f.get(prefix('active'), waiter, 403);
    await f.get(prefix('active'), foreign, 403);
    await f.get('/api/kitchen/' + other + '/active?cursor=' + activePage.nextCursor, foreign, 400);
    await f.get(continued, second, 400);
    await f.get(prefix('history') + '?filter=dine-in&cursor=' + historyCursor, chef, 400);
    await f.get(prefix('history') + '?cursor=' + activePage.nextCursor, chef, 400);
    await f.get(prefix('active') + '?cursor=incorrect', chef, 400);
    const stateRef = f.db.collection('restaurantTenants').doc(tenant);
    await stateRef.set({ restaurantId: tenant, status: 'active', setupStatus: 'complete', entitlementOverrides: { kds: false } });
    await f.db.collection('tenantSubscriptions').doc(tenant).set({ restaurantId: tenant, plan: 'STANDARD', subscriptionStatus: 'configured' });
    await f.get(continued, chef, 403);
    await stateRef.update({ 'entitlementOverrides.kds': true });
    await f.get(continued, chef);
    await second.ref.update({ expiresAt: Timestamp.fromMillis(Date.now() - 1) });
    await f.get(prefix('active'), second, 401);
    await chef.ref.update({ revokedAt: Timestamp.now() });
    await f.get(continued, chef, 401);
  });
});
