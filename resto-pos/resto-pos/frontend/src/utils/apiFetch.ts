import { API_URL } from '../config';

type Application = 'admin' | 'staff-dashboard' | 'kitchen' | 'guest' | 'platform';
export interface Principal {
  application: Application;
  restaurantAlias?: string;
  setupStatus?: 'incomplete' | 'complete';
  kind: 'staff' | 'guest' | 'platform'; userId: string; restaurantId: string; role: string;
  capabilities: string[]; staffId?: string; adminId?: string;
  tableSessionId?: string; tableDocId?: string; expiresAt: number;
  profile: { id?: string; name?: string; restaurantName?: string; employeeAlias?: string; employeeId?: string; phone?: string; tableName?: string };
}
export interface Session { principal: Principal; csrfToken: string; binding: string; previousBinding?: string }
export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}
let client: Application = 'staff-dashboard';
let guestSessionId: string | undefined;
let session: Session | null = null;
let generation = 0;
let pendingSession: Promise<Session> | null = null;
let lifetime = new AbortController();
let authenticating = false;
const tabEvents = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('reztro-session-continuity');
const listeners = new Set<() => void>();
const errorListeners = new Set<(error: ApiError) => void>();
export const getSession = () => session;
export const getPrincipal = () => session?.principal;
export const hasCapability = (capability: string) => Boolean(session?.principal.capabilities.includes(capability));
export const subscribeSession = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export const subscribeErrors = (listener: (error: ApiError) => void) => { errorListeners.add(listener); return () => { errorListeners.delete(listener); }; };
export function reportError(error: ApiError) { for (const listener of errorListeners) listener(error); }
function publish(value: Session | null) { session = value; for (const listener of listeners) listener(); }
function bindingKey() {
  return 'reztro:tab-binding:' + client + (client === 'guest' && guestSessionId ? ':' + guestSessionId : '');
}
function expectedBinding() { return sessionStorage.getItem(bindingKey()); }
function changedSession() {
  return new ApiError(401, 'SESSION_CHANGED', 'This tab\'s session changed. Sign in again or rescan the table QR.');
}
function requireGeneration(version: number) {
  if (version !== generation) throw changedSession();
}
export function clearSession() {
  generation++;
  pendingSession = null;
  lifetime.abort();
  lifetime = new AbortController();
  // Keep the prior binding across invalidation and reload until explicit authentication.
  publish(null);
}
tabEvents?.addEventListener('message', ({ data }) => {
  if (data?.key === bindingKey() && typeof data.binding === 'string' && data.binding === expectedBinding()) {
    clearSession();
  }
});
function notifyReplacement(binding?: string) {
  if (binding && /^[a-f0-9]{64}$/.test(binding)) tabEvents?.postMessage({ key: bindingKey(), binding });
}
export function selectClient(kind: Application, sitting?: string) {
  if (kind !== client || sitting !== guestSessionId) { client = kind; guestSessionId = sitting; clearSession(); }
}
export const sessionSelector = () => ({ client, binding: expectedBinding() || 'unbound', ...(client === 'guest' ? { sessionId: guestSessionId } : {}) });
function acceptSession(value: Session, explicit = false, sitting = guestSessionId) {
  const kind = client === 'guest' || client === 'platform' ? client : 'staff';
  if (!value?.principal || value.principal.application !== client || value.principal.kind !== kind ||
      !Array.isArray(value.principal.capabilities) ||
      typeof value.binding !== 'string' || !/^[a-f0-9]{64}$/.test(value.binding) ||
      !/^[a-f0-9]{64}$/.test(value.csrfToken) || !Number.isFinite(value.principal.expiresAt) || value.principal.expiresAt <= Date.now() ||
      (client === 'guest' && (!sitting || value.principal.tableSessionId !== sitting))) {
    clearSession();
    throw new ApiError(401, 'INVALID_SESSION', 'Please sign in again or rescan the table QR.');
  }
  const expected = expectedBinding();
  if (!explicit && expected && expected !== value.binding) {
    clearSession();
    throw changedSession();
  }
  if (explicit) {
    if (client === 'guest' && sitting !== guestSessionId) selectClient('guest', sitting);
    else clearSession();
    if (value.previousBinding !== value.binding) notifyReplacement(value.previousBinding);
  }
  sessionStorage.setItem(bindingKey(), value.binding);
  publish(value);
  return value;
}
function headersFor(init?: HeadersInit) {
  const headers = new Headers(init);
  headers.set('X-Reztro-Client', client);
  headers.set('X-Reztro-Binding', expectedBinding() || 'unbound');
  if (client === 'guest' && guestSessionId) headers.set('X-Reztro-Session', guestSessionId);
  else headers.delete('X-Reztro-Session');
  return headers;
}
async function checked(response: Response, invalidate = true, version = generation): Promise<Response> {
  requireGeneration(version);
  if (response.ok) return response;
  const body = await response.clone().json().catch(() => ({}));
  requireGeneration(version);
  const error = new ApiError(response.status, body.code || 'REQUEST_FAILED',
    body.error || body.message || (response.status === 401 ? 'Session expired. Please sign in again.' : response.status === 403 ? 'You do not have permission for this action.' : 'Request failed. Please try again.'));
  if (response.status === 401 && invalidate) clearSession();
  reportError(error); throw error;
}
export async function refreshSession(): Promise<Session> {
  if (authenticating) throw new ApiError(409, 'SIGN_IN_PENDING', 'Wait for the current sign-in to finish.');
  if (pendingSession) return pendingSession;
  const version = generation;
  const request = (async () => {
    if (client === 'guest' && !guestSessionId) throw new ApiError(401, 'UNAUTHENTICATED', 'Scan a valid table QR to start.');
    const response = await checked(await window.fetch(API_URL + (client === 'platform' ? '/platform' : '') + '/auth/session', {
      credentials: 'include', cache: 'no-store', headers: headersFor(), signal: lifetime.signal,
    }), true, version);
    const value = await response.json();
    requireGeneration(version);
    return acceptSession(value);
  })();
  pendingSession = request;
  try { return await request; }
  finally { if (pendingSession === request) pendingSession = null; }
}

