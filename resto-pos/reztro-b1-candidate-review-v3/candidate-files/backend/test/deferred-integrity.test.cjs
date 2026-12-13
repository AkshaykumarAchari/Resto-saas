'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  createOrdering
} = require('../ordering');
const {
  createPayments
} = require('../payments');
const {
  digest
} = require('../security');
const clone = value => structuredClone(value);
const hash = value => digest(JSON.stringify(value));
// Disposable in-memory service double. Stages writes, enforces read-before-write,
// and discards staged writes on errors. Does not model Firestore concurrency.
function memory(seed) {
  const rows = new Map(Object.entries(clone(seed)));
  let next = 0;
  let failCreateKey;
  const snapshot = ref => ({
    id: ref.id,
    ref,
    exists: rows.has(ref.key),
    data: () => clone(rows.get(ref.key))
  });
  const db = {
    collection(name) {
      const ref = id => {
        id ??= 'new-' + ++next;
        assert.equal(typeof id, 'string');
        return {
          id,
          key: name + '/' + id,
          get: async () => snapshot(ref(id)),
          create: async data => {
            if (rows.has(name + '/' + id)) throw Object.assign(new Error('exists'), {
              code: 6
            });
            rows.set(name + '/' + id, clone(data));
          }
        };
      };
      const query = (filters = [], maximum = Infinity, after = '') => ({
        where: (field, op, value) => query([...filters, [field, op, value]], maximum, after),
        limit: n => query(filters, n, after),
        startAfter: doc => query(filters, maximum, doc.ref.key),
        get: async () => ({
          docs: [...rows].filter(([k, v]) => k.startsWith(name + '/') && k > after && filters.every(([f, op, x]) => op === '==' && v[f] === x)).sort(([a], [b]) => a < b ? -1 : 1).slice(0, maximum).map(([k]) => snapshot(ref(k.slice(name.length + 1))))
        })
      });
      return {
        doc: ref,
        ...query()
      };
    },
    async runTransaction(fn) {
      const writes = [];
      const read = async ref => {
        assert.equal(writes.length, 0, 'Firestore requires reads before writes');
        return typeof ref.get === 'function' && !ref.key ? ref.get() : snapshot(ref);
      };
      const tx = {
        get: read,
        update: (ref, data) => writes.push([ref, data, 'update']),
        create: (ref, data) => {
          if (ref.key === failCreateKey) {
            failCreateKey = undefined;
            throw new Error('synthetic transactional create failure');
          }
          writes.push([ref, data, 'create']);
        }
      };
      tx.set = (ref, data, options) => {
        assert.equal(options.merge, true);
        writes.push([ref, data, rows.has(ref.key) ? 'update' : 'create']);
      };
      const result = await fn(tx);
      for (const [ref, data, op] of writes) {
        assert.equal(rows.has(ref.key), op === 'update');
        rows.set(ref.key, clone(op === 'update' ? {
          ...rows.get(ref.key),
          ...data
        } : data));
      }
      return result;
    }
  };
  return {
    db,
    get: k => clone(rows.get(k)),
    set: (k, v) => rows.set(k, clone(v)),
    del: k => rows.delete(k),
    failNextCreate: k => {
      failCreateKey = k;
    }
  };
}
const actor = {
  kind: 'guest',
  userId: 'guest',
  restaurantId: 'r',
  tableSessionId: 's',
  capabilities: ['order.create']
};
const clock = Date.parse('2026-01-01T00:00:00Z');
const timestamp = new Date(clock).toISOString();
function orderFixture(principal = actor) {
  let authorized = true;
  const session = {
    restaurantId: 'r',
    tableDocId: 't',
    tableName: 'Current',
    status: 'active'
  };
  const m = memory({
    'tableSessions/s': session,
    'tables/t': {
      restaurantId: 'r',
      tableName: 'Current'
    }
  });
  const body = {
    commandId: 'first',
    restaurantId: 'r',
    sessionId: 's',
    tableNumber: 'Current',
    items: [{
      id: 'tea',
      quantity: 1
    }]
  };
  m.set('menuItems/tea', {
    restaurantId: 'r',
    name: 'Tea',
    price: 10,
    inStock: true
  });
  const ordering = createOrdering({
    db: m.db,
    sessions: {
      activeInTransaction: async tx => ({
        doc: {
          id: 's',
          ref: m.db.collection('tableSessions').doc('s')
        },
        tableDoc: {
          id: 't'
        },
        table: (await tx.get(m.db.collection('tables').doc('t'))).data(),
        session: (await tx.get(m.db.collection('tableSessions').doc('s'))).data()
      }),
      requireOrderCapacity: async () => {}
    },
    security: {
      revalidate: async () => principal
    },
    resources: {
      serviceScope: async () => { if (!authorized) require('../security').fail(403, 'FORBIDDEN', 'Access denied'); }
    },
    now: () => clock
  });
  return {
    ...m,
    ordering,
    body,
    revoke: () => { authorized = false; }
  };
}
function paymentFixture() {
  const id = 'sitting-' + hash(['r', 's']);
  const result = {
    ok: true,
    paymentId: id,
    sessionId: 's',
    tableNumber: 'Current',
    orderNumber: 'Ord-1',
    orderIds: ['o'],
    method: 'UPI',
    amount: 16,
    paidAt: timestamp
  };
  const m = memory({
    'tableSessions/s': {
      restaurantId: 'r',
      tableDocId: 't',
      tableName: 'Current',
      status: 'closed',
      paymentId: id,
      paidAt: timestamp
    },
    'tables/t': {
      restaurantId: 'r'
    },
    'orders/o': {
      restaurantId: 'r',
      sessionId: 's',
      financialStatus: 'Paid',
      paymentId: id,
      preparationStatus: 'New',
      orderNumber: 'Ord-1'
    },
    ['payments/' + id]: {
      ...result,
      restaurantId: 'r',
      amountMinor: 1600,
      verification: 'staff_verified_external_full_bill'
    },
    ['paymentOutbox/' + id]: {
      restaurantId: 'r',
      result,
      sent: false,
      attempts: 0,
      dueAt: 0,
      leaseUntil: 0
    }
  });
  let time = clock;
  return {
    ...m,
    id,
    result,
    advance: () => time += 120000,
    payments: createPayments({
      db: m.db,
      security: { revalidateGuestReceipt: async (_tx, p) => p, revalidate: async (_tx, p) => p },
      resources: { owned: async (name, key) => m.get(name + '/' + key), serviceScope: async () => {} },
      now: () => time
    })
  };
}
test('legitimate original order replay is preserved', async () => {
  const f = orderFixture(),
    a = await f.ordering.create(f.body, actor);
  assert.equal((await f.ordering.create(f.body, actor)).id, a.id);
  const legacy = {
    ...a.order
  };
  delete legacy.tableDocId;
  f.set('orders/' + a.id, legacy);
  assert.equal((await f.ordering.create(f.body, actor)).id, a.id);
});
test('order acknowledgement requires the original command relationship', async () => {
  const f = orderFixture(),
    a = await f.ordering.create(f.body, actor),
    b = await f.ordering.create({
      ...f.body,
      commandId: 'second',
      items: [{
        id: 'tea',
        quantity: 2
      }]
    }, actor);
  const key = 'sessionCommands/' + a.order.commandReceiptId;
  f.set(key, {
    ...f.get(key),
    orderId: b.id
  });
  const before = f.get('orders/' + b.id);
  await assert.rejects(f.ordering.create(f.body, actor), {
    code: 'ORDER_RECONCILIATION_REQUIRED'
  });
  assert.deepEqual(f.get('orders/' + b.id), before);
});
test('deferred order delivery requires original command relationship', async () => {
  const f = orderFixture(),
    a = await f.ordering.create(f.body, actor);
  const k = 'sessionCommands/' + a.order.commandReceiptId;
  f.set(k, {
    ...f.get(k),
    orderId: 'different'
  });
  let events = 0;
  await f.ordering.dispatch(a.id, () => events++);
  assert.equal(events, 0);
  assert.equal(f.get('orderOutbox/' + a.id).sent, false);
});
test('valid payment notification uses committed evidence and is idempotent', async () => {
  const f = paymentFixture();
  const events = [];
  await f.payments.dispatch(f.id, (...args) => events.push(args));
  await f.payments.dispatch(f.id, (...args) => events.push(args));
  assert.equal(events.length, 1);
  assert.equal(events[0][0].amount, 16);
  assert.equal(f.get('notifications/' + f.id).title, 'Payment received');
});
test('inconsistent payment must not create or emit an affirmative notice', async () => {
  const f = paymentFixture(),
    key = 'payments/' + f.id;
  f.set(key, {
    ...f.get(key),
    amount: 17
  });
  const before = f.get(key);
  let events = 0;
  await f.payments.dispatch(f.id, () => events++);
  assert.equal(events, 0);
  assert.equal(f.get('notifications/' + f.id), undefined);
  assert.deepEqual(f.get(key), before);
});
test('different commands with identical contents remain distinct', async () => {
  const f = orderFixture(),
    a = await f.ordering.create(f.body, actor),
    b = await f.ordering.create({
      ...f.body,
      commandId: 'second'
    }, actor);
  assert.notEqual(a.id, b.id);
  const k = 'sessionCommands/' + a.order.commandReceiptId;
  f.set(k, {
    ...f.get(k),
    orderId: b.id
  });
  await assert.rejects(f.ordering.create(f.body, actor), {
    code: 'ORDER_RECONCILIATION_REQUIRED'
  });
});
for (const [label, changes] of [['missing backlink', {
  commandReceiptId: undefined
}], ['different actor', {
  createdBy: {
    kind: 'guest',
    userId: 'other'
  }
}], ['wrong parent', {
  tableDocId: 'other'
}]]) test('order replay rejects ' + label, async () => {
  const f = orderFixture(),
    a = await f.ordering.create(f.body, actor);
  f.set('orders/' + a.id, {
    ...a.order,
    ...changes
  });
  await assert.rejects(f.ordering.create(f.body, actor), {
    code: 'ORDER_RECONCILIATION_REQUIRED'
  });
});
test('valid deferred order retries without new records', async () => {
  const f = orderFixture(),
    a = await f.ordering.create(f.body, actor);
  const events = [];
  await f.ordering.dispatch(a.id, e => events.push(e));
  await f.ordering.dispatch(a.id, e => events.push(e));
  assert.equal(events.length, 1);
  assert.equal(events[0].id, a.id);
  assert.equal(f.get('orderOutbox/' + a.id).sent, true);
});
for (const [label, mutate] of [['missing payment', f => f.del('payments/' + f.id)], ['missing order', f => f.del('orders/o')], ['inconsistent cached amount', f => {
  const k = 'paymentOutbox/' + f.id,
    r = f.get(k);
  f.set(k, {
    ...r,
    result: {
      ...r.result,
      amount: 19
    }
  });
}], ['inconsistent cached identity', f => {
  const k = 'paymentOutbox/' + f.id,
    r = f.get(k);
  f.set(k, {
    ...r,
    result: {
      ...r.result,
      paymentId: 'other'
    }
  });
}], ['unpaid order', f => {
  const k = 'orders/o';
  f.set(k, {
    ...f.get(k),
    financialStatus: 'Unpaid'
  });
}]]) test('payment worker withholds notice for ' + label, async () => {
  const f = paymentFixture();
  mutate(f);
  let events = 0;
  await f.payments.dispatch(f.id, () => events++);
  await f.payments.dispatch(f.id, () => events++);
  assert.equal(events, 0);
  assert.equal(f.get('notifications/' + f.id), undefined);
  assert.equal(f.get('paymentOutbox/' + f.id).reconciliationRequired, true);
  assert.equal(f.get('paymentOutbox/' + f.id).sent, false);
});
test('payment retry preserves prior notification read and deletion history', async () => {
  const f = paymentFixture();
  await assert.rejects(f.payments.dispatch(f.id, () => {
    throw new Error('synthetic transport outage');
  }));
  const key = 'notifications/' + f.id;
  f.set(key, {
    ...f.get(key),
    read: true,
    deletedAt: timestamp
  });
  const prior = f.get(key);
  f.advance();
  let events = [];
  await f.payments.dispatch(f.id, (...args) => events.push(args));
  assert.equal(events.length, 1);
  assert.equal(events[0][2], null);
  assert.deepEqual(f.get(key), prior);
  assert.equal(f.get('paymentOutbox/' + f.id).sent, true);
});
test('held queue entries do not prevent a valid payment from draining', async () => {
  const f = paymentFixture();
  for (let i = 0; i < 30; i++) f.set('paymentOutbox/held-' + i, {
    restaurantId: 'r',
    sent: false,
    reconciliationRequired: true,
    dueAt: Number.MAX_SAFE_INTEGER,
    attempts: 0,
    leaseUntil: 0
  });
  let events = [];
  await f.payments.drain((...args) => events.push(args));
  assert.equal(events.length, 1);
  assert.equal(events[0][0].paymentId, f.id);
});
test('notification store failure leaves committed payment recoverable and worker retry creates exactly one notice', async () => {
  const f = paymentFixture(),
    paymentKey = 'payments/' + f.id,
    outboxKey = 'paymentOutbox/' + f.id;
  const noticeKey = 'notifications/' + f.id,
    paymentBefore = f.get(paymentKey),
    outboxBefore = f.get(outboxKey);
  const events = [];
  f.failNextCreate(noticeKey);
  await assert.rejects(f.payments.dispatch(f.id, (...args) => events.push(args)), /synthetic transactional create failure/);
  assert.deepEqual(f.get(paymentKey), paymentBefore);
  assert.deepEqual(f.get(outboxKey), outboxBefore);
  assert.equal(f.get(noticeKey), undefined);
  assert.equal(events.length, 0);
  await f.payments.dispatch(f.id, (...args) => events.push(args));
  const notice = f.get(noticeKey);
  await f.payments.dispatch(f.id, (...args) => events.push(args));
  assert.equal(events.length, 1);
  assert.deepEqual(f.get(noticeKey), notice);
  assert.equal(f.get(outboxKey).sent, true);
  assert.deepEqual(f.get(paymentKey), paymentBefore);
});
test('historical order with missing command fields requires corroboration from its original creation audit', async () => {
  const f = orderFixture();
  const first = await f.ordering.create(f.body, actor);
  const key = 'orders/' + first.id;
  const {
    schemaVersion,
    createdBy,
    commandReceiptId,
    ...legacy
  } = first.order;
  f.set(key, legacy);
  assert.equal((await f.ordering.create(f.body, actor)).id, first.id);
  assert.equal(await f.ordering.dispatch(first.id, event => assert.equal(event.id, first.id)), true);
  for (const patch of [{
    schemaVersion
  }, {
    createdBy: null
  }, {
    commandReceiptId: ''
  }]) {
    f.set(key, {
      ...legacy,
      ...patch
    });
    await assert.rejects(f.ordering.create(f.body, actor), {
      code: 'ORDER_RECONCILIATION_REQUIRED'
    });
  }
  f.set(key, legacy);
  f.del('securityAudit/order-' + first.id);
  await assert.rejects(f.ordering.create(f.body, actor), {
    code: 'ORDER_RECONCILIATION_REQUIRED'
  });
  assert.deepEqual(f.get(key), legacy);
});
test('bounded queue reaches older pending documents without dueAt beyond a page of retained reviews', async () => {
  const f = paymentFixture();
  const key = 'paymentOutbox/' + f.id;
  const {
    dueAt,
    attempts,
    leaseUntil,
    ...historical
  } = f.get(key);
  f.set(key, historical);
  for (let i = 0; i < 55; ++i) {
    f.set('paymentOutbox/held-' + i, {
      sent: false,
      reconciliationRequired: true
    });
  }
  const delivered = [];
  const restarted = createPayments({
    db: f.db,
    now: () => clock
  });
  const publish = result => delivered.push(result.paymentId);
  await restarted.drain(publish);
  await restarted.drain(publish);
  await restarted.drain(publish);
  assert.deepEqual(delivered, [f.id]);
  assert.equal(f.get(key).attempts, 1);
  assert.equal(f.get(key).sent, true);
});
test('temporary failure leaves work retryable while the rest of a page advances', async () => {
  const f = memory({
    'jobs/a': {
      sent: false
    },
    'jobs/b': {
      sent: false
    }
  });
  let available = false;
  const sent = [];
  const drain = require('../outbox').createOutboxDrain(f.db, 'jobs', async id => {
    if (id === 'a' && !available) throw Error('temporary failure');
    sent.push(id);
    f.set('jobs/' + id, {
      sent: true
    });
  }, () => clock);
  await assert.rejects(drain(), /temporary failure/);
  assert.deepEqual(sent, ['b']);
  available = true;
  await drain();
  assert.deepEqual(sent, ['b', 'a']);
});
test('conflicting historical notification is retained unchanged for authorized review', async () => {
  const f = paymentFixture();
  const key = 'notifications/' + f.id;
  const prior = {
    type: 'cash_payment',
    title: 'Historical notice',
    read: true,
    restaurantId: 'r'
  };
  f.set(key, prior);
  await f.payments.dispatch(f.id, () => assert.fail('contradictory notice published'));
  const held = f.get('paymentOutbox/' + f.id);
  assert.equal(held.sent, false);
  assert.equal(held.reconciliationReason, 'payment_notification_inconsistent');
  assert.equal(f.get('paymentReviews/' + held.reviewId).sessionId, 's');
  assert.deepEqual(f.get(key), prior);
});
test('payment publication uses canonical labels and excludes extra private historical notification metadata', async () => {
  const f = paymentFixture(),
    key = 'paymentOutbox/' + f.id;
  const original = f.get(key);
  f.set(key, {
    ...original,
    result: {
      ...original.result,
      tableNumber: 'cached stale label',
      orderNumber: 'cached number'
    }
  });
  await assert.rejects(f.payments.dispatch(f.id, () => {
    throw Error('interrupted');
  }), /interrupted/);
  const noticeKey = 'notifications/' + f.id;
  const notice = f.get(noticeKey);
  assert.ok(notice.message.includes('Current'));
  const prior = {
    ...notice,
    read: true,
    meta: {
      ...notice.meta,
      private: 'fixture'
    }
  };
  f.set(noticeKey, prior);
  f.advance();
  const events = [];
  await f.payments.dispatch(f.id, (result, tenant, notice) => events.push({
    result,
    tenant,
    notice
  }));
  assert.equal(events.length, 1);
  assert.equal(events[0].result.orderNumber, 'Ord-1');
  assert.equal(events[0].notice.read, true);
  assert.deepEqual(events[0].notice.meta, notice.meta);
  assert.deepEqual(f.get(noticeKey), prior);
});
test('an expired payment worker cannot complete a replacement lease', async () => {
  const f = paymentFixture();
  const key = 'paymentOutbox/' + f.id;
  let release, entered;
  const started = new Promise(resolve => {
    entered = resolve;
  });
  const waiting = new Promise(resolve => {
    release = resolve;
  });
  const delayed = f.payments.dispatch(f.id, async () => {
    entered();
    await waiting;
  });
  await started;
  await f.payments.dispatch(f.id, () => assert.fail('live lease taken'));
  const first = f.get(key).lease;
  f.advance();
  const replacement = createPayments({
    db: f.db,
    now: () => clock + 120000
  });
  await assert.rejects(replacement.dispatch(f.id, () => {
    throw Error('replacement transport unavailable');
  }), /unavailable/);
  const later = f.get(key);
  assert.notEqual(later.lease, first);
  assert.equal(later.sent, false);
  release();
  await delayed;
  assert.deepEqual(f.get(key), later);
});
test('current-format order contents corroborate the saved intent without consulting catalog prices', async () => {
  const f = orderFixture();
  const original = await f.ordering.create(f.body, actor);
  f.set('menuItems/tea', {
    restaurantId: 'r',
    inStock: true,
    name: 'New display name',
    price: 999
  });
  assert.equal((await f.ordering.create(f.body, actor)).id, original.id);
  // A present malformed version cannot select the historical compatibility path.
  for (const schemaVersion of [null, '2', 0]) {
    f.set('orders/' + original.id, { ...original.order, schemaVersion });
    await assert.rejects(f.ordering.create(f.body, actor), { code: 'ORDER_RECONCILIATION_REQUIRED' });
  }
  f.set('orders/' + original.id, {
    ...original.order,
    items: [{
      ...original.order.items[0],
      quantity: 4
    }]
  });
  await assert.rejects(f.ordering.create(f.body, actor), {
    code: 'ORDER_RECONCILIATION_REQUIRED'
  });
  assert.equal(await f.ordering.dispatch(original.id, () => assert.fail('contradictory sale published')), false);
});

