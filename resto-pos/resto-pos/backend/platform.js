'use strict';
// Platform onboarding only. No POS billing, settlement, kitchen or outlet policy.
const publicIds = require('./public-identifiers');
const { randomBytes, createHmac } = require('node:crypto');
const { fail, identifier, digest, loginName, hashPassword, requireCapability } = require('./security');
const { FEATURE_KEYS, PLANS, AVAILABLE, REGISTRY, effectiveFeatures, currentSubscription } = require('./platform-configuration');
function entitlements(plan, overrides = {}, active = true) {
  if (!Object.hasOwn(PLANS, plan)) fail(400, 'INVALID_PLAN', 'Unknown subscription plan');
  fields(overrides, FEATURE_KEYS);
  if (Object.values(overrides).some(v => typeof v !== 'boolean')) fail(400, 'INVALID_INPUT', 'Invalid entitlement override');
  return effectiveFeatures(plan, overrides, active);
}
function fields(value, allowed) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).some(k => !allowed.includes(k))) fail(400, 'INVALID_INPUT', 'Unsupported input field');
}
function text(value, max, optional = false) {
  if (optional && (value === undefined || value === null || value === '')) return '';
  if (typeof value !== 'string' || !value.trim() || value.length > max) fail(400, 'INVALID_INPUT', 'Invalid text field');
  return value.trim();
}
function date(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value) fail(400, 'INVALID_INPUT', 'Use a valid YYYY-MM-DD date');
  return value;
}
function subscription(input) {
  fields(input, ['plan', 'billingCycle', 'agreedPrice', 'currency', 'startDate', 'renewalDate', 'trialEnd']);
  if (!Object.hasOwn(PLANS, input.plan) || !['monthly', 'quarterly', 'annual'].includes(input.billingCycle)) fail(400, 'INVALID_INPUT', 'Invalid subscription plan or cycle');
  const amount = /^(\d+)(?:\.(\d{1,2}))?$/.exec(String(input.agreedPrice));
  const minor = amount ? Number(amount[1]) * 100 + Number((amount[2] || '').padEnd(2, '0')) : NaN;
  if (!Number.isSafeInteger(minor) || !/^[A-Z]{3}$/.test(input.currency || '')) fail(400, 'INVALID_INPUT', 'Invalid agreed price or currency');
  const startDate = date(input.startDate), renewalDate = date(input.renewalDate);
  const trialEnd = input.trialEnd == null ? null : date(input.trialEnd);
  if (renewalDate <= startDate || trialEnd && (trialEnd < startDate || trialEnd > renewalDate)) fail(400, 'INVALID_INPUT', 'Invalid subscription date range');
  return { plan: input.plan, planVersion: 1, billingCycle: input.billingCycle, agreedPrice: minor / 100, currency: input.currency,
    startDate, renewalDate, trialEnd, subscriptionStatus: 'configured' };
}
function createPlatform({ db, security, config, now = Date.now }) {
  const drafts = () => db.collection('platformClients');
  const tenants = () => db.collection('restaurantTenants');
  const subscriptions = () => db.collection('tenantSubscriptions');
  const hashWork = new Map();
  const fingerprint = value => createHmac('sha256', config.jwtSecret).update(JSON.stringify(['platform-command-v1', value])).digest('hex');
  function authority(actor, cap) {
    if (actor?.kind !== 'platform') fail(403, 'FORBIDDEN', 'Platform authority required');
    requireCapability(actor, cap);
  }
  async function current(tx, actor, cap) { authority(await security.revalidate(tx, actor), cap); }
  function receipt(operation, actor, commandId, capability) {
    authority(actor, capability);
    return db.collection('platformCommands').doc(digest(JSON.stringify([operation, actor.userId, identifier(commandId)])));
  }
  function replay(doc, expected) {
    if (!doc.exists) return null;
    if (doc.data().fingerprint !== expected) fail(409, 'COMMAND_CONFLICT', 'Command was used for different input');
    return { ...doc.data().result, replayed: true };
  }
  function record(tx, ref, fingerprint, result, actor) {
    tx.create(ref, { fingerprint, result, actorId: actor.userId, createdAt: new Date(now()) });
  }
  function audit(tx, id, event, actor, restaurantId, values = {}) {
    tx.create(db.collection('platformAudit').doc(id), { eventId: id, event, actorId: actor.userId, actorKind: 'platform',
      restaurantId: restaurantId || null, createdAt: new Date(now()), ...values });
  }
  async function createDraft(input, actor) {
    authority(actor, 'platform.clients.manage');
    fields(input, ['commandId', 'restaurantName', 'brandName', 'ownerName', 'ownerEmail', 'ownerPhone', 'country', 'state', 'city', 'address', 'subscription', 'notes']);
    const body = { restaurantName: text(input.restaurantName, 120), brandName: text(input.brandName, 120, true), ownerName: text(input.ownerName, 120),
      ownerLogin: loginName(text(input.ownerEmail, 254)), ownerPhone: text(input.ownerPhone, 40), country: text(input.country, 80),
      state: text(input.state, 100), city: text(input.city, 100), address: text(input.address, 500), notes: text(input.notes, 1000, true),
      subscription: subscription(input.subscription) };
    const ref = drafts().doc(), command = receipt('draft', actor, input.commandId, 'platform.clients.manage'), hash = fingerprint(body);
    return db.runTransaction(async tx => {
      await current(tx, actor, 'platform.clients.manage');
      const previous = replay(await tx.get(command), hash); if (previous) return previous;
      const result = { ok: true, clientId: ref.id, status: 'pending' };
      tx.create(ref, { ...body, status: 'pending', revision: 1, createdAt: new Date(now()), createdBy: actor.userId });
      record(tx, command, hash, result, actor); audit(tx, command.id, 'client_draft_created', actor, null, { clientId: ref.id });
      return { ...result, replayed: false };
    });
  }
  async function getDraft(id, actor) {
    authority(actor, 'platform.clients.read'); const row = await drafts().doc(identifier(id)).get();
    if (!row.exists) fail(404, 'NOT_FOUND', 'Client not found');
    const { approvalFingerprint, approvalResult, ...safe } = row.data();
    return { ok: true, client: { id: row.id, ...safe } };
  }
  async function approve(id, input, actor) {
    authority(actor, 'platform.clients.manage'); identifier(id);
    fields(input, ['commandId', 'ownerPassword', 'activation', 'reason', 'reviewedLatinName']);
    const activation = input.activation === true;
    if (input.activation !== undefined && !activation || activation && input.ownerPassword !== undefined) fail(400, 'INVALID_INPUT', 'Choose owner activation without an operator password');
    const reason = text(input.reason, 500); if (reason.length < 8) fail(400, 'REASON_REQUIRED', 'Approval reason is required');
    const rendering = input.reviewedLatinName ? { reviewedLatinName: text(input.reviewedLatinName, 120) } : {};
    const hash = fingerprint({ clientId: id, reason, ...rendering, ...(activation ? { activation: true } : { ownerPassword: input.ownerPassword }) });
    const command = receipt('approve', actor, input.commandId, 'platform.clients.manage'), draftRef = drafts().doc(id);
    // A cheap read avoids rehashing successful retries. Transaction rechecks everything.
    const prior = await command.get();
    if (prior.exists) return db.runTransaction(async tx => {
      await current(tx, actor, 'platform.clients.manage');
      return replay(await tx.get(command), hash) || fail(409, 'COMMAND_CONFLICT', 'Command requires reconciliation');
    });
    let passwordHash;
    const draft = await draftRef.get();
    if (!draft.exists) fail(404, 'NOT_FOUND', 'Client not found');
    if (!activation && !prior.exists && draft.data().status === 'pending') {
      const workKey = fingerprint({ clientId: id, ownerPassword: input.ownerPassword });
      if (!hashWork.has(workKey)) hashWork.set(workKey, hashPassword(input.ownerPassword).finally(() => hashWork.delete(workKey)));
      passwordHash = await hashWork.get(workKey);
    }
    const restaurantId = `rst_${randomBytes(16).toString('hex')}`, profileId = `own_${randomBytes(16).toString('hex')}`;
    return db.runTransaction(async tx => {
      await current(tx, actor, 'platform.clients.manage');
      const previous = replay(await tx.get(command), hash); if (previous) return previous;
      const row = await tx.get(draftRef); const client = row.data();
      if (!client) fail(404, 'NOT_FOUND', 'Client not found');
      if (client.status === 'approved') {
        if (client.approvalFingerprint !== hash) fail(409, 'APPROVAL_CONFLICT', 'Client was approved with different input');
        record(tx, command, hash, client.approvalResult, actor);
        return { ...client.approvalResult, replayed: true };
      }
      if (client.status !== 'pending' || (!activation && !passwordHash)) fail(409, 'CLIENT_STATE_CONFLICT', 'Client state requires review');
      const userRef = db.collection('authUsers').doc(digest(client.ownerLogin));
      const memberRef = db.collection('memberships').doc(digest(`${userRef.id}:${restaurantId}`));
      const existing = await tx.get(userRef);
      // Legacy profile emails without an authUser are ambiguous too; never adopt them.
      const legacy = await tx.get(db.collection('admins'));
      if (existing.exists || legacy.docs.some(doc => typeof doc.data().email === 'string' && doc.data().email.trim().toLowerCase() === client.ownerLogin)) fail(409, 'ACCOUNT_CONFLICT', 'Existing login requires explicit reconciliation');
      const createdAt = new Date(now());
      const restaurantAlias = await publicIds.allocate(tx, publicIds.scope(db, restaurantId), null, client.restaurantName, rendering.reviewedLatinName);
      const result = { ok: true, clientId: id, restaurantId, restaurantAlias, ownerUserId: userRef.id, membershipId: memberRef.id, setupStatus: 'incomplete' };
      tx.create(tenants().doc(restaurantId), { restaurantId, restaurantAlias, clientId: id, restaurantName: client.restaurantName, brandName: client.brandName,
        country: client.country, state: client.state, city: client.city, address: client.address,
        ownerUserId: userRef.id, status: 'active', setupStatus: 'incomplete', version: 1, createdAt, createdBy: actor.userId });
      tx.create(db.collection('admins').doc(profileId), { restaurantId, restaurantName: client.restaurantName, name: client.ownerName,
        email: client.ownerLogin, phone: client.ownerPhone, createdAt });
      tx.create(userRef, { login: client.ownerLogin, passwordHash: passwordHash || null, enabled: !activation, activationPending: activation, membershipId: memberRef.id, version: 1, updatedAt: createdAt });
      tx.create(memberRef, { userId: userRef.id, restaurantId, role: 'owner', grants: [], adminId: profileId, enabled: true, version: 1 });
      tx.create(subscriptions().doc(restaurantId), { ...client.subscription, restaurantId, createdAt, updatedAt: createdAt });
      tx.update(draftRef, { status: 'approved', restaurantId, approvedAt: createdAt, approvedBy: actor.userId, approvalFingerprint: hash, approvalResult: result });
      record(tx, command, hash, result, actor);
      for (const event of ['client_approved', 'tenant_generated', 'owner_created', 'subscription_created']) audit(tx, `${command.id}-${event}`, event, actor, restaurantId, { clientId: id, reason });
      return { ...result, replayed: false };
    });
  }
  async function getTenant(id, actor) {
    authority(actor, 'platform.clients.read'); identifier(id);
    const [tenant, subscription] = await Promise.all([tenants().doc(id).get(), subscriptions().doc(id).get()]);
    if (!tenant.exists || !subscription.exists) fail(404, 'NOT_FOUND', 'Managed tenant not found');
    const active = currentSubscription(subscription.data(), new Date(now()).toISOString().slice(0, 10));
    return { ok: true, tenant: tenant.data(), subscription: { ...subscription.data(), ...active, version: subscription.data().version || 1 }, entitlements: entitlements(active.plan, tenant.data().entitlementOverrides, tenant.data().status === 'active' && active.subscriptionStatus === 'configured') };
  }
  async function status(id, input, actor) {
    authority(actor, 'platform.tenants.manage'); identifier(id);
    fields(input, ['commandId', 'status', 'expectedVersion', 'expectedStatus', 'reason']);
    if (!['active', 'suspended'].includes(input.status) || !Number.isSafeInteger(input.expectedVersion) || input.expectedVersion < 1) fail(400, 'INVALID_INPUT', 'Invalid tenant status or version');
    const reason = text(input.reason, 500); if (reason.length < 8) fail(400, 'REASON_REQUIRED', 'Status change reason is required');
    if (input.expectedStatus !== undefined && !['active', 'suspended'].includes(input.expectedStatus)) fail(400, 'INVALID_INPUT', 'Invalid expected status');
    const command = receipt('tenant-status', actor, input.commandId, 'platform.tenants.manage'), hash = fingerprint({ restaurantId: id, status: input.status, expectedVersion: input.expectedVersion, reason, ...(input.expectedStatus ? { expectedStatus: input.expectedStatus } : {}) });
    return db.runTransaction(async tx => {
      await current(tx, actor, 'platform.tenants.manage');
      const previous = replay(await tx.get(command), hash); if (previous) return previous;
      const ref = tenants().doc(id), row = await tx.get(ref), tenant = row.data();
      if (!tenant) fail(404, 'NOT_FOUND', 'Managed tenant not found');
      if (tenant.restaurantId !== id) fail(409, 'RECONCILIATION_REQUIRED', 'Tenant binding requires reconciliation');
      if (tenant.version !== input.expectedVersion || input.expectedStatus && input.expectedStatus !== tenant.status) fail(409, 'VERSION_CONFLICT', 'Refresh the tenant before changing status');
      const result = { ok: true, restaurantId: id, status: input.status, version: tenant.version + (tenant.status === input.status ? 0 : 1), eventId: command.id };
      tx.update(ref, { status: result.status, version: result.version, updatedAt: new Date(now()) });
      record(tx, command, hash, result, actor);
      audit(tx, command.id, input.status === 'suspended' ? 'tenant_suspended' : 'tenant_reactivated', actor, id, { clientId: tenant.clientId || null, reason, previousStatus: tenant.status, newStatus: input.status, before: { status: tenant.status, version: tenant.version }, after: { status: result.status, version: result.version }, commandId: command.id, result });
      return { ...result, replayed: false };
    });
  }
  // Only a protected platform action can issue an activation capability. Raw
  // capability material is returned to that caller, never persisted or audited.
  async function issueActivation(id, input, actor) {
    fields(input, ['commandId']); identifier(id);
    const command = receipt('activation', actor, input.commandId, 'platform.clients.manage'), hash = fingerprint({ clientId: id });
    const raw = fingerprint({ purpose: 'owner-activation-v1', command: command.id });
    const activationRef = db.collection('ownerActivations').doc(digest(raw));
    const result = await db.runTransaction(async tx => {
      await current(tx, actor, 'platform.clients.manage');
      const prior = await tx.get(command);
      const client = (await tx.get(drafts().doc(id))).data();
      if (!client?.restaurantId) fail(409, 'CLIENT_STATE_CONFLICT', 'Approve the client first');
      const tenant = (await tx.get(tenants().doc(client.restaurantId))).data();
      const userRef = db.collection('authUsers').doc(tenant.ownerUserId), user = (await tx.get(userRef)).data();
      const activationRow = (await tx.get(activationRef)).data();
      if (tenant.status !== 'active' || !user?.activationPending || user.enabled) fail(409, 'ACTIVATION_UNAVAILABLE', 'Owner activation is unavailable');
      if (prior.exists) {
        const previous = replay(prior, hash);
        if (!activationRow || activationRow.usedAt || activationRow.expiresAt.toMillis() <= now() || user.activationId !== activationRef.id) fail(409, 'ACTIVATION_EXPIRED', 'Create a new activation link');
        return previous;
      }
      const expiresAt = new Date(now() + 30 * 60 * 1000);
      tx.create(activationRef, { userId: userRef.id, restaurantId: client.restaurantId, clientId: id, expiresAt, usedAt: null });
      tx.update(userRef, { activationId: activationRef.id }); // Rotates any earlier link.
      const result = { ok: true, expiresAt: expiresAt.toISOString() };
      record(tx, command, hash, result, actor);
      audit(tx, command.id, 'owner_activation_issued', actor, client.restaurantId, { clientId: id });
      return result;
    });
    return { ...result, activationToken: raw };
  }
  async function activate(input) {
    fields(input, ['token', 'password']);
    if (typeof input.token !== 'string' || !/^[a-f0-9]{64}$/.test(input.token)) fail(400, 'ACTIVATION_INVALID', 'Activation link is invalid or expired');
    const ref = db.collection('ownerActivations').doc(digest(input.token));
    const peek = (await ref.get()).data();
    if (!peek || peek.usedAt || peek.expiresAt.toMillis() <= now()) fail(410, 'ACTIVATION_INVALID', 'Activation link is invalid or expired');
    const passwordHash = await hashPassword(input.password);
    await db.runTransaction(async tx => {
      const row = (await tx.get(ref)).data();
      if (!row || row.usedAt || row.expiresAt.toMillis() <= now()) fail(410, 'ACTIVATION_INVALID', 'Activation link is invalid or expired');
      const userRef = db.collection('authUsers').doc(row.userId), user = (await tx.get(userRef)).data();
      const tenant = (await tx.get(tenants().doc(row.restaurantId))).data();
      const member = user && (await tx.get(db.collection('memberships').doc(user.membershipId))).data();
      if (!user?.activationPending || user.enabled || user.activationId !== ref.id || tenant?.status !== 'active' ||
          tenant.ownerUserId !== row.userId || !member?.enabled || member.role !== 'owner' || member.restaurantId !== row.restaurantId) fail(410, 'ACTIVATION_INVALID', 'Activation link is invalid or expired');
      tx.update(userRef, { passwordHash, enabled: true, activationPending: false, activationId: null, version: user.version + 1, updatedAt: new Date(now()) });
      tx.update(ref, { usedAt: new Date(now()) });
      tx.create(db.collection('platformAudit').doc(), { event: 'owner_activated', actorId: row.userId, actorKind: 'owner', restaurantId: row.restaurantId, clientId: row.clientId, createdAt: new Date(now()) });
    });
    return { ok: true }; // Login is a separate existing session-authentication flow.
  }
  async function setup(input, actor, restaurantSecurity) {
    requireCapability(actor, 'admin');
    if (actor.kind !== 'staff' || actor.role !== 'owner') fail(403, 'FORBIDDEN', 'Owner access required');
    const keys = ['restaurantName', 'brandName', 'phone', 'businessEmail', 'country', 'state', 'city', 'address', 'restaurantTimezone', 'openingHours'];
    let profile;
    if (input !== null) {
      fields(input, keys);
      profile = Object.fromEntries(keys.map(key => [key, text(input[key], ['address', 'openingHours'].includes(key) ? 500 : key === 'businessEmail' ? 254 : 120, key === 'brandName')]));
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.businessEmail)) fail(400, 'INVALID_INPUT', 'Valid business email required');
      try { new Intl.DateTimeFormat('en', { timeZone: profile.restaurantTimezone }); } catch { fail(400, 'INVALID_INPUT', 'Valid timezone required'); }
    }
    return db.runTransaction(async tx => {
      const fresh = await restaurantSecurity.revalidate(tx, actor);
      const ref = tenants().doc(fresh.restaurantId), tenant = (await tx.get(ref)).data();
      const adminRef = db.collection('admins').doc(fresh.adminId), admin = (await tx.get(adminRef)).data();
      if (!tenant || tenant.ownerUserId !== fresh.userId || admin?.restaurantId !== fresh.restaurantId) fail(403, 'FORBIDDEN', 'Managed owner setup required');
      if (!profile) return { ok: true, restaurantId: fresh.restaurantId, setupStatus: tenant.setupStatus, profile: Object.fromEntries(keys.map(k => [k, admin[k] || tenant[k] || (k === 'businessEmail' ? admin.email : '') || ''])) };
      tx.update(adminRef, { ...profile, location: profile.address });
      tx.update(ref, { ...profile, setupStatus: 'complete', version: tenant.version + 1, updatedAt: new Date(now()) });
      tx.create(db.collection('platformAudit').doc(), { event: 'owner_setup_completed', actorId: fresh.userId, actorKind: 'owner', restaurantId: fresh.restaurantId, clientId: tenant.clientId || null, createdAt: new Date(now()) });
      return { ok: true, restaurantId: fresh.restaurantId, setupStatus: 'complete' };
    });
  }
  const controls = require('./platform-controls').createPlatformControls({ db, now, authority, current, receipt, replay, record, audit, fingerprint, fields, text, date, subscription });
  const administrators = require('./platform-administrators').createPlatformAdministrators({ db, security, now, authority, receipt, replay, record, audit, fingerprint, fields, text });
  return { administrators, controls, createDraft, getDraft, approve, getTenant, status, issueActivation, activate, setup, plans: () => ({ ok: true, plans: PLANS, available: AVAILABLE, registry: REGISTRY, comparisons: Object.fromEntries(Object.keys(PLANS).map(plan => [plan, effectiveFeatures(plan)])) }) };
}
module.exports = { createPlatform, PLANS, entitlements };
