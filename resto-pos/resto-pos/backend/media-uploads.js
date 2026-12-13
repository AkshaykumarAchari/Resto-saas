'use strict';

const { createHash } = require('node:crypto');
const { digest, fail, identifier, requireCapability, SecurityError } = require('./security');

const imagePurposes = Object.freeze({
  'profile-photo': { capability: 'admin', field: 'profileImage' },
  'invoice-logo': { capability: 'billing.manage', field: 'logoUrl' },
  'upi-qr': { capability: 'billing.manage', field: 'upiQrUrl' },
});

function createMediaUploads({ db, security, provider }) {
  const operationRef = id => db.collection('uploadOperations').doc(id);
  const fresh = async (tx, actor, capability) => {
    const principal = await security.revalidate(tx, actor);
    if (principal.kind !== 'staff' || principal.userId !== actor.userId || principal.membershipId !== actor.membershipId ||
        principal.restaurantId !== actor.restaurantId) fail(403, 'FORBIDDEN', 'Access denied');
    requireCapability(principal, capability);
    return principal;
  };
  const menuTarget = (actor, commandId) => digest(JSON.stringify(['menu-item', actor.restaurantId, actor.userId, identifier(commandId)]));

  async function run({ actor, capability, purpose, target, commandId, files, intent, check, commit }) {
    identifier(target);
    const planned = Object.fromEntries(Object.entries(files).map(([field, file]) => [field, {
      content: createHash('sha256').update(file.buffer).digest('hex'), mime: file.mimetype,
    }]));
    const fingerprint = digest(JSON.stringify([intent, planned]));
    const key = identifier(commandId || fingerprint);
    const ref = operationRef(digest(JSON.stringify([actor.restaurantId, actor.userId, purpose, target, key])));
    const expected = Object.fromEntries(Object.keys(planned).map(field => [field, {
      publicId: `reztro-${ref.id}-${field}`, mime: planned[field].mime,
    }]));
    const start = await db.runTransaction(async tx => {
      const principal = await fresh(tx, actor, capability);
      const previous = (await tx.get(ref)).data();
      if (previous) {
        if (previous.fingerprint !== fingerprint) fail(409, 'UPLOAD_COMMAND_CONFLICT', 'This upload identity was used for different content');
        if (['linked', 'awaiting_attachment'].includes(previous.state)) return { result: previous.result };
        if (previous.state === 'uploaded') return { uploaded: true };
        fail(409, 'UPLOAD_REVIEW_REQUIRED', 'This upload is in progress or requires review. Do not submit it again.');
      }
      await check(tx, principal);
      tx.create(ref, { restaurantId: principal.restaurantId, actorId: principal.userId, purpose, target,
        fingerprint, expected, assets: {}, state: 'uploading', reviewRequired: true,
        createdAt: new Date(), updatedAt: new Date() });
      return {};
    });
    if (start.result) return start.result;
    if (!start.uploaded) {
      try {
        for (const [field, file] of Object.entries(files)) {
          const asset = await provider(`data:${file.mimetype};base64,${file.buffer.toString('base64')}`, {
            folder: `resto/${actor.restaurantId}`, public_id: expected[field].publicId, resource_type: 'auto', overwrite: false,
          });
          if (typeof asset?.secure_url !== 'string' || !asset.secure_url.startsWith('https://')) throw new Error('Missing secure media URL');
          await ref.update({ [`assets.${field}`]: { url: asset.secure_url,
            publicId: asset.public_id || expected[field].publicId, resourceType: asset.resource_type || (field === 'model' ? 'video' : 'image') }, updatedAt: new Date() });
        }
        await ref.update({ state: 'uploaded', updatedAt: new Date() });
      } catch {
        // A transport failure can follow an accepted provider call. Keep the
        // expected IDs and known assets for review and never guess the outcome.
        await ref.update({ state: 'orphaned', reason: 'provider_outcome_unconfirmed', updatedAt: new Date() }).catch(() => {});
        fail(503, 'UPLOAD_REVIEW_REQUIRED', 'The upload outcome requires review before trying again');
      }
    }
    try {
      return await db.runTransaction(async tx => {
        const principal = await fresh(tx, actor, capability);
        const operation = (await tx.get(ref)).data();
        if (['linked', 'awaiting_attachment'].includes(operation?.state)) return operation.result;
        if (operation?.state !== 'uploaded') fail(409, 'UPLOAD_REVIEW_REQUIRED', 'Upload is unavailable');
        const targetData = await check(tx, principal);
        const urls = Object.fromEntries(Object.entries(operation.assets).map(([field, asset]) => [field, asset.url]));
        const result = commit ? await commit(tx, targetData, urls) : { ok: true, imageUrl: urls.image, uploadId: ref.id };
        tx.update(ref, { result, state: commit ? 'linked' : 'awaiting_attachment',
          reviewRequired: !commit, updatedAt: new Date() });
        return result;
      });
    } catch (error) {
      if (error instanceof SecurityError) {
        await db.runTransaction(async tx => {
          const row = (await tx.get(ref)).data();
          if (row?.state === 'uploaded') tx.update(ref, { state: 'orphaned', reason: error.code, updatedAt: new Date() });
        }).catch(() => {});
      }
      throw error;
    }
  }

  // Read and validate all attachment candidates before the caller writes either
  // the target or operation. Existing URLs and removals need no new operation.
  async function attachments(tx, principal, target, changes) {
    const refs = [];
    for (const { purpose, uploadId, previous, next } of changes) {
      if (!uploadId && (!next || next === previous)) continue;
      if (!uploadId || !next) fail(409, 'UPLOAD_REFERENCE_REQUIRED', 'Select media through the authorized upload form');
      const ref = operationRef(identifier(uploadId));
      const row = (await tx.get(ref)).data();
      if (!row || row.restaurantId !== principal.restaurantId || row.actorId !== principal.userId ||
          row.purpose !== purpose || row.target !== target || row.assets?.image?.url !== next ||
          !['awaiting_attachment', 'linked'].includes(row.state)) {
        fail(403, 'FORBIDDEN', 'Upload does not belong to this media target');
      }
      if (row.state === 'awaiting_attachment') refs.push(ref);
    }
    return refs;
  }
  function link(tx, refs) {
    for (const ref of refs) tx.update(ref, { state: 'linked', reviewRequired: false, updatedAt: new Date() });
  }
  // Record a removal from one field. Even a known upload may still be used by
  // delivery URL aliases or historical order snapshots outside these live fields.
  async function recordDetachments(tx, actor, collection, target, before, after) {
    const fields = { menuItems: ['imageUrl', 'modelUrl'], admins: ['profileImage'], billingConfig: ['logoUrl', 'upiQrUrl'] };
    const removed = fields[collection].filter(field => typeof before?.[field] === 'string' && before[field] &&
      before[field] !== 'https://via.placeholder.com/160' && before[field] !== after[field]);
    if (!removed.length) return;
    const { restaurantId } = actor;
    const operations = await tx.get(db.collection('uploadOperations').where('restaurantId', '==', restaurantId).where('target', '==', target));
    let header = after;
    if (collection !== 'billingConfig') {
      const billing = (await tx.get(db.collection('billingConfig').doc(restaurantId))).data();
      header = billing?.restaurantId === undefined || billing.restaurantId === restaurantId ? billing?.header : undefined;
    }
    const records = [];
    for (const field of removed) {
      const url = before[field];
      const matches = await Promise.all(['menuItems', 'admins'].flatMap(name => fields[name].map(async key => {
        const docs = await tx.get(db.collection(name).where('restaurantId', '==', restaurantId).where(key, '==', url).limit(2).select());
        return docs.docs.some(doc => name !== collection || doc.id !== target);
      })));
      const shared = matches.includes(true) || fields[collection].some(key => after[key] === url) ||
        fields.billingConfig.some(key => header?.[key] === url);
      const purposes = collection === 'menuItems' ? ['menu-create', 'menu-update'] :
        [Object.keys(imagePurposes).find(purpose => imagePurposes[purpose].field === field)];
      const asset = field === 'modelUrl' ? 'model' : 'image';
      const sources = operations.docs.filter(doc => purposes.includes(doc.data().purpose) &&
        doc.data().state === 'linked' && doc.data().assets?.[asset]?.url === url);
      records.push({ restaurantId, collection, target, field, url, replacementUrl: after[field] || null,
        actorId: actor.userId, detachedAt: new Date(), state: 'review_required',
        sharedReferenceObserved: shared, uploadOperationId: sources.length === 1 ? sources[0].id : null });
    }
    for (const record of records) tx.create(db.collection('mediaDetachmentReviews').doc(), record);
  }
  return { run, fresh, menuTarget, attachments, link, recordDetachments };
}

module.exports = { createMediaUploads, imagePurposes };
