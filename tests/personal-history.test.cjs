'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const {IDBFactory,IDBObjectStore}=require('fake-indexeddb');
const source=['core','today','personal-history'].map(name=>fs.readFileSync(__dirname+'/../src/shared/'+name+'.js','utf8')).join('\n');
const {createPersonalHistory,pairPersonalToday}=vm.runInThisContext('(function(){'+source+'\nreturn {createPersonalHistory,pairPersonalToday};})()');
const dbName='sg-combined-records:personal-history:v1';
const url='https://world.invalid/game.php?village=7&screen=ranking&mode=in_a_day';
const today='2028-03-01';
function page(indexedDB=new IDBFactory(),id=42,world='en1'){
 const clock={textContent:'01/03/2028'};
 const w={indexedDB,location:{href:url},game_data:{world,player:{id,name:'Private name'}},
  document:{getElementById:name=>name==='serverDate'?clock:null}};
 const history=()=>createPersonalHistory(w,world);
 return {w,clock,history};
}
function sample(time='13:00:00',score=50,date=today,times={}){
 const serverTimes={scavenge:time,loot:time,villages:time,...times};
 return {date,time:serverTimes.loot===time?time:serverTimes.loot+'–'+time,loot:10,scavenge:score,villages:0,total:score+10,serverTimes};
}
async function raw(indexedDB,operation){
 const db=await new Promise((resolve,reject)=>{
  const req=indexedDB.open(dbName,1);
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
 });
 try{return await new Promise((resolve,reject)=>{
  const tx=db.transaction('observations','readwrite'),request=operation(tx.objectStore('observations'));
  tx.oncomplete=()=>resolve(request.result);tx.onabort=()=>reject(tx.error);
 });}finally{db.close();}
}

test('complete readings use the final category hour and keep only scores and server timestamps',async()=>{
 const {w,history}=page(),h=history();
 const input=pairPersonalToday(new Map([['scavenge',50,'13:00:00'],['loot_res',10,'12:59:59'],['loot_vil',0,'13:00:00']]
  .map(([type,value,time])=>[type,{type,value,time,date:today}])));
 assert.equal(Object.keys(input).includes('serverTimes'),false);
 input.name='Private name';input.href=url;
 const expected=sample('13:00:00',50,today,{loot:'12:59:59'});
 const first=sample('12:45:00',30);
 await h.save(first);
 assert.deepEqual(await h.save(input),[first,expected]);
 const later=sample('13:15:00',80);
 assert.deepEqual(await h.save(later),[first,later]);
 assert.deepEqual(await history().save(expected),[first,later]);
 assert.deepEqual(await raw(w.indexedDB,s=>s.getAll()),[[first,later]]);
 assert.deepEqual(await raw(w.indexedDB,s=>s.getAllKeys()),[['en1','42']]);
});

test('same-world tabs serialize writes without losing hours or rolling back a category',async()=>{
 const {history}=page();
 const early=sample('08:15:00',12),late=sample('09:10:00',28),latest=sample('09:30:00',37);
 await Promise.all([history().save(early),history().save(latest),history().save(late)]);
 assert.deepEqual(await history().read(),[early,latest]);
 const overlap=sample('09:31:00',38,today,{loot:'09:29:00'});
 assert.deepEqual(await history().save(overlap),[early,latest]);
});

test('the 31-day server calendar window spans leap day and protects a newer tab at midnight',async()=>{
 const {w,history}=page(),h=history();
 await h.read();
 const day=86400000;
 const rows=Array.from({length:744},(_,i)=>sample(String(i%24).padStart(2,'0')+':00:00',i,
  new Date(Date.parse(today)-(31-Math.floor(i/24))*day).toISOString().slice(0,10)));
 await raw(w.indexedDB,s=>s.put(rows,['en1','42']));
 const kept=await h.read();
 assert.equal(kept.length,720);assert.equal(kept[0].date,'2028-01-31');assert.equal(kept.at(-1).date,'2028-02-29');
 const next=sample('00:00:01',0);
 assert.equal((await h.save(next)).length,721);
 const old=page(w.indexedDB);old.clock.textContent='29/02/2028';
 await old.history().save(sample('23:59:59',999,'2028-02-29'));
 assert.deepEqual(await h.read(),[...kept,next]);
 assert.equal((await raw(w.indexedDB,s=>s.get(['en1','42']))).length,721);
});

