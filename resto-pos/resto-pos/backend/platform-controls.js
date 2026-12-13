'use strict';
// Administrative contracts only. Reuse onboarding's validators/receipt/audit
// infrastructure; never write restaurant billing, order or payment records.
const { fail, identifier } = require('./security');
const { REGISTRY, AVAILABLE, STATES, terms, currentSubscription, effectiveFeatures } = require('./platform-configuration');

function createPlatformControls({ db, now, authority, current, receipt, replay, record, audit, fingerprint, fields, text, date, subscription }) {
  const today = () => new Date(now()).toISOString().slice(0, 10);
  function reason(value) { const result = text(value, 500); if (result.length < 8) fail(400, 'REASON_REQUIRED', 'Administrative reason required'); return result; }
  function version(value) { if (!Number.isSafeInteger(value) || value < 1) fail(400, 'INVALID_INPUT', 'Expected version required'); return value; }
  async function load(tx, id) {
    const tenantRef = db.collection('restaurantTenants').doc(identifier(id)), subRef = db.collection('tenantSubscriptions').doc(id);
    const tenant = (await tx.get(tenantRef)).data(), stored = (await tx.get(subRef)).data();
    if (!tenant || !stored) fail(404, 'NOT_FOUND', 'Managed tenant not found');
    if (tenant.restaurantId !== id || stored.restaurantId !== id) fail(409, 'RECONCILIATION_REQUIRED', 'Tenant binding requires reconciliation');
    return { tenantRef, subRef, tenant, stored, active: currentSubscription(stored, today()) };
  }
  const effective = (s, overrides, tenant) => effectiveFeatures(s.plan, overrides, tenant.status === 'active' && s.subscriptionStatus === 'configured');
  function view(id, state) {
    const { tenant, stored, active } = state;
    return { restaurantId: id, tenantVersion: tenant.version, status: tenant.status,
      subscriptionVersion: stored.version || 1, subscription: active,
      scheduled: stored.scheduled?.effectiveDate > today() ? stored.scheduled : null,
      originalAgreement: terms(stored.originalAgreement || stored), overrides: tenant.entitlementOverrides || {},
      entitlements: effective(active, tenant.entitlementOverrides, tenant), asOf: today() };
  }
  function prepare(kind, input, state) {
    const { tenant, stored, active } = state;
    if (kind === 'subscription') {
      fields(input, ['commandId', 'expectedVersion', 'expectedTenantVersion', 'effectiveDate', 'changes', 'reason']);
      const why = reason(input.reason), effectiveDate = date(input.effectiveDate);
      if (version(input.expectedVersion) !== (stored.version || 1) || version(input.expectedTenantVersion) !== tenant.version) fail(409, 'VERSION_CONFLICT', 'Refresh subscription and tenant before changing');
      if (effectiveDate < today()) fail(400, 'INVALID_INPUT', 'Backdated amendments are not permitted');
      if (stored.scheduled?.effectiveDate > today()) fail(409, 'SCHEDULE_CONFLICT', 'An amendment is already scheduled; review it before another change');
      fields(input.changes, ['plan', 'billingCycle', 'agreedPrice', 'currency', 'renewalDate', 'trialEnd', 'subscriptionStatus']);
      if (!Object.keys(input.changes).length) fail(400, 'INVALID_INPUT', 'Subscription changes required');
      for (const [key, value] of Object.entries(input.changes)) {
        if (key === 'agreedPrice' ? !['number', 'string'].includes(typeof value) : !(key === 'trialEnd' && value === null) && typeof value !== 'string') fail(400, 'INVALID_INPUT', 'Invalid subscription field type');
      }
      const merged = { ...active, ...input.changes };
      const next = subscription(Object.fromEntries(['plan', 'billingCycle', 'agreedPrice', 'currency', 'startDate', 'renewalDate', 'trialEnd'].map(k => [k, merged[k]])));
      next.subscriptionStatus = merged.subscriptionStatus;
      if (!STATES[active.subscriptionStatus]?.includes(next.subscriptionStatus)) fail(409, 'STATE_CONFLICT', 'Unsupported subscription transition');
      if (next.subscriptionStatus === 'configured' && next.renewalDate <= effectiveDate) fail(400, 'INVALID_INPUT', 'Renewal must follow the effective date');
      if (JSON.stringify(next) === JSON.stringify(active)) fail(409, 'NO_CHANGE', 'No subscription change');
      return { reason: why, effectiveDate, before: active, after: next,
        entitlements: effective(next, tenant.entitlementOverrides, tenant) };
    }
    if (kind === 'exceptions') {
      fields(input, ['commandId', 'expectedVersion', 'expectedSubscriptionVersion', 'feature', 'value', 'reason']);
      const why = reason(input.reason);
      if (version(input.expectedVersion) !== tenant.version || version(input.expectedSubscriptionVersion) !== (stored.version || 1)) fail(409, 'VERSION_CONFLICT', 'Refresh tenant and subscription before changing');
      if (typeof input.feature !== 'string' || !Object.hasOwn(REGISTRY, input.feature) || ![true, false, null].includes(input.value)) fail(400, 'INVALID_INPUT', 'Known feature and boolean exception or null revocation required');
      if (input.value === true && !AVAILABLE[input.feature]) fail(403, 'FEATURE_UNAVAILABLE', 'An exception cannot enable an unfinished or restricted feature');
      const before = tenant.entitlementOverrides || {}, after = { ...before };
      if (input.value === null) delete after[input.feature]; else after[input.feature] = input.value;
      if (JSON.stringify(before) === JSON.stringify(after)) fail(409, 'NO_CHANGE', 'No feature exception change');
      return { reason: why, before, after, entitlements: effective(active, after, tenant) };
    }
    fail(400, 'INVALID_INPUT', 'Unknown control operation');
  }
  async function read(id, actor) {
    authority(actor, 'platform.configuration.read');
    return db.runTransaction(async tx => { await current(tx, actor, 'platform.configuration.read'); return { ok: true, ...view(id, await load(tx, id)) }; });
  }
  async function preview(id, input, actor) {
    fields(input, ['operation', 'change']); authority(actor, 'platform.configuration.read');
    return db.runTransaction(async tx => {
      await current(tx, actor, 'platform.configuration.read'); const state = await load(tx, id);
      const result = prepare(input.operation, input.change, state);
      return { ok: true, preview: true, ...view(id, state), proposal: result };
    });
  }
  async function change(id, kind, input, actor) {
    identifier(id);
    const cap = kind === 'subscription' ? 'platform.subscriptions.manage' : 'platform.entitlements.manage';
    authority(actor, cap);
    const command = receipt(kind, actor, input?.commandId, cap);
    // Normalize field order without accepting nested arbitrary configuration.
    const stable = value => value && typeof value === 'object' && !Array.isArray(value) ? Object.fromEntries(Object.keys(value).sort().map(k => [k, stable(value[k])])) : value;
    const hash = fingerprint({ restaurantId: id, input: stable(input) });
    return db.runTransaction(async tx => {
      await current(tx, actor, cap);
      const previous = replay(await tx.get(command), hash); if (previous) return previous;
      const state = await load(tx, id), proposal = prepare(kind, input, state);
      const { tenant, stored, tenantRef, subRef } = state;
      const updatedAt = new Date(now());
      let result;
      if (kind === 'subscription') {
        const nextVersion = (stored.version || 1) + 1;
        const original = terms(stored.originalAgreement || stored);
        if (!stored.originalAgreement) tx.create(subRef.collection('revisions').doc('1'), { version: 1, terms: original, effectiveDate: original.startDate, source: 'original_agreement', createdAt: stored.createdAt });
        const scheduled = proposal.effectiveDate > today() ? { effectiveDate: proposal.effectiveDate, terms: proposal.after } : null;
        tx.update(subRef, { ...(scheduled ? state.active : proposal.after), version: nextVersion, originalAgreement: original, scheduled, updatedAt });
        tx.create(subRef.collection('revisions').doc(String(nextVersion)), { version: nextVersion, terms: proposal.after, previous: proposal.before,
          effectiveDate: proposal.effectiveDate, actorId: actor.userId, reason: proposal.reason, commandId: command.id, createdAt: updatedAt });
        result = { ok: true, restaurantId: id, version: nextVersion, effectiveDate: proposal.effectiveDate, eventId: command.id };
      } else {
        tx.update(tenantRef, { entitlementOverrides: proposal.after, version: tenant.version + 1, updatedAt });
        result = { ok: true, restaurantId: id, version: tenant.version + 1, eventId: command.id };
      }
      record(tx, command, hash, result, actor);
      audit(tx, command.id, kind === 'subscription' ? 'subscription_amended' : input.value === null ? 'tenant_exception_revoked' : 'tenant_exception_set', actor, id,
        { clientId: tenant.clientId || null, reason: proposal.reason, before: proposal.before, after: proposal.after,
          result, commandId: command.id, ...(proposal.effectiveDate ? { effectiveDate: proposal.effectiveDate } : {}) });
      return { ...result, replayed: false };
    });
  }
  return { read, preview, change };
}
module.exports = { createPlatformControls };
