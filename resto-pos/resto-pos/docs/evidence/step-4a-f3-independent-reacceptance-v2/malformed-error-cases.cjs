'use strict';

module.exports = async function inspectMalformedError({
  step, until, assert, base, browserCall, ownerPage, db, pages, path, screenshotDir, onboardingTenant,
}) {
  const kitchen = pages['f1-kitchen'];
  const tenant = onboardingTenant;
  const initial = await browserCall(kitchen, 'GET', '/api/auth/session');
  assert.equal(initial.status, 200);
  const identity = ({ data }) => ({
    binding: data.binding, user: data.principal.userId, staff: data.principal.staffId,
    tenant: data.principal.restaurantId, app: data.principal.application, deadline: data.principal.expiresAt,
  });
  const hot = ['staff-dashboard', 'kitchen'];
  const unaffected = ['staff-dashboard'];
  const order = db.collection('orders').doc();
  const historical = { restaurantId: tenant, status: 'New', orderType: 'online', orderNumber: 'F3-SYNTHETIC-SHAPE',
    items: [{ name: 'Test kitchen meal', quantity: 1 }], receivedAt: new Date().toISOString() };
  await order.create(historical);
  const original = (await order.get()).updateTime;
  const pattern = /\/socket\.io\//;
  let current;
  async function presence() {
    const response = await browserCall(ownerPage, 'GET', '/api/staff-presence/' + tenant);
    assert.equal(response.status, 200);
    if (response.data.status === 'reconnecting') return null;
    assert.equal(response.data.status, 'verified');
    return response.data.online.find(row => row.staffId === identity(initial).staff)?.applications || [];
  }

  const variants = [
    ['missing scope', raw => { const { scope, ...legacy } = raw; return legacy; }],
    ['unknown scope', raw => ({ ...raw, scope: 'unclassified-test-response' })],
    ['operation scope with missing status', raw => { const { status, ...malformed } = raw; return malformed; }],
  ];
  await kitchen.routeWebSocket(pattern, ws => {
    assert.equal(new URL(ws.url()).host, new URL(base).host);
    const run = current;
    assert.ok(run);
    run.opens++;
    const upstream = ws.connectToServer();
    run.upstream = upstream;
    ws.onMessage(packet => {
      const text = String(packet);
      if (text === '41') run.clientDisconnects++;
      if (text.startsWith('42') && text.includes('"item_ready"')) run.replayed++;
      upstream.send(packet);
    });
    upstream.onMessage(packet => {
      const text = String(packet);
      if (text === '41') run.serverDisconnects++;
      if (text.startsWith('42["joined_restaurant",')) run.joined++;
      if (text.startsWith('42["join_error",') && !run.raw) {
        const [, detail] = JSON.parse(text.slice(2));
        if (detail.scope === 'operation' && detail.code === 'INVALID_INPUT') {
          run.raw = detail;
          run.delivered = run.transform(detail);
          ws.send('42' + JSON.stringify(['join_error', run.delivered]));
          return;
        }
      }
      ws.send(packet);
    });
  });

  for (const [label, transform] of variants) {
    await step('Independent F3 conservative fallback for ' + label, async () => {
      const run = { opens: 0, joined: 0, clientDisconnects: 0, serverDisconnects: 0, replayed: 0, transform };
      current = run;
      await kitchen.reload();
      await kitchen.getByRole('button', { name: 'Open staff profile' }).waitFor();
      await until(() => run.joined === 1, 'protected Kitchen room acknowledged');
      await until(async () => JSON.stringify(await presence()) === JSON.stringify(hot), 'both real connections verified', 55000);

      const synthetic = { restaurantId: tenant, orderId: order.id, itemName: 'Nonexistent test menu line' };
      run.upstream.send('42' + JSON.stringify(['item_ready', synthetic]));
      await until(() => !!run.delivered, 'server validation reply and reviewer framing fault');
      assert.equal(run.raw.status, 400);
      assert.equal(run.raw.scope, 'operation');
      assert.equal(run.raw.code, 'INVALID_INPUT');
      assert.equal(run.raw.ok, false);
      await new Promise(resolve => setTimeout(resolve, 3000));

      const after = await browserCall(kitchen, 'GET', '/api/auth/session');
      assert.equal(after.status, 200);
      assert.deepEqual(identity(after), identity(initial));
      const stored = await order.get();
      assert.ok(stored.updateTime.isEqual(original));
      assert.deepEqual(stored.data(), historical);
      assert.equal(run.serverDisconnects, 0);
      assert.equal(run.replayed, 0);
      assert.equal(run.opens, 1);
      assert.equal(run.joined, 1);
      const reportedPresence = await presence();
      console.log(JSON.stringify({ scenario: label, actualServerStatus: run.raw.status, actualServerScope: run.raw.scope,
        deliveredStatusPresent: Object.hasOwn(run.delivered, 'status'), deliveredScope: run.delivered.scope || null,
        clientDisconnects: run.clientDisconnects, serverDisconnects: run.serverDisconnects,
        handshakes: run.opens, joined: run.joined, verifiedApplications: reportedPresence,
        orderUnchanged: true, authenticatedSessionUnchanged: true, replayed: run.replayed }));
      if (run.clientDisconnects === 0) {
        assert.deepEqual(reportedPresence, hot);
        await ownerPage.locator('.sidebar-nav button').filter({ hasText: 'Staff Mng' }).click();
        await ownerPage.getByRole('row').filter({ hasText: 'Pramila' }).getByText('Online — Staff & Kitchen', { exact: true }).waitFor();
        await ownerPage.screenshot({ path: path.join(screenshotDir, 'malformed-error-kept-kitchen-online.png'), animations: 'disabled' });
      } else {
        await until(async () => JSON.stringify(await presence()) === JSON.stringify(unaffected), 'closed Kitchen connection leaves only unaffected Staff');
      }
      assert.equal(run.clientDisconnects, 1, 'an incomplete failure response is not a verified operation refusal');
    });
  }
};

