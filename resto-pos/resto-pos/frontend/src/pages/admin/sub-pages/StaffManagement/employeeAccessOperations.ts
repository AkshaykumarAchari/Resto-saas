import type { Principal } from '../../../../utils/apiFetch';
import { departments } from './employeeBulkAccess';
import type { Department, Employee, Grants } from './employeeBulkAccess';

const actions = ['create', 'departments', 'reset', 'activate', 'deactivate'] as const;
export type EmployeeAccessAction = typeof actions[number];
export type AccessAttempt = {
  id: string;
  employeeId: string;
  employeeNumber: string;
  action: EmployeeAccessAction;
  startedAt: number;
  status: 'Pending' | 'Unconfirmed';
  roles: Partial<Record<Department, string | null>>;
  delegation?: boolean;
  membershipVersion?: number;
  credentialVersion?: number;
};
type KnownOutcome = 'Updated' | 'Rejected';
type WriteOutcome = KnownOutcome | 'Unconfirmed';
type AttemptEvent =
  | { type: 'begin'; attempt: AccessAttempt }
  | { type: 'finish'; id: string; outcome: WriteOutcome }
  | { type: 'dismiss'; id: string };

const attemptLimit = 64;
const liveScopeLimit = 8;
const changedEvent = 'reztro-employee-access-recovery';
type LiveAttempt = { attempt: AccessAttempt; outcome: 'Pending' | WriteOutcome };
type LiveScope = { snapshot: AccessAttempt[]; live: Map<string, LiveAttempt>; writeFailed: boolean };
export type AccessRecovery = {
  attempts: AccessAttempt[];
  acknowledged: Array<{ attempt: AccessAttempt; outcome: KnownOutcome }>;
  persistence: 'Synchronized' | 'Reconciliation required' | 'Unavailable';
};
const liveScopes = new Map<string, LiveScope>();

export function employeeAccessRecoveryScope(principal: Principal | undefined, restaurantId: string) {
  if (principal?.application !== 'admin' || principal.kind !== 'staff' || principal.restaurantId !== restaurantId ||
      !principal.userId || !principal.capabilities.includes('access.manage')) return undefined;
  return 'reztro:employee-access-recovery:v1:' + JSON.stringify([restaurantId, principal.userId]);
}

export function createAccessAttempt(id: string, startedAt: number, row: Employee, action: EmployeeAccessAction,
  grants?: Grants, delegation?: boolean): AccessAttempt {
  const roles: AccessAttempt['roles'] = {};
  if (grants) {
    for (const key of departments) {
      if (grants[key] !== row.account?.departments[key]) roles[key] = grants[key] ?? null;
    }
  }
  return {
    id, startedAt, employeeId: row.id, employeeNumber: row.employeeId.slice(0, 128), action, status: 'Pending', roles,
    delegation: delegation !== row.account?.manageAccess ? delegation : undefined,
    membershipVersion: row.account?.version, credentialVersion: row.account?.credentialVersion,
  };
}

export function updateAccessAttempts(attempts: AccessAttempt[], event: AttemptEvent): AccessAttempt[] {
  if (event.type === 'begin') {
    if (attempts.length >= attemptLimit) throw new Error('Recovery has 64 unresolved attempts. Review and dismiss a notice before sending another change.');
    if (attempts.some(attempt => attempt.id === event.attempt.id)) throw new Error('Could not identify a new access attempt.');
    return [...attempts, event.attempt];
  }
  if (event.type === 'finish' && event.outcome === 'Unconfirmed') {
    return attempts.map(attempt => attempt.id === event.id ? { ...attempt, status: 'Unconfirmed' } : attempt);
  }
  return attempts.filter(attempt => attempt.id !== event.id);
}

function storedAttempt(value: unknown): value is AccessAttempt {
  if (!value || typeof value !== 'object') return false;
  const entry = value as Partial<AccessAttempt>;
  return typeof entry.id === 'string' && /^[a-f0-9]{32}$/.test(entry.id) &&
    typeof entry.employeeId === 'string' && entry.employeeId.length > 0 &&
    typeof entry.employeeNumber === 'string' && entry.employeeNumber.length <= 128 &&
    !!entry.action && actions.includes(entry.action) &&
    typeof entry.startedAt === 'number' && Number.isSafeInteger(entry.startedAt) && entry.startedAt >= 0 &&
    entry.startedAt <= 8.64e15 && (entry.status === 'Pending' || entry.status === 'Unconfirmed') &&
    !!entry.roles && typeof entry.roles === 'object' && !Array.isArray(entry.roles) &&
    Object.entries(entry.roles).every(([key, role]) =>
      departments.some(department => department === key) && (role === null || (typeof role === 'string' && /^[a-z-]{1,40}$/.test(role)))) &&
    (entry.delegation === undefined || typeof entry.delegation === 'boolean') &&
    (entry.membershipVersion === undefined || Number.isSafeInteger(entry.membershipVersion)) &&
    (entry.credentialVersion === undefined || Number.isSafeInteger(entry.credentialVersion));
}

