const {test}=require('node:test'),assert=require('node:assert/strict');
const {IDBFactory,IDBDatabase}=require('fake-indexeddb'),{JSDOM}=require('jsdom');
const library=require('../scripts/library/combined-records.js'),development=require('../scripts/combined-records.js');
const base='https://zz1.tribalwars.works/game.php?screen=ranking&mode=in_a_day',hour=3600000;
const surface=indexedDB=>({location:{href:base},indexedDB});
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const settle=async predicate=>{for(let i=0;i<100;i++){if(predicate())return;await tick();}assert.ok(predicate(),'local asynchronous operation settled');};
test('both delivered editions show the shared hourly status',async()=>{
 for(const [source,display] of [[development,'block'],[library,'block']]){
  const dom=new JSDOM('<div id="content_value"></div>',{url:base});dom.window.indexedDB=new IDBFactory();
  try{
   source.mount(dom.window,{read:async()=>null,write:async()=>{}},async()=>[],async()=>{},null,{cache:{read:async()=>null,write:async()=>{}}});
   const status=dom.window.document.querySelector('[data-role="world-refresh"]');
   assert.equal(dom.window.getComputedStyle(status).display,display);assert.equal(status.hidden,false);
   assert.match(status.textContent,/Checking world refresh/);
  }finally{dom.window.close();}
 }
});
test('hourly starts persist across instances, modes, failures and exact deadline',async()=>{
 const indexedDB=new IDBFactory();let now=1000;
 const gate=()=>library.createWorldRefreshGate(surface(indexedDB),hour,()=>now);
 assert.deepEqual(await gate().read(),{nextAllowedAt:0});
 assert.deepEqual(await gate().claim(),{nextAllowedAt:1000+hour});
 // No completion or cancellation API can erase the committed start.
 for(const mode of ['full','resource-only','map'])await assert.rejects(gate().claim(),e=>e.code==='WORLD_REFRESH_COOLDOWN'&&e.nextAllowedAt===1000+hour,mode);
 now+=hour-1;await assert.rejects(gate().claim(),{code:'WORLD_REFRESH_COOLDOWN'});
 now++;assert.deepEqual(await gate().claim(),{nextAllowedAt:now+hour});
});
test('an expired start with an unreliable v0.10.16 marker rechecks legacy data once across tabs',async()=>{
 const indexedDB=new IDBFactory(),now=Date.now();
 const db=await new Promise((resolve,reject)=>{
  const req=indexedDB.open('sg-combined-records:world-refresh:v1',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('starts');
  req.onerror=()=>reject(req.error);req.onsuccess=()=>resolve(req.result);
 });
 await new Promise((resolve,reject)=>{
  const tx=db.transaction('starts','readwrite');
  tx.objectStore('starts').put(now-24*hour,new URL(base).origin);
  tx.objectStore('starts').put(true,new URL(base).origin+'|legacy-checked');
  tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);
 });
 db.close();
 const gate=()=>development.createWorldRefreshGate(surface(indexedDB),hour,()=>now);
 let calls=0;
 const last=async()=>{calls++;return now-hour/6;};
 for(let i=0;i<3;i++)assert.equal((await gate().read(last)).nextAllowedAt,now+5*hour/6);
 assert.equal(calls,1);
 await assert.rejects(gate().claim(),{code:'WORLD_REFRESH_COOLDOWN'});
});

function legacyPanel(t,indexedDB,readMap){
 const dom=new JSDOM('<div id="content_value"></div>',{url:base});
 const w=dom.window;
 w.indexedDB=indexedDB;
 t.after(()=>w.close());
 let checks=0;
 const cache=library.createRankingCache(w);
 cache.lastFullCollection=async()=>{checks++;return Date.now()-4*hour;};
 library.mount(w,cache,undefined,undefined,null,{cache:{read:readMap}});
 const action=name=>w.document.querySelector('[data-action="'+name+'"]');
 const status=()=>w.document.querySelector('[data-role="world-refresh"]').textContent;
 return {w,action,status,checks:()=>checks};
}

