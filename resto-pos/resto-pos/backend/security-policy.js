'use strict';

// Explicit registration policy; additions fail at registration until classified.
// This module protects existing operations; it does not price orders or settle bills.
const { fail, identifier, requireCapability, SecurityError, parseCookies } = require('./security');
const { FEATURES } = require('./platform-configuration');
const { HISTORY_INDEX_FIELD } = require('./kitchen-history-index');
const { physicalTableOfOrder } = require('./order-history');
const POLICIES = new Map();
const isKitchenPage = path => path === '/api/kitchen/:restId/active' || path === '/api/kitchen/:restId/history';
const ADMIN_CAPABILITIES = new Set(['admin', 'catalog.manage', 'layout.manage', 'staff.manage', 'staff.read',
  'assignment.manage', 'report.read', 'billing.manage', 'notification.manage']);
function requireApplication(principal, ...applications) {
  if (!applications.includes(principal.application)) fail(403, 'APPLICATION_FORBIDDEN', 'Sign in to the application for this action');
}
function add(method, path, policy) {
  const key = `${method} ${path}`;
  if (POLICIES.has(key)) throw new Error('Duplicate security policy');
  POLICIES.set(key, Object.freeze(policy));
}
const protect = (method, path, capability, references = []) => add(method, path, { classification: 'PROTECTED', capability, references });
for (const path of ['/api/menu/:restId', '/api/categories/:restId', '/api/tables/resolve/:qrToken']) add('GET', path, { classification: 'PUBLIC' });
add('GET', '/health', { classification: 'HEALTH' });
for (const path of ['/api/auth/admin-login', '/api/auth/staff-login', '/api/auth/staff-verify']) add('POST', path, { classification: 'AUTH_ENTRY', operation: 'login' });
for (const path of ['/api/platform/auth/accept-invitation', '/api/platform/auth/complete-recovery']) add('POST', path, { classification: 'AUTH_ENTRY', administratorToken: true });
add('POST', '/api/auth/activate-owner', { classification: 'AUTH_ENTRY', activation: true });
protect('GET', '/api/admin/setup', 'admin');
protect('POST', '/api/admin/setup', 'admin');
add('POST', '/api/sessions/join', { classification: 'AUTH_ENTRY', operation: 'join' });
for (const [method, path, operation] of [
  ['GET', '/api/auth/session', 'session'], ['POST', '/api/auth/verify-session', 'session'],
  ['POST', '/api/auth/logout', 'logout'], ['POST', '/api/auth/logout-all', 'logoutAll'],
  ['POST', '/api/auth/accounts', 'provision'], ['POST', '/api/auth/accounts/:userId/disable', 'disable'],
  ['GET', '/api/access/employees', 'employeeRoster'], ['POST', '/api/access/employees/:staffId', 'employeeChange'],
  ['GET', '/api/access/employees/:staffId/history', 'employeeHistory'],
]) add(method, path, { classification: 'PROTECTED', operation });
for (const [method, path, operation] of [
  ['POST', '/api/platform/auth/login', 'platformLogin'], ['GET', '/api/platform/auth/session', 'platformSession'],
  ['POST', '/api/platform/auth/logout', 'platformLogout'], ['POST', '/api/platform/auth/logout-all', 'platformLogoutAll'],
]) add(method, path, { classification: operation === 'platformLogin' ? 'AUTH_ENTRY' : 'PROTECTED', realm: 'platform', operation });
for (const [method, path, capability] of [
  ['GET', '/api/platform/administrators', 'platform.admins.read'],
  ['POST', '/api/platform/administrators/invite', 'platform.admins.invite'],
  ['POST', '/api/platform/administrators/:userId/reinvite', 'platform.admins.invite'],
  ['POST', '/api/platform/administrators/:userId/capabilities', 'platform.admins.capabilities'],
  ['POST', '/api/platform/administrators/:userId/deactivate', 'platform.admins.deactivate'],
  ['POST', '/api/platform/administrators/:userId/recovery', 'platform.admins.recover'],
  ['GET', '/api/platform/audit/:eventId', 'platform.audit.read'],
  ['GET', '/api/platform/features', 'platform.configuration.read'],
  ['GET', '/api/platform/tenants/:restaurantId/controls', 'platform.configuration.read'],
  ['POST', '/api/platform/tenants/:restaurantId/controls/preview', 'platform.configuration.read'],
  ['POST', '/api/platform/tenants/:restaurantId/subscription', 'platform.subscriptions.manage'],
  ['POST', '/api/platform/tenants/:restaurantId/exceptions', 'platform.entitlements.manage'],
  ['GET', '/api/platform/dashboard', 'platform.clients.read'], ['GET', '/api/platform/clients', 'platform.clients.read'],
  ['GET', '/api/platform/audit', 'platform.audit.read'], ['GET', '/api/platform/clients/:clientId/detail', 'platform.clients.read'],
  ['GET', '/api/platform/clients/:clientId/users', 'platform.clients.read'], ['GET', '/api/platform/clients/:clientId/activity', 'platform.clients.read'],
  ['POST', '/api/platform/clients/:clientId/activation', 'platform.clients.manage'],
  ['GET', '/api/platform/plans', 'platform.configuration.read'], ['POST', '/api/platform/clients', 'platform.clients.manage'],
  ['GET', '/api/platform/clients/:clientId', 'platform.clients.read'], ['POST', '/api/platform/clients/:clientId/approve', 'platform.clients.manage'],
  ['GET', '/api/platform/tenants/:restaurantId', 'platform.clients.read'], ['POST', '/api/platform/tenants/:restaurantId/status', 'platform.tenants.manage'],
]) add(method, path, { classification: 'PROTECTED', realm: 'platform', capability });
protect('GET', '/api/auth/verify-tenant/:restaurantId', 'order.read');
protect('GET', '/api/admin/profile/:restaurantId', 'admin');
protect('PUT', '/api/admin/profile/:restaurantId', 'admin');
protect('POST', '/api/sessions/:sessionId/login', 'order.create', [['tableSessions', 'sessionId']]);
protect('GET', '/api/sessions/:sessionId', 'bill.read', [['tableSessions', 'sessionId']]);
protect('POST', '/api/sessions/:sessionId/close', 'session.close', [['tableSessions', 'sessionId']]);
protect('GET', '/api/sessions/:sessionId/bill', 'bill.read', [['tableSessions', 'sessionId']]);
protect('GET', '/api/sessions/:sessionId/upi', 'bill.read');
add('GET', '/api/sessions/:sessionId/receipt', { classification: 'PROTECTED', capability: 'bill.read', guestReceipt: true });
protect('POST', '/api/sessions/:sessionId/force-close', 'session.close', [['tableSessions', 'sessionId']]);
protect('POST', '/api/orders', 'order.create');
protect('PATCH', '/api/orders/:id/status', 'kitchen.update', [['orders', 'id']]);
protect('POST', '/api/orders/:id/preparation', 'kitchen.update', [['orders', 'id']]);
protect('GET', '/api/orders/:id/preparation/commands/:commandId', 'kitchen.update', [['orders', 'id']]);
protect('GET', '/api/tables/active/:restId', 'bill.read');
protect('GET', '/api/orders/history/:restId', 'order.read');
protect('GET', '/api/kitchen/:restId/active', 'kitchen.update');
protect('GET', '/api/kitchen/:restId/history', 'kitchen.update');
protect('GET', '/api/orders/:restId', 'report.read');
protect('GET', '/api/dashboard-stats/:restId', 'report.read');
protect('POST', '/api/upload/image/:restId', 'catalog.manage');
protect('POST', '/api/menu/:restId', 'catalog.manage');
protect('PUT', '/api/menu/:restId/:itemId', 'catalog.manage', [['menuItems', 'itemId']]);
protect('DELETE', '/api/menu/:restId/:itemId', 'catalog.manage', [['menuItems', 'itemId']]);
protect('POST', '/api/categories/:restId', 'catalog.manage');
protect('PUT', '/api/categories/:restId/:categoryId', 'catalog.manage', [['categories', 'categoryId']]);
protect('DELETE', '/api/categories/:restId/:categoryId', 'catalog.manage', [['categories', 'categoryId']]);
protect('GET', '/api/analytics/item/:restId/:itemName', 'report.read');
protect('GET', '/api/areas/:restId', 'order.read');
protect('POST', '/api/areas/:restId', 'layout.manage');
protect('DELETE', '/api/areas/:restId/:areaId', 'layout.manage', [['areas', 'areaId']]);
protect('GET', '/api/tables/all/:restId', 'order.read');
protect('POST', '/api/tables/:restId/:tableId/regenerate-qr', 'layout.manage', [['tables', 'tableId']]);
protect('POST', '/api/tables/:restId', 'layout.manage');
protect('PATCH', '/api/tables/:restId/:tableId', 'layout.manage', [['tables', 'tableId']]);
protect('DELETE', '/api/tables/:restId/:tableId', 'layout.manage', [['tables', 'tableId']]);
protect('GET', '/api/staff/:restId', 'staff.read');
protect('GET', '/api/staff-presence/:restId', 'staff.read');
protect('POST', '/api/staff/:restId', 'staff.manage');
protect('PUT', '/api/staff/:id', 'staff.manage', [['staff', 'id']]);
protect('DELETE', '/api/staff/:id', 'staff.manage', [['staff', 'id']]);
protect('GET', '/api/staff-assignments/:restId', 'order.read');
protect('POST', '/api/staff-assignments/:restId', 'assignment.manage');
protect('PUT', '/api/staff-assignments/:id', 'assignment.manage', [['staffAssignments', 'id']]);
protect('DELETE', '/api/staff-assignments/:id', 'assignment.manage', [['staffAssignments', 'id']]);
protect('GET', '/api/billing-config/:restId', 'bill.read');
protect('PUT', '/api/billing-config/:restId', 'billing.manage');
protect('POST', '/api/payments/:restaurantId', 'payment.settle');
protect('POST', '/api/payments/:restaurantId/checkout', 'payment.settle');
for (const route of ['/api/payments/:restaurantId/:commandId', '/api/payments/:restaurantId/review/:reviewId']) {
  add('GET', route, { classification: 'PROTECTED', capability: 'payment.settle', paymentRecovery: true });
}
protect('GET', '/api/notifications/:restId', 'notification.manage');
protect('PUT', '/api/notifications/:id/read', 'notification.manage', [['notifications', 'id']]);
protect('PUT', '/api/notifications/:restId/mark-all-read', 'notification.manage');
protect('DELETE', '/api/notifications/:id', 'notification.manage', [['notifications', 'id']]);
for (const [method, path] of [
  ['POST', '/api/auth/admin-signup'], ['POST', '/api/auth/google-login'], ['POST', '/api/auth/table-login'],
  ['GET', '/api/tables/discount/:restId/:tableName'], ['GET', '/api/loyalty/history/:restId/:phone'],
  ['GET', '/api/banners/:restId'], ['POST', '/api/banners/:restId'], ['PUT', '/api/banners/:id'], ['DELETE', '/api/banners/:id'],
  ['GET', '/api/promos/:restId'], ['POST', '/api/promos/apply'], ['POST', '/api/promos/:restId'], ['DELETE', '/api/promos/:id'],
  ['GET', '/api/loyalty/:restId'], ['PUT', '/api/loyalty/:restId'],
  ['GET', '/api/calendar/:restId'], ['POST', '/api/calendar/:restId'], ['DELETE', '/api/calendar/:id'],
  ['GET', '/api/helper-sessions/:restId/:staffId'], ['GET', '/api/inventory/:restId'], ['POST', '/api/inventory/:restId'],
  ['POST', '/api/inventory/inward/:restId'], ['PUT', '/api/inventory/:id'], ['DELETE', '/api/inventory/:id'],
  ['GET', '/api/inventory-logs/:restId'], ['GET', '/api/inventory/analytics/top-used/:restId'],
  ['GET', '/api/loyalty/balance/:restId/:phone'], ['POST', '/api/loyalty/redeem-preview'],
  ['GET', '/api/loyalty/crm-balances/:restId'], ['POST', '/api/loyalty/redeem'],
]) add(method, path, { classification: 'DEFERRED_DISABLED' });

