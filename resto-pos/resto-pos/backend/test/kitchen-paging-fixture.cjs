'use strict';

const assert = require('node:assert/strict');
const { randomUUID, randomBytes } = require('node:crypto');
const { loadRuntimeConfig, initializeDatabase } = require('../config/runtime');
const { createSecurity, digest } = require('../security');

async function setup() {
  const config = loadRuntimeConfig();
  const { db, close } = initializeDatabase(config);
  const security = createSecurity({ db, config });
  const application = require('../server').createApplication({ db, config });
  await new Promise(resolve => application.httpServer.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + application.httpServer.address().port;
  config.origins.splice(0, config.origins.length, base);
  const suffix = randomUUID();

  async function enroll(tenant, role, name, owner = null) {
    const profile = 'profile-' + randomUUID();
    const login = name + '-' + suffix + '@example.invalid';
    const password = randomBytes(24).toString('base64url');
    const admin = role === 'owner';
    await db.collection(admin ? 'admins' : 'staff').doc(profile).set({
      restaurantId: tenant, name, restaurantName: 'Paging Test', restaurantTimezone: 'UTC',
    });
    const identity = await security.provision({ login, password, restaurantId: tenant, role,
      [admin ? 'adminId' : 'staffId']: profile, reason: 'Disposable Kitchen paging verification' }, owner, admin);
    const selector = admin ? 'admin' : role === 'kitchen' ? 'kitchen' : 'staff-dashboard';
    const response = await fetch(base + '/api/auth/staff-login', {
      method: 'POST', headers: { Origin: base, 'Content-Type': 'application/json', 'X-Reztro-Client': selector },
      body: JSON.stringify({ login, password, restaurantId: tenant }),
    });
    assert.equal(response.status, 200, await response.clone().text());
    const cookie = response.headers.getSetCookie()[0].split(';')[0];
    const session = await response.json();
    return { login, password, identity,
      principal: await security.authenticate(cookie.split('=')[1], false, selector),
      ref: db.collection('authSessions').doc(digest(cookie.split('=')[1])),
      headers: { Origin: base, Cookie: cookie, 'X-Reztro-Client': selector,
        'X-Reztro-Binding': session.binding, 'X-Reztro-CSRF': session.csrfToken },
    };
  }

  async function get(path, user, status = 200) {
    const response = await fetch(base + path, { headers: user?.headers });
    const text = await response.text();
    assert.equal(response.status, status, text);
    if (status === 200 && path.includes('/api/kitchen/')) assert.equal(response.headers.get('cache-control'), 'no-store');
    return { body: JSON.parse(text), bytes: Buffer.byteLength(text) };
  }

  async function collect(path, user, first, onPage = () => {}) {
    const rows = [];
    const metrics = { requests: 0, reads: 0, queries: 0, maxBytes: 0 };
    let cursor;
    let snapshotAt;
    do {
      const page = first ?? await get(path + (cursor ? (path.includes('?') ? '&' : '?') + 'cursor=' + encodeURIComponent(cursor) : ''), user);
      first = null;
      assert.equal(page.body.complete, page.body.nextCursor === null);
      snapshotAt ??= page.body.snapshotAt;
      assert.equal(page.body.snapshotAt, snapshotAt);
      assert.equal(page.body.orders.length <= 15, true);
      cursor = page.body.nextCursor;
      rows.push(...page.body.orders);
      metrics.requests++;
      metrics.reads += page.body.cost.documentReads;
      metrics.queries += page.body.cost.queries;
      metrics.maxBytes = Math.max(metrics.maxBytes, page.bytes);
      assert.ok(metrics.requests < 250, 'paging must terminate for the test corpus');
      await onPage(page.body);
    } while (cursor);
    assert.equal(new Set(rows.map(row => row._id)).size, rows.length);
    return { rows, ...metrics };
  }

  return { db, base, security, enroll, get, collect, application, config,
    close: async () => { await application.close(); await close(); } };
}

const old = '2026-12-11T18:29:00.000Z';
const tie = '2026-12-12T09:01:00.000Z';
function food(restaurantId, status, fields = {}) {
  return { restaurantId, status, prepTime: 0, orderType: 'dine-in', items: [{ id: 'dish', name: 'Rice', quantity: 1 }],
    orderNumber: 'K-100', totalAmount: 30, customerPhone: '5550123', receivedAt: old, ...fields };
}
async function commitRows(db, rows) {
  for (let offset = 0; offset < rows.length; offset += 400) {
    const batch = db.batch();
    for (const [id, data] of rows.slice(offset, offset + 400)) batch.set(db.collection('orders').doc(id), data);
    await batch.commit();
  }
}

module.exports = { setup, food, commitRows, old, tie };