test('fragments, cached replays, inconsistent scores and malformed storage cannot manufacture history',async()=>{
 const {w,history}=page(),h=history(),value=sample();
 await h.save(value);
 const invalid=[null,{pageOnly:true},{mixed:true},{cached:true},{date:'2028-02-29'},{date:'2028-02-31'},
  {serverTimes:undefined},{serverTimes:{...value.serverTimes,loot:'24:00:00'}},{time:'13:10:00'},
  {villages:-1},{total:89},{scavenge:Number.MAX_SAFE_INTEGER,total:Number.MAX_SAFE_INTEGER+10}];
 for(const changes of invalid)assert.deepEqual(await h.save(changes&&{...sample('14:00:00'),...changes}),[value]);
 await raw(w.indexedDB,s=>s.put([null,{...value,total:-1},value,{...value,time:'99:00:00'}],['en1','42']));
 assert.deepEqual(await h.read(),[value]);
});

test('clear needs no prior reading or clock and deletes only this world and player',async()=>{
 const a=page(),b=page(a.w.indexedDB,99),c=page(a.w.indexedDB,42,'en2');
 for(const f of [a,b,c])await f.history().save(sample());
 a.clock.textContent='';
 assert.deepEqual(await a.history().read(),[]);
 assert.equal(await a.history().clear(),true);
 a.clock.textContent='01/03/2028';
 assert.deepEqual(await a.history().read(),[]);
 for(const f of [b,c])assert.deepEqual(await f.history().read(),[sample()]);
});

test('sitter, missing identity and an unverified day cannot read or save personal scores',async()=>{
 for(const change of [f=>{f.w.location.href+='&t=7';},f=>{delete f.w.game_data.player.id;},
  f=>{f.w.game_data.world='en2';},f=>{f.clock.textContent='…';}]){
  const f=page();change(f);const h=f.history();
  assert.deepEqual(await h.read(),[]);assert.deepEqual(await h.save(sample()),[]);
  if(f.clock.textContent!=='…')assert.equal(await h.clear(),false);
  assert.deepEqual(await f.w.indexedDB.databases(),[]);
 }
});

test('late identity changes suppress pending reads and roll back writes and clears',async t=>{
 const f=page(),h=f.history();
 await h.save(sample());
 for(const [operation,method] of [['read','get'],['save','put'],['clear','delete']]){
  const original=IDBObjectStore.prototype[method];
  const mock=t.mock.method(IDBObjectStore.prototype,method,function(...args){
   const req=original.apply(this,args);
   req.addEventListener('success',()=>{f.w.game_data.player.id=43;},{once:true});
   return req;
  });
  assert.deepEqual(await h[operation](sample('14:00:00')),operation==='clear'?false:[]);
  mock.mock.restore();f.w.game_data.player.id=42;
  assert.deepEqual(await h.read(),[sample()]);
 }
});

test('blocked, missing or stalled storage rejects promptly and never starts late work',async t=>{
 const f=page(undefined);
 f.w.indexedDB=undefined;
 await assert.rejects(f.history().read(),/storage/i);
 const request={};f.w.indexedDB={open:()=>request};
 const blocked=f.history().save(sample());request.onblocked();
 await assert.rejects(blocked,/blocked/i);
 t.mock.timers.enable({apis:['setTimeout']});
 const stalled=f.history().clear();
 const rejected=assert.rejects(stalled,/time/i);
 t.mock.timers.tick(10000);await rejected;
 let closed=false;
 request.result={close(){closed=true;},transaction(){assert.fail('late transaction');}};
 request.onsuccess();assert.ok(closed);
});
