'use strict';
// Actual production-entry browser tests. No auth/API/socket mocks, cloud targets,
// persisted browser profile, or external browser network are permitted.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { randomUUID, randomBytes } = require('node:crypto');
const { loadRuntimeConfig, initializeDatabase } = require('../config/runtime');
const { createSecurity, digest } = require('../security');
const { chromium } = require('../../frontend/node_modules/playwright-core');

test('all five real frontend applications use secured HTTP, cookies and realtime with disposable Firestore', { timeout: 360000 }, async t => {
  const config = loadRuntimeConfig(); const runtime = initializeDatabase(config); const db = runtime.db;
  const security = createSecurity({ db, config });
  const buildDir = fs.mkdtempSync(path.join(os.tmpdir(), 'reztro-browser-build-'));
  const screenshotDir = fs.mkdtempSync(path.join(os.tmpdir(), 'reztro-browser-evidence-'));
  t.diagnostic(`Sanitized browser screenshots: ${screenshotDir}`);
  let application; let browser;
  const id = randomUUID(); const tenant = `browser-${id}`; const foreign = `foreign-${id}`;
  const password = randomBytes(24).toString('base64url');
  const accounts = {}; const pages = {}; const contexts = [];
  const apiResponses = []; const pageErrors = []; const requests = [];
  const expectedFailures = new Set();
  const socketRoutes = new Map(); const socketEvents = []; const handshakes = [];
  async function step(name, fn) {
    let failure;
    await t.test(name, async () => { try { await fn(); } catch (error) { failure = error; for (const [name, page] of Object.entries(pages)) if (!page.isClosed() && ['company', 'onboarding-owner', 'access-owner', 'access-kitchen', 'access-staff'].includes(name)) { await page.screenshot({ path: path.join(screenshotDir, `reztro-platform01b-failure-${name}.png`), fullPage: true, mask: [page.locator('input[type=password]'), page.getByLabel('Single-use activation link'), page.getByLabel('Private identity link')] }).catch(() => {}); } throw error; } });
    if (failure) throw failure; // Later workflows require the earlier durable fixtures.
  }
  async function until(fn, description, timeout = 12000) {
    const end = Date.now() + timeout;
    while (Date.now() < end) { if (await fn()) return; await new Promise(r => setTimeout(r, 100)); }
    assert.fail(`Timed out: ${description}`);
  }
  try {
    application = require('../server').createApplication({ db, config });
    // Serve the built frontend at the actual API origin, as the production reverse
    // proxy contract requires. Existing API/Socket.IO request handlers are intact.
    const handlers = application.httpServer.listeners('request');
    application.httpServer.removeAllListeners('request');
    application.httpServer.on('request', (req, res) => {
      if (/^\/(api\/|socket\.io\/|health)/.test(req.url)) { for (const handler of handlers) handler.call(application.httpServer, req, res); return; }
      const pathname = new URL(req.url, 'http://localhost').pathname;
      const file = path.resolve(buildDir, '.' + pathname);
      if (!file.startsWith(buildDir + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); res.end(); return; }
      res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' })[path.extname(file)] || 'application/octet-stream');
      fs.createReadStream(file).pipe(res);
    });
    await new Promise(resolve => application.httpServer.listen(0, '127.0.0.1', resolve));
    const base = `http://127.0.0.1:${application.httpServer.address().port}`;
    config.origins.splice(0, config.origins.length, base);
    // Build all five actual entries with env loading disabled. No developer .env.
    const root = path.resolve(__dirname, '../../frontend');
    // Vite/React select variants from NODE_ENV before module loading. Build in a
    // separate guarded process so backend tests remain NODE_ENV=test throughout.
    const buildScript = `
      require(${JSON.stringify(path.resolve(__dirname, 'network-guard.cjs'))});
      process.env.NODE_ENV = 'production';
      const { build } = require('vite');
      const react = require('@vitejs/plugin-react');
      build({ root: ${JSON.stringify(root)}, configFile: false, envFile: false, envDir: false,
        define: { 'import.meta.env.VITE_BACKEND_URL': ${JSON.stringify(JSON.stringify(base))}, 'import.meta.env.VITE_FRONTEND_URL': ${JSON.stringify(JSON.stringify(base))} },
        plugins: [react.default()], logLevel: 'error',
        build: { outDir: ${JSON.stringify(buildDir)}, emptyOutDir: true,
          rollupOptions: { input: Object.fromEntries(['menu','admin','kitchen','staff-dashboard','platform'].map(name => [name, require('node:path').join(${JSON.stringify(root)}, name + '.html')])) }
        }
      }).catch(error => { console.error(error.message); process.exitCode = 1; });`;
    const built = require('node:child_process').spawnSync(process.execPath, ['-e', buildScript], { cwd: root, env: Object.fromEntries(['PATH', 'HOME', 'TMPDIR', 'TEMP', 'SystemRoot', 'NODE_ENV', 'NODE_TEST_CONTEXT', 'REZTRO_ENV', 'FIREBASE_PROJECT_ID', 'FIRESTORE_EMULATOR_HOST'].filter(key => process.env[key]).map(key => [key, process.env[key]])), encoding: 'utf8', timeout: 90000 });
    assert.equal(built.status, 0, built.stderr || built.error?.message);
    let ownerPrincipal;
    for (const role of ['owner', 'waiter', 'kitchen', 'cashier']) {
      const profile = `${role}-${id}`; const login = `${role}-${id}@example.invalid`;
      await db.collection(role === 'owner' ? 'admins' : 'staff').doc(profile).set({ restaurantId: tenant, name: role, restaurantName: 'Synthetic Restaurant', restaurantTimezone: 'UTC', employeeId: profile });
      await security.provision({ login, password, restaurantId: tenant, role, [role === 'owner' ? 'adminId' : 'staffId']: profile, reason: 'Disposable browser verification' }, ownerPrincipal, role === 'owner');
      if (role === 'owner') {
        const response = await fetch(`${base}/api/auth/admin-login`, { method: 'POST',
          headers: { Origin: base, 'Content-Type': 'application/json', 'X-Reztro-Client': 'admin' }, body: JSON.stringify({ login, password }) });
        assert.equal(response.status, 200);
        const cookie = response.headers.getSetCookie()[0].split(';')[0];
        await response.json();
        ownerPrincipal = await security.authenticate(cookie.split('=')[1]);
      }
      accounts[role] = { login, profile };
    }
    const removedProfile = db.collection('staff').doc(`removed-${id}`);
    await removedProfile.set({ restaurantId: tenant, name: 'Disposable staff profile', role: 'Waiter', employeeId: removedProfile.id });
    const tableId = `table-${id}`; const qr = randomBytes(16).toString('hex'); const item = `meal-${id}`;
    await db.collection('areas').doc(`area-${id}`).set({ restaurantId: tenant, name: 'Floor' });
    await db.collection('tables').doc(tableId).set({ restaurantId: tenant, tableName: 'T1', area: 'Floor', areaId: `area-${id}`, capacity: 4, qrToken: qr });
    await db.collection('tables').doc(`legacy-${id}`).set({ restaurantId: tenant, tableName: 'Legacy', area: 'Floor', capacity: 2 });
    await db.collection('categories').doc(`category-${id}`).set({ restaurantId: tenant, name: 'Meals', priority: 1 });
    await db.collection('menuItems').doc(item).set({ restaurantId: tenant, name: 'Synthetic Meal', category: `category-${id}`, price: '₹10', inStock: true, isVeg: true, imageUrl: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7' });
    await db.collection('staffAssignments').doc(`assignment-${id}`).set({ restaurantId: tenant, staffId: accounts.waiter.profile, area: 'Floor', areaId: `area-${id}`, scopeType: 'table', tableDocId: tableId, tableId: 'T1', date: new Date().toISOString().slice(0, 10) });
    browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--disable-background-networking', '--disable-component-update', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1'] });
    t.diagnostic(`Browser: ${browser.version()}; isolated project ${config.projectId}; emulator ${process.env.FIRESTORE_EMULATOR_HOST}`);
    async function pageFor(name, shared) {
      const context = shared || await browser.newContext({ viewport: { width: 1365, height: 900 }, serviceWorkers: 'block' });
      if (!shared) {
        contexts.push(context);
        await context.route('**/*', route => new URL(route.request().url()).origin === base ? route.continue() : route.abort());
        await context.routeWebSocket(/.*/, ws => { if (new URL(ws.url()).host === new URL(base).host) { socketRoutes.set(name, ws); ws.connectToServer(); } else ws.close(); });
      }
      const page = await context.newPage(); page.setDefaultTimeout(10000);
      if (name === 'coexist') await page.setViewportSize({ width: 390, height: 844 });
      page.on('requestfailed', request => { if (request.url().startsWith(base)) console.log(`Browser request failed ${name}: ${new URL(request.url()).pathname}: ${request.failure()?.errorText}`); });
      page.on('websocket', socket => {
        socket.on('framereceived', frame => {
          const text = String(frame.payload);
          if (text.startsWith('42[')) { const [event, payload] = JSON.parse(text.slice(2)); socketEvents.push({ name, event, payload }); }
        });
        socket.on('framesent', frame => {
          const text = String(frame.payload);
          if (text.startsWith('40{')) handshakes.push({ name, auth: JSON.parse(text.slice(2)) });
        });
      });
      page.on('pageerror', error => { pageErrors.push(`${name}: ${error.message}`); console.log(`Browser exception: ${name}: ${error.message}`); });
      page.on('request', request => { if (request.url().startsWith(base + '/api/')) requests.push({ name, url: request.url(), method: request.method(), headers: request.headers() }); });
      page.on('response', async response => {
        if (response.url().startsWith(base) && response.status() >= 400) {
          const error = await response.json().catch(() => ({}));
          console.log(`Browser ${name}: ${new URL(response.url()).pathname.split('/').slice(0,4).join('/')} -> ${response.status()} ${error.code || ''}`);
        } if (response.url().startsWith(base + '/api/')) apiResponses.push({ name, url: response.url(), status: response.status() }); });
      page.on('dialog', dialog => dialog.type() === 'prompt' ? dialog.accept(dialog.message() === 'New table name' ? 'मेज़' : 'Synthetic QR rotation review') : dialog.accept()); pages[name] = page; return page;
    }
    async function signIn(page, role, entry) {
      const cookieName = entry === 'staff-dashboard' ? 'reztro_staff' : `reztro_${entry}`;
      const previous = (await page.context().cookies()).find(cookie => cookie.name === cookieName)?.value;
      await page.goto(`${base}/${entry}.html`);
      if (entry === 'admin') { await page.getByPlaceholder('Enter email').fill(accounts[role].login); await page.getByPlaceholder('Enter password').fill(password); await page.locator('.form-content').getByRole('button', { name: 'Sign In', exact: true }).click(); }
      else { await page.locator('input[autocomplete="username"]').fill(accounts[role].login); await page.locator('input[type="password"]').fill(password); await page.locator('button[type="submit"]').click(); }
      await until(async () => (await page.context().cookies()).some(cookie => cookie.name === cookieName && cookie.value !== previous), `${role} cookie`);
    }
    async function browserCall(page, method, route, body, sessionId) {
      return page.evaluate(async ({ method, route, body, sessionId }) => {
        const headers = { 'X-Reztro-Client': sessionId ? 'guest' : location.pathname.split('/').pop().replace(/\.html$/, ''), 'Content-Type': 'application/json',
          ...(sessionId ? { 'X-Reztro-Session': sessionId } : {}) };
        const auth = await fetch('/api/auth/session', { headers });
        if (auth.ok) headers['X-Reztro-CSRF'] = (await auth.json()).csrfToken;
        const response = await fetch(route, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
        return { status: response.status, data: await response.json() };
      }, { method, route, body, sessionId });
    }
    async function scan(name, token) {
      const page = await pageFor(name); await page.goto(`${base}/menu.html?t=${token}`);
      await page.getByPlaceholder('e.g. Akshay').fill('Lifecycle Diner');
      await page.getByPlaceholder('+91 555 123 4567').fill('0000000000');
      await page.getByRole('button', { name: 'Start ordering' }).click();
      await page.getByRole('button', { name: 'Start ordering' }).waitFor({ state: 'hidden' });
      await page.getByRole('button', { name: 'Add to cart', exact: true }).waitFor();
      const cookie = (await page.context().cookies()).find(c => c.name.startsWith('reztro_guest_'));
      return { page, sessionId: cookie.name.slice('reztro_guest_'.length) };
    }
    async function loseNextOrderResponse(page) {
      const attempts = [];
      await page.route('**/api/orders', async route => {
        if (route.request().method() !== 'POST') return route.continue();
        attempts.push(route.request().postDataJSON());
        if (attempts.length === 1) {
          const committed = await route.fetch();
          assert.equal(committed.status(), 201, 'real backend must commit before simulated response loss');
          await route.abort('failed');
        } else await route.continue();
      });
      return attempts;
    }
    await step('staff receipt title treats hostile table names as text, never executable HTML', async () => {
      // Execute the actual existing receipt builder against browser DOM; no copy
      // of its implementation and no mutation of financial fixtures.
      const ts = require('../../frontend/node_modules/typescript');
      const source = fs.readFileSync(path.join(root, 'src/pages/staff-dashboard/StaffApp.tsx'), 'utf8');
      const ast = ts.createSourceFile('StaffApp.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
      let builder;
      function visit(node) {
        if (ts.isVariableDeclaration(node) && node.name.getText(ast) === 'buildReceiptHtml') builder = node.initializer.getText(ast);
        ts.forEachChild(node, visit);
      }
      visit(ast); assert.ok(builder);
      const page = await pageFor('receipt-security');
      const result = await page.evaluate(async builder => {
        const selectedTable = 'T1</title><script>parent.__receiptInjected=true</script><title>';
        const receipt = document.createElement('div'); receipt.id = 'staff-printable-receipt';
        receipt.textContent = 'Synthetic receipt'; document.body.appendChild(receipt);
        const html = new Function('selectedTable', 'document', 'return (' + builder + ')();')(selectedTable, document);
        const frame = document.createElement('iframe');
        const loaded = new Promise(resolve => { frame.onload = resolve; });
        frame.srcdoc = html; document.body.appendChild(frame); await loaded;
        const result = { injected: window.__receiptInjected === true, title: frame.contentDocument.title, expected: 'Receipt - ' + selectedTable };
        frame.remove(); receipt.remove(); return result;
      }, builder);
      assert.equal(result.injected, false, 'table name executed a script in the same-origin receipt');
      assert.equal(result.title, result.expected);
      await page.close(); delete pages['receipt-security'];
    });
    await step('browser-stored identity cannot open admin; invalid credentials stay denied; admin login uses HttpOnly cookie', async () => {
      const page = await pageFor('admin');
      await page.addInitScript(() => { localStorage.setItem('restaurantId', 'forged'); localStorage.setItem('adminUser', JSON.stringify({ restaurantId: 'forged', role: 'owner' })); });
      await page.goto(`${base}/admin.html`); await page.getByPlaceholder('Enter email').fill(accounts.owner.login); await page.getByPlaceholder('Enter password').fill('invalid-disposable-password');
      await page.locator('.form-content').getByRole('button', { name: 'Sign In', exact: true }).click(); await page.getByText('Invalid credentials', { exact: true }).first().waitFor();
      assert.equal((await page.context().cookies()).some(c => c.name === 'reztro_admin'), false);
      await signIn(page, 'owner', 'admin'); await page.locator('.app-shell').waitFor();
      const cookie = (await page.context().cookies()).find(c => c.name === 'reztro_admin'); assert.equal(cookie.httpOnly, true); assert.equal(cookie.sameSite, 'Strict');
      assert.equal(await page.evaluate(() => document.cookie.includes('reztro_admin')), false);
      await until(() => apiResponses.some(r => r.name === 'admin' && r.url.endsWith(`/api/admin/profile/${tenant}`) && r.status === 200), 'admin profile snapshot');
    });
    await step('owner provisions individual access and the linked Kitchen and Staff dashboards show the authorized employee', async () => {
      const profile = db.collection('staff').doc();
      const name = 'Employee Access Fixture';
      const employeeId = 'EMP-4A-ACCESS';
      const ownPhone = '0000000000';
      const username = `${profile.id.toLowerCase()}@example.invalid`;
      const secret = randomBytes(24).toString('base64url');
      const rate = db.collection('authRateLimits').doc(digest('ip:127.0.0.1'));
      const savedRate = await rate.get();
      await profile.create({ restaurantId: tenant, name, employeeId, phone: ownPhone, isActive: true });
      try {
        await rate.delete();
        const admin = await pageFor('access-owner');
        await signIn(admin, 'owner', 'admin');
        await admin.getByRole('button', { name: 'Access Management', exact: true }).click();
        await admin.getByLabel('Search employees').fill(employeeId);
        const row = admin.getByRole('row', { name: new RegExp(name) });
        await row.getByText('Account not set up').waitFor();
        await row.getByRole('button', { name: /Set up account/ }).click();
        await admin.getByLabel('Username or email').fill(username);
        await admin.getByLabel('New employee password').fill(secret);
        await admin.getByLabel('Confirm employee password').fill(secret);
        await admin.getByLabel('Staff Dashboard role').selectOption('waiter');
        await admin.getByLabel('Kitchen Dashboard role').selectOption('kitchen');
        await admin.getByLabel('Reason for change', { exact: true }).fill('Synthetic initial department assignment');
        await admin.getByRole('button', { name: 'Create account', exact: true }).click();
        await row.getByText('Active', { exact: true }).waitFor();

        const kitchen = await pageFor('access-kitchen', admin.context());
        const staffEntry = await pageFor('access-staff', admin.context());
        for (const [page, label, submit] of [[kitchen, 'Kitchen sign-in link', 'Connect Kitchen Display'], [staffEntry, 'Staff sign-in link', 'Secure Login']]) {
          const href = await admin.getByRole('link', { name: label }).getAttribute('href');
          assert.equal(new URL(href).searchParams.get('restaurantId'), tenant);
          await page.goto(href);
          await page.getByText(`Restaurant ID ${tenant}`, { exact: true }).waitFor();
          if (page === kitchen) {
            assert.equal(await kitchen.getByRole('alert').count(), 0, 'Initial Kitchen entry is a normal sign-in state');
            await page.screenshot({ path: path.join(screenshotDir, 'reztro-4a-access-kitchen-sign-in.png'), fullPage: true });
            await page.getByLabel('Login', { exact: true }).fill(username);
            await page.getByLabel('Password', { exact: true }).fill('invalid-disposable-password');
            await page.getByRole('button', { name: submit }).click();
            await page.getByRole('alert').filter({ hasText: 'Invalid credentials' }).first().waitFor();
          }
          await page.getByLabel('Login', { exact: true }).fill(username);
          await page.getByLabel('Password', { exact: true }).fill(secret);
          await page.getByRole('button', { name: submit }).click();
        }
        await kitchen.getByRole('button', { name: 'Open staff profile' }).click();
        await kitchen.getByText(name, { exact: true }).waitFor();
        await kitchen.getByText(employeeId, { exact: true }).waitFor();
        await kitchen.getByText(ownPhone, { exact: true }).waitFor();
        const restaurantId = kitchen.locator('.kds-profile-drawer__row-value--mono').filter({ hasText: tenant });
        assert.equal(await restaurantId.textContent(), tenant);
        assert.equal(await restaurantId.evaluate(element => element.scrollWidth <= element.clientWidth), true, 'Kitchen profile shows the full restaurant ID');
        await kitchen.screenshot({ path: path.join(screenshotDir, 'reztro-4a-access-kitchen-profile.png'), fullPage: true, animations: 'disabled' });
        await staffEntry.getByTitle('View profile details').first().click();
        const staffProfile = staffEntry.locator('.billing-drawer.is-open').filter({ hasText: 'My Profile' });
        await staffProfile.getByText(employeeId, { exact: true }).waitFor();
        await staffProfile.getByText(ownPhone, { exact: true }).waitFor();
        await staffEntry.screenshot({ path: path.join(screenshotDir, 'reztro-4a-access-staff-profile.png'), fullPage: true, animations: 'disabled' });
        const staffSession = await browserCall(staffEntry, 'GET', '/api/auth/session');
        assert.equal(staffSession.data.principal.profile.name, name);
        assert.equal(staffSession.data.principal.role, 'waiter');

        await row.getByRole('checkbox').check();
        await admin.getByLabel('Role for selected employees').selectOption('');
        await admin.getByLabel('Reason for selected change').fill('Synthetic withdrawal of Kitchen access');
        await admin.getByRole('button', { name: 'Confirm changes to 1 employees' }).click();
        await row.getByText('Staff Dashboard (Waiter)', { exact: true }).waitFor();
        await kitchen.reload();
        await kitchen.getByRole('button', { name: 'Connect Kitchen Display' }).waitFor();
        await row.getByRole('button', { name: /Manage/ }).click();
        await admin.getByRole('button', { name: 'View access history' }).click();
        await admin.getByText(/Synthetic withdrawal of Kitchen access/).waitFor();
        await admin.screenshot({ path: path.join(screenshotDir, 'reztro-4a-access-admin-history.png'), fullPage: true });
        await admin.getByRole('button', { name: 'Cancel', exact: true }).click();
        await row.getByText('Staff Dashboard (Waiter)', { exact: true }).waitFor();
        await admin.screenshot({ path: path.join(screenshotDir, 'reztro-4a-access-admin-roster.png'), fullPage: true });
        assert.equal((await profile.get()).data().isActive, true);
      } finally {
        if (savedRate.exists) await rate.set(savedRate.data()); else await rate.delete();
      }
    });
    await step('bulk access reviews the exact filtered selection and reports an unacknowledged commit', async () => {
      const admin = pages['access-owner'];
      const api = '/api/access/employees/';
      const makeEmployee = async employeeId => {
        const ref = db.collection('staff').doc();
        const login = `${ref.id.toLowerCase()}@example.invalid`;
        const profile = { restaurantId: tenant, name: 'Bulk Review Fixture', employeeId, isActive: true };
        await ref.create(profile);
        const created = await browserCall(admin, 'POST', api + ref.id, { action: 'create', login, password,
          departments: { 'staff-dashboard': 'waiter' }, manageAccess: false, reason: 'Synthetic bulk review setup' });
        assert.equal(created.status, 200);
        const user = (await db.collection('authUsers').doc(digest(login)).get()).data();
        return { ref, profile, login, membership: db.collection('memberships').doc(user.membershipId) };
      };
      const first = await makeEmployee('EMP-BULK-ONE');
      const second = await makeEmployee('EMP-BULK-TWO');
      const firstInitial = (await first.membership.get()).data();
      const secondInitial = (await second.membership.get()).data();
      const search = admin.getByLabel('Search employees');
      const selection = admin.getByRole('list', { name: 'Complete selection' });
      const confirm = count => admin.getByRole('button', { name: `Confirm changes to ${count} employees`, exact: true });
      const posted = () => requests.filter(request => request.name === 'access-owner' && request.method === 'POST' &&
        [first, second].some(target => request.url === base + api + target.ref.id)).length;
      const originalPosts = posted();
      const choose = async (label, value) => admin.getByLabel(label).selectOption(value);
      async function selectBoth() {
        await search.fill('Bulk Review Fixture');
        for (const target of [first, second]) await admin.getByRole('checkbox', { name: `Select Bulk Review Fixture ${target.profile.employeeId}` }).check();
      }
      await admin.getByRole('button', { name: 'Refresh roster' }).click();
      await selectBoth();
      await choose('Role for selected employees', 'kitchen');
      const filterControls = admin.locator('.employee-access-filters');
      const departmentFilter = filterControls.locator('select').filter({ has: admin.locator('option[value=admin]') });
      await departmentFilter.selectOption('admin');
      await admin.getByText('2 selected · 2 hidden by filters', { exact: true }).waitFor();
      await departmentFilter.selectOption('');
      await choose('Account status', 'Inactive');
      await admin.getByText('2 selected · 2 hidden by filters', { exact: true }).waitFor();
      await choose('Account status', '');
      await search.fill(first.profile.employeeId);
      await admin.getByText('2 selected · 1 hidden by filters', { exact: true }).waitFor();
      for (const target of [first, second]) {
        await selection.getByText(target.login, { exact: false }).waitFor();
        await selection.getByText(target.profile.employeeId, { exact: false }).waitFor();
      }
      assert.equal(await selection.getByText('Grant', { exact: true }).count(), 2);
      await admin.getByLabel('Reason for selected change').fill('Synthetic reviewed grant');
      await admin.screenshot({ path: path.join(screenshotDir, 'reztro-4a-access-bulk-confirmation.png'), fullPage: true, animations: 'disabled' });
      await admin.getByRole('button', { name: 'Cancel selection', exact: true }).click();
      await selection.waitFor({ state: 'hidden' });
      assert.equal(posted(), originalPosts);
      assert.deepEqual((await first.membership.get()).data(), firstInitial);
      assert.deepEqual((await second.membership.get()).data(), secondInitial);

      await selectBoth();
      await search.fill(first.profile.employeeId);
      await selection.getByRole('button', { name: `Remove Bulk Review Fixture (${second.profile.employeeId}) from selection`, exact: true }).click();
      await selection.getByText(second.login, { exact: false }).waitFor({ state: 'hidden' });
      await choose('Department for selected employees', 'staff-dashboard');
      await choose('Role for selected employees', 'cashier');
      await selection.getByText('Reassign', { exact: true }).waitFor();
      await choose('Department for selected employees', 'kitchen');
      await choose('Role for selected employees', 'kitchen');
      await selection.getByText('Grant', { exact: true }).waitFor();
      await admin.getByLabel('Reason for selected change').fill('Synthetic selected employee only');
      await confirm(1).click();
      const outcomes = admin.getByRole('region', { name: 'Bulk update results' });
      await outcomes.getByText(first.login, { exact: false }).waitFor();
      await outcomes.getByText('Updated', { exact: true }).waitFor();
      assert.equal(posted(), originalPosts + 1);
      assert.deepEqual((await first.membership.get()).data().departmentGrants, { 'staff-dashboard': 'waiter', kitchen: 'kitchen' });
      assert.deepEqual((await second.membership.get()).data(), secondInitial);

      await selectBoth();
      await search.fill(first.profile.employeeId);
      await choose('Role for selected employees', '');
      await selection.getByText('Remove', { exact: true }).waitFor();
      await second.ref.update({ disabled: true });
      await admin.getByLabel('Reason for selected change').fill('Synthetic unavailable employee check');
      await confirm(2).click();
      await admin.getByText(/The selection changed on the server/).waitFor();
      assert.equal(await confirm(2).isDisabled(), true);
      assert.equal(posted(), originalPosts + 1);
      await selection.getByRole('button', { name: `Remove Bulk Review Fixture (${second.profile.employeeId}) from selection`, exact: true }).click();
      await second.ref.update({ disabled: false });

      const target = '**' + api + first.ref.id;
      let attempts = 0;
      await admin.route(target, async route => {
        if (route.request().method() !== 'POST') return route.continue();
        attempts++;
        const committed = await route.fetch();
        assert.equal(committed.status(), 200);
        await route.abort('failed');
      });
      try {
        await confirm(1).click();
        await outcomes.getByText('Unconfirmed', { exact: true }).waitFor();
        await admin.getByText('0 confirmed updates. 1 unconfirmed.', { exact: true }).waitFor();
        await outcomes.getByText(first.login, { exact: false }).waitFor();
        await admin.getByText(/Refresh the roster and review access history/).waitFor();
        assert.equal(attempts, 1);
        assert.equal(posted(), originalPosts + 2);
        assert.deepEqual((await first.membership.get()).data().departmentGrants, { 'staff-dashboard': 'waiter' });
        assert.deepEqual((await second.membership.get()).data(), secondInitial);
        assert.deepEqual((await first.ref.get()).data(), first.profile);
        assert.equal((await second.ref.get()).data().isActive, true);
        await admin.screenshot({ path: path.join(screenshotDir, 'reztro-4a-access-bulk-unconfirmed.png'), fullPage: true, animations: 'disabled' });
      } finally { await admin.unroute(target); }
    });
    await step('admin management sends credentialed CSRF mutations; deferred pages remain unavailable', async () => {
      const page = pages.admin;
      if (await page.locator('.mobile-menu-btn').isVisible()) await page.locator('.mobile-menu-btn').click();
      await page.locator('.sidebar-nav button').filter({ hasText: 'Tables & QR' }).click();
      await page.locator('.tm-table-card').filter({ hasText: 'T1' }).waitFor();
      const legacy = page.locator('.tm-table-card').filter({ hasText: 'Legacy' });
      assert.equal(await legacy.getByRole('button', { name: 'Regenerate QR first', exact: true }).isDisabled(), true);
      await legacy.getByRole('button', { name: 'Regenerate QR', exact: true }).click();
      await legacy.getByRole('button', { name: 'QR Code', exact: true }).waitFor();
      assert.ok(/^[a-f0-9]{32}$/.test((await db.collection('tables').doc(`legacy-${id}`).get()).data().qrToken));
      await page.getByPlaceholder('e.g. Main Dining, Patio').fill('Synthetic Patio');
      await page.getByRole('button', { name: 'Add', exact: true }).click();
      await until(async () => (await db.collection('areas').where('restaurantId', '==', tenant).where('name', '==', 'Synthetic Patio').get()).size === 1, 'admin area persisted');
      assert.ok(requests.some(r => r.name === 'admin' && r.method === 'POST' && r.url.endsWith(`/api/areas/${tenant}`) && /^[a-f0-9]{64}$/.test(r.headers['x-reztro-csrf'])));
      await page.getByPlaceholder('e.g. Table 1, Booth A').fill('Synthetic QR Table');
      await page.locator('.tm-card').filter({ hasText: 'Add New Table' }).getByRole('combobox').selectOption({ label: 'Synthetic Patio' });
      const created = page.waitForResponse(r => r.request().method() === 'POST' && r.url().endsWith(`/api/tables/${tenant}`));
      await page.getByRole('button', { name: 'Create Table', exact: true }).click();
      assert.equal((await created).status(), 201);
      await page.locator('.tm-table-card').filter({ hasText: 'Synthetic QR Table' }).getByRole('button', { name: 'QR Code', exact: true }).waitFor();
      const tables = await db.collection('tables').where('restaurantId', '==', tenant).where('tableName', '==', 'Synthetic QR Table').get();
      assert.equal(tables.size, 1);
      const unicodeName = 'मेज़';
      const tablePath = '/api/tables/' + tenant + '/' + tables.docs[0].id;
      const beforeRename = tables.docs[0].data();
      const renamed = page.waitForResponse(r => r.request().method() === 'PATCH' && r.url().endsWith(tablePath));
      await page.locator('.tm-table-card').filter({ hasText: 'Synthetic QR Table' }).getByRole('button', { name: 'Rename', exact: true }).click();
      assert.equal((await renamed).status(), 200);
      await page.locator('.tm-table-card').filter({ hasText: unicodeName }).getByRole('button', { name: 'QR Code', exact: true }).click();
      await page.locator('#qr-canvas-element').waitFor();
      await page.locator('.tm-modal-close').click();
      assert.deepEqual((await tables.docs[0].ref.get()).data(), { ...beforeRename, tableName: unicodeName });
      assert.equal(tables.docs[0].data().area, 'Synthetic Patio');
      assert.match(tables.docs[0].data().qrToken, /^[a-f0-9]{32}$/);
      if (await page.locator('.mobile-menu-btn').isVisible()) await page.locator('.mobile-menu-btn').click();
      await page.locator('.sidebar-nav button').filter({ hasText: 'Inventory' }).click();
      await page.getByText('This feature is currently unavailable. Existing records are preserved.').waitFor();
    });
    await step('owner creates, edits and deletes a daily assignment through the admin UI', async () => {
      const page = pages.admin;
      if (await page.locator('.mobile-menu-btn').isVisible()) await page.locator('.mobile-menu-btn').click();
      await page.locator('.sidebar-nav button').filter({ hasText: 'Staff Mng' }).click();
      await page.getByRole('button', { name: 'Daily Assignments' }).click();
      const form = page.locator('form.staff-form-row');
      const waiterPage = await pageFor('assignment-observer');
      await signIn(waiterPage, 'waiter', 'staff-dashboard');
      await waiterPage.locator('.card').filter({ hasText: 'T1' }).first().waitFor();
      const legacyCard = waiterPage.locator('.card').filter({ hasText: 'Legacy' });
      assert.equal(await legacyCard.count(), 0);
      const select = label => form.locator('.staff-input-group').filter({ hasText: label }).locator('select');
      await select('Select Staff').selectOption(accounts.waiter.profile);
      await select('Assign Area').selectOption({ label: 'Floor' });
      await select('Assign Table').selectOption(tableId);
      await form.locator('input[type=time]').fill('10:15');
      const createResponse = page.waitForResponse(r => r.request().method() === 'POST' && r.url().endsWith(`/api/staff-assignments/${tenant}`));
      await form.getByRole('button', { name: 'Assign Task', exact: true }).click();
      assert.equal((await createResponse).status(), 201);
      const matching = await db.collection('staffAssignments').where('restaurantId', '==', tenant)
        .where('staffId', '==', accounts.waiter.profile).where('time', '==', '10:15').get();
      assert.equal(matching.size, 1);
      const { id: assignmentId, ref } = matching.docs[0];
      assert.equal(matching.docs[0].data().tableDocId, tableId);
      assert.equal(matching.docs[0].data().scopeType, 'table');
      const row = time => page.getByRole('row').filter({ hasText: time });
      await row('10:15').getByTitle('Edit', { exact: true }).click();
      await select('Assign Table').selectOption(`legacy-${id}`);
      await form.locator('input[type=time]').fill('10:30');
      const assignmentResponse = method => page.waitForResponse(r => r.request().method() === method && r.url().endsWith(`/api/staff-assignments/${assignmentId}`));
      const updateResponse = assignmentResponse('PUT');
      await form.getByRole('button', { name: 'Update Task', exact: true }).click();
      assert.equal((await updateResponse).status(), 200);
      const edited = (await ref.get()).data();
      assert.equal(edited.time, '10:30');
      assert.equal(edited.tableDocId, `legacy-${id}`);
      await legacyCard.first().waitFor();
      assert.equal((await db.collection('tables').doc(edited.tableDocId).get()).data().areaId, `area-${id}`);
      await row('10:30').getByTitle('Edit', { exact: true }).click();
      await select('Assign Table').selectOption({ label: 'All Tables in Area' });
      const wideResponse = assignmentResponse('PUT');
      await form.getByRole('button', { name: 'Update Task', exact: true }).click();
      assert.equal((await wideResponse).status(), 200);
      const wide = (await ref.get()).data();
      assert.equal(wide.scopeType, 'area'); assert.equal(wide.areaId, `area-${id}`); assert.equal(wide.tableDocId, null);
      const deleteResponse = assignmentResponse('DELETE');
      await row('10:30').getByTitle('Delete', { exact: true }).click();
      assert.equal((await deleteResponse).status(), 200);
      await row('10:30').waitFor({ state: 'hidden' });
      assert.equal((await ref.get()).exists, false);
      await legacyCard.waitFor({ state: 'hidden' });
      const storage = await waiterPage.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }));
      assert.equal(storage.includes(password), false);
      assert.equal(/csrfToken|passwordHash|reztro_auth/.test(storage), false);
      await waiterPage.context().close();
      delete pages['assignment-observer'];
    });
    if (process.env.REZTRO_BROWSER_WORKFLOW === 'tables') {
      assert.deepEqual(pageErrors, []);
      return;
    }
    await step('owner removes a staff profile through the admin directory', async () => {
      const page = pages.admin;
      await page.getByRole('button', { name: 'Staff Directory', exact: true }).click();
      const row = page.getByRole('row').filter({ hasText: 'Disposable staff profile' });
      const deleted = page.waitForResponse(r => r.request().method() === 'DELETE' && r.url().endsWith(`/api/staff/${removedProfile.id}`));
      await row.getByTitle('Delete', { exact: true }).click();
      assert.equal((await deleted).status(), 200);
      await row.waitFor({ state: 'hidden' });
      assert.equal((await removedProfile.get()).exists, false);
      assert.equal((await db.collection('staff').doc(accounts.waiter.profile).get()).exists, true);
    });
    await step('owner creates and edits a staff profile through the admin directory', async () => {
      const page = pages.admin;
      const name = 'Browser staff onboarding';
      const field = label => page.locator('.staff-input-group').filter({ has: page.getByText(label, { exact: true }) }).locator('input');
      await field('Name').fill(name);
      await field('Phone').fill('9000000000');
      const created = page.waitForResponse(r => r.request().method() === 'POST' && r.url().endsWith(`/api/staff/${tenant}`));
      await page.getByRole('button', { name: 'Save Employee', exact: true }).click();
      assert.equal((await created).status(), 201);
      const matches = await db.collection('staff').where('restaurantId', '==', tenant).where('name', '==', name).get();
      assert.equal(matches.size, 1);
      const { ref } = matches.docs[0];
      const row = page.getByRole('row').filter({ hasText: name });
      await row.getByTitle('Edit', { exact: true }).click();
      const updatedName = 'Browser staff profile updated';
      await field('Name').fill(updatedName);
      const updated = page.waitForResponse(r => r.request().method() === 'PUT' && r.url().endsWith(`/api/staff/${ref.id}`));
      await page.getByRole('button', { name: 'Update Employee', exact: true }).click();
      assert.equal((await updated).status(), 200);
      await page.getByRole('row').filter({ hasText: updatedName }).waitFor();
      const profile = (await ref.get()).data();
      assert.equal(profile.name, updatedName);
      assert.equal(profile.phone, '9000000000');
      assert.equal(profile.restaurantId, tenant);
    });
    await step('owner manages categories and removes a menu item without affecting the remaining QR menu', async () => {
      const page = pages.admin;
      const disposable = db.collection('menuItems').doc(`disposable-menu-${id}`);
      await disposable.set({ restaurantId: tenant, category: `category-${id}`,
        name: 'Disposable menu item', inStock: true, isVeg: true, price: '₹2' });
      if (await page.locator('.mobile-menu-btn').isVisible()) await page.locator('.mobile-menu-btn').click();
      await page.locator('.sidebar-nav button').filter({ has: page.getByText('Menu', { exact: true }) }).click();
      const name = 'Browser audit category';
      const categoryResponse = (method, categoryId = '') => page.waitForResponse(r =>
        r.request().method() === method && r.url().endsWith(`/api/categories/${tenant}${categoryId ? '/' + categoryId : ''}`));
      await page.getByRole('button', { name: 'Add Category', exact: true }).click();
      await page.getByPlaceholder('e.g. Main Course').fill(name);
      await page.getByPlaceholder('e.g. 1', { exact: true }).fill('3');
      const created = categoryResponse('POST');
      await page.getByRole('button', { name: 'Save Category', exact: true }).click();
      assert.equal((await created).status(), 201);
      const matching = await db.collection('categories').where('restaurantId', '==', tenant).where('name', '==', name).get();
      assert.equal(matching.size, 1);
      const { ref } = matching.docs[0];
      const categoryChip = label => page.locator('.mm-category-chip').filter({ hasText: label });
      const editedName = 'Browser category updated';
      await categoryChip(name).hover();
      await categoryChip(name).locator('.mm-cat-actions button').first().click();
      await page.getByPlaceholder('e.g. Main Course').fill(editedName);
      const updated = categoryResponse('PUT', ref.id);
      await page.getByRole('button', { name: 'Save Category', exact: true }).click();
      assert.equal((await updated).status(), 200);
      assert.equal((await ref.get()).data().name, editedName);
      await categoryChip(editedName).hover();
      const deleted = categoryResponse('DELETE', ref.id);
      await categoryChip(editedName).locator('.mm-cat-actions button').last().click();
      assert.equal((await deleted).status(), 200);
      await categoryChip(editedName).waitFor({ state: 'hidden' });
      assert.equal((await ref.get()).exists, false);

      const card = page.locator('.mm-menu-card').filter({ hasText: 'Disposable menu item' });
      await card.hover();
      const removed = page.waitForResponse(r => r.request().method() === 'DELETE' && r.url().endsWith(`/api/menu/${tenant}/${disposable.id}`));
      await card.locator('.mm-card-actions button').last().click();
      assert.equal((await removed).status(), 200);
      await card.waitFor({ state: 'hidden' });
      assert.equal((await disposable.get()).exists, false);
      assert.equal((await db.collection('menuItems').doc(item).get()).data().category, `category-${id}`);
    });
    await step('staff and kitchen gates verify current server capabilities; both receive authenticated snapshots', async () => {
      await signIn(await pageFor('staff'), 'waiter', 'staff-dashboard');
      await pages.staff.locator('.card').filter({ hasText: 'T1' }).first().waitFor();
      await signIn(await pageFor('kitchen'), 'kitchen', 'kitchen');
      await pages.kitchen.getByRole('button', { name: 'Connect Kitchen Display' }).waitFor({ state: 'hidden' });
      const polling = await pages.kitchen.evaluate(async () => { const r = await fetch('/socket.io/?EIO=4&transport=polling'); return { status: r.status, error: await r.text() }; });
      assert.equal(polling.status, 403, 'same-origin polling lacks required Origin and must stay denied');
      console.log('Verified same-origin polling refusal: HTTP 403; secure clients must use browser WebSocket Origin.');
      await until(() => apiResponses.some(r => r.name === 'kitchen' && r.url.includes('/api/kitchen/') && r.url.includes('/active') && r.status === 200), 'kitchen snapshot');
    });
    await step('authenticated staff cannot open admin; guest and kitchen privileges cannot be inferred from browser hints', async () => {
      const denied = await pageFor('denied-admin', pages.staff.context());
      await denied.goto(`${base}/admin.html`);
      await denied.getByPlaceholder('Enter email').waitFor();
      assert.equal(await denied.locator('.admin-layout').count(), 0);
      await denied.close(); delete pages['denied-admin'];
      const status = await pages.kitchen.evaluate(async tenant => (await fetch(`/api/admin/profile/${tenant}`, { headers: { 'X-Reztro-Client': 'kitchen' } })).status, tenant);
      assert.equal(status, 403);
    });
    let sid;
    await step('opaque QR enrolls a guest; menu succeeds without optional disabled promotion reads', async () => {
      const page = await pageFor('guest');
      await page.goto(`${base}/menu.html?t=${qr}`);
      await page.getByPlaceholder('e.g. Akshay').fill('Synthetic Diner'); await page.getByPlaceholder('+91 555 123 4567').fill('1234567890');
      await until(async () => (await page.context().cookies()).some(c => c.name.startsWith('reztro_guest_')), 'guest capability');
      await page.getByRole('button', { name: 'Start ordering' }).click(); await page.getByRole('button', { name: 'Add to cart', exact: true }).waitFor();
      const cookie = (await page.context().cookies()).find(c => c.name.startsWith('reztro_guest_')); sid = cookie.name.slice('reztro_guest_'.length); assert.equal(cookie.httpOnly, true);
      assert.equal(requests.some(r => r.name === 'guest' && /\/api\/(banners|promos|loyalty)\//.test(r.url)), false);
      // Server protection remains intact even if someone manually invokes the endpoint.
      const denied = await page.evaluate(async sid => (await fetch('/api/promos/invalid', { headers: { 'X-Reztro-Client': 'guest', 'X-Reztro-Session': sid } })).status, sid); assert.equal(denied, 403);
      const activeTables = await page.evaluate(async ({ tenant, sid }) => (await fetch(`/api/tables/active/${tenant}`, { headers: { 'X-Reztro-Client': 'guest', 'X-Reztro-Session': sid } })).status, { tenant, sid });
      assert.equal(activeTables, 403);
    });
    await step('browser refresh restores the same sitting/capability without duplicating participants', async () => {
      const sitting = db.collection('tableSessions').doc(sid);
      await until(async () => (await sitting.get()).data().participants?.length === 1, 'participant registration committed');
      const before = (await sitting.get()).data();
      const cookie = (await pages.guest.context().cookies()).find(c => c.name === `reztro_guest_${sid}`).value;
      await pages.guest.reload();
      await pages.guest.getByRole('button', { name: 'Add to cart', exact: true }).waitFor();
      assert.equal((await pages.guest.context().cookies()).find(c => c.name === `reztro_guest_${sid}`).value, cookie);
      assert.deepEqual((await sitting.get()).data().participants, before.participants);
      assert.equal((await db.collection('tables').doc(tableId).get()).data().activeSessionId, sid);
    });
    await step('customer ordering persists an authorized sitting and notifies kitchen; assistance reaches assigned staff', async () => {
      const attempts = await loseNextOrderResponse(pages.guest);
      await pages.guest.getByRole('button', { name: 'Add to cart', exact: true }).click();
      await pages.guest.locator('.floating-cart-widget').click(); await pages.guest.getByRole('button', { name: 'Place Order', exact: true }).click();
      await until(async () => (await db.collection('orders').where('restaurantId', '==', tenant).get()).size === 1, 'durable guest order');
      await until(async () => await pages.guest.getByRole('button', { name: 'Place Order', exact: true }).isEnabled(), 'uncertain response released submit control');
      await pages.guest.reload();
      await pages.guest.locator('.floating-cart-widget').click();
      await pages.guest.getByRole('button', { name: 'Place Order', exact: true }).click();
      await until(() => attempts.length === 2, 'restored guest order retry');
      assert.equal(attempts[0].commandId, attempts[1].commandId);
      await until(() => apiResponses.some(r => r.name === 'guest' && r.url.endsWith('/api/orders') && r.status === 200), 'idempotent guest recovery response');
      assert.equal((await db.collection('orders').where('restaurantId', '==', tenant).get()).size, 1);
      await pages.kitchen.getByRole('button', { name: 'START COOKING', exact: true }).first().waitFor();
      await until(() => socketEvents.some(e => e.name === 'admin' && e.event === 'new_notification' && e.payload.type === 'new_order'), 'authorized admin notification');
      await pages.admin.locator('.notif-bell-btn').click();
      await pages.admin.locator('.notif-title').getByText('New order received', { exact: true }).waitFor();
      await pages.admin.getByRole('button', { name: 'Mark all as read', exact: true }).click();
      await until(async () => (await db.collection('notifications').where('restaurantId', '==', tenant).where('read', '==', false).get()).empty, 'notification read mutation');
      const notice = (await db.collection('notifications').where('restaurantId', '==', tenant).get()).docs[0];
      const reads = () => apiResponses.filter(r => r.name === 'admin' && r.url.includes('/api/notifications/') && r.url.includes('limit=30') && r.status === 200).length;
      const beforeReplay = reads();
      // Simulate delivery after a worker lease expired, including a stale unread payload.
      for (let replay = 0; replay < 2; replay++) application.io.to(`restaurant:${tenant}`).emit('new_notification', { id: notice.id, ...notice.data(), read: false });
      await until(() => reads() >= beforeReplay + 2, 'duplicate notification delivery refreshed durable unread count');
      await until(async () => await pages.admin.locator('.notif-badge').count() === 0, 'replay must not resurrect an unread badge');
      assert.equal(await pages.admin.locator('.notif-title').getByText('New order received', { exact: true }).count(), 1);
      await pages.admin.locator('.notif-bell-btn').click();
      await pages.guest.locator('.call-waiter-btn').click(); await pages.staff.getByText('Needs assistance!', { exact: true }).waitFor();
      assert.ok(apiResponses.some(r => r.name === 'guest' && r.url.endsWith(`/sessions/${sid}/bill`) && r.status === 200));
      const mutation = requests.find(r => r.name === 'guest' && r.method === 'POST' && r.url.endsWith('/api/orders'));
      assert.equal(mutation.headers['x-reztro-session'], sid); assert.match(mutation.headers['x-reztro-csrf'], /^[a-f0-9]{64}$/);
    });
    await step('kitchen status and item-ready commands deliver authorized customer/staff notifications', async () => {
      const kitchen = pages.kitchen;
      const ticket = (await db.collection('orders').where('restaurantId', '==', tenant).get()).docs[0];
      const kitchenPeer = await pageFor('kitchen-peer');
      await signIn(kitchenPeer, 'kitchen', 'kitchen');
      await kitchenPeer.getByRole('button', { name: 'START COOKING', exact: true }).first().waitFor();
      const floorFromKitchen = await pageFor('floor-from-kitchen', kitchenPeer.context());
      await floorFromKitchen.goto(`${base}/staff-dashboard.html`);
      await floorFromKitchen.getByRole('button', { name: 'Secure Login' }).waitFor();
      assert.equal((await browserCall(floorFromKitchen, 'GET', '/api/auth/session')).status, 401);
      await floorFromKitchen.close();
      delete pages['floor-from-kitchen'];
      await kitchen.locator('.kds-card').filter({ hasText: ticket.data().orderNumber })
        .getByRole('button', { name: 'Print kitchen token' }).click();
      const token = kitchen.locator('#print-area');
      assert.match(await token.innerText(), /Synthetic Meal/);
      assert.match(await token.locator('.kds-token__footer-label').innerText(), /total items/i);
      assert.equal(Number(await token.locator('.kds-token__footer-value').innerText()),
        ticket.data().items.reduce((total, item) => total + item.quantity, 0));
      await kitchen.evaluate(() => { window.print = () => document.body.setAttribute('data-printed-token', document.querySelector('#print-area')?.textContent || ''); });
      await kitchen.getByRole('button', { name: 'Print Token', exact: true }).click();
      assert.match(await kitchen.locator('body').getAttribute('data-printed-token'), /Synthetic Meal/);
      await kitchen.getByRole('button', { name: 'Close', exact: true }).last().click();

      let lostStart;
      const preparation = `**/api/orders/${ticket.id}/preparation`;
      await kitchen.route(preparation, async route => {
        if (route.request().method() !== 'POST') return route.fallback();
        const result = await route.fetch();
        assert.equal(result.status(), 200);
        lostStart = route.request().postDataJSON().commandId;
        await route.abort('failed');
      }, { times: 1 });
      await kitchen.getByRole('button', { name: 'START COOKING', exact: true }).first().click();
      const startedNotice = pages.guest.getByText('🔥 The chef has started cooking your order!', { exact: true });
      await startedNotice.waitFor({ state: 'attached' });
      if (!await startedNotice.isVisible()) await pages.guest.locator('#sideNotificationDock').click();
      await startedNotice.waitFor();
      await until(() => !!lostStart, 'lost response after durable kitchen start');
      await kitchen.reload();
      await until(() => apiResponses.some(r => r.name === 'kitchen' && r.url.endsWith(`/preparation/commands/${lostStart}`) && r.status === 200),
        'recover original kitchen action after reload');
      await kitchen.locator('.kds-card__checkbox').first().click();
      await until(async () => (await ticket.ref.get()).data().kitchen.progress[0].completedQuantity === 1,
        'the next kitchen action commits after the recovery refresh');
      await until(() => socketEvents.some(e => e.name === 'guest' && e.event === 'item_ready' && e.payload.itemName === 'Synthetic Meal'), 'authorized cooked-item delivery');
      const cookedNotice = pages.guest.getByText('🍳 Synthetic Meal is cooked!', { exact: true });
      await cookedNotice.waitFor({ state: 'attached' });
      // Existing customer status dock auto-collapses after five seconds. Read
      // the delivered notification through its normal reopen control when needed.
      if (!await cookedNotice.isVisible()) await pages.guest.locator('#sideNotificationDock').click();
      await cookedNotice.waitFor();
      await kitchen.getByRole('button', { name: 'MARK READY', exact: true }).first().click();
      await until(async () => (await db.collection('orders').where('restaurantId', '==', tenant).get()).docs[0].data().status === 'Ready', 'kitchen Ready persisted');
      await kitchenPeer.getByRole('button', { name: 'CLEAR DISPLAY', exact: true }).first().waitFor();
      await kitchen.getByRole('button', { name: /^view more$/i }).first().click();
      assert.equal(await kitchen.getByRole('button', { name: 'Print Token', exact: true }).count(), 0);
      await kitchen.getByRole('button', { name: 'Close', exact: true }).last().click();
      await kitchen.getByRole('button', { name: 'CLEAR DISPLAY', exact: true }).first().click();
      await kitchenPeer.getByRole('button', { name: 'CLEAR DISPLAY', exact: true }).first().waitFor({ state: 'hidden' });
      await until(() => socketEvents.some(e => e.name === 'guest' && e.event === 'order_updated' &&
        e.payload._id === ticket.id && e.payload.status === 'Ready'), 'clearing preserves authorized guest readiness');
      assert.equal(socketEvents.some(e => ['guest', 'staff'].includes(e.name) && e.event === 'kitchen_updated' && e.payload._id === ticket.id), false);
      await kitchenPeer.reload();
      await kitchenPeer.getByText('Connected', { exact: true }).waitFor();
      assert.equal(await kitchenPeer.getByRole('button', { name: 'CLEAR DISPLAY', exact: true }).count(), 0);
      await kitchenPeer.getByRole('button', { name: 'History', exact: true }).click();
      const historical = kitchenPeer.getByRole('row').filter({ hasText: ticket.data().orderNumber });
      await historical.getByText('Ready · Cleared', { exact: true }).waitFor();
      await historical.getByRole('button', { name: 'View', exact: true }).click();
      assert.equal(await kitchenPeer.getByRole('button', { name: 'Print Token', exact: true }).count(), 0);
      const cleared = (await ticket.ref.get()).data();
      assert.equal(cleared.status, 'Ready');
      assert.ok(cleared.kitchen.clearedAt);
      assert.equal((await db.collection('tableSessions').doc(cleared.sessionId).get()).data().status, 'active');
    });
    await step('kitchen cards and KOT details keep incomplete historical quantities unknown', async () => {
      const kitchen = pages.kitchen;
      const historical = db.collection('orders').doc();
      const orderNumber = 'Historical quantity review';
      const items = [{ title: 'Historical Soup' }, { name: 'Known Bread', quantity: 3 }];
      await historical.set({ restaurantId: tenant, tableNumber: 'Historical', orderNumber,
        orderType: 'dine-in', status: 'In-Progress', receivedAt: new Date().toISOString(), items });
      try {
        await kitchen.reload();
        const card = kitchen.locator('.kds-card').filter({ hasText: orderNumber });
        await card.getByText('Qty unknown', { exact: true }).waitFor();
        await card.getByText('3x', { exact: true }).waitFor();
        assert.equal(await card.getByRole('button', { name: 'MARK READY', exact: true }).isEnabled(), false);
        await card.getByRole('button', { name: 'Print kitchen token' }).click();
        const token = kitchen.locator('#print-area');
        const cells = token.locator('tbody .kds-token__item-qty-highlight');
        assert.deepEqual(await cells.allTextContents(), ['Unknown', '3']);
        assert.equal(await token.locator('.kds-token__footer-value').innerText(), 'Unknown');
        await kitchen.getByRole('button', { name: 'Close', exact: true }).last().click();
        assert.deepEqual((await historical.get()).data().items, items);
      } finally {
        await historical.delete();
      }
    });
    await step('historical order types remain visible and unclassified on the live Kitchen board', async () => {
      const kitchen = pages.kitchen;
      const receivedAt = new Date().toISOString();
      const fixtures = [
        ['Missing type', {}, 'UNKNOWN'],
        ['Null type', { orderType: null, status: 'Ready', readyItemNames: ['Historical Meal'] }, 'UNKNOWN'],
        ['Numeric type', { orderType: 7 }, 'UNKNOWN'],
        ['Object type', { orderType: { label: 'online' } }, 'UNKNOWN'],
        ['Unsupported type', { orderType: 'legacy' }, 'UNKNOWN'],
        ['Dine-in type', { orderType: 'dine-in', tableNumber: 'Historical table' }, 'DINE-IN'],
        ['Online type', { orderType: 'online' }, 'DELIVERY'],
        ['Pre-booked type', { orderType: 'pre-booked' }, 'PRE-BOOKED'],
        ['Explicit delivery type', { orderType: 'delivery' }, 'DELIVERY'],
        ['Explicit takeaway type', { orderType: 'takeaway' }, 'TAKEAWAY'],
        ['Explicit pickup type', { orderType: 'pickup' }, 'PICKUP'],
      ].map(([name, fields, badge]) => ({
        ref: db.collection('orders').doc(), badge,
        order: { restaurantId: tenant, orderNumber: `Historical order: ${name}`,
          status: 'In-Progress', receivedAt, items: [{ name: 'Historical Meal', quantity: 1 }], ...fields },
      }));
      try {
        const [missing, ...others] = fixtures;
        await missing.ref.set(missing.order);
        await kitchen.reload();
        await kitchen.locator('.kds-card').filter({ hasText: missing.order.orderNumber })
          .getByText('UNKNOWN', { exact: true }).waitFor();

        await Promise.all(others.map(({ ref, order }) => ref.set(order)));
        const history = await browserCall(kitchen, 'GET', `/api/orders/history/${tenant}?view=kitchen`);
        assert.equal(history.status, 200);
        for (const { ref, order } of fixtures) {
          const projected = history.data.orders.find(row => row._id === ref.id);
          assert.equal(projected?.kitchen.active, true);
          assert.equal(Object.hasOwn(projected, 'orderType'), Object.hasOwn(order, 'orderType'));
          assert.deepEqual(projected.orderType, order.orderType);
        }

        await kitchen.reload();
        for (const { order, badge } of fixtures) {
          const card = kitchen.locator('.kds-card').filter({ hasText: order.orderNumber });
          await card.getByText(badge, { exact: true }).waitFor();
          if (badge === 'UNKNOWN') {
            assert.equal(await card.locator('.kds-badge--other').innerText(), 'UNKNOWN');
            assert.equal(await card.locator('.kds-card__table').innerText(), 'Unknown');
          }
        }

        const rowFor = ({ order }) => kitchen.locator('.kitchen-table-row').filter({ hasText: order.orderNumber });
        const [dineIn, online, preBooked, ...otherTypes] = fixtures.filter(({ badge }) => badge !== 'UNKNOWN');
        const outsideTypeLists = [...fixtures.filter(({ badge }) => badge === 'UNKNOWN'), ...otherTypes];
        await kitchen.getByRole('button', { name: 'Dine-In', exact: true }).click();
        await rowFor(dineIn).waitFor();
        for (const fixture of [...outsideTypeLists, online, preBooked]) assert.equal(await rowFor(fixture).count(), 0);
        await kitchen.getByRole('button', { name: 'Online', exact: true }).click();
        await rowFor(online).waitFor();
        await rowFor(preBooked).waitFor();
        for (const fixture of [...outsideTypeLists, dineIn]) assert.equal(await rowFor(fixture).count(), 0);
        await kitchen.getByRole('button', { name: 'History', exact: true }).click();
        await rowFor(fixtures[1]).waitFor();
        for (const { ref, order } of fixtures) assert.deepEqual((await ref.get()).data(), order);
      } finally {
        await Promise.all(fixtures.map(({ ref }) => ref.delete()));
        await kitchen.reload();
      }
    });
    await step('assigned staff can order; unsafe drawer checkout remains explicitly unavailable', async () => {
      const attempts = await loseNextOrderResponse(pages.staff);
      await pages.staff.getByRole('button', { name: "OK, I'm on it", exact: true }).click();
      const rename = tableName => browserCall(pages.admin, 'PATCH', `/api/tables/${tenant}/${tableId}`, { tableName });
      assert.equal((await rename('Recovery B')).status, 200);
      await pages.staff.locator('.card').filter({ hasText: 'Recovery B' }).first().click();
      assert.equal(await pages.staff.getByRole('button', { name: /Checkout.*P0-05/ }).isDisabled(), true);
      await pages.staff.getByRole('button', { name: '+ Add Items', exact: true }).click();
      await pages.staff.locator('.modal').getByRole('button', { name: 'Add', exact: true }).first().click();
      await pages.staff.getByRole('button', { name: 'Send to Kitchen', exact: true }).first().click();
      await until(async () => (await db.collection('orders').where('restaurantId', '==', tenant).get()).size === 2, 'durable staff order');
      await until(async () => await pages.staff.getByRole('button', { name: 'Send to Kitchen', exact: true }).first().isEnabled(), 'uncertain staff submission released');
      assert.equal(attempts[0].tableNumber, 'Recovery B');
      assert.equal((await rename('Recovery C')).status, 200);
      await pages.staff.reload();
      await pages.staff.locator('.card').filter({ hasText: 'Recovery C' }).first().click();
      await pages.staff.getByRole('button', { name: '+ Add Items', exact: true }).click();
      await pages.staff.getByRole('button', { name: 'Send to Kitchen', exact: true }).first().click();
      await until(() => attempts.length === 2, 'restored staff order retry');
      assert.equal(attempts[1].tableNumber, 'Recovery C');
      assert.equal(attempts[0].commandId, attempts[1].commandId);
      await until(() => apiResponses.some(r => r.name === 'staff' && r.url.endsWith('/api/orders') && r.status === 200), 'idempotent staff recovery response');
      assert.equal((await db.collection('orders').where('restaurantId', '==', tenant).get()).size, 2);
      const staffOrders = (await db.collection('orders').where('restaurantId', '==', tenant).get()).docs.filter(d => d.data().createdBy?.kind === 'staff');
      assert.equal(staffOrders.length, 1); assert.equal(staffOrders[0].data().subtotalMinor, 1000);
      assert.equal((await db.collection('sessionCommands').where('orderId', '==', staffOrders[0].id).get()).size, 1);
      assert.equal((await rename('T1')).status, 200); // Restore shared fixture label for later browser cases.
      await pages.kitchen.getByRole('button', { name: 'START COOKING', exact: true }).first().waitFor();
    });
    await step('network reconnect verifies auth, rejoins and refreshes the authoritative snapshot', async () => {
      const before = requests.filter(r => r.name === 'kitchen' && r.url.endsWith('/api/auth/session')).length;
      const snapshots = apiResponses.filter(r => r.name === 'kitchen' && r.url.includes('/api/kitchen/') && r.url.includes('/active')).length;
      await pages.kitchen.context().setOffline(true);
      const joins = socketEvents.filter(e => e.name === 'kitchen' && e.event === 'joined_restaurant').length;
      socketRoutes.get('kitchen').close({ code: 1001, reason: 'Synthetic transport interruption' });
      await pages.kitchen.context().setOffline(false);
      await until(() => requests.filter(r => r.name === 'kitchen' && r.url.endsWith('/api/auth/session')).length > before, 'fresh reconnect authentication');
      await until(() => apiResponses.filter(r => r.name === 'kitchen' && r.url.includes('/api/kitchen/') && r.url.includes('/active')).length > snapshots, 'reconnect snapshot');
      application.io.to(`restaurant:${tenant}`).emit('menu_updated');
      // A current authorized connection must exist for each role after reconnect.
      await until(() => socketEvents.filter(e => e.name === 'kitchen' && e.event === 'joined_restaurant').length > joins, 'kitchen socket rejoined');

    });
    await step('guest/staff cookies coexist and guest logout does not revoke staff authority', async () => {
      const page = await pageFor('coexist', pages.admin.context());
      await page.goto(`${base}/menu.html?t=${qr}`); await page.getByPlaceholder('e.g. Akshay').fill('Second Diner'); await page.getByPlaceholder('+91 555 123 4567').fill('9876543210');
      await until(async () => (await page.context().cookies()).some(c => c.name === `reztro_guest_${sid}`), 'coexisting guest cookie');
      await page.getByRole('button', { name: 'Start ordering' }).click();
      await page.locator('.bottom-nav .nav-item:last-child').click();
      await page.getByRole('button', { name: 'Log Out', exact: true }).click(); await page.getByRole('heading', { name: 'Session Ended' }).waitFor();
      const cookies = await page.context().cookies(); assert.ok(cookies.some(c => c.name === 'reztro_admin')); const guestCookie = cookies.find(c => c.name === `reztro_guest_${sid}`);
      assert.ok((await db.collection('guestCapabilities').doc(digest(guestCookie.value)).get()).data().revokedAt);
      await pages.admin.reload(); await pages.admin.locator('.app-shell').waitFor();
    });
    await step('guest UPI uses the cashier-verified amount and rechecks cancelled checkout before launch', async () => {
      await db.collection('billingConfig').doc(tenant).set({ header: { upiId: 'browser-fixture@local', storeName: 'Synthetic Restaurant' } }, { merge: true });
      await signIn(await pageFor('cashier'), 'cashier', 'staff-dashboard');
      await until(() => socketEvents.some(e => e.name === 'cashier' && e.event === 'joined_restaurant' && e.payload.room.includes(':cashier:')), 'cashier realtime');
      const guest = pages.guest, cashier = pages.cashier;
      await guest.getByText('Estimated total', { exact: true }).waitFor();
      assert.equal((await guest.getByText('Estimated total', { exact: true }).locator('..').innerText()).includes('74.63'), false);
      await guest.getByRole('button', { name: 'Pay Now', exact: true }).click();
      const upi = guest.locator('.pm-method-card').filter({ hasText: 'GPay' });
      await upi.click();
      await guest.getByText('Contact staff to confirm your payment amount, then try UPI again.').waitFor();
      assert.equal(await guest.getByRole('button', { name: 'Open UPI app' }).count(), 0);
      assert.equal(await guest.getByTitle('Restaurant UPI payment QR').count(), 0);
      await cashier.locator('.card').filter({ hasText: 'T1' }).first().click();
      await cashier.getByRole('button', { name: 'Proceed to Checkout' }).click();
      await cashier.getByLabel('Verified payment method').selectOption('UPI');
      await cashier.getByLabel('Verified full amount').fill('74.63');
      await cashier.getByRole('checkbox', { name: /full amount against the external bill/ }).check();
      await cashier.getByRole('button', { name: 'Publish verified UPI amount' }).click();
      await cashier.getByText('The verified UPI amount is available to the guest during this checkout.').waitFor();
      await upi.click();
      await guest.locator('.pm-amount-badge').getByText(/74\.63/).waitFor();
      const lookup = await browserCall(guest, 'GET', `/api/sessions/${sid}/upi?amount=0.01`, undefined, sid);
      assert.equal(lookup.status, 200);
      assert.equal(new URL(lookup.data.payment.url).searchParams.get('am'), '74.63');
      assert.equal(new URL(lookup.data.payment.qr).searchParams.has('am'), false);
      assert.equal((await db.collection('tableSessions').doc(sid).get()).data().paymentId, undefined);
      await guest.getByRole('button', { name: 'Back', exact: true }).click();
      await upi.click();
      await guest.locator('.pm-amount-badge').getByText(/74\.63/).waitFor();
      await cashier.getByRole('button', { name: 'Cancel', exact: true }).click();
      await until(async () => (await db.collection('tableSessions').doc(sid).get()).data().checkoutHold === null, 'cancelled UPI checkout');
      await cashier.locator('.billing-drawer.is-open .btn-close').click();
      await guest.getByRole('button', { name: 'Open UPI app' }).click();
      await guest.getByText('Contact staff to confirm your payment amount, then try UPI again.').waitFor();
      assert.equal(await guest.getByTitle('Restaurant UPI payment QR').count(), 0);
      assert.equal((await db.collection('tableSessions').doc(sid).get()).data().status, 'active');
    });
    await step('cashier receives existing payment request; customer receives terminal receipt without post-close bill fetch', async () => {
      await pages.guest.getByRole('button', { name: /Cash.*notify staff/ }).click();
      await pages.guest.getByRole('button', { name: /I've Paid Cash/ }).click();
      await pages.cashier.getByRole('button', { name: "OK, I'm on it", exact: true }).click();
      const dashboardReads = apiResponses.filter(r => r.name === 'admin' && r.url.includes('/dashboard-stats/') && r.status === 200).length;
      await pages.cashier.getByRole('button', { name: /Confirm Payment/ }).click();
      await pages.cashier.getByLabel('Verified payment method').selectOption('Cash');
      await pages.cashier.getByLabel('Verified full amount').fill('42.75');
      await pages.cashier.getByRole('checkbox', { name: /verified the entire bill/ }).check();
      await pages.cashier.getByRole('button', { name: 'Record verified full payment' }).click();
      await until(() => socketEvents.some(e => e.name === 'admin' && e.event === 'analytics_update'), 'authorized admin analytics event');
      await until(() => apiResponses.filter(r => r.name === 'admin' && r.url.includes('/dashboard-stats/') && r.status === 200).length > dashboardReads, 'admin dashboard refresh');
      await pages.guest.getByRole('heading', { name: 'Payment Successful!' }).waitFor();
      assert.equal((await db.collection('tableSessions').doc(sid).get()).data().status, 'closed');
      assert.equal(apiResponses.some(r => r.name === 'guest' && r.url.endsWith(`/sessions/${sid}/bill`) && r.status === 401), false);
      assert.equal(await pages.guest.locator('#pm-printable-receipt').getByText('Synthetic Meal', { exact: true }).count(), 1);
      assert.equal(await pages.guest.locator('#pm-printable-receipt').getByText(/42\.75/).count(), 1);
      const paidOrders = await db.collection('orders').where('restaurantId', '==', tenant).where('sessionId', '==', sid).get();
      const unfinished = paidOrders.docs.find(doc => doc.data().preparationStatus === 'New');
      assert.ok(unfinished, 'an accepted unfinished order remains after advance payment');
      assert.equal(unfinished.data().status, 'Paid');
      await pages.kitchen.reload();
      await pages.kitchen.getByText(unfinished.data().orderNumber, { exact: true }).first().waitFor();
      await pages.guest.locator('.pm-close-btn').click(); await pages.guest.getByRole('heading', { name: 'Session Ended' }).waitFor();
    });
    await step('guest reconnect and reload recover a committed payment without reopening the sitting', async () => {
      const name = 'receipt-offline';
      const { page, sessionId } = await scan(name, qr);
      const accepted = await browserCall(page, 'POST', '/api/orders', { restaurantId: tenant, sessionId, tableNumber: 'T1',
        commandId: randomUUID(), items: [{ id: item, quantity: 1 }] }, sessionId);
      assert.equal(accepted.status, 201);
      await until(() => socketRoutes.has(name), 'guest receipt socket established');
      const joinCount = requests.filter(r => r.name === name && r.url.endsWith('/api/sessions/join')).length;
      await page.context().setOffline(true);
      await socketRoutes.get(name).close();
      const paid = await browserCall(pages.admin, 'POST', `/api/payments/${tenant}`, {
        commandId: randomUUID(), sessionId, orderIds: [accepted.data._id], method: 'Cash', amount: 19.25, verifiedFullBill: true,
      });
      assert.equal(paid.status, 200);
      assert.equal(socketEvents.some(event => event.name === name && event.event === 'payment_confirmed'), false);
      let firstReceiptBlocked = false;
      const releaseReceipt = Promise.withResolvers();
      await page.route(`**/api/sessions/${sessionId}/receipt*`, async route => {
        if (!firstReceiptBlocked) {
          firstReceiptBlocked = true;
          await releaseReceipt.promise;
        }
        await route.continue();
      });
      try {
        await page.context().setOffline(false);
        await until(() => firstReceiptBlocked, 'initial reconnect receipt read held');
        await until(() => apiResponses.some(r => r.name === name && r.status === 401 && r.url.endsWith('/api/auth/session')),
          'closed guest session rejects realtime reauthentication');
        await page.getByRole('heading', { name: 'Payment Successful!' }).waitFor();
      } finally { releaseReceipt.resolve(); }
      assert.match(await page.getByText(/Staff confirmed payment on/).innerText(), /Staff confirmed payment on/);
      await page.reload();
      await page.getByRole('heading', { name: 'Payment Successful!' }).waitFor();
      assert.equal(await page.getByRole('button', { name: 'Place Order', exact: true }).count(), 0);
      assert.equal(requests.filter(r => r.name === name && r.url.endsWith('/api/sessions/join')).length, joinCount);
      assert.equal((await db.collection('tables').doc(tableId).get()).data().activeSessionId, null);
      assert.equal((await db.collection('payments').where('sessionId', '==', sessionId).get()).size, 1);
      assert.equal((await db.collection('orders').doc(accepted.data._id).get()).data().preparationStatus, 'New');
      await page.close(); delete pages[name];
    });
    await step('authorized staff force-close submits a reason and preserves unpaid order history', async () => {
      const forceSid = `force-${id}`; const orderId = `force-order-${id}`;
      await db.collection('tableSessions').doc(forceSid).set({ restaurantId: tenant, tableDocId: tableId, tableName: 'T1', status: 'active' });
      const order = { restaurantId: tenant, sessionId: forceSid, tableNumber: 'T1', orderType: 'dine-in', status: 'New', items: [{ id: item, name: 'Synthetic Meal', quantity: 1, price: 10 }], totalAmount: 10, receivedAt: new Date().toISOString() };
      await db.collection('orders').doc(orderId).set(order);
      const page = await pageFor('force-close'); await signIn(page, 'owner', 'staff-dashboard');
      await page.locator('.card').filter({ hasText: 'T1' }).first().click();
      await page.getByRole('button', { name: 'Force Close Session', exact: true }).click();
      await until(async () => (await db.collection('tableSessions').doc(forceSid).get()).data().status === 'closed', 'reasoned force close');
      assert.deepEqual((await db.collection('orders').doc(orderId).get()).data(), order);
      const audit = await db.collection('securityAudit').where('tableSessionId', '==', forceSid).get();
      assert.ok(audit.docs.some(doc => doc.data().event === 'session_force_close_authorized' && doc.data().actorId === digest(accounts.owner.login) && doc.data().reason === 'Synthetic QR rotation review'));
      await page.close(); delete pages['force-close'];
    });
    await step('ordinary closure and later browser enrollment retain separate sitting authority', async () => {
      const empty = await scan('empty-sitting', qr);
      assert.notEqual(empty.sessionId, sid);
      const result = await browserCall(pages.admin, 'POST', `/api/sessions/${empty.sessionId}/close`, {});
      assert.equal(result.status, 200);
      await empty.page.getByRole('heading', { name: 'Session Ended' }).waitFor();
      assert.equal((await browserCall(empty.page, 'POST', `/api/sessions/${empty.sessionId}/login`, { name: 'Stale', phone: '0000000000' }, empty.sessionId)).status, 401);
      const next = await scan('current-sitting', qr);
      assert.notEqual(next.sessionId, empty.sessionId);
      assert.equal((await db.collection('tableSessions').doc(next.sessionId).get()).data().participants.length, 1);
      assert.equal((await browserCall(empty.page, 'GET', `/api/sessions/${next.sessionId}`, undefined, empty.sessionId)).status, 401);
    });
    await step('renamed active sitting shows only current orders on the floor and preserves historical debt', async () => {
      const page = pages['current-sitting'];
      const currentSid = (await db.collection('tables').doc(tableId).get()).data().activeSessionId;
      const oldDebt = (await db.collection('orders').doc(`force-order-${id}`).get()).data();
      const assignmentRef = db.collection('staffAssignments').doc(`assignment-${id}`);
      const beforeGrant = (await assignmentRef.get()).data();
      const renamed = await browserCall(pages.admin, 'PATCH', `/api/tables/${tenant}/${tableId}`, { tableName: 'Renamed T1' });
      assert.equal(renamed.status, 200);
      assert.deepEqual((await assignmentRef.get()).data(), beforeGrant);
      await page.reload(); await page.getByRole('button', { name: 'Add to cart', exact: true }).click();
      await page.locator('.floating-cart-widget').click(); await page.getByRole('button', { name: 'Place Order', exact: true }).click();
      await until(async () => (await db.collection('orders').where('sessionId', '==', currentSid).get()).size === 1, 'renamed sitting order');
      await pages.staff.reload();
      const card = pages.staff.locator('.card').filter({ hasText: 'Renamed T1' }).first(); await card.waitFor(); await card.click();
      const floor = await browserCall(pages.staff, 'GET', `/api/tables/active/${tenant}`);
      const row = floor.data.tables.find(t => t.tableDocId === tableId);
      assert.equal(row.sessionId, currentSid); assert.equal(row.orders.length, 1); assert.equal(row.tableTotalAmount, 10);
      assert.equal(row.orders[0].sessionId, currentSid);
      assert.equal(await pages.staff.getByRole('button', { name: /Checkout.*P0-05/ }).isDisabled(), true);
      assert.deepEqual((await db.collection('orders').doc(`force-order-${id}`).get()).data(), oldDebt);
      const history = await browserCall(pages.admin, 'GET', `/api/orders/history/${tenant}`);
      assert.ok(history.data.orders.some(o => o._id === `force-order-${id}`));
      const closePath = `/api/sessions/${currentSid}/close`;
      expectedFailures.add(`admin:409:${closePath}`);
      assert.equal((await browserCall(pages.admin, 'POST', closePath, {})).status, 409);
      assert.equal((await db.collection('tableSessions').doc(currentSid).get()).data().status, 'active');
    });
    await step('browser QR regeneration closes with audit and opens a fresh scope without rewriting history', async () => {
      const priorSid = (await db.collection('tables').doc(tableId).get()).data().activeSessionId;
      const priorOrders = await db.collection('orders').where('sessionId', '==', priorSid).get();
      const page = pages.admin;
      if (await page.locator('.mobile-menu-btn').isVisible()) await page.locator('.mobile-menu-btn').click();
      await page.locator('.sidebar-nav button').filter({ hasText: 'Tables & QR' }).click();
      const card = page.locator('.tm-table-card').filter({ hasText: 'Renamed T1' }); await card.waitFor();
      await card.getByRole('button', { name: 'Regenerate QR', exact: true }).click();
      await until(async () => (await db.collection('tables').doc(tableId).get()).data().qrToken !== qr, 'atomic QR rotation');
      const table = (await db.collection('tables').doc(tableId).get()).data();
      assert.equal((await db.collection('tableSessions').doc(priorSid).get()).data().status, 'closed');
      assert.equal((await browserCall(pages['current-sitting'], 'GET', `/api/sessions/${priorSid}`, undefined, priorSid)).status, 401);
      for (const order of priorOrders.docs) assert.deepEqual((await order.ref.get()).data(), order.data());
      const audit = await db.collection('securityAudit').where('tableSessionId', '==', priorSid).get();
      assert.ok(audit.docs.some(d => d.data().event === 'session_force_close_authorized' && d.data().actorId === digest(accounts.owner.login)));
      const next = await scan('rotated-sitting', table.qrToken); assert.notEqual(next.sessionId, priorSid);
      assert.equal((await db.collection('orders').where('sessionId', '==', next.sessionId).get()).size, 0);
      assert.equal((await db.collection('tableSessions').doc(next.sessionId).get()).data().participants.length, 1);
    });
    await step('revoked membership/expired server session removes frontend access; logout revokes current cookie', async () => {
      const user = await db.collection('authUsers').doc(digest(accounts.kitchen.login)).get();
      await db.collection('memberships').doc(user.data().membershipId).update({ enabled: false });
      application.io.to(`restaurant:${tenant}`).emit('menu_updated');
      await pages.kitchen.getByRole('button', { name: 'Connect Kitchen Display' }).waitFor();
      const cookie = (await pages.staff.context().cookies()).find(c => c.name === 'reztro_staff');
      await db.collection('authSessions').doc(digest(cookie.value)).update({ expiresAt: new Date(Date.now() - 1) });
      application.io.to(`restaurant:${tenant}`).emit('menu_updated');
      await pages.staff.getByRole('button', { name: 'Secure Login' }).waitFor();
      await pages.cashier.locator('.sidebar-profile').getByText('Logout', { exact: true }).click();
      await pages.cashier.getByRole('button', { name: 'Secure Login' }).waitFor();
      const cashierCookie = (await pages.cashier.context().cookies()).find(c => c.name === 'reztro_staff');
      assert.ok((await db.collection('authSessions').doc(digest(cashierCookie.value)).get()).data().revokedAt);
      await pages.admin.locator('.admin-profile').click();
      await pages.admin.locator('.ps-logout').click();
      await pages.admin.getByPlaceholder('Enter email').waitFor();
      const adminCookie = (await pages.admin.context().cookies()).find(c => c.name === 'reztro_admin');
      assert.ok((await db.collection('authSessions').doc(digest(adminCookie.value)).get()).data().revokedAt);
    });
    let companyPage, onboardingId, onboardingTenant, ownerPage, activationLink;
    const companyLogin = `company-${id}@example.invalid`, newOwnerLogin = `new-owner-${id}@example.invalid`;
    const activationPassword = randomBytes(24).toString('base64url');
    const companySecurity = createSecurity({ db, config, realm: 'platform' });
    async function companyCall(method, route, body) {
      return companyPage.evaluate(async ({ method, route, body }) => {
        const headers = { 'X-Reztro-Client': 'platform', 'Content-Type': 'application/json' };
        const session = await fetch('/api/platform/auth/session', { headers });
        if (session.ok) headers['X-Reztro-CSRF'] = (await session.json()).csrfToken;
        const response = await fetch(route, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
        return { status: response.status, data: await response.json() };
      }, { method, route, body });
    }
    await step('01B separate Company Portal verifies platform login and real empty dashboard', async () => {
      await companySecurity.bootstrapPlatform({ login: companyLogin, password, name: 'Synthetic Company Admin', reason: 'Disposable Company Portal test' });
      companyPage = await pageFor('company'); await companyPage.setViewportSize({ width: 1440, height: 1000 });
      await companyPage.goto(`${base}/platform.html`);
      await companyPage.getByLabel('Platform email').fill(companyLogin); await companyPage.getByLabel('Password', { exact: true }).fill(password);
      await companyPage.getByRole('button', { name: 'Sign in to Company Portal' }).click();
      await companyPage.getByRole('heading', { name: 'Dashboard', exact: true }).waitFor();
      await companyPage.getByText('No approved subscription agreements yet.').waitFor();
      assert.ok((await companyPage.context().cookies()).some(c => c.name === 'reztro_platform' && c.httpOnly));
      assert.equal((await companyCall('GET', '/api/platform/dashboard?range=1M')).data.counts.total, 0);
    });
    await step('all five applications coexist in one browser with independent sign-in, refresh and logout', async () => {
      const context = companyPage.context();
      const floorTenant = `isolation-floor-${id}`;
      const admin = await pageFor('isolation-admin', context);
      const floor = await pageFor('isolation-staff', context);
      const kitchen = await pageFor('isolation-kitchen', context);
      const customer = await pageFor('isolation-guest', context);
      const secondFloor = await pageFor('isolation-staff-peer', context);
      const priorCookie = (await pages.admin.context().cookies()).find(cookie => cookie.name === 'reztro_admin');
      const { application: _application, ...legacy } = (await db.collection('authSessions').doc(digest(priorCookie.value)).get()).data();
      const staleToken = randomBytes(32).toString('hex');
      await db.collection('authSessions').doc(digest(staleToken)).set({ ...legacy, revokedAt: null, expiresAt: new Date(Date.now() + 60000) });
      await context.addCookies([{ name: 'reztro_auth', value: staleToken, url: base, httpOnly: true, sameSite: 'Strict' }]);
      await admin.goto(`${base}/admin.html`);
      await admin.getByPlaceholder('Enter email').waitFor();
      assert.equal((await browserCall(admin, 'GET', '/api/auth/session')).status, 401);
      await signIn(admin, 'owner', 'admin');
      await admin.locator('.app-shell').waitFor();
      await floor.goto(`${base}/staff-dashboard.html`);
      await floor.getByRole('button', { name: 'Secure Login' }).waitFor();
      await kitchen.goto(`${base}/kitchen.html`);
      await kitchen.getByRole('button', { name: 'Connect Kitchen Display' }).waitFor();

      const otherId = randomUUID(), otherLogin = `${otherId}@example.invalid`;
      await db.collection('admins').doc(otherId).set({ restaurantId: floorTenant, name: 'Second restaurant owner', restaurantTimezone: 'UTC' });
      await security.provision({ login: otherLogin, password, restaurantId: floorTenant, role: 'owner',
        adminId: otherId, reason: 'Same browser separate restaurant fixture' }, null, true);
      accounts.isolationOwner = { login: otherLogin };
      await signIn(floor, 'isolationOwner', 'staff-dashboard');
      await signIn(kitchen, 'owner', 'kitchen');
      await kitchen.locator('.kds-app').waitFor();
      await secondFloor.goto(`${base}/staff-dashboard.html`);

      async function enroll(page, tableName) {
        const qrTable = randomUUID(), isolatedQr = randomBytes(16).toString('hex');
        const table = db.collection('tables').doc(qrTable);
        await table.set({ restaurantId: tenant, tableName, qrToken: isolatedQr });
        await page.goto(`${base}/menu.html?t=${isolatedQr}`);
        await page.getByPlaceholder('e.g. Akshay').fill('Application isolation diner');
        await page.getByPlaceholder('+91 555 123 4567').fill('0000000000');
        await page.getByRole('button', { name: 'Start ordering' }).click();
        await page.getByRole('button', { name: 'Add to cart', exact: true }).first().waitFor();
        return (await table.get()).data().activeSessionId;
      }
      const sitting = await enroll(customer, 'Application isolation fixture');
      const otherCustomer = await pageFor('isolation-second-guest', context);
      const otherSitting = await enroll(otherCustomer, 'Second isolation fixture');
      assert.notEqual(otherSitting, sitting);

      const readSession = (page, guestSitting) => browserCall(page, 'GET', '/api/auth/session', undefined, guestSitting);
      const check = async (page, application, restaurantId, guestSitting) => {
        const current = await readSession(page, guestSitting);
        assert.equal(current.status, 200);
        assert.equal(current.data.principal.application, application);
        assert.equal(current.data.principal.restaurantId, restaurantId);
        return current.data.principal.userId;
      };
      const adminId = await check(admin, 'admin', tenant);
      assert.equal(await check(kitchen, 'kitchen', tenant), adminId);
      const staffId = await check(floor, 'staff-dashboard', floorTenant);
      assert.notEqual(staffId, adminId);
      assert.equal(await check(secondFloor, 'staff-dashboard', floorTenant), staffId);
      await check(customer, 'guest', tenant, sitting);
      await check(otherCustomer, 'guest', tenant, otherSitting);
      const jar = new Map((await context.cookies()).map(cookie => [cookie.name, cookie]));
      for (const name of ['reztro_platform', 'reztro_admin', 'reztro_staff', 'reztro_kitchen',
        `reztro_guest_${sitting}`, `reztro_guest_${otherSitting}`]) assert.ok(jar.get(name)?.httpOnly);
      assert.equal((await companyCall('GET', '/api/platform/auth/session')).data.principal.application, 'platform');
      await Promise.all([admin.reload(), floor.reload(), kitchen.reload()]);
      await check(admin, 'admin', tenant);
      await check(floor, 'staff-dashboard', floorTenant);
      await check(kitchen, 'kitchen', tenant);
      assert.equal((await browserCall(floor, 'POST', '/api/auth/logout', {})).status, 200);
      await secondFloor.reload();
      await secondFloor.getByRole('button', { name: 'Secure Login' }).waitFor();
      await check(admin, 'admin', tenant);
      await check(kitchen, 'kitchen', tenant);
      await check(customer, 'guest', tenant, sitting);
      assert.equal((await companyCall('GET', '/api/platform/auth/session')).status, 200);
      await signIn(floor, 'isolationOwner', 'staff-dashboard');
      await check(floor, 'staff-dashboard', floorTenant);
      for (const [name, page] of Object.entries(pages)) {
        if (!name.startsWith('isolation-')) continue;
        await page.close();
        delete pages[name];
      }
    });
    await step('01B Add Client UI creates pending draft, explicit approval generates permanent tenant', async () => {
      await companyPage.getByRole('link', { name: 'Add client', exact: true }).first().click();
      const fields = { 'Restaurant name': 'Browser Company Restaurant', 'Brand name (optional)': 'Browser Brand', 'Owner name': 'Browser Owner', 'Owner email': newOwnerLogin, 'Owner phone': '0000000000', Country: 'India', State: 'Test State', City: 'Browser City', Address: 'Test Street', 'Agreed price': '300', Currency: 'INR', 'Start date': '2026-10-01', 'Renewal date': '2027-10-01', 'Internal notes': 'Synthetic portal onboarding' };
      for (const [label, value] of Object.entries(fields)) await companyPage.getByLabel(label, { exact: true }).fill(value);
      await companyPage.getByLabel('Plan', { exact: true }).selectOption('PREMIUM'); await companyPage.getByLabel('Billing cycle').selectOption('quarterly');
      await companyPage.getByRole('button', { name: 'Create pending client' }).click();
      await companyPage.getByRole('heading', { name: 'Account overview' }).waitFor();
      onboardingId = new URL(companyPage.url()).hash.split('/')[2];
      assert.equal((await db.collection('platformClients').doc(onboardingId).get()).data().restaurantId, undefined);
      await companyPage.getByRole('button', { name: 'Review and approve' }).click();
      await companyPage.getByLabel('Approval reason').fill('Verified synthetic owner onboarding');
      await companyPage.getByRole('button', { name: 'Approve client', exact: true }).click();
      await companyPage.getByRole('button', { name: 'Create activation link' }).waitFor();
      onboardingTenant = (await db.collection('platformClients').doc(onboardingId).get()).data().restaurantId;
      assert.match(onboardingTenant, /^rst_[a-f0-9]{32}$/);
      const alias = (await db.collection('restaurantTenants').doc(onboardingTenant).get()).data().restaurantAlias;
      assert.match(alias, /^[A-Z]{3}-\d{6}$/);
      await companyPage.getByText(alias, { exact: true }).first().waitFor();
      await companyPage.screenshot({ path: path.join(screenshotDir, 'f1-platform-alias.png') });
      const user = (await db.collection('authUsers').doc(digest(newOwnerLogin)).get()).data(); assert.equal(user.enabled, false); assert.equal(user.passwordHash, null);
    });
    await step('01B secure owner activation and first-login setup preserve the generated restaurant ID', async () => {
      await companyPage.getByRole('button', { name: 'Create activation link' }).click();
      activationLink = await companyPage.getByLabel('Single-use activation link').inputValue();
      ownerPage = await pageFor('onboarding-owner'); await ownerPage.setViewportSize({ width: 390, height: 844 });
      await ownerPage.goto(activationLink); await ownerPage.getByRole('heading', { name: 'Activate your Reztro account' }).waitFor();
      assert.equal(new URL(ownerPage.url()).hash, '');
      await ownerPage.getByLabel('New password', { exact: true }).fill(activationPassword); await ownerPage.getByLabel('Confirm password').fill(activationPassword);
      await ownerPage.getByRole('button', { name: 'Set password', exact: true }).click(); await ownerPage.getByRole('link', { name: 'Continue to sign in' }).click();
      await ownerPage.getByPlaceholder('Enter email').fill(newOwnerLogin); await ownerPage.getByPlaceholder('Enter password').fill(activationPassword);
      await ownerPage.locator('.form-content').getByRole('button', { name: 'Sign In', exact: true }).click();
      await ownerPage.getByRole('heading', { name: 'Set up your restaurant' }).waitFor();
      await ownerPage.getByLabel('Restaurant name', { exact: true }).fill('Browser Company Renamed');
      const timezone = ownerPage.getByLabel('Timezone', { exact: true });
      await ownerPage.getByLabel('Opening hours').fill('09:00–22:00');
      assert.equal(await ownerPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'mobile setup overflow');
      const setupRef = db.collection('restaurantTenants').doc(onboardingTenant);
      const beforeInvalid = (await setupRef.get()).data();
      expectedFailures.add('onboarding-owner:400:/api/admin/setup');
      await timezone.fill('Not/AZone');
      const rejection = ownerPage.waitForResponse(response => response.url() === `${base}/api/admin/setup` && response.request().method() === 'POST');
      await ownerPage.getByRole('button', { name: 'Complete setup' }).click();
      assert.equal((await rejection).status(), 400);
      await ownerPage.locator('main').getByRole('alert').filter({ hasText: /^Valid timezone required$/ }).waitFor();
      assert.deepEqual((await setupRef.get()).data(), beforeInvalid);
      await timezone.fill('Asia/Kolkata');
      await ownerPage.getByRole('button', { name: 'Complete setup' }).click();
      await ownerPage.locator('.admin-layout').waitFor();
      const tenantRow = (await db.collection('restaurantTenants').doc(onboardingTenant).get()).data(); assert.equal(tenantRow.setupStatus, 'complete'); assert.equal(tenantRow.restaurantId, onboardingTenant); assert.equal(tenantRow.restaurantName, 'Browser Company Renamed');
      assert.equal(tenantRow.restaurantTimezone, 'Asia/Kolkata');
      await ownerPage.reload(); await ownerPage.locator('.admin-layout').waitFor();
      const stored = await ownerPage.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }));
      assert.equal(stored.includes(activationPassword), false); assert.equal(stored.includes(new URL(activationLink).hash.slice(10)), false);
    });
    await step('01B nested client pages, safe user projection, history and plan availability render real records', async () => {
      await companyPage.reload(); await companyPage.getByRole('heading', { name: 'Account overview' }).waitFor();
      await companyPage.getByRole('navigation', { name: 'Client details' }).getByRole('link', { name: 'subscription', exact: true }).click();
      await companyPage.getByRole('heading', { name: 'Subscription management', exact: true }).waitFor();
      await companyPage.getByRole('navigation', { name: 'Client details' }).getByRole('link', { name: 'users', exact: true }).click();
      await companyPage.getByText(newOwnerLogin, { exact: true }).waitFor();
      for (const tab of ['activity', 'history']) {
        await companyPage.getByRole('navigation', { name: 'Client details' }).getByRole('link', { name: tab, exact: true }).click();
        await companyPage.getByText('owner setup completed', { exact: true }).waitFor();
      }
      await companyPage.getByRole('navigation', { name: 'Company navigation' }).getByRole('link', { name: 'Plans & Features' }).click();
      await companyPage.getByRole('heading', { name: 'Plans & Features' }).waitFor();
      assert.ok(await companyPage.getByRole('cell', { name: 'Unavailable', exact: true }).count() >= 4);
      await companyPage.getByRole('navigation', { name: 'Company navigation' }).getByRole('link', { name: 'Audit', exact: true }).click();
      await companyPage.getByRole('heading', { name: 'Platform audit' }).waitFor();
    });
    await step('01B client search, combined filters and server cursor pagination work through Chrome', async () => {
      for (let i = 0; i < 12; i++) {
        const result = await companyCall('POST', '/api/platform/clients', { commandId: randomUUID(), restaurantName: `Page Fixture ${i}`, ownerName: 'Fixture Owner', ownerEmail: `fixture-${id}-${i}@example.invalid`, ownerPhone: '0000000001', country: 'India', state: 'Test', city: 'Fixture City', address: 'Fixture address', subscription: { plan: 'STANDARD', billingCycle: 'monthly', agreedPrice: 100, currency: 'INR', startDate: '2026-10-01', renewalDate: '2026-11-01' } }); assert.equal(result.status, 201);
      }
      await companyPage.getByRole('navigation', { name: 'Company navigation' }).getByRole('link', { name: 'Clients', exact: true }).click();
      await companyPage.getByRole('button', { name: 'Next', exact: true }).waitFor();
      const first = await companyPage.locator('tbody tr td:first-child a').allTextContents(); assert.equal(first.length, 10);
      await companyPage.getByRole('button', { name: 'Next', exact: true }).click();
      await companyPage.getByText('Page 2', { exact: true }).waitFor();
      await until(async () => await companyPage.locator('tbody tr td:first-child a').count() === 3, 'second client page response rendered');
      const next = await companyPage.locator('tbody tr td:first-child a').allTextContents(); assert.equal(next.length, 3); assert.equal(next.some(n => first.includes(n)), false);
      await companyPage.getByLabel('Search clients').fill(onboardingTenant); await companyPage.getByRole('button', { name: 'Search', exact: true }).click();
      await companyPage.getByRole('link', { name: 'Browser Company Renamed', exact: true }).waitFor();
      await companyPage.getByLabel('Plan', { exact: true }).selectOption('ELITE'); await companyPage.getByText('No matching clients on this page.', { exact: true }).waitFor();
      await companyPage.getByLabel('Plan', { exact: true }).selectOption('PREMIUM'); await companyPage.getByLabel('Setup status').selectOption('complete');
      await companyPage.getByRole('link', { name: 'Browser Company Renamed', exact: true }).waitFor();
    });
    await step('01B revenue ranges and desktop/tablet/mobile navigation have no page overflow', async () => {
      for (const width of [1440, 1024, 390, 430]) {
        await companyPage.setViewportSize({ width, height: 1000 });
        async function navigate(label) {
          if (width < 760) await companyPage.getByRole('button', { name: 'Open navigation' }).click();
          await companyPage.getByRole('navigation', { name: 'Company navigation' }).getByRole('link', { name: label, exact: true }).click();
        }
        await navigate('Dashboard'); await companyPage.getByRole('heading', { name: 'Dashboard', exact: true }).waitFor();
        for (const range of ['1M', '3M', '6M', '1Y']) { await companyPage.getByRole('button', { name: range, exact: true }).click(); await companyPage.getByRole('img', { name: `Booked revenue ${range}`, exact: true }).waitFor(); }
        assert.equal(await companyPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `dashboard overflow at ${width}`);
        await companyPage.screenshot({ path: path.join(screenshotDir, `reztro-platform01b-dashboard-${width}.png`), fullPage: true });
        await navigate('Clients'); await companyPage.getByRole('heading', { name: 'Clients', exact: true }).waitFor();
        await companyPage.getByRole('button', { name: 'Next', exact: true }).waitFor();
        assert.equal(await companyPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `clients overflow at ${width}`);
        await companyPage.getByRole('link', { name: 'Add client', exact: true }).click(); await companyPage.getByRole('heading', { name: 'Add client', exact: true }).waitFor();
        assert.equal(await companyPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `form overflow at ${width}`);
      }
    });
    await step('01C-B tenant exception preview and commit preserve product restrictions', async () => {
      await companyPage.setViewportSize({ width: 1440, height: 1000 });
      await companyPage.goto(`${base}/platform.html#/clients/${onboardingId}/features`);
      await companyPage.getByLabel('Feature', { exact: true }).selectOption('qrOrdering');
      await companyPage.getByLabel('Administrative reason', { exact: true }).fill('Browser feature exception verification');
      const before = (await db.collection('restaurantTenants').doc(onboardingTenant).get()).data();
      await companyPage.getByRole('button', { name: 'Preview change', exact: true }).click();
      await companyPage.getByRole('dialog', { name: 'Confirm reviewed proposal' }).waitFor();
      assert.deepEqual((await db.collection('restaurantTenants').doc(onboardingTenant).get()).data(), before);
      await companyPage.getByRole('button', { name: 'Confirm change', exact: true }).click();
      await companyPage.getByText('Change confirmed by the server. Authoritative state refreshed.').waitFor();
      await until(async () => (await db.collection('restaurantTenants').doc(onboardingTenant).get()).data().entitlementOverrides.qrOrdering === false, 'feature committed');
      await companyPage.getByLabel('Exception', { exact: true }).selectOption('inherit'); await companyPage.getByLabel('Administrative reason', { exact: true }).fill('Restore approved QR availability');
      await companyPage.getByRole('button', { name: 'Preview change', exact: true }).click(); await companyPage.getByRole('button', { name: 'Confirm change', exact: true }).click();
      await until(async () => (await db.collection('restaurantTenants').doc(onboardingTenant).get()).data().entitlementOverrides.qrOrdering === undefined, 'exception revoked');
      await companyPage.getByLabel('Feature', { exact: true }).selectOption('inventory'); await companyPage.getByLabel('Exception', { exact: true }).selectOption('true'); await companyPage.getByLabel('Administrative reason', { exact: true }).fill('Verify deferred product remains closed');
      expectedFailures.add(`company:403:/api/platform/tenants/${onboardingTenant}/controls/preview`);
      await companyPage.getByRole('button', { name: 'Preview change', exact: true }).click(); await companyPage.getByRole('alert').filter({ hasText: 'unfinished' }).waitFor();
    });
    await step('01C-B subscription preview conflict and committed history preserve original agreement', async () => {
      await companyPage.goto(`${base}/platform.html#/clients/${onboardingId}/subscription`);
      await companyPage.getByLabel('Agreed price', { exact: true }).fill('450'); await companyPage.getByLabel('Administrative reason', { exact: true }).fill('Browser subscription terms review');
      const original = (await db.collection('tenantSubscriptions').doc(onboardingTenant).get()).data().agreedPrice;
      await companyPage.getByRole('button', { name: 'Preview change', exact: true }).click();
      await companyPage.getByRole('dialog').waitFor();
      const state = (await companyCall('GET', `/api/platform/tenants/${onboardingTenant}/controls`)).data;
      assert.equal((await companyCall('POST', `/api/platform/tenants/${onboardingTenant}/subscription`, { commandId: randomUUID(), expectedVersion: state.subscriptionVersion, expectedTenantVersion: state.tenantVersion, effectiveDate: state.asOf, changes: { agreedPrice: 400 }, reason: 'Concurrent browser review fixture' })).status, 200);
      expectedFailures.add(`company:409:/api/platform/tenants/${onboardingTenant}/subscription`);
      await companyPage.getByRole('button', { name: 'Confirm change', exact: true }).click(); await companyPage.getByRole('alert').filter({ hasText: 'VERSION_CONFLICT' }).waitFor();
      await companyPage.getByRole('button', { name: 'Close', exact: true }).click(); await companyPage.getByRole('button', { name: 'Refresh authoritative state' }).click();
      await companyPage.getByText(`Subscription revision ${state.subscriptionVersion + 1}`).waitFor();
      await companyPage.getByLabel('Agreed price', { exact: true }).fill('450'); await companyPage.getByLabel('Administrative reason', { exact: true }).fill('Re-reviewed current subscription revision');
      await companyPage.getByRole('button', { name: 'Preview change', exact: true }).click(); await companyPage.getByRole('button', { name: 'Confirm change', exact: true }).click();
      await until(async () => (await db.collection('tenantSubscriptions').doc(onboardingTenant).get()).data().agreedPrice === 450, 'amendment committed');
      const stored = (await db.collection('tenantSubscriptions').doc(onboardingTenant).get()).data(); assert.equal(stored.originalAgreement.agreedPrice, original);
      assert.equal((await db.collection('tenantSubscriptions').doc(onboardingTenant).collection('revisions').get()).size, 3);
    });
    await step('01C-B suspension and reactivation use confirmed current state without deleting data', async () => {
      await companyPage.goto(`${base}/platform.html#/clients/${onboardingId}/account`);
      for (const status of ['suspended', 'active']) {
        await companyPage.getByLabel('Administrative reason', { exact: true }).fill('Browser authorized account lifecycle review');
        await companyPage.getByRole('button', { name: 'Review status change' }).click();
        await companyPage.getByRole('dialog').getByText(/previously admitted/).waitFor();
        await companyPage.getByRole('button', { name: 'Confirm change', exact: true }).click();
        await until(async () => (await db.collection('restaurantTenants').doc(onboardingTenant).get()).data().status === status, `account ${status}`);
        await companyPage.getByRole('button', { name: 'Review status change' }).waitFor();
      }
    });
    let invitedPage, invitedLogin, invitedId;
    await step('01C-B administrator invite has private single-use handoff and real intended-identity acceptance', async () => {
      const invitationAttempts = [];
      await companyPage.route('**/api/platform/administrators/invite', async route => {
        invitationAttempts.push(route.request().postDataJSON());
        if (invitationAttempts.length === 1) { const response = await route.fetch(); assert.equal(response.status(), 200); await route.abort('failed'); }
        else await route.continue();
      });
      await companyPage.goto(`${base}/platform.html#/settings`); await companyPage.getByRole('button', { name: 'Invite administrator', exact: true }).click();
      invitedLogin = `browser-invited-${id}@example.invalid`; invitedId = digest(invitedLogin);
      await companyPage.getByLabel('Administrator name', { exact: true }).fill('Browser Invited Admin'); await companyPage.getByLabel('Intended email').fill(invitedLogin);
      await companyPage.getByLabel('platform.admins.read', { exact: true }).check(); await companyPage.getByLabel('platform.configuration.read', { exact: true }).check();
      await companyPage.getByLabel('Administrative reason', { exact: true }).fill('Verified synthetic administrator invitation'); await companyPage.getByRole('button', { name: 'Review administrator change' }).click();
      await companyPage.getByRole('button', { name: 'Confirm change', exact: true }).click();
      await companyPage.getByRole('button', { name: 'Retry same command', exact: true }).waitFor();
      await companyPage.getByRole('button', { name: 'Retry same command', exact: true }).click();
      await companyPage.getByRole('status').filter({ hasText: 'private token cannot be recovered' }).waitFor();
      assert.equal(invitationAttempts.length, 2); assert.equal(invitationAttempts[0].commandId, invitationAttempts[1].commandId);
      await companyPage.unroute('**/api/platform/administrators/invite');
      await companyPage.getByRole('row').filter({ hasText: invitedLogin }).getByRole('button', { name: 'Replace invitation' }).click();
      await companyPage.getByLabel('Administrative reason', { exact: true }).fill('Replace private invitation after response loss');
      await companyPage.getByRole('button', { name: 'Review administrator change' }).click(); await companyPage.getByRole('button', { name: 'Confirm change', exact: true }).click();
      const link = await companyPage.getByLabel('Private identity link').inputValue();
      invitedPage = await pageFor('platform-invited'); await invitedPage.goto(link);
      assert.equal(new URL(invitedPage.url()).hash, '');
      await invitedPage.getByLabel('New password', { exact: true }).fill(password); await invitedPage.getByLabel('Confirm new password', { exact: true }).fill(password);
      await invitedPage.getByRole('button', { name: 'Set platform password' }).click(); await invitedPage.getByRole('link', { name: 'Return to platform login' }).click();
      await invitedPage.getByLabel('Platform email').fill(invitedLogin); await invitedPage.getByLabel('Password', { exact: true }).fill(password); await invitedPage.getByRole('button', { name: 'Sign in to Company Portal' }).click();
      await invitedPage.goto(`${base}/platform.html#/settings`); await invitedPage.getByRole('heading', { name: 'Platform administrators' }).waitFor();
      assert.equal(await invitedPage.getByRole('button', { name: 'Invite administrator', exact: true }).count(), 0);
      const serialized = await companyPage.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage })); assert.equal(serialized.includes(link.split('=')[1]), false);
      await companyPage.getByRole('button', { name: 'Close', exact: true }).click();
    });
    await step('01C-B administrator capability editing refreshes server scope and revokes prior session', async () => {
      // Acceptance occurred in a separate browser; explicitly refresh this directory.
      await companyPage.getByRole('button', { name: 'Refresh administrators', exact: true }).click();
      await companyPage.getByRole('row').filter({ hasText: invitedLogin }).getByRole('button', { name: 'Change capabilities' }).click();
      await companyPage.getByLabel('platform.configuration.read', { exact: true }).uncheck();
      await companyPage.getByLabel('Administrative reason', { exact: true }).fill('Review least privilege directory-only scope');
      await companyPage.getByRole('button', { name: 'Review administrator change' }).click(); await companyPage.getByRole('button', { name: 'Confirm change', exact: true }).click();
      await until(async () => (await db.collection('platformUsers').doc(invitedId).get()).data().capabilities.length === 1, 'capability change');
      await invitedPage.reload(); await invitedPage.getByRole('button', { name: 'Sign in to Company Portal' }).waitFor();
      await invitedPage.getByLabel('Platform email').fill(invitedLogin); await invitedPage.getByLabel('Password', { exact: true }).fill(password); await invitedPage.getByRole('button', { name: 'Sign in to Company Portal' }).click();
      await invitedPage.getByRole('heading', { name: 'Platform administrators' }).waitFor();
    });
    await step('01C-B administrator recovery preserves scope and revokes old browser session', async () => {
      const row = companyPage.getByRole('row').filter({ hasText: invitedLogin });
      await row.getByRole('button', { name: 'Initiate recovery' }).click(); await companyPage.getByLabel('Administrative reason', { exact: true }).fill('Verified private credential recovery request');
      await companyPage.getByRole('button', { name: 'Review administrator change' }).click(); await companyPage.getByRole('button', { name: 'Confirm change', exact: true }).click();
      const link = await companyPage.getByLabel('Private identity link').inputValue();
      await invitedPage.reload(); await invitedPage.getByRole('button', { name: 'Sign in to Company Portal' }).waitFor();
      await invitedPage.goto(link); await invitedPage.getByRole('heading', { name: 'Recover platform access' }).waitFor(); assert.equal(new URL(invitedPage.url()).hash, ''); await invitedPage.getByLabel('New password', { exact: true }).fill(password); await invitedPage.getByLabel('Confirm new password', { exact: true }).fill(password); await invitedPage.getByRole('button', { name: 'Set platform password' }).click();
      await invitedPage.getByRole('link', { name: 'Return to platform login' }).click();
      await invitedPage.getByLabel('Platform email').fill(invitedLogin); await invitedPage.getByLabel('Password', { exact: true }).fill(password); await invitedPage.getByRole('button', { name: 'Sign in to Company Portal' }).click();
      await invitedPage.goto(`${base}/platform.html#/settings`); await invitedPage.getByRole('heading', { name: 'Platform administrators' }).waitFor();
      assert.deepEqual((await db.collection('platformUsers').doc(invitedId).get()).data().capabilities, ['platform.admins.read']);
      await companyPage.getByRole('button', { name: 'Close', exact: true }).click();
      await companyPage.getByRole('button', { name: 'Refresh administrators', exact: true }).click();
      await row.getByRole('button', { name: 'Deactivate', exact: true }).click(); await companyPage.getByLabel('Administrative reason', { exact: true }).fill('Browser administrator access revocation'); await companyPage.getByRole('button', { name: 'Review administrator change' }).click(); await companyPage.getByRole('button', { name: 'Confirm change', exact: true }).click();
      await until(async () => !(await db.collection('platformUsers').doc(invitedId).get()).data().enabled, 'administrator disabled');
      await invitedPage.reload(); await invitedPage.getByRole('button', { name: 'Sign in to Company Portal' }).waitFor();
    });
    await step('01C-B audit filters pagination and safe detail use authoritative records', async () => {
      await companyPage.goto(`${base}/platform.html#/audit`); await companyPage.getByRole('button', { name: 'Apply audit filters' }).waitFor();
      await companyPage.getByLabel('Category', { exact: true }).selectOption('administrators'); await companyPage.getByRole('button', { name: 'Apply audit filters' }).click();
      await until(async () => (await companyPage.locator('tbody tr').count()) > 0 && (await companyPage.locator('tbody tr').allTextContents()).every(v => v.includes('administrators')), 'audit category filter');
      await companyPage.getByRole('button', { name: 'View event', exact: true }).first().click(); await companyPage.getByRole('dialog', { name: 'Audit event details' }).waitFor(); await companyPage.getByRole('button', { name: 'Close', exact: true }).click();
      await companyPage.getByLabel('Category', { exact: true }).selectOption(''); await companyPage.getByRole('button', { name: 'Apply audit filters' }).click();
      await until(async () => await companyPage.getByRole('button', { name: 'More activity', exact: true }).isEnabled(), 'audit next page');
      const first = await companyPage.locator('tbody').innerText(); await companyPage.getByRole('button', { name: 'More activity', exact: true }).click(); await until(async () => await companyPage.locator('tbody').innerText() !== first, 'distinct audit page');
    });
    await step('01C-B management screens and keyboard dialogs fit desktop tablet and both mobile widths', async () => {
      for (const width of [1440, 1024, 390, 430]) {
        await companyPage.setViewportSize({ width, height: 1000 });
        for (const route of ['plans', `clients/${onboardingId}/features`, `clients/${onboardingId}/subscription`, `clients/${onboardingId}/account`, 'settings', 'audit']) {
          await companyPage.goto(`${base}/platform.html#/${route}`);
          const heading = route === 'plans' ? 'STANDARD' : route.endsWith('/features') ? 'Features / Controls' : route.endsWith('/subscription') ? 'Subscription management' : route.endsWith('/account') ? 'Account controls' : route === 'settings' ? 'Platform administrators' : 'Platform audit';
          await companyPage.getByRole('heading', { name: heading, exact: true }).waitFor();
          await companyPage.locator('.portal-content table tbody').first().waitFor();
          await companyPage.locator('.portal-content .portal-state').waitFor({ state: 'hidden' });
          assert.equal(await companyPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${route} overflow at ${width}`);
        }
        await companyPage.goto(`${base}/platform.html#/settings`); await companyPage.getByRole('button', { name: 'Invite administrator', exact: true }).click();
        const dialog = companyPage.getByRole('dialog'); await dialog.waitFor(); await companyPage.keyboard.press('Tab');
        assert.equal(await dialog.evaluate(el => el.contains(document.activeElement)), true, 'native dialog retains keyboard focus');
        assert.equal(await companyPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `dialog overflow ${width}`);
        await companyPage.keyboard.press('Escape'); await dialog.waitFor({ state: 'hidden' });
        await companyPage.screenshot({ path: path.join(screenshotDir, `reztro-platform01cb-settings-${width}.png`), fullPage: true });
      }
    });
    await step('F1 managed employee public identifiers on directory and both restaurant launch links', async () => {
      const alias = (await db.collection('restaurantTenants').doc(onboardingTenant).get()).data().restaurantAlias;
      const login = randomUUID() + '@example.invalid';
      const rate = db.collection('authRateLimits').doc(digest('ip:127.0.0.1'));
      const saved = await rate.get();
      const legacyNumber = 'F1-Long-Historical-Employee-Number';
      async function verifyDetails(surface, identifiers) {
        const details = surface.locator('details.identifier-details');
        await details.waitFor();
        assert.equal(await details.evaluate(element => element.open), false);
        for (const value of identifiers) {
          assert.equal(await details.getByText(value, { exact: true }).count(), 1);
          assert.equal(await surface.getByText(value, { exact: true }).filter({ visible: true }).count(), 0);
        }
        await details.locator('summary').click();
        for (const value of identifiers) await details.getByText(value, { exact: true }).waitFor();
        await details.locator('summary').click();
      }
      async function verifyCopy(page, surface, label, value) {
        await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
        await surface.getByRole('button', { name: 'Copy ' + label, exact: true }).click();
        await surface.getByRole('status').filter({ hasText: 'Copied' }).waitFor();
        assert.equal(await page.evaluate(() => navigator.clipboard.readText()), value);
      }
      try {
        await rate.delete();
        await companyPage.goto(base + '/platform.html#/clients/' + onboardingId + '/overview');
        await companyPage.getByRole('heading', { name: 'Account overview' }).waitFor();
        await companyPage.getByText(alias, { exact: true }).first().waitFor();
        await verifyDetails(companyPage, [onboardingTenant]);
        const platformViewport = companyPage.viewportSize();
        await companyPage.setViewportSize({ width: 1440, height: 1000 });
        await companyPage.screenshot({ path: path.join(screenshotDir, 'f1-v1-platform.png'), animations: 'disabled', fullPage: true });
        if (platformViewport) await companyPage.setViewportSize(platformViewport);
        const created = await browserCall(ownerPage, 'POST', '/api/staff/' + onboardingTenant, { name: 'Pramila', employeeId: legacyNumber });
        assert.equal(created.status, 201);
        const employee = created.data.staff;
        assert.match(employee.employeeAlias, /^PRAM\d{2,4}$/);
        const result = await browserCall(ownerPage, 'POST', '/api/access/employees/' + employee.id, { action: 'create', login, password,
          departments: { 'staff-dashboard': 'waiter', kitchen: 'kitchen' }, manageAccess: false, reason: 'Synthetic F1 enrollment' });
        assert.equal(result.status, 200);
        await db.collection('staff').doc().create({ restaurantId: onboardingTenant, name: 'Awaiting Alias', employeeId: 'LEGACY-PENDING' });
        await ownerPage.setViewportSize({ width: 1365, height: 900 });
        await ownerPage.getByTitle('Open profile').click();
        const profile = ownerPage.locator('.ps-data-cell').filter({ has: ownerPage.getByRole('button', { name: 'Copy Restaurant ID' }) });
        const profileId = profile.getByText(alias, { exact: true });
        await profileId.waitFor();
        assert.notEqual(await profileId.evaluate(element => getComputedStyle(element).color),
          await ownerPage.locator('.ps-drawer').evaluate(element => getComputedStyle(element).backgroundColor));
        await verifyDetails(profile, [onboardingTenant]);
        await ownerPage.screenshot({ path: path.join(screenshotDir, 'f1-v1-admin-profile.png'), animations: 'disabled' });
        await verifyCopy(ownerPage, profile, 'Restaurant ID', alias);
        await ownerPage.locator('.ps-header__close').click();
        await ownerPage.locator('.sidebar-nav button').filter({ hasText: 'Staff Mng' }).click();
        const directoryRow = ownerPage.getByRole('row').filter({ hasText: 'Pramila' });
        await directoryRow.getByText(employee.employeeAlias, { exact: true }).waitFor();
        await verifyDetails(directoryRow, [legacyNumber]);
        const pending = ownerPage.getByRole('row').filter({ hasText: 'Awaiting Alias' });
        await pending.getByText('LEGACY-PENDING', { exact: true }).waitFor();
        await pending.getByText('Legacy ID', { exact: true }).waitFor();
        await ownerPage.screenshot({ path: path.join(screenshotDir, 'f1-v1-staff-directory.png'), animations: 'disabled' });
        await verifyCopy(ownerPage, directoryRow, 'Employee ID', employee.employeeAlias);
        await ownerPage.getByRole('button', { name: 'Access Management', exact: true }).click();
        await ownerPage.getByLabel('Search employees').fill(employee.employeeAlias);
        const accessRow = ownerPage.getByRole('row').filter({ hasText: 'Pramila' });
        await accessRow.getByText(employee.employeeAlias, { exact: true }).waitFor();
        await verifyDetails(accessRow, [legacyNumber]);
        await ownerPage.getByLabel('Search employees').fill(legacyNumber);
        await accessRow.getByText(employee.employeeAlias, { exact: true }).waitFor();
        await ownerPage.getByLabel('Search employees').fill(employee.employeeAlias);
        await ownerPage.screenshot({ path: path.join(screenshotDir, 'f1-admin-alias.png') });
        for (const [entry, label] of [['kitchen', 'Kitchen'], ['staff-dashboard', 'Staff']]) {
          const href = await ownerPage.getByRole('link', { name: label + ' sign-in link' }).getAttribute('href');
          assert.equal(new URL(href).searchParams.get('restaurantAlias'), alias);
          const page = await pageFor('f1-' + entry);
          await page.goto(href);
          await page.getByLabel('Login', { exact: true }).fill(login);
          await page.getByLabel('Password', { exact: true }).fill(password);
          await page.locator('button[type=submit]').click();
          if (entry === 'kitchen') await page.getByRole('button', { name: 'Open staff profile' }).click();
          else await page.getByTitle('View profile details').first().click();
          await page.getByText(alias, { exact: true }).first().waitFor();
          await page.getByText(employee.employeeAlias, { exact: true }).first().waitFor();
          await verifyDetails(page, [onboardingTenant, legacyNumber]);
          assert.equal((await browserCall(page, 'GET', '/api/auth/session')).data.principal.staffId, employee.id);
          await page.screenshot({ path: path.join(screenshotDir, 'f1-' + entry + '-alias.png'), animations: 'disabled' });
        }
      } finally { if (saved.exists) await rate.set(saved.data()); else await rate.delete(); }
    });
    await step('01B portal recovers a real network failure and revocation returns to verified login', async () => {
      await companyPage.context().setOffline(true); await companyPage.evaluate(() => { location.hash = '/dashboard'; });
      await companyPage.getByRole('button', { name: 'Retry', exact: true }).waitFor();
      await companyPage.context().setOffline(false); await companyPage.getByRole('button', { name: 'Retry', exact: true }).click();
      await companyPage.getByRole('heading', { name: 'Dashboard', exact: true }).waitFor();
      const userRef = db.collection('platformUsers').doc(digest(companyLogin)); const user = (await userRef.get()).data();
      await userRef.update({ version: user.version + 1 }); await companyPage.reload();
      await companyPage.getByRole('button', { name: 'Sign in to Company Portal' }).waitFor();
      assert.equal((await browserCall(ownerPage, 'GET', '/api/auth/session')).status, 200);
    });
    await step('01B restaurant owner cannot unlock Company Portal via navigation or tampered browser state', async () => {
      const denied = await pageFor('owner-platform-denied', ownerPage.context()); await denied.goto(`${base}/platform.html`);
      await denied.getByRole('button', { name: 'Sign in to Company Portal' }).waitFor();
      await denied.evaluate(() => localStorage.setItem('platformRole', 'platform_admin')); await denied.reload();
      await denied.getByRole('button', { name: 'Sign in to Company Portal' }).waitFor();
      await denied.getByLabel('Platform email').fill(newOwnerLogin); await denied.getByLabel('Password', { exact: true }).fill(activationPassword);
      await denied.getByRole('button', { name: 'Sign in to Company Portal' }).click(); await denied.getByText('Invalid credentials', { exact: true }).waitFor();
      const status = await denied.evaluate(async () => (await fetch('/api/platform/dashboard', { headers: { 'X-Reztro-Client': 'platform' } })).status); assert.equal(status, 401);
      await denied.close(); delete pages['owner-platform-denied'];
    });
    await step('reloaded tabs reject replacement sessions across the five entries', async () => {
      // This second logical browser suite has its own disposable login quota.
      const rateRefs = ['ip:127.0.0.1', 'platform:ip:127.0.0.1'].map(key => db.collection('authRateLimits').doc(digest(key)));
      const savedRates = await Promise.all(rateRefs.map(ref => ref.get()));
      await Promise.all(rateRefs.map(ref => ref.delete()));
      try {
        const reviewOwner = randomUUID();
        const reviewLogin = reviewOwner + '@example.invalid';
        await db.collection('admins').doc(reviewOwner).create({ restaurantId: tenant, name: 'Continuity owner', restaurantTimezone: 'UTC' });
        await security.provision({ restaurantId: tenant, login: reviewLogin, password, role: 'owner', adminId: reviewOwner,
          reason: 'Disposable reload verification' }, null, true);
        accounts.continuityOwner = { login: reviewLogin };
        const roleEntries = [
          ['admin', page => page.getByPlaceholder('Enter email')],
          ['staff-dashboard', page => page.getByRole('button', { name: 'Secure Login' })],
          ['kitchen', page => page.getByRole('button', { name: 'Connect Kitchen Display' })],
          ['platform', page => page.getByRole('button', { name: 'Sign in to Company Portal' })],
        ];
        for (const [entry, signInControl] of roleEntries) {
          const name = 'continuity-' + entry;
          const tab = await pageFor(name);
          const platform = entry === 'platform';
          const authPath = platform ? '/api/platform/auth/' : '/api/auth/';
          const loginName = platform ? companyLogin : reviewLogin;
          const loginPath = authPath + (platform ? 'login' : 'admin-login');
          const storageKey = 'reztro:tab-binding:' + entry;
          if (platform) {
            await tab.goto(base + '/platform.html');
            await tab.getByLabel('Platform email').fill(loginName);
            await tab.getByLabel('Password', { exact: true }).fill(password);
            await signInControl(tab).click();
          } else {
            await signIn(tab, 'continuityOwner', entry);
          }
          const saved = await tab.waitForFunction(key => sessionStorage.getItem(key), storageKey);
          const binding = await saved.jsonValue();

          const check = () => tab.evaluate(async ({ entry, authPath, storageKey }) => {
            const response = await fetch(authPath + 'session', {
              headers: { 'X-Reztro-Client': entry, 'X-Reztro-Binding': sessionStorage.getItem(storageKey) },
            });
            const data = await response.json();
            return { status: response.status, binding: data.binding, code: data.code };
          }, { entry, authPath, storageKey });
          await tab.reload();
          const restored = await check();
          assert.equal(restored.status, 200);
          assert.equal(restored.binding, binding);
          await signInControl(tab).waitFor({ state: 'hidden' });
          assert.equal(await tab.evaluate(key => sessionStorage.getItem(key), storageKey), binding);

          const other = await pageFor(name + '-replacement', tab.context());
          await other.goto(base + '/' + entry + '.html');
          const replacement = await other.evaluate(async ({ entry, loginPath, loginName, password }) => {
            const result = await fetch(loginPath, { method: 'POST',
              headers: { 'X-Reztro-Client': entry, 'Content-Type': 'application/json' },
              body: JSON.stringify({ login: loginName, password }) });
            return { status: result.status, binding: (await result.json()).binding };
          }, { entry, loginPath, loginName, password });
          assert.equal(replacement.status, 200);
          assert.notEqual(replacement.binding, binding);

          await tab.reload();
          const rejected = await check();
          assert.equal(rejected.status, 401);
          assert.equal(rejected.code, 'SESSION_CHANGED');
          await signInControl(tab).waitFor();
          assert.equal(await tab.evaluate(key => sessionStorage.getItem(key), storageKey), binding);
          await other.close(); delete pages[name + '-replacement'];
          await tab.close(); delete pages[name];
        }

        const qrToken = randomBytes(16).toString('hex');
        await db.collection('tables').doc(randomUUID()).create({ restaurantId: tenant, tableName: 'Continuity QR', qrToken });
        const guest = await scan('continuity-guest', qrToken);
        const other = await pageFor('continuity-guest-replacement', guest.page.context());
        const enrolled = other.waitForResponse(r => r.url().endsWith('/api/sessions/join') && r.ok());
        await other.goto(base + '/menu.html?t=' + qrToken);
        assert.equal((await (await enrolled).json()).sessionId, guest.sessionId);
        await guest.page.reload();
        await guest.page.getByRole('heading', { name: 'Session Ended', exact: true }).waitFor();
        await guest.page.getByRole('button', { name: 'Rescan / Reload', exact: true }).click();
        await guest.page.getByPlaceholder('e.g. Akshay').waitFor();
        await other.close(); delete pages['continuity-guest-replacement'];
        await guest.page.close(); delete pages['continuity-guest'];
      } finally {
        await Promise.all(rateRefs.map((ref, index) => savedRates[index].exists ? ref.set(savedRates[index].data()) : ref.delete()));
      }
    });
    await step('no browser exception, credential persistence or foreign-tenant request is concealed', async () => {
      assert.deepEqual(pageErrors, []);
      const unexpected = apiResponses.filter(r => r.status >= 400 && r.status !== 401 && !expectedFailures.has(`${r.name}:${r.status}:${new URL(r.url).pathname}`) && !(r.status === 403 && ((r.name === 'kitchen' && r.url.includes('/admin/profile/')) || (r.name === 'guest' && /\/(promos|tables\/active)\//.test(r.url)))));
      assert.deepEqual(unexpected.map(r => ({ client: r.name, status: r.status, route: new URL(r.url).pathname.split('/').slice(0,4).join('/') })), []);
      for (const name of ['admin', 'staff', 'kitchen', 'kitchen-peer', 'guest', 'cashier']) {
        assert.ok(handshakes.some(h => h.name === name && h.auth.client === (['staff', 'cashier'].includes(name) ? 'staff-dashboard' : name === 'kitchen-peer' ? 'kitchen' : name) && /^[a-f0-9]{64}$/.test(h.auth.csrfToken)));
      }
      assert.ok(handshakes.some(h => h.name === 'guest' && h.auth.sessionId === sid));
      assert.equal(requests.some(r => r.url.includes(foreign) || r.url.includes('/forged')), false);
      for (const page of Object.values(pages)) {
        const stored = await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }));
        assert.equal(stored.includes(password), false); assert.equal(/csrfToken|passwordHash|reztro_(?:auth|admin|staff|kitchen|platform|guest_)/.test(stored), false);
      }
    });
  } finally {

    await browser?.close(); await application?.close(); await runtime.close();
    fs.rmSync(buildDir, { recursive: true, force: true });
  }
});
