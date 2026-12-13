import { io as connect, Socket, ManagerOptions, SocketOptions } from 'socket.io-client';
import { SOCKET_URL } from '../config';
import { ApiError, clearSession, getSession, refreshSession, reportError, sessionSelector, subscribeSession } from './apiFetch';
import type { Session } from './apiFetch';
export type { Socket } from 'socket.io-client';

const establishedScopes = new Set<unknown>(['operation', 'room', 'authority', 'delivery']);
const sends = new WeakMap<Socket, (event: string, ...args: unknown[]) => boolean>();
const initialDelay = 2000;
const maximumDelay = 30_000;

function temporary(error: ApiError): boolean {
  return [0, 502, 503, 504].includes(error.status);
}

function rejection(detail: unknown) {
  if (!detail || typeof detail !== 'object' || Array.isArray(detail)) return null;
  const record = detail as Record<string, unknown>;
  const { status, ok, code, message } = record;
  if (!Object.prototype.hasOwnProperty.call(record, 'status') || typeof status !== 'number' || !Number.isInteger(status) ||
      status < 400 || status > 599 || (ok !== undefined && ok !== false)) return null;
  return {
    status,
    scope: Object.prototype.hasOwnProperty.call(record, 'scope') ? record.scope : undefined,
    code: typeof code === 'string' && code.trim() ? code : 'REALTIME_UNAVAILABLE',
    message: typeof message === 'string' && message.trim() ? message : undefined,
  };
}

function invalidResponse() {
  return new ApiError(400, 'INVALID_REALTIME_RESPONSE', 'Unable to verify the realtime response.');
}

/** One transport per consumer. Recovery re-verifies the original session;
 * existing connect handlers rejoin rooms and refresh authoritative snapshots.
 */
