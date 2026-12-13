'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { loadRuntimeConfig, initializeDatabase } = require('../config/runtime');

test('local readiness fails specifically for an absent emulator and succeeds for the actual isolated emulator', async () => {
  const net = require('node:net'); const { checkLocalDatabase } = require('../config/runtime');
  const server = net.createServer(); await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port; await new Promise(resolve => server.close(resolve));
  await assert.rejects(checkLocalDatabase(loadRuntimeConfig(), { ...process.env, FIRESTORE_EMULATOR_HOST: `127.0.0.1:${port}` }), { code: 'ECONNREFUSED' });
  await checkLocalDatabase(loadRuntimeConfig());
});

test('real SDK uses disposable emulator for transaction/read/delete; app stays unstarted', { timeout: 20000 }, async () => {
  const runtime = initializeDatabase(loadRuntimeConfig());
  const ref = runtime.db.collection('p0_baseline_probe').doc(randomUUID());
  try {
    await runtime.db.runTransaction(async tx => {
      const previous = await tx.get(ref);
      assert.equal(previous.exists, false);
      tx.set(ref, { isolated: true, project: process.env.FIREBASE_PROJECT_ID });
    });
    assert.equal((await ref.get()).data().isolated, true);
    const app = require('../server').createApplication({ db: runtime.db, config: loadRuntimeConfig() });
    assert.equal(app.httpServer.listening, false);
    await app.close();
    await ref.delete();
    assert.equal((await ref.get()).exists, false);
  } finally {
    await runtime.close();
  }
});

test('both background database queries report an absent emulator and recover against real Firestore', async () => {
  const net = require('node:net'); const { checkLocalDatabase } = require('../config/runtime');
  const { createBackgroundTask } = require('../server');
  const config = loadRuntimeConfig(); const runtime = initializeDatabase(config);
  const listener = net.createServer(); await new Promise(resolve => listener.listen(0, '127.0.0.1', resolve));
  const port = listener.address().port; await new Promise(resolve => listener.close(resolve));
  let available = false, clock = 0; const messages = []; const completed = [];
  const workers = ['orderOutbox', 'tableSessions'].map(collection => createBackgroundTask({
    name: collection, interval: 5000, now: () => clock, log: message => messages.push(message),
    check: () => checkLocalDatabase(config, available ? process.env : { ...process.env, FIRESTORE_EMULATOR_HOST: `127.0.0.1:${port}` }),
    run: async () => {
      const query = collection === 'orderOutbox' ? runtime.db.collection(collection).where('sent', '==', false) :
        runtime.db.collection(collection).where('status', '==', 'active').where('lastOrderAt', '==', null);
      await query.get(); completed.push(collection);
    },
  }));
  try {
    await Promise.all(workers.map(worker => worker.run()));
    assert.equal(completed.length, 0); assert.equal(messages.filter(message => message.includes('ECONNREFUSED')).length, 2);
    available = true; clock = 5000;
    await Promise.all(workers.map(worker => worker.run()));
    assert.deepEqual(completed.sort(), ['orderOutbox', 'tableSessions']);
    assert.equal(messages.filter(message => message.includes('dependency recovered')).length, 2);
  } finally { await runtime.close(); }
});
