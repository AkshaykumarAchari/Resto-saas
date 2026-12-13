'use strict';

const { createCipheriv, createDecipheriv, createHmac, randomBytes } = require('node:crypto');
const { FieldPath, Filter, Timestamp } = require('firebase-admin/firestore');
const { fail, requireCapability, isIdentifier } = require('./security');
const { billStatuses, assignedOrderVisible } = require('./order-history');
const { kitchenDisplay } = require('./kitchen-preparation');

const BATCH = 72;
const PAGE = 15;
const BYTE_BUDGET = 1024 * 1024;
const CURSOR_TTL = 45 * 60 * 1000;
const MAX_CACHED_HISTORY = 8;
const MAX_CACHED_KEYS_BYTES = 768 * 1024;
const { FILTERS, HISTORY_INDEX_FIELD, INDEX_KEY, UNKNOWN, receivedKey, matchesHistory,
  historyMetadata, metadataMatches, historyIndexQuery, historyIndexControl } = require('./kitchen-history-index');
const { createHistoryAdmission } = require('./kitchen-history-admission');

function cursorError() {
  fail(400, 'INVALID_KITCHEN_CURSOR', 'Start again from the first Kitchen page');
}

function identityKey(id) {
  return typeof id === 'string' && id.length > 0 && Buffer.byteLength(id) <= 1500 && !/[\/]/.test(id);
}

function pageOptions(query, view) {
  const { cursor, filter } = query;
  if (Object.keys(query).some(key => key !== 'cursor' && (key !== 'filter' || view !== 'history')) ||
      (cursor !== undefined && (typeof cursor !== 'string' || !(view === 'history' ? /^k[12]\.[A-Za-z0-9_-]{40,11200}$/ : /^k1\.[A-Za-z0-9_-]{40,11200}$/).test(cursor))) ||
      (filter !== undefined && !FILTERS.includes(filter))) {
    cursorError();
  }
  return { cursor, filter: filter ?? view };
}

function readTimeMillis([seconds, nanos]) {
  return seconds * 1000 + Math.floor(nanos / 1e6);
}

function compareKeys(a, b) {
  return b[0] - a[0] || b[1] - a[1] || Buffer.compare(Buffer.from(a[2]), Buffer.from(b[2]));
}

function collectKey(keys, key) {
  keys.push(key);
  keys.sort(compareKeys);
  const count = keys.length;
  if (keys.length > PAGE) keys.pop();
  // Limit cursor size even for historical document keys near Firestore's limit.
  while (keys.length > 1 && Buffer.byteLength(JSON.stringify(keys)) > 3800) keys.pop();
  return keys.length < count;
}

