'use strict';

const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { createRequire } = require('node:module');
const { join, resolve } = require('node:path');
const { performance } = require('node:perf_hooks');
const { writeFileSync } = require('node:fs');
const { test } = require('node:test');

const requireBackend = createRequire(resolve(__dirname, '../../../backend/package.json'));
const { setup, food, commitRows } = requireBackend('./test/kitchen-paging-fixture.cjs');
const { createKitchenReads } = requireBackend('./kitchen-reads.js');
const { createResourcePolicy, projectKitchenOrder } = requireBackend('./security-policy.js');
const { Timestamp } = requireBackend('firebase-admin/firestore');
const report = {};
const site = '2026-12-12T09:00:00.000Z';
let gc = () => {};
let forcedGc = false;
try {
  require('node:v8').setFlagsFromString('--expose_gc');
  gc = require('node:vm').runInNewContext('gc');
  forcedGc = true;
} catch {}

function memory() {
  gc();
  const { rss, heapUsed } = process.memoryUsage();
  return { rss, heapUsed, forcedGc };
}

async function tenantFor(fixture, name) {
  const tenant = 'review-' + name + '-' + randomUUID();
  const owner = await fixture.enroll(tenant, 'owner', 'owner-' + name);
  const chef = await fixture.enroll(tenant, 'kitchen', 'chef-' + name, owner.principal);
  // Meter normal managed authority, with the subscription read included.
  await fixture.db.collection('restaurantTenants').doc(tenant).set({ restaurantId: tenant, status: 'active', setupStatus: 'complete' });
  await fixture.db.collection('tenantSubscriptions').doc(tenant).set({ restaurantId: tenant, plan: 'STANDARD', subscriptionStatus: 'configured' });
  return { tenant, owner, chef };
}

function normalHistory(tenant, quantity) {
  return Array.from({ length: quantity }, (_, index) => {
    const id = 'archived-ticket-' + String(quantity).padStart(5,'0') + '-' + String(index).padStart(6,'0') + '-2026';
    const orderType = index % 10 === 0 ? 'pre-booked' : index % 10 === 1 ? 'online' : 'dine-in';
    const time = index % 19 && index % 53 ? Date.parse(site) - (index % 8) * 3600000 : null;
    const row = food(tenant, 'Completed', { orderType, orderNumber: id, customerPhone: 'synthetic-hidden-value',
      paymentId: 'synthetic-hidden-payment', receivedAt: time === null ? 'time-for-review' : new Date(time).toISOString() });
    if (index % 19 === 0) delete row.receivedAt;
    if (time !== null && index % 13 === 0) row.receivedAt = Timestamp.fromMillis(time);
    return { id, row, time };
  });
}

function expectedRows(rows, filter = 'history') {
  return rows.filter(({row}) => filter === 'history' || (filter === 'online' ? row.orderType !== 'dine-in' : row.orderType === filter))
    .sort((a,b) => {
      if (a.time === null && b.time !== null) return 1;
      if (b.time === null && a.time !== null) return -1;
      return (b.time - a.time) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    }).map(candidate => candidate.id);
}

function measuredReader(fixture, clock = Date.now) {
  let currentAuthorityDocLookups = 0;
  const reads = createKitchenReads({
    db: fixture.db,
    resources: createResourcePolicy({ db: fixture.db }),
    project: projectKitchenOrder,
    secret: fixture.config.jwtSecret,
    now: clock,
    security: { revalidate(tx, actor) {
      return fixture.security.revalidate({ get: async ref => {
        const result = await tx.get(ref);
        currentAuthorityDocLookups += result.docs ? Math.max(1, result.size) : 1;
        return result;
      } }, actor);
    } },
  });
  return { readPage: reads.readPage, authorityCount: () => currentAuthorityDocLookups };
}

async function logical(reader, principal, { filter = 'history', cursor = null, snapshotAt, beforeFirstContinuation } = {}) {
  const start = performance.now();
  const priorAuthority = reader.authorityCount();
  const metrics = { requests: 0, queries: 0, documentReads: 0, maxBytes: 0 };
  let response;
  do {
    response = await reader.readPage('history', principal.restaurantId, principal, {
      filter, ...(cursor && { cursor }),
    });
    snapshotAt ??= response.snapshotAt;
    assert.equal(snapshotAt, response.snapshotAt);
    assert.equal(response.complete, !response.nextCursor);
    assert.ok(response.orders.every(row => row.restaurantId === principal.restaurantId &&
      row.customerPhone === undefined && row.paymentId === undefined));
    cursor = response.nextCursor;
    assert.ok(++metrics.requests <= 730, 'bounded fixture request budget');
    metrics.queries += response.cost.queries;
    metrics.documentReads += response.cost.documentReads;
    metrics.maxBytes = Math.max(metrics.maxBytes, Buffer.byteLength(JSON.stringify(response)));
    if (metrics.requests === 1 && beforeFirstContinuation) await beforeFirstContinuation();
  } while (response.orders.length === 0 && cursor);
  return { response, metrics: { ...metrics, returned: response.orders.length,
    authorityDocLookups: reader.authorityCount() - priorAuthority,
    elapsedMs: Math.round(performance.now() - start) } };
}

