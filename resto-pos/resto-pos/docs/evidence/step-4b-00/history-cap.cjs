'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { createRequire } = require('node:module');
const backend = createRequire(path.resolve(__dirname, '../../../backend/package.json'));
backend('./scripts/emulator-child.cjs').stripDemoCliConfig(process.env);
backend('./test/network-guard.cjs');
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:28085');
assert.equal(process.env.FIREBASE_PROJECT_ID, 'demo-reztro-4b00-history');

const { initializeApp, deleteApp } = backend('firebase-admin/app');
const { getFirestore } = backend('firebase-admin/firestore');
const { historyDocuments } = backend('./order-history.js');
const { kitchenDisplay } = backend('./kitchen-preparation.js');
const app = initializeApp({ projectId: process.env.FIREBASE_PROJECT_ID });

async function checkHistory() {
  const db = getFirestore(app);
  const principal = { restaurantId: 'review-tenant', capabilities: ['order.read', 'kitchen.update'] };
  const order = db.collection('orders');
  const stamp = '2026-01-01T10:00:00.000Z';
  const food = {
    restaurantId: principal.restaurantId,
    receivedAt: stamp,
    items: [{ id: 'dish', name: 'Synthetic dish', quantity: 1 }],
  };
  const fixtures = {
    'z-unpaid-new': { ...food, status: 'New' },
    'z-unpaid-preparing': { ...food, status: 'In-Progress', kitchen: { startedAt: stamp } },
    'z-paid-preparing': {
      ...food, status: 'Paid', financialStatus: 'Paid', paymentId: 'synthetic-payment',
      paidAt: stamp, preparationStatus: 'In-Progress',
    },
    'z-ready-current': { ...food, status: 'Ready', kitchen: { readyAt: stamp, clearedAt: null } },
    'z-ready-historical': { ...food, status: 'Ready', readyItemNames: ['Synthetic dish'] },
    'z-cleared-current': { ...food, status: 'Ready', kitchen: { readyAt: stamp, clearedAt: stamp } },
    'z-other-tenant': { ...food, restaurantId: 'other-tenant', status: 'Ready', kitchen: { clearedAt: null } },
  };
  const batch = db.batch();
  for (let index = 0; index < 151; index++) {
    batch.set(order.doc('a-history-' + String(index).padStart(3, '0')), {
      restaurantId: principal.restaurantId, status: 'Completed', receivedAt: stamp,
    });
  }
  for (const [id, row] of Object.entries(fixtures)) batch.set(order.doc(id), row);
  await batch.commit();
  const result = await db.runTransaction(tx => historyDocuments(db, tx, principal, null, true), { readOnly: true });
  const returned = new Set(result.map(row => row.id));
  const observations = Object.fromEntries(Object.entries(fixtures).map(([id, row]) => [id, {
    activeProjection: kitchenDisplay({ _id: id, ...row }).active,
    inKitchenHistory: returned.has(id),
  }]));
  assert.equal(result.length, 153);
  assert.equal(returned.has('a-history-150'), false);
  assert.deepEqual(observations, {
    'z-unpaid-new': { activeProjection: true, inKitchenHistory: false },
    'z-unpaid-preparing': { activeProjection: true, inKitchenHistory: false },
    'z-paid-preparing': { activeProjection: true, inKitchenHistory: true },
    'z-ready-current': { activeProjection: true, inKitchenHistory: true },
    'z-ready-historical': { activeProjection: true, inKitchenHistory: false },
    'z-cleared-current': { activeProjection: false, inKitchenHistory: true },
    'z-other-tenant': { activeProjection: true, inKitchenHistory: false },
  });
  console.log(JSON.stringify({ returnedCount: result.length, lateTerminalHistoryReturned: false, observations }, null, 2));
}

checkHistory().finally(() => deleteApp(app)).catch(error => {
  console.error(error);
  process.exitCode = 1;
});