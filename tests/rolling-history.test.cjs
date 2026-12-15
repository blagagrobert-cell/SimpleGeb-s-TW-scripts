'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {IDBFactory,IDBKeyRange}=require('fake-indexeddb');
const {createRankingCache,compareSnapshots}=require('../scripts/combined-records.js');
const base='https://world.invalid/game.php?village=7&t=secret&screen=ranking&mode=in_a_day';
const world=new URL(base).origin,start=Date.UTC(2026,9,1,12),hour=3600000,day=24*hour;
const score=(id,points)=>({id,points,oda:points+5,odd:0,ods:null,odTotal:points+9});
function roster(value){
    return ['1','2'].map((id,i)=>({...score(id,value+i),name:'Example '+id,href:base,tribe:{id:'3',name:'Group',href:base},
        loot:10,scavenge:value+i,total:10+value+i,villages:3,scavengeDate:'today',lootDate:'yesterday',villagesDate:'yesterday'}));
}
function setup(){
    const indexedDB=new IDBFactory(),cache=createRankingCache({indexedDB,IDBKeyRange,setTimeout,clearTimeout});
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

test('thinning preserves the only observations bridging sparse 24-hour lookup windows',async()=>{
    const now=Date.UTC(2026,11,14,6);
    for(const days of [7,30]){
        const {full,history}=setup();
        for(const offset of [26,3,-2,-48])await full(now-days*day-offset*hour);
        await full(now);
        const {records,stats}=await history(now,now,days);
        assert.equal(records?.loadedAt,now-days*day-3*hour);
        assert.equal(stats?.loadedAt,records.loadedAt);
    }
});

function partialScores(field,value){
    return roster(10).map(row=>({...row,points:null,oda:null,odd:null,ods:null,odTotal:null,[field]:value}));
}
for(const legacy of [false,true])test('thinning keeps a sole comparable zero among partial '+(legacy?'legacy':'current')+' exports',async()=>{
    const {cache,raw}=setup();
    const target=start,now=target+7*day;
    const old=partialScores('oda',15),zero=partialScores('points',0),currentRows=partialScores('points',50);
    for(const [hours,rows] of [[3,old],[2,zero],[1,old]]){
        await cache.write(base,rows,target-hours*hour,{complete:true});
    }
    if(legacy){
        const key=world+'|history',index=await raw(store=>store.get(key));
        for(const entry of index.entries)delete entry.scoreMask;
        await raw(store=>store.put(index,key));
    }
    await cache.write(base,currentRows,now,{complete:true});
    const options={days:7,fullLoadedAt:now,statsLoadedAt:now,currentRows};
    const {records,stats}=await cache.readHistory(base,options);
    assert.equal(records.loadedAt,target-hour);
    assert.equal(stats?.loadedAt,target-2*hour);
    assert.equal(stats.rows[0].points,0);
    assert.equal((await cache.describe(base,options)).periods[7].stats,target-2*hour);
});

test('thinning protects a Quick score category when newer observations lack it',async()=>{
    const {cache}=setup();
    const fullLoadedAt=start-4*hour,statsLoadedAt=start+30*day;
    const partial=partialScores('odd',25),currentRows=partialScores('odTotal',100);
    await cache.write(base,partial,fullLoadedAt,{complete:true});
    for(const [hours,rows] of [[3,partial],[2,partialScores('odTotal',20)],[1,partial]]){
        await cache.writeQuick(base,rows,start-hours*hour,{fullLoadedAt});
    }
    await cache.writeQuick(base,currentRows,statsLoadedAt,{fullLoadedAt});
    const {records,stats}=await cache.readHistory(base,{days:30,fullLoadedAt,statsLoadedAt,currentRows});
    assert.equal(records,null);
    assert.equal(stats?.loadedAt,start-2*hour);
    assert.equal(stats.rows[0].odTotal,20);
});

test('upgrading a full legacy index keeps current comparison windows within the 256-entry bound',async()=>{
    const {cache,full,raw,history}=setup(),now=start+31*day;
    await full(now-2*hour);
    const key=world+'|history',index=await raw(store=>store.get(key));
    const sample=await raw(store=>store.get([world,now-2*hour]));
    // Populate the old format in a single transaction, with both ends of
    // the 30-day window present near the tail of the index.
    const ages=[...Array.from({length:254},(_,i)=>(i+1)*2*hour),30*day,31*day];
    index.entries=ages.map(age=>({loadedAt:now-age,fullLoadedAt:now-age,count:2,stats:true}));
    await raw(store=>{
        for(const {loadedAt} of index.entries){
            store.put({...sample,loadedAt,fullLoadedAt:loadedAt},[world,loadedAt]);
        }
        return store.put(index,key);
    });
    await full(now,50);
    const after=await raw(store=>store.get(key));
    assert.ok(after.entries.length<=256);
    assert.equal((await cache.read(base)).previous.loadedAt,now-2*hour);
    for(const days of [1,7,30]){
        const {records,stats}=await history(now,now,days);
        assert.equal(records?.loadedAt,now-days*day);
        assert.equal(stats?.loadedAt,records?.loadedAt);
    }
    assert.equal((await raw(store=>store.getAllKeys())).length,after.entries.length+2);
});

test('older or repeated full writes cannot rotate a newer full snapshot or delete a quick overlay',async()=>{
    const {full,quick,raw}=setup();
    await full(start);
    await assert.rejects(full(start,50),{code:'STALE_RANKING_SNAPSHOT'});
    await quick(start,start+2*hour,20);
    const before=await raw(store=>store.getAll());
    for(const stamp of [start-hour,start,start+hour,start+2*hour]){
        await assert.rejects(full(stamp,99),{code:'STALE_RANKING_SNAPSHOT'});
    }
    assert.deepEqual(await raw(store=>store.getAll()),before);
});

test('quick preflight checks a nonempty saved roster for the exact world, mode and timestamp',async()=>{
    const {cache,full,raw}=setup();
    const check=(fullLoadedAt,includeVillages=true)=>cache.checkQuick(base,{includeVillages,fullLoadedAt});
    await assert.rejects(check(start));
    await full(start);
    await check(start);
    await assert.rejects(check(start,false));
    await assert.rejects(check(start+1));
    await assert.rejects(cache.checkQuick('https://another.invalid/',{fullLoadedAt:start}));
    await full(start+day);
    await assert.rejects(check(start));
    const broken=await raw(store=>store.get(world));
    broken.rows[0].total=-1;
    await raw(store=>store.put(broken,world));
    await assert.rejects(check(start+day));
    await cache.write(base,[],start+2*day,{complete:true});
    await assert.rejects(check(start+2*day));
});

test('description counts distinct observations and selects the same independent period dates as history',async()=>{
    const {cache,full,quick,history}=setup();
    const now=start+30*day;
    for(const days of [30,7,1,0]){
        await full(now-days*day);
        await quick(now-days*day,now-days*day+hour,20);
    }
    const stamps={fullLoadedAt:now,statsLoadedAt:now+hour};
    const summary=await cache.describe(base,stamps);
    assert.equal(summary.count,8);
    assert.equal(summary.oldestAt,start);
    assert.ok(Number.isSafeInteger(summary.bytes)&&summary.bytes>0);
    for(const days of [1,7,30]){
        const {records,stats}=await history(now,now+hour,days);
        assert.deepEqual(summary.periods[days],{records:records.loadedAt,stats:stats.loadedAt});
        assert.deepEqual(summary.periods[days],{records:now-days*day,stats:now-days*day+hour});
    }
    const none=await cache.describe(base,{...stamps,includeVillages:false});
    assert.equal(none.count,0);
    assert.equal(none.oldestAt,null);
    assert.equal(none.bytes,0);
    assert.deepEqual(none.periods[1],{records:null,stats:null});
    assert.equal((await cache.describe(base,{...stamps,statsLoadedAt:null})).periods[1].stats,null);
    const missing=await history(now,null);
    assert.equal(missing.stats,null);
    assert.equal(missing.records.loadedAt,now-day);
});

test('record information verifies compact dates even when current statistics are unavailable',async()=>{
    const {cache,full,history,raw}=setup(),now=start+day+2*hour;
    await full(start,10);
    await full(start+2*hour,15);
    await full(now,20);
    await raw(store=>store.delete([world,start+2*hour]));
    for(const statsLoadedAt of [now,null]){
        const {records,stats}=await history(now,statsLoadedAt);
        assert.equal(records.loadedAt,start);
        const summary=await cache.describe(base,{fullLoadedAt:now,statsLoadedAt,currentRows:roster(20)});
        assert.deepEqual(summary.periods[1],{records:records.loadedAt,stats:stats?.loadedAt??null});
    }
    await raw(store=>store.put({data:[]},[world,start]));
    const unavailable=await cache.describe(base,{fullLoadedAt:now,statsLoadedAt:now,currentRows:roster(20)});
    assert.deepEqual(unavailable.periods[1],{records:null,stats:null});
});

test('description uses metadata, and a period read loads only the selected compact observations',async()=>{
    const {cache,indexedDB,full,quick,history}=setup();
    await full(start);
    await quick(start,start+hour,12);
    await full(start+day);
    await quick(start+day,start+day+hour,14);
    const open=indexedDB.open.bind(indexedDB),reads=[];
    indexedDB.open=(...args)=>{
        const request=open(...args);
        request.addEventListener('success',()=>{
            const db=request.result,transaction=db.transaction.bind(db);
            db.transaction=(...args)=>{
                const tx=transaction(...args),getStore=tx.objectStore.bind(tx);
                tx.objectStore=name=>{
                    const store=getStore(name),get=store.get.bind(store);
                    store.get=key=>{reads.push(key);return get(key);};
                    return store;
                };
                return tx;
            };
        });
        return request;
    };
    try{
        await cache.describe(base,{fullLoadedAt:start+day,statsLoadedAt:start+day+hour});
        assert.deepEqual(reads,[world+'|history']);
        reads.length=0;
        await history(start+day,start+day+hour);
        assert.deepEqual(reads,[world+'|history',[world,start+hour],[world,start]]);
    }finally{indexedDB.open=open;}
});

test('history clearing preserves current full and quick, excludes other modes and rejects stale or aborted requests',async()=>{
    const {cache,full,quick,raw,history}=setup();
    const other='https://other.invalid';
    await full(start);
    await quick(start,start+hour,20);
    await full(start+day);
    await quick(start+day,start+day+hour,30);
    await full(start,40,false);
    await full(start+day,41,false);
    await cache.write(other,roster(70),start,{complete:true});
    const {previous,...current}=await cache.read(base);
    const before=await raw(store=>store.getAll());
    await assert.rejects(cache.clearHistory(base,{fullLoadedAt:start}));
    await assert.rejects(cache.clearHistory(base,{fullLoadedAt:start+day,signal:AbortSignal.abort()}));
    assert.deepEqual(await raw(store=>store.getAll()),before);
    await cache.clearHistory(base,{fullLoadedAt:start+day});
    assert.deepEqual(await cache.read(base),current);
    assert.equal((await cache.read(base,{includeVillages:false})).previous.loadedAt,start);
    assert.equal((await cache.read(other)).loadedAt,start);
    assert.deepEqual(await history(start+day,start+day+hour),{records:null,stats:null});
    const summary=await cache.describe(base,{fullLoadedAt:start+day,statsLoadedAt:start+day+hour});
    assert.equal(summary.count,2);
    assert.equal(summary.oldestAt,start+day);
    assert.equal(await raw(store=>store.get([world,start])),undefined);
    assert.equal(await raw(store=>store.get([world,start+hour])),undefined);
    await full(start+2*day,50);
    assert.equal((await cache.read(base)).previous.loadedAt,start+day);
});

test('legacy history is described and cleared without requiring a new collection',async()=>{
    const {cache,raw}=setup();
    const initial={schema:1,world,complete:true,loadedAt:start,rows:roster(10)};
    await raw(store=>store.put({...initial,loadedAt:start+day,previous:initial},world));
    const summary=await cache.describe(base,{fullLoadedAt:start+day});
    assert.equal(summary.count,2);
    assert.deepEqual(summary.periods[1],{records:start,stats:start});
    await cache.clearHistory(base,{fullLoadedAt:start+day});
    assert.equal((await cache.read(base)).previous,undefined);
    assert.equal((await cache.describe(base,{fullLoadedAt:start+day})).count,1);
    assert.doesNotMatch(JSON.stringify(await raw(store=>store.getAll())),/secret|href|village=/);
});

test('the first new full write carries forward a previous full omitted from an older compact index',async()=>{
    const {full,history,raw}=setup();
    await full(start);
    await full(start+hour);
    const key=world+'|history',index=await raw(store=>store.get(key));
    delete index.indexedFull;
    index.entries.pop();
    await raw(store=>{store.delete([world,start]);return store.put(index,key);});
    await full(start+day);
    const {records,stats}=await history(start+day);
    assert.equal(records?.loadedAt,start);
    assert.equal(stats?.loadedAt,start);
});
