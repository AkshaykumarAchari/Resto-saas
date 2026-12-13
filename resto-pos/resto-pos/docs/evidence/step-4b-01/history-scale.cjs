'use strict';

const assert = require('node:assert/strict');
const { randomUUID, randomBytes } = require('node:crypto');
const { createRequire } = require('node:module');
const path = require('node:path');
const { performance } = require('node:perf_hooks');

const app = createRequire(path.resolve(__dirname, '../../../backend/package.json'));
app('./scripts/emulator-child.cjs').stripDemoCliConfig(process.env);
assert.equal(process.env.FIREBASE_PROJECT_ID, 'demo-reztro-4b01-scale');
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:58085');
Object.assign(process.env, { JWT_SECRET: randomBytes(32).toString('hex'),
  ALLOWED_ORIGINS: 'http://localhost:5173', METADATA_SERVER_DETECTION: 'none' });
app('./test/network-guard.cjs');
const { setup, food, commitRows, tie } = app('./test/kitchen-paging-fixture.cjs');
const { createKitchenReads } = app('./kitchen-reads.js');
const { projectKitchenOrder, createResourcePolicy } = app('./security-policy.js');

async function check() {
  const fixture = await setup();
  try {
    const tenant = 'scale-' + randomUUID();
    const owner = await fixture.enroll(tenant, 'owner', 'scale-owner');
    const chef = await fixture.enroll(tenant, 'kitchen', 'scale-chef', owner.principal);
    const rows = Array.from({ length: 2400 }, (_, index) => {
      const key = 'history-' + String(index).padStart(4, '0');
      const orderType = index % 2 ? 'dine-in' : 'pre-booked';
      const recorded = index % 53 === 0 ? 'invalid-month' : tie;
      const body = food(tenant, 'Completed', { orderType, orderNumber: key, receivedAt: recorded });
      if (index % 31 === 0) delete body.receivedAt;
      return [key, body];
    });
    await commitRows(fixture.db, rows);
    const known = rows.filter((_, index) => index % 53 && index % 31);
    const unknown = rows.filter((_, index) => !(index % 53 && index % 31));
    const expected = [...known, ...unknown].map(([id]) => id);
    const endpoint = '/api/kitchen/' + tenant + '/history';
    let firstRanked;
    const begin = performance.now();
    const warm = await fixture.collect(endpoint, chef, null, page => {
      if (!firstRanked && page.orders.length) firstRanked = page;
    });
    const fullMillis = Math.round(performance.now() - begin);
    assert.deepEqual(warm.rows.map(row => row._id), expected);
    assert.equal(warm.reads, 4800);
    assert.ok(warm.queries < 210);
    assert.ok(firstRanked.nextCursor);

    // Another runtime instance, with the same application configuration and
    // Firestore, has no rank cache from the first instance.
    const cold = createKitchenReads({ db: fixture.db, security: fixture.security,
      resources: createResourcePolicy({ db: fixture.db }), project: projectKitchenOrder, secret: fixture.config.jwtSecret });
    const coldStart = performance.now();
    let cursor = firstRanked.nextCursor;
    let result;
    let queries = 0, reads = 0, requests = 0, maxBytes = 0;
    do {
      result = await cold.readPage('history', tenant, chef.principal, { cursor });
      assert.equal(result.snapshotAt, firstRanked.snapshotAt);
      assert.ok(++requests <= 40);
      queries += result.cost.queries;
      reads += result.cost.documentReads;
      maxBytes = Math.max(maxBytes, Buffer.byteLength(JSON.stringify(result)));
      cursor = result.nextCursor;
    } while (!result.orders.length && cursor);
    assert.deepEqual(result.orders.map(row => row._id), expected.slice(15, 30));
    assert.equal(reads, 2415);
    console.log(JSON.stringify({
      warm: { records: warm.rows.length, unknown: unknown.length, requests: warm.requests,
        documentReads: warm.reads, queries: warm.queries, maxBytes: warm.maxBytes, elapsedMilliseconds: fullMillis },
      cold: { visitedRecords: rows.length, returned: result.orders.length, requests,
        documentReads: reads, queries, maxBytes, elapsedMilliseconds: Math.round(performance.now() - coldStart) },
    }));
  } finally {
    await fixture.close();
  }
}

check().catch(error => { console.error(error); process.exitCode = 1; });