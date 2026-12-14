'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {IDBFactory}=require('fake-indexeddb');
const {createRankingCache,compareSnapshots}=require('../scripts/combined-records.js');
const base='https://world.invalid/game.php?village=7&t=secret&screen=ranking&mode=in_a_day';
const world=new URL(base).origin,start=Date.UTC(2026,9,1,12),hour=3600000,day=24*hour;
const score=(id,points)=>({id,points,oda:points+5,odd:0,ods:null,odTotal:points+9});
function roster(value){
    return ['1','2'].map((id,i)=>({...score(id,value+i),name:'Example '+id,href:base,tribe:{id:'3',name:'Group',href:base},
        loot:10,scavenge:value+i,total:10+value+i,villages:3,scavengeDate:'today',lootDate:'yesterday',villagesDate:'yesterday'}));
}
function setup(){
    const indexedDB=new IDBFactory(),cache=createRankingCache({indexedDB,setTimeout,clearTimeout});
    const full=(time,value=10,includeVillages=true)=>cache.write(base,roster(value),time,{complete:true,includeVillages});
    const quick=(fullLoadedAt,time,value,includeVillages=true)=>cache.writeQuick(base,[score('1',value),score('2',value+1)],time,{fullLoadedAt,includeVillages});
    const history=(fullLoadedAt,statsLoadedAt=fullLoadedAt,days=1,includeVillages=true)=>cache.readHistory(base,{fullLoadedAt,statsLoadedAt,days,includeVillages});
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
    return {cache,full,quick,history,raw,indexedDB};
}

test('quick overlay changes only scores, keeps both full snapshots and is retired by a new full load',async()=>{
    const {cache,full,raw}=setup();
    await full(start-day,7);
    await full(start,10);
    const before=await cache.read(base);
    await cache.writeQuick(base,[{...score('1',0),name:'private-name',href:base,extra:'private-token'},score('2',77)],start+hour,{fullLoadedAt:start});
    const {quick,...after}=await cache.read(base);
    assert.deepEqual(after,before);
    assert.equal(quick.loadedAt,start+hour);
    assert.deepEqual(quick.rows.find(row=>row.id==='1'),score('1',0));
    const packed=await raw(store=>store.getAll());
    assert.doesNotMatch(JSON.stringify(packed),/private-name|private-token|game_data|href|village=|secret/);
    const result=await full(start+2*hour,12);
    assert.deepEqual(result.previous.rows,before.rows);
    assert.equal((await cache.read(base)).quick,undefined);
});

test('quick writes require exactly one valid observation per current player and a newer timestamp',async()=>{
    const {cache,full,quick}=setup();
    await assert.rejects(quick(start,start+hour,1));
    await full(start);
    await quick(start,start+2*hour,20);
    const saved=await cache.read(base);
    const first=score('1',1),second=score('2',2);
    const {ods,...missing}=first;
    for(const bad of [[first],[first,first],[first,score('3',3)],[missing,second],[{...first,oda:'4'},second],
        [{...first,odd:-1},second],[{...first,odTotal:Infinity},second],[{...first,points:1.5},second],[{...first,pending:{loot:true}},second]]){
        await assert.rejects(cache.writeQuick(base,bad,start+3*hour,{fullLoadedAt:start}));
    }
    await assert.rejects(quick(start,start+hour,55));
    await assert.rejects(quick(start,start+2*hour,55));
    await assert.rejects(quick(start-1,start+4*hour,55));
    await assert.rejects(cache.writeQuick(base,[first,second],start+3*hour,{fullLoadedAt:start,signal:AbortSignal.abort()}),/cancel|abort/i);
    assert.deepEqual(await cache.read(base),saved);
    await full(start+3*hour);
    await assert.rejects(quick(start,start+4*hour,88));
    assert.equal((await cache.read(base)).quick,undefined);
});

test('full and stats baselines use independent source times and the nearest earlier observation',async()=>{
    const {full,quick,history}=setup();
    await full(start-hour,10);
    await full(start,15);
    await quick(start,start+2*hour,22);
    await quick(start,start+4*hour,24);
    await full(start+day,40);
    await quick(start+day,start+day+3*hour,50);
    const {records,stats}=await history(start+day,start+day+3*hour);
    assert.equal(records.loadedAt,start);
    assert.equal(stats.loadedAt,start+2*hour);
    assert.equal(stats.rows.find(r=>r.id==='1').points,22);
    const changes=compareSnapshots(roster(40),records.rows);
    assert.equal(changes.players.get('1').totalDelta,25);
    assert.equal(changes.players.get('2').rankDelta,0);
    assert.equal(changes.tribes.get('3').totalDelta,50);
    assert.equal(changes.players.get('1').pointsDelta,undefined);
});

