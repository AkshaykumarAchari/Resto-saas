'use strict';
// Read-only SaaS projections. Never reads POS orders, payments or customer data.
const { fail, identifier, requireCapability } = require('./security');
const { currentSubscription, terms, STATES } = require('./platform-configuration');
const { FieldPath, Filter } = require('firebase-admin/firestore');
const day = value => value?.toDate ? value.toDate().toISOString() : value instanceof Date ? value.toISOString() : value || null;
const category = event => event?.startsWith('platform_admin_') ? 'administrators' : event?.startsWith('subscription_') ? 'subscriptions' : event?.startsWith('tenant_exception_') ? 'features' : event?.startsWith('tenant_') ? 'accounts' : ['login', 'logout', 'logout_all', 'authorization_denied'].includes(event) ? 'security' : 'onboarding';
const privileged = row => category(row.event) === 'administrators';
const safeAudit = doc => {
  const d = doc.data();
  return { id: doc.id, category: category(d.event), targetUserId: d.targetUserId || null, event: d.event, actorId: d.actorId, actorKind: d.actorKind, restaurantId: d.restaurantId || null,
    createdAt: day(d.createdAt), reason: d.reason || '', previousStatus: d.previousStatus, newStatus: d.newStatus,
    eventId: d.eventId || doc.id, clientId: d.clientId || null, commandId: d.commandId, before: d.before, after: d.after, result: d.result, effectiveDate: d.effectiveDate };
};
function authority(actor) {
  if (actor?.kind !== 'platform') fail(403, 'FORBIDDEN', 'Platform access required');
  requireCapability(actor, 'platform.clients.read');
}
function pageOptions(q, extra = []) {
  if (Object.keys(q).some(k => !['limit', 'cursor', ...extra].includes(k))) fail(400, 'INVALID_INPUT', 'Unsupported query');
  const limit = q.limit === undefined ? 20 : Number(q.limit);
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) fail(400, 'INVALID_INPUT', 'Page size must be 1–50');
  if (q.cursor) identifier(q.cursor);
  return { limit, cursor: q.cursor || null };
}
function calculateMetrics(clients, range, today) {
  const ranges = { '1M': 1, '3M': 3, '6M': 6, '1Y': 12 };
  const months = typeof range === 'string' && Object.hasOwn(ranges, range) ? ranges[range] : 0;
  if (!months) fail(400, 'INVALID_INPUT', 'Invalid revenue range');
  const current = today.slice(0, 7), dates = [];
  const anchor = new Date(`${current}-01T00:00:00Z`);
  for (let offset = months - 1; offset >= 0; offset--) dates.push(new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth() - offset, 1)).toISOString().slice(0, 7));
  const counts = { total: clients.length, active: 0, pending: 0, suspended: 0, trial: 0, newThisMonth: 0, pendingSetup: 0, renewalsDue: 0 };
  const plans = { STANDARD: 0, PREMIUM: 0, ELITE: 0 }, money = {};
  const growth = dates.map(month => ({ month, clients: 0 }));
  const dueEnd = new Date(Date.parse(today) + 30 * 86400000).toISOString().slice(0, 10);
  for (const client of clients) {
    if (client.createdAt?.slice(0, 7) === current) counts.newThisMonth++;
    const g = growth.find(v => v.month === client.createdAt?.slice(0, 7)); if (g) g.clients++;
    if (client.status === 'pending') { counts.pending++; continue; }
    counts[client.accountStatus === 'active' ? 'active' : 'suspended']++;
    if (client.setupStatus === 'incomplete') counts.pendingSetup++;
    const s = client.subscription;
    if (!s) continue;
    plans[s.plan]++;
    const trial = s.startDate <= today && s.trialEnd && s.trialEnd >= today;
    if (trial) counts.trial++;
    if (s.renewalDate >= today && s.renewalDate <= dueEnd) counts.renewalsDue++;
    const group = currency => money[currency] ||= { currency, mrrTwelfthsMinor: 0, bookedThisMonthMinor: 0, bookedTotalMinor: 0,
      revenue: dates.map(month => ({ month, bookedMinor: 0 })), collectedMinor: null };
    const m = group(s.currency), minor = Math.round(s.agreedPrice * 100);
    // Amendments change current recurring value, never the initial booking or
    // its original currency/date. No assumed renewal or amendment cash receipt.
    const booking = client.originalAgreement || s, booked = group(booking.currency), bookedMinor = Math.round(booking.agreedPrice * 100);
    booked.bookedTotalMinor += bookedMinor;
    if (booking.startDate.slice(0, 7) === current) booked.bookedThisMonthMinor += bookedMinor;
    const bucket = booked.revenue.find(v => v.month === booking.startDate.slice(0, 7)); if (bucket) bucket.bookedMinor += bookedMinor;
    if (client.accountStatus === 'active' && s.subscriptionStatus === 'configured' && s.startDate <= today && s.renewalDate > today && !trial) {
      m.mrrTwelfthsMinor += minor * ({ monthly: 12, quarterly: 4, annual: 1 }[s.billingCycle]);
    }
  }
  for (const m of Object.values(money)) {
    if (![m.mrrTwelfthsMinor, m.bookedThisMonthMinor, m.bookedTotalMinor, ...m.revenue.map(r => r.bookedMinor)].every(Number.isSafeInteger)) fail(503, 'REPORT_CAPACITY', 'Subscription amounts exceed exact reporting capacity');
  }
  return { counts, plans, growth, currencies: Object.values(money).map(({ mrrTwelfthsMinor, ...m }) => ({ ...m,
    mrrMinor: Math.round(mrrTwelfthsMinor / 12), arrMinor: mrrTwelfthsMinor })), range, asOf: today,
    definitions: { mrr: 'Configured active, started, non-trial agreements before renewal: monthly price; quarterly / 3; annual / 12. Rounded after aggregation per currency.',
      arr: '12 × unrounded configured MRR. No exchange-rate conversion.', booked: 'One agreed subscription amount per approved client, attributed to its start date. No assumed renewal receipts.',
      collected: 'Unavailable: no verified subscription payment evidence is connected.' } };
}
function createPlatformReporting({ db, now = Date.now }) {
  async function project(doc) {
    const d = doc.data(); let tenant, owner, subscription = d.subscription, originalAgreement = d.subscription;
    if (d.restaurantId) {
      const [t, s] = await Promise.all([db.collection('restaurantTenants').doc(d.restaurantId).get(), db.collection('tenantSubscriptions').doc(d.restaurantId).get()]);
      tenant = t.data(); subscription = s.data();
      if (!tenant || !subscription) fail(503, 'PROJECTION_UNAVAILABLE', 'Client records require reconciliation');
      originalAgreement = terms(subscription.originalAgreement || subscription);
      subscription = currentSubscription(subscription, new Date(now()).toISOString().slice(0, 10));
      owner = (await db.collection('authUsers').doc(tenant.ownerUserId).get()).data();
    }
    return { id: doc.id, restaurantName: tenant?.restaurantName || d.restaurantName, brandName: tenant?.brandName || d.brandName,
      ownerName: d.ownerName, ownerLogin: d.ownerLogin, ownerPhone: d.ownerPhone, country: tenant?.country || d.country, state: tenant?.state || d.state,
      city: tenant?.city || d.city, address: tenant?.address || d.address, notes: d.notes, status: d.status,
      restaurantId: d.restaurantId || null, restaurantAlias: tenant?.restaurantAlias || null, activationStatus: owner?.activationPending ? 'pending' : owner?.enabled ? 'active' : 'unavailable', setupStatus: tenant?.setupStatus || 'pending', accountStatus: tenant?.status || 'pending',
      createdAt: day(d.createdAt), approvedAt: day(d.approvedAt), originalAgreement, subscription: subscription ? { plan: subscription.plan, billingCycle: subscription.billingCycle,
        agreedPrice: subscription.agreedPrice, currency: subscription.currency, startDate: subscription.startDate, renewalDate: subscription.renewalDate,
        trialEnd: subscription.trialEnd, subscriptionStatus: subscription.subscriptionStatus } : null };
  }
  async function clients(q, actor) {
    authority(actor);
    const { limit, cursor } = pageOptions(q, ['search', 'plan', 'status', 'subscription', 'setup', 'renewalFrom', 'renewalTo']);
    if (q.search !== undefined && (typeof q.search !== 'string' || q.search.length > 254)) fail(400, 'INVALID_INPUT', 'Invalid search');
    for (const [key, allowed] of Object.entries({ plan: ['STANDARD', 'PREMIUM', 'ELITE'], status: ['pending', 'active', 'suspended'], subscription: Object.keys(STATES), setup: ['pending', 'incomplete', 'complete'] })) {
      if (q[key] && !allowed.includes(q[key])) fail(400, 'INVALID_INPUT', 'Invalid filter');
    }
    for (const key of ['renewalFrom', 'renewalTo']) if (q[key] && (!/^\d{4}-\d{2}-\d{2}$/.test(q[key]) || !Number.isFinite(Date.parse(q[key])) || new Date(q[key]).toISOString().slice(0, 10) !== q[key])) fail(400, 'INVALID_INPUT', 'Invalid renewal date');
    if (q.renewalFrom && q.renewalTo && q.renewalFrom > q.renewalTo) fail(400, 'INVALID_INPUT', 'Invalid renewal range');
    const items = []; let after = cursor, scanned = 0, exhausted = false;
    // Bounded scan supports legacy and current projections without a hidden
    // migration/index prerequisite. Cursor advances even through sparse matches.
    while (items.length < limit && scanned < 200) {
      let query = db.collection('platformClients').orderBy(FieldPath.documentId()).limit(25);
      if (after) query = query.startAfter(after);
      const page = await query.get(); if (page.empty) { exhausted = true; break; }
      for (const doc of page.docs) {
        after = doc.id; scanned++;
        const c = await project(doc), s = c.subscription || {};
        const match = !q.search || [c.restaurantName, c.ownerName, c.ownerLogin, c.ownerPhone, c.restaurantId, c.restaurantAlias].some(v => String(v || '').toLowerCase().includes(q.search.trim().toLowerCase()));
        if (match && (!q.plan || s.plan === q.plan) && (!q.status || c.accountStatus === q.status) && (!q.subscription || s.subscriptionStatus === q.subscription) &&
            (!q.setup || c.setupStatus === q.setup) && (!q.renewalFrom || s.renewalDate >= q.renewalFrom) && (!q.renewalTo || s.renewalDate <= q.renewalTo)) items.push(c);
        if (items.length >= limit || scanned >= 200) break;
      }
    }
    return { ok: true, items, nextCursor: exhausted ? null : after, scanned };
  }
  async function activity(q, actor, clientId, internal = false) {
    if (clientId || internal) authority(actor); else { if (actor?.kind !== 'platform') fail(403, 'FORBIDDEN', 'Platform authority required'); requireCapability(actor, 'platform.audit.read'); }
    const { limit, cursor } = pageOptions(q, ['action', 'category', 'clientId', 'restaurantId', 'from', 'to', 'targetUserId']);
    for (const key of ['action', 'category', 'clientId', 'restaurantId', 'targetUserId']) if (q[key]) identifier(q[key]);
    if (q.category && !['administrators', 'subscriptions', 'features', 'accounts', 'security', 'onboarding'].includes(q.category)) fail(400, 'INVALID_INPUT', 'Invalid audit category');
    for (const key of ['from', 'to']) if (q[key] && (!/^\d{4}-\d{2}-\d{2}$/.test(q[key]) || !Number.isFinite(Date.parse(q[key])) || new Date(q[key]).toISOString().slice(0, 10) !== q[key])) fail(400, 'INVALID_INPUT', 'Invalid audit date');
    if (q.from && q.to && q.from > q.to) fail(400, 'INVALID_INPUT', 'Invalid audit date range');
    if (clientId && q.clientId && clientId !== q.clientId) fail(400, 'INVALID_INPUT', 'Conflicting client scope');
    clientId ||= q.clientId;
    let query = db.collection('platformAudit'), tenantId;
    if (clientId) {
      const row = await db.collection('platformClients').doc(identifier(clientId)).get();
      if (!row.exists) fail(404, 'NOT_FOUND', 'Client not found');
      tenantId = row.data().restaurantId;
      query = tenantId ? query.where(Filter.or(Filter.where('clientId', '==', clientId), Filter.where('restaurantId', '==', tenantId))) : query.where('clientId', '==', clientId);
    }
    if (q.restaurantId) query = query.where('restaurantId', '==', q.restaurantId);
    if (q.targetUserId) query = query.where('targetUserId', '==', q.targetUserId);
    const permitted = d => (!privileged(d) || actor.capabilities.includes('platform.audit.read')) && (!clientId || d.clientId === clientId || tenantId && d.restaurantId === tenantId) && (!q.restaurantId || d.restaurantId === q.restaurantId) && (!q.targetUserId || d.targetUserId === q.targetUserId);
    query = query.orderBy('createdAt', 'desc').orderBy(FieldPath.documentId(), 'desc');
    if (cursor) { const row = await db.collection('platformAudit').doc(cursor).get(); if (!row.exists || !permitted(row.data())) fail(400, 'INVALID_INPUT', 'Invalid activity cursor'); query = query.startAfter(row); }
    // Bounded scan; every returned cursor remains inside the authorized scope.
    const rows = await query.limit(201).get(), items = []; let last, consumed = 0;
    for (const row of rows.docs.slice(0, 200)) {
      consumed++; const d = row.data(); if (!permitted(d)) continue;
      last = row.id; const entry = safeAudit(row), date = entry.createdAt?.slice(0, 10);
      if ((!q.action || d.event === q.action) && (!q.category || entry.category === q.category) && (!q.from || date >= q.from) && (!q.to || date <= q.to)) items.push(entry);
      if (items.length === limit) break;
    }
    return { ok: true, items, nextCursor: last && consumed < rows.size ? last : null };
  }
  async function auditDetail(id, actor) {
    if (actor?.kind !== 'platform') fail(403, 'FORBIDDEN', 'Platform authority required'); requireCapability(actor, 'platform.audit.read');
    const row = await db.collection('platformAudit').doc(identifier(id)).get();
    if (!row.exists) fail(404, 'NOT_FOUND', 'Audit event not found');
    return { ok: true, event: safeAudit(row) };
  }
  async function detail(id, actor) {
    authority(actor); const row = await db.collection('platformClients').doc(identifier(id)).get();
    if (!row.exists) fail(404, 'NOT_FOUND', 'Client not found');
    return { ok: true, client: await project(row) };
  }
  async function users(id, q, actor) {
    authority(actor); const { limit, cursor } = pageOptions(q); const { client } = await detail(id, actor);
    if (!client.restaurantId) return { ok: true, items: [], count: 0, nextCursor: null };
    const base = db.collection('memberships').where('restaurantId', '==', client.restaurantId);
    let query = base.orderBy(FieldPath.documentId()); if (cursor) query = query.startAfter(cursor);
    const [rows, count] = await Promise.all([query.limit(limit + 1).get(), base.count().get()]);
    const items = await Promise.all(rows.docs.slice(0, limit).map(async doc => {
      const m = doc.data(), u = (await db.collection('authUsers').doc(m.userId).get()).data();
      return { id: doc.id, role: m.role, login: u?.login || '', enabled: Boolean(m.enabled && u?.enabled), activationPending: Boolean(u?.activationPending) };
    }));
    return { ok: true, items, count: count.data().count, nextCursor: rows.size > limit ? rows.docs[limit - 1].id : null };
  }
  async function dashboard(q, actor) {
    authority(actor); if (Object.keys(q).some(k => k !== 'range')) fail(400, 'INVALID_INPUT', 'Unsupported query');
    const all = []; let after;
    for (;;) {
      let query = db.collection('platformClients').orderBy(FieldPath.documentId()).limit(100);
      if (after) query = query.startAfter(after);
      const rows = await query.get(); if (rows.empty) break;
      if (all.length + rows.size > 10000) fail(503, 'REPORT_CAPACITY', 'Dashboard aggregation capacity requires review');
      all.push(...await Promise.all(rows.docs.map(project))); after = rows.docs.at(-1).id;
    }
    const metrics = calculateMetrics(all, q.range || '1M', new Date(now()).toISOString().slice(0, 10));
    const recent = [...all].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 5);
    return { ok: true, ...metrics, recent, activity: (await activity({ limit: '5' }, actor, undefined, true)).items,
      alerts: { pendingApproval: metrics.counts.pending, pendingSetup: metrics.counts.pendingSetup, suspended: metrics.counts.suspended, renewalsDue: metrics.counts.renewalsDue } };
  }
  return { clients, detail, users, activity, auditDetail, dashboard };
}
module.exports = { createPlatformReporting, calculateMetrics };
