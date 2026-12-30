'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {sortRankingRows,defaultSortDirection}=require('../scripts/combined-records.js');
const numeric=['points','total','loot','villages','scavenge','oda','odd','ods','odTotal','members'];
const ids=rows=>rows.map(row=>row.id);

test('first sort is ascending for rank, names and distance and descending for scores and counts',()=>{
    for(const key of ['rank','name','tribe','distance'])assert.equal(defaultSortDirection(key),'asc',key);
    for(const key of numeric)assert.equal(defaultSortDirection(key),'desc',key);
});

test('numeric sorting preserves zero, stable ties and unavailable values last in both directions',()=>{
    for(const key of numeric){
        const values=[null,2,10,2,0,'30',undefined,NaN,Infinity,-1,1.2,Number.MAX_SAFE_INTEGER+1];
        const rows=values.map((value,id)=>({id,[key]:value}));
        const missing=[0,5,6,7,8,9,10,11];
        assert.deepEqual(ids(sortRankingRows(rows,key,'asc')),[4,1,3,2,...missing],key);
        assert.deepEqual(ids(sortRankingRows(rows,key,'desc')),[2,1,3,4,...missing],key);
    }
    const preview=[{id:1,loot:0,pending:{loot:true}},{id:2,loot:100},{id:3,loot:0}];
    assert.deepEqual(ids(sortRankingRows(preview,'loot','asc')),[3,2,1]);
});

test('natural name ordering handles player and tribe names and keeps unaffiliated players last',()=>{
    const names=['Scout 10','scout 2','SCOUT 2','   ',null,7,'Alpha'];
    const rows=names.map((name,id)=>({id,name,tribe:name==null?null:{name}}));
    for(const key of ['name','tribe']){
        assert.deepEqual(ids(sortRankingRows(rows,key,'asc')),[6,1,2,0,3,4,5]);
        assert.deepEqual(ids(sortRankingRows(rows,key,'desc')),[0,1,2,6,3,4,5]);
    }
    assert.deepEqual(ids(sortRankingRows([{id:1,name:'A',tribe:{name:'Y'}},{id:2,name:'B',tribe:{name:'X'}}],'tribe','asc')),[2,1]);
});

test('distance uses full precision and rank ties retain input order even in descending order',()=>{
    const rows=[{id:9,rank:3,distance:5.004},{id:7,rank:1,distance:5},{id:1,rank:1,distance:5},{id:8,rank:0,distance:null}];
    assert.deepEqual(ids(sortRankingRows(rows,'distance','asc')),[7,1,9,8]);
    assert.deepEqual(ids(sortRankingRows(rows,'distance','desc')),[9,7,1,8]);
    assert.deepEqual(ids(sortRankingRows(rows,'rank','asc')),[7,1,9,8]);
    assert.deepEqual(ids(sortRankingRows(rows,'rank','desc')),[9,7,1,8]);
});

test('the whole filtered list is sorted before pagination without rewriting rows or original ranks',()=>{
    const rows=Object.freeze(Array.from({length:32},(_,i)=>Object.freeze({id:i,rank:i+1,points:i})));
    const sorted=sortRankingRows(rows,'points','desc');
    assert.equal(sorted.length,rows.length);
    assert.equal(sorted[0],rows[31]);
    assert.equal(sorted[0].rank,32);
    assert.equal(sorted[25],rows[6]);
    assert.equal(rows[0].rank,1);
    assert.deepEqual(sortRankingRows(rows,null,null),rows);
});
