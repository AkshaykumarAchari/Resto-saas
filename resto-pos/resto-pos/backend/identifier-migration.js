'use strict';

const { FieldPath } = require('firebase-admin/firestore');
const { allocate, scope } = require('./public-identifiers');
const { isIdentifier } = require('./security');

// A cursor is an exact document key in this collection, including keys that need identity review.
function isDocumentKey(value) {
  return typeof value === 'string' && value.length > 0 && value !== '.' && value !== '..' &&
    !value.includes('/') && value.isWellFormed() && Buffer.byteLength(value, 'utf8') <= 1500;
}

async function verifiedTenant(tx, db, tenantId) {
  const tenant = (await tx.get(db.collection('restaurantTenants').doc(tenantId))).data();
  if (!tenant || tenant.restaurantId !== tenantId || !isIdentifier(tenant.clientId) || !isIdentifier(tenant.ownerUserId)) return false;
  const [client, owner] = await Promise.all([
    tx.get(db.collection('platformClients').doc(tenant.clientId)),
    tx.get(db.collection('authUsers').doc(tenant.ownerUserId)),
  ]);
  if (client.data()?.restaurantId !== tenantId || client.data()?.status !== 'approved' || !isIdentifier(owner.data()?.membershipId)) return false;
  const membership = (await tx.get(db.collection('memberships').doc(owner.data().membershipId))).data();
  return membership?.userId === tenant.ownerUserId && membership.restaurantId === tenantId && membership.role === 'owner';
}

async function migrateRecord(db, kind, id, apply, reviewedLatinName) {
  if (!isIdentifier(id)) return { id, outcome: 'review', reason: 'UNSUPPORTED_CANONICAL_ID' };
  const restaurant = kind === 'restaurant';
  const ref = db.collection(restaurant ? 'restaurantTenants' : 'staff').doc(id);
  return db.runTransaction(async tx => {
    const row = (await tx.get(ref)).data();
    if (!row) return { id, outcome: 'review', reason: 'MISSING_RECORD' };
    const tenantId = row.restaurantId;
    if (!isIdentifier(tenantId) || restaurant && tenantId !== id || !await verifiedTenant(tx, db, tenantId)) {
      return { id, outcome: 'review', reason: 'TENANT_ANCHOR' };
    }
    const ns = scope(db, tenantId, restaurant ? undefined : id);
    const existing = await tx.get(ns.forward.where('target', '==', ns.target).limit(2));
    if (existing.size > 1 || existing.size === 1 && existing.docs[0].id !== row[ns.field]) {
      return { id, outcome: 'review', reason: 'RESERVATION_CONFLICT' };
    }
    const alias = await allocate(tx, ns, row, restaurant ? row.restaurantName : row.name, reviewedLatinName, undefined, !apply);
    if (row[ns.field] !== undefined) return { id, alias, outcome: 'verified' };
    if (!apply) return { id, outcome: 'eligible' };
    tx.update(ref, { [ns.field]: alias });
    return { id, alias, outcome: 'allocated' };
  }, apply ? {} : { readOnly: true });
}

async function migratePage(db, { kind, apply = false, after, record, limit = 25, reviewedLatinName }) {
  if (!['restaurant', 'employee'].includes(kind) || typeof apply !== 'boolean' || !Number.isInteger(limit) || limit < 1 || limit > 100 ||
      (after !== undefined && !isDocumentKey(after)) || (record !== undefined && !isDocumentKey(record)) ||
      record && after || reviewedLatinName && !record) throw new Error('Invalid migration scope');
  let ids, more = false;
  if (record) ids = [record];
  else {
    let query = db.collection(kind === 'restaurant' ? 'restaurantTenants' : 'staff').orderBy(FieldPath.documentId());
    if (after) query = query.startAfter(after);
    const page = await query.limit(limit + 1).get();
    ids = page.docs.slice(0, limit).map(row => row.id);
    more = page.size > limit;
  }
  const rows = [];
  for (const id of ids) {
    try { rows.push(await migrateRecord(db, kind, id, apply, reviewedLatinName)); }
    catch (error) {
      const review = ['ALIAS_REVIEW_REQUIRED', 'ALIAS_NAMESPACE_FULL', 'LATIN_NAME_REQUIRED', 'NAME_REQUIRED'].includes(error.code);
      rows.push({ id, outcome: review ? 'review' : 'unconfirmed', reason: String(error.code || 'INFRASTRUCTURE') });
      if (!review) return { kind, apply, rows, complete: false, nextAfter: rows.at(-2)?.id || after || null };
    }
  }
  return { kind, apply, rows, complete: !more, nextAfter: more ? ids.at(-1) : null };
}

module.exports = { migratePage };
