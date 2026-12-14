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
 w.indexedDB=indexedDB;w.game_data={player:{id:1,ally:2},village:{x:500,y:500}};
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
  source.mount(w,cache);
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
   assert.ok(read(p,'snapshot-comparison').includes(new Date(stamp-Number(period)*day).toLocaleString()));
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
