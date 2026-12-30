'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {IDBFactory}=require('fake-indexeddb');
const {BroadcastChannel}=require('node:worker_threads');
const development=require('../scripts/combined-records.js');
const library=require('../scripts/library/combined-records.js');
const base='https://synthetic-world.invalid/game.php?village=7&screen=ranking&mode=in_a_day';
const hour=3600000,day=24*hour,stamp=Date.UTC(2026,11,14,15,0,0);
const sources={
 '/map/player.txt':'1,A,2,1,152,1',
 '/map/kill_att.txt':'1,1,84',
 '/map/kill_def.txt':'1,1,115',
 '/map/kill_sup.txt':'1,1,0',
 '/map/kill_all.txt':'1,1,205',
 '/map/village.txt':'1,Forest,503,504,1,152,1'
};
function row(score){
 return {id:'1',name:'Player',tribe:{id:'2',name:'Test'},scavenge:score,loot:10,villages:1,total:score+10,
  lootDate:'yesterday',villagesDate:'yesterday',scavengeDate:'yesterday',points:score,oda:score,odd:score,ods:score,odTotal:score};
}
async function until(predicate){
 for(let i=0;i<350;i++){if(predicate())return;await new Promise(resolve=>setTimeout(resolve,5));}
 assert.ok(predicate(),'panel reached expected local state');
}
const read=(p,role)=>p.querySelector('[data-role="'+role+'"]')?.textContent.trim();
const action=(p,key)=>p.querySelector('[data-action="'+key+'"]');
const field=(p,key)=>p.querySelector('[data-field="'+key+'"]');
function choose(p,key,value){
 const select=field(p,key);select.value=value;
 select.dispatchEvent(new p.ownerDocument.defaultView.Event('change'));
}
function open(t,source,indexedDB=new IDBFactory(),options={}){
 const dom=new JSDOM('<div id="content_value"></div>',{url:base});
 const w=dom.window;
 w.indexedDB=indexedDB;w.confirm=()=>true;w.game_data={player:{id:1,ally:2},village:{x:500,y:500}};
 if(options.sync)w.BroadcastChannel=BroadcastChannel;
 const calls=[];
 w.fetch=async (url,init)=>{
  const path=new URL(url).pathname;
  calls.push(path);
  assert.equal(new URL(url).origin,new URL(base).origin);
  assert.equal(init.credentials,'same-origin');
  if(options.fail===path)return {ok:false,status:404,url};
  if(options.onCall)options.onCall(path);
  return {ok:true,status:200,url,text:async()=>sources[path]};
 };
 const cache=source.createRankingCache(w);
 const mount=()=>{
  source.mount(w,cache,options.loader);
  return w.document.getElementById('sg-combined-records');
 };
 t.after(()=>{w.document.querySelector('[data-action=close]')?.click();w.close();});
 return {cache,w,calls,mount};
}
async function seed(cache){
 for(const [age,value] of [[30*day,10],[7*day,40],[day,90],[0,100]]){
  await cache.write(base,[row(value)],stamp-age,{complete:true});
 }
}
for(const [name,source] of [['development',development],['Library',library]]){
 test(name+' Quick uses six exports, shares the cooldown and restores independent comparisons',async t=>{
  let now=stamp+hour;t.mock.method(Date,'now',()=>now);
  const {cache,mount,calls,w}=open(t,source);
  await seed(cache);
  let p=mount();
  const ready=()=>!action(p,'quick-refresh').disabled;
  await until(ready);
  assert.deepEqual(calls,[]);
  assert.equal(read(p,'points-change'),'+10');
  assert.equal(read(p,'total-change'),'+10');
  await action(p,'quick-refresh').onclick();
  assert.deepEqual(calls,Object.keys(sources));
  for(const key of ['load','quick-refresh','refresh','refresh-continents'])assert.ok(action(p,key).disabled);
  assert.equal(action(p,'refresh-today').disabled,false);
  assert.match(read(p,'world-refresh'),/01:00:00/);
  assert.deepEqual(['points','oda','odd','ods','odTotal'].map(k=>read(p,k+'-change')),['+52','-16','+15','-100','+105']);
  assert.equal(read(p,'total-change'),'+10');
  assert.equal((await cache.read(base)).rows[0].points,100);
  assert.equal((await cache.read(base)).previous.rows[0].points,90);
  assert.deepEqual([...p.querySelectorAll('[data-role=freshness] span')].map(e=>e.textContent),['Records 1h','Statistics just now','Map just now']);
  field(p,'distance-enabled').click();assert.equal(read(p,'distance'),'5.00');
  for(const [period,baseline] of [['1',90],['7',40],['30',10]]){
   choose(p,'comparison',period);
   await until(()=>read(p,'points-change')==='+'+(152-baseline));
   assert.equal(read(p,'total-change'),'+'+(100-baseline));
   assert.ok(read(p,'snapshot-comparison').includes(new Date(stamp-Number(period)*day).toLocaleString(undefined,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})));
   choose(p,'view','tribes');assert.equal(read(p,'total-change'),'+'+(100-baseline));choose(p,'view','players');
  }
  choose(p,'comparison','1');choose(p,'comparison','full');
  await new Promise(resolve=>setTimeout(resolve,30));
  assert.equal(read(p,'points-change'),'+52','late reads cannot replace latest selection');
  action(p,'close').click();p=mount();
  await until(()=>read(p,'points-change')==='+52'&&read(p,'world-refresh').includes('01:00:00'));
  await action(p,'quick-refresh').onclick();await action(p,'refresh-continents').onclick();await action(p,'refresh').onclick();
  assert.equal(calls.length,6);assert.ok(action(p,'quick-refresh').disabled);
  now+=hour-1000;w.dispatchEvent(new w.Event('focus'));
  await until(()=>read(p,'world-refresh').includes('00:00:01'));
  now+=1000;
  await until(ready);assert.equal(calls.length,6,'expiry never starts a collection');
  assert.ok(!action(p,'refresh').disabled&&!action(p,'refresh-continents').disabled);
 });
}
test('a map saved in another tab clears the old Full map warning without refetching',async t=>{
 let now=stamp+hour;t.mock.method(Date,'now',()=>now);
 const db=new IDBFactory(),a=open(t,development,db,{sync:true,loader:async()=>[row(125)],fail:'/map/village.txt'});
 await seed(a.cache);
 const p=a.mount(),status=()=>p.querySelector('[role=status]').textContent;
 await until(()=>!action(p,'refresh').disabled);
 await action(p,'refresh').onclick();
 assert.match(status(),/Map update failed/);
 const calls=a.calls.length;
 now+=hour;
 const b=open(t,library,db,{sync:true}),peer=b.mount();
 await until(()=>!action(peer,'refresh-continents').disabled);
 await action(peer,'refresh-continents').onclick();
 await until(()=>!field(p,'distance-enabled').disabled);
 assert.doesNotMatch(status(),/Map update failed/);
 assert.match(status(),/Complete: 1 player/);
 assert.equal(a.calls.length,calls);
 assert.deepEqual(b.calls,['/map/village.txt']);
});

