'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {IDBFactory,IDBObjectStore}=require('fake-indexeddb');
const {createRankingCache}=require('../scripts/combined-records.js');
const base='https://world.invalid/game.php?village=7&screen=ranking&mode=in_a_day';
const world=new URL(base).origin,start=Date.UTC(2026,11,1,12),hour=3600000,day=24*hour;
const scores=(id,points)=>({id,points,oda:null,odd:null,ods:null,odTotal:null});
const row=(id,total,points)=>({...scores(id,points),name:'Example '+id,total,loot:0,scavenge:total,villages:0,
    lootDate:'today',scavengeDate:'today',villagesDate:'today'});
function setup(){
    const indexedDB=new IDBFactory(),cache=createRankingCache({indexedDB,setTimeout,clearTimeout});
    const full=(time,rows,includeVillages=true)=>cache.write(base,rows,time,{complete:true,includeVillages});
    const raw=operation=>new Promise((resolve,reject)=>{
        const request=indexedDB.open('sg-combined-ranking-cache',1);
        request.onerror=()=>reject(request.error);
        request.onupgradeneeded=()=>request.result.createObjectStore('snapshots');
        request.onsuccess=()=>{
            const db=request.result,tx=db.transaction('snapshots','readwrite');
            const result=operation(tx.objectStore('snapshots'));
            tx.oncomplete=()=>{db.close();resolve(result?.result);};
            tx.onabort=()=>{db.close();reject(tx.error);};
        };
    });
    return {cache,full,raw};
}

test('player history separates Quick scores from tied global ranks, zeroes and player gaps',async()=>{
    const {cache,full}=setup();
    await full(start,[row('3',10,100),row('2',25,0),row('1',25,30)]);
    await cache.writeQuick(base,[{...scores('2',55),oda:7,odd:8,ods:0,odTotal:23},scores('3',101),scores('1',31)],
        start+hour,{fullLoadedAt:start});
    const currentRows=[row('1',90,35)];
    await full(start+day,currentRows);
    const options={id:'2',fullLoadedAt:start+day,currentRows};
    assert.deepEqual(await cache.readPlayerHistory(base,options),[
        {loadedAt:start,fullLoadedAt:start,full:true,valid:true,comparableStats:true,points:0,oda:null,odd:null,ods:null,odTotal:null,
            total:25,loot:0,scavenge:25,villages:0,rank:1},
        {loadedAt:start+hour,fullLoadedAt:start,full:false,valid:true,comparableStats:true,points:55,oda:7,odd:8,ods:0,odTotal:23,
            total:null,loot:null,scavenge:null,villages:null,rank:null},
        {loadedAt:start+day,fullLoadedAt:start+day,full:true,valid:true,comparableStats:true,points:null,oda:null,odd:null,ods:null,odTotal:null,
            total:null,loot:null,scavenge:null,villages:null,rank:null}
    ]);
    assert.equal((await cache.readPlayerHistory(base,{...options,id:'3'}))[0].rank,3);
});

test('player history matches the main comparison dates using any shared player and score category',async()=>{
    const {cache,full}=setup(),now=start+day+hour;
    await full(start,[row('1',11,0),row('2',12,null)]);
    await full(start+hour,[{...row('1',12,null),oda:40},row('3',22,100)]);
    const currentRows=[row('1',13,9),row('2',14,10)];
    await full(now,currentRows);
    const options={id:'2',fullLoadedAt:now,statsLoadedAt:now,currentRows};
    const samples=await cache.readPlayerHistory(base,options);
    const {records,stats}=await cache.readHistory(base,{...options,days:1});
    assert.deepEqual(samples.map(s=>s.comparableStats),[true,false,true]);
    assert.equal(samples[0].loadedAt,stats.loadedAt);
    assert.equal(samples[1].loadedAt,records.loadedAt);
    assert.equal(samples[0].points,null);
});

