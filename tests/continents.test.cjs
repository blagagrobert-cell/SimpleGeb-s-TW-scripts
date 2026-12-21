'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {indexedDB}=require('fake-indexeddb');
const source=['requests','continents'].map(name=>fs.readFileSync(__dirname+'/../src/shared/'+name+'.js','utf8')).join('\n');
const api=vm.runInNewContext('(function(){'+source+'\nreturn {parseContinentVillages,loadContinents,createContinentCache,nearestVillageDistances};})()', {URL,AbortController,TextDecoder,setTimeout,clearTimeout});
const plain=x=>JSON.parse(JSON.stringify(x));
const row=(id,x,y,owner)=>[id,'Town+gate',x,y,owner,113,21].join(',');
const data=[row(1,99,0,123),row(2,499,599,123),row(3,999,999,0),row(4,400,500,456)].join('\r\n')+'\r\n';
const legacy={continents:['00','54','99'],players:{123:['00','54'],456:['54']}};
const expected={...legacy,positions:{123:[99000,499599],456:[400500]}};
const url='https://en159.tribalwars.net/map/village.txt';
const response=(body=data,overrides={})=>({ok:true,status:200,url,redirected:false,headers:{get:()=>null},text:async()=>body,...overrides});
test('parses all villages, sorts deduplicated memberships and includes barbarians',()=>{
 assert.equal(typeof api.parseContinentVillages,'function');
 assert.deepEqual(plain(api.parseContinentVillages(data)),expected);
 assert.deepEqual(plain(api.parseContinentVillages(row(1,100,900,0))),{continents:['91'],players:{},positions:{}});
 assert.throws(()=>api.parseContinentVillages(data+row(5,99,0,456)),/duplicate/i);
});
test('nearest distances use the closest owned village and recompute for the current coordinates',()=>{
 const index=api.parseContinentVillages([row(1,0,0,23),row(2,999,999,23),row(3,3,4,42),row(4,1,1,0)].join('\n'));
 assert.deepEqual(plain(index.positions),{23:[0,999999],42:[3004]});
 const distances=api.nearestVillageDistances(index,0,0);
 assert.deepEqual(plain([...distances]),[['23',0],['42',5]]);
 const moved=api.nearestVillageDistances(index,'999','998');
 assert.equal(moved.get('23'),1);
 assert.equal(moved.get('42'),Math.sqrt(996**2+994**2));
 assert.equal(distances.get('23'),0);
 assert.equal(api.nearestVillageDistances(index,999,999).get('23'),0);
 assert.equal(api.nearestVillageDistances(index,2,3).get('42'),Math.sqrt(2));
});
test('missing map positions or invalid active coordinates never imply a zero distance',()=>{
 for(const index of [null,legacy,{positions:{}}])assert.equal(api.nearestVillageDistances(index,0,0).size,0);
 for(const bad of [null,undefined,'',false,[],NaN,Infinity,-1,1000,1.5,'1.5','2x']){
  assert.equal(api.nearestVillageDistances(expected,bad,0).size,0);
  assert.equal(api.nearestVillageDistances(expected,0,bad).size,0);
 }
});
test('rejects malformed, duplicate, empty, HTML and invalid full exports',()=>{
 for(const bad of ['', '<html>login</html>',data+'\n',data+row(1,1,1,1),row(1,1000,1,1),row(1,-1,1,1),row(0,1,1,1),row(1,1,1,'__proto__'),row(1,1,1,1)+',9','1,Town,1,1,1,113','1,Town,1.5,1,1,113,21','1,Town,1,1,01,113,21','1,<html>,1,1,1,113,21','1,Town,1,1,1,no,21']) assert.throws(()=>api.parseContinentVillages(bad));
});
test('successful map reads make one public request and invalid responses never retry',async()=>{
 let calls=0;
 const index=await api.loadContinents({url,fetch:async(target,options)=>{
  calls++;assert.equal(target,url);assert.equal(options.credentials,'same-origin');assert.equal(options.cache,'no-store');assert.equal(options.redirect,'manual');return response();
 }});
 assert.equal(calls,1);assert.deepEqual(plain(index),expected);
 for(const bad of [response(data,{ok:false,status:500}),response(data,{redirected:true}),response(data,{url:'https://other.invalid/map/village.txt'}),response('<html>login</html>'),response(data,{headers:new Headers({'Content-Type':'text/html'})}),response(data,{headers:new Headers({'Retry-After':'60'})})]){
  let attempts=0;
  await assert.rejects(api.loadContinents({url,fetch:async()=>{attempts++;return bad;}}));
  assert.equal(attempts,1);
 }
 for(const bad of [url+'?village=1','https://en159.tribalwars.net/game.php','https://user:pass@en159.tribalwars.net/map/village.txt']) await assert.rejects(api.loadContinents({url:bad,fetch:async()=>{throw Error('must not fetch');}}));
});
test('load deadline and cancellation cover stalled body and ignore late data',async()=>{
 const controller=new AbortController();
 const stalled=()=>response('',{text:()=>new Promise(()=>{})});
 let attempts=0;
 await assert.rejects(api.loadContinents({url,pace:async()=>{},fetch:async()=>{attempts++;return stalled();},timeoutMs:10}),/time/i);
 assert.equal(attempts,2);
 const loading=api.loadContinents({url,fetch:async()=>stalled(),signal:controller.signal});
 controller.abort();await assert.rejects(loading,/cancel|abort/i);
 const already=new AbortController();already.abort();
 let calls=0;await assert.rejects(api.loadContinents({url,signal:already.signal,fetch:async()=>{calls++;return response();}}));assert.equal(calls,0);
});
test('a failed fetch retries only once, behind the same start gate',async()=>{
 const events=[];
 await assert.rejects(api.loadContinents({url,pace:async()=>events.push('pace'),fetch:async()=>{
  events.push('fetch');throw new TypeError('network failure');
 }}),/network failure/);
 assert.deepEqual(events,['fetch','pace','fetch']);
});
test('interrupted body reads can recover, invalid UTF-8 cannot',async()=>{
 for(const broken of [true,false]){
  let calls=0;
  const reader={read:async()=>{
   if(broken)throw new TypeError('network interrupted');
   return {done:false,value:new Uint8Array([0xff])};
  },cancel:async()=>{},releaseLock(){}};
  const loading=api.loadContinents({url,pace:async()=>{},fetch:async()=>{
   return ++calls===1?response('',{body:{getReader:()=>reader}}):response();
  }});
  if(broken)assert.deepEqual(plain(await loading),expected);
  else await assert.rejects(loading,{name:'TypeError'});
  assert.equal(calls,broken?2:1);
 }
});
test('cancellation during export retry pacing prevents the second fetch',async()=>{
 const controller=new AbortController();
 let calls=0;
 await assert.rejects(api.loadContinents({url,signal:controller.signal,pace:async()=>controller.abort(),fetch:async()=>{
  calls++;throw new TypeError('network failure');
 }}),/cancel/i);
 assert.equal(calls,1);
});
test('streamed body rejects oversized data and is cancelled',async()=>{
 let cancelled=false;
 const reader={read:async()=>({done:false,value:new Uint8Array(1024*1024)}),cancel:async()=>{cancelled=true;},releaseLock(){}};
 await assert.rejects(api.loadContinents({url,fetch:async()=>response('',{body:{getReader:()=>reader}})}),/large|size/i);
 assert.equal(cancelled,true);
});
test('invalid streamed data closes its reader before the failed request releases its slot',async()=>{
 let signal;
 const events=[],reader={
  read:async()=>({done:false,value:new Uint8Array([0xff])}),
  cancel:async()=>{await new Promise(setImmediate);events.push('cancelled');},
  releaseLock:()=>events.push('released')
 };
 await assert.rejects(api.loadContinents({url,fetch:async(_,options)=>{
  signal=options.signal;
  return response('',{body:{getReader:()=>reader}});
 }}),/encoded|encoding/i);
 assert.equal(signal.aborted,true);
 assert.deepEqual(events,['cancelled','released']);
});
test('a stalled error body cannot hide a rate limit when the deadline expires',async()=>{
 const paused=response('',{ok:false,status:429,body:{cancel:()=>new Promise(()=>{})}});
 await assert.rejects(api.loadContinents({url,fetch:async()=>paused,timeoutMs:10}),{code:'RATE_LIMITED'});
});
test('cache persists only sanitized memberships and packed public positions and isolates origins',async()=>{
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
test('legacy memberships restore without positions and malformed positions never replace a good cache',async()=>{
 const cache=api.createContinentCache({indexedDB,setTimeout,clearTimeout}),stamp=1700000000000;
 await cache.write(url,legacy,stamp);
 const old=await cache.read(url);
 assert.deepEqual(plain(old.players),legacy.players);
 assert.equal(old.positions,undefined);
 assert.equal(api.nearestVillageDistances(old,99,0).size,0);
 await cache.write(url,expected,stamp+1);
 for(const invalid of [
  null,[],{}, {123:[99000,499599]}, {...expected.positions,789:[0]},
  ...[[],[0],[99000,499599,499599],[99000,400500],[99000,999999],[99000,499599,-1],
   [99000,499599,1000000],[99000,499599,'2'],[99000,499599,1.5],[99000,499599,NaN]]
   .map(values=>({...expected.positions,123:values}))
 ])await assert.rejects(cache.write(url,{...expected,positions:invalid},stamp+2));
 const saved=await cache.read(url);
 assert.equal(saved.loadedAt,stamp+1);
 assert.deepEqual(plain(saved.positions),expected.positions);
 assert.equal(api.nearestVillageDistances(saved,400,500).get('456'),0);
});
test('cache fails closed for unavailable storage and corrupt saved snapshots',async()=>{
 await assert.rejects(api.createContinentCache({setTimeout,clearTimeout}).read(url));
 const cache=api.createContinentCache({indexedDB,setTimeout,clearTimeout});
 await cache.write(url,expected,1700000000000);
 const db=await new Promise((resolve,reject)=>{const request=indexedDB.open('sg-combined-continent-cache',1);request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});
 await new Promise((resolve,reject)=>{const tx=db.transaction('snapshots','readwrite');tx.objectStore('snapshots').put({schema:1,world:'https://other.invalid',loadedAt:1700000000000,...expected},new URL(url).origin);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});db.close();
 assert.equal(await cache.read(url),null);
});

test('a stream timeout aborts the first attempt before retrying and unrelated errors never retry',async()=>{
 let cancelled=false,calls=0;
 const reader={read:()=>new Promise(()=>{}),cancel:async()=>{cancelled=true;},releaseLock(){}};
 const signals=[];
 const result=await api.loadContinents({url,timeoutMs:10,pace:async()=>{
  assert.equal(cancelled,true);assert.equal(signals[0].aborted,true);
 },fetch:async(_,options)=>{
  signals.push(options.signal);
  return signals.length===1?response('',{body:{getReader:()=>reader}}):response();
 }});
 assert.deepEqual(plain(result),expected);
 assert.equal(signals.length,2);
 assert.equal(signals[1].aborted,false);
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
 await put({...valid,positions:{123:[99000,499599],456:[400500,1000000]}});
 assert.equal(await cache.read(url),null);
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
  assert.equal(built.nearestVillageDistances(saved,403,504).get('456'),5);
 });
}

