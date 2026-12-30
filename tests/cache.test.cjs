const {test} = require('node:test');
const assert = require('node:assert/strict');
const {IDBFactory} = require('fake-indexeddb');
const {createRankingCache} = require('../scripts/combined-records.js');
const base='https://en159.tribalwars.net/game.php?village=88&t=42&screen=ranking&mode=in_a_day';
const world=new URL(base).origin;
const dbName='sg-combined-ranking-cache';
const loadedAt=Date.UTC(2026,11,2,12);
function env() {return {indexedDB:new IDBFactory(),setTimeout,clearTimeout};}
function record(id='1',scavenge=100,loot=40) {
 return {id,name:'Player '+id,href:'https://old.invalid/?village=999&t=123',classes:['cosmetic-name','cosmetic-name-blue','hidden'],tribe:{id:'5',name:'Tribe',href:'https://old.invalid/?token=secret'},scavenge,loot,total:scavenge+loot,villages:2204,scavengeDate:'01.12.2026',lootDate:'yesterday',villagesDate:'30.11.2026',rank:999,game_data:{token:'never-store'},pending:{scavenge:false,loot:false,villages:false,total:false}};
}
function raw(env,mode,operation) {
 return new Promise((resolve,reject)=>{
  const request=env.indexedDB.open(dbName,1);
  request.onerror=()=>reject(request.error);
  request.onsuccess=()=>{
   const db=request.result,tx=db.transaction('snapshots',mode);let value;
   const result=operation(tx.objectStore('snapshots'));
   if(result)result.onsuccess=()=>{value=result.result;};
   tx.oncomplete=()=>{db.close();resolve(value);};
   tx.onabort=tx.onerror=()=>{db.close();reject(tx.error||new Error('raw aborted'));};
  };
 });
}
test('world cache persists only public fields and restores safe current-context links and ranks',async()=>{
 const browser=env(),cache=createRankingCache(browser);
 await cache.write(base,[record('2',10,20),record('1')],loadedAt,{complete:true});
 const stored=await raw(browser,'readonly',store=>store.get(world));
 assert.equal(stored.schema,1);assert.equal(stored.complete,true);assert.equal(stored.world,world);
 assert.doesNotMatch(JSON.stringify(stored),/href|village=|token|game_data|never-store|hidden/);
 const current=base.replace('village=88&t=42','village=77&t=9');
 const result=await createRankingCache(browser).read(current);
 assert.equal(result.loadedAt,loadedAt);
 assert.deepEqual(result.rows.map(row=>[row.id,row.total,row.rank]),[['1',140,1],['2',30,2]]);
 assert.equal(result.rows[0].lootDate,'yesterday');assert.equal(result.rows[0].villagesDate,'30.11.2026');
 const playerURL=new URL(result.rows[0].href),tribeURL=new URL(result.rows[0].tribe.href);
 assert.equal(playerURL.origin,world);assert.equal(playerURL.searchParams.get('village'),'77');assert.equal(playerURL.searchParams.get('t'),'9');
 assert.equal(tribeURL.searchParams.get('screen'),'info_ally');assert.deepEqual(result.rows[0].classes,['cosmetic-name','cosmetic-name-blue']);
});
test('worlds are isolated and an empty complete snapshot can replace a full snapshot',async()=>{
 const browser=env(),cache=createRankingCache(browser),other=base.replace('en159','en158');
 await cache.write(base,[record()],loadedAt,{complete:true});
 assert.equal(await cache.read(other),null);
 await cache.write(other,[record('7',50,70)],loadedAt+1000,{complete:true});
 assert.equal((await cache.read(base)).rows[0].id,'1');assert.equal((await cache.read(other)).rows[0].id,'7');
 const previous=await cache.read(base);
 await cache.write(base,[],loadedAt+2000,{complete:true});assert.deepEqual(await cache.read(base),{rows:[],loadedAt:loadedAt+2000,includeVillages:true,previous});
});
test('full and resource-only snapshots use isolated keys and retain their mode',async()=>{
 const browser=env(),cache=createRankingCache(browser);
 await cache.write(base,[record('1')],loadedAt,{complete:true});
 assert.equal(await cache.read(base,{includeVillages:false}),null);
 const resources={...record('2'),villages:0,villagesDate:'—'};
 await cache.write(base,[resources],loadedAt+1000,{complete:true,includeVillages:false});
 const full=await cache.read(base),resourceOnly=await cache.read(base,{includeVillages:false});
 assert.equal(full.rows[0].id,'1');assert.equal(full.includeVillages,true);assert.equal(full.loadedAt,loadedAt);
 assert.equal(resourceOnly.rows[0].id,'2');assert.equal(resourceOnly.includeVillages,false);assert.equal(resourceOnly.loadedAt,loadedAt+1000);
 const fullStored=await raw(browser,'readonly',store=>store.get(world));
 const resourceStored=await raw(browser,'readonly',store=>store.get(world+'|resources'));
 assert.equal(fullStored.includeVillages,true);assert.equal(resourceStored.includeVillages,false);assert.equal(resourceStored.world,world);
 await cache.write(base,[record('3')],loadedAt+2000,{complete:true,includeVillages:true});
 assert.equal((await cache.read(base)).rows[0].id,'3');assert.equal((await cache.read(base,{includeVillages:false})).rows[0].id,'2');
});
test('legacy snapshots without mode metadata remain full snapshots',async()=>{
 const browser=env(),cache=createRankingCache(browser);
 await cache.write(base,[record()],loadedAt,{complete:true});
 const legacy=await raw(browser,'readonly',store=>store.get(world));delete legacy.includeVillages;
 await raw(browser,'readwrite',store=>store.put(legacy,world));
 assert.equal((await cache.read(base)).includeVillages,true);
 assert.equal(await cache.read(base,{includeVillages:false}),null);
});
test('snapshot metadata must match its requested cache mode',async()=>{
 const browser=env(),cache=createRankingCache(browser);
 await cache.write(base,[record()],loadedAt,{complete:true});
 const full=await raw(browser,'readonly',store=>store.get(world));
 await raw(browser,'readwrite',store=>store.put({...full,includeVillages:false},world));
 assert.equal(await cache.read(base),null);
 for(const includeVillages of [true,undefined,'false',null,0]) {
  await raw(browser,'readwrite',store=>store.put({...full,includeVillages},world+'|resources'));
  assert.equal(await cache.read(base,{includeVillages:false}),null);
 }
 await raw(browser,'readwrite',store=>store.put({...full,includeVillages:'true'},world));
 assert.equal(await cache.read(base),null);
});
test('incomplete previews and invalid rows cannot overwrite a good complete cache',async()=>{
 const browser=env(),cache=createRankingCache(browser);await cache.write(base,[record()],loadedAt,{complete:true});
 for(const options of [undefined,{complete:false}]) await assert.rejects(cache.write(base,[record('2')],loadedAt+1,options),/complete/i);
 for(const rows of [[{...record(),pending:{loot:true}}],[{...record(),total:999}],[{...record(),loot:-1}],[record(),record()]]) await assert.rejects(cache.write(base,rows,loadedAt+1,{complete:true}),/invalid|duplicate|preview|complete/i);
 assert.equal((await cache.read(base)).loadedAt,loadedAt);
});
test('corrupt schema, foreign-world metadata, invalid numbers and duplicate IDs are ignored',async()=>{
 const browser=env(),cache=createRankingCache(browser);await cache.write(base,[record()],loadedAt,{complete:true});
 const good=await raw(browser,'readonly',store=>store.get(world));
 const sparse=[];sparse.length=1;
 const variants=[{...good,schema:99},{...good,complete:false},{...good,world:'https://en158.tribalwars.net'},{...good,loadedAt:'yesterday'},{...good,rows:[{...good.rows[0],villages:Infinity}]},{...good,rows:[{...good.rows[0],total:1}]},{...good,rows:[good.rows[0],good.rows[0]]},{...good,rows:sparse}];
 for(const bad of variants) {await raw(browser,'readwrite',store=>store.put(bad,world));assert.equal(await cache.read(base),null);}
 await raw(browser,'readwrite',store=>store.put({...good,rows:[{...good.rows[0],href:'javascript:bad()',classes:['hidden','cosmetic-name-red']}]},world));
 const safe=await cache.read(base);assert.ok(safe);assert.ok(safe.rows[0].href.startsWith(world+'/game.php'));assert.deepEqual(safe.rows[0].classes,['cosmetic-name-red']);
});
test('transaction abort and quota failures preserve the previous committed snapshot',async()=>{
 for(const failure of ['abort','quota']) {
  const browser=env(),cache=createRankingCache(browser);await cache.write(base,[record()],loadedAt,{complete:true});
  const factory=browser.indexedDB;
  browser.indexedDB={open(...args){const request=factory.open(...args);request.addEventListener('success',()=>{
   const db=request.result,transaction=db.transaction.bind(db);
   db.transaction=(...params)=>{const tx=transaction(...params);if(params[1]==='readwrite') {
    if(failure==='abort')queueMicrotask(()=>tx.abort());
    else {const objectStore=tx.objectStore.bind(tx);tx.objectStore=(...names)=>{const store=objectStore(...names);store.put=()=>{throw new DOMException('Quota exhausted','QuotaExceededError');};return store;};}
   }return tx;};
  });return request;}};
  await assert.rejects(cache.write(base,[record('2')],loadedAt+1,{complete:true}),/abort|quota/i);
  browser.indexedDB=factory;assert.equal((await cache.read(base)).loadedAt,loadedAt);assert.equal((await cache.read(base)).rows[0].id,'1');
 }
});
test('unavailable or blocked IndexedDB rejects promptly and a late opened connection is closed',async()=>{
 await assert.rejects(createRankingCache({setTimeout,clearTimeout}).read(base),/unavailable/i);
 let request,closed=0;
 const browser={setTimeout,clearTimeout,indexedDB:{open(){request={};queueMicrotask(()=>request.onblocked());return request;}}};
 await assert.rejects(createRankingCache(browser).read(base),/blocked/i);
 request.result={close(){closed++;}};request.onsuccess();assert.equal(closed,1);
});
test('cancellation before a write transaction commits preserves the previous snapshot',async()=>{
 const browser=env(),cache=createRankingCache(browser);await cache.write(base,[record()],loadedAt,{complete:true});
 const controller=new AbortController(),factory=browser.indexedDB;
 browser.indexedDB={open(...args){const request=factory.open(...args);request.addEventListener('success',()=>{
  const db=request.result,transaction=db.transaction.bind(db);
  db.transaction=(...params)=>{const tx=transaction(...params);if(params[1]==='readwrite') {
   const objectStore=tx.objectStore.bind(tx);tx.objectStore=(...names)=>{const store=objectStore(...names),put=store.put.bind(store);store.put=(...values)=>{const result=put(...values);result.addEventListener('success',()=>controller.abort());return result;};return store;};
  }return tx;};
 });return request;}};
 await assert.rejects(cache.write(base,[record('2')],loadedAt+1,{complete:true,signal:controller.signal}),/abort|cancel/i);
 browser.indexedDB=factory;assert.equal((await cache.read(base)).rows[0].id,'1');
 const preCancelled=new AbortController();preCancelled.abort();
 await assert.rejects(cache.write(base,[record('3')],loadedAt+2,{complete:true,signal:preCancelled.signal}),/abort|cancel/i);
 assert.equal((await cache.read(base)).rows[0].id,'1');
});
