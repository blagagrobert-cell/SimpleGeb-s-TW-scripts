'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {IDBFactory}=require('fake-indexeddb');
const {createRankingCache,compareSnapshots,aggregateTribes}=require('../scripts/combined-records.js');
const base='https://world.invalid/game.php?screen=ranking&mode=in_a_day';
const scores={points:80,oda:12,odd:0,ods:5,odTotal:19};
const fields=Object.keys(scores);
const unchanged={isNew:false,totalDelta:0,lootDelta:0,scavengeDelta:0,villagesDelta:0,rankDelta:0};
function player(id,total,values={}) {
    return {id,name:'Player '+id,tribe:{id,name:'Tribe '+id},total,loot:total,scavenge:0,villages:1,
        lootDate:'today',scavengeDate:'—',villagesDate:'yesterday',...values};
}
const values=row=>Object.fromEntries(fields.map(key=>[key,row[key]]));
const environment=()=>({indexedDB:new IDBFactory(),setTimeout,clearTimeout});

test('both snapshots retain optional scores and signed changes without altering resource or tribe ranks',async()=>{
    const cache=createRankingCache(environment());
    const next={points:0,oda:12,odd:4,ods:1,odTotal:21};
    const other=player('2',10,{points:900,oda:1000,odd:800,ods:400,odTotal:2200});
    await cache.write(base,[other,player('1',50,scores)],100,{complete:true});
    await cache.write(base,[other,player('1',50,next)],200,{complete:true});
    const {rows,previous}=await cache.read(base);
    assert.deepEqual(values(rows[0]),next);
    assert.deepEqual(values(previous.rows[0]),scores);
    const ranks=list=>list.map(({id,total,rank})=>[id,total,rank]);
    assert.deepEqual(ranks(rows),[['1',50,1],['2',10,2]]);
    assert.deepEqual(ranks(aggregateTribes(rows)),ranks(rows));
    const changes=compareSnapshots(rows,previous.rows);
    assert.deepEqual(changes.players.get('1'),{...unchanged,pointsDelta:-80,odaDelta:0,oddDelta:4,odsDelta:-4,odTotalDelta:2});
    assert.deepEqual(changes.tribes.get('1'),unchanged);
});

test('matched players need two valid values for each optional change independently',()=>{
    const compare=(after,before)=>compareSnapshots([player('1',50,after)],[player('1',50,before)]).players.get('1');
    assert.deepEqual(compare(scores,{}),unchanged);
    assert.deepEqual(compare({},scores),unchanged);
    assert.deepEqual(compare(scores,{points:0}),{...unchanged,pointsDelta:80});
    assert.deepEqual(compareSnapshots([player('1',50,scores)],[]).players.get('1'),{isNew:true});
    for(const bad of [null,undefined,'0',-1,1.5,NaN,Infinity,Number.MAX_SAFE_INTEGER+1]) {
        const invalid=Object.fromEntries(fields.map(key=>[key,bad]));
        assert.deepEqual(compare(scores,invalid),unchanged);
        assert.deepEqual(compare(invalid,scores),unchanged);
    }
});

test('a legacy points-only snapshot and malformed cached scores retain valid resource history',async()=>{
    const env=environment(),cache=createRankingCache(env);
    const legacy={schema:1,world:new URL(base).origin,loadedAt:100,complete:true,rows:[player('1',50,{points:10})]};
    const invalid={points:'5',oda:-1,odd:2.5,ods:Number.MAX_SAFE_INTEGER+1,odTotal:0};
    const stored={...legacy,loadedAt:200,previous:legacy,rows:[player('1',50,invalid)]};
    await new Promise((resolve,reject)=>{
        const request=env.indexedDB.open('sg-combined-ranking-cache',1);
        request.onupgradeneeded=()=>request.result.createObjectStore('snapshots');
        request.onerror=()=>reject(request.error);
        request.onsuccess=()=>{
            const db=request.result,tx=db.transaction('snapshots','readwrite');
            tx.oncomplete=()=>{db.close();resolve();};
            tx.onabort=()=>{db.close();reject(tx.error);};
            tx.objectStore('snapshots').put(stored,stored.world);
        };
    });
    const {rows,previous}=await cache.read(base);
    assert.deepEqual(values(previous.rows[0]),{points:10,oda:null,odd:null,ods:null,odTotal:null});
    assert.deepEqual(values(rows[0]),{points:null,oda:null,odd:null,ods:null,odTotal:0});
    assert.deepEqual(compareSnapshots(rows,previous.rows).players.get('1'),unchanged);
    await cache.write(base,[player('1',50,scores)],300,{complete:true});
    const latest=await cache.read(base);
    assert.deepEqual(compareSnapshots(latest.rows,latest.previous.rows).players.get('1'),{...unchanged,odTotalDelta:19});
});
