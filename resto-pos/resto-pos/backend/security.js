'use strict';

// Authentication is independent of business handlers. Importing this module is inert.
const crypto = require('node:crypto');
const { promisify } = require('node:util');
const scrypt = promisify(crypto.scrypt);
const PASSWORD_OPTIONS = Object.freeze({ N: 131072, r: 8, p: 1, maxmem: 256 * 1024 * 1024 });
const PLATFORM_ROLES = Object.freeze({ platform_admin: Object.freeze(['platform.clients.read', 'platform.clients.manage', 'platform.tenants.manage', 'platform.configuration.read', 'platform.subscriptions.manage', 'platform.entitlements.manage']) });
const PLATFORM_CAPABILITIES = Object.freeze([...PLATFORM_ROLES.platform_admin, 'platform.admins.read', 'platform.admins.invite', 'platform.admins.capabilities', 'platform.admins.deactivate', 'platform.admins.recover', 'platform.audit.read']);
function platformCapabilities(user) {
  if (!user || !Object.hasOwn(PLATFORM_ROLES, user.role)) fail(403, 'FORBIDDEN', 'Unknown platform authority');
  // Legacy records retain exactly their accepted scope; never implicitly gain new rights.
  const assigned = user.capabilities === undefined ? PLATFORM_ROLES[user.role] : user.capabilities;
  if (!Array.isArray(assigned) || assigned.some(c => !PLATFORM_CAPABILITIES.includes(c)) || new Set(assigned).size !== assigned.length) fail(403, 'FORBIDDEN', 'Invalid platform capability assignment');
  return Object.freeze([...assigned]);
}
const { PLANS, currentSubscription, effectiveFeatures } = require('./platform-configuration');
const { DEPARTMENT_ROLES, departmentRole, createEmployeeAccess } = require('./employee-access');
const publicIds = require('./public-identifiers');
const SESSION_MS = 4 * 60 * 60 * 1000;
const RESTAURANT_APPLICATIONS = Object.freeze({
  admin: ['admin', 'report.read', 'catalog.manage', 'layout.manage', 'assignment.manage'],
  'staff-dashboard': ['order.create', 'payment.settle', 'service.request'],
  kitchen: ['kitchen.update'],
});
const APPLICATION_COOKIES = Object.freeze({ admin: 'admin', 'staff-dashboard': 'staff', kitchen: 'kitchen', platform: 'platform' });
const ROLES = Object.freeze({
  owner: ['admin', 'access.manage', 'catalog.manage', 'layout.manage', 'staff.manage', 'staff.read', 'assignment.manage', 'report.read', 'billing.manage', 'bill.read', 'order.read', 'order.create', 'kitchen.update', 'payment.request', 'payment.settle', 'session.close', 'notification.manage'],
  manager: ['catalog.manage', 'layout.manage', 'staff.read', 'assignment.manage', 'report.read', 'bill.read', 'order.read', 'order.create', 'kitchen.update', 'payment.request', 'payment.settle', 'session.close', 'notification.manage'],
  waiter: ['table.assigned', 'bill.read', 'order.read', 'order.create', 'payment.request'],
  kitchen: ['order.read', 'kitchen.update'],
  cashier: ['bill.read', 'order.read', 'payment.request', 'payment.settle'],
  helper: ['table.assigned', 'order.read', 'service.request'],
  cleaner: ['table.assigned', 'service.request'],
  guest: ['menu.read', 'bill.read', 'order.create', 'payment.request', 'service.request'],
});

class SecurityError extends Error {
  constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}
