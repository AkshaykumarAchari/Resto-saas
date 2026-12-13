'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { readFileSync, writeFileSync, createReadStream, existsSync, statSync, mkdirSync, mkdtempSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { performance } = require('node:perf_hooks');
const { chromium } = require('../../frontend/node_modules/playwright-core');
const { setup, food, commitRows, old, tie } = require('./kitchen-paging-fixture.cjs');

function serveKitchen(fixture, buildDir) {
  const server = fixture.application.httpServer;
  const handlers = server.listeners('request');
  server.removeAllListeners('request');
  server.on('request', (req, res) => {
    if (/^\/(api\/|socket\.io\/|health)/.test(req.url)) {
      for (const handler of handlers) handler.call(server, req, res);
      return;
    }
    const file = path.resolve(buildDir, '.' + new URL(req.url, fixture.base).pathname);
    if (!file.startsWith(buildDir + path.sep) || !existsSync(file) || !statSync(file).isFile()) {
      res.writeHead(404).end();
      return;
    }
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
    res.setHeader('Content-Type', types[path.extname(file)] ?? 'application/octet-stream');
    createReadStream(file).pipe(res);
  });
}

function compileKitchen(buildDir, base) {
  const root = path.resolve(__dirname, '../../frontend');
  const script = [
    'require(' + JSON.stringify(path.join(__dirname, 'network-guard.cjs')) + ');',
    'process.env.NODE_ENV = "production";',
    'const { build } = require("vite");',
    'const react = require("@vitejs/plugin-react");',
    'const opts = ' + JSON.stringify({
      root, configFile: false, envFile: false, envDir: false, logLevel: 'error',
      define: { 'import.meta.env.VITE_BACKEND_URL': JSON.stringify(base), 'import.meta.env.VITE_FRONTEND_URL': JSON.stringify(base) },
      build: { outDir: buildDir, emptyOutDir: true, rollupOptions: { input: { kitchen: path.join(root, 'kitchen.html') } } },
    }) + ';',
    'build({...opts, plugins:[react.default()]}).catch(error => { console.error(error); process.exitCode = 1; });',
  ].join('\n');
  const result = spawnSync(process.execPath, ['-e', script], { cwd: root, encoding: 'utf8', timeout: 90000 });
  assert.equal(result.status, 0, result.stderr || result.error?.message);
}

