'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { createServer } = require('node:http');
const { once } = require('node:events');
const vm = require('node:vm');
const test = require('node:test');
const { setTimeout: sleep } = require('node:timers/promises');

const root = path.resolve(__dirname, '../../..');
const frontend = createRequire(path.join(root, 'frontend/package.json'));
const backend = createRequire(path.join(root, 'backend/package.json'));
backend('./test/network-guard.cjs');
const { Server } = backend('socket.io');
const client = frontend('socket.io-client');
const ts = frontend('typescript');
const filename = path.join(root, 'frontend/src/utils/secureSocket.ts');
const compiled = ts.transpileModule(readFileSync(filename,'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS,target: ts.ScriptTarget.ES2022 },
}).outputText;

test('real SDK drops heartbeat-expired mutations and rejoins on one new connection', { timeout: 18000 }, async () => {
  const http = createServer();
  const server = new Server(http);
  http.listen(0,'127.0.0.1');
  await once(http,'listening');
  const origin = 'http://127.0.0.1:'+http.address().port;
  const session = {
    binding: 'b'.repeat(64),csrfToken:'c'.repeat(64),
    principal:{application:'staff-dashboard',kind:'staff',userId:'synthetic',restaurantId:'synthetic-tenant',staffId:'synthetic-staff',expiresAt:Date.now()+60000},
  };
  const selector = {client:'staff-dashboard',binding:session.binding};
  const errors = [];
  const received = [];
  let accepted = 0;
  let joins = 0;
  let refreshes = 0;
  class ApiError extends Error { constructor(status,code,message){ super(message); this.status=status; this.code=code; } }
  const imports = {
    'socket.io-client':client,'../config':{SOCKET_URL:origin},
    './apiFetch':{ ApiError,getSession:()=>session,refreshSession:async()=>{refreshes++;return session;},
      reportError:error=>errors.push(error),sessionSelector:()=>selector,subscribeSession:()=>()=>{},clearSession:()=>assert.fail('unexpected session loss') },
  };
  const exports = {};
  const online = new Set();
  vm.runInNewContext(compiled,{exports,require:id=>imports[id],queueMicrotask,setTimeout,clearTimeout,
    window:{addEventListener:(_name,fn)=>online.add(fn),removeEventListener:(_name,fn)=>online.delete(fn)}});
  server.use((socket,next)=>{
    assert.deepEqual(socket.handshake.auth,{...selector,csrfToken:session.csrfToken});
    next();
  });
  server.on('connection',socket=>{
    accepted++;
    socket.on('join_restaurant',async body=>{
      assert.deepEqual(body,{restaurantId:session.principal.restaurantId});
      await socket.join('synthetic-local-room');
      joins++;
      socket.emit('joined_restaurant',{restaurantId:session.principal.restaurantId});
    });
    socket.on('waiter_call',body=>received.push(body));
    socket.on('item_ready',body=>received.push(body));
  });
  const socket=exports.io();
  socket.on('connect',()=>socket.emit('join_restaurant',{restaurantId:session.principal.restaurantId}));
  try {
    await once(socket,'joined_restaurant');
    assert.equal(joins,1);
    assert.equal(refreshes,1);
    assert.equal(socket.io.reconnection(),false);
    const engine=socket.io.engine;
    assert.ok(Number.isFinite(engine._pingTimeoutTime));
    engine._pingTimeoutTime=Date.now()-1;
    assert.equal(socket.connected,true);
    const recovered=once(socket,'joined_restaurant');
    assert.equal(exports.sendCommand(socket,'waiter_call',{marker:'expired'}),false);
    socket.emit('item_ready',{marker:'direct app emit'});
    assert.equal(socket.sendBuffer.length,0);
    assert.deepEqual(received,[]);
    await sleep(25);
    for (const listener of online) { listener(); listener(); listener(); }
    assert.equal(exports.sendCommand(socket,'waiter_call',{marker:'while down'}),false);
    await recovered;
    assert.equal(joins,2);
    assert.equal(accepted,2);
    assert.equal(refreshes,2);
    assert.equal(socket.sendBuffer.length,0);
    assert.deepEqual(received,[]);
    assert.equal(exports.sendCommand(socket,'waiter_call',{marker:'fresh manual command'}),true);
    const deadline=Date.now()+1000;
    while (received.length<1 && Date.now()<deadline) await sleep(10);
    assert.deepEqual(received,[{marker:'fresh manual command'}]);
    assert.ok(errors.some(error=>error.code==='CONNECTION_REQUIRED'));
  } finally {
    socket.disconnect();
    await new Promise(resolve=>server.close(resolve));
  }
});