const fail = (status, code, message) => { throw new SecurityError(status, code, message); };
const digest = value => crypto.createHash('sha256').update(value).digest('hex');
const token = () => crypto.randomBytes(32).toString('hex');
function isIdentifier(value) { return typeof value === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(value); }
function identifier(value) {
  if (!isIdentifier(value)) fail(400, 'INVALID_INPUT', 'Invalid resource identifier');
  return value;
}
function loginName(value) {
  if (typeof value !== 'string' || value.length < 3 || value.length > 254 || /[\s\x00-\x1f]/.test(value)) fail(400, 'INVALID_INPUT', 'A valid login is required');
  return value.toLowerCase();
}
function passwordInput(value) {
  if (typeof value !== 'string' || value.length < 12 || Buffer.byteLength(value) > 256) fail(400, 'INVALID_INPUT', 'Password must contain at least 12 characters and at most 256 bytes');
}
let activeHashes = 0;
async function derive(password, salt) {
  if (activeHashes >= 2) fail(503, 'BUSY', 'Authentication is temporarily busy; please retry');
  activeHashes++;
  try { return await scrypt(password, salt, 64, PASSWORD_OPTIONS); }
  finally { activeHashes--; }
}
async function hashPassword(password) {
  passwordInput(password);
  const salt = crypto.randomBytes(16).toString('hex');
  return `scrypt$131072$8$1$${salt}$${(await derive(password, salt)).toString('hex')}`;
}
async function verifyPassword(password, stored) {
  if (typeof password !== 'string' || Buffer.byteLength(password) > 256) return false;
  const match = typeof stored === 'string' && /^scrypt\$131072\$8\$1\$([a-f0-9]{32})\$([a-f0-9]{128})$/.exec(stored);
  // Missing/legacy accounts still perform the same expensive operation. Never compare plaintext.
  const salt = match ? match[1] : '00000000000000000000000000000000';
  const actual = await derive(password, salt);
  const expected = match ? Buffer.from(match[2], 'hex') : Buffer.alloc(64);
  return crypto.timingSafeEqual(actual, expected) && Boolean(match);
}
function capabilities(role, grants = []) {
  if (!Object.hasOwn(ROLES, role) || !Array.isArray(grants) || grants.some(g => g !== 'payment.settle') ||
      (grants.length && role !== 'waiter')) fail(403, 'FORBIDDEN', 'Access denied');
  return Object.freeze([...new Set([...ROLES[role], ...grants])]);
}
function legacyDepartments(member) {
  const authority = capabilities(member.role, member.grants);
  return Object.fromEntries(Object.entries(RESTAURANT_APPLICATIONS)
    .filter(([, allowed]) => allowed.some(capability => authority.includes(capability)))
    .map(([app]) => [app, app === 'kitchen' ? 'kitchen' :
      app === 'staff-dashboard' && member.role === 'waiter' && member.grants?.includes('payment.settle') ? 'waiter-cashier' : member.role]));
}
function restaurantAuthority(member, application) {
  if (member.departmentGrants === undefined) return { role: member.role, authority: capabilities(member.role, member.grants) };
  const choice = member.departmentGrants?.[application];
  if (!DEPARTMENT_ROLES[application]?.includes(choice)) fail(403, 'FORBIDDEN', 'This account does not have access to this application');
  const [role, grants] = departmentRole(choice);
  const authority = capabilities(role, grants).filter(capability => application !== 'staff-dashboard' ||
    !['catalog.manage', 'layout.manage', 'staff.read', 'assignment.manage', 'report.read', 'kitchen.update', 'notification.manage'].includes(capability));
  if (application === 'admin' && member.manageAccess === true) authority.push('access.manage');
  return { role, authority };
}
function requireCapability(principal, capability) {
  if (!principal) fail(401, 'UNAUTHENTICATED', 'Authentication required');
  if (!principal.capabilities.includes(capability)) fail(403, 'FORBIDDEN', 'Access denied');
}
function parseCookies(header) {
  const result = Object.create(null);
  for (const pair of String(header || '').split(';')) {
    const index = pair.indexOf('=');
    if (index < 1) continue;
    const key = pair.slice(0, index).trim();
    if (Object.hasOwn(result, key)) fail(401, 'UNAUTHENTICATED', 'Invalid session');
    result[key] = pair.slice(index + 1).trim();
  }
  return result;
}