// V3: combine lifecycle transitions, not just isolated commands.
test('staff replay survives two table renames without authorizing a new stale-label command', async () => {
  const staff = { kind: 'staff', userId: 'waiter', restaurantId: 'r', capabilities: ['order.create'] };
  const f = orderFixture(staff);
  f.set('tableSessions/s', { ...f.get('tableSessions/s'), tableName: 'A' });
  f.set('tables/t', { ...f.get('tables/t'), tableName: 'B' });
  const intent = { ...f.body, tableNumber: 'B' };
  const original = await f.ordering.create(intent, staff);
  f.set('tables/t', { ...f.get('tables/t'), tableName: 'C' });
  const recovered = await f.ordering.create(intent, staff);
  assert.equal(recovered.id, original.id);
  assert.equal(recovered.replayed, true);
  assert.equal(f.get('orders/' + original.id).subtotalMinor, 1000);
  assert.equal(f.get('tableSessions/s').revision, 1);
  await assert.rejects(f.ordering.create({ ...intent, commandId: 'new' }, staff), { status: 403 });
  await assert.rejects(f.ordering.create({ ...intent, items: [{ id: 'tea', quantity: 2 }] }, staff), { code: 'COMMAND_CONFLICT' });
  f.revoke();
  await assert.rejects(f.ordering.create(intent, staff), { status: 403 });
  assert.equal(f.get('tableSessions/s').revision, 1);
});