/** All business consumers use this boundary; never forward credentials off-origin.
 * No mutation retries: a network failure may have occurred after a durable write.
 * Multipart boundaries remain browser-generated. Errors remain visible and reject.
 */
export async function apiFetch(path: string, options: RequestInit = {}, { reportNetworkError = true } = {}): Promise<Response> {
  const url = new URL(path.startsWith('http') ? path : `${API_URL}${path}`);
  const base = new URL(API_URL);
  if (url.origin !== base.origin || !url.pathname.startsWith('/api/') || url.username || url.password) {
    throw new ApiError(400, 'INVALID_TARGET', 'Invalid API destination');
  }
  const method = (options.method || 'GET').toUpperCase();
  const activationEntry = url.pathname === '/api/auth/activate-owner' || (client === 'platform' && ['/api/platform/auth/accept-invitation', '/api/platform/auth/complete-recovery'].includes(url.pathname));
  const loginEntry = (client === 'platform' && url.pathname === '/api/platform/auth/login') || /\/api\/auth\/(admin-login|staff-login|staff-verify)$/.test(url.pathname);
  const guestJoin = client === 'guest' && url.pathname === '/api/sessions/join';
  const mutation = !['GET', 'HEAD'].includes(method);
  const explicit = loginEntry || guestJoin;
  if (explicit && authenticating) throw new ApiError(409, 'SIGN_IN_PENDING', 'Wait for the current sign-in to finish.');
  if (explicit) {
    authenticating = true;
    clearSession();
  }
  const version = generation;
  try {
    const csrf = mutation && !explicit && !activationEntry
      ? (session && session.principal.expiresAt > Date.now() ? session : await refreshSession()).csrfToken : undefined;
    requireGeneration(version);
    const headers = headersFor(options.headers);
    if (csrf) headers.set('X-Reztro-CSRF', csrf);
    else headers.delete('X-Reztro-CSRF');
    if (options.body instanceof FormData) headers.delete('Content-Type');
    const signal = explicit ? options.signal : options.signal
      ? AbortSignal.any([options.signal, lifetime.signal]) : lifetime.signal;
    const response = await checked(await window.fetch(url, { ...options, method, headers, credentials: 'include', cache: 'no-store', signal }), !explicit, version);
    if (explicit) {
      const data = await response.clone().json();
      requireGeneration(version);
      acceptSession(data, true, guestJoin ? data.sessionId : undefined);
    }
    return response;
  } catch (error) {
    if ((mutation || reportNetworkError) && !(error instanceof ApiError) && !(error instanceof DOMException && error.name === 'AbortError')) {
      reportError(new ApiError(0, 'NETWORK_ERROR', 'Connection failed. Your changes may not have been saved. Check before retrying.'));
    }
    throw error;
  } finally {
    if (explicit) authenticating = false;
  }
}
export async function login(loginName: string, password: string, restaurantId?: string, context: 'restaurantId' | 'restaurantAlias' = 'restaurantId') {
  if (client === 'guest') throw new ApiError(403, 'FORBIDDEN', 'Use a staff login page.');
  await apiFetch(client === 'platform' ? '/platform/auth/login' : '/auth/admin-login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ login: loginName.trim(), password, ...(restaurantId?.trim() ? { [context]: context === 'restaurantAlias' ? restaurantId.trim().toUpperCase() : restaurantId.trim() } : {}) }) });
  return refreshSession();
}
export async function logout() {
  if (!session) return;
  const version = generation;
  const binding = session.binding;
  try {
    await apiFetch(client === 'platform' ? '/platform/auth/logout' : '/auth/logout', { method: 'POST' });
    if (version === generation) notifyReplacement(binding);
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;
  }
  if (version === generation) clearSession();
}

export type GuestPaymentReceipt = { paidAt: string };
export async function recoverGuestReceipt(sitting: string, scope?: { restaurantId: string; tableDocId: string }): Promise<GuestPaymentReceipt | null> {
  if (client !== 'guest' || guestSessionId !== sitting) return null;
  const version = generation;
  const query = scope ? '?' + new URLSearchParams(scope).toString() : '';
  const response = await window.fetch(`${API_URL}/sessions/${encodeURIComponent(sitting)}/receipt${query}`, {
    headers: headersFor(), credentials: 'include', cache: 'no-store', signal: lifetime.signal,
  });
  if (version !== generation || response.status === 401 || response.status === 403) return null;
  if (!response.ok) throw new ApiError(response.status, 'RECEIPT_UNAVAILABLE', 'Payment confirmation is temporarily unavailable.');
  const { ok, receipt } = await response.json();
  if (version !== generation || ok !== true || typeof receipt?.paidAt !== 'string' || !Number.isFinite(Date.parse(receipt.paidAt))) return null;
  return { paidAt: receipt.paidAt };
}

/** Session command identity, not authentication. getRandomValues also works on
 * the supported local HTTP LAN origin where randomUUID is unavailable. */
export function sessionCommandId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
}

