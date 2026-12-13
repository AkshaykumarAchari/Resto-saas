'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { readFileSync, writeFileSync, createReadStream, existsSync, statSync, mkdirSync, mkdtempSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { performance } = require('node:perf_hooks');
const { chromium } = require('../../../frontend/node_modules/playwright-core');
const { setup, food, commitRows, old, tie } = require('../../../backend/test/kitchen-paging-fixture.cjs');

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
  const root = path.resolve(__dirname, '../../../frontend');
  const script = [
    'require(' + JSON.stringify(path.join(__dirname, '../../../backend/test/network-guard.cjs')) + ');',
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


const { advanceHistory, withdrawHistory } = require('../../../backend/kitchen-history-migration.js');

test('real Chrome traverses indexed and legacy History and offers scoped overload retry', { timeout: 180000 }, async t => {
  const f = await setup();
  t.after(() => f.close());
  const tenant = 'browser-indexed-' + randomUUID();
  const owner = await f.enroll(tenant, 'owner', 'index-owner');
  const chef = await f.enroll(tenant, 'kitchen', 'index-chef', owner.principal);
  const buildDir = mkdtempSync(path.join(tmpdir(), 'reztro-kitchen-indexed-build-'));
  compileKitchen(buildDir, f.base);
  serveKitchen(f, buildDir);
  await commitRows(f.db, Array.from({ length: 21 }, (_, index) => [
    tenant + '-' + String(index).padStart(2, '0'),
    food(tenant, 'Completed', { orderNumber: index < 19 ? 'Indexed-' + index : 'Unknown-' + index,
      receivedAt: index < 19 ? tie : null }),
  ]));
  let progress;
  do { progress = await advanceHistory(f.db, tenant, 10); } while (progress.phase !== 'ready');

  const browser = await chromium.launch({ channel: 'chrome', headless: true,
    args: ['--disable-background-networking', '--disable-component-update',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1'] });
  t.after(() => browser.close());
  const context = await browser.newContext({ serviceWorkers: 'block', timezoneId: 'Asia/Kolkata' });
  await context.route('**/*', route => new URL(route.request().url()).origin === f.base ? route.continue() : route.abort());
  await context.routeWebSocket(/.*/, socket => {
    if (new URL(socket.url()).host !== new URL(f.base).host) return socket.close();
    socket.connectToServer();
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(14000);
  await page.goto(f.base + '/kitchen.html');
  await page.getByLabel('Use a legacy Restaurant ID').check();
  await page.getByPlaceholder('Restaurant ID').fill(tenant);
  await page.getByRole('textbox', { name: 'Login' }).fill(chef.login);
  await page.getByLabel('Password').fill(chef.password);
  await page.getByRole('button', { name: 'Connect Kitchen Display' }).click();

  const historyUrl = url => url.pathname.endsWith('/history');
  const view = page.getByRole('button', { name: 'History', exact: true });
  const first = page.waitForResponse(response => historyUrl(new URL(response.url())) && response.status() === 200);
  await view.click();
  const firstBody = await (await first).json();
  assert.equal(firstBody.historySource, 'indexed');
  assert.match(firstBody.nextCursor, /^k2\./);
  await page.getByText('Indexed-0', { exact: true }).waitFor();
  assert.equal(await page.locator('.kitchen-table-row').count(), 15);

  const continuation = url => historyUrl(url) && url.searchParams.has('cursor');
  let refusals = 0;
  const refuse = route => {
    refusals++;
    return route.fulfill({ status: 429, headers: { 'Retry-After': '1' },
      json: { ok: false, code: 'KITCHEN_HISTORY_BUSY', error: 'Synthetic History capacity response' } });
  };
  await page.route(continuation, refuse);
  await page.getByRole('button', { name: 'Load more history' }).click();
  await page.getByText('History is busy. You can retry this page.', { exact: false }).waitFor();
  assert.equal(refusals, 2, 'One automatic retry is allowed');
  assert.equal(await page.locator('.kitchen-table-row').count(), 15);
  assert.equal(await page.getByRole('button', { name: 'Connect Kitchen Display' }).count(), 0);
  await page.unroute(continuation, refuse);
  await page.getByRole('button', { name: 'Retry history page' }).click();
  await page.getByRole('button', { name: 'Next results' }).click();
  await page.getByText('Indexed-18', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Load more history' }).click();
  await page.getByText('Unknown-19', { exact: true }).waitFor();
  await page.getByText('All results for this view are loaded.', { exact: false }).waitFor();

  const witness = path.join(process.env.REZTRO_KITCHEN_EVIDENCE, 'screenshots');
  mkdirSync(witness, { recursive: true });
  await page.screenshot({ path: path.join(witness, 'indexed-unknown-segment.png') });
  await withdrawHistory(f.db, tenant);
  const compat = page.waitForResponse(response => historyUrl(new URL(response.url())) && response.status() === 200);
  await page.getByRole('button', { name: 'Refresh history' }).click();
  assert.equal((await (await compat).json()).historySource, 'compatibility');
  await page.getByText('Indexed-0', { exact: true }).waitFor();
  assert.deepEqual(errors, []);
});
