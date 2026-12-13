const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const compiled = ts.transpileModule(fs.readFileSync('src/utils/apiFetch.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const principal = (kind = 'staff', extras = {}) => ({ kind, application: kind === 'staff' ? 'staff-dashboard' : kind, userId: 'synthetic-user', restaurantId: 'tenant-a', role: 'waiter', capabilities: ['order.create'], profile: {}, expiresAt: Date.now() + 60000, ...extras });
const value = (kind, extras) => ({ principal: principal(kind, extras), csrfToken: 'a'.repeat(64), binding: 'b'.repeat(64) });
const commandsStored = storage => [...storage.keys()].filter(key => key.startsWith('reztro:pending-order:') || key.startsWith('reztro:payment:')).length;
const response = (body, status = 200) => new Response(JSON.stringify(body), { status });
function transport(fetch, storage = new Map()) {
  const exports = {};
  const sessionStorage = { get length() { return storage.size; }, key: index => [...storage.keys()][index] || null,
    getItem: key => storage.get(key) || null, setItem: (key, item) => storage.set(key, item), removeItem: key => storage.delete(key) };
  vm.runInNewContext(compiled, { exports, require: name => { assert.equal(name, '../config'); return { API_URL: 'http://localhost:5000/api' }; }, URL, URLSearchParams, Headers, FormData, DOMException, AbortController, AbortSignal, Date, sessionStorage, crypto: { getRandomValues: require('node:crypto').webcrypto.getRandomValues.bind(require('node:crypto').webcrypto) }, window: { fetch } });
  return exports;
}
test('login verifies the server session and uses the issued continuity binding with cookies', async () => {
  const calls = []; const t = transport(async (url, init) => { calls.push([String(url), init]); return response(value()); });
  await t.login(' user@example.invalid ', 'disposable-password');
  assert.equal(calls.length, 2); assert.match(calls[1][0], /auth\/session$/);
  assert.ok(calls.every(([,i]) => i.credentials === 'include' && i.cache === 'no-store'));
  assert.equal(calls[0][1].headers.get('X-Reztro-CSRF'), null);
  assert.equal(calls[1][1].headers.get('X-Reztro-Binding'), 'b'.repeat(64));
  assert.equal(t.getPrincipal().role, 'waiter'); assert.equal(t.hasCapability('payment.settle'), false);
});
test('individual employee login carries restaurant context only on explicit sign-in', async () => {
  const calls = [];
  const t = transport(async (url, init) => { calls.push([String(url), init]); return response(value()); });
  await t.login('employee@example.invalid', 'disposable-password', ' tenant-a ');
  assert.equal(JSON.parse(calls[0][1].body).restaurantId, 'tenant-a');
  assert.equal(calls[1][1].body, undefined);
  assert.equal(calls[1][1].headers.get('X-Reztro-Binding'), 'b'.repeat(64));
});
test('mutations acquire CSRF, preserve JSON/multipart bodies and do not retry', async () => {
  const calls = []; const t = transport(async (url, init) => { calls.push([String(url), init]); return response(String(url).endsWith('/session') ? value() : { ok: true }); });
  const body = new FormData(); body.append('name', 'Meal');
  await t.apiFetch('/menu/tenant-a', { method: 'POST', body, headers: { 'Content-Type': 'wrong-boundary' } });
  assert.equal(calls.length, 2); assert.equal(calls[1][1].body, body);
  assert.equal(calls[1][1].headers.get('Content-Type'), null);
  assert.equal(calls[1][1].headers.get('X-Reztro-CSRF'), 'a'.repeat(64));
  const json = JSON.stringify({ status: 'Ready' });
  await t.apiFetch('/orders/one/status', { method: 'PATCH', body: json, headers: { 'Content-Type': 'application/json' } });
  assert.equal(calls[2][1].body, json);
});
test('guest enrollment selects only its sitting; logout clears guest memory and never sends a staff selector', async () => {
  const calls = []; const t = transport(async (url, init) => { calls.push(init); return response(String(url).endsWith('/join') ? { ...value('guest', { tableSessionId: 'sitting-a' }), sessionId: 'sitting-a' } : { ok: true }); });
  t.selectClient('guest');
  await t.apiFetch('/sessions/join', { method: 'POST' });
  await t.logout();
  assert.equal(calls[0].headers.get('X-Reztro-CSRF'), null);
  assert.equal(calls[1].headers.get('X-Reztro-Session'), 'sitting-a');
  assert.ok(calls.every(i => i.headers.get('X-Reztro-Client') === 'guest'));
  assert.equal(t.getSession(), null);
});
test('401 clears authority; 403 remains explicit without inventing success or logging out a valid account', async () => {
  let status = 200; const errors = [];
  const t = transport(async () => response(status === 200 ? value() : { code: 'DENIED', error: 'Denied' }, status));
  t.subscribeErrors(e => errors.push(e)); await t.refreshSession();
  status = 403; await assert.rejects(t.apiFetch('/orders'), e => e.status === 403); assert.ok(t.getSession());
  status = 401; await assert.rejects(t.apiFetch('/orders'), e => e.status === 401); assert.equal(t.getSession(), null);
  assert.equal(errors.length, 2);
});
test('missing guest selector and forged/expired session responses fail closed', async () => {
  for (const bad of [value('staff', { expiresAt: 0 }), { ...value(), csrfToken: 'fake' }, value('guest')]) {
    const t = transport(async () => response(bad)); await assert.rejects(t.refreshSession()); assert.equal(t.getSession(), null);
  }
  let fetched = false; const t = transport(async () => { fetched = true; return response(value()); });
  t.selectClient('guest'); await assert.rejects(t.refreshSession()); assert.equal(fetched, false);
});
test('transport rejects foreign destinations before forwarding credentials', async () => {
  let fetched = false; const t = transport(async () => { fetched = true; });
  for (const url of ['https://foreign.invalid/api/orders', 'http://u:p@localhost:5000/api/orders', 'http://localhost:5000/private']) await assert.rejects(t.apiFetch(url));
  assert.equal(fetched, false);
});
test('pending verification is deduplicated and cannot restore authority after logout', async () => {
  let resolve; let count = 0; const t = transport(() => { count++; return new Promise(r => { resolve = r; }); });
  const a = t.refreshSession(), b = t.refreshSession(); t.clearSession(); resolve(response(value()));
  const results = await Promise.allSettled([a,b]); assert.ok(results.every(r => r.status === 'rejected')); assert.equal(count, 1); assert.equal(t.getSession(), null);
});
test('network failure reports uncertainty, performs no mutation retry and preserves the caller body', async () => {
  let n = 0; const errors = []; const t = transport(async url => { n++; if (String(url).endsWith('/session')) return response(value()); throw new TypeError('offline'); });
  t.subscribeErrors(e => errors.push(e)); await assert.rejects(t.apiFetch('/orders', { method: 'POST', body: '{}' }));
  assert.equal(n, 2); assert.match(errors[0].message, /may not have been saved/);
});
test('a status read can render its own network error while mutations still report uncertainty', async () => {
  const errors = [];
  const t = transport(async url => {
    if (String(url).endsWith('/session')) return response(value());
    throw new TypeError('offline');
  });
  t.subscribeErrors(error => errors.push(error));
  await t.refreshSession();
  await assert.rejects(t.apiFetch('/staff-presence/tenant-a', {}, { reportNetworkError: false }), /offline/);
  assert.equal(errors.length, 0);
  await assert.rejects(t.apiFetch('/orders', { method: 'POST', body: '{}' }, { reportNetworkError: false }), /offline/);
  assert.equal(errors.length, 1);
  assert.match(errors[0].message, /may not have been saved/);
});
test('layout reads do not opt into mutating backfill; CSRF is reserved for explicit mutations', async () => {
  const calls = []; const t = transport(async (url, init) => { calls.push(init); return response(value('staff', { capabilities: ['layout.manage'] })); });
  await t.refreshSession(); await t.apiFetch('/tables/all/tenant-a');
  assert.equal(calls[1].headers.get('X-Reztro-CSRF'), null);
});

test('guest payment recovery uses only the selected sitting cookie and grants no active session', async () => {
  const calls = [], paidAt = new Date().toISOString();
  const answer = Promise.withResolvers();
  let reply = response({ ok: true, receipt: { paidAt, amount: 42, paymentId: 'private' } });
  const t = transport(async (url, init) => { calls.push([String(url), init]); return reply || answer.promise; });
  assert.equal(await t.recoverGuestReceipt('sitting-a'), null);
  t.selectClient('guest', 'sitting-a');
  assert.equal(await t.recoverGuestReceipt('sitting-b'), null);
  const receipt = await t.recoverGuestReceipt('sitting-a', { restaurantId: 'tenant-a', tableDocId: 'table-a' });
  assert.deepEqual(JSON.parse(JSON.stringify(receipt)), { paidAt });
  assert.equal(calls.length, 1);
  const [url, init] = calls[0], target = new URL(url);
  assert.equal(target.pathname, '/api/sessions/sitting-a/receipt');
  assert.equal(target.searchParams.get('restaurantId'), 'tenant-a');
  assert.equal(target.searchParams.get('tableDocId'), 'table-a');
  assert.equal(init.method, undefined);
  assert.equal(init.credentials, 'include');
  assert.equal(init.cache, 'no-store');
  assert.equal(init.headers.get('X-Reztro-Client'), 'guest');
  assert.equal(init.headers.get('X-Reztro-Session'), 'sitting-a');
  assert.equal(init.headers.get('X-Reztro-CSRF'), null);
  assert.equal(t.getSession(), null);
  for (const status of [401, 403]) {
    reply = response({ ok: false, receipt: { paidAt } }, status);
    assert.equal(await t.recoverGuestReceipt('sitting-a'), null);
  }
  reply = null;
  const pending = t.recoverGuestReceipt('sitting-a');
  t.selectClient('guest', 'sitting-b');
  answer.resolve(response({ ok: true, receipt: { paidAt } }));
  assert.equal(await pending, null);
});

const { EventEmitter } = require('node:events');
const socketCompiled = ts.transpileModule(fs.readFileSync('src/utils/secureSocket.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
function socketTransport({ deterministic = false } = {}) {
  const errors = [], clients = [], subscriptions = new Set(), online = new Set();
  let session = value(); let refreshes = 0; let refresh = async () => { refreshes++; return session; };
  let now = Date.now();
  const timers = new Map();
  const schedule = (callback, delay) => {
    const id = Symbol();
    timers.set(id, { due: now + delay, callback });
    return id;
  };
  const advance = delay => {
    const end = now + delay;
    for (const [id, timer] of [...timers].sort((a, b) => a[1].due - b[1].due)) {
      if (timer.due > end || !timers.delete(id)) continue;
      now = timer.due;
      timer.callback();
    }
    now = end;
  };
  class ApiError extends Error { constructor(status, code, message) { super(message); this.status = status; this.code = code; } }
  class Client extends EventEmitter {
    constructor(options) { super(); this.options = options; this.connected = false; this.commands = []; this.handshakes = []; this.sendBuffer = []; this.connectCalls = 0; }
    connect() { this.connectCalls++; this.options.auth(auth => { this.handshakes.push(auth); this.connected = true; super.emit('connect'); }); return this; }
    disconnect() { this.connected = false; return this; }
    emit(name, payload) {
      (this.pingExpired ? this.sendBuffer : this.commands).push({ name, payload });
      return this;
    }
    receive(name, payload) {
      if (name === 'connect_error' || name === 'disconnect') this.connected = false;
      return super.emit(name, payload);
    }
  }
  const api = { ApiError, getSession: () => session, refreshSession: () => refresh(), sessionSelector: () => session?.principal.kind === 'guest' ? { client: 'guest', sessionId: session.principal.tableSessionId, binding: session.binding } : { client: 'staff', binding: session.binding },
    clearSession: () => { session = null; for (const fn of subscriptions) fn(); }, reportError: e => errors.push(e), subscribeSession: fn => { subscriptions.add(fn); return () => subscriptions.delete(fn); } };
  const exports = {};
  vm.runInNewContext(socketCompiled, { exports, require: name => name === '../config' ? { SOCKET_URL: 'http://localhost:5000' } : name === './apiFetch' ? api : { io: (_url, options) => { const client = new Client(options); clients.push(client); return client; } },
    queueMicrotask, setTimeout: deterministic ? schedule : setTimeout,
    clearTimeout: deterministic ? id => timers.delete(id) : clearTimeout,
    Date: deterministic ? { now: () => now } : Date, Math: Object.create(Math, { random: { value: () => 0.5 } }), TypeError, window: { addEventListener: (_name, fn) => online.add(fn), removeEventListener: (_name, fn) => online.delete(fn) } });
  return { ...exports, errors, clients, subscriptions, online, api, advance, now: () => now,
    retryDelays: () => [...timers.values()].map(timer => timer.due - now),
    setSession: v => { session = v; for (const listener of subscriptions) listener(); },
    setRefresh: fn => { refresh = fn; }, refreshes: () => refreshes };
}
const tick = () => new Promise(resolve => setImmediate(resolve));
test('socket handshake includes current CSRF/client/guest sitting and cookie transport; no tenant/role claims', async () => {
  const t = socketTransport(); t.setSession(value('guest', { tableSessionId: 'sitting-a' }));
  const s = t.io(); await tick();
  assert.deepEqual(Array.from(s.options.transports), ['websocket']);
  assert.equal(s.options.withCredentials, true); assert.equal(s.options.extraHeaders, undefined);
  assert.deepEqual(JSON.parse(JSON.stringify(s.handshakes[0])), { client: 'guest', sessionId: 'sitting-a', csrfToken: 'a'.repeat(64), binding: 'b'.repeat(64) });
  s.disconnect(); assert.equal(t.subscriptions.size, 0); assert.equal(t.online.size, 0); assert.equal(s.eventNames().length, 0);
});
test('unmount cancels pending socket authentication and leaves no duplicate listeners on remount', async () => {
  const t = socketTransport(); let resolve; t.setRefresh(() => new Promise(r => { resolve = r; }));
  const first = t.io(); await tick(); first.disconnect(); resolve(value()); await tick();
  assert.equal(first.handshakes.length, 0); assert.equal(t.subscriptions.size, 0);
  t.setRefresh(async () => t.api.getSession()); const second = t.io(); await tick();
  assert.equal(second.handshakes.length, 1); assert.equal(second.listenerCount('join_error'), 1); second.disconnect();
});
test('reconnect reacquires current CSRF; revoked auth stops rather than trying an anonymous connection', async () => {
  const t = socketTransport({ deterministic: true }); const s = t.io(); await tick();
  t.setSession({ ...t.api.getSession(), csrfToken: 'b'.repeat(64) });
  s.receive('disconnect', 'io server disconnect'); await tick(); t.advance(2000); await tick();
  assert.equal(s.handshakes.at(-1).csrfToken, 'b'.repeat(64)); assert.ok(t.refreshes() >= 2);
  s.receive('join_error', { status: 401, code: 'UNAUTHENTICATED', message: 'Expired' });
  assert.equal(s.connected, false); assert.equal(t.api.getSession(), null); assert.equal(t.errors.at(-1).status, 401); s.disconnect();
});
test('disconnected/expired commands are rejected instead of being queued; authorized commands retain their payload', async () => {
  const t = socketTransport(); const s = t.io();
  assert.equal(t.sendCommand(s, 'waiter_call', {}), false); assert.equal(s.commands.length, 0);
  await tick(); const payload = { sessionId: 'sitting-a', tableNumber: 'T1' };
  assert.equal(t.sendCommand(s, 'waiter_call', payload), true); assert.equal(s.commands[0].payload, payload);
  t.setSession(value('guest', { expiresAt: 0 })); assert.equal(t.sendCommand(s, 'waiter_call', payload), false); assert.equal(s.commands.length, 1); s.disconnect();
});

test('session command identity works without secure-context randomUUID and grants no authority', () => {
  const t = transport(() => { throw new Error('No network expected'); });
  const first = t.sessionCommandId(); const second = t.sessionCommandId();
  assert.match(first, /^[a-f0-9]{32}$/); assert.notEqual(first, second);
  assert.equal(t.getSession(), null);
});


test('pending order identity survives uncertain response and a fresh transport, then new intent gets a new ID', async () => {
  const storage = new Map(), bodies = [];
  const request = { restaurantId: 'tenant-a', sessionId: 'sitting-a', tableNumber: 'T1', items: [{ id: 'meal', quantity: 1 }] };
  let fail = true;
  const fetch = async (url, init) => {
    if (String(url).endsWith('/session')) return response(value());
    bodies.push(JSON.parse(init.body));
    if (fail) throw new TypeError('Lost response after commit');
    return response({ _id: 'durable-order' });
  };
  const first = transport(fetch, storage); await first.refreshSession();
  await assert.rejects(first.submitOrder('table:a', request));
  assert.equal(commandsStored(storage), 1);
  const recovered = transport(fetch, storage); await recovered.refreshSession();
  assert.equal(recovered.pendingOrder('table:a').body.sessionId, 'sitting-a');
  await assert.rejects(recovered.submitOrder('table:a', { ...request, items: [{ id: 'other', quantity: 1 }] }), e => e.code === 'PENDING_ORDER');
  assert.equal(bodies.length, 1);
  fail = false; await recovered.submitOrder('table:a', request);
  assert.equal(bodies[0].commandId, bodies[1].commandId); assert.equal(commandsStored(storage), 0);
  await recovered.submitOrder('table:a', request);
  assert.notEqual(bodies[2].commandId, bodies[1].commandId);
});
test('definitive order rejection releases pending request; uncertain/invalid success retains it', async () => {
  let result = response({ error: 'Unavailable', code: 'ITEM_UNAVAILABLE' }, 409);
  const storage = new Map();
  const t = transport(async url => String(url).endsWith('/session') ? response(value()) : result, storage);
  await t.refreshSession();
  const body = { sessionId: 'sitting-a', items: [{ id: 'meal', quantity: 1 }] };
  await assert.rejects(t.submitOrder('table:a', body)); assert.equal(commandsStored(storage), 0);
  result = response({ ok: true });
  await assert.rejects(t.submitOrder('table:a', body)); assert.equal(commandsStored(storage), 1);
});

test('a restarted cashier transport recovers a committed payment with GET and never submits it twice', async () => {
  const storage = new Map();
  const input = { sessionId: 'sitting-a', orderIds: ['order-a'], method: 'Cash', amount: 42.75 };
  let commandId, writes = 0, reads = 0;
  const request = async (url, init) => {
    const pathname = new URL(url).pathname;
    if (pathname === '/api/auth/session') return response(value('staff', { role: 'cashier', capabilities: ['payment.settle'] }));
    if (init.method === 'POST') {
      const body = JSON.parse(init.body);
      assert.equal(body.verifiedFullBill, true);
      commandId = body.commandId;
      writes++;
      throw new TypeError('Lost response after commit');
    }
    assert.equal(pathname, `/api/payments/tenant-a/${commandId}`);
    reads++;
    return response({ ok: true, paymentId: 'committed', amount: input.amount });
  };
  const original = transport(request, storage);
  await assert.rejects(original.submitSettlement(input));
  assert.equal(commandsStored(storage), 1);
  const restarted = transport(request, storage);
  await restarted.refreshSession();
  assert.equal(restarted.recoverableSettlements().join(','), input.sessionId);
  assert.equal((await restarted.recoverSettlement(input.sessionId)).paymentId, 'committed');
  assert.equal(writes, 1);
  assert.equal(reads, 1);
  assert.equal(commandsStored(storage), 0);
});


test('a replacement checkout recovers the old command before using the newly verified hold', async () => {
  const writes = [], reads = [], storage = new Map();
  const t = transport(async (url, init) => {
    if (String(url).endsWith('/auth/session')) return response(value('staff', { capabilities: ['payment.settle'] }));
    if (init.method === 'POST') {
      writes.push(JSON.parse(init.body));
      if (writes.length === 1) throw new TypeError('Uncertain response');
      return response({ ok: true, paymentId: 'settled-current' });
    }
    reads.push(new URL(url).pathname);
    return response({ code: 'PAYMENT_NOT_FOUND' }, 404);
  }, storage);
  const input = { orderIds: ['one'], sessionId: 'sitting', holdId: 'old', method: 'Cash', amount: 16 };
  await assert.rejects(t.submitSettlement(input));
  await assert.rejects(t.submitSettlement({ ...input, amount: 20 }), err => err.code === 'PENDING_SETTLEMENT');
  assert.equal(writes.length, 1);
  const result = await t.submitSettlement({ ...input, holdId: 'new', amount: 20 });
  assert.equal(result.paymentId, 'settled-current');
  assert.deepEqual(writes[1], { ...writes[0], holdId: 'new', amount: 20 });
  assert.deepEqual(reads, Array(2).fill('/api/payments/tenant-a/' + writes[0].commandId));
  assert.equal(commandsStored(storage), 0);
});

test('platform transport uses its dedicated session and CSRF without restaurant fallback', async () => {
  const calls = []; const t = transport(async (url, init) => { calls.push([String(url), init]); return response(value('platform', { role: 'platform_admin', capabilities: ['platform.clients.read'], restaurantId: undefined })); });
  t.selectClient('platform'); await t.login('platform@example.invalid', 'disposable-password');
  await t.apiFetch('/platform/clients', { method: 'POST', body: '{}' }); await t.logout();
  assert.ok(calls[0][0].endsWith('/platform/auth/login')); assert.ok(calls[1][0].endsWith('/platform/auth/session'));
  assert.ok(calls.every(([, init]) => init.headers.get('X-Reztro-Client') === 'platform' && init.credentials === 'include'));
  assert.equal(calls[2][1].headers.get('X-Reztro-CSRF'), 'a'.repeat(64)); assert.ok(calls[3][0].endsWith('/platform/auth/logout'));
  assert.equal(t.getSession(), null);
});
test('owner activation sends a one-time capability without accepting it as session authority', async () => {
  const calls = []; const t = transport(async (url, init) => { calls.push([String(url), init]); return response({ ok: true }); });
  await t.apiFetch('/auth/activate-owner', { method: 'POST', body: JSON.stringify({ token: 'a'.repeat(64), password: 'disposable-password' }) });
  assert.equal(calls.length, 1); assert.equal(calls[0][1].headers.get('X-Reztro-CSRF'), null); assert.equal(t.getSession(), null);
});

test('platform single-use invitation/recovery transport never accepts a token as session authority', async () => {
  for (const path of ['/platform/auth/accept-invitation', '/platform/auth/complete-recovery']) {
    const calls = []; const t = transport(async (url, init) => { calls.push([String(url), init]); return response({ ok: true }); });
    t.selectClient('platform');
    await t.apiFetch(path, { method: 'POST', body: JSON.stringify({ token: 'a'.repeat(64), password: 'disposable-password' }) });
    assert.equal(calls.length, 1); assert.equal(calls[0][1].headers.get('X-Reztro-CSRF'), null);
    assert.equal(calls[0][1].headers.get('X-Reztro-Client'), 'platform'); assert.equal(t.getSession(), null);
  }
});
test('privileged invitation creation remains session/CSRF protected and is never automatically retried', async () => {
  const calls = []; const t = transport(async (url, init) => {
    calls.push([String(url), init]);
    if (String(url).endsWith('/session')) return response(value('platform', { capabilities: ['platform.admins.invite'] }));
    throw new TypeError('Synthetic lost response');
  });
  t.selectClient('platform'); await assert.rejects(t.apiFetch('/platform/administrators/invite', { method: 'POST', body: '{}' }));
  assert.equal(calls.length, 2); assert.equal(calls[1][1].headers.get('X-Reztro-CSRF'), 'a'.repeat(64));
});

test('uncertain order retains its command after a denied recovery, rename and reload', async () => {
  const storage = new Map(); const requests = []; let stage = 0;
  const fetch = async (url, init) => {
    if (String(url).endsWith('/session')) return response(value());
    requests.push(JSON.parse(init.body));
    if (stage === 0) throw new TypeError('Acknowledgement lost');
    if (stage === 1) return response({ code: 'FORBIDDEN', error: 'Access denied' }, 403);
    return response({ _id: 'original-order' });
  };
  const body = { sessionId: 'sitting-a', tableNumber: 'B', items: [{ id: 'tea', quantity: 1 }] };
  const t = transport(fetch, storage); await t.refreshSession();
  await assert.rejects(t.submitOrder('table:a', body));
  stage = 1; await assert.rejects(t.submitOrder('table:a', { ...body, tableNumber: 'C' }));
  assert.equal(t.pendingOrder('table:a').commandId, requests[0].commandId);
  const restarted = transport(fetch, storage); await restarted.refreshSession();
  stage = 2; assert.equal((await restarted.submitOrder('table:a', { ...body, tableNumber: 'C' }))._id, 'original-order');
  assert.ok(requests.every(r => r.commandId === requests[0].commandId));
  assert.equal(commandsStored(storage), 0);
});
test('first response requiring reconciliation keeps the exact command', async () => {
  const storage = new Map(); const t = transport(async url => String(url).endsWith('/session') ? response(value()) : response({ code: 'ORDER_RECONCILIATION_REQUIRED', error: 'Review' }, 409), storage);
  await t.refreshSession();
  const body = { sessionId: 'sitting-a', items: [{ id: 'tea', quantity: 1 }] };
  await assert.rejects(t.submitOrder('table:a', body));
  assert.equal(commandsStored(storage), 1);
});

test('negative recovery responses never clear an earlier uncertain order', async () => {
  for (const [status, code] of [[400, 'INVALID_INPUT'], [404, 'NOT_FOUND'], [409, 'CHECKOUT_IN_PROGRESS'], [409, 'COMMAND_CONFLICT'], [403, 'SESSION_CLOSED'], [401, 'UNAUTHENTICATED']]) {
    const storage = new Map(); let first = true; const commands = [];
    const t = transport(async (url, init) => {
      if (String(url).endsWith('/session')) return response(value());
      commands.push(JSON.parse(init.body).commandId);
      if (first) { first = false; throw new TypeError('Uncertain first result'); }
      return response({ code, error: 'Denied' }, status);
    }, storage);
    await t.refreshSession();
    const body = { sessionId: 'sitting-a', items: [{ id: 'tea', quantity: 1 }] };
    await assert.rejects(t.submitOrder('table:a', body));
    await assert.rejects(t.submitOrder('table:a', body));
    assert.equal(commandsStored(storage), 1, code);
    assert.equal(JSON.parse([...storage].find(([key]) => key.startsWith('reztro:pending-order:'))[1]).commandId, commands[0]);
    assert.equal(commands[1], commands[0]);
  }
});

test('refresh and reload preserve the old binding after authority changes', async () => {
  for (const application of ['admin', 'staff-dashboard', 'kitchen', 'platform', 'guest']) {
    const sessionPath = application === 'platform' ? '/api/platform/auth/session' : '/api/auth/session';
    const storage = new Map(), requests = [];
    let replacement = false;
    const kind = ['platform', 'guest'].includes(application) ? application : 'staff';
    const sitting = kind === 'guest' ? 'continuity-sitting' : undefined;
    const issued = value(kind, { application, tableSessionId: sitting });
    const request = async (url, init) => {
      requests.push([new URL(url).pathname, init.headers.get('X-Reztro-Binding')]);
      return replacement ? response({ ...issued, binding: 'c'.repeat(64) }) : response(issued);
    };
    const first = transport(request, storage);
    first.selectClient(application, sitting);
    await first.refreshSession();
    await first.refreshSession();
    assert.equal(requests[1][1], 'b'.repeat(64));
    replacement = true;
    await assert.rejects(first.refreshSession(), error => error.code === 'SESSION_CHANGED');
    assert.equal(first.getSession(), null);
    const reloaded = transport(request, storage);
    reloaded.selectClient(application, sitting);
    await assert.rejects(reloaded.refreshSession(), error => error.code === 'SESSION_CHANGED');
    assert.equal(reloaded.getSession(), null);
    await assert.rejects(reloaded.apiFetch('/orders', { method: 'POST', body: '{}' }), error => error.code === 'SESSION_CHANGED');
    await reloaded.logout();
    assert.ok(requests.every(([route]) => route === sessionPath));
    assert.ok(requests.slice(1).every(([, binding]) => binding === 'b'.repeat(64)));
  }
});

test('an explicit transition aborts delayed requests and pins the new session', async () => {
  const pending = Promise.withResolvers(), requests = [];
  let current = value();
  const t = transport(async (url, init) => {
    const route = new URL(url).pathname;
    requests.push({ route, init });
    if (route.endsWith('/dashboard')) return pending.promise;
    if (route.endsWith('/admin-login')) current = { ...value(), binding: 'd'.repeat(64) };
    return response(current);
  });
  await t.refreshSession();
  const delayed = t.apiFetch('/dashboard');
  const outcome = assert.rejects(delayed, error => error.code === 'SESSION_CHANGED');
  await t.login('owner@example.invalid', 'disposable-password');
  pending.resolve(response({ previous: true }));
  await outcome;
  assert.equal(requests.find(({ route }) => route.endsWith('/dashboard')).init.signal.aborted, true);
  assert.equal(requests.at(-1).init.headers.get('X-Reztro-Binding'), 'd'.repeat(64));
  assert.equal(t.getSession().binding, 'd'.repeat(64));
});

test('an old socket cannot reconnect under replacement credentials', async () => {
  const t = socketTransport();
  const old = t.io();
  await tick();
  t.setSession({ ...value(), binding: 'c'.repeat(64) });
  old.receive('disconnect', 'io server disconnect');
  await tick();
  assert.equal(old.handshakes.length, 1);
  assert.equal(t.api.getSession().binding, 'c'.repeat(64));
  old.disconnect();
});

const temporary = { status: 503, code: 'SERVICE_UNAVAILABLE', message: 'Temporary verification failure' };
const handshakeFailure = data => Object.assign(new Error('Socket handshake rejected'), { data });

for (const [label, fail] of [
  ['structured Socket.IO 503', (t, s) => s.receive('connect_error', handshakeFailure(temporary))],
  ['HTTP 503 during socket authentication', (t, s) => {
    t.setRefresh(() => Promise.reject(new t.api.ApiError(503, temporary.code, temporary.message)));
    s.receive('disconnect', 'transport close');
  }],
  ['HTTP 503 after server disconnect', (t, s) => {
    t.setRefresh(() => Promise.reject(new t.api.ApiError(503, temporary.code, temporary.message)));
    s.receive('disconnect', 'io server disconnect');
  }],
  ['temporary authorized join or authority revalidation', (t, s) => {
    s.receive('join_error', temporary);
    s.receive('disconnect', 'io server disconnect');
  }],
]) {
  test('socket recovery schedules one retry for ' + label, async () => {
    const t = socketTransport({ deterministic: true });
    const s = t.io();
    await tick();
    s.receive('joined_restaurant');
    fail(t, s);
    await tick();
    if (label.startsWith('HTTP')) { t.advance(2000); await tick(); }
    const count = s.connectCalls;
    assert.deepEqual(t.retryDelays(), [label.startsWith('HTTP') ? 4000 : 2000]);
    for (const listener of t.online) { listener(); listener(); }
    assert.equal(s.connectCalls, count);
    t.setRefresh(async () => t.api.getSession());
    t.advance(4000); await tick();
    assert.equal(s.handshakes.length, 2);
    assert.equal(s.connectCalls, count + 1);
    s.disconnect();
  });
}

test('socket recovery backs off through repeated outages and resets after an authorized join', async () => {
  const t = socketTransport({ deterministic: true });
  t.setSession(value('staff', { expiresAt: t.now() + 4 * 60 * 60 * 1000 }));
  const s = t.io(); await tick();
  assert.equal(s.options.reconnection, false);
  const delays = [2000, 4000, 8000, 16000, 27000, 27000];
  for (const delay of delays) {
    s.receive('connect_error', handshakeFailure(temporary));
    const count = s.connectCalls;
    assert.deepEqual(t.retryDelays(), [delay]);
    t.advance(delay - 1); await tick();
    assert.equal(s.connectCalls, count);
    t.advance(1); await tick();
    assert.equal(s.connectCalls, count + 1);
  }
  s.receive('joined_restaurant');
  s.receive('disconnect', 'transport close');
  assert.deepEqual(t.retryDelays(), [2000]);
  s.disconnect();
});

test('socket outage terminates at the original deadline, while fresh authentication can open a new connection', async () => {
  const t = socketTransport({ deterministic: true });
  t.setSession(value('staff', { expiresAt: t.now() + 4 * 60 * 60 * 1000 }));
  const s = t.io(); await tick();
  t.advance(4 * 60 * 60 * 1000 - 60000);
  for (const delay of [2000, 4000, 8000, 16000, 27000]) {
    s.receive('connect_error', handshakeFailure(temporary));
    const count = s.connectCalls;
    t.advance(delay); await tick();
    assert.equal(s.connectCalls, count + 1);
  }
  s.receive('connect_error', handshakeFailure(temporary));
  const beforeExpiry = s.connectCalls;
  assert.deepEqual(t.retryDelays(), [3000]);
  t.advance(2999); await tick();
  assert.equal(s.connectCalls, beforeExpiry);
  t.advance(1); await tick();
  assert.equal(s.connectCalls, beforeExpiry);
  assert.equal(t.retryDelays().length, 0);
  t.setSession({ ...value('staff', { expiresAt: t.now() + 60000 }), binding: 'e'.repeat(64) });
  const fresh = t.io(); await tick();
  assert.equal(fresh.handshakes.length, 1);
  assert.equal(fresh.handshakes[0].binding, 'e'.repeat(64));
  fresh.disconnect();
});

test('logout and disposal cancel pending recovery without any future socket attempt', async () => {
  for (const stop of [(transport, _socket) => transport.api.clearSession(), (_transport, socket) => socket.disconnect()]) {
    const t = socketTransport({ deterministic: true });
    const s = t.io(); await tick();
    s.receive('connect_error', handshakeFailure(temporary));
    assert.equal(t.retryDelays().length, 1);
    stop(t, s);
    t.advance(30000); await tick();
    assert.equal(s.connectCalls, 1);
    assert.equal(t.retryDelays().length, 0);
  }
});

test('stale asynchronous auth rejection cannot stop or invalidate a replacement session', async () => {
  const t = socketTransport({ deterministic: true });
  const older = Promise.withResolvers();
  t.setRefresh(() => older.promise);
  const s = t.io(); await tick();
  t.setSession({ ...value(), binding: 'd'.repeat(64) });
  t.setRefresh(async () => t.api.getSession());
  const replacement = t.io(); await tick();
  older.reject(new t.api.ApiError(401, 'SESSION_CHANGED', 'Replaced'));
  await tick(); t.advance(30000);
  assert.equal(s.handshakes.length, 0);
  assert.equal(replacement.handshakes.length, 1);
  assert.equal(replacement.connected, true);
  assert.equal(t.api.getSession().binding, 'd'.repeat(64));
  assert.equal(t.errors.length, 0);
  assert.equal(t.retryDelays().length, 0);
  replacement.disconnect();
});

test('original socket refuses a refreshed principal with a different binding, tenant, application or deadline', async () => {
  for (const alteration of [{ binding: 'd'.repeat(64) }, { restaurantId: 'other' },
    { application: 'kitchen' }, { expiresAt: Date.now() + 120000 }]) {
    const t = socketTransport({ deterministic: true });
    const old = t.api.getSession();
    const changed = { ...old, principal: { ...old.principal, ...alteration }, ...(alteration.binding && alteration) };
    t.setRefresh(async () => changed);
    const s = t.io(); await tick(); t.advance(30000);
    assert.equal(s.handshakes.length, 0);
    assert.equal(t.retryDelays().length, 0);
  }
});

test('definitive authorization and validation failures never retry', async () => {
  for (const code of [401, 403, 400]) {
    const t = socketTransport({ deterministic: true });
    const s = t.io(); await tick();
    s.receive('connect_error', handshakeFailure({ status: code, code: 'DENIED', message: 'Denied' }));
    for (const listener of t.online) listener();
    t.advance(30000); await tick();
    assert.equal(s.connectCalls, 1);
    assert.equal(t.retryDelays().length, 0);
    assert.equal(t.api.getSession() === null, code === 401);
    assert.equal(t.errors.at(-1).status, code);
  }
});

test('offline or ping-expired socket mutations are never queued or replayed', async () => {
  const t = socketTransport({ deterministic: true });
  const s = t.io(); await tick();
  s.pingExpired = true;
  assert.equal(t.sendCommand(s,'waiter_call',{}),false);
  assert.equal(s.sendBuffer.length,0);
  s.receive('disconnect','transport close');
  assert.equal(t.sendCommand(s,'staff_confirm_payment',{}),false);
  s.emit('item_ready',{});
  t.advance(2000); await tick();
  assert.deepEqual(s.commands,[]);
  assert.deepEqual(s.sendBuffer,[]);
  s.disconnect();
});



test('network authentication rejection retries and an older attempt cannot invalidate the resumed socket', async () => {
  const t = socketTransport({ deterministic: true });
  const stale = Promise.withResolvers();
  t.setRefresh(() => stale.promise);
  const s = t.io(); await tick();
  s.receive('disconnect', 'transport close');
  t.setRefresh(async () => { throw new TypeError('offline'); });
  t.advance(2000); await tick();
  assert.deepEqual(t.retryDelays(), [4000]);
  t.setRefresh(async () => t.api.getSession());
  t.advance(4000); await tick();
  stale.reject(new t.api.ApiError(401, 'SESSION_CHANGED', 'Stale'));
  await tick();
  assert.equal(s.connected, true);
  assert.equal(s.handshakes.length, 1);
  assert.ok(t.api.getSession());
  assert.equal(t.retryDelays().length, 0);
  s.disconnect();
});

test('scoped operation refusals preserve transport, session and unrelated commands without retry', async () => {
  const t = socketTransport({ deterministic: true });
  const socket = t.io();
  await tick();
  socket.receive('joined_restaurant');
  const originalSession = t.api.getSession();
  for (const [status, code] of [
    [400, 'INVALID_INPUT'], [403, 'APPLICATION_FORBIDDEN'], [404, 'NOT_FOUND'],
    [409, 'INVALID_PREPARATION_TRANSITION'], [409, 'CHECKOUT_CHANGED'],
  ]) {
    socket.receive('join_error', { scope: 'operation', status, code, message: 'Request was refused' });
    assert.equal(socket.connected, true, code);
    assert.equal(t.api.getSession(), originalSession);
    assert.equal(t.errors.at(-1).code, code);
    assert.equal(t.errors.at(-1).message, 'Request was refused');
    assert.deepEqual(t.retryDelays(), []);
  }
  for (const online of t.online) online();
  t.advance(30000);
  await tick();
  assert.equal(socket.handshakes.length, 1);
  assert.deepEqual(socket.commands, []);
  assert.equal(t.sendCommand(socket, 'item_ready', { orderId: 'current-order' }), true);
  assert.equal(socket.commands.length, 1);
  socket.disconnect();
});

test('room and authority denials remain terminal regardless of a previous room acknowledgement', async () => {
  for (const [scope, status] of [['room', 403], ['authority', 403], ['authority', 401], [undefined, 403]]) {
    const t = socketTransport({ deterministic: true });
    const socket = t.io();
    await tick();
    socket.receive('joined_restaurant');
    socket.receive('join_error', { scope, status, code: 'DENIED', message: 'Access denied' });
    for (const online of t.online) online();
    t.advance(30000);
    await tick();
    assert.equal(socket.connected, false, scope);
    assert.equal(socket.handshakes.length, 1);
    assert.deepEqual(t.retryDelays(), []);
    assert.equal(t.api.getSession() === null, status === 401);
    assert.equal(t.errors.at(-1).status, status);
    socket.disconnect();
  }
});

test('one temporary scoped error and its server disconnect coordinate recovery without replay', async () => {
  for (const scope of ['room', 'authority', 'operation', 'delivery']) {
    const t = socketTransport({ deterministic: true });
    const socket = t.io();
    await tick();
    socket.receive('joined_restaurant');
    socket.receive('join_error', { scope, status: 503, code: 'SERVICE_UNAVAILABLE' });
    socket.receive('disconnect', 'io server disconnect');
    assert.deepEqual(t.retryDelays(), [2000]);
    t.advance(2000);
    await tick();
    assert.equal(socket.handshakes.length, 2);
    assert.deepEqual(socket.commands, []);
    socket.disconnect();
  }
});

const malformedRejectionShapes = [
  ['null envelope', null],
  ['primitive envelope', 'unavailable'],
  ['number envelope', 503],
  ['boolean envelope', false],
  ['array envelope', [{ status: 503 }]],
  ['missing status', {}],
  ['null status', { status: null }],
  ['string status', { status: '403' }],
  ['empty status', { status: '' }],
  ['boolean status', { status: false }],
  ['fractional status', { status: 400.5 }],
  ['structured zero', { status: 0 }],
  ['status below error range', { status: 200 }],
  ['status above error range', { status: 600 }],
  ['success marker on rejection', { status: 401, ok: true }],
];

test('malformed realtime frames are terminal and cannot invalidate the matching HTTP session', async t => {
  for (const [name, raw] of malformedRejectionShapes) {
    await t.test(name, async () => {
      for (const event of ['connect_error', 'join_error']) {
        const transport = socketTransport({ deterministic: true });
        const socket = transport.io();
        await tick();
        socket.receive('joined_restaurant');
        const original = transport.api.getSession();
        const detail = raw && typeof raw === 'object' && !Array.isArray(raw)
          ? { ...raw, scope: 'operation' } : raw;
        socket.receive(event, event === 'connect_error' ? handshakeFailure(detail) : detail);
        assert.equal(socket.connected, false, event);
        assert.equal(transport.api.getSession(), original, event);
        assert.equal(transport.errors.at(-1)?.code, 'INVALID_REALTIME_RESPONSE', event);
        assert.deepEqual(transport.retryDelays(), [], event);
        for (const online of transport.online) online();
        transport.advance(30_000);
        await tick();
        assert.equal(socket.handshakes.length, 1, event);
        assert.deepEqual(socket.commands, [], event);
        socket.disconnect();
      }
    });
  }
});

test('only a recognized established scope can preserve a socket or authenticate a scoped failure', async t => {
  const cases = [
    ['missing scope', { status: 403 }, 'REALTIME_UNAVAILABLE'],
    ['missing established envelope', undefined, 'INVALID_REALTIME_RESPONSE'],
    ['unknown scope with temporary status', { scope: 'unknown', status: 503 }, 'INVALID_REALTIME_RESPONSE'],
    ['null scope with unauthorized status', { scope: null, status: 401 }, 'INVALID_REALTIME_RESPONSE'],
    ['numeric scope with temporary status', { scope: 1, status: 503 }, 'INVALID_REALTIME_RESPONSE'],
    ['object scope with denied status', { scope: {}, status: 403 }, 'INVALID_REALTIME_RESPONSE'],
    ['unsupported operation status', { scope: 'operation', status: 429 }, 'REALTIME_UNAVAILABLE'],
    ['definitive business service failure', { scope: 'operation', status: 500 }, 'REALTIME_UNAVAILABLE'],
  ];
  for (const [name, payload, code] of cases) {
    await t.test(name, async () => {
      const transport = socketTransport({ deterministic: true });
      const socket = transport.io();
      await tick();
      socket.receive('joined_restaurant');
      const original = transport.api.getSession();
      socket.receive('join_error', payload);
      assert.equal(socket.connected, false);
      assert.equal(transport.api.getSession(), original);
      assert.equal(transport.errors.at(-1)?.code, code);
      assert.deepEqual(transport.retryDelays(), []);
      transport.advance(30_000);
      await tick();
      assert.equal(socket.handshakes.length, 1);
      assert.deepEqual(socket.commands, []);
      socket.disconnect();
    });
  }
});

test('malformed display information cannot supply protocol status or change an explicit disposition', async t => {
  for (const [name, fields] of [
    ['missing display fields', {}],
    ['wrong display types', { code: 503, message: { text: 'invalid' } }],
    ['empty display fields', { code: '', message: '' }],
  ]) {
    await t.test(name, async () => {
      for (const event of ['connect_error', 'join_error']) {
        const transport = socketTransport({ deterministic: true });
        const socket = transport.io();
        await tick();
        socket.receive('joined_restaurant');
        const original = transport.api.getSession();
        const detail = { status: 403, scope: 'operation', ...fields };
        socket.receive(event, event === 'connect_error' ? handshakeFailure(detail) : detail);
        const error = transport.errors.at(-1);
        assert.equal(socket.connected, event === 'join_error');
        assert.equal(error.status, 403);
        assert.equal(error.code, 'REALTIME_UNAVAILABLE');
        assert.equal(error.message, event === 'join_error' ? 'Realtime action was denied.' : 'Socket handshake rejected');
        assert.equal(transport.api.getSession(), original);
        assert.deepEqual(transport.retryDelays(), []);
        socket.disconnect();
      }
    });
  }
});

test('valid temporary protocol replies and absent handshake data re-verify without replay', async t => {
  for (const [event, status, scope] of [
    ['connect_error', undefined, undefined],
    ['connect_error', 502, undefined],
    ['connect_error', 503, undefined],
    ['connect_error', 504, undefined],
    ['join_error', 502, 'delivery'],
    ['join_error', 503, undefined],
    ['join_error', 504, 'room'],
  ]) {
    await t.test([event, status ?? 'network', scope ?? 'without scope'].join(' '), async () => {
      const transport = socketTransport({ deterministic: true });
      const socket = transport.io();
      await tick();
      socket.receive('joined_restaurant');
      const original = transport.api.getSession();
      const detail = status === undefined ? undefined : { ok: false, status, scope };
      socket.receive(event, event === 'connect_error' ? handshakeFailure(detail) : detail);
      assert.equal(socket.connected, false);
      assert.equal(transport.api.getSession(), original);
      assert.deepEqual(transport.retryDelays(), [2000]);
      transport.advance(2000);
      await tick();
      assert.equal(socket.handshakes.length, 2);
      assert.equal(socket.handshakes[1].binding, original.binding);
      assert.deepEqual(socket.commands, []);
      socket.disconnect();
    });
  }
});