type Settlement = { sessionId: string; orderIds: string[]; method: string; amount: number; holdId?: string; upiVerificationId?: string };
function paymentPrefix(principal: Principal) {
  return `reztro:payment:${principal.restaurantId}:${principal.userId}:`;
}
export function recoverableSettlements(): string[] {
  const principal = getPrincipal();
  if (principal?.kind !== 'staff' || !hasCapability('payment.settle')) return [];
  const prefix = paymentPrefix(principal);
  return Array.from({ length: sessionStorage.length }, (_, index) => sessionStorage.key(index) || '')
    .filter(key => key.startsWith(prefix)).map(key => key.slice(prefix.length));
}
async function readPaymentReceipt(response: Response, key: string) {
  const result = await response.json();
  if (!result.ok || typeof result.paymentId !== 'string') throw new Error('Payment outcome is unknown. Retry the same confirmation.');
  sessionStorage.removeItem(key);
  return result;
}
export async function recoverSettlement(sitting: string) {
  const principal = getPrincipal();
  if (!principal || !hasCapability('payment.settle')) return null;
  const key = paymentPrefix(principal) + sitting;
  const raw = sessionStorage.getItem(key);
  if (!raw) return null;
  const { commandId } = JSON.parse(raw);
  if (typeof commandId !== 'string' || !/^[a-f0-9]{32}$/.test(commandId)) throw new Error('Pending payment requires staff review.');
  return readPaymentReceipt(await apiFetch(`/payments/${encodeURIComponent(principal.restaurantId)}/${commandId}`), key);
}
export async function submitSettlement(input: Settlement) {
  const principal = getPrincipal() || (await refreshSession()).principal;
  const path = `/payments/${encodeURIComponent(principal.restaurantId)}`;
  const key = paymentPrefix(principal) + input.sessionId;
  const prior = sessionStorage.getItem(key);
  const body = { ...input, orderIds: [...input.orderIds].sort(), verifiedFullBill: true };
  const attempt = prior ? JSON.parse(prior) : { commandId: sessionCommandId(), body };
  if (prior) {
    try {
      const result = await recoverSettlement(input.sessionId);
      if (result) return result;
    }
    catch (error) {
      if (!(error instanceof ApiError) || error.status !== 404 || error.code !== 'PAYMENT_NOT_FOUND') throw error;
    }
    if (body.holdId && attempt.body.holdId !== body.holdId) {
      // A freshly reviewed checkout may replace an expired attempt. Keep the
      // command ID so a late commit can still be recovered across either transport.
      attempt.body = body;
    } else if (JSON.stringify(attempt.body) !== JSON.stringify(body)) {
      throw new ApiError(409, 'PENDING_SETTLEMENT', 'Retry the previous verified amount and method before starting another settlement.');
    }
  }
  sessionStorage.setItem(key, JSON.stringify(attempt));
  try {
    return await readPaymentReceipt(await apiFetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...attempt.body, commandId: attempt.commandId }) }), key);
  } catch (error) {
    if (error instanceof ApiError && [400, 403, 409].includes(error.status) && error.code !== 'COMMAND_CONFLICT') {
      sessionStorage.removeItem(key);
    }
    throw error;
  }
}