function ids(response) { return response.orders.map(row => row._id); }

function durable() { writeFileSync(join(__dirname,'review-measurements.json'), JSON.stringify(report,null,2) + '\n'); }

test('independent guarded history scale, continuity and scope', { timeout: 840000 }, async t => {
  const fixture = await setup();
  t.after(() => fixture.close());
  const devices = await tenantFor(fixture,'other');
  await commitRows(fixture.db, [['unrelated-archive',food(devices.tenant,'Completed',{receivedAt:site})]]);
  const otherKitchen = await fixture.enroll(devices.tenant,'kitchen','other-device',devices.owner.principal);

  await t.test('independent active cohort, pinned concurrent changes and old scoped history', async () => {
    const op = await tenantFor(fixture,'active');
    const waiter = await fixture.enroll(op.tenant,'waiter','active-waiter',op.owner.principal);
    const tableA = 'review-physical-table-a';
    const tableB = 'review-physical-table-b';
    for (const id of [tableA,tableB]) {
      await fixture.db.collection('tables').doc(id).set({restaurantId:op.tenant,tableName:'Same label'});
    }
    await fixture.db.collection('staffAssignments').doc('review-physical-grant').set({
      restaurantId:op.tenant,staffId:waiter.principal.staffId,tableDocId:tableA,date:new Date().toISOString().slice(0,10),
    });
    const filler = Array.from({length:161},(_,i) => ['review-early-' + String(i).padStart(3,'0'),
      food(op.tenant,'Completed',{tableDocId:tableB})]);
    const ready = Array.from({length:17},(_,i) => ['review-ready-' + String(i).padStart(2,'0'),
      food(op.tenant,'Ready',{tableDocId:tableB,readyItemNames:['Rice']})]);
    const current = [
      ['review-z-unpaid-new',food(op.tenant,'New',{tableDocId:tableA,receivedAt:'2026-12-10T09:00:00Z'})],
      ['review-z-preparing',food(op.tenant,'In-Progress',{tableDocId:tableB})],
      ['review-z-paid-work',food(op.tenant,'Paid',{tableDocId:tableB,
        financialStatus:'Paid',paidAt:site,paymentId:'review-paid-proof',preparationStatus:'In-Progress'})],
      ...ready,
    ];
    await commitRows(fixture.db,[...filler,...current,
      ['review-ready-cleared',food(op.tenant,'Ready',{tableDocId:tableB,
        kitchen:{readyAt:site,clearedAt:site}})]]);
    const legacyKitchen = (await fixture.get('/api/orders/history/' + op.tenant + '?view=kitchen',op.chef)).body;
    assert.deepEqual(Object.keys(legacyKitchen).sort(),['ok','orders']);
    assert.ok(!ids(legacyKitchen).includes('review-z-unpaid-new'));
    assert.ok(!ids(legacyKitchen).includes('review-z-preparing'));
    const legacyAdmin = (await fixture.get('/api/orders/history/' + op.tenant,op.owner)).body;
    assert.deepEqual(Object.keys(legacyAdmin).sort(),['ok','orders']);
    assert.equal(legacyAdmin.orders.length,150);
    const legacyStaff = (await fixture.get('/api/orders/history/' + op.tenant,waiter)).body;
    assert.deepEqual(ids(legacyStaff),['review-z-unpaid-new']);

    const path = '/api/kitchen/' + op.tenant + '/active';
    const first = await fixture.get(path,op.chef);
    assert.ok(first.body.nextCursor);
    const inserted = ['review-z-inserted-while-paging',food(op.tenant,'New',{tableDocId:tableB})];
    await commitRows(fixture.db,[inserted]);
    await fixture.db.collection('orders').doc(current[1][0]).update({status:'Completed'});
    const pinned = await fixture.collect(path,op.chef,first);
    assert.deepEqual(pinned.rows.map(order => order._id).sort(),current.map(([id]) => id).sort());
    assert.equal(pinned.rows.find(order => order._id === current[2][0]).kitchen.status,'In-Progress');
    const fresh = await fixture.collect(path,op.chef);
    assert.deepEqual(fresh.rows.map(order => order._id).sort(),
      [...current.filter(entry=>entry !== current[1]),inserted].map(([id])=>id).sort());
    await fixture.get(path,op.owner,403);
    await fixture.get(path,waiter,403);
    await fixture.get(path,devices.chef,403);
    await fixture.get(path+'?cursor='+first.body.nextCursor,op.chef);
    await fixture.db.collection('restaurantTenants').doc(op.tenant).update({'entitlementOverrides.kds':false});
    await fixture.get(path+'?cursor='+first.body.nextCursor,op.chef,403);
    report.activeCohort = { eligible:pinned.rows.length, requests:pinned.requests,
      orderDocumentReads:pinned.reads, queries:pinned.queries };
    durable();
  });

  for (const size of [2400, 10000, 50000]) {
    await t.test('independent sample ' + size, async () => {
      const op = await tenantFor(fixture,String(size));
      const rows = normalHistory(op.tenant,size);
      await commitRows(fixture.db,rows.map(({id,row}) => [id,row]));
      const expected = expectedRows(rows);
      const reader = measuredReader(fixture);
      const before = memory();
      const first = await logical(reader,op.chef.principal);
      assert.deepEqual(ids(first.response),expected.slice(0,15));
      const retained = memory();
      const warm = await logical(reader,op.chef.principal,{cursor:first.response.nextCursor,snapshotAt:first.response.snapshotAt});
      assert.deepEqual(ids(warm.response),expected.slice(15,30));
      const result = { knownRecords:rows.filter(record=>record.time !== null).length, first:first.metrics,warmOrSameInstance:warm.metrics,before,retained,
        delta:{rss:retained.rss-before.rss,heapUsed:retained.heapUsed-before.heapUsed} };
      report[size] = result;
      durable();
      if (size === 50000) {
        assert.ok(warm.metrics.documentReads >= size, 'record measured capacity pressure');
        return;
      }

      const replacement = measuredReader(fixture);
      const cold = await logical(replacement,op.chef.principal,{cursor:first.response.nextCursor,snapshotAt:first.response.snapshotAt});
      assert.deepEqual(ids(cold.response),expected.slice(15,30));
      assert.equal(cold.metrics.documentReads,size + 15);
      result.coldReplacementReader = cold.metrics;
      if (size === 2400) {
        // Competing authenticated browsing on distinct Kitchen sessions and
        // generations. The remaining cursor still represents its pinned data.
        for (let index=0; index<9; index++) {
          const person = index % 2 ? devices.chef : otherKitchen;
          const other = await logical(reader,person.principal);
          assert.deepEqual(ids(other.response),['unrelated-archive']);
          await new Promise(resolve => setTimeout(resolve, 3));
        }
        const evicted = await logical(reader,op.chef.principal,{cursor:first.response.nextCursor,snapshotAt:first.response.snapshotAt});
        assert.deepEqual(ids(evicted.response),expected.slice(15,30));
        assert.equal(evicted.metrics.documentReads,size+15);
        result.evicted = evicted.metrics;
        result.selective = {};
        for (const filter of ['dine-in','online']) {
          const page = await logical(reader,op.chef.principal,{filter});
          assert.deepEqual(ids(page.response),expectedRows(rows,filter).slice(0,15));
          const following = await logical(reader,op.chef.principal,{filter,cursor:page.response.nextCursor,snapshotAt:page.response.snapshotAt});
          assert.deepEqual(ids(following.response),expectedRows(rows,filter).slice(15,30));
          result.selective[filter] = { first:page.metrics, continuation:following.metrics };
        }
        // A new generation sees a new row. An ongoing generation retains
        // membership and timestamp order, including its Unknown segment.
        const pin = await logical(reader,op.chef.principal,{beforeFirstContinuation:async () => {
          await fixture.db.collection('orders').doc('inserted-review-moment').set(food(op.tenant,'Completed',{receivedAt:'2026-12-13T00:00:00Z'}));
          await fixture.db.collection('orders').doc(rows[17].id).update({receivedAt:'time-for-review'});
        }});
        const all = ids(pin.response);
        let next = pin.response;
        let requests = pin.metrics.requests;
        let reads = pin.metrics.documentReads;
        let unknown = 0;
        do {
          const part = await logical(reader,op.chef.principal,{cursor:next.nextCursor,snapshotAt:pin.response.snapshotAt});
          next = part.response;
          all.push(...ids(next));
          requests += part.metrics.requests;
          reads += part.metrics.documentReads;
          if (next.segment === 'unknown') unknown += next.orders.length;
          assert.ok(requests <= 240);
        } while (next.nextCursor);
        assert.deepEqual(all,expected);
        const refreshed = await logical(reader,op.chef.principal);
        assert.equal(refreshed.response.orders[0]._id,'inserted-review-moment');
        result.completePinned = {records:all.length,unknown,requests,documentReads:reads};
        const expiredReader = measuredReader(fixture,() => Date.now() + 46 * 60 * 1000);
        await assert.rejects(logical(expiredReader,op.chef.principal,{cursor:first.response.nextCursor}),{status:409,code:'KITCHEN_CURSOR_EXPIRED'});
        // One second device starts ordinary history while the first keeps an
        // authorized active view. This is a two-request functional check.
        const second = await fixture.enroll(op.tenant,'kitchen','second-2400',op.owner.principal);
        await commitRows(fixture.db,[['new-active-old',food(op.tenant,'New',{receivedAt:'2026-12-11T09:00:00Z'})]]);
        const active = async () => {
          const start = performance.now();
          const response = await reader.readPage('active',op.tenant,op.chef.principal,{});
          assert.deepEqual(ids(response),['new-active-old']);
          return Math.round(performance.now()-start);
        };
        const idle = await active();
        const [overlap] = await Promise.all([active(),reader.readPage('history',op.tenant,second.principal,{})]);
        result.activeSampleMilliseconds = {idle,overlap};
      }
      durable();
    });
  }
  t.diagnostic(JSON.stringify(report));
});