const receiptGuest = { kind: 'guest', userId: 'guest', restaurantId: 'r', tableDocId: 't', tableSessionStatus: 'closed', capabilities: ['bill.read'] };
function secondPaidOrder(f, complete = true) {
  f.set('orders/o2', { ...f.get('orders/o'), orderNumber: 'Ord-2' });
  const header = f.get('payments/' + f.id);
  const result = { ...f.result, orderIds: ['o', 'o2'] };
  if (complete) f.set('payments/' + f.id, { ...header, orderIds: result.orderIds });
  f.set('paymentOutbox/' + f.id, { ...f.get('paymentOutbox/' + f.id), result });
  const cashier = { kind: 'staff', restaurantId: 'r', userId: 'cashier', capabilities: ['payment.settle'] };
  f.set('paymentCommands/' + hash(['r', 'cashier', 'settle']), { restaurantId: 'r', actorId: 'cashier', scope: { restaurantId: 'r', tableDocId: 't' }, result, fingerprint: hash([['o', 'o2'], 'UPI', 1600]) });
  return cashier;
}
test('two-order full bill agrees across guest, cashier and deferred notification', async () => {
  const f = paymentFixture(), cashier = secondPaidOrder(f);
  f.set('orders/adjustment', { restaurantId: 'r', sessionId: 's', tableDocId: 't', status: 'Redeemed', totalAmount: 0, items: [], discountApplied: 4, pointsRedeemed: 8, consumed: false });
  f.set('orders/foreign', { restaurantId: 'foreign', sessionId: 's', paymentId: f.id, financialStatus: 'Paid' });
  assert.deepEqual(await f.payments.recoverGuest(receiptGuest, 's'), { ok: true, receipt: { paidAt: timestamp } });
  assert.deepEqual((await f.payments.recover(cashier, 'settle')).orderIds, ['o', 'o2']);
  const events = []; await f.payments.dispatch(f.id, result => events.push(result));
  assert.equal(events.length, 1); assert.deepEqual(events[0].orderIds, ['o', 'o2']);
});
test('truncated historical full-bill header never affirms payment', async () => {
  const f = paymentFixture(), cashier = secondPaidOrder(f, false);
  const before = ['orders/o', 'orders/o2', 'payments/' + f.id].map(key => [key, f.get(key)]);
  assert.deepEqual(await f.payments.recoverGuest(receiptGuest, 's'), { ok: true, receipt: null });
  await assert.rejects(f.payments.recover(cashier, 'settle'), { code: 'PAYMENT_RECONCILIATION_REQUIRED' });
  let events = 0; await f.payments.dispatch(f.id, () => events++);
  assert.equal(events, 0); assert.equal(f.get('notifications/' + f.id), undefined);
  for (const [key, value] of before) assert.deepEqual(f.get(key), value);
});

test('recipient projection rechecks full membership even for previously stored payment notice', async () => {
  const { currentPaymentNotice, readSittingPaymentRows } = require('../payments');
  const f = paymentFixture(); secondPaidOrder(f);
  await f.payments.dispatch(f.id, () => {});
  const notice = f.get('notifications/' + f.id);
  const project = () => f.db.runTransaction(tx => currentPaymentNotice('r', f.id, notice,
    async (name, key) => (await tx.get(f.db.collection(name).doc(key))).data(),
    (tenant, sid) => readSittingPaymentRows(f.db, ref => tx.get(ref), tenant, sid)));
  assert.equal((await project()).id, f.id);
  f.set('payments/' + f.id, { ...f.get('payments/' + f.id), orderIds: ['o'] });
  assert.equal(await project(), null);
  assert.deepEqual(f.get('notifications/' + f.id), notice);
});