function orderStorageKey(scope: string): string | null {
  const p = getPrincipal();
  return p ? `reztro:pending-order:${p.kind}:${p.restaurantId}:${p.userId}:${scope}` : null;
}
export function pendingOrder(scope: string): any | null {
  const key = orderStorageKey(scope);
  if (!key) return null;
  const raw = sessionStorage.getItem(key);
  if (!raw) return null;
  try {
    const saved = JSON.parse(raw);
    if (typeof saved.commandId !== 'string' || !Array.isArray(saved.body?.items)) throw new Error();
    return saved;
  } catch { throw new ApiError(409, 'PENDING_ORDER_INVALID', 'Pending order recovery requires staff assistance.'); }
}
function orderIntent(body: any) {
  return JSON.stringify({ sessionId: body.sessionId, orderType: body.orderType || 'dine-in',
    items: body.items.map((i: any) => ({ id: i.id, quantity: i.quantity, notes: i.notes || '' }))
      .sort((a: any, b: any) => a.id.localeCompare(b.id) || a.notes.localeCompare(b.notes) || a.quantity - b.quantity) });
}
export async function submitOrder(scope: string, body: any) {
  if (!getPrincipal()) await refreshSession();
  const key = orderStorageKey(scope)!;
  const previous = pendingOrder(scope);
  if (previous && orderIntent(previous.body) !== orderIntent(body)) {
    throw new ApiError(409, 'PENDING_ORDER', 'A previous order has an uncertain result. Reload to restore and retry it before adding items.');
  }
  const saved = previous || { commandId: sessionCommandId(), body };
  sessionStorage.setItem(key, JSON.stringify(saved)); // Persist before any write request.
  try {
    const response = await apiFetch('/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...saved.body, ...(previous && typeof body.tableNumber === 'string' ? { tableNumber: body.tableNumber } : {}), commandId: saved.commandId }) });
    const order = await response.json();
    if (typeof order?._id !== 'string') throw new Error('Order outcome could not be confirmed');
    sessionStorage.removeItem(key);
    return order;
  } catch (error) {
    // A dependency/transport failure can follow commit. Keep that exact request.
    // A denial on recovery does not establish that the earlier attempt failed.
    // Keep its command until a confirmed result or authorized resolution.
    if (!previous && error instanceof ApiError && [400, 403, 404, 409].includes(error.status) &&
        !['COMMAND_CONFLICT', 'ORDER_RECONCILIATION_REQUIRED'].includes(error.code)) sessionStorage.removeItem(key);
    throw error;
  }
}