test('closing during legacy map restore still protects the next panel until the hourly deadline',async t=>{
 const indexedDB=new IDBFactory(),loadedAt=Date.now()-30000;
 let finish;
 const first=legacyPanel(t,indexedDB,()=>new Promise(resolve=>{finish=resolve;}));
 await settle(()=>first.checks()===1);
 first.action('close').click();
 finish({loadedAt});await tick();
 const gate=development.createWorldRefreshGate(surface(indexedDB));
 assert.equal((await gate.read()).nextAllowedAt,loadedAt+hour);
 const second=legacyPanel(t,indexedDB,async()=>null);
 await settle(()=>!second.status().includes('Checking'));
 assert.equal(second.checks(),0,'no migration rescan after a successful check');
 assert.equal(second.action('load').disabled,true);
 await assert.rejects(gate.claim(),{code:'WORLD_REFRESH_COOLDOWN'});
});

test('a failed legacy ranking lookup cannot certify empty history or override a concurrent start',async()=>{
 const indexedDB=new IDBFactory(),now=Date.now();
 const gate=()=>development.createWorldRefreshGate(surface(indexedDB),hour,()=>now);
 await assert.rejects(gate().read(async()=>{throw Error('cache unavailable');}),{code:'WORLD_REFRESH_STORAGE'});
 let checked=false;
 const state=await gate().read(async()=>{
  checked=true;
  await gate().claim();
  return now-hour/2;
 });
 assert.equal(checked,true);
 assert.equal(state.nextAllowedAt,now+hour);
});

for(const retry of ['focus','reopen'])test('legacy map timeout blocks world reads until successful '+retry+' retry',async t=>{
 const indexedDB=new IDBFactory(),loadedAt=Date.now()-30000;
 let mapReads=0;
 const read=async()=>{
  if(++mapReads===1)throw Error('Continent cache storage timed out.');
  return {loadedAt,continents:['55'],players:{1:['55']}};
 };
 let panel=legacyPanel(t,indexedDB,read);
 await settle(()=>!panel.status().includes('Checking'));
 assert.equal(panel.action('load').disabled,true);
 assert.equal(panel.action('refresh-today').disabled,false);
 assert.match(panel.status(),/retry/i);
 if(retry==='focus')panel.w.dispatchEvent(new panel.w.Event('focus'));
 else{
  panel.action('close').click();
  panel=legacyPanel(t,indexedDB,read);
 }
 await settle(()=>panel.status().includes('Refresh in'));
 assert.equal(mapReads,2);
 const gate=development.createWorldRefreshGate(surface(indexedDB));
 assert.equal((await gate.read(()=>assert.fail('migration must be complete'))).nextAllowedAt,loadedAt+hour);
 assert.equal(panel.action('load').disabled,true);
});