function readStoredAttempts(scope: string): AccessAttempt[] {
  const raw = sessionStorage.getItem(scope);
  if (!raw) return [];
  const entries: unknown = JSON.parse(raw);
  if (!Array.isArray(entries) || entries.length > attemptLimit || !entries.every(storedAttempt) ||
      new Set(entries.map(entry => entry.id)).size !== entries.length) {
    throw new Error('Employee access recovery records are unavailable.');
  }
  return entries.map(({ id, employeeId, employeeNumber, action, startedAt, status, roles, delegation, membershipVersion, credentialVersion }) =>
    ({ id, employeeId, employeeNumber, action, startedAt, status, roles, delegation, membershipVersion, credentialVersion }));
}

function getLiveScope(scope: string) {
  const existing = liveScopes.get(scope);
  if (existing) {
    liveScopes.delete(scope);
    liveScopes.set(scope, existing);
    return existing;
  }
  if (liveScopes.size >= liveScopeLimit) {
    // A synchronized snapshot can be read again. Never discard an active request or a known unsynchronized outcome.
    const replaceable = Array.from(liveScopes).find(([, value]) => !value.live.size && !value.writeFailed);
    if (!replaceable) return undefined;
    liveScopes.delete(replaceable[0]);
  }
  const state: LiveScope = { snapshot: [], live: new Map(), writeFailed: false };
  liveScopes.set(scope, state);
  return state;
}

function observe(scope: string, state?: LiveScope) {
  const records = readStoredAttempts(scope);
  if (state) state.snapshot = records;
  return records;
}

export function readAccessRecovery(scope: string): AccessRecovery {
  const state = getLiveScope(scope);
  let records: AccessAttempt[];
  let persistence: AccessRecovery['persistence'] = 'Synchronized';
  try {
    records = observe(scope, state);
    if (!state) persistence = 'Unavailable';
    else if (state.writeFailed || Array.from(state.live.values()).some(entry => entry.outcome !== 'Pending')) {
      persistence = 'Reconciliation required';
    }
  } catch {
    records = state?.snapshot ?? [];
    persistence = 'Unavailable';
  }

  const attempts = records.flatMap(attempt => {
    const outcome = state?.live.get(attempt.id)?.outcome ?? 'Unconfirmed';
    if (outcome === 'Updated' || outcome === 'Rejected') return [];
    return [{ ...attempt, status: outcome }];
  });
  const acknowledged: AccessRecovery['acknowledged'] = [];
  for (const entry of state?.live.values() ?? []) {
    if (entry.outcome === 'Updated' || entry.outcome === 'Rejected') {
      acknowledged.push({ attempt: entry.attempt, outcome: entry.outcome });
    }
  }
  return { attempts, acknowledged, persistence };
}

export function subscribeAccessRecovery(listener: () => void) {
  window.addEventListener(changedEvent, listener);
  return () => window.removeEventListener(changedEvent, listener);
}

function notifyChange() {
  window.dispatchEvent(new Event(changedEvent));
}

function persist(scope: string, state: LiveScope, records: AccessAttempt[]) {
  try {
    if (records.length) sessionStorage.setItem(scope, JSON.stringify(records));
    else sessionStorage.removeItem(scope);
    state.snapshot = records;
    state.writeFailed = false;
  } catch (error) {
    state.writeFailed = true;
    throw error;
  }
}

export function beginAccessAttempt(scope: string, attempt: AccessAttempt) {
  const state = getLiveScope(scope);
  if (!state) throw new Error('Employee access recovery records are unavailable.');
  try {
    const records = observe(scope, state);
    if (state.live.size >= attemptLimit) throw new Error('Recovery has 64 unresolved attempts. Review the recovery notices before sending another change.');
    if (state.live.has(attempt.id)) throw new Error('Could not identify a new access attempt.');
    persist(scope, state, updateAccessAttempts(records, { type: 'begin', attempt }));
    state.live.set(attempt.id, { attempt, outcome: 'Pending' });
  } finally {
    notifyChange();
  }
}

export function finishAccessAttempt(scope: string, id: string, outcome: WriteOutcome) {
  const state = liveScopes.get(scope);
  const entry = state?.live.get(id);
  if (!state || !entry || entry.outcome !== 'Pending') return;
  entry.outcome = outcome;
  try {
    const records = observe(scope, state);
    persist(scope, state, updateAccessAttempts(records, { type: 'finish', id, outcome }));
    state.live.delete(id);
  } catch {
    // Keep the live acknowledgement authoritative while stale browser storage still needs reconciliation.
  } finally {
    notifyChange();
  }
}

export function dismissAccessAttempt(scope: string, id: string) {
  const state = getLiveScope(scope);
  const entry = state?.live.get(id);
  if (!state || (entry && entry.outcome !== 'Unconfirmed')) return false;
  try {
    persist(scope, state, updateAccessAttempts(observe(scope, state), { type: 'dismiss', id }));
    state.live.delete(id);
    return true;
  } catch {
    return false;
  } finally {
    notifyChange();
  }
}

export function reconcileAccessRecovery(scope: string) {
  const state = getLiveScope(scope);
  if (!state) return;
  try {
    let records = observe(scope, state);
    const settled: string[] = [];
    for (const [id, { outcome }] of state.live) {
      if (outcome === 'Pending') continue;
      records = updateAccessAttempts(records, { type: 'finish', id, outcome });
      settled.push(id);
    }
    if (settled.length || state.writeFailed) persist(scope, state, records);
    settled.forEach(id => state.live.delete(id));
  } catch {
    // The snapshot and any known outcomes remain available for the next local reconciliation.
  } finally {
    notifyChange();
  }
}
