'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {IDBFactory}=require('fake-indexeddb');
const library=require('../scripts/library/combined-records.js');
const base='https://world.invalid/game.php?screen=ranking&mode=in_a_day';
const row={id:'1',name:'Player',loot:10,scavenge:10,villages:1,total:20,points:10,
 lootDate:'today',scavengeDate:'today',villagesDate:'today'};
const old=Date.UTC(2025,0,1);

async function fixture(t,fetch){
 const dom=new JSDOM('<div id="content_value"></div>',{url:base});
 const w=dom.window;
 t.after(()=>w.close());
 w.indexedDB=new IDBFactory();
 w.confirm=()=>true;
 w.fetch=fetch;
 const cache=library.createRankingCache(w);
 await cache.write(base,[row],old,{complete:true});
 library.mount(w,cache,async()=>[{...row,loot:50,total:60}]);
 const panel=w.document.querySelector('section');
 const action=name=>panel.querySelector('[data-action="'+name+'"]');
 for(let i=0;i<200&&action('quick-refresh').disabled;i++)await new Promise(r=>setImmediate(r));
 assert.equal(action('quick-refresh').disabled,false);
 for(const [name,value] of [['maximum-requests','3'],['request-interval','25']]){
  const field=panel.querySelector('[data-field="'+name+'"]');
  field.value=value;field.dispatchEvent(new w.Event('change'));
 }
 return {cache,action,status:()=>panel.querySelector('[role=status]').textContent};
}

for(const mode of ['refresh','quick-refresh'])for(const status of [401,403,429,503]){
 test(mode+' stops subsequent exports after '+status+(status===503?' with Retry-After':''),async t=>{
  const calls=[];
  let closed=0,request;
  const ui=await fixture(t,async(url,{signal})=>{
   const path=new URL(url).pathname;
   calls.push(path);
   if(path==='/map/player.txt')return {url,status:200,ok:true,text:async()=>'1,A,0,1,200,1'};
   request=signal;
   return {url,status,ok:false,headers:new Headers(status===503?{'Retry-After':'60'}:{}),
    body:{cancel:async()=>{closed++;}}};
  });
  await ui.action(mode).onclick();
  assert.deepEqual(calls,['/map/player.txt','/map/kill_att.txt']);
  assert.equal(request.aborted,true);
  assert.equal(closed,1);
  assert.match(ui.status(),new RegExp(String(status)));
  const saved=await ui.cache.read(base);
  assert.equal(saved.loadedAt,old);
  assert.equal(saved.rows[0].points,10);
  assert.equal(saved.quick,undefined);
  assert.equal(ui.action('refresh').disabled,true,'failure keeps the hourly allowance consumed');
 });
}

test('ordinary rejected exports release their bodies before the next read and do not discard complete rankings',async t=>{
 let active=0,peak=0,cancelled=0;
 const signals=[];
 const ui=await fixture(t,async(url,{signal})=>{
  signals.push(signal);peak=Math.max(peak,++active);
  const status=signals.length%2===1?404:200;
  return {url,status,ok:status===200,headers:new Headers({'Content-Type':'text/html'}),
   body:{cancel:async()=>{
    // Outlast the selected start interval to distinguish header-only rejection from release.
    await new Promise(resolve=>setTimeout(resolve,35));active--;cancelled++;
   }}};
 });
 await ui.action('refresh').onclick();
 assert.equal(signals.length,6);
 assert.ok(signals.every(signal=>signal.aborted));
 assert.equal(cancelled,6);
 assert.equal(active,0);
 assert.equal(peak,1,'these export reads are sequential, including body cancellation');
 const saved=await ui.cache.read(base);
 assert.equal(saved.rows[0].total,60);
 assert.equal(saved.rows[0].points,null);
});