export function io(url = SOCKET_URL, options: Partial<ManagerOptions & SocketOptions> = {}): Socket {
  if (url !== SOCKET_URL) throw new Error('Invalid socket destination');
  const original = getSession();
  const binding = original?.binding;
  const principal = original && { ...original.principal };
  const selector = original && sessionSelector();
  let stopped = false;
  let connecting = false;
  let attempt = 0;
  let authAttempt = -1;
  let failures = 0;
  let retry: ReturnType<typeof setTimeout> | undefined;

  function matches(session: Session | null): boolean {
    if (!principal || !binding || !session || session.binding !== binding) return false;
    const next = session.principal;
    return next.application === principal.application && next.kind === principal.kind &&
      next.userId === principal.userId && next.restaurantId === principal.restaurantId &&
      next.staffId === principal.staffId && next.adminId === principal.adminId &&
      next.tableSessionId === principal.tableSessionId && next.expiresAt === principal.expiresAt;
  }

  function eligible(): boolean {
    if (stopped || !principal || !selector || !matches(getSession()) || Date.now() >= principal.expiresAt) return false;
    const current = sessionSelector();
    return current.client === selector.client && current.sessionId === selector.sessionId &&
      current.binding === selector.binding && current.binding === binding;
  }

  const socket = connect(url, { ...options, extraHeaders: undefined, withCredentials: true, autoConnect: false,
    forceNew: true, reconnection: false, retries: 0,
    // WebSocket handshakes include Origin. The server continues to verify it.
    transports: ['websocket'],
    auth: async callback => {
      const currentAttempt = attempt;
      if (!connecting || authAttempt === currentAttempt) return;
      if (!eligible()) { finish(); return; }
      authAttempt = currentAttempt;
      try {
        const refreshed = await refreshSession();
        if (currentAttempt !== attempt) return;
        if (!eligible()) { finish(); return; }
        if (!matches(refreshed)) { finish(); return; }
        callback({ ...selector, csrfToken: refreshed.csrfToken });
      } catch (error) {
        if (currentAttempt !== attempt) return;
        if (!eligible()) { finish(); return; }
        fail(error instanceof ApiError ? error : error instanceof TypeError
          ? new ApiError(0, 'NETWORK_ERROR', 'Unable to verify realtime access.')
          : new ApiError(400, 'INVALID_SESSION_RESPONSE', 'Unable to verify the realtime session.'));
      }
    },
  });
  const disconnect = socket.disconnect.bind(socket);
  const emit = socket.emit.bind(socket);
  const unsubscribe = subscribeSession(() => { if (!eligible()) finish(); });

  function closeTransport() {
    attempt++;
    connecting = false;
    disconnect();
  }

  function finish() {
    if (stopped) return;
    stopped = true;
    clearTimeout(retry);
    retry = undefined;
    unsubscribe();
    window.removeEventListener('online', online);
    sends.delete(socket);
    closeTransport();
  }

  function open() {
    if (!eligible()) { finish(); return; }
    if (connecting || socket.connected || retry !== undefined) return;
    attempt++;
    connecting = true;
    socket.connect();
  }

  function online() {
    open();
  }

  function fail(error: ApiError) {
    if (!eligible() || !principal) { finish(); return; }
    if (!temporary(error)) {
      finish();
      if (error.status === 401 && matches(getSession())) clearSession();
      reportError(error);
      return;
    }
    if (retry !== undefined) return;
    const base = Math.min(initialDelay * 2 ** failures, maximumDelay);
    const minimum = base * 0.8;
    const delay = Math.round(minimum + Math.random() * (Math.min(base * 1.2, maximumDelay) - minimum));
    const first = failures === 0;
    failures = Math.min(failures + 1, 4);
    closeTransport();
    if (!eligible()) { finish(); return; }
    retry = setTimeout(() => {
      retry = undefined;
      open();
    }, Math.min(delay, principal.expiresAt - Date.now()));
    if (first) {
      reportError(new ApiError(error.status, 'REALTIME_UNAVAILABLE', 'Realtime connection is unavailable. Reconnecting…'));
    }
  }

  window.addEventListener('online', online);
  socket.on('connect', () => {
    if (!eligible()) { finish(); return; }
    connecting = false;
  });
  socket.on('joined_restaurant', () => {
    if (!eligible() || !socket.connected) return;
    failures = 0;
  });
  socket.on('connect_error', (error: Error & { data?: unknown }) => {
    // Socket.IO omits data on network errors. A supplied reply needs protocol validation.
    if (error.data === undefined) return fail(new ApiError(0, 'REALTIME_UNAVAILABLE', error.message));
    const reply = rejection(error.data);
    if (!reply) return fail(invalidResponse());
    fail(new ApiError(reply.status, reply.code, reply.message ?? error.message));
  });
  socket.on('join_error', (detail: unknown) => {
    const reply = rejection(detail);
    if (!reply || (reply.scope !== undefined && !establishedScopes.has(reply.scope))) return fail(invalidResponse());
    const error = new ApiError(reply.status, reply.code, reply.message ?? 'Realtime action was denied.');
    // Preserve a live socket only for an explicit operation refusal with an original status.
    if (reply.scope === 'operation' && socket.connected && eligible() &&
        [400, 403, 404, 409].includes(reply.status)) reportError(error);
    else fail(error);
  });
  socket.on('disconnect', reason => {
    if (reason !== 'io client disconnect') fail(new ApiError(0, 'REALTIME_UNAVAILABLE', 'Realtime connection closed.'));
  });

  const send = (event: string, ...args: unknown[]): boolean => {
    if (!eligible() || !socket.connected) return false;
    const before = socket.sendBuffer.length;
    emit(event, ...args);
    // The SDK can buffer an emit when its heartbeat has just expired,
    // even while its public connected flag is still true.
    if (socket.sendBuffer.length === before) return true;
    socket.sendBuffer.length = before;
    return false;
  };
  sends.set(socket, send);
  socket.emit = ((name: string, ...args: unknown[]) => { send(name, ...args); return socket; }) as typeof socket.emit;
  socket.disconnect = () => {
    finish();
    socket.removeAllListeners();
    return socket;
  };
  queueMicrotask(open);
  return socket;
}

export function sendCommand(socket: Socket | null, name: string, payload: object): boolean {
  if (socket && sends.get(socket)?.(name, payload)) return true;
  reportError(new ApiError(401, 'CONNECTION_REQUIRED', 'Reconnect with a current session before sending this request.'));
  return false;
}

