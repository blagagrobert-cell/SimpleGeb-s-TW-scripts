'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {IDBFactory,IDBKeyRange,IDBObjectStore}=require('fake-indexeddb');
const dev=require('../scripts/combined-records.js');
const library=require('../scripts/library/combined-records.js');
const base='https://world.invalid/game.php?village=7&t=secret',other='https://other.invalid';
const world=new URL(base).origin,start=Date.UTC(2026,11,1,7),hour=3600000;
const player={id:'1',name:'Example',loot:3,scavenge:2,total:5,villages:1,lootDate:'today',scavengeDate:'today',
    villagesDate:'today',points:10,oda:0,odd:4,ods:null,odTotal:4};
const roster=[['1','8',2,10,0,4,null,4],['2','0',1,25,0,0,0,0],['3','9',1,20,null,null,null,null]];
const positions={'1':[0,1203],'2':[9000],'3':[999999],'4':[75000]};
const members={'1':[0,1203],'3':[999999]};
function setup(source=dev){
    const indexedDB=new IDBFactory(),cache=source.createRankingCache({indexedDB,IDBKeyRange,setTimeout,clearTimeout});
    const full=(time,options={})=>cache.write(base,[player],time,{complete:true,tribeRoster:roster,...options});
    const quick=(time,options={})=>cache.writeQuick(base,[player],time,{fullLoadedAt:start,tribeRoster:roster,...options});
    const map=(loadedAt,options={})=>cache.writeTribeMap(base,{loadedAt,positions,...options});
    const read=(loadedAt,previousAt=null)=>cache.readTribeHistory(base,{loadedAt,previousAt});
    function raw(operation){
        return new Promise((resolve,reject)=>{
            const request=indexedDB.open('sg-combined-ranking-cache',1);
            request.onerror=()=>reject(request.error);
            request.onsuccess=()=>{
                const db=request.result,tx=db.transaction('snapshots','readwrite');
                const result=operation(tx.objectStore('snapshots'));
                tx.oncomplete=()=>{db.close();resolve(result?.result);};
                tx.onabort=()=>{db.close();reject(tx.error);};
            };
        });
    }
    return {cache,full,quick,map,read,raw};
}

for(const [name,source] of [['development',dev],['Library',library]]){
    test(name+' stores exact Full and Quick tribe observations independently of player reads',async t=>{
        const {cache,full,quick,map,read,raw}=setup(source);
        const empty={current:null,previous:null};
        assert.deepEqual(await read(start),empty);
        await full(start-hour,{tribeRoster:null});
        assert.deepEqual(await read(start-hour),empty);
        assert.equal(await map(start-hour),false);
        const rows=structuredClone(roster);rows[0].name='do not store';rows.session=base;
        await full(start,{tribeRoster:rows});
        const bytes=(await cache.describe(base)).bytes;
        assert.equal(await map(start),true);
        assert.ok((await cache.describe(base)).bytes>bytes);
        const later=start+hour,next=[['1','0',1,10,0,4,null,4],roster[2]];
        await quick(later,{tribeRoster:next});
        const fullValue={loadedAt:start,roster,positions:members};
        assert.deepEqual(await read(later,start),{current:{loadedAt:later,roster:next,positions:null},previous:fullValue});
        await map(later);
        assert.deepEqual((await read(later)).current.positions,{'3':[999999]});
        assert.deepEqual(await cache.readTribeHistory(other,{loadedAt:later,previousAt:start}),empty);
        assert.deepEqual(await cache.readTribeHistory(base,{includeVillages:false,loadedAt:later,previousAt:start}),empty);
        const blobs=await raw(store=>store.getAll());
        assert.doesNotMatch(JSON.stringify(blobs),/do not store|secret|game\.php/);
        const reads=[],get=IDBObjectStore.prototype.get;
        t.mock.method(IDBObjectStore.prototype,'get',function(key){reads.push(key);return get.call(this,key);});
        const saved=await cache.read(base);
        assert.equal(saved.quick.loadedAt,later);
        await cache.readPlayerHistory(base,{id:'1',fullLoadedAt:start,statsLoadedAt:later});
        assert.equal(reads.some(key=>Array.isArray(key)&&key.length>2),false);
    });
}