async function waitFor(fn, description) {
  for (let attempt = 0; attempt < 120; attempt++) {
    if (await fn()) return;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.fail('Timed out: ' + description);
}

test('real Chrome finds and clears Ready overflow, preserves KOT, and reconciles paged navigation', { timeout: 210000 }, async t => {
  const f = await setup();
  t.after(() => f.close());
  const tenant = 'browser-4b01-' + randomUUID();
  const owner = await f.enroll(tenant, 'owner', 'owner');
  const leftChef = await f.enroll(tenant, 'kitchen', 'first-chef', owner.principal);
  const rightChef = await f.enroll(tenant, 'kitchen', 'second-chef', owner.principal);
  const witness = path.join(process.env.REZTRO_KITCHEN_EVIDENCE, 'screenshots');
  mkdirSync(witness, { recursive: true });
  const buildDir = mkdtempSync(path.join(tmpdir(), 'reztro-kitchen-paging-build-'));
  compileKitchen(buildDir, f.base);
  assert.ok(readFileSync(path.join(buildDir, 'kitchen.html'), 'utf8').includes('/assets/'));
  serveKitchen(f, buildDir);
  const id = label => label + '-' + tenant;
  const ready = Array.from({length: 18}, (_, i) => {
    const number = String(i + 1).padStart(2,'0');
    return [id('r-' + number), food(tenant, 'Ready', {
      orderNumber: 'READY-' + number, readyItemNames: ['Rice'], tableNumber: 'T1',
      receivedAt: new Date(Date.parse(tie) - i * 60000).toISOString(),
      ...(i < 15 ? { kitchen: { readyAt: tie, clearedAt: null } } : {}),
    })];
  });
  const historical = Array.from({length: 160}, (_, i) => [id('a-' + String(i).padStart(3,'0')), food(tenant, 'Completed', {
    orderNumber: i === 159 ? 'LATEST-HISTORICAL' : 'ARCHIVE-' + i, tableNumber: 'T9',
    receivedAt: i === 159 ? new Date(Date.parse(tie) + 60000).toISOString() : old,
  })]);
  const known = [id('n-known'), food(tenant, 'New', { orderNumber: 'KNOWN-TIME', receivedAt: tie })];
  const missing = [id('n-missing'), food(tenant, 'New', { orderNumber: 'MISSING-TIME' })]; delete missing[1].receivedAt;
  const invalid = [id('n-invalid'), food(tenant, 'New', { orderNumber: 'INVALID-TIME', receivedAt: 'bad time' })];
  await commitRows(f.db, [...historical, ...ready, known, missing, invalid]);
  const browser = await chromium.launch({ channel: 'chrome', headless: true,
    args: ['--disable-background-networking', '--disable-component-update',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1'] });
  t.after(() => browser.close());
  const errors = [];
  const connections = new Map();
  async function signIn(employee) {
    const context = await browser.newContext({ viewport: {width: 1440, height: 960}, serviceWorkers: 'block', timezoneId: 'Asia/Kolkata' });
    await context.route('**/*', route => new URL(route.request().url()).origin === f.base ? route.continue() : route.abort());
    const page = await context.newPage();
    await context.routeWebSocket(/.*/, socket => {
      if (new URL(socket.url()).host !== new URL(f.base).host) return socket.close();
      connections.set(page, socket);
      socket.connectToServer();
    });
    page.setDefaultTimeout(14000);
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(f.base + '/kitchen.html');
    await page.getByLabel('Use a legacy Restaurant ID').check();
    await page.getByPlaceholder('Restaurant ID').fill(tenant);
    await page.getByRole('textbox', { name: 'Login' }).fill(employee.login);
    await page.getByLabel('Password').fill(employee.password);
    await page.getByRole('button', { name: 'Connect Kitchen Display' }).click();
    await page.getByRole('button', { name: 'CLEAR DISPLAY' }).first().waitFor();
    await page.getByText('Loading active orders. Counts are incomplete.').waitFor({ state: 'hidden' });
    return page;
  }
  const [left, right] = await Promise.all([signIn(leftChef), signIn(rightChef)]);
  const card = (page, number) => page.locator('.kds-card').filter({ hasText: number });
  const metrics = { chrome: browser.version() };
  async function step(label, check) {
    let reason;
    await t.test(label, async () => { try { await check(); } catch (error) { reason = error; throw error; } });
    if (reason) throw reason;
  }

  await step('fifteen-card preview, keyboard continuation and preserved Ready details', async () => {
    const clock = performance.now();
    assert.equal(await left.getByRole('button', { name: 'CLEAR DISPLAY' }).count(), 15);
    assert.equal(await card(left, 'READY-18').count(), 0);
    const next = left.getByRole('button', { name: 'Next Ready tickets' });
    await next.focus();
    await next.press('Enter');
    await card(left, 'READY-18').waitFor();
    metrics.readyContinuationMilliseconds = Math.round(performance.now() - clock);
    metrics.readyContinuationCards = await left.getByRole('button', { name: 'CLEAR DISPLAY' }).count();
    assert.equal(metrics.readyContinuationCards, 3);
    await left.screenshot({ path: path.join(witness, 'ready-overflow.png') });
    await card(left, 'READY-18').getByRole('button', { name: 'VIEW MORE' }).click();
    await left.locator('#print-area').waitFor();
    assert.equal(await left.getByRole('button', { name: 'Print Token' }).count(), 0);
    await left.locator('.kds-modal__close').click();
  });

  await step('two Kitchen displays clear the same overflow card without changing order or financial evidence', async () => {
    await right.getByRole('button', { name: 'Next Ready tickets' }).click();
    const orderRef = f.db.collection('orders').doc(ready.at(-1)[0]);
    const before = (await orderRef.get()).data();
    const paymentsBefore = (await f.db.collection('payments').where('restaurantId','==',tenant).get()).size;
    let seen = 0;
    let release;
    const barrier = new Promise(resolve => { release = resolve; });
    const command = '**/api/orders/' + orderRef.id + '/preparation';
    const delay = async route => {
      seen++;
      if (seen === 2) release();
      await barrier;
      await route.continue();
    };
    await left.route(command, delay);
    await right.route(command, delay);
    const replies = [left,right].map(page => page.waitForResponse(r => r.request().method() === 'POST' && r.url().endsWith('/api/orders/' + orderRef.id + '/preparation')));
    try {
      await Promise.all([left,right].map(page => card(page, 'READY-18').getByRole('button', { name: 'CLEAR DISPLAY' }).click()));
      assert.deepEqual((await Promise.all(replies)).map(response => response.status()), [200,200]);
    } finally {
      release();
      await left.unroute(command, delay);
      await right.unroute(command, delay);
    }
    await Promise.all([left,right].map(page => card(page, 'READY-18').waitFor({ state:'hidden' })));
    const after = (await orderRef.get()).data();
    assert.equal(after.kitchen.revision, 1);
    assert.ok(after.kitchen.clearedAt);
    const { kitchen: discarded, ...orderData } = after;
    assert.deepEqual(orderData, before);
    const effects = await f.db.collection('kitchenOutbox').where('restaurantId','==',tenant).where('orderId','==',orderRef.id).get();
    assert.equal(effects.size, 1);
    assert.equal(effects.docs[0].data().operation, 'clear');
    assert.equal((await f.db.collection('payments').where('restaurantId','==',tenant).get()).size, paymentsBefore);
  });

  await step('history search discloses loaded scope; stable pages survive reconnect and refresh', async () => {
    await left.getByRole('button', { name: 'History', exact:true }).click();
    const clock = performance.now();
    await left.getByText('LATEST-HISTORICAL', { exact:true }).waitFor();
    metrics.historyFirstPageMilliseconds = Math.round(performance.now() - clock);
    metrics.historyRenderedRows = await left.locator('.kitchen-table-row').count();
    assert.equal(metrics.historyRenderedRows, 15);
    const search = left.getByPlaceholder('Search order ID or table...');
    await search.fill('archive-140');
    await left.getByText('No matching orders in loaded pages.', {exact:true}).waitFor();
    await left.getByText('Search covers loaded pages only.', {exact:false}).waitFor();
    await search.fill('');
    const continuation = url => url.pathname.endsWith('/history') && url.searchParams.has('cursor');
    let observeRequest;
    const seen = new Promise(resolve => { observeRequest = resolve; });
    const hold = route => { observeRequest(route); };
    await left.route(continuation, hold);
    await left.getByRole('button', { name: 'Load more history' }).click();
    const request = await seen;
    const originalSocket = connections.get(left);
    assert.ok(originalSocket);
    await left.context().setOffline(true);
    await request.abort('internetdisconnected');
    await left.unroute(continuation, hold);
    await originalSocket.close({ code: 1001, reason: 'Synthetic connection interruption' });
    await left.getByText('History is unavailable.', { exact:false }).waitFor();
    await left.context().setOffline(false);
    await waitFor(() => connections.get(left) && connections.get(left) !== originalSocket, 'new Kitchen transport');
    await left.locator('[aria-label="Connected to server"]').waitFor();
    assert.equal(await left.getByText('Your changes may not have been saved', {exact:false}).count(), 0);
    const dismiss = left.getByRole('button', {name:'Dismiss message'});
    if (await dismiss.isVisible()) {
      t.diagnostic('Retained connection notice: ' + await left.getByRole('alert').innerText());
      await dismiss.click();
    }
    await left.getByRole('button', { name: 'Retry history page' }).click();
    await left.getByRole('button', { name: 'Next results' }).waitFor();
    await left.getByRole('button', { name: 'Next results' }).click();
    assert.equal(await left.locator('.kitchen-table-row').count(), 15);
    await left.screenshot({ path: path.join(witness, 'history-paged.png') });
    await left.reload();
    await left.getByRole('button', { name: 'History', exact:true }).click();
    await left.getByText('LATEST-HISTORICAL', { exact:true }).waitFor();
    assert.equal(await left.getByRole('button', { name: 'Previous results' }).count(), 0);
  });

  await step('missing and invalid received times stay Unknown on cards and KOT; valid time and print stay available', async () => {
    for (const label of ['MISSING-TIME','INVALID-TIME']) {
      await card(right,label).getByText('🕒 Unknown', { exact:true }).waitFor();
      await card(right,label).getByRole('button', { name: 'Print kitchen token' }).click();
      const header = right.locator('#print-area .kds-token__header-row');
      await header.getByText('Unknown', {exact:true}).waitFor();
      const print = right.getByRole('button', { name: 'Print Token' });
      assert.equal(await print.count(), 1);
      await right.evaluate(() => { window.print = () => { document.documentElement.dataset.testPrinted = 'true'; }; });
      await print.click();
      await waitFor(() => right.evaluate(() => document.documentElement.dataset.testPrinted === 'true'), 'window.print integration');
      await right.screenshot({ path: path.join(witness, 'unknown-received-time.png') });
      await right.locator('.kds-modal__close').click();
    }
    await card(right,'KNOWN-TIME').getByText(/🕒.*2:31/).waitFor();
    assert.equal((await f.db.collection('orders').doc(missing[0]).get()).data().receivedAt, undefined);
    assert.equal((await f.db.collection('orders').doc(invalid[0]).get()).data().receivedAt, 'bad time');
  });

  assert.deepEqual(errors, []);
  writeFileSync(path.join(process.env.REZTRO_KITCHEN_EVIDENCE, 'render-metrics.json'), JSON.stringify(metrics, null, 2) + '\n');
  t.diagnostic(JSON.stringify(metrics));
});