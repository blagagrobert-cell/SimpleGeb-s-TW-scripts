'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {IDBFactory,IDBObjectStore}=require('fake-indexeddb');
const development=require('../scripts/combined-records.js');
const library=require('../scripts/library/combined-records.js');
const base='https://world.invalid/game.php?village=7&screen=ranking&mode=in_a_day';
const world=new URL(base).origin,start=Date.UTC(2026,11,1,12),hour=3600000;
const score=(id,points)=>({id,points,oda:null,odd:null,ods:null,odTotal:null});
const row=(id,total,points)=>({...score(id,points),name:'Example '+id,total,loot:0,scavenge:total,villages:3,
    lootDate:'today',scavengeDate:'today',villagesDate:'today'});
const create=source=>source.createRankingCache({indexedDB:new IDBFactory(),setTimeout,clearTimeout});

for(const [edition,source] of [['development',development],['Library',library]]){
    test(edition+' player comparison reads each eligible observation once for five players',async t=>{
        const cache=create(source),ids=['3','5','1','4','2'];
        await cache.write(base,[row('1',50,0),row('2',50,15),row('3',30,20),row('4',20,null)],start,{complete:true});
        await cache.writeQuick(base,[score('4',0),score('2',19),score('1',25),score('3',null)],start+hour,{fullLoadedAt:start});
        const currentRows=[row('3',70,30),row('1',55,25),row('2',51,19),row('5',20,8)];
        await cache.write(base,currentRows,start+2*hour,{complete:true});
        await cache.writeQuick(base,currentRows,start+3*hour,{fullLoadedAt:start+2*hour});
        await cache.write(base,currentRows,start+4*hour,{complete:true});
        const options={fullLoadedAt:start+2*hour,currentRows};
        const single=await cache.readPlayerHistory(base,{...options,id:'3'});
        const reads=[],get=IDBObjectStore.prototype.get;
        t.mock.method(IDBObjectStore.prototype,'get',function(key){
            assert.equal(this.transaction.mode,'readonly');
            reads.push(key);
            return get.call(this,key);
        });
        const result=await cache.readPlayersHistory(base,{...options,ids});
        assert.deepEqual(reads,[world+'|history',[world,start],[world,start+hour],[world,start+2*hour]]);
        assert.deepEqual([...result.keys()],ids);
        assert.deepEqual(result.get('3'),single);
        assert.deepEqual(result.get('3').map(s=>[s.rank,s.points]),[[3,20],[null,null],[1,30]]);
        assert.deepEqual(result.get('1').map(s=>[s.rank,s.points]),[[1,0],[null,25],[2,25]]);
        assert.deepEqual(result.get('2').map(s=>s.rank),[1,null,3]);
        assert.deepEqual(result.get('4').map(s=>s.points),[null,0,null]);
        assert.deepEqual(result.get('5').map(s=>s.total),[null,null,20]);
    });
}

test('player comparison shares roster-wide score dates and respects world, mode and Quick cutoffs',async()=>{
    const cache=create(library),ids=['1','2'];
    const currentRows=[row('1',20,10),row('2',15,12),row('9',25,5)];
    await cache.write(base,[row('1',10,null),row('9',11,0)],start,{complete:true,includeVillages:false});
    await cache.write(base,[row('1',100,70)],start,{complete:true});
    await cache.writeQuick(base,[score('9',null),{...score('1',null),odd:20}],start+hour,
        {includeVillages:false,fullLoadedAt:start});
    await cache.write(base,currentRows,start+2*hour,{complete:true,includeVillages:false});
    const options={ids,includeVillages:false,currentRows,fullLoadedAt:start+2*hour,statsLoadedAt:start+3*hour};
    await cache.writeQuick(base,currentRows,start+3*hour,options);
    await cache.writeQuick(base,currentRows,start+4*hour,options);
    const result=await cache.readPlayersHistory(base,options);
    for(const samples of result.values()){
        assert.deepEqual(samples.map(s=>s.comparableStats),[true,false,true,true],'only unselected player 9 matches the first reading');
        assert.deepEqual(samples.map(s=>s.villages),[null,null,null,null]);
    }
    assert.deepEqual(result.get('1').map(s=>s.total),[10,null,20,null]);
    assert.deepEqual(result.get('1').map(s=>s.odd),[null,20,null,null]);
    assert.deepEqual(result.get('2').map(s=>s.points),[null,null,12,12]);
    const empty=await cache.readPlayersHistory('https://other.invalid/',options);
    assert.deepEqual([...empty],[['1',[]],['2',[]]]);
});

test('player comparison rejects invalid IDs, duplicates, oversized selections and cancelled requests',async()=>{
    const cache=create(development);
    for(const ids of [undefined,'1',[],['0'],[1],['1','1'],['1','x'],['1','2','3','4','5','6']]){
        await assert.rejects(cache.readPlayersHistory(base,{ids,fullLoadedAt:start}),/invalid/i);
    }
    await assert.rejects(cache.readPlayersHistory(base,{ids:['1','2'],fullLoadedAt:start,signal:AbortSignal.abort()}),/cancel|abort/i);
});
