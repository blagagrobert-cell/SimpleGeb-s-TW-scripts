'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {indexedDB}=require('fake-indexeddb');
const file=__dirname+'/../src/shared/continents.js';
const source=fs.existsSync(file)?fs.readFileSync(file,'utf8'):'';
const api=vm.runInNewContext('(function(){'+source+'\nreturn {parseContinentVillages:typeof parseContinentVillages==="function"?parseContinentVillages:undefined,loadContinents:typeof loadContinents==="function"?loadContinents:undefined,createContinentCache:typeof createContinentCache==="function"?createContinentCache:undefined};})()', {URL,AbortController,TextDecoder,setTimeout,clearTimeout});
const plain=x=>JSON.parse(JSON.stringify(x));
const row=(id,x,y,owner)=>[id,'Town+gate',x,y,owner,113,21].join(',');
const data=[row(1,99,0,123),row(2,499,599,123),row(3,999,999,0),row(4,400,500,456)].join('\r\n')+'\r\n';
const expected={continents:['00','54','99'],players:{123:['00','54'],456:['54']}};
const url='https://en159.tribalwars.net/map/village.txt';
const response=(body=data,overrides={})=>({ok:true,status:200,url,redirected:false,headers:{get:()=>null},text:async()=>body,...overrides});
test('parses all villages, sorts deduplicated memberships and includes barbarians',()=>{
 assert.equal(typeof api.parseContinentVillages,'function');
 assert.deepEqual(plain(api.parseContinentVillages(data)),expected);
 assert.deepEqual(plain(api.parseContinentVillages(row(1,100,900,0))),{continents:['91'],players:{}});
});
test('rejects malformed, duplicate, empty, HTML and invalid full exports',()=>{
 for(const bad of ['', '<html>login</html>',data+'\n',data+row(1,1,1,1),row(1,1000,1,1),row(1,-1,1,1),row(0,1,1,1),row(1,1,1,'__proto__'),row(1,1,1,1)+',9','1,Town,1,1,1,113','1,Town,1.5,1,1,113,21','1,Town,1,1,01,113,21','1,<html>,1,1,1,113,21','1,Town,1,1,1,no,21']) assert.throws(()=>api.parseContinentVillages(bad));
});
test('load performs exactly one public request without context or retries',async()=>{
 let calls=0;
 const index=await api.loadContinents({url,fetch:async(target,options)=>{
  calls++;assert.equal(target,url);assert.equal(options.credentials,'same-origin');assert.equal(options.cache,'no-store');assert.equal(options.redirect,'error');return response();
 }});
 assert.equal(calls,1);assert.deepEqual(plain(index),expected);
 for(const bad of [response(data,{ok:false,status:500}),response(data,{redirected:true}),response(data,{url:'https://other.invalid/map/village.txt'}),response('<html>login</html>'),response(data,{headers:{get:()=> 'text/html'}})]) await assert.rejects(api.loadContinents({url,fetch:async()=>bad}));
 for(const bad of [url+'?village=1','https://en159.tribalwars.net/game.php','https://user:pass@en159.tribalwars.net/map/village.txt']) await assert.rejects(api.loadContinents({url:bad,fetch:async()=>{throw Error('must not fetch');}}));
});
test('load deadline and cancellation cover stalled body and ignore late data',async()=>{
 const controller=new AbortController();
 const stalled=()=>response('',{text:()=>new Promise(()=>{})});
 await assert.rejects(api.loadContinents({url,fetch:async()=>stalled(),timeoutMs:10}),/time/i);
 const loading=api.loadContinents({url,fetch:async()=>stalled(),signal:controller.signal});
 controller.abort();await assert.rejects(loading,/cancel|abort/i);
 const already=new AbortController();already.abort();
 let calls=0;await assert.rejects(api.loadContinents({url,signal:already.signal,fetch:async()=>{calls++;return response();}}));assert.equal(calls,0);
});
test('streamed body rejects oversized data and is cancelled',async()=>{
 let cancelled=false;
 const reader={read:async()=>({done:false,value:new Uint8Array(1024*1024)}),cancel:async()=>{cancelled=true;},releaseLock(){}};
 await assert.rejects(api.loadContinents({url,fetch:async()=>response('',{body:{getReader:()=>reader}})}),/large|size/i);
 assert.equal(cancelled,true);
});
test('cache persists only sanitized membership snapshots and isolates origins',async()=>{
 const cache=api.createContinentCache({indexedDB,setTimeout,clearTimeout});
 const index={...expected,url:'secret',coordinates:[1,2],players:{...expected.players}};
 const snapshot=await cache.write(url+'?village=1',index,1700000000000);
 assert.deepEqual(plain(snapshot),{schema:1,world:'https://en159.tribalwars.net',loadedAt:1700000000000,...expected});
 assert.deepEqual(plain(await cache.read('https://en159.tribalwars.net/game.php?screen=ranking')),plain(snapshot));
 assert.equal(await cache.read('https://other.invalid'),null);
 for(const bad of [{...expected,continents:['54','00','99']},{...expected,continents:['00','00','99']},{...expected,players:{123:['01']}},{...expected,players:{0:['00']}},{...expected,players:{123:['00','00']}},{...expected,players:JSON.parse('{"__proto__":["00"]}')}]) await assert.rejects(cache.write(url,bad,1700000000001));
 await assert.rejects(cache.write(url,expected,NaN));
 assert.deepEqual(plain(await cache.read(url)),plain(snapshot));
 const controller=new AbortController();controller.abort();await assert.rejects(cache.write(url,expected,1700000000001,{signal:controller.signal}));
});
test('cache fails closed for unavailable storage and corrupt saved snapshots',async()=>{
 await assert.rejects(api.createContinentCache({setTimeout,clearTimeout}).read(url));
 const cache=api.createContinentCache({indexedDB,setTimeout,clearTimeout});
 await cache.write(url,expected,1700000000000);
 const db=await new Promise((resolve,reject)=>{const request=indexedDB.open('sg-combined-continent-cache',1);request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});
 await new Promise((resolve,reject)=>{const tx=db.transaction('snapshots','readwrite');tx.objectStore('snapshots').put({schema:1,world:'https://other.invalid',loadedAt:1700000000000,...expected},new URL(url).origin);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});db.close();
 assert.equal(await cache.read(url),null);
});

