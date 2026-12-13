'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {createRequire}=require('node:module');
const {compileFunction}=require('node:vm');
const {randomBytes}=require('node:crypto');
const backend=path.resolve(__dirname,'../../../backend');
const root=path.resolve(backend,'..');
const envHost='127.0.0.1:28085';
const project='demo-reztro-f3-reacceptance-v1-expiry';
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,envHost);
function compile(source,file,dependencies=createRequire(file)) {
  compileFunction(source,['require','__dirname'],{filename:file})(dependencies,path.dirname(file));
}
function replace(source, old, value, occurrences=1) {
  assert.equal(source.split(old).length-1,occurrences,old);
  return source.replaceAll(old,value);
}
if (process.argv.length===2) {
  const file=path.join(backend,'scripts/run-emulator.cjs');
  const working=path.join(backend,'node_modules/.cache/reztro-4a-f3-independent-reacceptance-v1/firebase-work');
  fs.mkdirSync(working,{recursive:true});
  const replacement='node '+__filename.split(path.sep).join('/')+' --guarded';
  let source=fs.readFileSync(file,'utf8');
  source=replace(source,'Number(port) === 18085','Number(port) === 28085');
  source=replace(source,'websocketPort = 19150','websocketPort = 29150');
  source=replace(source,'port: 14400','port: 24400');
  source=replace(source,'port: 14500','port: 24500');
  source=replace(source,"'demo-reztro-test'",JSON.stringify(project),3);
  source=replace(source,"cwd: path.resolve(__dirname, '..')","cwd: "+JSON.stringify(working));
  source=replace(source,'node scripts/emulator-child.cjs --emulator',replacement);
  compile(source,file);
} else {
  assert.equal(process.argv[2],'--guarded');
  assert.equal(process.env.FIREBASE_PROJECT_ID,project);
  const local=createRequire(path.join(backend,'package.json'));
  local('./scripts/emulator-child.cjs').stripDemoCliConfig(process.env);
  local('./test/network-guard.cjs');
  Object.assign(process.env,{JWT_SECRET:randomBytes(32).toString('hex'),METADATA_SERVER_DETECTION:'none',ALLOWED_ORIGINS:'http://localhost:5173'});
  const {initializeDatabase,loadRuntimeConfig}=local('./config/runtime');
  const {createSecurity,digest}=local('./security');
  const {createApplication}=local('./server');
  const { io }=local('socket.io-client');
  require('node:test')('independent exact employee presence and authority deadline', {timeout:70000}, async t=>{
    const config=loadRuntimeConfig();
    const runtime=initializeDatabase(config);
    const {db}=runtime;
    const sockets=[];
    const secret=randomBytes(24).toString('hex');
    const tenant='f3-expiry-review';
    const hours=14400000;
    let time=Date.now();
    t.mock.method(Date,'now',()=>time);
    const sec=createSecurity({db,config});
    const app=createApplication({db,config});
    let other;
    const listen=async instance=>{
      await new Promise(resolve=>instance.httpServer.listen(0,'127.0.0.1',resolve));
      return 'http://127.0.0.1:'+instance.httpServer.address().port;
    };
    try {
      const base=await listen(app);
      const origin=config.origins[0];
      const headers={'Origin':origin,'Content-Type':'application/json'};
      const ownerDoc=db.collection('admins').doc();
      await ownerDoc.create({restaurantId:tenant,name:'F3 Synthetic Owner',restaurantTimezone:'UTC'});
      await sec.provision({restaurantId:tenant,adminId:ownerDoc.id,role:'owner',login:'owner-f3@example.invalid',password:secret,reason:'F3 controlled fixture'},null,true);
      const signIn=async (client,login)=>{
        const response=await fetch(base+'/api/auth/admin-login',{method:'POST',headers:{...headers,'X-Reztro-Client':client},
          body:JSON.stringify({login,password:secret,restaurantId:tenant})});
        assert.equal(response.status,200);
        return {client,cookie:response.headers.getSetCookie()[0].split(';')[0],data:await response.json()};
      };
      const get=async (address,resource,session)=>{
        const response=await fetch(address+resource,{headers:{...headers,'X-Reztro-Client':session.client,
          Cookie:session.cookie,'X-Reztro-Binding':session.data.binding}});
        return {status:response.status,body:await response.json()};
      };
      let owner=await signIn('admin','owner-f3@example.invalid');
      const actor=await sec.authenticate(owner.cookie.split('=')[1],false,'admin');
      time+=45000;
      const initial=time;
      const expiredAt=initial+hours;
      const cases=[];
      for(const [client,role] of [['staff-dashboard','waiter'],['kitchen','kitchen']]){
        const profile=db.collection('staff').doc();
        await profile.create({restaurantId:tenant,name:'F3 Synthetic Employee',employeeId:'Shared Historical Identifier',isActive:false});
        const login=role+'-f3@example.invalid';
        await sec.provision({restaurantId:tenant,staffId:profile.id,role,login,password:secret,reason:'F3 controlled fixture'},actor);
        const original=await signIn(client,login);
        const sessionRef=db.collection('authSessions').doc(digest(original.cookie.split('=')[1]));
        const persisted=(await sessionRef.get()).data();
        assert.equal(persisted.createdAt.toMillis(),initial);
        assert.equal(persisted.expiresAt.toMillis(),expiredAt);
        assert.equal(original.data.principal.staffId,profile.id);
        cases.push({client,login,original,sessionRef,staffId:profile.id});
      }
      time=expiredAt-60_000;
      owner=await signIn('admin','owner-f3@example.invalid');
      time=expiredAt-1;
      function open(session){
        const socket=io(base,{transports:['websocket'],forceNew:true,autoConnect:false,reconnection:false,
          extraHeaders:{Origin:origin,Cookie:session.cookie},auth:{client:session.client,binding:session.data.binding,csrfToken:session.data.csrfToken}});
        sockets.push(socket);
        return new Promise(resolve=>{
          socket.once('connect',()=>resolve({socket,status:200}));
          socket.once('connect_error',error=>resolve({socket,status:error.data?.status}));
          socket.connect();
        });
      }
      const join=connection=>connection.socket.timeout(6000).emitWithAck('join_restaurant',{restaurantId:tenant});
      for(const item of cases){
        item.connection=await open(item.original);
        assert.equal(item.connection.status,200);
        assert.equal((await join(item.connection)).ok,true);
      }
      const endpoint='/api/staff-presence/'+tenant;
      const before=await get(base,endpoint,owner);
      assert.equal(before.status,200);
      assert.equal(before.body.status,'verified');
      assert.equal(before.body.online.length,2);
      for(const item of cases){
        assert.deepEqual(before.body.online.find(row=>row.staffId===item.staffId),{staffId:item.staffId,applications:[item.client]});
      }
      time=expiredAt;
      await t.test('both applications leave verified presence at exactly four hours before socket closure',async()=>{
        assert.ok(cases.every(item=>item.connection.socket.connected));
        assert.deepEqual((await get(base,endpoint,owner)).body,{status:'verified',online:[]});
        for(const item of cases){
          assert.equal((await get(base,'/api/auth/session',item.original)).status,401);
          assert.equal((await join(item.connection)).status,401);
          assert.equal((await open(item.original)).status,401);
          assert.equal((await item.sessionRef.get()).data().expiresAt.toMillis(),expiredAt);
        }
      });
      await t.test('fresh authentication restores presence and split deployment mode stays unavailable',async()=>{
        for(const item of cases){
          const session=await signIn(item.client,item.login);
          assert.equal(session.data.principal.expiresAt,expiredAt+hours);
          const connection=await open(session);
          assert.equal(connection.status,200);
          assert.equal((await join(connection)).ok,true);
        }
        assert.equal((await get(base,endpoint,owner)).body.online.length,2);
        other=createApplication({db,config:{...config,presenceScope:'unavailable'}});
        const separate=await listen(other);
        assert.deepEqual(await get(separate,endpoint,owner),{status:200,body:{status:'unavailable',online:[]}});
      });
    } finally {
      for(const socket of sockets) socket.disconnect();
      if(other) await other.close();
      await app.close();
      await runtime.close();
    }
  });
}

