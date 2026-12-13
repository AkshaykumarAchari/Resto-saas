'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { compileFunction } = require('node:vm');

// Reuse the guarded production-entry harness and the original F1 employee fixture.
const filename = path.join(__dirname, 'frontend-security.test.cjs');
const original = fs.readFileSync(filename, 'utf8');
const gate = '  async function step(name, fn) {';
const anchor = "    await step('01B portal recovers a real network failure and revocation returns to verified login'";
const prerequisites = [
  '01B separate Company Portal verifies platform login and real empty dashboard',
  '01B Add Client UI creates pending draft, explicit approval generates permanent tenant',
  '01B secure owner activation and first-login setup preserve the generated restaurant ID',
  'F1 managed employee public identifiers on directory and both restaurant launch links',
];
assert.equal(original.split(gate).length, 2);
assert.equal(original.split(anchor).length, 2);
const injection = '    await (' + verifyPresence.toString() + ')({ step, until, assert, browserCall, ownerPage, companyPage, db, pages, password, path, screenshotDir, onboardingTenant, socketRoutes });\n';
const source = original.split(anchor)[0].replace(gate, gate +
  '\n    if (!name.startsWith("Presence ") && !' + JSON.stringify(prerequisites) + '.includes(name)) return;') +
  injection + original.slice(original.lastIndexOf('  } finally {'));
compileFunction(source, ['require', '__dirname'], { filename })(createRequire(filename), __dirname);

async function verifyPresence({ step, until, assert, browserCall, ownerPage, companyPage, db, pages, password, path, screenshotDir, onboardingTenant, socketRoutes }) {
  const staff = pages['f1-staff-dashboard'];
  const kitchen = pages['f1-kitchen'];
  const directory = ownerPage.locator('.sidebar-nav button').filter({ hasText: 'Staff Mng' });
  const row = ownerPage.getByRole('row').filter({ hasText: 'Pramila' });
  const unresolved = ownerPage.getByRole('row').filter({ hasText: 'Awaiting Alias' });
  const staffId = (await browserCall(staff, 'GET', '/api/auth/session')).data.principal.staffId;
  const employee = db.collection('staff').doc(staffId);
  const original = (await employee.get()).data();
  const login = (await db.collection('authUsers').doc((await browserCall(staff, 'GET', '/api/auth/session')).data.principal.userId).get()).data().login;
  const route = '/api/staff-presence/' + onboardingTenant;
  const kitchenUrl = kitchen.url();
  const status = async (label, timeout = 26_000) => {
    await ownerPage.bringToFront();
    await row.getByText(label, { exact: true }).waitFor({ timeout });
  };
  const picture = filename => ownerPage.screenshot({ path: path.join(screenshotDir, filename), animations: 'disabled' });

  await step('Presence shows both actual sign-ins and keeps historical staff data', async () => {
    assert.equal(original.isActive, false);
    await directory.click();
    await status('Online — Staff & Kitchen', 55_000);
    await unresolved.getByText('Offline', { exact: true }).waitFor();
    assert.equal(await row.getByText('Active Today', { exact: true }).count(), 0);
    assert.equal(await row.locator('details.identifier-details').evaluate(details => details.open), false);
    const view = await browserCall(ownerPage, 'GET', route);
    assert.equal(view.status, 200);
    assert.deepEqual(view.data, { status: 'verified', online: [{ staffId, applications: ['staff-dashboard', 'kitchen'] }] });
    assert.equal((await browserCall(kitchen, 'GET', route)).status, 403);
    assert.equal((await browserCall(staff, 'GET', route)).status, 403);
    assert.equal((await browserCall(companyPage, 'GET', route)).status, 400);
    await picture('presence-both.png');
  });

  await step('Presence survives real refresh and secure reconnect without renewing authentication', async () => {
    const before = (await browserCall(kitchen, 'GET', '/api/auth/session')).data.principal.expiresAt;
    const oldRoute = socketRoutes.get('f1-kitchen');
    assert.ok(oldRoute);
    await kitchen.reload();
    await kitchen.getByRole('button', { name: 'Open staff profile' }).waitFor();
    assert.equal((await browserCall(kitchen, 'GET', '/api/auth/session')).data.principal.expiresAt, before);
    await status('Online — Staff & Kitchen');
    await until(() => socketRoutes.has('f1-kitchen') && socketRoutes.get('f1-kitchen') !== oldRoute, 'fresh Kitchen socket after reload');
    await kitchen.context().setOffline(true);
    socketRoutes.get('f1-kitchen').close();
    try {
      await status('Online — Staff');
      await picture('presence-staff.png');
    } finally {
      await kitchen.context().setOffline(false);
    }
    await status('Online — Staff & Kitchen');
    assert.equal((await browserCall(kitchen, 'GET', '/api/auth/session')).data.principal.expiresAt, before);
  });

  await step('Presence follows logout scopes and browser closure', async () => {
    assert.equal((await browserCall(kitchen, 'POST', '/api/auth/logout', {})).status, 200);
    await status('Online — Staff');
    assert.equal((await browserCall(staff, 'POST', '/api/auth/logout-all', {})).status, 200);
    await status('Offline');
    await picture('presence-offline.png');

    await kitchen.goto(kitchenUrl);
    await kitchen.getByLabel('Login', { exact: true }).fill(login);
    await kitchen.getByLabel('Password', { exact: true }).fill(password);
    await kitchen.locator('button[type=submit]').click();
    await status('Online — Kitchen');
    await picture('presence-kitchen.png');
    await kitchen.context().close();
    delete pages['f1-kitchen'];
    await status('Offline');
  });

  await step('Presence UI shows unavailable and recovers without refetching the roster', async () => {
    const rosterPath = '/api/staff/' + onboardingTenant;
    let rosterReads = 0;
    const countReads = request => { if (new URL(request.url()).pathname === rosterPath) rosterReads++; };
    ownerPage.on('request', countReads);
    await ownerPage.route('**' + route, intercepted => intercepted.abort('internetdisconnected'));
    try {
      await status('Presence unavailable');
      assert.equal(await row.getByText('Offline', { exact: true }).count(), 0);
      assert.equal(await ownerPage.getByText('Your changes may not have been saved', { exact: false }).count(), 0);
      await picture('presence-unavailable.png');
    } finally {
      await ownerPage.unroute('**' + route);
    }
    await status('Offline');
    await ownerPage.route('**' + route, intercepted => intercepted.fulfill({
      json: { status: 'verified', online: [{ staffId, applications: 'kitchen' }] },
    }));
    try {
      await status('Presence unavailable');
    } finally {
      await ownerPage.unroute('**' + route);
    }
    await status('Offline');
    ownerPage.off('request', countReads);
    assert.equal(rosterReads, 0);
    assert.deepEqual((await employee.get()).data(), original);
  });
}