test('stream timeout cancels its reader and network failures are not retried',async()=>{
 let cancelled=false,calls=0;
 const reader={read:()=>new Promise(()=>{}),cancel:async()=>{cancelled=true;},releaseLock(){}};
 await assert.rejects(api.loadContinents({url,fetch:async()=>response('',{body:{getReader:()=>reader}}),timeoutMs:10}),/time/i);
 assert.equal(cancelled,true);
 await assert.rejects(api.loadContinents({url,fetch:async()=>{calls++;throw Error('offline');}}),/offline/);
 assert.equal(calls,1);
});
test('cache validates corrupt IDs, memberships, timestamps and strips unknown stored fields',async()=>{
 const cache=api.createContinentCache({indexedDB,setTimeout,clearTimeout});
 const valid={schema:1,world:new URL(url).origin,loadedAt:1700000000000,...expected};
 const db=await new Promise((resolve,reject)=>{const request=indexedDB.open('sg-combined-continent-cache',1);request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});
 async function put(snapshot){await new Promise((resolve,reject)=>{const tx=db.transaction('snapshots','readwrite');tx.objectStore('snapshots').put(snapshot,new URL(url).origin);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});}
 for(const bad of [{...valid,loadedAt:0},{...valid,loadedAt:Infinity},{...valid,schema:2},{...valid,continents:['00','99','54']},{...valid,players:{123:['00','42']}},{...valid,players:{0:['00']}}]) {
  await put(bad);assert.equal(await cache.read(url),null);
 }
 await put({...valid,names:['secret'],url:'secret',coordinates:[1,2]});
 assert.deepEqual(plain(await cache.read(url)),valid);
 db.close();
});

test('rejects unsolicited partial export responses even with complete CSV rows',async()=>{
 for(const bad of [response(data,{status:206}),response(data,{headers:{get:key=>key==='content-range'?'bytes 0-99/999':null}})]) await assert.rejects(api.loadContinents({url,fetch:async()=>bad}));
});

for(const artifact of ['../scripts/combined-records.js','../scripts/library/combined-records.js']) {
 test('generated edition exposes working continent service: '+artifact,async()=>{
  const built=require(artifact);
  assert.deepEqual(plain(built.parseContinentVillages(data)),expected);
  let calls=0;
  const loaded=await built.loadContinents({url,fetch:async(target,options)=>{
   calls++;assert.equal(target,url);assert.equal(options.credentials,'same-origin');assert.equal(options.cache,'no-store');return response();
  }});
  assert.equal(calls,1);assert.deepEqual(plain(loaded),expected);
  await assert.rejects(built.loadContinents({url,fetch:async()=>response(data,{status:206})}));
  const cache=built.createContinentCache({indexedDB,setTimeout,clearTimeout});
  const saved=await cache.write(url,loaded,1700000000000);
  assert.deepEqual(plain(await cache.read(url)),plain(saved));
 });
}

