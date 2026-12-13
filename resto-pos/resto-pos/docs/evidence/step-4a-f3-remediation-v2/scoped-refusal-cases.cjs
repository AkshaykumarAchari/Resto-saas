'use strict';

module.exports = async function verifyScopedRefusals({
  step, until, assert, base, browserCall, ownerPage, db, pages, path, screenshotDir, onboardingTenant, scan, randomUUID,
}) {
  const kitchen = pages['f1-kitchen'];
  const staff = pages['f1-staff-dashboard'];
  const meal = 'Scoped refusal meal';
  const tenant = onboardingTenant;
  const tableNumber = 'Scoped refusal table';
  const tableId = randomUUID();
  const qrToken = randomUUID().replaceAll('-', '');
  const menuId = randomUUID();
  const sockets = {};
  const both = ['staff-dashboard', 'kitchen'];

  async function trace(page, key) {
    const trace = { connections: 0, clientDisconnects: 0, serverDisconnects: 0, events: [], acknowledgements: new Map(), sends: [] };
    await page.routeWebSocket(/\/socket\.io\//, ws => {
      assert.equal(new URL(ws.url()).host, new URL(base).host);
      trace.connections++;
      trace.upstream = ws.connectToServer();
      const upstream = trace.upstream;
      ws.onMessage(packet => {
        const value = String(packet);
        if (value === '41') trace.clientDisconnects++;
        if (value.startsWith('42')) trace.sends.push(value);
        upstream.send(packet);
      });
      upstream.onMessage(packet => {
        const value = String(packet);
        if (value === '41') trace.serverDisconnects++;
        if (value.startsWith('42[')) trace.events.push(JSON.parse(value.slice(2)));
        const ack = /^43(\d+)(\[.*)$/.exec(value);
        if (ack) trace.acknowledgements.set(Number(ack[1]), JSON.parse(ack[2])[0]);
        ws.send(packet);
      });
    });
    await page.reload();
    await until(() => trace.events.find(([name]) => name === 'joined_restaurant'), key + ' authorized room');
    sockets[key] = trace;
    return trace;
  }

  let callNumber = 40000;
  async function command(trace, name, payload, reason) {
    const id = ++callNumber;
    const upstream = trace.upstream;
    const countBefore = trace.events.filter(([event]) => event === 'join_error').length;
    upstream.send('42' + id + JSON.stringify([name, payload]));
    await until(() => trace.acknowledgements.has(id), name + ' server response');
    const reply = trace.acknowledgements.get(id);
    if (reason) {
      const refusals = () => trace.events.filter(([event]) => event === 'join_error');
      await until(() => refusals().length > countBefore, name + ' scoped refusal');
      const detail = refusals()[countBefore][1];
      assert.equal(reply.status, reason.status);
      if (reason.code) assert.equal(reply.code, reason.code);
      assert.equal(Object.hasOwn(reply, 'scope'), false);
      assert.deepEqual(detail, { ...reply, scope: reason.scope || 'operation' });
    }
    return reply;
  }

  async function livePresence() {
    const result = await browserCall(ownerPage, 'GET', '/api/staff-presence/' + tenant);
    assert.equal(result.status, 200);
    if (result.data.status === 'reconnecting') return [];
    assert.equal(result.data.status, 'verified');
    return result.data.online.find(employee => employee.staffId === originalStaffId)?.applications || [];
  }

  const original = await browserCall(kitchen, 'GET', '/api/auth/session');
  assert.equal(original.status, 200);
  const originalStaffId = original.data.principal.staffId;
  const identity = ({ data }) => [data.binding, data.principal.userId, data.principal.staffId,
    data.principal.restaurantId, data.principal.application, data.principal.expiresAt];
  let guest;
  let orderId;
  let before;

  await step('Independent F3 both employee apps and affected Admin and guest apps join with their existing authority', async () => {
    await db.collection('tables').doc(tableId).create({ restaurantId: tenant, tableName: tableNumber, area: 'Floor', qrToken });
    const category = randomUUID();
    await db.collection('categories').doc(category).create({ restaurantId: tenant, name: 'Synthetic meals', priority: 1 });
    await db.collection('menuItems').doc(menuId).create({ restaurantId: tenant, name: meal, category, price: '10', inStock: true, isVeg: true,
      imageUrl: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7' });
    guest = await scan('f3-v2-guest', qrToken);
    await Promise.all([
      trace(kitchen, 'kitchen'), trace(staff, 'staff'), trace(ownerPage, 'admin'), trace(guest.page, 'guest'),
    ]);
    await until(async () => JSON.stringify(await livePresence()) === JSON.stringify(both), 'combined presence established', 55000);
    const result = await browserCall(guest.page, 'POST', '/api/orders', {
      restaurantId: tenant, sessionId: guest.sessionId, tableNumber, commandId: randomUUID(),
      name: 'Synthetic Diner', phone: '0000000000', items: [{ id: menuId, quantity: 1 }],
    }, guest.sessionId);
    assert.equal(result.status, 201, JSON.stringify(result.data));
    orderId = result.data._id;
    before = (await db.collection('orders').doc(orderId).get()).data();
    await until(() => sockets.kitchen.events.some(([name, payload]) => name === 'new_order' && payload._id === orderId), 'first authorized new order');
  });

  await step('Independent F3 real refusals preserve joined Kitchen, Staff, Admin and Customer QR connections', async () => {
    const startingSockets = new Map(Object.values(sockets).map(trace => [trace, [trace.connections, trace.clientDisconnects, trace.serverDisconnects, trace.upstream]]));
    const payload = { restaurantId: tenant, orderId, itemName: meal };
    await command(sockets.kitchen, 'item_ready', payload, { status: 409, code: 'INVALID_PREPARATION_TRANSITION' });
    await command(sockets.kitchen, 'item_ready', { ...payload, orderId: randomUUID() }, { status: 403, code: 'FORBIDDEN' });
    await command(sockets.admin, 'item_ready', { ...payload, itemName: 'Unknown synthetic item' }, { status: 400, code: 'INVALID_INPUT' });
    await command(sockets.staff, 'item_ready', payload, { status: 403, code: 'APPLICATION_FORBIDDEN' });
    await command(sockets.guest, 'waiter_call', { restaurantId: tenant, sessionId: randomUUID(), tableNumber }, { status: 403, code: 'FORBIDDEN' });
    await command(sockets.admin, 'staff_confirm_payment', {
      orderIds: [orderId], sessionId: guest.sessionId, commandId: randomUUID(), holdId: randomUUID(),
      method: 'Cash', amount: 10, verifiedFullBill: true,
    }, { status: 409, code: 'CHECKOUT_CHANGED' });
    assert.deepEqual((await db.collection('orders').doc(orderId).get()).data(), before);
    assert.equal((await db.collection('payments').where('sessionId', '==', guest.sessionId).get()).size, 0);
    await new Promise(resolve => setTimeout(resolve, 3000));
    for (const [application, trace] of Object.entries(sockets)) {
      const [connections, clientClosed, serverClosed, upstream] = startingSockets.get(trace);
      assert.equal(trace.connections, connections, application + ' replacement handshakes');
      assert.equal(trace.clientDisconnects, clientClosed, application + ' client disconnects');
      assert.equal(trace.serverDisconnects, serverClosed, application + ' server disconnects');
      assert.equal(trace.upstream, upstream, application + ' original scoped transport');
      console.log(application + ' kept ' + connections + ' established socket(s) after the command refusals');
      assert.equal(trace.sends.filter(packet => /"item_ready"|"waiter_call"|"staff_confirm_payment"/.test(packet)).length, 0);
    }
    assert.deepEqual(await livePresence(), both);
    const session = await browserCall(kitchen, 'GET', '/api/auth/session');
    assert.equal(session.status, 200);
    assert.deepEqual(identity(session), identity(original));
    await ownerPage.locator('.sidebar-nav button').filter({ hasText: 'Staff Mng' }).click();
    await ownerPage.getByRole('row').filter({ hasText: 'Pramila' }).getByText('Online — Staff & Kitchen', { exact: true }).waitFor();
    await ownerPage.screenshot({ path: path.join(screenshotDir, 'combined-presence-after-scoped-refusals.png'), animations: 'disabled' });
  });

  await step('Independent F3 legitimate preparation and new authorized events continue on the same Kitchen socket', async () => {
    const { upstream } = sockets.kitchen;
    const started = await browserCall(kitchen, 'PATCH', '/api/orders/' + orderId + '/status', { status: 'In-Progress', prepTime: 12 });
    assert.equal(started.status, 200, JSON.stringify(started.data));
    const ready = await command(sockets.kitchen, 'item_ready', { restaurantId: tenant, orderId, itemName: meal });
    assert.equal(ready.changed, true);
    assert.equal(sockets.kitchen.upstream, upstream);
    assert.deepEqual((await db.collection('orders').doc(orderId).get()).data().readyItemNames, [meal]);
    for (const trace of [sockets.kitchen, sockets.guest]) {
      await until(() => trace.events.some(([name, body]) => name === 'item_ready' && body.orderId === orderId), 'authorized item event');
    }
    const second = await browserCall(guest.page, 'POST', '/api/orders', {
      restaurantId: tenant, sessionId: guest.sessionId, tableNumber, commandId: randomUUID(),
      name: 'Synthetic Diner', phone: '0000000000', items: [{ id: menuId, quantity: 1 }],
    }, guest.sessionId);
    assert.equal(second.status, 201, JSON.stringify(second.data));
    await until(() => sockets.kitchen.events.some(([name, payload]) => name === 'new_order' && payload._id === second.data._id), 'new authorized order after conflict');
    assert.equal(sockets.kitchen.upstream, upstream);
    assert.equal(sockets.kitchen.connections, 1);
    assert.deepEqual(await livePresence(), both);
  });

  await step('Independent F3 an unauthorized room request is definitive and creates no additional room membership', async () => {
    const trace = sockets.guest;
    const before = trace.events.filter(([name]) => name === 'joined_restaurant').length;
    const originalConnections = trace.connections;
    const originalDisconnects = trace.clientDisconnects;
    await command(trace, 'join_restaurant', { restaurantId: tenant, sessionId: randomUUID() }, { status: 403, scope: 'room' });
    await until(() => trace.clientDisconnects === originalDisconnects + 1, 'definitive room refusal closes only the rejected transport');
    assert.equal(trace.events.filter(([name]) => name === 'joined_restaurant').length, before);
    assert.equal(trace.connections, originalConnections);
    assert.deepEqual(await livePresence(), both);
  });
};

