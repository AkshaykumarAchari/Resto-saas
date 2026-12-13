'use strict';
module.exports=async function review({ step, until, assert, base, browserCall, ownerPage, db, digest, pages, path, screenshotDir, onboardingTenant }) {
  const staff=pages['f1-staff-dashboard'];
  const kitchen=pages['f1-kitchen'];
  const route='/api/staff-presence/'+onboardingTenant;
  const staffRoute='/api/staff/'+onboardingTenant;
  const principal=(await browserCall(kitchen,'GET','/api/auth/session')).data.principal;
  const profile=db.collection('staff').doc(principal.staffId);
  const legacy=(await profile.get()).data();
  const activeId=legacy.employeeAlias;
  const decoy=db.collection('staff').doc();
  const row=ownerPage.getByRole('row').filter({hasText:activeId});
  const legacyRow=ownerPage.getByRole('row').filter({hasText:'F3 Same Legacy Identifier'});
  const appReachable=async (page, label)=>assert.equal((await browserCall(page,'GET','/api/auth/session')).status,200,label);
  const status=async (label,timeout=27000)=>{
    await ownerPage.bringToFront();
    await row.getByText(label,{exact:true}).waitFor({timeout});
  };
  const screenshot=name=>ownerPage.screenshot({path:path.join(screenshotDir,name),animations:'disabled'});

  await step('Independent F3 canonical document ID wins over duplicate historical identifier and embedded id',async()=>{
    await profile.update({id:'STALE-EMBEDDED-ID',isActive:false});
    await decoy.create({restaurantId:onboardingTenant,name:'F3 Same Legacy Identifier',employeeId:legacy.employeeId,id:principal.staffId,isActive:true});
    await ownerPage.locator('.sidebar-nav button').filter({hasText:'Staff Mng'}).click();
    await status('Online — Staff & Kitchen',55000);
    const response=await browserCall(ownerPage,'GET',staffRoute);
    assert.equal(response.status,200);
    assert.equal(response.data.staff.find(entry=>entry.employeeAlias===activeId).id,principal.staffId);
    assert.equal(response.data.staff.find(entry=>entry.name==='F3 Same Legacy Identifier').id,decoy.id);
    const online=await browserCall(ownerPage,'GET',route);
    assert.equal(online.status,200);
    assert.deepEqual(online.data,{status:'verified',online:[{staffId:principal.staffId,applications:['staff-dashboard','kitchen']}]});
    await legacyRow.getByText('Offline',{exact:true}).waitFor();
    assert.equal((await profile.get()).data().id,'STALE-EMBEDDED-ID');
    await screenshot('canonical-mapping.png');
  });

  await step('Independent F3 discarded delayed presence reply cannot overwrite a newer verified state',async()=>{
    let captures=0, finished;
    const captured=new Promise(resolve=>{ finished=resolve; });
    let release;
    const deferred=new Promise(resolve=>{ release=resolve; });
    let completed;
    const offered=new Promise(resolve=>{ completed=resolve; });
    const pattern='**'+route;
    const pausePrevious=async intercepted=>{
      if (++captures>1) return intercepted.continue();
      finished();
      await deferred;
      try { await intercepted.fulfill({json:{status:'verified',online:[]}}); }
      catch (error) { assert.match(error.message,/aborted|closed|Invalid InterceptionId|handled|failed/i); }
      finally { completed(); }
    };
    await ownerPage.route(pattern,pausePrevious);
    try {
      await Promise.race([captured, new Promise((_,reject)=>setTimeout(()=>reject(new Error('No guarded presence request observed')),16000).unref())]);
      await ownerPage.evaluate(()=>window.dispatchEvent(new Event('offline')));
      await status('Presence unavailable');
      await ownerPage.evaluate(()=>window.dispatchEvent(new Event('online')));
      await status('Online — Staff & Kitchen');
      assert.ok(captures>=2);
      release();
      await offered;
      await status('Online — Staff & Kitchen');
      assert.equal(await row.getByText('Offline',{exact:true}).count(),0);
      await screenshot('stale-response-discarded.png');
    } finally {
      release();
      await ownerPage.unroute(pattern,pausePrevious);
    }
  });

  await step('Independent F3 employee presence recovers after one real transient socket authority failure',async()=>{
    await staff.context().close();
    delete pages['f1-staff-dashboard'];
    await status('Online — Kitchen');
    const cookie=(await kitchen.context().cookies()).find(value=>value.name==='reztro_kitchen');
    assert.ok(cookie);
    const sessionPath='authSessions/'+digest(cookie.value);
    const ref=db.collection('authSessions').doc(digest(cookie.value));
    const prototype=Object.getPrototypeOf(ref);
    const read=prototype.get;
    let first=true, trip=false, faults=0, opened=0;
    const statuses=[];
    prototype.get=async function(...args){
      if (trip && this.path===sessionPath && /security-realtime\.js:/.test(new Error().stack)) {
        trip=false;
        faults++;
        throw new Error('Disposable one-shot Firestore authority read failure');
      }
      return read.apply(this,args);
    };
    await kitchen.routeWebSocket(/\/socket\.io\//,ws=>{
      assert.equal(new URL(ws.url()).host,new URL(base).host);
      opened++;
      if (first) { first=false; trip=true; }
      const upstream=ws.connectToServer();
      upstream.onMessage(message=>{
        const packet=String(message);
        if (packet.startsWith('44')) {
          const data=JSON.parse(packet.slice(2)).data;
          statuses.push({status:data.status,code:data.code});
        }
        ws.send(message);
      });
    });
    try {
      await kitchen.reload();
      await kitchen.getByRole('button',{name:'Open staff profile'}).waitFor();
      await until(()=>statuses.length===1,'real socket returned a structured authority response');
      assert.deepEqual(statuses,[{status:503,code:'SERVICE_UNAVAILABLE'}]);
      assert.equal(faults,1);
      await status('Offline');
      await appReachable(kitchen,'Kitchen HTTP auth is still current');
      const accounts=await browserCall(ownerPage,'GET','/api/access/employees');
      assert.equal(accounts.status,200);
      assert.equal(accounts.data.employees.find(entry=>entry.id===principal.staffId).account.active,true);
      assert.equal((await browserCall(kitchen,'GET','/api/auth/session')).data.principal.expiresAt,principal.expiresAt);
      await screenshot('offline-with-current-kitchen-session.png');
      console.log('F3 transient authority case: server socket returned 503, the next authorized Kitchen HTTP session read returned 200, and the same verified account remained active while Staff Directory was Offline.');
      let recovered=true;
      try { await status('Online — Kitchen',26000); }
      catch (error) { if (error.name!=='TimeoutError') throw error; recovered=false; }
      if (!recovered) {
        const before=opened;
        assert.equal(before,1,'no WebSocket retry occurred during the recovery window');
        await kitchen.reload();
        await kitchen.getByRole('button',{name:'Open staff profile'}).waitFor();
        await status('Online — Kitchen');
        assert.equal((await browserCall(kitchen,'GET','/api/auth/session')).data.principal.expiresAt,principal.expiresAt);
        await screenshot('presence-restored-after-kitchen-reload.png');
        console.log('F3 recovery evidence: no WebSocket retry during 26 seconds after the one-shot fault, then a reload restored Kitchen presence with the same employee session deadline.');
      }
      assert.equal(recovered,true,'Kitchen must recover live presence after a transient 503 without a manual reload');
    } finally {
      prototype.get=read;
    }
  });
};

