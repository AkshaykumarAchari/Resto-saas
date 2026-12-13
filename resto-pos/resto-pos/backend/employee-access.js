'use strict';

const publicIds = require('./public-identifiers');

const DEPARTMENT_ROLES = Object.freeze({
  admin: Object.freeze(['manager']),
  'staff-dashboard': Object.freeze(['manager', 'waiter', 'waiter-cashier', 'cashier', 'helper', 'cleaner']),
  kitchen: Object.freeze(['kitchen']),
});

function departmentRole(value) {
  return value === 'waiter-cashier' ? ['waiter', ['payment.settle']] : [value, []];
}

function createEmployeeAccess({ db, now, digest, loginName, hashPassword, identifier, fail, auditData, revalidateAccountManager, legacyDepartments }) {
  const staff = db.collection('staff');
  const accounts = db.collection('authUsers');
  const memberships = db.collection('memberships');
  const audit = db.collection('securityAudit');
  const tenantMembers = restaurantId => memberships.where('restaurantId', '==', restaurantId);
  const linkedMembers = (restaurantId, staffId) => tenantMembers(restaurantId).where('staffId', '==', staffId);

  function validateGrants(value, manageAccess) {
    if (!value || Object.getPrototypeOf(value) !== Object.prototype || Object.entries(value).some(([app, role]) => !Object.hasOwn(DEPARTMENT_ROLES, app) || !DEPARTMENT_ROLES[app].includes(role)) ||
        typeof manageAccess !== 'boolean' || (manageAccess && value.admin !== 'manager')) {
      fail(400, 'INVALID_INPUT', 'Select valid roles for the authorized departments');
    }
    return value;
  }

  function requireTarget(current, member, nextGrants = {}) {
    if (member?.role === 'owner' || member?.adminId || (current.role !== 'owner' &&
        (nextGrants.admin || (member && (member.departmentGrants || legacyDepartments(member)).admin)))) {
      fail(403, 'FORBIDDEN', 'Only the owner can manage administrative access');
    }
  }

  function accountView(member, user) {
    if (typeof user.login !== 'string' || !Number.isSafeInteger(member.version) || !Number.isSafeInteger(user.version)) {
      fail(409, 'ACCOUNT_CONFLICT', 'The employee account requires review');
    }
    return { login: user.login, active: member.enabled === true && user.enabled === true,
      version: member.version, credentialVersion: user.version,
      departments: member.departmentGrants === undefined ? legacyDepartments(member) : validateGrants(member.departmentGrants, member.manageAccess === true),
      explicit: member.departmentGrants !== undefined, manageAccess: member.manageAccess === true };
  }

  async function roster(actor, employeeAlias) {
    return db.runTransaction(async tx => {
      const current = await revalidateAccountManager(tx, actor);
      let selectedId;
      if (employeeAlias !== undefined) {
        selectedId = await publicIds.resolve(tx, db, employeeAlias, current.restaurantId);
        if (!selectedId) fail(404, 'EMPLOYEE_UNAVAILABLE', 'Employee unavailable');
      }
      const [profiles, links] = await Promise.all([
        selectedId ? tx.get(staff.doc(selectedId)).then(doc => ({ docs: [doc] })) : tx.get(staff.where('restaurantId', '==', current.restaurantId)),
        tx.get(selectedId ? linkedMembers(current.restaurantId, selectedId) : tenantMembers(current.restaurantId)),
      ]);
      const byStaff = new Map();
      for (const link of links.docs) {
        const id = link.data().staffId;
        if (typeof id === 'string') byStaff.set(id, [...(byStaff.get(id) || []), link]);
      }
      const employees = await Promise.all(profiles.docs.map(async profile => {
        const { name, employeeId, employeeAlias: alias, disabled } = profile.data();
        const row = { id: profile.id, ...(alias ? { employeeAlias: alias } : {}), name: name || '', employeeId: employeeId || '', unavailable: disabled === true };
        const linked = byStaff.get(profile.id) || [];
        if (!linked.length) return row;
        if (linked.length !== 1 || linked[0].data().adminId || linked[0].data().role === 'owner') return { ...row, requiresReview: true };
        const member = linked[0].data();
        try {
          const user = (await tx.get(accounts.doc(identifier(member.userId)))).data();
          if (!user || user.membershipId !== linked[0].id) return { ...row, requiresReview: true };
          const account = accountView(member, user);
          if (current.role !== 'owner' && account.departments.admin) return { ...row, ownerManaged: true };
          return { ...row, account };
        } catch (error) {
          if (['INVALID_INPUT', 'ACCOUNT_CONFLICT', 'FORBIDDEN'].includes(error.code)) return { ...row, requiresReview: true };
          throw error;
        }
      }));
      return { ok: true, employees, departmentRoles: DEPARTMENT_ROLES, canManageAdmin: current.role === 'owner' };
    }, { readOnly: true });
  }

  async function change(actor, staffId, input) {
    const { action, reason, login, password, departments, manageAccess, version, credentialVersion } = input || {};
    const actionFields = { create: ['login', 'password', 'departments', 'manageAccess'], departments: ['departments', 'manageAccess'], reset: ['password'], activate: [], deactivate: [] };
    if (!Object.hasOwn(actionFields, action) || Object.keys(input || {}).some(key => !['action', 'reason', 'version', 'credentialVersion', ...actionFields[action]].includes(key)) ||
        typeof reason !== 'string' || reason.trim().length < 8 || reason.trim().length > 500) {
      fail(400, 'INVALID_INPUT', 'Choose an account action and provide a reason of 8 to 500 characters');
    }
    const profileRef = staff.doc(identifier(staffId));
    const nextGrants = action === 'create' || action === 'departments' ? validateGrants(departments, manageAccess) : undefined;
    const loginId = action === 'create' ? loginName(login) : undefined;
    const passwordHash = action === 'create' || action === 'reset' ? await hashPassword(password) : undefined;
    return db.runTransaction(async tx => {
      const current = await revalidateAccountManager(tx, actor);
      const [profile, links] = await Promise.all([tx.get(profileRef), tx.get(linkedMembers(current.restaurantId, profileRef.id))]);
      if (profile.data()?.restaurantId !== current.restaurantId) fail(403, 'FORBIDDEN', 'Access denied');
      if (profile.data().disabled === true && action !== 'deactivate') fail(409, 'PROFILE_UNAVAILABLE', 'Review the employee profile before granting access');
      if (links.size > 1 || (action === 'create' ? !links.empty : links.empty)) fail(409, 'ACCOUNT_CONFLICT', 'Review the current employee account before making changes');
      const link = links.docs[0];
      const member = link?.data();
      requireTarget(current, member, nextGrants);
      const userRef = accounts.doc(member ? identifier(member.userId) : digest(loginId));
      const user = (await tx.get(userRef)).data();
      if (member ? user?.membershipId !== link.id : user !== undefined) fail(409, 'ACCOUNT_CONFLICT', 'The employee account or login is already in use');
      if (member && (version !== member.version || credentialVersion !== user.version)) fail(409, 'VERSION_CONFLICT', 'The account changed. Refresh the employee list and review the changes.');
      const before = member ? accountView(member, user) : null;
      const timestamp = new Date(now());
      if (action === 'create') {
        const ref = memberships.doc(digest(`${userRef.id}:${current.restaurantId}`));
        tx.create(userRef, { login: loginId, passwordHash, enabled: true, membershipId: ref.id, version: 1, updatedAt: timestamp });
        tx.create(ref, { userId: userRef.id, restaurantId: current.restaurantId, staffId: profileRef.id, enabled: true,
          role: 'employee', grants: [], departmentGrants: nextGrants, manageAccess, version: 1 });
      } else if (action === 'departments') {
        tx.update(link.ref, { departmentGrants: nextGrants, manageAccess, version: member.version + 1 });
      } else {
        const status = action === 'reset' ? { passwordHash } : { enabled: action === 'activate' };
        if (action === 'activate' && (typeof user.passwordHash !== 'string' || member.enabled !== true)) fail(409, 'ACCOUNT_UNAVAILABLE', 'Review the account credentials and membership before activation');
        tx.update(userRef, { ...status, version: user.version + 1, updatedAt: timestamp });
      }
      const actorName = current.profile.name;
      tx.create(audit.doc(), { ...auditData(`employee_access_${action}`, current, 'allowed'), targetUserId: userRef.id,
        targetStaffId: profileRef.id, actorName, reason: reason.trim(), before,
        after: { ...(nextGrants ? { departments: nextGrants, manageAccess } : {}), ...(action === 'activate' || action === 'deactivate' || action === 'create' ? { active: action !== 'deactivate' } : {}) } });
      return { ok: true };
    });
  }

  async function history(actor, staffId) {
    return db.runTransaction(async tx => {
      const current = await revalidateAccountManager(tx, actor);
      const id = identifier(staffId);
      const [profile, links, events] = await Promise.all([tx.get(staff.doc(id)), tx.get(linkedMembers(current.restaurantId, id)),
        tx.get(audit.where('restaurantId', '==', current.restaurantId).where('targetStaffId', '==', id))]);
      if (profile.data()?.restaurantId !== current.restaurantId) fail(403, 'FORBIDDEN', 'Access denied');
      for (const link of links.docs) requireTarget(current, link.data());
      const recordsById = new Map(events.docs.map(event => [event.id, event.data()]));
      for (const link of links.docs) {
        const { userId } = link.data();
        if (typeof userId !== 'string' || !userId) continue;
        const previous = await tx.get(audit.where('restaurantId', '==', current.restaurantId).where('targetUserId', '==', userId));
        for (const event of previous.docs) {
          const data = event.data();
          if (['account_provisioned', 'account_disabled'].includes(data.event) && !data.targetStaffId) recordsById.set(event.id, data);
        }
      }
      const records = [...recordsById.values()].filter(record => typeof record.createdAt?.toMillis === 'function')
        .sort((a, b) => b.createdAt.toMillis() - a.createdAt.toMillis());
      return { ok: true, records: records.map(({ event, createdAt, actorId, actorName, reason, before, after }) =>
        ({ event, createdAt: createdAt.toDate().toISOString(), actorId, actorName, reason, before, after })) };
    }, { readOnly: true });
  }

  return { roster, change, history };
}

module.exports = { DEPARTMENT_ROLES, departmentRole, createEmployeeAccess };
