'use strict';

module.exports = async function recover({ step, until, assert, base, browserCall, ownerPage, db, digest, pages, path, screenshotDir, onboardingTenant, Socket }) {
  const target = { 'staff-dashboard': pages['f1-staff-dashboard'], kitchen: pages['f1-kitchen'] };
  const route = '/api/staff-presence/' + onboardingTenant;
  const directory = ownerPage.locator('.sidebar-nav button').filter({ hasText: 'Staff Mng' });
  const row = ownerPage.getByRole('row').filter({ hasText: 'Pramila' });
  const original = {};
  const cookies = {};
  const serverSockets = {};
  let wave;
  let inject;
  const dual = ['staff-dashboard', 'kitchen'];
  const joined = Socket.prototype.join;
  const prototype = Object.getPrototypeOf(db.collection('authSessions').doc());
  const get = prototype.get;

  async function session(page) {
    const result = await browserCall(page, 'GET', '/api/auth/session');
    assert.equal(result.status, 200);
    const { binding, principal } = result.data;
    return { binding, staffId: principal.staffId, userId: principal.userId, restaurantId: principal.restaurantId,
      application: principal.application, expiresAt: principal.expiresAt };
  }

  async function presence() {
    const result = await browserCall(ownerPage, 'GET', route);
    assert.equal(result.status, 200);
    return result.data;
  }

  async function checkPresence(applications) {
    assert.deepEqual(await presence(), {
      status: 'verified', online: [{ staffId: original.kitchen.staffId, applications }],
    });
  }

  const picture = name => ownerPage.screenshot({ path: path.join(screenshotDir, name), animations: 'disabled' });

  function socketError(phase, data) {
    assert.equal(data.status, 503);
    assert.equal(data.code, 'SERVICE_UNAVAILABLE');
    phase.faultResponses++;
    phase.failedAt = Date.now();
  }

  function track(client, page) {
    return page.routeWebSocket(/\/socket\.io\//, async ws => {
      assert.equal(new URL(ws.url()).host, new URL(base).host);
      const phase = wave?.client === client ? wave : null;
      if (phase) {
        phase.opened++;
        if (phase.opened > 1) await phase.release.promise;
        if (phase.kind === 'handshake' && phase.opened === 1) inject = { phase, call: 'socket' };
        if (['auth-http', 'server-http'].includes(phase.kind) && phase.opened === 1) phase.httpReady = true;
      }
      const upstream = ws.connectToServer();
      ws.onMessage(packet => {
        if (phase?.kind === 'room' && !phase.faults && String(packet).startsWith('42["join_restaurant",')) {
          inject = { phase, call: 'socket' };
        }
        upstream.send(packet);
      });
      upstream.onMessage(packet => {
        const text = String(packet);
        const active = wave?.client === client ? wave : phase;
        if (active && text.startsWith('44')) socketError(active, JSON.parse(text.slice(2)).data);
        if (active && text.startsWith('42["join_error",')) socketError(active, JSON.parse(text.slice(2))[1]);
        if (active && text === '41') active.serverDisconnect = true;
        ws.send(packet);
      });
    });
  }

  Socket.prototype.join = function(room) {
    if (typeof room === 'string' && room.startsWith('staff:')) {
      for (const client of Object.keys(cookies)) {
        if (this.handshake.headers.cookie?.split(';').some(pair => pair.trim() === cookies[client].header)) {
          serverSockets[client] = this;
        }
      }
    }
    return joined.call(this, room);
  };

  prototype.get = async function(...args) {
    if (inject && this.path === cookies[inject.phase.client].path) {
      const stack = new Error().stack;
      const realtime = /security-realtime\.js:/.test(stack);
      if ((inject.call === 'socket' && realtime) ||
          (inject.call === 'monitor' && realtime && /monitor/.test(stack)) ||
          (inject.call === 'http' && /security-policy\.js:/.test(stack) && !realtime)) {
        const phase = inject.phase;
        inject = undefined;
        phase.faults++;
        throw new Error('One-shot synthetic authorization read failure');
      }
    }
    return get.apply(this,args);
  };

  try {
    for (const [client, page] of Object.entries(target)) {
      original[client] = await session(page);
      const name = client === 'kitchen' ? 'reztro_kitchen' : 'reztro_staff';
      const cookie = (await page.context().cookies()).find(item => item.name === name);
      assert.ok(cookie);
      cookies[client] = { header: name + '=' + cookie.value, path: 'authSessions/' + digest(cookie.value) };
      await track(client, page);
      await page.route('**/api/auth/session', async intercepted => {
        if (wave?.client !== client || !wave.httpReady) return intercepted.continue();
        const phase = wave;
        phase.httpReady = false;
        inject = { phase, call: 'http' };
        const response = await intercepted.fetch();
        assert.equal(response.status(), 503);
        const body = await response.json();
        socketError(phase,{ status: response.status(), code: body.code });
        await intercepted.fulfill({ response });
      });
    }
    assert.equal(original.kitchen.staffId, original['staff-dashboard'].staffId);
    assert.equal(original.kitchen.restaurantId, onboardingTenant);

    await ownerPage.locator('.sidebar-nav button').filter({ hasText: 'Staff Mng' }).click();
    await ownerPage.bringToFront();
    await row.getByText('Online — Staff & Kitchen', { exact: true }).waitFor({ timeout: 55000 });
    await checkPresence(dual);

    async function prove(client, kind) {
      const page = target[client];
      const phase = { client, kind, release: Promise.withResolvers(), faults: 0, faultResponses: 0, opened: 0 };
      wave = phase;
      try {
        if (kind === 'server-http') {
          assert.ok(serverSockets[client]?.connected);
          serverSockets[client].disconnect(true);
        } else if (kind === 'revalidation') {
          assert.ok(serverSockets[client]?.connected);
          inject = { phase, call: 'monitor' };
        } else {
          await page.reload();
        }
        await until(() => phase.faultResponses === 1, 'actual temporary ' + kind + ' response', 23000);
        assert.equal(phase.faults, 1);
        if (kind === 'server-http') assert.equal(phase.serverDisconnect, true);

        const other = dual.filter(app => app !== client);
        await until(async () => {
          const result = await presence();
          return result.status === 'verified' &&
            JSON.stringify(result.online[0]?.applications) === JSON.stringify(other);
        }, 'only the other authorized application is present during ' + kind);
        await checkPresence(other);
        assert.deepEqual(await session(page), original[client]);
        const accounts = await browserCall(ownerPage, 'GET', '/api/access/employees');
        assert.equal(accounts.status, 200);
        assert.equal(accounts.data.employees.find(employee => employee.id === original[client].staffId).account.active, true);

        phase.release.resolve();
        await until(async () => {
          const result = await presence();
          return result.status === 'verified' &&
            JSON.stringify(result.online[0]?.applications) === JSON.stringify(dual);
        }, 'automatic authorized room recovery', 17000);
        const recoveredIn = Date.now() - phase.failedAt;
        assert.ok(recoveredIn < 26000, 'authorized room recovery exceeded 26 seconds');
        assert.deepEqual(await session(page), original[client]);
        await ownerPage.bringToFront();
        await row.getByText('Online — Staff & Kitchen', { exact: true }).waitFor({ timeout: 13000 });
        assert.ok(Date.now() - phase.failedAt < 26000, 'eventual Admin presence exceeded 26 seconds');
        await checkPresence(dual);
        await picture(client + '-' + kind + '-recovered.png');
        console.log('Recovery verified for ' + client + ' ' + kind + ' in ' + recoveredIn + 'ms with unchanged binding, tenant and expiry.');
      } finally {
        inject = undefined;
        wave = undefined;
        phase.release.resolve();
      }
    }

    for (const [client, kind] of [
      ['kitchen', 'handshake'], ['staff-dashboard', 'handshake'], ['kitchen', 'auth-http'],
      ['kitchen', 'server-http'], ['staff-dashboard', 'room'], ['staff-dashboard', 'revalidation'],
    ]) {
      await step('Independent F3 guarded recovery ' + client + ' ' + kind, () => prove(client, kind));
    }
  } finally {
    inject = undefined;
    wave?.release.resolve();
    prototype.get = get;
    Socket.prototype.join = joined;
  }
};

