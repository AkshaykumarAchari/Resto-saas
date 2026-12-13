'use strict';

const { randomInt } = require('node:crypto');

const RESTAURANT = /^[A-Z]{3}-[0-9]{6}$/;
const EMPLOYEE = /^[A-Z]{4}[0-9]{2,4}$/;
const NORMALIZATION_VERSION = 1;
const ATTEMPTS_PER_WIDTH = 8;

function reject(status, code, message) {
  require('./security').fail(status, code, message);
}

function prefixFor(name, length, reviewedName) {
  function letters(value) {
    if (typeof value !== 'string' || value.length > 120) return '';
    const chars = value.normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\p{L}]/gu, '');
    return /^[a-z]+$/i.test(chars) ? chars.toUpperCase() : '';
  }
  if (typeof name !== 'string' || !name.trim() || name.length > 120) reject(422, 'NAME_REQUIRED', 'A source name is required for the public ID.');
  const original = letters(name);
  const prefix = original || letters(reviewedName);
  if (!prefix) reject(422, 'LATIN_NAME_REQUIRED', 'Provide a reviewed Latin rendering for the public ID.');
  return prefix.slice(0, length).padEnd(length, 'X');
}

function scope(db, tenantId, staffId) {
  const { isIdentifier } = require('./security');
  if (!isIdentifier(tenantId) || (staffId !== undefined && !isIdentifier(staffId))) {
    reject(409, 'UNSUPPORTED_CANONICAL_ID', 'The canonical restaurant or staff ID requires review.');
  }
  if (staffId === undefined) return {
    pattern: RESTAURANT, field: 'restaurantAlias', target: tenantId, widths: [6],
    forward: db.collection('restaurantAliases'), reverse: db.collection('restaurantAliasOwners'),
    counts: db.collection('restaurantAliasCapacity'), subject: db.collection('restaurantTenants').doc(tenantId),
  };
  const tenant = db.collection('employeeAliasNamespaces').doc(tenantId);
  return {
    pattern: EMPLOYEE, field: 'employeeAlias', target: staffId, widths: [2, 3, 4],
    forward: tenant.collection('aliases'), reverse: tenant.collection('owners'),
    counts: tenant.collection('capacity'), subject: db.collection('staff').doc(staffId),
  };
}

function inconsistent() {
  reject(409, 'ALIAS_REVIEW_REQUIRED', 'Public identifier records require review.');
}

// Caller owns the transaction and writes the returned field onto the subject atomically.
async function allocate(tx, ns, subject, name, reviewedName, draw = randomInt, dryRun = false) {
  const { isIdentifier } = require('./security');
  const owner = (await tx.get(ns.reverse.doc(ns.target))).data();
  if (owner || subject?.[ns.field] !== undefined) {
    if (!owner || !ns.pattern.test(owner.alias) || owner.alias !== subject?.[ns.field]) inconsistent();
    const reservation = (await tx.get(ns.forward.doc(owner.alias))).data();
    if (reservation?.target !== ns.target || reservation.retired === true) inconsistent();
    return owner.alias;
  }
  const isRestaurant = ns.field === 'restaurantAlias';
  const prefix = prefixFor(name, isRestaurant ? 3 : 4, reviewedName);
  let available = false;
  for (const width of ns.widths) {
    const limit = 10 ** width;
    const countRef = ns.counts.doc(prefix + '-' + width);
    const countRow = (await tx.get(countRef)).data();
    const used = countRow === undefined ? 0 : countRow.used;
    if (!Number.isSafeInteger(used) || used < 0 || used > limit) inconsistent();
    if (used === limit) continue;
    available = true;
    if (dryRun) return null;
    for (let attempt = 0; attempt < ATTEMPTS_PER_WIDTH; attempt++) {
      const suffix = String(draw(limit)).padStart(width, '0');
      const alias = prefix + (isRestaurant ? '-' : '') + suffix;
      const ref = ns.forward.doc(alias);
      const taken = (await tx.get(ref)).data();
      if (taken !== undefined) {
        if (!used || !isIdentifier(taken.target) || taken.target === ns.target ||
            (await tx.get(ns.reverse.doc(taken.target))).data()?.alias !== alias) inconsistent();
        continue;
      }
      tx.create(ref, { target: ns.target, normalizationVersion: NORMALIZATION_VERSION });
      tx.create(ns.reverse.doc(ns.target), { alias });
      tx.set(countRef, { used: used + 1 });
      return alias;
    }
  }
  if (available) reject(503, 'ALIAS_COLLISION_LIMIT', 'Public identifier allocation encountered repeated collisions. Retry the original operation.');
  reject(409, 'ALIAS_NAMESPACE_FULL', 'The public identifier prefix is fully reserved. Request an allocation review.');
}

async function resolve(tx, db, alias, tenantId) {
  const { isIdentifier } = require('./security');
  const restaurant = tenantId === undefined;
  const pattern = restaurant ? RESTAURANT : EMPLOYEE;
  if (typeof alias !== 'string' || !pattern.test(alias) || (!restaurant && !isIdentifier(tenantId))) return null;
  const forward = restaurant ? db.collection('restaurantAliases') :
    db.collection('employeeAliasNamespaces').doc(tenantId).collection('aliases');
  const record = (await tx.get(forward.doc(alias))).data();
  if (!record || record.retired === true || !isIdentifier(record.target)) return null;
  const ns = restaurant ? scope(db, record.target) : scope(db, tenantId, record.target);
  const [subject, owner] = await Promise.all([tx.get(ns.subject), tx.get(ns.reverse.doc(ns.target))]);
  if (owner.data()?.alias !== alias || subject.data()?.[ns.field] !== alias ||
      subject.data()?.restaurantId !== (tenantId ?? record.target)) return null;
  return record.target;
}

module.exports = { RESTAURANT, EMPLOYEE, prefixFor, scope, allocate, resolve };