test('player history respects the displayed Full and Quick cutoff, world and Villages setting',async()=>{
    const {cache,full}=setup();
    await full(start,[row('1',10,12)]);
    await cache.writeQuick(base,[scores('1',15)],start+hour,{fullLoadedAt:start});
    await cache.writeQuick(base,[scores('1',16)],start+2*hour,{fullLoadedAt:start});
    await full(start+3*hour,[row('1',20,18)]);
    await full(start,[row('1',90,50)],false);
    const options={id:'1',fullLoadedAt:start,statsLoadedAt:start+hour};
    const read=overrides=>cache.readPlayerHistory(base,{...options,...overrides});
    assert.deepEqual((await read()).map(s=>s.points),[12,15]);
    assert.deepEqual((await read({statsLoadedAt:start+4*hour})).map(s=>s.points),[12,15,16]);
    assert.deepEqual((await read({statsLoadedAt:null})).map(s=>s.comparableStats),[false]);
    assert.deepEqual((await read({includeVillages:false})).map(s=>[s.total,s.villages]),[[90,null]]);
    assert.deepEqual(await cache.readPlayerHistory('https://other.invalid/',options),[]);
});

test('player history treats missing and corrupt samples as gaps without repairing storage',async()=>{
    const {cache,full,raw}=setup();
    for(let i=0;i<3;i++)await full(start+i*hour,[row('1',30+i,50+i),row('2',10,20)]);
    await raw(store=>store.delete([world,start]));
    const key=[world,start+hour],blob=await raw(store=>store.get(key));
    blob.data[1][1]=-1; // Even damage after the requested player invalidates this sample.
    await raw(store=>store.put(blob,key));
    const before=await raw(store=>store.getAll());
    const result=await cache.readPlayerHistory(base,{id:'1',fullLoadedAt:start+2*hour});
    assert.deepEqual(result.map(s=>[s.loadedAt,s.valid,s.comparableStats,s.points,s.rank]),[
        [start,false,false,null,null],[start+hour,false,false,null,null],[start+2*hour,true,true,52,1]
    ]);
    assert.deepEqual(await raw(store=>store.getAll()),before);
});

test('player history reads legacy current and previous snapshots without creating an index',async()=>{
    const {cache,raw}=setup();
    const previous={schema:1,complete:true,world,loadedAt:start,rows:[row('1',10,null)]};
    delete previous.rows[0].points;
    const current={...previous,previous,loadedAt:start+day,rows:[row('1',22,80)]};
    await raw(store=>store.put(current,world));
    const result=await cache.readPlayerHistory(base,{id:'1',fullLoadedAt:start+day});
    assert.deepEqual(result.map(s=>[s.loadedAt,s.points,s.total,s.rank]),[[start,null,10,1],[start+day,80,22,1]]);
    assert.deepEqual(await raw(store=>store.getAll()),[current]);
});

test('player history rejects invalid selections and cancellation before or during a read',async t=>{
    const {cache,full}=setup();
    const read=options=>cache.readPlayerHistory(base,{id:'1',fullLoadedAt:start+day,...options});
    for(const options of [{id:'0'},{id:'1a'},{id:1},{includeVillages:0},{fullLoadedAt:0},{statsLoadedAt:NaN},{statsLoadedAt:start}]){
        await assert.rejects(read(options),/invalid/i);
    }
    await assert.rejects(read({signal:AbortSignal.abort()}),/cancel|abort/i);
    await full(start,[row('1',10,5)]);
    await full(start+day,[row('1',30,8)]);
    const controller=new AbortController(),get=IDBObjectStore.prototype.get;
    t.mock.method(IDBObjectStore.prototype,'get',function(key){
        const request=get.call(this,key);
        if(Array.isArray(key))request.addEventListener('success',()=>queueMicrotask(()=>controller.abort()));
        return request;
    });
    await assert.rejects(read({signal:controller.signal}),/cancel|abort/i);
});