test('two tabs atomically admit one world job, origin scope remains separate',async()=>{
 const indexedDB=new IDBFactory(),a=library.createWorldRefreshGate(surface(indexedDB),hour,()=>1000),b=library.createWorldRefreshGate(surface(indexedDB),hour,()=>1000);
 const results=await Promise.allSettled([a.claim(),b.claim()]);
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1);assert.equal(results.find(r=>r.status==='rejected').reason.code,'WORLD_REFRESH_COOLDOWN');
 const other={...surface(indexedDB),location:{href:base.replace('zz1','zz2')}};
 await library.createWorldRefreshGate(other,hour,()=>1000).claim();
});
test('unavailable storage fails closed, aborted admission does not start, development also fails closed',async()=>{
 await assert.rejects(library.createWorldRefreshGate(surface(undefined)).claim(),{code:'WORLD_REFRESH_STORAGE'});
 const indexedDB=new IDBFactory(),gate=library.createWorldRefreshGate(surface(indexedDB),hour,()=>1000),controller=new AbortController();controller.abort();
 await assert.rejects(gate.claim({signal:controller.signal}),{code:'ABORT_ERR'});assert.equal((await gate.read()).nextAllowedAt,0);
 await assert.rejects(development.createWorldRefreshGate(surface(undefined)).claim(),{code:'WORLD_REFRESH_STORAGE'});
});
test('corrupt persisted timestamps fail closed and stalled storage times out',async t=>{
 const indexedDB=new IDBFactory();
 const db=await new Promise((resolve,reject)=>{const request=indexedDB.open('sg-combined-records:world-refresh:v1',1);request.onupgradeneeded=()=>request.result.createObjectStore('starts');request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});
 await new Promise(resolve=>{const tx=db.transaction('starts','readwrite');tx.objectStore('starts').put(Number.MAX_SAFE_INTEGER,new URL(base).origin);tx.oncomplete=resolve;});db.close();
 const gate=library.createWorldRefreshGate(surface(indexedDB));await assert.rejects(gate.read(),{code:'WORLD_REFRESH_STORAGE'});await assert.rejects(gate.claim(),{code:'WORLD_REFRESH_STORAGE'});
 t.mock.timers.enable({apis:['setTimeout']});
 const late={};
 const pending=library.createWorldRefreshGate(surface({open:()=>late})).claim();
 t.mock.timers.tick(3000);
 await assert.rejects(pending,{code:'WORLD_REFRESH_STORAGE',preStartTimeout:true});
 let closed=false;
 late.result={close(){closed=true;},transaction(){assert.fail('late open cannot start a claim');}};
 late.onsuccess();
 assert.equal(closed,true);
});

