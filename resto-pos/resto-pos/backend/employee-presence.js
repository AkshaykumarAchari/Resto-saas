'use strict';

const SOCKET_PING_INTERVAL_MS = 25_000;
const SOCKET_PING_TIMEOUT_MS = 20_000;
const DISCONNECT_BOUND_MS = SOCKET_PING_INTERVAL_MS + SOCKET_PING_TIMEOUT_MS;
const APPLICATIONS = ['staff-dashboard', 'kitchen'];

function createEmployeePresence({ enabled, recheckMs, now = () => Date.now() }) {
  const startedAt = now();
  const authorityWindow = recheckMs + 5_000;
  const tenants = new Map();

  function eligible(principal) {
    return enabled && principal?.kind === 'staff' && principal.authenticated === true &&
      principal.restaurantId && principal.staffId && principal.membershipId &&
      APPLICATIONS.includes(principal.application) && Number.isSafeInteger(principal.expiresAt) && principal.expiresAt > now();
  }

  function remove(restaurantId, connection) {
    const records = tenants.get(restaurantId);
    if (!records) return;
    records.delete(connection);
    if (!records.size) tenants.delete(restaurantId);
  }

  function verify(connection, principal) {
    if (!eligible(principal)) return;
    const { restaurantId, staffId, membershipId, application, expiresAt } = principal;
    let records = tenants.get(restaurantId);
    if (!records) tenants.set(restaurantId, records = new Map());
    const previous = records.get(connection);
    if (previous && (previous.membershipId !== membershipId || previous.staffId !== staffId || previous.application !== application)) {
      remove(restaurantId, connection);
      return;
    }
    records.set(connection, { staffId, membershipId, application, expiresAt, verifiedUntil: now() + authorityWindow });
  }

  function snapshot(restaurantId) {
    const readAt = now();
    if (!enabled) return { status: 'unavailable', online: [] };
    if (readAt < startedAt + DISCONNECT_BOUND_MS) return { status: 'reconnecting', online: [] };
    const employees = new Map();
    for (const record of tenants.get(restaurantId)?.values() || []) {
      if (record.expiresAt <= readAt) continue;
      if (record.verifiedUntil <= readAt) return { status: 'unavailable', online: [] };
      if (!employees.has(record.staffId)) employees.set(record.staffId, new Set());
      employees.get(record.staffId).add(record.application);
    }
    return { status: 'verified', online: Array.from(employees, ([staffId, apps]) => ({
      staffId, applications: APPLICATIONS.filter(app => apps.has(app)),
    })) };
  }

  function unverify(restaurantId, connection) {
    const record = tenants.get(restaurantId)?.get(connection);
    if (record) record.verifiedUntil = 0;
  }

  return { verify, unverify, remove, snapshot };
}

module.exports = { createEmployeePresence, SOCKET_PING_INTERVAL_MS, SOCKET_PING_TIMEOUT_MS, DISCONNECT_BOUND_MS };
