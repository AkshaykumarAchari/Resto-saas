'use strict';
// Inert shared configuration: no database, authentication or POS dependencies.
const FEATURES = Object.freeze({ inventory: false, loyalty: false, promotions: false, reservations: false, helpers: false });
const FEATURE_KEYS = Object.freeze(['qrOrdering', 'kds', 'inventory', 'promotions', 'advancedAnalytics', 'aiAnalytics', 'multiOutlet']);
const REGISTRY = Object.freeze(Object.fromEntries(FEATURE_KEYS.map(key => {
  const core = ['qrOrdering', 'kds'].includes(key);
  return [key, Object.freeze({ implemented: core, operational: core || FEATURES[key] === true, securityApproved: core })];
})));
// Retain the approved01A allocations. Tier names never confer unfinished rights.
const core = Object.freeze(Object.fromEntries(FEATURE_KEYS.map(key => [key, ['qrOrdering', 'kds'].includes(key)])));
const PLANS = Object.freeze(Object.fromEntries(['STANDARD', 'PREMIUM', 'ELITE'].map(name => [name, Object.freeze({ version: 1, features: core })])));
const AVAILABLE = Object.freeze(Object.fromEntries(FEATURE_KEYS.map(key => [key, REGISTRY[key].implemented && REGISTRY[key].operational && REGISTRY[key].securityApproved])));
const TERM_KEYS = Object.freeze(['plan', 'planVersion', 'billingCycle', 'agreedPrice', 'currency', 'startDate', 'renewalDate', 'trialEnd', 'subscriptionStatus']);
const STATES = Object.freeze({ configured: Object.freeze(['configured', 'paused', 'cancelled']), paused: Object.freeze(['paused', 'configured', 'cancelled']), cancelled: Object.freeze([]) });
const terms = input => Object.fromEntries(TERM_KEYS.map(key => [key, input[key] ?? (key === 'trialEnd' ? null : undefined)]));
function currentSubscription(record, today) {
  return terms(record.scheduled && record.scheduled.effectiveDate <= today ? record.scheduled.terms : record);
}
function effectiveFeatures(plan, overrides = {}, accountActive = true) {
  return Object.fromEntries(FEATURE_KEYS.map(key => {
    const product = REGISTRY[key], included = PLANS[plan]?.features[key] === true;
    const override = Object.hasOwn(overrides, key) ? overrides[key] : null;
    const entitled = override === null ? included : override === true;
    const enabled = accountActive && entitled && product.implemented && product.operational && product.securityApproved;
    return [key, { ...product, included, override, entitled, enabled, effective: enabled, reason: enabled ? null : !product.implemented ? 'Product not implemented' : !product.securityApproved ? 'Security review pending' : !product.operational ? 'Operationally unavailable' : !accountActive ? 'Account or subscription inactive' : override === false ? 'Tenant exception disables feature' : 'Not included in plan' }];
  }));
}
module.exports = { FEATURES, FEATURE_KEYS, REGISTRY, PLANS, AVAILABLE, STATES, TERM_KEYS, terms, currentSubscription, effectiveFeatures };