// Fire the deadline at a fixed transaction stage. fake-indexeddb handles
// locking, rollback and commit while the test controls the timeout.
for(const phase of ['queued','writing','committed'])test('hourly timeout while the claim is '+phase,async t=>{
 const indexedDB=new IDBFactory(),gate=library.createWorldRefreshGate(surface(indexedDB),hour,()=>1000);
 const other=development.createWorldRefreshGate(surface(indexedDB),hour,()=>1000);
 await gate.read();
 t.mock.timers.enable({apis:['setTimeout']});
 const transaction=IDBDatabase.prototype.transaction;
 let armed=true,deadlines=0;
 const expire=()=>{deadlines++;t.mock.timers.tick(3000);};
 t.mock.method(IDBDatabase.prototype,'transaction',function(...args){
  if(!armed||args[0]!=='starts'||args[1]!=='readwrite')return transaction.apply(this,args);
  armed=false;
  if(phase==='queued')transaction.apply(this,args).objectStore('starts').get('other');
  const tx=transaction.apply(this,args);
  if(phase==='queued')queueMicrotask(expire);
  else if(phase==='writing'){
   const store=tx.objectStore('starts'),put=store.put.bind(store);
   t.mock.method(store,'put',(value,key)=>{
    const request=put(value,key);
    // The start has been written, but the marker is still pending.
    if(key===new URL(base).origin)request.addEventListener('success',expire);
    return request;
   });
  }else{
   // Before the gate's completion handler runs, abort already throws InvalidStateError.
   tx.addEventListener('complete',expire);
  }
  return tx;
 });
 const [outcome]=await Promise.allSettled([gate.claim()]);
 assert.equal(deadlines,1);
 if(phase==='committed'){
  assert.deepEqual(outcome,{status:'fulfilled',value:{nextAllowedAt:1000+hour}});
  await assert.rejects(other.claim(),{code:'WORLD_REFRESH_COOLDOWN'});
 }else{
  assert.equal(outcome.status,'rejected');
  assert.equal((await other.read()).nextAllowedAt,0,'no late claim or partial write survives');
  assert.equal(outcome.reason.code,'WORLD_REFRESH_STORAGE');
  assert.equal(outcome.reason.preStartTimeout,true);
  assert.deepEqual(await other.claim(),{nextAllowedAt:1000+hour});
 }
});
function panelFixture(indexedDB,loader,continentLoader,read=async()=>null,{source=library,player}={}){
 const dom=new JSDOM('<div id="content_value"></div><table id="in_a_day_ranking_table"></table>',{url:base});dom.window.indexedDB=indexedDB;dom.window.confirm=()=>true;
 let fetches=0,today=0;dom.window.fetch=()=>{fetches++;throw Error('unexpected fetch');};
 if(player)dom.window.game_data={player};
 source.mount(dom.window,{read,write:async()=>{}},loader,async()=>{today++;return {total:2,loot:1,scavenge:1,villages:1,date:'2026-12-03',time:'12:00:00'};},null,{cache:{read:async()=>null,write:async()=>{}},loader:continentLoader});
 return {dom,panel:dom.window.document.getElementById('sg-combined-records'),get fetches(){return fetches;},get today(){return today;}};
}
test('Library open is local, failed world collection retains cooldown, Today works and reload remains blocked',async()=>{
 const indexedDB=new IDBFactory();let loads=0,maps=0;
 const fixture=()=>panelFixture(indexedDB,async()=>{loads++;throw Error('failed collection');},async()=>{maps++;});
 const f=fixture();try{
  const load=f.panel.querySelector('[data-action="load"]'),today=f.panel.querySelector('[data-action="refresh-today"]'),map=f.panel.querySelector('[data-action="refresh-continents"]');
  await settle(()=>!load.disabled);assert.equal(loads,0);assert.equal(f.fetches,0);assert.equal(map.disabled,true);assert.match(map.title,/Load rankings first/);
  load.click();await settle(()=>loads===1&&f.panel.querySelector('[data-action="cancel"]').hidden);
  assert.equal(load.disabled,true);assert.equal(map.disabled,true);assert.match(f.panel.querySelector('[data-role="world-refresh"]').textContent,/Refresh in \d{2}:\d{2}:\d{2}/);
  f.panel.querySelector('[data-field="include-villages"]').click();load.onclick();await settle(()=>f.panel.querySelector('[data-action="cancel"]').hidden);assert.equal(loads,1);assert.equal(maps,0);
  today.click();await settle(()=>f.today===1);assert.equal(loads,1);
  f.panel.querySelector('[data-action="close"]').click();
  const second=fixture();try{await settle(()=>!/Checking/.test(second.panel.querySelector('[data-role="world-refresh"]').textContent));assert.equal(second.panel.querySelector('[data-action="load"]').disabled,true);assert.equal(second.fetches,0);}finally{second.dom.window.close();}
 }finally{f.dom.window.close();}
});
test('storage denial preserves cached display and explicit personal Today without world fetch',async()=>{
 let loads=0;const f=panelFixture(undefined,async()=>{loads++;},async()=>{},async()=>({rows:[],loadedAt:Date.now(),includeVillages:true}));
 try{
  await settle(()=>/storage is unavailable/.test(f.panel.querySelector('[data-role="world-refresh"]').textContent));
  assert.equal(f.panel.querySelector('[data-action="refresh"]').disabled,true);assert.equal(f.panel.querySelector('[role=status]').textContent,'0 players');assert.match(f.panel.querySelector('[data-role=record-info]').textContent,/Saved in this browser/);
  await f.panel.querySelector('[data-action="refresh"]').onclick();assert.equal(loads,0);assert.equal(f.fetches,0);assert.ok(f.panel.querySelector('[data-role="ranking-table"]'));
  f.panel.querySelector('[data-action="refresh-today"]').click();await settle(()=>f.today===1);
 }finally{f.dom.window.close();}
});
test('map-only admission blocks full ranking while full ranking includes its map tail under one admission',async()=>{
 const cached=async()=>({rows:[],loadedAt:Date.now(),includeVillages:true});let worlds=0,maps=0;
 const f=panelFixture(new IDBFactory(),async()=>{worlds++;return [];},async()=>{maps++;return {continents:[],players:{}};},cached);
 try{
  const map=f.panel.querySelector('[data-action="refresh-continents"]');await settle(()=>!map.disabled);await map.onclick();assert.equal(maps,1);
  await f.panel.querySelector('[data-action="refresh"]').onclick();assert.equal(worlds,0);assert.equal(maps,1);
 }finally{f.dom.window.close();}
 const g=panelFixture(new IDBFactory(),async()=>{worlds++;return [];},async()=>{maps++;return {continents:[],players:{}};});
 try{
  const load=g.panel.querySelector('[data-action="load"]');await settle(()=>!load.disabled);await load.onclick();assert.equal(worlds,1);assert.equal(maps,2);assert.equal(g.panel.querySelector('[data-action="refresh"]').disabled,true);
 }finally{g.dom.window.close();}
});
test('cancellation after admitted ranking start retains hourly cooldown',async()=>{
 let starts=0;const f=panelFixture(new IDBFactory(),options=>{starts++;return new Promise((resolve,reject)=>options.signal.addEventListener('abort',()=>reject(Error('cancelled')),{once:true}));},async()=>{});
 try{const load=f.panel.querySelector('[data-action="load"]');await settle(()=>!load.disabled);load.click();await settle(()=>starts===1);f.panel.querySelector('[data-action="cancel"]').click();await settle(()=>f.panel.querySelector('[data-action="cancel"]').hidden);assert.equal(load.disabled,true);await load.onclick();assert.equal(starts,1);}finally{f.dom.window.close();}
});
test('local cooldown timer reenables world controls at the deadline without network',async context=>{
 context.mock.timers.enable({apis:['Date','setTimeout'],now:100000});let starts=0;
 const f=panelFixture(new IDBFactory(),async()=>{starts++;throw Error('failed');},async()=>{});
 try{
  const load=f.panel.querySelector('[data-action="load"]');await settle(()=>!load.disabled);await load.onclick();assert.equal(load.disabled,true);
  context.mock.timers.tick(hour+1);assert.equal(load.disabled,false);assert.equal(starts,1);assert.equal(f.fetches,0);
  f.panel.querySelector('[data-action="close"]').click();context.mock.timers.tick(hour);assert.equal(starts,1);
 }finally{f.dom.window.close();context.mock.timers.reset();}
});
for(const [edition,source] of [['development',development],['Library',library]]){
 test(edition+' changing the points filter at cooldown expiry unlocks all world actions without focus',async t=>{
  const indexedDB=new IDBFactory(),start=2*hour,deadline=start+hour;
  t.mock.timers.enable({apis:['Date','setTimeout'],now:deadline-1});
  const gate=source.createWorldRefreshGate(surface(indexedDB),hour,()=>start);
  await gate.claim();
  const player={id:1,points:2000};
  const rows=[{id:'1',name:'Player',points:2000,total:100,scavenge:90,loot:10,villages:1,
   scavengeDate:'today',lootDate:'today',villagesDate:'today'}];
  const cached=async()=>({rows,loadedAt:start,includeVillages:true});
  let starts=0;
  const unexpected=async()=>{starts++;throw Error('unexpected collection');};
  const f=panelFixture(indexedDB,unexpected,unexpected,cached,{source,player});
  try{
   const status=()=>f.panel.querySelector('[data-role=world-refresh]').textContent;
   const disabled=()=>['refresh','quick-refresh','refresh-continents'].map(name=>f.panel.querySelector('[data-action="'+name+'"]').disabled);
   const toggle=f.panel.querySelector('[data-field=minimum-points]');
   await settle(()=>!toggle.disabled&&status().includes('Refresh in'));
   assert.deepEqual(disabled(),[true,true,true]);
   // The deadline passed during an input event, before the queued timer ran.
   t.mock.timers.setTime(deadline);
   toggle.click();
   assert.equal(toggle.checked,true);
   assert.deepEqual(disabled(),[false,false,false]);
   t.mock.timers.tick(1001);
   assert.match(status(),/Refresh ready/);
   assert.deepEqual(disabled(),[false,false,false]);
   assert.equal(starts,0);
   assert.equal(f.fetches,0);
   assert.equal((await gate.read()).nextAllowedAt,deadline);
  }finally{f.dom.window.close();t.mock.timers.reset();}
 });
}