test('1, 7 and 30 day windows never borrow newer or excessively old values across worlds or modes',async()=>{
    const {cache,full,quick,history}=setup(),now=start+31*day;
    await full(start,11);
    await full(now-7*day,14);
    await full(now-7*day+hour,15);
    await full(now-2*day-1,16);
    await full(now-1*day+hour,17);
    await full(now,20);
    await full(now-day,31,false);
    await full(now,32,false);
    await quick(now,now+hour,33,false);
    assert.equal((await history(now,now,30)).records.loadedAt,start);
    assert.equal((await history(now,now,7)).stats.loadedAt,now-7*day);
    assert.deepEqual(await history(now),{records:null,stats:null});
    assert.equal((await history(now,now,1,false)).records.loadedAt,now-day);
    assert.equal((await cache.read(base)).quick,undefined);
    assert.equal((await cache.read(base,{includeVillages:false})).quick.loadedAt,now+hour);
    assert.deepEqual(await cache.readHistory(base.replace('world','other'),{days:1,fullLoadedAt:now,statsLoadedAt:now}),{records:null,stats:null});
    for(const days of [0,2,31,'1'])await assert.rejects(history(now,now,days));
});

test('legacy current and previous can seed rolling history without inventing score baselines',async()=>{
    const {raw,full,history}=setup();
    const legacy={schema:1,world,complete:true,loadedAt:start,rows:roster(10).map(({points,oda,odd,ods,odTotal,...row})=>row)};
    const current={...legacy,loadedAt:start+day,rows:roster(20),previous:legacy};
    await raw(store=>store.put(current,world));
    const first=await history(start+day,start+day);
    assert.equal(first.records.loadedAt,start);
    assert.equal(first.stats,null);
    assert.equal((await history(start+2*day)).stats.loadedAt,start+day);
    await full(start+7*day,30);
    assert.equal((await history(start+7*day,start+7*day,7)).records.loadedAt,start);
});

test('rolling history bounds dense loads and never rewrites older observations',async()=>{
    const {full,quick,history,raw}=setup();
    await full(start,10);
    await full(start+day,15);
    const anchor=start+day;
    for(let i=1;i<=180;i++)await quick(anchor,anchor+i*6*hour,i);
    const stored=await raw(store=>store.getAll());
    assert.ok(stored.length<60,'old six-hourly observations are thinned and expired');
    const now=anchor+180*6*hour;
    const {records,stats}=await history(anchor,now);
    assert.equal(records.loadedAt,start);
    assert.equal(stats.loadedAt,now-day);
    const month=await history(anchor,now,30);
    assert.ok(month.stats.loadedAt<=now-30*day&&month.stats.loadedAt>=now-31*day);
});

test('foreign and damaged observation payloads cannot alter a valid full snapshot or a comparison',async()=>{
    const {cache,full,quick,raw,history}=setup();
    await full(start);
    await quick(start,start+hour,20);
    const key=[world,start+hour];
    const valid=await raw(store=>store.get(key));
    for(const broken of [{...valid,key:'https://other.invalid'},{...valid,fullLoadedAt:start+1},{...valid,data:[]},
        {...valid,data:[valid.data[0],valid.data[0]]},{...valid,data:[valid.data[0],['2',-10,23,11,45,30]]}]){
        await raw(store=>store.put(broken,key));
        const fullOnly=await cache.read(base);
        assert.equal(fullOnly.quick,undefined);
        assert.equal(fullOnly.rows.length,2);
        assert.equal((await history(start,start+day+hour)).stats.loadedAt,start);
    }
    await raw(store=>store.put(valid,key));
    assert.equal((await cache.read(base)).quick.loadedAt,start+hour);
});

test('aborting inside a quick transaction preserves prior scores and rolls back history changes',async()=>{
    const {cache,full,quick,raw,indexedDB}=setup();
    await full(start);
    await quick(start,start+hour,20);
    const before=await raw(store=>store.getAll());
    const controller=new AbortController();
    const open=indexedDB.open.bind(indexedDB);
    indexedDB.open=(...args)=>{
        const request=open(...args);
        request.addEventListener('success',()=>{
            const db=request.result,transaction=db.transaction.bind(db);
            db.transaction=(...args)=>{
                const tx=transaction(...args),getStore=tx.objectStore.bind(tx);
                tx.objectStore=name=>{
                    const store=getStore(name),put=store.put.bind(store);
                    store.put=(...args)=>{
                        const pending=put(...args);
                        pending.addEventListener('success',()=>controller.abort());
                        return pending;
                    };
                    return store;
                };
                return tx;
            };
        });
        return request;
    };
    try{
        await assert.rejects(cache.writeQuick(base,[score('1',3),score('2',4)],start+2*hour,
            {fullLoadedAt:start,signal:controller.signal}),/cancel|abort/i);
    }finally{indexedDB.open=open;}
    assert.deepEqual(await raw(store=>store.getAll()),before);
    assert.equal((await cache.read(base)).quick.loadedAt,start+hour);
});