test('Quick failures and cancellation leave prior scores, map, full snapshot and hourly start intact',async t=>{
 for(const failure of ['/map/kill_def.txt','/map/village.txt','cancel']){
  const options={fail:failure};
  const {cache,mount,calls,w}=open(t,development,new IDBFactory(),options);
  const before=Date.now()-day;
  await cache.write(base,[row(13)],before,{complete:true});
  const map=development.createContinentCache(w);
  await map.write(base,development.parseContinentVillages('1,Old,505,506,1,1,1'),before);
  const p=mount();await until(()=>!action(p,'quick-refresh').disabled);
  if(failure==='cancel')options.onCall=()=>action(p,'cancel').click();
  await action(p,'quick-refresh').onclick();
  assert.equal(calls.length,failure==='cancel'?1:Object.keys(sources).indexOf(failure)+1);
  assert.match(p.querySelector('[role=status]').textContent,/unchanged/);
  assert.equal(read(p,'player-points'),'13');
  assert.equal((await cache.read(base)).quick,undefined);
  assert.equal((await map.read(base)).loadedAt,before);
  assert.ok(action(p,'refresh').disabled);
  choose(p,'comparison','7');await until(()=>read(p,'snapshot-comparison').includes('No matching history'));
  assert.equal(read(p,'points-change'),undefined);
  action(p,'close').click();
 }
});
test('a Quick start in development blocks Library and notifies the other tab without a second request',async t=>{
 const db=new IDBFactory();
 const a=open(t,development,db,{sync:true}),b=open(t,library,db,{sync:true});
 await seed(a.cache);
 const first=a.mount(),second=b.mount();
 await until(()=>!action(first,'quick-refresh').disabled&&!action(second,'quick-refresh').disabled);
 const task=action(first,'quick-refresh').onclick();
 await until(()=>action(second,'refresh').disabled);
 await task;
 await until(()=>read(second,'points-change')==='+52'&&!field(second,'distance-enabled').disabled);
 assert.ok(action(second,'quick-refresh').disabled);
 assert.deepEqual(a.calls,Object.keys(sources));
 assert.deepEqual(b.calls,[]);
 assert.equal(read(second,'total-change'),'+10');
});
test('a recent pre-upgrade collection in the other village mode also delays the first eligible start',async t=>{
 const {cache,mount,calls}=open(t,development);
 await cache.write(base,[row(20)],Date.now()-day,{complete:true});
 await cache.write(base,[row(30)],Date.now()-10*60000,{complete:true,includeVillages:false});
 const p=mount();
 await until(()=>read(p,'world-refresh').startsWith('Refresh in'));
 assert.equal(read(p,'player-points'),'20');
 assert.equal(action(p,'quick-refresh').disabled,true);
 await action(p,'refresh').onclick();
 await action(p,'quick-refresh').onclick();
 assert.equal(calls.length,0);
});
test('world warnings name the operation, and declining spends no allowance',async t=>{
 const {cache,mount,w,calls}=open(t,library);
 await seed(cache);
 const p=mount(),messages=[];
 w.confirm=message=>{messages.push(message);return false;};
 await until(()=>!action(p,'quick-refresh').disabled);
 for(const key of ['quick-refresh','refresh','refresh-continents'])await action(p,key).onclick();
 assert.equal(messages.length,3);
 assert.match(messages[0],/six public files/);
 assert.match(messages[1],/rebuilds player and tribe/);
 assert.match(messages[2],/continent membership only/);
 for(const message of messages)assert.match(message,/next hour/);
 assert.equal((await library.createWorldRefreshGate(w).read()).nextAllowedAt,0);
 assert.deepEqual(calls,[]);
});
test('changing village mode or missing a newer roster never spends the Quick allowance',async t=>{
 const {cache,mount,w,calls}=open(t,development);
 await seed(cache);
 const p=mount();
 await until(()=>!action(p,'quick-refresh').disabled);
 const toggle=field(p,'include-villages');
 toggle.click();
 assert.ok(action(p,'quick-refresh').disabled);
 await action(p,'quick-refresh').onclick();
 await new Promise(resolve=>setTimeout(resolve,20));
 assert.ok(action(p,'quick-refresh').disabled);
 await action(p,'quick-refresh').onclick();
 toggle.click();
 await until(()=>!action(p,'quick-refresh').disabled);
 await cache.write(base,[row(325)],stamp+hour,{complete:true});
 await action(p,'quick-refresh').onclick();
 await until(()=>p.querySelector('[data-role=player-points]').firstChild.textContent==='325');
 assert.match(read(p,'cache-notice'),/No hourly refresh used/);
 assert.equal((await development.createWorldRefreshGate(w).read()).nextAllowedAt,0);
 assert.deepEqual(calls,[]);
});
test('description, cached periods and confirmed cleanup preserve current Quick data and the hourly start',async t=>{
 const {cache,mount,w,calls}=open(t,library);
 await seed(cache);
 await cache.write(base,[row(55)],stamp-2*day,{complete:true,includeVillages:false});
 let reads=0;
 const readHistory=cache.readHistory;
 cache.readHistory=(...args)=>{reads++;return readHistory(...args);};
 const p=mount();
 await until(()=>!action(p,'quick-refresh').disabled);
 p.querySelector('[data-role=record-info]').open=true;
 p.querySelector('[data-role=settings]').open=true;
 await until(()=>read(p,'local-storage').includes('4 readings'));
 assert.match(read(p,'coverage'),/ODA 1 \/ 1/);
 for(const period of ['Last full','24 hours','7 days','30 days'])assert.ok(read(p,'periods').includes(period));
 choose(p,'comparison','7');await until(()=>read(p,'points-change')==='+60');
 choose(p,'comparison','full');choose(p,'comparison','7');
 assert.equal(read(p,'points-change'),'+60');
 assert.equal(reads,1);
 choose(p,'comparison','full');
 await action(p,'quick-refresh').onclick();
 const gate=library.createWorldRefreshGate(w);
 const deadline=(await gate.read()).nextAllowedAt;
 const clear=action(p,'clear-history');
 await until(()=>!clear.disabled);
 w.confirm=()=>false;
 await clear.onclick();
 assert.ok((await cache.read(base)).previous);
 w.confirm=message=>{assert.match(message,/cannot be undone/);return true;};
 await clear.onclick();
 await until(()=>read(p,'local-storage').includes('2 readings'));
 assert.equal((await cache.read(base)).previous,undefined);
 assert.equal((await cache.read(base)).quick.rows[0].points,152);
 assert.equal((await cache.read(base,{includeVillages:false})).rows[0].points,55);
 assert.equal(read(p,'points-change'),'+52');assert.equal(read(p,'total-change'),undefined);
 assert.ok(clear.disabled);
 assert.ok(action(p,'quick-refresh').disabled);
 assert.equal((await gate.read()).nextAllowedAt,deadline);
 assert.equal(calls.length,6);
});
test('a same-world notification switches a fallback view to the selected mode',async t=>{
 const {cache,mount,calls}=open(t,development,new IDBFactory(),{sync:true});
 await cache.write(base,[row(12)],stamp-day,{complete:true,includeVillages:false});
 const p=mount(),channel=new BroadcastChannel('sg-combined-records:updates:v1');
 t.after(()=>channel.close());
 await until(()=>read(p,'player-points')==='12');
 assert.ok(action(p,'quick-refresh').disabled);
 await cache.write(base,[row(93)],stamp,{complete:true,includeVillages:true});
 channel.postMessage('full');
 await until(()=>read(p,'player-points')==='93');
 assert.equal(action(p,'quick-refresh').disabled,false);
 assert.deepEqual(calls,[]);
});
test('a Quick notification updates the displayed ranking when the selected mode is empty',async t=>{
 const db=new IDBFactory(),a=open(t,library,db,{sync:true}),b=open(t,development,db,{sync:true});
 await seed(a.cache);
 const p=a.mount(),other=b.mount();
 await until(()=>!action(p,'quick-refresh').disabled&&!action(other,'quick-refresh').disabled);
 field(p,'include-villages').click();
 await action(other,'quick-refresh').onclick();
 await until(()=>read(p,'freshness').includes('Map just now'));
 assert.equal(read(p,'points-change'),'+52');
 assert.equal(field(p,'include-villages').checked,false);
 assert.deepEqual(a.calls,[]);
});
test('switching modes restores the fresher unsaved ranking even with two saved modes',async t=>{
 let now=stamp+2*hour;
 t.mock.method(Date,'now',()=>now);
 const {cache,mount,calls}=open(t,library,new IDBFactory(),{loader:async()=>[row(152)]});
 await seed(cache);
 await cache.write(base,[row(55)],stamp-day,{complete:true,includeVillages:false});
 const p=mount(),toggle=field(p,'include-villages');
 await until(()=>!action(p,'quick-refresh').disabled);
 const write=cache.write;
 cache.write=async()=>{throw Error('Storage quota reached');};
 await action(p,'refresh').onclick();
 assert.match(read(p,'snapshot'),/Not saved/);
 assert.match(read(p,'cache-notice'),/Storage quota reached/);
 toggle.click();
 await until(()=>read(p,'player-points')==='55');
 assert.equal(read(p,'cache-notice'),'');
 assert.equal(read(p,'refresh-warning'),'','the saved mode must not inherit a failed-save banner');
 assert.match(read(p,'last-refresh'),/Ranking not saved/i,'Settings still shows the last attempt');
 toggle.click();
 await until(()=>p.querySelector('[data-role=player-points]')?.firstChild.textContent==='152');
 assert.match(read(p,'snapshot'),/Not saved/);
 assert.match(read(p,'refresh-warning'),/Ranking not saved/i);
 assert.match(read(p,'cache-notice'),/Storage quota reached/);
 assert.equal(read(p,'points-change'),'+52');
 assert.equal(read(p,'total-change'),'+52');
 toggle.click();
 await until(()=>read(p,'player-points')==='55');
 now+=hour;
 await write(base,[row(230)],now,{complete:true});
 toggle.click();
 await until(()=>p.querySelector('[data-role=player-points]')?.firstChild.textContent==='230');
 assert.doesNotMatch(read(p,'snapshot'),/Not saved/);
 assert.equal(read(p,'cache-notice'),'');
 assert.equal(read(p,'refresh-warning'),'','the newer save supersedes the failed-save banner');
 assert.equal(read(p,'points-change'),'+130');
 assert.equal(calls.length,6);
});
for(const prior of ['older','absent','newer'])test('a saved Full compares with the latest complete reading when the stored baseline is '+prior,async t=>{
 let now=stamp+2*hour,value=125;
 t.mock.method(Date,'now',()=>now);
 const {cache,mount,w}=open(t,library,new IDBFactory(),{loader:async()=>[row(value)]});
 if(prior!=='absent')await seed(cache);
 const p=mount(),first=action(p,prior==='absent'?'load':'refresh');
 await until(()=>!first.disabled&&!first.hidden);
 const write=cache.write;
 cache.write=async()=>{throw Error('Storage quota reached');};
 await first.onclick();
 assert.match(read(p,'snapshot'),/Not saved/);
 cache.write=write;
 if(prior==='newer')await write(base,[row(140)],now+hour,{complete:true});
 now+=2*hour;value=145;
 w.dispatchEvent(new w.Event('focus'));
 await until(()=>!action(p,'refresh').disabled);
 await action(p,'refresh').onclick();
 assert.doesNotMatch(read(p,'snapshot'),/Not saved/);
 assert.equal(read(p,'cache-notice'),'');
 assert.equal(read(p,'total-change'),prior==='newer'?'+5':'+20');
 assert.equal(read(p,'snapshot-comparison').includes('not saved'),prior!=='newer');
 const saved=await cache.read(base);
 assert.equal(saved.previous?.rows[0].total,{older:110,absent:undefined,newer:150}[prior]);
 assert.equal(saved.rows[0].total,155);
 if(prior==='older'){
  await write(base,[row(55)],stamp-day,{complete:true,includeVillages:false});
  const toggle=field(p,'include-villages');
  toggle.click();
  await until(()=>read(p,'player-points')==='55');
  toggle.click();
  await until(()=>p.querySelector('[data-role=player-points]')?.firstChild.textContent===String(saved.rows[0].points));
  assert.equal(read(p,'total-change'),'+20');
  assert.match(read(p,'snapshot-comparison'),/not saved/);
  assert.equal(read(p,'cache-notice'),'');
 }
});
test('a cleanup for either mode cannot replace a fresher unsaved ranking',async t=>{
 t.mock.method(Date,'now',()=>stamp+2*hour);
 const ctx=open(t,development,new IDBFactory(),{loader:async()=>[row(152)]});
 let channel;
 ctx.w.BroadcastChannel=class{
  constructor(){channel=this;}
  postMessage(){}
  close(){}
 };
 await seed(ctx.cache);
 const p=ctx.mount();
 await until(()=>!action(p,'refresh').disabled&&!action(p,'refresh').hidden);
 ctx.cache.write=async()=>{throw Error('Storage quota reached');};
 await action(p,'refresh').onclick();
 const points=()=>p.querySelector('[data-role=player-points]').firstChild.textContent;
 assert.equal(points(),'152');
 await ctx.cache.clearHistory(base,{includeVillages:true,fullLoadedAt:stamp});
 const reads=[],readCache=ctx.cache.read;
 ctx.cache.read=(...args)=>{
  const pending=readCache(...args);
  reads.push(pending);return pending;
 };
 const readPartial=t.mock.method(ctx.cache,'readPartial');
 channel.onmessage({data:'cleanup:resources'});
 assert.equal(reads.length,0);
 for(const data of ['cleanup:villages','cleanup']){
  channel.onmessage({data});
  assert.equal(reads.length,1);
  await reads.pop();
  assert.equal(readPartial.mock.callCount(),0,'history cleanup does not read or replace partial rankings');
  assert.equal(points(),'152');
  assert.equal(read(p,'total-change'),'+52','the saved full baseline is retained');
 }
 assert.match(read(p,'snapshot'),/Not saved/);
});
test('a cleanup refreshes the displayed mode even if a different mode is selected but unavailable',async t=>{
 const db=new IDBFactory(),first=open(t,development,db,{sync:true}),second=open(t,library,db,{sync:true});
 await seed(first.cache);
 const p=first.mount(),other=second.mount();
 for(const panel of [p,other])panel.querySelector('[data-role=settings]').open=true;
 await until(()=>!action(other,'clear-history').disabled&&read(p,'local-storage').includes('4 readings'));
 assert.equal(read(p,'total-change'),'+10');
 field(p,'include-villages').click();
 await action(other,'clear-history').onclick();
 await until(()=>read(p,'local-storage').includes('1 reading'));
 assert.equal(read(p,'total-change'),undefined);
 assert.ok(!field(p,'include-villages').checked);
 assert.ok(action(p,'quick-refresh').disabled);
 assert.deepEqual([...first.calls,...second.calls],[]);
});
for(const outcome of ['failed','superseded'])test('a '+outcome+' tab reread cannot leave deleted changes displayed',async t=>{
 const {cache,w,mount}=open(t,library);
 let channel;
 w.BroadcastChannel=class{
  constructor(){channel=this;}
  postMessage(){}
  close(){}
 };
 await seed(cache);
 const p=mount();
 await until(()=>!action(p,'quick-refresh').disabled);
 assert.equal(read(p,'total-change'),'+10');
 await cache.clearHistory(base,{fullLoadedAt:stamp});
 let finish;
 const original=cache.read;
 cache.read=()=>new Promise((resolve,reject)=>{finish=outcome==='failed'?()=>reject(Error('Read failed')):resolve;});
 channel.onmessage({data:'cleanup:villages'});
 cache.read=original;
 if(outcome==='superseded')field(p,'include-villages').click();
 finish();
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(read(p,'total-change'),undefined);
 assert.equal(read(p,'points-change'),undefined);
 assert.equal(read(p,'player-points'),'100');
});
test('a legacy cleanup for a different mode preserves the displayed previous full reading',async t=>{
 const {cache,w,mount}=open(t,library);
 let channel;
 w.BroadcastChannel=class{constructor(){channel=this;}postMessage(){}close(){}};
 await seed(cache);
 await cache.write(base,[row(19)],stamp-day,{complete:true,includeVillages:false});
 const p=mount();
 await until(()=>!action(p,'quick-refresh').disabled);
 await cache.clearHistory(base,{includeVillages:false,fullLoadedAt:stamp-day});
 const original=cache.read;
 let readback;
 cache.read=(...args)=>readback=original(...args);
 channel.onmessage({data:'cleanup'});
 await readback;
 assert.equal(read(p,'total-change'),'+10');
 assert.equal(read(p,'points-change'),'+10');
});
test('a local cleanup installs a newer Quick reading missed by this tab',async t=>{
 t.mock.method(Date,'now',()=>stamp+4*hour);
 const {cache,mount,calls}=open(t,library);
 await seed(cache);
 await cache.writeQuick(base,[row(120)],stamp+hour,{fullLoadedAt:stamp});
 const p=mount();
 p.querySelector('[data-role=settings]').open=true;
 await until(()=>!action(p,'clear-history').disabled);
 assert.equal(read(p,'points-change'),'+20');
 await cache.writeQuick(base,[row(150)],stamp+2*hour,{fullLoadedAt:stamp});
 const original=cache.read;
 cache.read=async()=>{throw Error('Read failed');};
 await action(p,'clear-history').onclick();
 assert.equal((await original(base)).quick.rows[0].points,150);
 assert.equal(read(p,'total-change'),undefined);
 assert.equal(read(p,'points-change'),'+50');
 assert.deepEqual(calls,[]);
});
test('a late Full Refresh cannot hide a newer full snapshot from a different tab',async t=>{
 let now=stamp+hour;
 t.mock.method(Date,'now',()=>now);
 const db=new IDBFactory();
 let finish;
 const a=open(t,development,db,{loader:()=>new Promise(resolve=>{finish=()=>resolve([row(120)]);})});
 const b=open(t,library,db,{loader:async()=>[row(180)]});
 await seed(a.cache);
 const first=a.mount(),second=b.mount();
 await until(()=>!action(first,'quick-refresh').disabled&&!action(second,'quick-refresh').disabled);
 const loading=action(first,'refresh').onclick();
 await until(()=>!!finish);
 now+=hour+1;
 await action(second,'refresh').onclick();
 now+=5000;finish();await loading;
 const saved=await a.cache.read(base);
 assert.equal(saved.rows[0].total,190);
 assert.equal(saved.previous.loadedAt,stamp);
 await until(()=>read(first,'total-change')==='+80');
 assert.deepEqual(a.calls,[],'the expired owner synchronizes locally without starting any exports');
 assert.equal(action(first,'refresh').disabled,true,'the other tab’s hourly start remains active');
});
test('Quick, full and map writes use committed starts even when completion order differs',async t=>{
 const {cache,w}=open(t,library);
 await cache.write(base,[row(15)],stamp,{complete:true});
 await cache.writeQuick(base,[row(33)],stamp+3*hour,{fullLoadedAt:stamp,startedAt:stamp+2*hour});
 await cache.clearHistory(base,{fullLoadedAt:stamp});
 await assert.rejects(cache.writeQuick(base,[row(25)],stamp+4*hour,{fullLoadedAt:stamp,startedAt:stamp+hour}),
  {code:'STALE_RANKING_SNAPSHOT'});
 await assert.rejects(cache.write(base,[row(25)],stamp+4*hour,{complete:true,startedAt:stamp+hour}),
  {code:'STALE_RANKING_SNAPSHOT'});
 assert.equal((await cache.read(base)).quick.rows[0].points,33);
 // A newer start remains valid even when it started before the first result was saved.
 await cache.write(base,[row(44)],stamp+4*hour,{complete:true,startedAt:stamp+3*hour});
 assert.equal((await cache.read(base)).rows[0].points,44);
 const map=library.createContinentCache(w);
 const newer={continents:['55'],players:{1:['55']}},older={continents:['44'],players:{1:['44']}};
 await map.write(base,newer,stamp+3*hour,{startedAt:stamp+2*hour});
 await assert.rejects(map.write(base,older,stamp+4*hour,{startedAt:stamp+hour}),{code:'STALE_MAP_SNAPSHOT'});
 assert.deepEqual((await map.read(base)).continents,['55']);
});
test('a missed ranking read retries once on focus and clears its timeout notice',async t=>{
 const {cache,mount,w,calls}=open(t,library);
 await seed(cache);
 const readCache=cache.read;let reads=0;
 cache.read=(...args)=>++reads===1?Promise.reject(Error('Ranking cache read timed out.')):readCache(...args);
 const p=mount();
 await until(()=>read(p,'cache-notice').includes('timed out'));
 assert.equal(reads,1);
 w.dispatchEvent(new w.Event('focus'));
 await until(()=>read(p,'points-change')==='+10');
 assert.equal(read(p,'cache-notice'),'');
 w.dispatchEvent(new w.Event('focus'));
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(reads,2);
 assert.deepEqual(calls,[]);
});
test('a missed Quick notification rereads local data on focus without polling',async t=>{
 const db=new IDBFactory(),a=open(t,development,db,{sync:true}),b=open(t,library,db,{sync:true});
 await seed(a.cache);
 const p=a.mount(),other=b.mount();
 await until(()=>!action(p,'quick-refresh').disabled&&!action(other,'quick-refresh').disabled);
 const original=a.cache.read;let reads=0;
 a.cache.read=(...args)=>++reads===1?Promise.reject(Error('Read failed')):original(...args);
 await action(other,'quick-refresh').onclick();
 await until(()=>read(p,'cache-notice').includes('Read failed'));
 assert.equal(reads,1);
 a.w.dispatchEvent(new a.w.Event('focus'));
 await until(()=>read(p,'points-change')==='+52');
 assert.equal(reads,2);
 assert.deepEqual(a.calls,[]);
});
test('closing during a confirmed cleanup still notifies the other open tab after commit',async t=>{
 const db=new IDBFactory(),a=open(t,development,db,{sync:true}),b=open(t,library,db,{sync:true});
 await seed(a.cache);
 const p=a.mount(),other=b.mount();
 p.querySelector('[data-role=settings]').open=true;
 await until(()=>!action(p,'clear-history').disabled&&read(other,'total-change')==='+10');
 const clearing=action(p,'clear-history').onclick();
 action(p,'close').click();
 await clearing;
 assert.equal((await b.cache.read(base)).previous,undefined);
 await until(()=>read(other,'total-change')===undefined);
 assert.deepEqual([...a.calls,...b.calls],[]);
});
test('quota recovery clears older saved history without sacrificing an unsaved full result',async t=>{
 t.mock.method(Date,'now',()=>stamp+3*hour);
 const {cache,w,mount,calls}=open(t,library,new IDBFactory(),{loader:async()=>[row(152)]});
 await seed(cache);
 await cache.writeQuick(base,[row(117)],stamp+hour,{fullLoadedAt:stamp});
 await cache.write(base,[row(18)],stamp-day,{complete:true,includeVillages:false});
 const p=mount(),clear=action(p,'clear-history');
 p.querySelector('[data-role=settings]').open=true;
 await until(()=>!clear.disabled&&!action(p,'refresh').disabled);
 cache.write=async()=>{throw Error('Storage quota reached');};
 await action(p,'refresh').onclick();
 await until(()=>!clear.disabled);
 assert.match(read(p,'local-storage'),/5 readings/);
 w.confirm=message=>{assert.match(message,/unsaved/i);return true;};
 await clear.onclick();
 await until(()=>read(p,'local-storage').includes('2 readings'));
 assert.ok(clear.disabled);
 const saved=await cache.read(base);
 assert.equal(saved.previous,undefined);
 assert.equal(saved.rows[0].points,100);
 assert.equal(saved.quick.rows[0].points,117);
 assert.equal((await cache.read(base,{includeVillages:false})).rows[0].points,18);
 assert.equal(read(p,'total-change'),'+52');
 assert.equal(read(p,'points-change'),'+52');
 assert.match(read(p,'snapshot'),/Not saved/);
 assert.equal(calls.length,6);
});
for(const retry of [false,true])test('a cleanup queued during Full Refresh preserves the newly committed comparison'+(retry?' after a read timeout':''),async t=>{
 t.mock.method(Date,'now',()=>stamp+2*hour);
 const db=new IDBFactory(),other=open(t,library,db);
 let release,channel;
 const {w,mount,cache}=open(t,development,db,{loader:()=>new Promise(resolve=>{release=()=>resolve([row(152)]);})});
 w.BroadcastChannel=class{constructor(){channel=this;}postMessage(){}close(){}};
 await seed(cache);
 const p=mount();
 p.querySelector('[data-role=settings]').open=true;
 await until(()=>!action(p,'clear-history').disabled&&!action(p,'refresh').disabled);
 const loading=action(p,'refresh').onclick();
 await until(()=>!!release);
 await other.cache.clearHistory(base,{fullLoadedAt:stamp});
 const original=cache.read;let reads=0;
 if(retry)cache.read=(...args)=>++reads===1?Promise.reject(Error('Ranking cache read timed out.')):original(...args);
 channel.onmessage({data:'cleanup:villages'});
 release();await loading;
 if(retry){
  await until(()=>read(p,'cache-notice').includes('timed out'));
  w.dispatchEvent(new w.Event('focus'));
  await until(()=>read(p,'cache-notice')==='');
  assert.equal(reads,2);
 }
 await until(()=>read(p,'local-storage').includes('2 readings')&&!action(p,'clear-history').disabled);
 assert.equal((await cache.read(base)).previous.loadedAt,stamp);
 assert.equal(read(p,'total-change'),'+52');
 assert.equal(read(p,'points-change'),'+52');
});
test('a committed cleanup invalidates displayed deltas even when cache readback fails',async t=>{
 const {cache,mount}=open(t,library);
 await seed(cache);
 const p=mount();
 p.querySelector('[data-role=settings]').open=true;
 await until(()=>!action(p,'clear-history').disabled);
 assert.equal(read(p,'total-change'),'+10');
 const readCache=cache.read;
 cache.read=async()=>{throw Error('Read failed');};
 await action(p,'clear-history').onclick();
 assert.equal((await readCache(base)).previous,undefined);
 assert.equal(read(p,'total-change'),undefined);
 await until(()=>read(p,'local-storage').includes('1 reading'));
 assert.ok(action(p,'clear-history').disabled);
});
test('last-full statistics require comparable scores in the underlying full snapshot',async t=>{
 for(const overlay of [true,false]){
  const {cache,mount}=open(t,library);
  const old=row(35);
  for(const field of ['points','oda','odd','ods','odTotal'])old[field]=null;
  await cache.write(base,[old],stamp-day,{complete:true});
  if(overlay)await cache.writeQuick(base,[row(55)],stamp,{fullLoadedAt:stamp-day});
  else await cache.write(base,[row(55)],stamp,{complete:true});
  const p=mount();
  p.querySelector('[data-role=record-info]').open=true;
  const dates=()=>p.querySelectorAll('[data-role=periods] span');
  await until(()=>dates().length===12);
  assert.equal(dates()[2].textContent,'Unavailable');
  assert.equal(read(p,'points-change'),undefined);
  assert.equal(read(p,'total-change'),overlay?undefined:'+20');
  action(p,'close').click();
 }
});
test('changing pages can restore the wider layout after a page of wider scores',async t=>{
 const {cache,mount,w}=open(t,development);
 const rows=Array.from({length:26},(_,i)=>({...row(100-i),id:String(i+1)}));
 await cache.write(base,rows,stamp,{complete:true});
 Object.defineProperties(w.HTMLElement.prototype,{
  clientWidth:{configurable:true,get(){return this.dataset.role==='ranking-scroll'?704:0;}},
  scrollWidth:{configurable:true,get(){
   if(this.dataset.role!=='ranking-scroll')return 0;
   const table=this.querySelector('table');
   if(table.dataset.fit==='stack')return 704;
   return table.tBodies[0].rows.length===1?760:700;
  }}
 });
 const p=mount();await until(()=>!action(p,'quick-refresh').disabled);
 const table=p.querySelector('[data-role=ranking-table]');
 assert.equal(table.dataset.fit,undefined);
 action(p,'next').click();assert.equal(table.dataset.fit,'stack');
 action(p,'previous').click();
 assert.equal(table.dataset.fit,undefined);assert.equal(table.tHead.hidden,false);
 assert.equal(table,p.querySelector('[data-role=ranking-table]'));
});