test('invalid rosters and interrupted writes leave the previous ranking, roster and map intact',async()=>{
    const {full,quick,map,cache,read,raw}=setup();
    await full(start);await map(start);
    const before=await raw(store=>store.getAll());
    for(const entry of [['01','1',2,2,0,0,0,0],['4','01',2,2,0,0,0,0],['4','8',-1,2,0,0,0,0],
        ['4','8',1,null,0,0,0,0],['4','8',1,2,0,'0',0,0],['4','8',1,2,0,0,0],roster[0]]){
        await assert.rejects(quick(start+hour,{tribeRoster:[roster[0],entry]}));
    }
    await assert.rejects(full(start+hour,{tribeRoster:[['2','0',1,25,0,0,0,-1]]}));
    for(const invalid of [{'1':[0,0]},{'1':[0],'3':[0]},{'1':[-1]},{'1':[1000000]},{'3':['0']}]){
        await assert.rejects(map(start,{positions:invalid}));
    }
    const signal=AbortSignal.abort();
    await assert.rejects(map(start,{signal}));
    await assert.rejects(cache.readTribeHistory(base,{loadedAt:start,signal}));
    assert.deepEqual(await raw(store=>store.getAll()),before);
    assert.deepEqual((await read(start)).current.positions,members);
});

test('a late write failure rolls back both the ranking and its tribe roster',async t=>{
    const {full,quick,raw}=setup();
    await full(start);
    const before=await raw(store=>store.getAll());
    const put=IDBObjectStore.prototype.put;
    t.mock.method(IDBObjectStore.prototype,'put',function(data,key){
        if(key===world+'|history')throw Error('Storage full');
        return put.call(this,data,key);
    });
    await assert.rejects(quick(start+hour),/Storage full/);
    await assert.rejects(full(start+hour),/Storage full/);
    assert.deepEqual(await raw(store=>store.getAll()),before);
});

test('damaged tribe data cannot contaminate other timestamps or the main ranking',async()=>{
    const {cache,full,quick,map,read,raw}=setup();
    const later=start+hour;
    await full(start);await map(start);await quick(later);await map(later);
    const key=[world,later,'tribeMap'];
    const broken=await raw(store=>store.get(key));
    await raw(store=>store.put({...broken,loadedAt:start},key));
    assert.deepEqual((await read(later)).current,{loadedAt:later,roster,positions:null});
    await raw(store=>store.delete([world,later,'tribe']));
    assert.equal(await map(later),false);
    assert.deepEqual(await read(later,start),{current:null,previous:{loadedAt:start,roster,positions:members}});
    assert.equal((await cache.read(base)).quick.loadedAt,later);
});

test('thinning and scoped cleanup prune matching tribe records and reject late maps',async()=>{
    const {cache,full,quick,map,read,raw}=setup();
    await full(start);await map(start);
    const earlier=start+hour,later=start+hour*2;
    await quick(earlier);await map(earlier);
    await quick(later);await map(later);
    assert.deepEqual((await read(later,earlier)).previous,{loadedAt:earlier,roster,positions:members});
    await full(earlier,{includeVillages:false});await map(earlier,{includeVillages:false});
    await cache.clearHistory(base,{fullLoadedAt:start});
    const retained=await read(later,start);
    assert.deepEqual(retained.current.positions,members);
    assert.deepEqual(retained.previous.positions,members);
    assert.equal((await read(earlier)).current,null);
    assert.equal(await map(earlier),false);
    assert.deepEqual((await cache.readTribeHistory(base,{loadedAt:earlier,includeVillages:false})).current.positions,members);
    const last=start+32*24*hour;
    await full(last);await full(last+hour);
    const keys=await raw(store=>store.getAllKeys());
    assert.ok(!keys.some(key=>Array.isArray(key)&&key[0]===world&&key[1]<last));
    assert.equal(await map(start),false);
});
