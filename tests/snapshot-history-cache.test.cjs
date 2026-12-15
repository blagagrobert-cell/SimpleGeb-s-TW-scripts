const {test}=require('node:test');
const assert=require('node:assert/strict');
const {IDBFactory}=require('fake-indexeddb');
const {createRankingCache}=require('../scripts/combined-records.js');
const base='https://en159.tribalwars.net/game.php?village=88&t=secret&screen=ranking&mode=in_a_day';
const stamp=Date.UTC(2026,11,2,12),world=new URL(base).origin;
const env=()=>({indexedDB:new IDBFactory(),setTimeout,clearTimeout});
const row=(total=100)=>({id:'1',name:'Player',classes:[],tribe:{id:'5',name:'Tribe',href:'https://private.invalid/?token=secret'},href:base,scavenge:total,loot:0,total,villages:3,scavengeDate:'yesterday',lootDate:'yesterday',villagesDate:'yesterday'});
function raw(e,mode,operation){return new Promise((resolve,reject)=>{const open=e.indexedDB.open('sg-combined-ranking-cache',1);open.onsuccess=()=>{const db=open.result,tx=db.transaction('snapshots',mode);let value;const request=operation(tx.objectStore('snapshots'));request.onsuccess=()=>{value=request.result;};tx.oncomplete=()=>{db.close();resolve(value);};tx.onabort=()=>{db.close();reject(tx.error);};};open.onerror=()=>reject(open.error);});}
const write=(cache,total,time,includeVillages=true,signal)=>cache.write(base,[row(total)],time,{complete:true,includeVillages,signal});

test('atomic history retains only current and immediately previous complete normalized snapshots',async()=>{
 const e=env(),cache=createRankingCache(e);
 assert.deepEqual(await write(cache,100,stamp),{previous:undefined});
 const result=await write(cache,200,stamp+1);
 assert.equal(result.previous.rows[0].total,100);assert.equal(result.previous.rows[0].rank,1);
 await write(cache,300,stamp+2);const saved=await cache.read(base);
 assert.equal(saved.rows[0].total,300);assert.equal(saved.previous.rows[0].total,200);assert.equal(saved.previous.loadedAt,stamp+1);assert.equal(saved.previous.previous,undefined);
 const stored=await raw(e,'readonly',store=>store.get(world));
 assert.equal(stored.previous.rows[0].href,undefined);assert.equal(stored.previous.rows[0].tribe.href,undefined);assert.equal(stored.previous.previous,undefined);
 assert.doesNotMatch(JSON.stringify(stored),/secret|village=|private.invalid/);
});

test('history remains separate for world and village modes',async()=>{
 const cache=createRankingCache(env());await write(cache,100,stamp);await write(cache,150,stamp+1,false);await write(cache,200,stamp+2);
 assert.equal((await cache.read(base)).previous.rows[0].total,100);
 assert.equal((await cache.read(base,{includeVillages:false})).previous,undefined);
 const other=base.replace('en159','en158');assert.equal(await cache.read(other),null);
 await cache.write(other,[row(50)],stamp+3,{complete:true});assert.equal((await cache.read(other)).previous,undefined);
});

test('aborted or rejected writes cannot rotate the comparison baseline',async()=>{
 const e=env(),cache=createRankingCache(e);await write(cache,100,stamp);await write(cache,200,stamp+1);
 const control=new AbortController();control.abort();await assert.rejects(write(cache,300,stamp+2,true,control.signal),/cancel/i);
 await assert.rejects(cache.write(base,[row(300)],stamp+2,{complete:false}),/complete/i);
 const original=e.indexedDB.open.bind(e.indexedDB);
 e.indexedDB.open=(...args)=>{const request=original(...args);request.addEventListener('success',()=>{const db=request.result,transaction=db.transaction.bind(db);db.transaction=(...parameters)=>{const tx=transaction(...parameters);if(parameters[1]==='readwrite'){const objectStore=tx.objectStore.bind(tx);tx.objectStore=(name)=>{const store=objectStore(name),put=store.put.bind(store);store.put=(...values)=>{const pending=put(...values);pending.addEventListener('success',()=>tx.abort());return pending;};return store;};}return tx;};});return request;};
 await assert.rejects(write(cache,300,stamp+2));e.indexedDB.open=original;
 const saved=await cache.read(base);assert.equal(saved.rows[0].total,200);assert.equal(saved.previous.rows[0].total,100);
});

test('legacy current snapshots remain readable and invalid history is ignored',async()=>{
 const e=env(),cache=createRankingCache(e);await write(cache,100,stamp);
 const stored=await raw(e,'readonly',store=>store.get(world));delete stored.includeVillages;delete stored.previous;
 await raw(e,'readwrite',store=>store.put(stored,world));assert.equal((await cache.read(base)).previous,undefined);
 const next=await write(cache,200,stamp+1);assert.equal(next.previous.rows[0].total,100);
 const latest=await raw(e,'readonly',store=>store.get(world));latest.previous.rows[0].total=-1;
 await raw(e,'readwrite',store=>store.put(latest,world));const saved=await cache.read(base);assert.equal(saved.rows[0].total,200);assert.equal(saved.previous,undefined);
 latest.rows[0].total=-1;await raw(e,'readwrite',store=>store.put(latest,world));
 const result=await write(cache,300,stamp+2);assert.equal(result.previous,undefined);assert.equal((await cache.read(base)).rows[0].total,300);
});