const pick = (value, keys) => Object.fromEntries(keys.filter(key => value?.[key] !== undefined).map(key => [key, value[key]]));
const catalogFields = ['id', 'restaurantId', 'name', 'category', 'isVeg', 'weight', 'price', 'description', 'inStock', 'imageUrl', 'modelUrl', 'rating'];
const safeItemFields = ['lineId', 'unitPriceMinor', 'lineAmountMinor', 'lineAmount', 'id', 'name', 'price', 'quantity', 'image', 'imageUrl', 'isVeg', 'category', 'notes'];
function publicSession(value) { return pick(value, ['restaurantId', 'tableDocId', 'tableName', 'status', 'createdAt', 'lastOrderAt', 'closedAt', 'revision']); }
function projectOrder(value, principal) {
  if (!value) return value;
  if (principal?.kind !== 'guest' && principal?.application !== 'kitchen' &&
      !['kitchen', 'helper', 'cleaner'].includes(principal?.role)) {
    const { kitchen, [HISTORY_INDEX_FIELD]: historyIndex, ...order } = value;
    return order;
  }
  const result = pick(value, ['_id', 'id', 'restaurantId', 'tableNumber', 'sessionId', 'orderNumber', 'items', 'orderType', 'status', 'prepTime', 'readyItemNames', 'receivedAt']);
  if (principal.role === 'kitchen' && value.financialStatus === 'Paid' && ['New', 'In-Progress'].includes(value.preparationStatus)) {
    result.status = value.preparationStatus;
  }
  if (principal.kind === 'guest') Object.assign(result, pick(value, ['totalAmount', 'discountApplied']));
  result.items = (value.items || []).map(item => pick(item, principal.kind !== 'guest' ? safeItemFields.filter(key => !['price', 'unitPriceMinor', 'lineAmountMinor', 'lineAmount'].includes(key)) : safeItemFields));
  return result;
}