test('layout wraps percentages before stacking, keeps every score and restores headings on resize',async t=>{
 const {cache,mount,w,calls}=open(t,development);
 let width=804,measure;
 w.ResizeObserver=class{constructor(fn){measure=fn;}observe(){}disconnect(){}};
 Object.defineProperties(w.HTMLElement.prototype,{
  clientWidth:{configurable:true,get(){return this.dataset.role==='ranking-scroll'?width:0;}},
  scrollWidth:{configurable:true,get(){
   if(this.dataset.role!=='ranking-scroll')return 0;
   const fit=this.querySelector('table').dataset.fit;
   return ({compact:800,tight:720,stack:width})[fit]||930;
  }}
 });
 await seed(cache);
 const p=mount();
 await until(()=>!action(p,'quick-refresh').disabled);
 const table=p.querySelector('[data-role=ranking-table]'),button=p.querySelector('[data-role=stack-controls]');
 assert.equal(table.dataset.fit,'compact');
 width=760;measure();assert.equal(table.dataset.fit,'tight');
 width=360;measure();assert.equal(table.dataset.fit,'stack');
 assert.equal(table.tHead.hidden,true);assert.equal(button.hidden,false);
 const cells=table.tBodies[0].rows[0].cells;
 assert.equal(cells.length,12);assert.equal(cells[11].dataset.caption,'OD total');
 button.click();assert.equal(table.tHead.hidden,false);
 width=1000;measure();assert.equal(table.dataset.fit,undefined);
 assert.ok(button.hidden);assert.equal(table.tHead.hidden,false);assert.deepEqual(calls,[]);
});