function createSecurity({ db, config, now = Date.now, realm = 'restaurant' }) {
  if (!['restaurant', 'platform'].includes(realm)) throw new Error('Unknown security realm');
  const platform = realm === 'platform';
  const users = platform ? 'platformUsers' : 'authUsers';
  const sessions = platform ? 'platformSessions' : 'authSessions';
  const auditCollection = platform ? 'platformAudit' : 'securityAudit';
  const cookieNameFor = application => `${config.local ? '' : '__Host-'}reztro_${APPLICATION_COOKIES[application]}`;
  const guestCookieName = id => `${config.local ? '' : '__Host-'}reztro_guest_${identifier(id)}`;
  const cookieOptions = { httpOnly: true, secure: !config.local, sameSite: 'strict', path: '/', maxAge: SESSION_MS };
  const csrfFor = raw => crypto.createHmac('sha256', raw).update('reztro-csrf-v1').digest('hex');
  const bindingFor = raw => crypto.createHmac('sha256', raw).update('reztro-tab-session-v1').digest('hex');
  function checkBinding(req, raw, bootstrap) {
    const expected = req.headers['x-reztro-binding'];
    // Direct clients may authenticate each request without pinning a browser tab.
    if (expected === undefined || (bootstrap && expected === 'unbound')) return;
    if (typeof raw !== 'string' || expected !== bindingFor(raw)) {
      fail(401, 'SESSION_CHANGED', "This tab\'s session changed. Sign in again or rescan the table QR.");
    }
  }
  const auditData = (event, principal, outcome) => ({
    event, outcome, actorKind: principal?.kind || realm, actorId: principal?.userId || null, restaurantId: principal?.restaurantId || null,
    createdAt: new Date(now()),
  });
  async function audit(event, principal, outcome = 'allowed') {
    await db.collection(auditCollection).add(auditData(event, principal, outcome));
  }
  function origin(req) {
    if (!config.origins.includes(req.headers.origin)) fail(403, 'ORIGIN_REJECTED', 'Request origin is not allowed');
  }
  function selectedApplication(req) {
    const application = req.headers['x-reztro-client'];
    if (platform) {
      if (application !== undefined && application !== 'platform') fail(403, 'FORBIDDEN', 'Use a platform session');
      return 'platform';
    }
    if (typeof application === 'string' && (application === 'guest' || Object.hasOwn(RESTAURANT_APPLICATIONS, application))) return application;
    if (application === undefined) fail(401, 'UNAUTHENTICATED', 'Select an application and sign in');
    fail(400, 'INVALID_INPUT', 'Invalid application');
  }
  function sessionApplication(record, expected) {
    const application = platform ? 'platform' : record.application;
    const invalid = platform ? record.application !== undefined && record.application !== 'platform'
      : typeof application !== 'string' || !Object.hasOwn(RESTAURANT_APPLICATIONS, application);
    if (invalid || (expected !== undefined && expected !== application)) {
      fail(401, 'UNAUTHENTICATED', 'Sign in to this application');
    }
    return application;
  }
  function requireApplicationAccess(application, authority) {
    if (!RESTAURANT_APPLICATIONS[application]?.some(capability => authority.includes(capability))) {
      fail(403, 'FORBIDDEN', 'This account does not have access to this application');
    }
  }
  function csrf(req, raw) {
    origin(req);
    const supplied = req.headers['x-reztro-csrf'];
    if (typeof supplied !== 'string' || !/^[a-f0-9]{64}$/.test(supplied) ||
        !crypto.timingSafeEqual(Buffer.from(supplied), Buffer.from(csrfFor(raw)))) {
      fail(403, 'CSRF_REJECTED', 'Refresh the session before trying again');
    }
  }
  async function limit(key, maximum = 20) {
    const ref = db.collection('authRateLimits').doc(digest(platform ? `platform:${key}` : key));
    await db.runTransaction(async tx => {
      const snap = await tx.get(ref);
      const previous = snap.data();
      const current = now();
      const reset = !previous || previous.until.toMillis() <= current;
      const count = reset ? 1 : previous.count + 1;
      if (count > maximum) fail(429, 'RATE_LIMITED', 'Too many attempts; try again later');
      tx.set(ref, { count, until: reset ? new Date(current + 15 * 60 * 1000) : previous.until });
    });
  }
  async function tenantState(restaurantId, read = ref => ref.get(), allowSuspended = false) {
    const doc = await read(db.collection('restaurantTenants').doc(identifier(restaurantId)));
    if (!doc.exists) {
      if (restaurantId.startsWith('rst_')) fail(401, 'TENANT_UNAVAILABLE', 'Restaurant access is unavailable');
      return {}; // Explicit legacy unmanaged compatibility; never create or rewrite here.
    }
    const tenant = doc.data();
    if (tenant.restaurantId !== restaurantId || (tenant.status !== 'active' && !(allowSuspended && tenant.status === 'suspended')) ||
        !['incomplete', 'complete'].includes(tenant.setupStatus)) {
      fail(401, 'TENANT_UNAVAILABLE', 'Restaurant access is unavailable');
    }
    const record = (await read(db.collection('tenantSubscriptions').doc(restaurantId))).data();
    if (!record || record.restaurantId !== restaurantId) fail(401, 'TENANT_UNAVAILABLE', 'Subscription requires reconciliation');
    const subscription = currentSubscription(record, new Date(now()).toISOString().slice(0, 10));
    if (!Object.hasOwn(PLANS, subscription.plan)) fail(401, 'TENANT_UNAVAILABLE', 'Subscription requires reconciliation');
    return { ...(tenant.restaurantAlias ? { restaurantAlias: tenant.restaurantAlias } : {}), setupStatus: tenant.setupStatus, features: effectiveFeatures(subscription.plan, tenant.entitlementOverrides, subscription.subscriptionStatus === 'configured') };
  }
  async function profileFor(membership, read = ref => ref.get()) {
    const field = membership.adminId ? 'adminId' : 'staffId';
    const collection = field === 'adminId' ? 'admins' : 'staff';
    const id = identifier(membership[field]);
    const record = await read(db.collection(collection).doc(id));
    if (!record.exists || record.data().restaurantId !== membership.restaurantId || record.data().disabled === true) {
      fail(401, 'UNAUTHENTICATED', 'Invalid or expired session');
    }
    // Historical operational isActive means presence, not permission to authenticate.
    return { id, name: record.data().name || '', restaurantName: record.data().restaurantName || '', employeeId: record.data().employeeId || '',
      ...(field === 'staffId' && record.data().employeeAlias ? { employeeAlias: record.data().employeeAlias } : {}),
      ...(typeof record.data().phone === 'string' ? { phone: record.data().phone } : {}) };
  }
  async function principalFrom(record, sessionId, read = ref => ref.get(), allowSuspended = false) {
    const application = sessionApplication(record);
    if (platform) {
      const user = await read(db.collection(users).doc(record.userId)), data = user.data();
      if (!data || data.enabled !== true || data.version !== record.userVersion || !Object.hasOwn(PLATFORM_ROLES, data.role)) fail(401, 'UNAUTHENTICATED', 'Invalid or expired platform session');
      return Object.freeze({ kind: 'platform', application, userId: user.id, role: data.role, capabilities: platformCapabilities(data), userVersion: data.version,
        profile: Object.freeze({ name: data.name || '' }), sessionId, expiresAt: record.expiresAt.toMillis(), authenticated: true, revoked: false });
    }
    const [user, membership] = await Promise.all([
      read(db.collection('authUsers').doc(record.userId)),
      read(db.collection('memberships').doc(record.membershipId)),
    ]);
    const u = user.data(); const m = membership.data();
    if (!u || !m || u.enabled !== true || m.enabled !== true || u.version !== record.userVersion ||
        m.version !== record.membershipVersion || m.userId !== record.userId || m.restaurantId !== record.restaurantId) {
      fail(401, 'UNAUTHENTICATED', 'Invalid or expired session');
    }
    const profile = await profileFor(m, read);
    const tenant = await tenantState(m.restaurantId, read, allowSuspended);
    const { role, authority } = restaurantAuthority(m, application);
    requireApplicationAccess(application, authority);
    return Object.freeze({ ...tenant, kind: 'staff', application, userId: user.id, membershipId: membership.id,
      restaurantId: m.restaurantId, role, capabilities: authority.filter(c => tenant.features?.kds.enabled !== false || (c !== 'kitchen.update' && !(role === 'kitchen' && c === 'order.read'))),
      staffId: m.staffId || null, adminId: m.adminId || null, profile: Object.freeze(profile),
      sessionId, expiresAt: record.expiresAt.toMillis(), authenticated: true, revoked: false });
  }
  async function authenticate(raw, allowSuspended = false, expectedApplication) {
    if (typeof raw !== 'string' || !/^[a-f0-9]{64}$/.test(raw)) fail(401, 'UNAUTHENTICATED', 'Authentication required');
    const snap = await db.collection(sessions).doc(digest(raw)).get();
    const record = snap.data();
    if (!record || record.revokedAt || !record.expiresAt || record.expiresAt.toMillis() <= now()) {
      fail(401, 'UNAUTHENTICATED', 'Invalid or expired session');
    }
    sessionApplication(record, expectedApplication);
    return principalFrom(record, snap.id, undefined, allowSuspended);
  }
  async function fromRequest(req, { paymentRecovery = false, guestReceipt = false, bootstrap = false } = {}) {
    const application = selectedApplication(req);
    if (application === 'guest') {
      if (!req.headers['x-reztro-session']) fail(401, 'UNAUTHENTICATED', 'Rescan the table QR');
      const tableSessionId = identifier(req.headers['x-reztro-session']);
      const raw = parseCookies(req.headers.cookie)[guestCookieName(tableSessionId)];
      checkBinding(req, raw, bootstrap || guestReceipt);
      return { raw, principal: await authenticateGuest(raw, tableSessionId, guestReceipt) };
    }
    const raw = parseCookies(req.headers.cookie)[cookieNameFor(application)];
    checkBinding(req, raw, bootstrap);
    const principal = await authenticate(raw, paymentRecovery, application);
    return { raw, principal };
  }
  function publicPrincipal(principal) {
    return { kind: principal.kind, application: principal.application, userId: principal.userId, restaurantId: principal.restaurantId, role: principal.role,
      ...(principal.restaurantAlias ? { restaurantAlias: principal.restaurantAlias } : {}),
      capabilities: principal.capabilities, staffId: principal.staffId, adminId: principal.adminId,
      tableSessionId: principal.tableSessionId, tableDocId: principal.tableDocId,
      profile: principal.profile, expiresAt: principal.expiresAt, ...(principal.setupStatus ? { setupStatus: principal.setupStatus } : {}) };
  }
  function sessionResponse(principal, raw) {
    return { principal: publicPrincipal(principal), csrfToken: csrfFor(raw), binding: bindingFor(raw) };
  }
  async function employeeSessionResponse(principal, raw) {
    const result = sessionResponse(principal, raw);
    if (principal.kind !== 'staff' || !['staff-dashboard', 'kitchen'].includes(principal.application)) return result;
    const tenant = db.collection('restaurantTenants').doc(principal.restaurantId);
    const restaurant = (await tenant.get()).data();
    let name = restaurant?.restaurantId === principal.restaurantId ? restaurant.restaurantName : undefined;
    if (!name) {
      const profiles = await db.collection('admins').where('restaurantId', '==', principal.restaurantId).get();
      const names = new Set(profiles.docs.map(doc => doc.data().restaurantName).filter(value => typeof value === 'string' && value.trim()));
      if (names.size === 1) [name] = names;
    }
    result.principal.profile = { ...result.principal.profile, restaurantName: name || '' };
    return result;
  }
  async function issueGuest(tableSessionId, qrToken, res, enrollmentId, req) {
    if (platform) fail(403, 'FORBIDDEN', 'Restaurant realm required');
    identifier(tableSessionId);
    if (enrollmentId !== undefined) identifier(enrollmentId);
    const raw = enrollmentId ? crypto.createHmac('sha256', config.jwtSecret).update(JSON.stringify(['guest-enrollment-v1', tableSessionId, qrToken, enrollmentId])).digest('hex') : token();
    const ref = db.collection('guestCapabilities').doc(digest(raw));
    await db.runTransaction(async tx => {
      const session = await tx.get(db.collection('tableSessions').doc(tableSessionId));
      const data = session.data();
      if (!data || data.status !== 'active') fail(403, 'SESSION_CLOSED', 'Rescan the table QR');
      const table = await tx.get(db.collection('tables').doc(identifier(data.tableDocId)));
      if (!table.exists || table.data().restaurantId !== data.restaurantId || typeof qrToken !== 'string' || table.data().qrToken !== qrToken) fail(403, 'FORBIDDEN', 'Invalid table QR');
      if (table.data().disabled || table.data().deletedAt || (table.data().activeSessionId && table.data().activeSessionId !== tableSessionId)) fail(403, 'FORBIDDEN', 'Invalid table QR');
      const tenant = await tenantState(data.restaurantId, ref => tx.get(ref));
      if (tenant.features?.qrOrdering.enabled === false) fail(403, 'FEATURE_UNAVAILABLE', 'QR enrollment is unavailable');
      const previous = await tx.get(ref);
      if (previous.exists) {
        const old = previous.data();
        if (old.revokedAt || old.expiresAt.toMillis() <= now() || old.tableSessionId !== tableSessionId) fail(401, 'UNAUTHENTICATED', 'Start a new QR scan');
      } else tx.create(ref, { restaurantId: data.restaurantId, tableSessionId, tableDocId: table.id,
        qrDigest: digest(qrToken), createdAt: new Date(now()), expiresAt: new Date(now() + SESSION_MS), revokedAt: null });
    });
    res.cookie(guestCookieName(tableSessionId), raw, cookieOptions);
    res.set('Cache-Control', 'no-store');
    const previous = parseCookies(req?.headers.cookie)[guestCookieName(tableSessionId)];
    return { ...sessionResponse(await authenticateGuest(raw, tableSessionId), raw),
      ...(previous && previous !== raw && /^[a-f0-9]{64}$/.test(previous) ? { previousBinding: bindingFor(previous) } : {}) };
  }
  async function authenticateGuest(raw, tableSessionId, allowClosed = false) {
    if (platform) fail(403, 'FORBIDDEN', 'Restaurant realm required');
    identifier(tableSessionId);
    if (typeof raw !== 'string' || !/^[a-f0-9]{64}$/.test(raw)) fail(401, 'UNAUTHENTICATED', 'Rescan the table QR');
    return guestPrincipal(digest(raw), tableSessionId, allowClosed);
  }
  async function guestPrincipal(id, tableSessionId, allowClosed, read = ref => ref.get()) {
    const ref = await read(db.collection('guestCapabilities').doc(id));
    const data = ref.data();
    if (!data || data.revokedAt || !data.expiresAt || data.expiresAt.toMillis() <= now() || data.tableSessionId !== tableSessionId) fail(401, 'UNAUTHENTICATED', 'Invalid or expired guest session');
    const [session, table] = await Promise.all([
      read(db.collection('tableSessions').doc(tableSessionId)), read(db.collection('tables').doc(data.tableDocId)),
    ]);
    if (!session.exists || !table.exists || table.data().disabled || table.data().deletedAt ||
        (session.data().status === 'active' && table.data().activeSessionId && table.data().activeSessionId !== tableSessionId) || session.data().restaurantId !== data.restaurantId ||
        session.data().tableDocId !== data.tableDocId || table.data().restaurantId !== data.restaurantId ||
        typeof table.data().qrToken !== 'string' || digest(table.data().qrToken) !== data.qrDigest ||
        (session.data().status !== 'active' && !(allowClosed && session.data().status === 'closed'))) fail(401, 'UNAUTHENTICATED', 'Rescan the table QR');
    const tenant = await tenantState(data.restaurantId, read);
    return Object.freeze({ kind: 'guest', application: 'guest', userId: ref.id, restaurantId: data.restaurantId, role: 'guest',
      capabilities: capabilities('guest').filter(c => tenant.features?.qrOrdering.enabled !== false || c !== 'order.create'), tableSessionId, tableDocId: data.tableDocId,
      tableSessionStatus: session.data().status,
      profile: Object.freeze({ tableName: session.data().tableName }), sessionId: ref.id,
      expiresAt: data.expiresAt.toMillis(), authenticated: true, revoked: false });
  }
  async function readPrincipal(tx, actor, allowClosed = false) {
    const current = actor.kind === 'guest' ? await guestPrincipal(actor.sessionId, actor.tableSessionId, allowClosed, ref => tx.get(ref)) : await revalidate(tx, actor);
    if (current.application !== actor.application || current.userId !== actor.userId ||
        current.restaurantId !== actor.restaurantId || current.membershipId !== actor.membershipId) fail(401, 'UNAUTHENTICATED', 'Invalid or expired session');
    return current;
  }
  async function revalidateGuestReceipt(tx, principal, tableSessionId) {
    if (platform || principal.kind !== 'guest' || principal.tableSessionId !== tableSessionId) fail(403, 'FORBIDDEN', 'Access denied');
    const fresh = await guestPrincipal(principal.sessionId, tableSessionId, true, ref => tx.get(ref));
    if (fresh.restaurantId !== principal.restaurantId || fresh.tableDocId !== principal.tableDocId) fail(403, 'FORBIDDEN', 'Access denied');
    return fresh;
  }
  // Reuse current identity/version/profile checks inside protected business commits.
  async function revalidate(tx, principal, sitting, table, { paymentRecovery = false, logoutAll = false } = {}) {
    const read = ref => tx.get(ref);
    const doc = await read(db.collection(principal.kind === 'guest' && !platform ? 'guestCapabilities' : sessions).doc(identifier(principal.sessionId)));
    const data = doc.data();
    if (!data || data.revokedAt || !data.expiresAt || data.expiresAt.toMillis() <= now()) fail(401, 'UNAUTHENTICATED', 'Invalid or expired session');
    if (platform || principal.kind === 'staff') {
      sessionApplication(data, principal.application);
      return principalFrom(data, doc.id, read, paymentRecovery || logoutAll);
    }
    const tenant = await tenantState(sitting.restaurantId, read);
    if (data.restaurantId !== sitting.restaurantId || data.tableSessionId !== principal.tableSessionId ||
        data.tableDocId !== sitting.tableDocId || digest(table.qrToken || '') !== data.qrDigest) fail(401, 'UNAUTHENTICATED', 'Rescan the table QR');
    return Object.freeze({ ...principal, capabilities: capabilities('guest').filter(c => tenant.features?.qrOrdering.enabled !== false || c !== 'order.create') });
  }
  async function login(req, res) {
    origin(req);
    const application = selectedApplication(req);
    if (application === 'guest') fail(403, 'FORBIDDEN', 'Use the table QR');
    await limit(`ip:${req.socket.remoteAddress}`);
    const login = loginName(req.body?.email || req.body?.login);
    await limit(`login:${login}`, 10);
    const userRef = db.collection(users).doc(digest(login));
    const snap = await userRef.get(); const user = snap.data();
    const valid = await verifyPassword(req.body?.password, user?.passwordHash);
    if (!valid || !user || user.enabled !== true) {
      await audit('login', null, 'denied');
      fail(401, 'INVALID_CREDENTIALS', 'Invalid credentials');
    }
    const membershipRef = platform ? null : db.collection('memberships').doc(user.membershipId);
    const member = membershipRef ? (await membershipRef.get()).data() : null;
    if (platform ? !Object.hasOwn(PLATFORM_ROLES, user.role) : !member || member.enabled !== true || member.userId !== snap.id) fail(401, 'INVALID_CREDENTIALS', 'Invalid credentials');
    if (req.body?.restaurantId !== undefined && (platform || req.body.restaurantId !== member.restaurantId)) fail(401, 'INVALID_CREDENTIALS', 'Invalid credentials for this restaurant');
    const alias = req.body?.restaurantAlias;
    if (alias !== undefined && (!['staff-dashboard', 'kitchen'].includes(application) || req.body?.restaurantId !== undefined || !publicIds.RESTAURANT.test(typeof alias === 'string' ? alias : ''))) {
      fail(401, 'INVALID_CREDENTIALS', 'Invalid credentials for this restaurant');
    }
    if (!platform && member.departmentGrants !== undefined && application !== 'admin' && req.body?.restaurantId === undefined && alias === undefined) {
      fail(400, 'RESTAURANT_REQUIRED', 'Enter your Restaurant ID or use the restaurant dashboard link');
    }
    const cookieName = cookieNameFor(application);
    const previous = parseCookies(req.headers.cookie)[cookieName];
    const previousRef = typeof previous === 'string' && /^[a-f0-9]{64}$/.test(previous)
      ? db.collection(sessions).doc(digest(previous)) : null;
    const raw = token(); const sessionRef = db.collection(sessions).doc(digest(raw));
    const record = { application, userId: snap.id, userVersion: user.version, createdAt: new Date(now()),
      expiresAt: new Date(now() + SESSION_MS), revokedAt: null,
      ...(!platform ? { membershipId: membershipRef.id, restaurantId: member.restaurantId, membershipVersion: member.version } : {}) };
    if (!platform) {
      requireApplicationAccess(application, restaurantAuthority(member, application).authority);
      await profileFor(member);
    }
    const replaced = await db.runTransaction(async tx => {
      const freshUser = await tx.get(userRef);
      const freshMember = membershipRef ? await tx.get(membershipRef) : null;
      if (freshUser.data()?.version !== user.version || freshUser.data()?.enabled !== true ||
          (platform ? freshUser.data()?.role !== user.role : freshMember.data()?.version !== member.version || freshMember.data()?.enabled !== true)) {
        fail(401, 'INVALID_CREDENTIALS', 'Invalid credentials');
      }
      if (alias !== undefined && await publicIds.resolve(tx, db, alias) !== member.restaurantId) fail(401, 'INVALID_CREDENTIALS', 'Invalid credentials for this restaurant');
      if (!platform) await tenantState(member.restaurantId, ref => tx.get(ref));
      const old = previousRef ? (await tx.get(previousRef)).data() : null;
      const sameApplication = old && (old.application === application || platform && old.application === undefined);
      if (sameApplication && !old.revokedAt) tx.update(previousRef, { revokedAt: new Date(now()) });
      tx.create(sessionRef, record);
      tx.create(db.collection(auditCollection).doc(), auditData('login', { userId: snap.id, kind: realm, restaurantId: member?.restaurantId }, 'allowed'));
      return Boolean(sameApplication);
    });
    const principal = await authenticate(raw, false, application);
    const response = await employeeSessionResponse(principal, raw);
    res.cookie(cookieName, raw, cookieOptions);
    res.set('Cache-Control', 'no-store');
    return { ok: true, restaurantId: principal.restaurantId, ...response,
      ...(replaced ? { previousBinding: bindingFor(previous) } : {}) };
  }
  async function logout(req, _res, all = false) {
    const { raw, principal } = await fromRequest(req);
    csrf(req, raw);
    if (all && principal.kind === 'guest') fail(403, 'FORBIDDEN', 'Access denied');
    const ref = all ? db.collection(users).doc(principal.userId) : db.collection(principal.kind === 'guest' && !platform ? 'guestCapabilities' : sessions).doc(principal.sessionId);
    await db.runTransaction(async tx => {
      if (all) {
        // Admission still requires an active tenant. An already-admitted voluntary
        // revocation may finish during suspension only with a current identity.
        const current = await revalidate(tx, principal, undefined, undefined, { logoutAll: true });
        if (current.userId !== principal.userId || current.membershipId !== principal.membershipId ||
            current.restaurantId !== principal.restaurantId) fail(401, 'UNAUTHENTICATED', 'Invalid or expired session');
      }
      const record = await tx.get(ref);
      if (!record.exists) fail(401, 'UNAUTHENTICATED', 'Invalid or expired session');
      if (!all && record.data().revokedAt) return;
      tx.update(ref, all ? { version: record.data().version + 1 } : { revokedAt: new Date(now()) });
      tx.create(db.collection(auditCollection).doc(), auditData(all ? 'logout_all' : 'logout', principal, 'allowed'));
    });
    // A delayed logout response must not replace a newer cookie from concurrent login.
    return { ok: true };
  }
  async function revalidateAccountManager(tx, actor) {
    if (actor.kind !== 'staff' || actor.application !== 'admin') fail(403, 'FORBIDDEN', 'Access denied');
    const current = await revalidate(tx, actor);
    if (current.userId !== actor.userId || current.membershipId !== actor.membershipId ||
        current.restaurantId !== actor.restaurantId) fail(403, 'FORBIDDEN', 'Access denied');
    requireCapability(current, 'access.manage');
    return current;
  }
  // Called only by the controlled operator CLI or authenticated owner endpoint.
  // Existing profiles are preserved. No public bootstrap/reset endpoint exists.
  async function provision(input, actor, bootstrap = false) {
    if (platform) fail(403, 'FORBIDDEN', 'Use controlled platform bootstrap');
    if (!bootstrap) requireCapability(actor, 'access.manage');
    if (!bootstrap && actor.role !== 'owner') fail(403, 'FORBIDDEN', 'Use Employee Access Management');
    const restaurantId = identifier(bootstrap ? input.restaurantId : actor.restaurantId);
    if (!bootstrap && input.restaurantId !== undefined && input.restaurantId !== restaurantId) fail(403, 'FORBIDDEN', 'Access denied');
    const login = loginName(input.login);
    if (input.role === 'guest' || !Object.hasOwn(ROLES, input.role)) fail(400, 'INVALID_INPUT', 'Choose an explicit staff role');
    if (bootstrap && input.role !== 'owner') fail(403, 'FORBIDDEN', 'Bootstrap provisions an owner only');
    const grants = input.cashier === true ? ['payment.settle'] : [];
    capabilities(input.role, grants);
    const reason = typeof input.reason === 'string' ? input.reason.trim() : '';
    if (reason.length < 8 || reason.length > 500) fail(400, 'INVALID_INPUT', 'A provisioning/reset reason is required');
    const profileField = input.role === 'owner' ? 'adminId' : 'staffId';
    const profileId = identifier(input[profileField]);
    const profileRef = db.collection(profileField === 'adminId' ? 'admins' : 'staff').doc(profileId);
    const passwordHash = await hashPassword(input.password);
    const userRef = db.collection('authUsers').doc(digest(login));
    const membershipRef = db.collection('memberships').doc(digest(`${userRef.id}:${restaurantId}`));
    await db.runTransaction(async tx => {
      const current = bootstrap ? null : await revalidateAccountManager(tx, actor);
      const [existing, profile, existingMember, employeeLinks] = await Promise.all([tx.get(userRef), tx.get(profileRef), tx.get(membershipRef),
        profileField === 'staffId' ? tx.get(db.collection('memberships').where('restaurantId', '==', restaurantId).where('staffId', '==', profileId)) : null]);
      if (!profile.exists || profile.data().restaurantId !== restaurantId) fail(403, 'FORBIDDEN', 'Access denied');
      if (existing.exists && existing.data().membershipId !== membershipRef.id) fail(409, 'ACCOUNT_CONFLICT', 'Account cannot be provisioned');
      const member = existingMember.data();
      if (existingMember.exists && (member?.restaurantId !== restaurantId || member?.userId !== userRef.id)) {
        fail(409, 'ACCOUNT_CONFLICT', 'Account cannot be provisioned');
      }
      if (member?.departmentGrants !== undefined || member?.adminId && (profileField !== 'adminId' || member.adminId !== profileId) ||
          member?.staffId && (profileField !== 'staffId' || member.staffId !== profileId) ||
          employeeLinks?.docs.some(link => link.id !== membershipRef.id)) fail(409, 'ACCOUNT_CONFLICT', 'Review the linked account before provisioning');
      tx.set(userRef, { login, passwordHash, enabled: true, membershipId: membershipRef.id,
        version: (existing.data()?.version || 0) + 1, updatedAt: new Date(now()) });
      tx.set(membershipRef, { userId: userRef.id, restaurantId, role: input.role, grants, enabled: true,
        [profileField]: profileId, version: (existingMember.data()?.version || 0) + 1 });
      // Remove only unsafe credential fields; retain the legacy profile/history.
      const { password, passwordHash: legacyHash, ...safeProfile } = profile.data();
      tx.set(profileRef, safeProfile);
      tx.create(db.collection('securityAudit').doc(), { ...auditData('account_provisioned', current, 'allowed'), targetUserId: userRef.id,
        ...(profileField === 'staffId' ? { targetStaffId: profileId } : {}), reason, restaurantId });
    });
    return { ok: true, userId: userRef.id };
  }
  async function disable(userId, actor, reason) {
    if (platform) fail(403, 'FORBIDDEN', 'Restaurant realm required');
    requireCapability(actor, 'access.manage');
    if (actor.role !== 'owner') fail(403, 'FORBIDDEN', 'Use Employee Access Management');
    identifier(userId);
    if (typeof reason !== 'string' || reason.trim().length < 8 || reason.length > 500) fail(400, 'INVALID_INPUT', 'An account change reason is required');
    await db.runTransaction(async tx => {
      const current = await revalidateAccountManager(tx, actor);
      const ref = db.collection('authUsers').doc(userId); const user = await tx.get(ref);
      if (!user.data()?.membershipId) fail(403, 'FORBIDDEN', 'Access denied');
      const member = await tx.get(db.collection('memberships').doc(user.data().membershipId));
      if (member.data()?.restaurantId !== current.restaurantId || member.data()?.userId !== userId) {
        fail(403, 'FORBIDDEN', 'Access denied');
      }
      if (member.data().role === 'owner') {
        const owners = await tx.get(db.collection('memberships').where('restaurantId', '==', current.restaurantId).where('role', '==', 'owner'));
        const alternatives = await Promise.all(owners.docs.filter(link => link.id !== member.id && link.data().enabled === true).map(async link => {
          const candidate = link.data();
          if (!isIdentifier(candidate.userId) || !isIdentifier(candidate.adminId) || candidate.departmentGrants !== undefined) return false;
          const [owner, profile] = await Promise.all([tx.get(db.collection('authUsers').doc(candidate.userId)), tx.get(db.collection('admins').doc(candidate.adminId))]);
          return owner.data()?.enabled === true && owner.data().membershipId === link.id &&
            /^scrypt\$131072\$8\$1\$[a-f0-9]{32}\$[a-f0-9]{128}$/.test(owner.data().passwordHash) &&
            profile.data()?.restaurantId === current.restaurantId && profile.data().disabled !== true;
        }));
        if (!alternatives.some(Boolean)) fail(409, 'OWNER_PROTECTED', 'At least one viable owner account must remain active');
      }
      tx.update(ref, { enabled: false, version: user.data().version + 1 });
      tx.create(db.collection('securityAudit').doc(), { ...auditData('account_disabled', current, 'allowed'), targetUserId: userId,
        ...(member.data().staffId ? { targetStaffId: member.data().staffId } : {}), reason });
    });
    return { ok: true };
  }
  async function bootstrapPlatform(input) {
    if (!platform) fail(403, 'FORBIDDEN', 'Platform realm required');
    if (!input || Object.keys(input).some(k => !['login', 'password', 'name', 'reason'].includes(k))) fail(400, 'INVALID_INPUT', 'Invalid bootstrap fields');
    const login = loginName(input.login);
    if (typeof input.name !== 'string' || !input.name.trim() || input.name.length > 120 || typeof input.reason !== 'string' || input.reason.trim().length < 8 || input.reason.length > 500) fail(400, 'INVALID_INPUT', 'Bootstrap name and reason required');
    const passwordHash = await hashPassword(input.password);
    const userRef = db.collection(users).doc(digest(login));
    const bootstrapRef = db.collection('platformControl').doc('bootstrap');
    await db.runTransaction(async tx => {
      const [control, user, existingAdmins] = await Promise.all([tx.get(bootstrapRef), tx.get(userRef), tx.get(db.collection(users).limit(1))]);
      if (control.exists || user.exists || !existingAdmins.empty) fail(409, 'BOOTSTRAP_EXISTS', 'Platform bootstrap requires reconciliation');
      tx.create(userRef, { login, name: input.name.trim(), passwordHash, role: 'platform_admin', capabilities: [...PLATFORM_CAPABILITIES], enabled: true, version: 1, createdAt: new Date(now()) });
      tx.create(bootstrapRef, { userId: userRef.id, createdAt: new Date(now()) });
      tx.create(db.collection(auditCollection).doc(), { ...auditData('platform_admin_bootstrapped', { userId: userRef.id, kind: 'operator' }, 'allowed'), reason: input.reason.trim() });
    });
    return { ok: true, userId: userRef.id };
  }
  // Trusted-host operator action, never exposed by HTTP. Explicit review reference
  // is required. Existing disabled identities cannot be reactivated by recovery.
  async function recoverPlatform(input, authorize = false) {
    if (!platform || !input || Object.keys(input).some(k => !['login', 'password', 'reason', 'verificationReference', 'expectedVersion', 'capabilities'].includes(k))) fail(400, 'INVALID_INPUT', 'Invalid operator recovery input');
    const login = loginName(input.login);
    if (typeof input.reason !== 'string' || input.reason.trim().length < 8 || input.reason.length > 500 || typeof input.verificationReference !== 'string' || input.verificationReference.trim().length < 8 || input.verificationReference.length > 200 || !Number.isSafeInteger(input.expectedVersion)) fail(400, 'INVALID_INPUT', 'Verified operator review, reason and expected version required');
    if (!authorize && input.capabilities !== undefined) fail(400, 'INVALID_INPUT', 'Recovery cannot change privileges');
    const caps = authorize ? platformCapabilities({ role: 'platform_admin', capabilities: input.capabilities }) : null;
    if (authorize && (!input.capabilities || !caps.includes('platform.admins.recover'))) fail(400, 'INVALID_INPUT', 'Explicit recovery-capable assignment required');
    const passwordHash = await hashPassword(input.password);
    const ref = db.collection(users).doc(digest(login)), fence = db.collection('platformControl').doc('administrators');
    await db.runTransaction(async tx => {
      const user = (await tx.get(ref)).data(), control = (await tx.get(fence)).data();
      const enabled = await tx.get(db.collection(users).where('enabled', '==', true));
      if (!user?.enabled || user.invitationPending || user.version !== input.expectedVersion) fail(409, 'RECOVERY_UNAVAILABLE', 'Active identity and current version required');
      if (authorize && enabled.docs.some(d => platformCapabilities(d.data()).includes('platform.admins.recover'))) fail(409, 'AUTHORITY_EXISTS', 'Use existing administrator management authority');
      tx.update(ref, { passwordHash, ...(caps ? { capabilities: [...caps] } : {}), identityTokenId: null, version: user.version + 1, updatedAt: new Date(now()) });
      tx.set(fence, { version: (control?.version || 0) + 1, updatedAt: new Date(now()) });
      tx.create(db.collection(auditCollection).doc(), { ...auditData(authorize ? 'platform_admin_operator_authorized' : 'platform_admin_operator_recovered', { kind: 'operator' }, 'allowed'), targetUserId: ref.id, reason: input.reason.trim(), verificationReference: input.verificationReference.trim(), before: { capabilities: platformCapabilities(user), version: user.version }, after: { capabilities: caps || platformCapabilities(user), version: user.version + 1 } });
    });
    return { ok: true };
  }
  return { recoverPlatform, tenantState, bootstrapPlatform, readPrincipal, revalidate, revalidateGuestReceipt, authenticate, authenticateGuest, issueGuest, fromRequest, publicPrincipal, sessionResponse, employeeSessionResponse, login, logout, provision, disable,
    get employeeAccess() { return createEmployeeAccess({ db, now, digest, loginName, hashPassword, identifier, fail, auditData, revalidateAccountManager, legacyDepartments }); },
    origin, csrf, csrfFor, audit, limit, cookieNameFor, cookieOptions };
}

module.exports = { isIdentifier, createSecurity, SecurityError, fail, identifier, digest, token, hashPassword, verifyPassword,
  capabilities, requireCapability, parseCookies, loginName, platformCapabilities, PLATFORM_CAPABILITIES, PLATFORM_ROLES, SESSION_MS };
