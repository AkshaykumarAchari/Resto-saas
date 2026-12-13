'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createOrdering } = require('../ordering');
const { createPayments } = require('../payments');
const { digest } = require('../security');
const clone = value => structuredClone(value);
const hash = value => digest(JSON.stringify(value));
// Disposable in-memory service double. Stages writes, enforces read-before-write,
// and discards staged writes on errors. Does not model Firestore concurrency.
function memory(seed) {
  const rows = new Map(Object.entries(clone(seed))); let next = 0; let failCreateKey;
  const snapshot = ref => ({ id: ref.id, ref, exists: rows.has(ref.key), data: () => clone(rows.get(ref.key)) });
  const db = { collection(name) {
    const ref = id => { id ??= 'new-' + ++next; assert.equal(typeof id, 'string'); return { id, key: name + '/' + id,
      get: async () => snapshot(ref(id)), create: async data => { if (rows.has(name+'/'+id)) throw Object.assign(new Error('exists'), {code:6}); rows.set(name+'/'+id, clone(data)); } }; };
    const query = (filters = [], maximum = Infinity) => ({ where: (field, op, value) => query([...filters,[field,op,value]], maximum), limit: n => query(filters,n), get: async () => ({ docs: [...rows].filter(([k,v]) => k.startsWith(name+'/') && filters.every(([f,o,x]) => o==='=='?v[f]===x:v[f]<=x)).sort((a,b)=>(a[1].dueAt??0)-(b[1].dueAt??0)).slice(0,maximum).map(([k])=>snapshot(ref(k.slice(name.length+1)))) }) });
    return { doc: ref, ...query() };
  }, async runTransaction(fn) {
    const writes = []; const read = async ref => { assert.equal(writes.length,0,'Firestore requires reads before writes'); return snapshot(ref); };
    const tx = { get: read, update: (ref,data) => writes.push([ref, data, 'update']), create: (ref,data)=>{ if(ref.key===failCreateKey) { failCreateKey=undefined; throw new Error('synthetic transactional create failure'); } writes.push([ref,data,'create']); } };
    const result = await fn(tx);
    for(const [ref,data,op] of writes) { assert.equal(rows.has(ref.key),op==='update'); rows.set(ref.key,clone(op==='update'?{...rows.get(ref.key),...data}:data)); }
    return result;
  } };
  return {db, get:k=>clone(rows.get(k)), set:(k,v)=>rows.set(k,clone(v)), del:k=>rows.delete(k), failNextCreate:k=>{ failCreateKey=k; }};
}
const actor = {kind:'guest',userId:'guest',restaurantId:'r',tableSessionId:'s',capabilities:['order.create']};
const clock = Date.parse('2026-01-01T00:00:00Z');
const timestamp = new Date(clock).toISOString();
function orderFixture() {
  const session = {restaurantId:'r',tableDocId:'t',tableName:'Current',status:'active'};
  const m = memory({'tableSessions/s':session,'tables/t':{restaurantId:'r',tableName:'Current'}});
  const body = {commandId:'first',restaurantId:'r',sessionId:'s',tableNumber:'Current',items:[{id:'tea',quantity:1}]};
  m.set('menuItems/tea',{restaurantId:'r',name:'Tea',price:10,inStock:true});
  const ordering = createOrdering({db:m.db,sessions:{activeInTransaction: async tx => ({doc:{id:'s',ref:m.db.collection('tableSessions').doc('s')},tableDoc:{id:'t'},table:{tableName:'Current'},session:(await tx.get(m.db.collection('tableSessions').doc('s'))).data()}), requireOrderCapacity: async()=>{}},security:{revalidate:async()=>actor},resources:{serviceScope:async()=>{}},now:()=>clock});
  return {...m,ordering,body};
}
function paymentFixture() {
  const id='sitting-'+hash(['r','s']); const result={ok:true,paymentId:id,sessionId:'s',tableNumber:'Current',orderNumber:'Ord-1',orderIds:['o'],method:'UPI',amount:16,paidAt:timestamp};
  const m=memory({'tableSessions/s':{restaurantId:'r',tableDocId:'t',tableName:'Current',status:'closed',paymentId:id,paidAt:timestamp},'tables/t':{restaurantId:'r'},'orders/o':{restaurantId:'r',sessionId:'s',financialStatus:'Paid',paymentId:id,preparationStatus:'New',orderNumber:'Ord-1'},['payments/'+id]:{...result,restaurantId:'r',amountMinor:1600,verification:'staff_verified_external_full_bill'},['paymentOutbox/'+id]:{restaurantId:'r',result,sent:false,attempts:0,dueAt:0,leaseUntil:0}});
  let time=clock; return {...m,id,result,advance:()=>time+=120000,payments:createPayments({db:m.db,now:()=>time})};
}
test('legitimate original order replay is preserved',async()=>{const f=orderFixture(),a=await f.ordering.create(f.body,actor); assert.equal((await f.ordering.create(f.body,actor)).id,a.id); const legacy={...a.order}; delete legacy.tableDocId; f.set('orders/'+a.id,legacy); assert.equal((await f.ordering.create(f.body,actor)).id,a.id);});
test('order acknowledgement requires the original command relationship',async()=>{const f=orderFixture(),a=await f.ordering.create(f.body,actor),b=await f.ordering.create({...f.body,commandId:'second',items:[{id:'tea',quantity:2}]},actor); const key='sessionCommands/'+a.order.commandReceiptId; f.set(key,{...f.get(key),orderId:b.id}); const before=f.get('orders/'+b.id); await assert.rejects(f.ordering.create(f.body,actor),{code:'ORDER_RECONCILIATION_REQUIRED'}); assert.deepEqual(f.get('orders/'+b.id),before);});
test('deferred order delivery requires original command relationship',async()=>{const f=orderFixture(),a=await f.ordering.create(f.body,actor); const k='sessionCommands/'+a.order.commandReceiptId; f.set(k,{...f.get(k),orderId:'different'}); let events=0; await f.ordering.dispatch(a.id,()=>events++); assert.equal(events,0); assert.equal(f.get('orderOutbox/'+a.id).sent,false);});
test('valid payment notification uses committed evidence and is idempotent',async()=>{const f=paymentFixture(); const events=[]; await f.payments.dispatch(f.id,(...args)=>events.push(args)); await f.payments.dispatch(f.id,(...args)=>events.push(args)); assert.equal(events.length,1); assert.equal(events[0][0].amount,16); assert.equal(f.get('notifications/'+f.id).title,'Payment received');});
test('inconsistent payment must not create or emit an affirmative notice',async()=>{const f=paymentFixture(),key='payments/'+f.id; f.set(key,{...f.get(key),amount:17}); const before=f.get(key); let events=0; await f.payments.dispatch(f.id,()=>events++); assert.equal(events,0); assert.equal(f.get('notifications/'+f.id),undefined); assert.deepEqual(f.get(key),before);});
test('different commands with identical contents remain distinct',async()=>{const f=orderFixture(),a=await f.ordering.create(f.body,actor),b=await f.ordering.create({...f.body,commandId:'second'},actor); assert.notEqual(a.id,b.id); const k='sessionCommands/'+a.order.commandReceiptId; f.set(k,{...f.get(k),orderId:b.id}); await assert.rejects(f.ordering.create(f.body,actor),{code:'ORDER_RECONCILIATION_REQUIRED'});});
for(const [label,changes] of [['missing backlink',{commandReceiptId:undefined}],['different actor',{createdBy:{kind:'guest',userId:'other'}}],['wrong parent',{tableDocId:'other'}]]) test('order replay rejects '+label,async()=>{const f=orderFixture(),a=await f.ordering.create(f.body,actor); f.set('orders/'+a.id,{...a.order,...changes}); await assert.rejects(f.ordering.create(f.body,actor),{code:'ORDER_RECONCILIATION_REQUIRED'});});
test('valid deferred order retries without new records',async()=>{const f=orderFixture(),a=await f.ordering.create(f.body,actor); const events=[]; await f.ordering.dispatch(a.id,e=>events.push(e)); await f.ordering.dispatch(a.id,e=>events.push(e)); assert.equal(events.length,1); assert.equal(events[0].id,a.id); assert.equal(f.get('orderOutbox/'+a.id).sent,true);});
for(const [label,mutate] of [['missing payment',f=>f.del('payments/'+f.id)],['missing order',f=>f.del('orders/o')],['inconsistent cached amount',f=>{const k='paymentOutbox/'+f.id,r=f.get(k);f.set(k,{...r,result:{...r.result,amount:19}})}],['inconsistent cached identity',f=>{const k='paymentOutbox/'+f.id,r=f.get(k);f.set(k,{...r,result:{...r.result,paymentId:'other'}})}],['unpaid order',f=>{const k='orders/o';f.set(k,{...f.get(k),financialStatus:'Unpaid'})}]]) test('payment worker withholds notice for '+label,async()=>{const f=paymentFixture();mutate(f);let events=0;await f.payments.dispatch(f.id,()=>events++);await f.payments.dispatch(f.id,()=>events++);assert.equal(events,0);assert.equal(f.get('notifications/'+f.id),undefined);assert.equal(f.get('paymentOutbox/'+f.id).reconciliationRequired,true);assert.equal(f.get('paymentOutbox/'+f.id).sent,false);});
test('payment retry preserves prior notification read and deletion history',async()=>{const f=paymentFixture();await assert.rejects(f.payments.dispatch(f.id,()=>{throw new Error('synthetic transport outage')}));const key='notifications/'+f.id;f.set(key,{...f.get(key),read:true,deletedAt:timestamp});const prior=f.get(key);f.advance();let events=[];await f.payments.dispatch(f.id,(...args)=>events.push(args));assert.equal(events.length,1);assert.equal(events[0][2],null);assert.deepEqual(f.get(key),prior);assert.equal(f.get('paymentOutbox/'+f.id).sent,true);});
test('held queue entries do not prevent a valid payment from draining',async()=>{const f=paymentFixture(); for(let i=0;i<30;i++)f.set('paymentOutbox/held-'+i,{restaurantId:'r',sent:false,reconciliationRequired:true,dueAt:Number.MAX_SAFE_INTEGER,attempts:0,leaseUntil:0});let events=[];await f.payments.drain((...args)=>events.push(args));assert.equal(events.length,1);assert.equal(events[0][0].paymentId,f.id);});

test('notification store failure leaves committed payment recoverable and worker retry creates exactly one notice', async () => {
  const f = paymentFixture(), paymentKey = 'payments/' + f.id, outboxKey = 'paymentOutbox/' + f.id;
  const noticeKey = 'notifications/' + f.id, paymentBefore = f.get(paymentKey), outboxBefore = f.get(outboxKey);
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