function projectKitchenOrder(value, principal) {
  const order = projectOrder(value, principal);
  const items = (order.items || []).map((item, index) => {
    const title = value.items[index]?.title;
    return typeof title === 'string' ? { ...item, title } : item;
  });
  return { ...order, items, kitchen: require('./kitchen-preparation').kitchenDisplay(value) };
}

function createResourcePolicy({ db }) {
  async function owned(collection, id, principal, read = ref => ref.get()) {
    identifier(id);
    const doc = await read(db.collection(collection).doc(id));
    if (!doc.exists || doc.data().restaurantId !== principal.restaurantId) fail(403, 'FORBIDDEN', 'Access denied');
    return { ...doc.data(), _id: doc.id };
  }
  function tenantClaims(values, principal) {
    for (const value of values) for (const key of ['restaurantId', 'restId', 'tenantId']) {
      if (value?.[key] !== undefined && value[key] !== principal.restaurantId) fail(403, 'FORBIDDEN', 'Access denied');
    }
  }
  async function assignmentScope(principal, read = ref => ref.get()) {
    if (!principal.capabilities.includes('table.assigned')) return null;
    if (!principal.staffId) fail(403, 'FORBIDDEN', 'No assigned service scope');
    const tenant = await read(db.collection('admins').where('restaurantId', '==', principal.restaurantId).limit(1));
    const timeZone = tenant.docs[0]?.data().restaurantTimezone;
    if (typeof timeZone !== 'string') fail(403, 'SCOPE_CONFIGURATION_REQUIRED', 'Restaurant timezone must be configured for dated assignments');
    let date;
    try { date = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
    catch { fail(403, 'SCOPE_CONFIGURATION_REQUIRED', 'Restaurant assignment configuration is unavailable'); }
    const assignments = await read(db.collection('staffAssignments').where('restaurantId', '==', principal.restaurantId)
      .where('staffId', '==', principal.staffId).where('date', '==', date));
    const legacyTables = new Set(), individual = new Map(), wholeAreas = new Set();
    for (const doc of assignments.docs) {
      const grant = doc.data();
      if (grant.isHelper || grant.disabled || grant.status === 'ended') continue;
      if (grant.scopeType === 'area' && grant.areaId && grant.tableDocId == null) {
        wholeAreas.add(grant.areaId);
      } else if (grant.scopeType == null && grant.areaId == null && grant.tableDocId) {
        // Historical individual grants can predate both the discriminator and area link.
        legacyTables.add(grant.tableDocId);
      } else if ((grant.scopeType === 'table' || grant.scopeType === undefined) && grant.areaId && grant.tableDocId) {
        if (!individual.has(grant.tableDocId)) individual.set(grant.tableDocId, new Set());
        individual.get(grant.tableDocId).add(grant.areaId);
      }
    }
    const ids = new Set();
    if (!individual.size && !wholeAreas.size && !legacyTables.size) return { ids };
    const tables = await read(db.collection('tables').where('restaurantId', '==', principal.restaurantId));
    const boundAreas = individual.size || wholeAreas.size
      ? await read(db.collection('areas').where('restaurantId', '==', principal.restaurantId)) : null;
    const areas = new Set(boundAreas?.docs.map(doc => doc.id));
    for (const doc of tables.docs) {
      const table = doc.data();
      if (table.disabled || table.deletedAt) continue;
      const validArea = areas.has(table.areaId);
      if (legacyTables.has(doc.id) || (validArea && (individual.get(doc.id)?.has(table.areaId) || wholeAreas.has(table.areaId)))) ids.add(doc.id);
    }
    return { ids };
  }
  async function assignmentTables(principal, read) {
    return (await assignmentScope(principal, read))?.ids ?? null;
  }
  async function serviceScope(principal, resource, read = ref => ref.get()) {
    if (resource.restaurantId !== principal.restaurantId) fail(403, 'FORBIDDEN', 'Access denied');
    if (principal.kind === 'guest') {
      if (resource.sessionId !== principal.tableSessionId && resource._id !== principal.tableSessionId) fail(403, 'FORBIDDEN', 'Access denied');
      return;
    }
    const tables = await assignmentTables(principal, read);
    if (!tables) return;
    let tableId = resource.tableDocId;
    if (resource.sessionId) {
      const sitting = await owned('tableSessions', resource.sessionId, principal, read);
      tableId = physicalTableOfOrder(resource, principal.restaurantId, sitting);
    }
    if (!tables.has(tableId)) fail(403, 'FORBIDDEN', 'Outside assigned service scope');
  }
  async function activeSession(id, principal) {
    const session = await owned('tableSessions', id, principal);
    const table = await owned('tables', session.tableDocId, principal);
    if (table.disabled || table.deletedAt || (table.activeSessionId && table.activeSessionId !== id)) fail(403, 'SESSION_CLOSED', 'This table session has ended');
    await serviceScope(principal, session);
    if (session.status !== 'active') fail(403, 'SESSION_CLOSED', 'This table session has ended; rescan or reopen the table');
    return session;
  }
  async function orderScope(order, principal, read = ref => ref.get()) {
    await serviceScope(principal, order, read);
    // Legacy records may carry a foreign or mismatched parent. Never let a
    // payment/order handler follow such a reference into another sitting.
    if (order.sessionId) {
      const session = await owned('tableSessions', order.sessionId, principal, read);
      if (!physicalTableOfOrder(order, principal.restaurantId, session)) fail(403, 'FORBIDDEN', 'Access denied');
      await serviceScope(principal, session, read);
    }
  }
  async function orderReadScope(order, principal, read) {
    // Tenant-wide readers may receive legacy orders with no service assignment.
    if (order.restaurantId === principal.restaurantId && principal.kind === 'staff' &&
        !principal.capabilities.includes('table.assigned') && order.sessionId == null && order.tableDocId == null) return;
    const sitting = order.sessionId == null ? null : await owned('tableSessions', order.sessionId, principal, read);
    const tableId = physicalTableOfOrder(order, principal.restaurantId, sitting);
    if (!tableId) fail(403, 'FORBIDDEN', 'Unverified order ownership');
    if (principal.kind === 'guest') {
      if (order.sessionId !== principal.tableSessionId || tableId !== principal.tableDocId) fail(403, 'FORBIDDEN', 'Access denied');
      return; // readPrincipal already verified this guest's sitting and physical table in this snapshot.
    }
    await physicalTableReadScope(tableId, principal, read);
  }
  async function physicalTableReadScope(tableId, principal, read) {
    const scope = await assignmentScope(principal, read);
    if (scope) {
      if (!scope.ids.has(tableId)) fail(403, 'FORBIDDEN', 'Outside assigned service scope');
    } else {
      await owned('tables', tableId, principal, read);
    }
  }
  return { owned, tenantClaims, assignmentScope, assignmentTables, serviceScope, activeSession, orderScope, orderReadScope, physicalTableReadScope };
}

function installHttpSecurity(app, { db, config, security }) {
  const resources = createResourcePolicy({ db });
  const platformSecurity = require('./security').createSecurity({ db, config, realm: 'platform' });
  function errorResponse(error, _req, res, _next) {
    const known = error instanceof SecurityError;
    const inputError = error.type === 'entity.parse.failed' || error.name === 'MulterError';
    const tooLarge = error.type === 'entity.too.large' || error.code === 'LIMIT_FILE_SIZE';
    const status = known ? error.status : tooLarge ? 413 : inputError ? 400 : 503;
    res.status(status).json({ ok: false, code: known ? error.code : tooLarge ? 'PAYLOAD_TOO_LARGE' : inputError ? 'INVALID_INPUT' : 'SERVICE_UNAVAILABLE',
      error: known ? error.message : tooLarge ? 'Request exceeds upload/body limits' : inputError ? 'Invalid request body or upload' : 'Service temporarily unavailable' });
  }
  function wrap(fn) {
    return async (req, res, next) => {
      try { await fn(req, res, next); }
      catch (error) {
        try { await (req.path.startsWith('/api/platform/') ? platformSecurity : security).audit('authorization_denied', req.principal, error.status === 401 ? 'unauthenticated' : 'denied'); }
        catch { /* Denial remains fail-closed when audit storage is unavailable. */ }
        errorResponse(error, req, res, next);
      }
    };
  }
  function endpoint(operation) {
    return wrap(async (req, res) => {
      if (operation.startsWith('platform')) {
        if (operation === 'platformLogin') return res.json(await platformSecurity.login(req, res));
        const context = await platformSecurity.fromRequest(req, { bootstrap: operation === 'platformSession' }); req.principal = context.principal;
        if (req.method !== 'GET') platformSecurity.csrf(req, context.raw);
        if (operation === 'platformSession') return res.json({ ok: true, ...platformSecurity.sessionResponse(context.principal, context.raw) });
        return res.json(await platformSecurity.logout(req, res, operation === 'platformLogoutAll'));
      }
      if (operation === 'login') return res.json(await security.login(req, res));
      const context = await security.fromRequest(req, { bootstrap: operation === 'session' });
      req.principal = context.principal;
      if (req.method !== 'GET') security.csrf(req, context.raw);
      if (operation === 'session') return res.json({ ok: true, ...await security.employeeSessionResponse(context.principal, context.raw) });
      if (operation === 'logout' || operation === 'logoutAll') return res.json(await security.logout(req, res, operation === 'logoutAll'));
      requireApplication(req.principal, 'admin');
      if (operation === 'provision') return res.status(201).json(await security.provision(req.body, context.principal));
      if (operation === 'disable') return res.json(await security.disable(req.params.userId, context.principal, req.body?.reason));
      requireCapability(context.principal, 'access.manage');
      res.set('Cache-Control', 'no-store');
      if (operation === 'employeeRoster') return res.json(await security.employeeAccess.roster(context.principal, req.query.employeeAlias));
      if (operation === 'employeeChange') return res.json(await security.employeeAccess.change(context.principal, req.params.staffId, req.body));
      if (operation === 'employeeHistory') return res.json(await security.employeeAccess.history(context.principal, req.params.staffId));
      fail(403, 'FORBIDDEN', 'Access denied');
    });
  }
  async function join(req, res, next) {
    security.origin(req);
    const body = req.body || {};
    identifier(body.tableDocId);
    if (req.headers['x-reztro-client'] === 'guest') {
      await security.limit(`qr:${req.socket.remoteAddress}`, 100);
      const table = await db.collection('tables').doc(body.tableDocId).get();
      if (!table.exists || typeof body.qrToken !== 'string' || !/^[a-f0-9]{32}$/.test(body.qrToken) ||
          table.data().qrToken !== body.qrToken || table.data().restaurantId !== body.restaurantId) fail(403, 'FORBIDDEN', 'Invalid table QR');
      const tenant = await security.tenantState(table.data().restaurantId);
      if (tenant.features && !tenant.features.qrOrdering.enabled) fail(403, 'FEATURE_UNAVAILABLE', 'QR enrollment is unavailable');
      req.guestBootstrap = true;
      req.body.tableName = table.data().tableName;
    } else {
      const context = await security.fromRequest(req);
      req.principal = context.principal;
      security.csrf(req, context.raw);
      requireCapability(req.principal, 'order.create');
      requireApplication(req.principal, 'admin', 'staff-dashboard');
      resources.tenantClaims([req.body, req.query], req.principal);
      const table = await resources.owned('tables', body.tableDocId, req.principal);
      await resources.serviceScope(req.principal, { restaurantId: table.restaurantId, tableDocId: table._id });
      req.body.tableName = table.tableName;
      req.body.qrToken = table.qrToken;
    }
    next();
  }
  function guard(policy, method, path) {
    return wrap(async (req, res, next) => {
      res.set('Cache-Control', 'no-store');
      if (req.headers.origin && !config.origins.includes(req.headers.origin)) fail(403, 'ORIGIN_REJECTED', 'Request origin is not allowed');
      if (req.body !== undefined && (!req.body || typeof req.body !== 'object' || Array.isArray(req.body))) fail(400, 'INVALID_INPUT', 'Expected an object body');
      if (policy.classification === 'HEALTH') return next();
      if (policy.classification === 'PUBLIC') {
        if (path === '/api/tables/resolve/:qrToken') {
          if (!/^[a-f0-9]{32}$/.test(req.params.qrToken)) fail(400, 'INVALID_INPUT', 'Invalid table QR');
          await security.limit(`qr-discovery:${req.socket.remoteAddress}`, 100);
        }
        // Catalog remains public, but an authenticated editor needs its private
        // recipe fields. Only elevate the projection for the matching tenant.
        if (path === '/api/menu/:restId' && req.headers['x-reztro-client'] === 'admin' &&
            parseCookies(req.headers.cookie)[security.cookieNameFor('admin')]) {
          const { principal } = await security.fromRequest(req);
          if (principal.restaurantId === req.params.restId) req.principal = principal;
        }
        return next();
      }
      if (policy.administratorToken) { platformSecurity.origin(req); await platformSecurity.limit(`identity-token:${req.socket.remoteAddress}`, 20); return next(); }
      if (policy.activation) { security.origin(req); await security.limit(`activation:${req.socket.remoteAddress}`, 15); return next(); }
      if (policy.operation === 'join') return join(req, res, next);
      if (policy.operation) return endpoint(policy.operation)(req, res, next);
      if (policy.realm === 'platform') {
        const context = await platformSecurity.fromRequest(req); req.principal = context.principal;
        if (!['GET', 'HEAD'].includes(method)) platformSecurity.csrf(req, context.raw);
        requireCapability(context.principal, policy.capability);
        if (method === 'POST' && path.startsWith('/api/platform/administrators')) await platformSecurity.limit(`administrator-command:${context.principal.userId}`, 60);
        return next();
      }
      const context = await security.fromRequest(req, { paymentRecovery: policy.paymentRecovery === true, guestReceipt: policy.guestReceipt === true });
      req.principal = context.principal;
      if (!['GET', 'HEAD'].includes(method)) security.csrf(req, context.raw);
      if (policy.classification === 'DEFERRED_DISABLED') fail(403, 'FEATURE_DISABLED', 'This feature is unavailable pending its authorized security review');
      if (policy.guestReceipt && req.principal.kind !== 'guest') fail(403, 'FORBIDDEN', 'Access denied');
      if (req.principal.kind === 'guest' && !policy.guestReceipt && ![
        '/api/sessions/:sessionId', '/api/sessions/:sessionId/login', '/api/sessions/:sessionId/bill', '/api/sessions/:sessionId/upi',
        '/api/orders', '/api/billing-config/:restId',
      ].includes(path)) fail(403, 'FORBIDDEN', 'Access denied');
      resources.tenantClaims([req.params, req.body, req.query], req.principal);
      const capability = path === '/api/orders/:id/status' && req.body?.status === 'Paid' ? 'payment.settle' : policy.capability;
      requireCapability(req.principal, capability);
      if (ADMIN_CAPABILITIES.has(capability)) requireApplication(req.principal, 'admin');
      if (isKitchenPage(path) || path.includes('/preparation') || (path === '/api/orders/history/:restId' && req.query.view === 'kitchen')) {
        requireApplication(req.principal, 'kitchen');
      } else if (path === '/api/orders/:id/status' && capability === 'kitchen.update') {
        requireApplication(req.principal, 'admin', 'kitchen');
      }
      if (req.principal.application === 'kitchen' && !isKitchenPage(path) && ![
        '/api/orders/:id/preparation', '/api/orders/:id/preparation/commands/:commandId', '/api/orders/:id/status',
        '/api/orders/history/:restId', '/api/auth/verify-tenant/:restaurantId',
      ].includes(path)) fail(403, 'APPLICATION_FORBIDDEN', 'Sign in to the application for this action');
      for (const [collection, key] of policy.references || []) {
        const resource = await resources.owned(collection, req.params[key], req.principal);
        if (collection === 'tableSessions') await resources.serviceScope(req.principal, resource);
        if (collection === 'orders') {
          await resources.orderScope(resource, req.principal);
          if (['Paid', 'Completed'].includes(resource.status) && !(resource.financialStatus === 'Paid' && resource.preparationStatus)) {
            requireCapability(req.principal, 'payment.settle');
          }
        }
      }
      if (!isKitchenPage(path) && !['/api/orders/history/:restId', '/api/sessions/:sessionId/bill', '/api/tables/active/:restId'].includes(path)) req.allowedTables = await resources.assignmentTables(req.principal);
      if (path === '/api/tables/all/:restId' && req.principal.application === 'admin' &&
          req.principal.capabilities.includes('layout.manage') && req.headers['x-reztro-csrf']) {
        security.csrf(req, context.raw);
        req.allowQrBackfill = true;
      }
      next();
    });
  }
  const validate = (path, method) => wrap(async (req, _res, next) => {
    const p = req.principal;
    if (!p || p.kind === 'platform') return next();
    resources.tenantClaims([req.body, req.query, req.params], p);
    const body = req.body || {};
    const uploadFiles = req.file ? [req.file] : Object.values(req.files || {}).flat();
    for (const file of uploadFiles) {
      const b = file.buffer;
      const imageTypes = {
        'image/jpeg': b.subarray(0, 3).equals(Buffer.from([255, 216, 255])),
        'image/png': b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
        'image/webp': b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP',
        'image/gif': ['GIF87a', 'GIF89a'].includes(b.toString('ascii', 0, 6)),
      };
      const videoTypes = {
        'video/mp4': b.toString('ascii', 4, 8) === 'ftyp',
        'video/quicktime': b.toString('ascii', 4, 8) === 'ftyp',
        'video/webm': b.subarray(0, 4).equals(Buffer.from([26, 69, 223, 163])),
      };
      if (!(file.fieldname === 'image' ? imageTypes[file.mimetype] : file.fieldname === 'model' && videoTypes[file.mimetype])) fail(400, 'INVALID_MEDIA', 'Unsupported or mismatched media type');
    }
    const forbidden = ['password', 'passwordHash', 'permissions', 'capabilities', 'membershipId', 'userId', 'authVersion', 'adminId'];
    if (Object.keys(body).some(key => forbidden.includes(key))) fail(400, 'INVALID_INPUT', 'Unsupported privileged field');
    // These legacy handlers spread/update the body. Keep their existing form
    // fields, but do not allow dotted field paths or new authority metadata.
    const fields = path.startsWith('/api/staff-assignments/') ? ['restaurantId', 'staffId', 'staffName', 'role', 'areaId', 'scopeType', 'tableDocId', 'confirmAreaBinding', 'date', 'time', 'isHelper'] :
      path.startsWith('/api/staff/') ? ['restaurantId', 'name', 'age', 'phone', 'email', 'isMarried', 'gender', 'role', 'address', 'employeeId', 'isActive', ...(method === 'POST' ? ['reviewedLatinName'] : [])] :
      path.startsWith('/api/menu/') ? ['restaurantId', 'name', 'category', 'dietary', 'isVeg', 'weight', 'price', 'description', 'inStock', 'ingredients', 'imageUrl', 'modelUrl', 'commandId'] : null;
    if (fields && !['GET', 'HEAD', 'DELETE'].includes(method) && Object.keys(body).some(key => !fields.includes(key))) fail(400, 'INVALID_INPUT', 'Unsupported field');
    if (body.role !== undefined && !path.startsWith('/api/staff/') && !path.startsWith('/api/staff-assignments/')) fail(400, 'INVALID_INPUT', 'Unsupported privileged field');
    if (path.startsWith('/api/admin/profile/') && ['setupStatus', 'status', 'version', 'ownerUserId', 'subscription', 'entitlementOverrides'].some(key => body[key] !== undefined)) {
      fail(400, 'INVALID_INPUT', 'Tenant lifecycle fields cannot be edited through the profile');
    }
    if (body.sessionId !== undefined && path !== '/api/payments/:restaurantId') await resources.activeSession(body.sessionId, p);
    if (path === '/api/orders' && method === 'POST') {
      const session = await resources.activeSession(body.sessionId, p);
      await resources.owned('tables', session.tableDocId, p);
      // The ordering transaction checks the display label only for a NEW command.
      // Keep the submitted hint intact; exact recovery uses stable physical identity.
      if (Number(body.pointsRedeemed || 0) !== 0 || Number(body.discountApplied || 0) !== 0) fail(403, 'FEATURE_DISABLED', 'Loyalty and promotion redemption are unavailable');
      if (!Array.isArray(body.items) || !body.items.length) fail(400, 'INVALID_INPUT', 'An order requires items');
      for (const item of body.items) {
        resources.tenantClaims([item], p);
        // Catalog existence/ownership is checked atomically by ordering, after receipt recovery.
      }
    }
    if (path === '/api/orders/:id/status' && body.prepTime !== undefined) requireCapability(p, 'kitchen.update');
    if (path === '/api/sessions/:sessionId/login') await resources.activeSession(req.params.sessionId, p);
    if (path === '/api/sessions/:sessionId/force-close' || path === '/api/tables/:restId/:tableId/regenerate-qr') {
      // QR rotation uses the existing force-close operation too. Authorize and
      // validate its reason before either handler can mutate a sitting or QR.
      requireCapability(p, 'session.close');
      if (typeof body.reason !== 'string' || body.reason.trim().length < 8 || body.reason.length > 500) fail(400, 'REASON_REQUIRED', 'A reconciliation reason is required');
      // Lifecycle service commits actor/reason audit with the state transition.
    }
    if (path.startsWith('/api/menu/') && body.category) await resources.owned('categories', body.category, p);
    if (path.startsWith('/api/staff-assignments/') && !['GET', 'DELETE'].includes(method)) {
      if (body.staffId) await resources.owned('staff', body.staffId, p);
      if (body.isHelper || body.sessionId) fail(403, 'FEATURE_DISABLED', 'Helper automation is unavailable');
    }
    if (path.startsWith('/api/admin/profile/') && method === 'PUT' && body.restaurantTimezone !== undefined) {
      if (typeof body.restaurantTimezone !== 'string') fail(400, 'INVALID_INPUT', 'Invalid restaurant timezone');
      try { new Intl.DateTimeFormat('en', { timeZone: body.restaurantTimezone }); }
      catch { fail(400, 'INVALID_INPUT', 'Invalid restaurant timezone'); }
    }
    next();
  });
  function projection(path) {
    return (req, res, next) => {
      const json = res.json.bind(res);
      res.json = value => {
        if (res.statusCode >= 500) return json({ ok: false, code: 'SERVICE_UNAVAILABLE', error: 'Service temporarily unavailable' });
        const p = req.principal;
        if (value && res.statusCode < 400) {
          if (path === '/api/menu/:restId' && req.method === 'GET' && !p?.capabilities.includes('catalog.manage')) value = { ...value, items: (value.items || []).map(item => pick(item, catalogFields)) };
          if (path === '/api/categories/:restId' && req.method === 'GET') value = { ...value, categories: (value.categories || []).map(item => pick(item, ['id', 'name', 'icon', 'priority', 'restaurantId'])) };
          if (value.session) value = { ...value, session: publicSession(value.session) };
          if (path === '/api/sessions/:sessionId/bill' && p?.kind === 'guest') value = { ...value, items: (value.items || []).map(item => pick(item, safeItemFields)) };
          if (path === '/api/billing-config/:restId' && !p?.capabilities.includes('billing.manage')) {
            const c = value.config || {};
            value = { ...value, config: {
              header: pick(c.header, ['logoUrl', 'storeName', 'address', 'phone', 'gstin', 'fssai', 'upiId', 'upiQrUrl']),
              footer: pick(c.footer, ['customMessage', 'termsAndConditions']),
              taxSettings: pick(c.taxSettings, ['gstMode', 'defaultGstRate', 'applyServiceCharge', 'serviceChargePct']),
              extraCharges: pick(c.extraCharges, ['packingFee', 'deliveryFee']),
            } };
          }
          if (path === '/api/orders/history/:restId' && req.query.view === 'kitchen' && p?.capabilities.includes('kitchen.update')) {
            value = { ...value, orders: value.orders.map(order => projectKitchenOrder(order, p)) };
          } else if (!isKitchenPage(path) && (p?.kind === 'guest' || p?.application === 'kitchen' || ['kitchen', 'helper', 'cleaner'].includes(p?.role))) {
            if (Array.isArray(value.orders)) value = { ...value, orders: value.orders.map(order => projectOrder(order, p)) };
            if (value._id && value.items) value = projectOrder(value, p);
          }
          if (path === '/api/tables/all/:restId' && (p?.application !== 'admin' || !p.capabilities.includes('layout.manage'))) {
            value = { ...value, tables: (value.tables || []).map(table => pick(table, ['id', 'restaurantId', 'tableName', 'capacity', 'area', 'areaId'])) };
          }
          if (req.allowedTables) {
            if (Array.isArray(value.tables)) value = { ...value, tables: value.tables.filter(table => req.allowedTables.has(table.id || table.tableDocId)) };
            // A sitting bill was already authorized via its stable table parent
            // and queried by tenant + session. Historical labels can differ.
            if (Array.isArray(value.orders) && path !== '/api/sessions/:sessionId/bill') value = { ...value, orders: value.orders.filter(order => req.allowedTables.has(order.tableDocId)) };
            if (Array.isArray(value.assignments)) value = { ...value, assignments: value.assignments.filter(a => a.staffId === p.staffId && !a.isHelper) };
          }
          if (Array.isArray(value.staff)) value = { ...value, staff: value.staff.map(({ password, passwordHash, ...staff }) => staff) };
          if (value.staff && !Array.isArray(value.staff)) { const { password, passwordHash, ...staff } = value.staff; value = { ...value, staff }; }
        }
        return json(value);
      };
      next();
    };
  }
  for (const method of ['get', 'post', 'put', 'patch', 'delete']) {
    const register = app[method].bind(app);
    app[method] = (path, ...handlers) => {
      if (!handlers.length && method === 'get') return register(path);
      const policy = POLICIES.get(`${method.toUpperCase()} ${path}`);
      if (!policy) throw new Error(`Unclassified HTTP registration: ${method.toUpperCase()} ${path}`);
      const last = handlers.pop();
      return register(path, projection(path), guard(policy, method.toUpperCase(), path), ...handlers, validate(path, method.toUpperCase()), last);
    };
  }
  return { resources, platformSecurity, wrap, errorResponse, endpoint };
}

module.exports = { POLICIES, FEATURES, createResourcePolicy, projectOrder, projectKitchenOrder, publicSession, pick, catalogFields, installHttpSecurity };
