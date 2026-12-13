'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createRequire } = require('node:module');
const { resolve, join } = require('node:path');
const { writeFileSync } = require('node:fs');
const { randomUUID } = require('node:crypto');
const { performance } = require('node:perf_hooks');

const fromBackend = createRequire(resolve(__dirname, '../../../backend/package.json'));
const { setup, food, commitRows } = fromBackend('./test/kitchen-paging-fixture.cjs');
const { createKitchenReads } = fromBackend('./kitchen-reads.js');
const { createResourcePolicy, projectKitchenOrder } = fromBackend('./security-policy.js');

test('bounded prefix measurement for the 50000-order tenant', { timeout: 240000 }, async t => {
  const f = await setup();
  t.after(() => f.close());
  const tenant = 'review-bounded-' + randomUUID();
  const owner = await f.enroll(tenant,'owner','bounded-owner');
  const chef = await f.enroll(tenant,'kitchen','bounded-chef',owner.principal);
  await f.db.collection('restaurantTenants').doc(tenant).set({ restaurantId: tenant, status: 'active', setupStatus: 'complete' });
  await f.db.collection('tenantSubscriptions').doc(tenant).set({ restaurantId: tenant, plan: 'STANDARD', subscriptionStatus: 'configured' });
  const corpus = 50000;
  await commitRows(f.db,Array.from({length:corpus},(_,i) => {
    const id='archived-order-' + String(i).padStart(6,'0') + '-review';
    return [id, food(tenant,'Completed', { orderType: i%4 ? 'dine-in' : 'online',
      receivedAt:i%19 ? '2026-12-12T09:00:00Z' : null, orderNumber:id })];
  }));
  let authorityDocLookups=0;
  const reader = createKitchenReads({db:f.db,secret:f.config.jwtSecret,project:projectKitchenOrder,
    resources:createResourcePolicy({db:f.db}),
    security:{revalidate(tx,actor) {
      return f.security.revalidate({get:async ref => { authorityDocLookups++; return tx.get(ref); }},actor);
    }},
  });
  const before=process.memoryUsage();
  let cursor, at, first, requestCount=0, dataQueries=0, documentReads=0;
  const begin=performance.now();
  do {
    const one=performance.now();
    const page=await reader.readPage('history',tenant,chef.principal,cursor ? {cursor} : {});
    at ??= page.snapshotAt;
    assert.equal(at,page.snapshotAt);
    assert.equal(page.segment,'scanning');
    assert.equal(page.orders.length,0);
    assert.ok(page.nextCursor);
    cursor=page.nextCursor;
    requestCount++;
    documentReads+=page.cost.documentReads;
    dataQueries+=page.cost.queries;
    first ??= Math.round(performance.now()-one);
  } while(requestCount<24 && performance.now()-begin<45000);
  const after=process.memoryUsage();
  const result={corpus,requestCount,dataQueries,documentReads,authorityDocLookups,firstRequestMs:first,
    elapsedMs: Math.round(performance.now()-begin),displayedRows:0,
    heapDelta:after.heapUsed-before.heapUsed,rssDelta:after.rss-before.rss};
  assert.equal(documentReads, requestCount * 72);
  writeFileSync(join(__dirname,'bounded-50000-measurement.json'),JSON.stringify(result,null,2)+'\n');
  t.diagnostic(JSON.stringify(result));
});