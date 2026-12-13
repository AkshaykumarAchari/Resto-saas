'use strict';
// Platform identity lifecycle only. Shared security/receipt/audit primitives;
// no restaurant memberships, tenant configuration or financial writes.
const { fail, identifier, digest, token, loginName, hashPassword, platformCapabilities, PLATFORM_CAPABILITIES } = require('./security');
const { FieldPath } = require('firebase-admin/firestore');
const CAPS = { reinvite: 'platform.admins.invite', invite: 'platform.admins.invite', capabilities: 'platform.admins.capabilities', deactivate: 'platform.admins.deactivate', recovery: 'platform.admins.recover' };
const iso = v => v?.toDate ? v.toDate().toISOString() : v instanceof Date ? v.toISOString() : null;
function createPlatformAdministrators({ db, security, now, authority, receipt, replay, record, audit, fingerprint, fields, text }) {
  const users = () => db.collection('platformUsers');
  const guard = () => db.collection('platformControl').doc('administrators');
  const safe = doc => { const u = doc.data(); return { id: doc.id, login: u.login, name: u.name, status: u.invitationPending ? 'invited' : u.enabled ? 'active' : 'disabled', version: u.version,
    capabilities: platformCapabilities(u), createdAt: iso(u.createdAt), updatedAt: iso(u.updatedAt), invitationExpiresAt: iso(u.invitationExpiresAt) }; };
  function scope(values) {
    if (!Array.isArray(values) || !values.length || values.some(c => !PLATFORM_CAPABILITIES.includes(c)) || new Set(values).size !== values.length) fail(400, 'INVALID_CAPABILITIES', 'Choose distinct supported capabilities');
    return [...values].sort();
  }
  function subset(caps, actor) { if (caps.some(c => !actor.capabilities.includes(c))) fail(403, 'CAPABILITY_ESCALATION', 'Cannot administer privileges outside your current scope'); }
  async function list(q, actor) {
    authority(actor, 'platform.admins.read');
    if (Object.keys(q).some(k => !['limit', 'cursor'].includes(k))) fail(400, 'INVALID_INPUT', 'Unsupported query');
    const limit = q.limit === undefined ? 20 : Number(q.limit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) fail(400, 'INVALID_INPUT', 'Page size must be 1–50');
    let query = users().orderBy(FieldPath.documentId());
    if (q.cursor) { const row = await users().doc(identifier(q.cursor)).get(); if (!row.exists) fail(400, 'INVALID_CURSOR', 'Invalid administrator cursor'); query = query.startAfter(row); }
    const rows = await query.limit(limit + 1).get();
    return { ok: true, items: rows.docs.slice(0, limit).map(safe), nextCursor: rows.size > limit ? rows.docs[limit - 1].id : null, capabilityCatalog: PLATFORM_CAPABILITIES,
      operational: { invitationMinutes: 30, recoveryMinutes: 15, delivery: 'Verified private handoff; no automatic email delivery', finalAdministrator: 'At least one active platform.admins.recover identity must remain', operatorRecovery: 'Controlled host procedure only; never public HTTP' } };
  }
  async function mutate(kind, id, input, actor) {
    if (!CAPS[kind]) fail(400, 'INVALID_INPUT', 'Unknown administrator operation');
    authority(actor, CAPS[kind]);
    fields(input, ['commandId', 'expectedVersion', 'reason', ...(kind === 'invite' ? ['login', 'name', 'capabilities'] : kind === 'capabilities' ? ['capabilities'] : [])]);
    const reason = text(input.reason, 500); if (reason.length < 8) fail(400, 'REASON_REQUIRED', 'Administrative reason must contain at least eight characters');
    const caps = ['invite', 'capabilities'].includes(kind) ? scope(input.capabilities) : null;
    const login = kind === 'invite' ? loginName(input.login) : null;
    if (login && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(login)) fail(400, 'INVALID_INPUT', 'A valid intended email is required');
    const name = kind === 'invite' ? text(input.name, 120) : null;
    const targetId = kind === 'invite' ? digest(login) : identifier(id);
    const expected = input.expectedVersion;
    if (kind !== 'invite' && (!Number.isSafeInteger(expected) || expected < 1)) fail(400, 'INVALID_INPUT', 'Expected administrator version required');
    if (kind === 'invite' && expected !== undefined) fail(400, 'INVALID_INPUT', 'New invitations do not take a version');
    const body = { kind, targetId, reason, ...(caps ? { capabilities: caps } : {}), ...(login ? { login, name } : { expectedVersion: expected }) };
    const command = receipt(`administrator-${kind}`, actor, input.commandId, CAPS[kind]), hash = fingerprint(body);
    // Raw random token lives only in this invocation. A replay cannot recover it.
    const raw = ['invite', 'reinvite', 'recovery'].includes(kind) ? token() : null;
    const secretRef = raw ? db.collection('platformIdentityTokens').doc(digest(raw)) : null;
    const result = await db.runTransaction(async tx => {
      const fresh = await security.revalidate(tx, actor); authority(fresh, CAPS[kind]);
      const prior = replay(await tx.get(command), hash); if (prior) return prior;
      const fence = (await tx.get(guard())).data();
      const userRef = users().doc(targetId), doc = await tx.get(userRef), user = doc.data();
      if (kind === 'invite' ? doc.exists : !doc.exists) fail(409, 'IDENTITY_CONFLICT', 'Identity requires explicit reconciliation');
      if (kind !== 'invite' && user.version !== expected) fail(409, 'VERSION_CONFLICT', 'Refresh administrator before changing');
      if (caps) subset(caps, fresh);
      if (user) subset(platformCapabilities(user), fresh);
      if (kind === 'capabilities' && targetId === fresh.userId) fail(403, 'SELF_CHANGE_DENIED', 'Another authorized administrator must review capability changes');
      if (kind === 'recovery' && targetId === fresh.userId) fail(403, 'SELF_CHANGE_DENIED', 'Another authorized administrator must initiate recovery');
      if (kind === 'reinvite' && (!user.invitationPending || user.enabled)) fail(409, 'INVITATION_UNAVAILABLE', 'Only a pending invitation can be replaced');
      if (kind === 'recovery' && (!user.enabled || user.invitationPending)) fail(409, 'RECOVERY_UNAVAILABLE', 'Only an active administrator can be recovered');
      if (kind === 'capabilities' && !user.enabled) fail(409, 'IDENTITY_CONFLICT', 'Only active administrator capabilities can be changed');
      const enabled = await tx.get(users().where('enabled', '==', true));
      // The shared fence serializes invite acceptance, capability changes and
      // deactivation even when concurrent transactions touch different users.
      const remaining = enabled.docs.filter(d => d.id !== targetId || kind !== 'deactivate').filter(d =>
        (d.id === targetId && kind === 'capabilities' ? caps : platformCapabilities(d.data())).includes('platform.admins.recover'));
      if (!remaining.length) fail(409, 'FINAL_ADMINISTRATOR', 'The final active recovery-capable administrator must remain');
      const at = new Date(now()), version = (user?.version || 0) + 1;
      const expiresAt = raw ? new Date(now() + (kind === 'recovery' ? 15 : 30) * 60000) : null;
      const after = kind === 'invite' ? { login, name, role: 'platform_admin', capabilities: caps, enabled: false, invitationPending: true, version, createdAt: at,
        invitationExpiresAt: expiresAt, identityTokenId: secretRef.id } : kind === 'capabilities' ? { capabilities: caps, version, updatedAt: at } : kind === 'deactivate' ? { enabled: false, invitationPending: false, identityTokenId: null, version, updatedAt: at } : { identityTokenId: secretRef.id, ...(kind === 'reinvite' ? { invitationExpiresAt: expiresAt } : {}), version, updatedAt: at };
      if (kind === 'invite') tx.create(userRef, after); else tx.update(userRef, after);
      if (raw) tx.create(secretRef, { kind: kind === 'reinvite' ? 'invite' : kind, userId: targetId, userVersion: version, issuerId: fresh.userId, issuerVersion: fresh.userVersion, expiresAt, usedAt: null, createdAt: at });
      tx.set(guard(), { version: (fence?.version || 0) + 1, updatedAt: at });
      const result = { ok: true, userId: targetId, version, eventId: command.id, ...(expiresAt ? { expiresAt: expiresAt.toISOString(), handoff: 'private', tokenReturnedOnce: true } : {}) };
      record(tx, command, hash, result, fresh);
      audit(tx, command.id, `platform_admin_${kind}`, fresh, null, { targetUserId: targetId, reason, commandId: command.id,
        before: user ? { status: user.enabled ? 'active' : user.invitationPending ? 'invited' : 'disabled', capabilities: platformCapabilities(user), version: user.version } : null,
        after: { status: ['invite', 'reinvite'].includes(kind) ? 'invited' : kind === 'deactivate' ? 'disabled' : 'active', capabilities: caps || platformCapabilities(user), version }, result });
      return { ...result, replayed: false };
    });
    return { ...result, ...(raw && !result.replayed ? { handoffToken: raw } : {}) };
  }
  async function consume(kind, input) {
    fields(input, ['token', 'password']);
    if (!['invite', 'recovery'].includes(kind) || typeof input.token !== 'string' || !/^[a-f0-9]{64}$/.test(input.token)) fail(410, 'TOKEN_UNAVAILABLE', 'Link is invalid or expired');
    const ref = db.collection('platformIdentityTokens').doc(digest(input.token));
    function usable(row) { if (!row || row.kind !== kind || row.usedAt || row.expiresAt.toMillis() <= now()) fail(410, 'TOKEN_UNAVAILABLE', 'Link is invalid or expired'); }
    usable((await ref.get()).data());
    const passwordHash = await hashPassword(input.password);
    await db.runTransaction(async tx => {
      const row = (await tx.get(ref)).data(); usable(row);
      const userRef = users().doc(row.userId), user = (await tx.get(userRef)).data();
      const issuer = (await tx.get(users().doc(row.issuerId))).data();
      const fence = (await tx.get(guard())).data();
      if (!user || user.version !== row.userVersion || user.identityTokenId !== ref.id || !issuer?.enabled || issuer.version !== row.issuerVersion ||
          !platformCapabilities(issuer).includes(CAPS[kind]) || platformCapabilities(user).some(c => !platformCapabilities(issuer).includes(c)) ||
          (kind === 'invite' ? !user.invitationPending || user.enabled : !user.enabled || user.invitationPending)) fail(410, 'TOKEN_UNAVAILABLE', 'Link is invalid or expired');
      const at = new Date(now());
      tx.update(userRef, { passwordHash, enabled: true, invitationPending: false, identityTokenId: null, version: user.version + 1, updatedAt: at });
      tx.update(ref, { usedAt: at }); tx.set(guard(), { version: (fence?.version || 0) + 1, updatedAt: at });
      audit(tx, `${ref.id}-consumed`, `platform_admin_${kind}_completed`, { userId: row.userId }, null, { targetUserId: row.userId, reason: 'Verified single-use private capability consumed', result: { version: user.version + 1 } });
    });
    return { ok: true }; // A separate credential login creates a session.
  }
  return { list, mutate, consume };
}
module.exports = { createPlatformAdministrators };