function createKitchenReads({ db, security, resources, project, secret, now = Date.now }) {
  const sign = value => createHmac('sha256', secret).update('reztro:kitchen-read:v1\0' + value).digest();
  const cursorKey = sign('page-token-key');
  function encode(value) {
    const nonce = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', cursorKey, nonce);
    const data = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()]);
    return (value.epoch ? 'k2.' : 'k1.') + Buffer.concat([nonce, cipher.getAuthTag(), data]).toString('base64url');
  }
  function decode(cursor, tag) {
    let state;
    try {
      const packed = Buffer.from(cursor.slice(3), 'base64url');
      const cipher = createDecipheriv('aes-256-gcm', cursorKey, packed.subarray(0, 12));
      cipher.setAuthTag(packed.subarray(12, 28));
      state = JSON.parse(Buffer.concat([cipher.update(packed.subarray(28)), cipher.final()]).toString('utf8'));
    } catch { cursorError(); }
    if (!state || state.tag !== tag || !Array.isArray(state.at) || state.at.length !== 2 ||
        !state.at.every(Number.isInteger) || state.at[1] < 0 || state.at[1] >= 1e9 ||
        (state.after != null && !identityKey(state.after))) cursorError();
    if (cursor.startsWith('k2.')) {
      if (typeof state.epoch !== 'string' || !/^[a-f0-9-]{36}$/.test(state.epoch) ||
          !Array.isArray(state.indexAfter) || state.indexAfter.length !== 2 ||
          (typeof state.indexAfter[0] !== 'string' || !INDEX_KEY.test(state.indexAfter[0])) || !identityKey(state.indexAfter[1])) cursorError();
    } else if (state.epoch !== undefined) cursorError();
    if (readTimeMillis(state.at) + CURSOR_TTL <= now()) {
      fail(409, 'KITCHEN_CURSOR_EXPIRED', 'This Kitchen snapshot expired. Reload the first page');
    }
    return state;
  }

  async function authorized(actor, tenant, selected = [], signal) {
    return db.runTransaction(async tx => {
      signal?.throwIfAborted();
      const principal = await security.revalidate(tx, actor);
      signal?.throwIfAborted();
      resources.tenantClaims([{ restaurantId: tenant }], principal);
      if (principal.kind !== 'staff' || principal.application !== 'kitchen') fail(403, 'APPLICATION_FORBIDDEN', 'Sign in to Kitchen');
      requireCapability(principal, 'order.read');
      requireCapability(principal, 'kitchen.update');
      const scope = await resources.assignmentScope(principal, ref => tx.get(ref));
      signal?.throwIfAborted();
      if (scope && selected.length) {
        const orders = await tx.getAll(...selected.map(order => db.collection('orders').doc(order._id)));
        signal?.throwIfAborted();
        const rows = orders.map(order => order.data());
        const refs = [...new Set(rows.map(order => order?.sessionId).filter(isIdentifier))];
        const parents = refs.length ? await tx.getAll(...refs.map(id => db.collection('tableSessions').doc(id))) : [];
        const sittings = new Map(parents.map(parent => [parent.id, parent.data()]));
        if (rows.some(order => !order || !assignedOrderVisible(order, tenant, scope.ids, sittings.get(order.sessionId)))) {
          fail(409, 'KITCHEN_SCOPE_CHANGED', 'Kitchen access changed. Reload the first page');
        }
      }
      return { principal, scope, scopeTag: scope ? [...scope.ids].sort() : null };
    }, { readOnly: true });
  }

  // Optional per-instance acceleration, containing sort keys only. Signed
  // cursors carry the bounded compatibility scan when this cache is unavailable.
  const historyGenerations = new Map();
  const activeRequests = new Map();
  let concurrent = 0;

  const admitHistory = createHistoryAdmission();

  async function readPage(view, tenant, actor, query, { signal } = {}) {
    signal?.throwIfAborted();
    if (view === 'history') {
      const release = admitHistory(tenant, actor.sessionId);
      try { return await readSnapshot(view, tenant, actor, query, signal); }
      finally { release(); }
    }
    const key = actor.sessionId;
    const count = activeRequests.get(key) ?? 0;
    if (count >= 2 || concurrent >= 64) fail(429, 'KITCHEN_BUSY', 'Kitchen pages are busy. Try again shortly');
    activeRequests.set(key, count + 1);
    concurrent++;
    try { return await readSnapshot(view, tenant, actor, query, signal); }
    finally {
      concurrent--;
      const pending = activeRequests.get(key) - 1;
      if (pending) activeRequests.set(key, pending);
      else activeRequests.delete(key);
    }
  }

  async function readyEpoch(tx, tenant) {
    const control = (await tx.get(historyIndexControl(db, tenant))).data();
    return control?.tenant === tenant && control.phase === 'ready' && /^[a-f0-9-]{36}$/.test(control.epoch)
      ? control.epoch : null;
  }

  function indexChanged() {
    fail(409, 'KITCHEN_SCOPE_CHANGED', 'Kitchen History changed. Reload the first page');
  }

  function projectRow(doc, principal) {
    const data = doc.data();
    const receivedAt = data.receivedAt instanceof Timestamp ? data.receivedAt.toDate().toISOString() : data.receivedAt;
    return project({ ...data, _id: doc.id, receivedAt }, principal);
  }

  async function readIndexed({ tenant, principal, scope, filter, state, epoch, signal }) {
    const at = state.at ? new Timestamp(...state.at) : undefined;
    let query = historyIndexQuery(db, tenant, filter);
    if (state.indexAfter) query = query.startAfter(...state.indexAfter);
    const limit = scope ? BATCH : PAGE + 1;
    return db.runTransaction(async tx => {
      signal?.throwIfAborted();
      const batch = await tx.get(query.limit(limit));
      signal?.throwIfAborted();
      if (await readyEpoch(tx, tenant) !== epoch) indexChanged();
      signal?.throwIfAborted();
      const parents = new Map();
      if (scope) {
        const ids = [...new Set(batch.docs.map(doc => doc.get('sessionId')).filter(isIdentifier))];
        if (ids.length) {
          for (const doc of await tx.getAll(...ids.map(id => db.collection('tableSessions').doc(id)))) {
            parents.set(doc.id, doc.data());
          }
          signal?.throwIfAborted();
        }
      }
      const rows = [];
      let after = state.indexAfter;
      let segment = 'known';
      let bytes = 0;
      let stopped = false;
      for (const doc of batch.docs) {
        const order = doc.data();
        const metadata = order[HISTORY_INDEX_FIELD];
        const derived = historyMetadata(order);
        if (order.restaurantId !== tenant || !metadataMatches(metadata, derived) || !derived.views.includes(filter)) {
          fail(503, 'KITCHEN_HISTORY_UNAVAILABLE', 'Indexed History requires verification');
        }
        if (!scope || assignedOrderVisible(order, tenant, scope.ids, parents.get(order.sessionId))) {
          const item = projectRow(doc, principal);
          const itemSegment = metadata.sort === UNKNOWN ? 'unknown' : 'known';
          const size = Buffer.byteLength(JSON.stringify(item));
          if (rows.length && (rows.length >= PAGE || bytes + size > BYTE_BUDGET || itemSegment !== segment)) {
            stopped = true;
            break;
          }
          segment = itemSegment;
          rows.push(item);
          bytes += size;
        }
        after = [metadata.sort, doc.id];
      }
      const snapshot = at ?? batch.readTime;
      const time = [snapshot.seconds, snapshot.nanoseconds];
      return { rows, segment, time,
        next: stopped || (batch.size === limit && after) ? { tag: state.tag, at: time, epoch, indexAfter: after } : null,
        cost: { scanned: batch.size, documentReads: Math.max(1, batch.size), queries: 1, readinessReads: 3 } };
    }, { readOnly: true, ...(at && { readTime: at }) });
  }

  async function validateCompletedPage(actor, tenant, projected, scopeTag, principal, signal) {
    signal?.throwIfAborted();
    const checked = await authorized(actor, tenant, projected, signal);
    signal?.throwIfAborted();
    if (JSON.stringify(checked.scopeTag) !== JSON.stringify(scopeTag) || checked.principal.role !== principal.role) {
      fail(409, 'KITCHEN_SCOPE_CHANGED', 'Kitchen access changed. Reload the first page');
    }
  }

  async function readSnapshot(view, tenant, actor, query, signal) {
    const { cursor, filter } = pageOptions(query, view);
    const { principal, scope, scopeTag } = await authorized(actor, tenant, [], signal);
    signal?.throwIfAborted();
    const tag = sign(JSON.stringify([tenant, principal.application, principal.userId, principal.membershipId,
      principal.sessionId, principal.role, scopeTag, view, filter])).toString('base64url');
    const state = cursor ? decode(cursor, tag) : { tag, after: null, segment: 'known' };
    if (view === 'history' && (!cursor || state.epoch)) {
      const current = () => db.runTransaction(tx => readyEpoch(tx, tenant), { readOnly: true });
      const epoch = await current();
      if (state.epoch && state.epoch !== epoch) indexChanged();
      if (epoch) {
        let page;
        try {
          page = await readIndexed({ tenant, principal, scope, filter, state, epoch, signal });
        } catch (error) {
          // A missing production index can only change the path before a cursor exists.
          if (error.code !== 9) throw error;
          if (cursor) indexChanged();
        }
        if (page) {
          await validateCompletedPage(actor, tenant, page.rows, scopeTag, principal, signal);
          if (await current() !== epoch) indexChanged();
          signal?.throwIfAborted();
          return { ok: true, orders: page.rows, complete: page.next === null,
            snapshotAt: new Date(readTimeMillis(page.time)).toISOString(), segment: page.segment,
            nextCursor: page.next ? encode(page.next) : null, historySource: 'indexed',
            ...(!scope && { cost: page.cost }) };
        }
      }
    }
    const collection = db.collection('orders');
    let orders = collection.where('restaurantId', '==', tenant);
    if (view === 'active') {
      // Firestore returns one row when both OR branches match.
      orders = orders.where(Filter.or(Filter.where('status', 'in', billStatuses),
        Filter.where('preparationStatus', 'in', billStatuses)));
    }
    orders = orders.orderBy(FieldPath.documentId());
    let projected = [];
    let next = null;
    let outputSegment = state.segment;
    let scanned = 0;
    let reads = 0;
    let queries = 0;
    const savedTime = state.at ? new Timestamp(...state.at) : undefined;
    const historyKey = () => tag + ':' + state.at.join(':');
    function findCache() {
      const value = historyGenerations.get(historyKey());
      if (value && value.expires > now()) return value;
      historyGenerations.delete(historyKey());
      return null;
    }
    async function projectDocs(tx, ids) {
      if (!ids.length) return;
      signal?.throwIfAborted();
      const docs = await tx.getAll(...ids.map(id => collection.doc(id)));
      signal?.throwIfAborted();
      reads += docs.length;
      queries++;
      let bytes = 0;
      for (const doc of docs) {
        const item = projectRow(doc, principal);
        const size = Buffer.byteLength(JSON.stringify(item));
        if (projected.length && bytes + size > BYTE_BUDGET) break;
        projected.push(item);
        bytes += size;
      }
    }

    async function fromCache(tx, cache) {
      const { known, unknown } = cache;
      const start = state.cut ? known.findIndex(key => compareKeys(key, state.cut) > 0) : 0;
      const page = state.segment === 'unknown' || start < 0 ? [] : known.slice(start, start + PAGE);
      if (page.length) {
        await projectDocs(tx, page.map(key => key[2]));
        const end = start + projected.length;
        if (end < known.length) next = { tag, at: state.at, segment: 'known', cut: known[end - 1] };
        else if (unknown.length) next = { tag, at: state.at, segment: 'unknown' };
      } else {
        outputSegment = 'unknown';
        const offset = state.after ? unknown.findIndex(id => Buffer.compare(Buffer.from(id), Buffer.from(state.after)) > 0) : 0;
        if (offset < 0) return;
        await projectDocs(tx, unknown.slice(offset, offset + PAGE));
        if (offset + projected.length < unknown.length) {
          next = { tag, at: state.at, segment: 'unknown', after: projected.at(-1)._id };
        }
      }
    }
    const stream = view === 'active' || state.segment === 'unknown';
    const batchLimit = view === 'active' ? PAGE + 1 : BATCH;
    if (!stream) {
      orders = orders.select('receivedAt', 'status', 'financialStatus', 'paidAt', 'paymentId', 'preparationStatus',
        'orderType', 'restaurantId', 'sessionId', 'tableDocId', 'kitchen.clearedAt', 'kitchen.readyAt');
    }
    await db.runTransaction(async tx => {
      signal?.throwIfAborted();
      const cached = view === 'history' && state.at && findCache();
      if (cached?.complete) return fromCache(tx, cached);
      const batch = await tx.get((state.after ? orders.startAfter(state.after) : orders).limit(batchLimit));
      signal?.throwIfAborted();
      scanned = batch.size;
      reads += Math.max(1, scanned);
      queries++;
      if (!state.at) state.at = [batch.readTime.seconds, batch.readTime.nanoseconds];
      const scopedSittings = new Map();
      if (scope) {
        const parents = [...new Set(batch.docs.map(row => row.data().sessionId).filter(isIdentifier))];
        if (parents.length) {
          const docs = await tx.getAll(...parents.map(id => db.collection('tableSessions').doc(id)));
          signal?.throwIfAborted();
          reads += docs.length;
          queries++;
          for (const doc of docs) scopedSittings.set(doc.id, doc.data());
        }
      }
      const mayRead = row => !scope || assignedOrderVisible(row, tenant, scope.ids, scopedSittings.get(row.sessionId));
      const asOrder = doc => {
        const data = doc.data();
        const receivedAt = data.receivedAt instanceof Timestamp ? data.receivedAt.toDate().toISOString() : data.receivedAt;
        return { ...data, _id: doc.id, receivedAt };
      };
      if (stream) {
        let after = state.after;
        let bytes = 0;
        let stopped = false;
        for (const doc of batch.docs) {
          const order = asOrder(doc);
          if (mayRead(order) && (view === 'active' ? kitchenDisplay(order).active :
            !receivedKey(doc.data().receivedAt, doc.id) && matchesHistory(order, filter))) {
            const item = project(order, principal);
            const size = Buffer.byteLength(JSON.stringify(item));
            if (projected.length >= PAGE || (projected.length && bytes + size > BYTE_BUDGET)) {
              stopped = true;
              break;
            }
            projected.push(item);
            bytes += size;
          }
          after = doc.id;
        }
        if (stopped || scanned === batchLimit) next = { ...state, after };
        return;
      }

      const keys = state.keys ?? [];
      let more = Boolean(state.more);
      let cache = !state.cut && findCache();
      if (!state.after && !state.cut && !cache) {
        if (historyGenerations.size >= MAX_CACHED_HISTORY) {
          historyGenerations.delete(historyGenerations.keys().next().value);
        }
        cache = { known: [], unknown: [], bytes: 0, after: null, expires: readTimeMillis(state.at) + CURSOR_TTL };
        historyGenerations.set(historyKey(), cache);
      }
      if (cache && cache.after !== (state.after ?? null)) cache = null;
      for (const doc of batch.docs) {
        const order = asOrder(doc);
        if (!mayRead(order) || !matchesHistory(order, filter)) continue;
        const key = receivedKey(doc.data().receivedAt, doc.id);
        if (cache) {
          cache.bytes += Buffer.byteLength(JSON.stringify(key ?? doc.id));
          if (cache.bytes > MAX_CACHED_KEYS_BYTES) {
            historyGenerations.delete(historyKey());
            cache = null;
          } else if (key) cache.known.push(key);
          else cache.unknown.push(doc.id);
        }
        if (key && (!state.cut || compareKeys(key, state.cut) > 0) && collectKey(keys, key)) more = true;
      }
      if (scanned === BATCH) {
        const after = batch.docs.at(-1).id;
        if (cache) cache.after = after;
        next = { ...state, after, keys, more };
        outputSegment = 'scanning';
        return;
      }
      if (cache) {
        cache.known.sort(compareKeys);
        cache.complete = true;
        return fromCache(tx, cache);
      }
      if (keys.length) {
        await projectDocs(tx, keys.map(key => key[2]));
        if (more || projected.length < keys.length) {
          next = { tag, at: state.at, after: null, segment: 'known', cut: keys[projected.length - 1] };
          return;
        }
      }
      // Missing fields cannot be queried with orderBy(receivedAt).
      next = { tag, at: state.at, after: null, segment: 'unknown' };
    }, { readOnly: true, ...(savedTime && { readTime: savedTime }) });
    // The historical data snapshot cannot preserve authority. Refuse the whole
    // result if the user, capability, or physical assignment changed mid-read.
    await validateCompletedPage(actor, tenant, projected, scopeTag, principal, signal);
    return { ok: true, orders: projected, complete: next === null, snapshotAt: new Date(readTimeMillis(state.at)).toISOString(),
      segment: view === 'active' ? 'active' : outputSegment, nextCursor: next ? encode(next) : null,
      ...(view === 'history' && { historySource: 'compatibility' }),
      ...(!scope && { cost: { scanned, documentReads: reads, queries } }) };
  }

  return { readPage };
}

module.exports = { createKitchenReads, pageOptions, receivedKey, compareKeys };
