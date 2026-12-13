'use strict';

module.exports = async function reviewCommandConflict({ step, until, assert, base, browserCall, ownerPage, db, pages, path, screenshotDir, onboardingTenant }) {
  const kitchen=pages['f1-kitchen'];
  const roster='/api/staff-presence/'+onboardingTenant;
  const before=await browserCall(kitchen,'GET','/api/auth/session');
  assert.equal(before.status,200);
  const staffId=before.data.principal.staffId;
  const both=['staff-dashboard','kitchen'];
  const staffOnly=['staff-dashboard'];
  let active=null;
  let opened=0;
  let currentAuthority=0;
  let freshSync=-1;
  let clientDisconnects=0;
  let serverDisconnects=0;
  const conflicts=[];
  const identity=({data})=>({ binding:data.binding,userId:data.principal.userId,staffId:data.principal.staffId,
    tenant:data.principal.restaurantId,application:data.principal.application,expiresAt:data.principal.expiresAt });
  kitchen.on('request',request=>{
    if (request.method()==='GET' && new URL(request.url()).pathname.startsWith('/api/orders/history/') && currentAuthority===opened) freshSync=opened;
  });
  await kitchen.routeWebSocket(/\/socket\.io\//,ws=>{
    assert.equal(new URL(ws.url()).host,new URL(base).host);
    const generation=++opened;
    const upstream=ws.connectToServer();
    active={ upstream,ws };
    ws.onMessage(packet=>{
      if (String(packet)==='41') clientDisconnects++;
      upstream.send(packet);
    });
    upstream.onMessage(packet=>{
      const value=String(packet);
      if (value==='41') serverDisconnects++;
      if (value.startsWith('42["joined_restaurant",')) currentAuthority=generation;
      if (value.startsWith('42["join_error",')) {
        const reason=JSON.parse(value.slice(2))[1];
        if (reason.status===409) conflicts.push({code:reason.code,status:reason.status});
      }
      ws.send(packet);
    });
  });

  async function adminPresence() {
    const result=await browserCall(ownerPage,'GET',roster);
    assert.equal(result.status,200);
    if (result.data.status==='reconnecting') return null;
    assert.equal(result.data.status,'verified');
    return result.data.online.find(row=>row.staffId===staffId)?.applications || [];
  }

  await step('Independent F3 resumed Kitchen join starts an authoritative orders request',async()=>{
    await kitchen.reload();
    await kitchen.getByRole('button',{name:'Open staff profile'}).waitFor();
    await until(()=>opened===1 && freshSync===1,'authorized join and orders snapshot after fixture reload');
    await until(async()=>JSON.stringify(await adminPresence())===JSON.stringify(both),'combined presence after fixture reload',55000);
    active.ws.close();
    await until(()=>opened===2 && freshSync===2,'ordinary network reconnect followed by authorized join and orders snapshot',20000);
    await until(async()=>JSON.stringify(await adminPresence())===JSON.stringify(both),'combined presence after autonomous reconnect');
    const after=await browserCall(kitchen,'GET','/api/auth/session');
    assert.equal(after.status,200);
    assert.deepEqual(identity(after),identity(before));
    console.log('Independent orders synchronization: a protected orders snapshot request followed the recovered room acknowledgement on the second Kitchen connection.');
  });

  await step('Independent F3 an authorized preparation conflict preserves the established Kitchen connection',async()=>{
    const order=db.collection('orders').doc();
    const original={
      restaurantId:onboardingTenant,orderType:'online',status:'New',orderNumber:'F3-409-SYNTHETIC',
      items:[{name:'Synthetic conflict meal',quantity:1}],receivedAt:new Date().toISOString(),
    };
    await order.create(original);
    const originalConnections=opened;
    const clientBefore=clientDisconnects;
    const serverBefore=serverDisconnects;
    active.upstream.send('42'+JSON.stringify(['item_ready',{orderId:order.id,itemName:'Synthetic conflict meal'}]));
    await until(()=>conflicts.length===1,'real business conflict from authorized kitchen command');
    assert.deepEqual(conflicts,[{code:'INVALID_PREPARATION_TRANSITION',status:409}]);
    assert.deepEqual((await order.get()).data(),original);
    await new Promise(resolve=>setTimeout(resolve,3000));
    const authorized=await browserCall(kitchen,'GET','/api/auth/session');
    assert.equal(authorized.status,200);
    assert.deepEqual(identity(authorized),identity(before));
    assert.equal(serverDisconnects,serverBefore,'server did not disconnect an authorized socket on command denial');
    const clientClosed=clientDisconnects>clientBefore;
    if (clientClosed) {
      await until(async()=>JSON.stringify(await adminPresence())===JSON.stringify(staffOnly),'client-only closure removes Kitchen presence');
      await ownerPage.locator('.sidebar-nav button').filter({hasText:'Staff Mng'}).click();
      await ownerPage.bringToFront();
      await ownerPage.getByRole('row').filter({hasText:'Pramila'}).getByText('Online — Staff',{exact:true}).waitFor({timeout:20000});
      await ownerPage.screenshot({path:path.join(screenshotDir,'authorized-command-conflict-kitchen-offline.png'),animations:'disabled'});
      console.log('Independent product finding: valid same-tenant Kitchen session returned HTTP 200 after a denied legacy preparation operation. Real server returned INVALID_PREPARATION_TRANSITION 409 without disconnecting. Browser sent its own Socket.IO disconnect, only Staff remained online and no retry occurred. The synthetic order was unmodified.');
    }
    assert.equal(opened,originalConnections);
    assert.equal(clientDisconnects,clientBefore,'a definitive business refusal must leave the authorized Kitchen socket and its presence intact');
    assert.deepEqual(await adminPresence(),both);
  });
};

