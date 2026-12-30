'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const source=['core','continents','tribe-performance'].map(name=>fs.readFileSync(__dirname+'/../src/shared/'+name+'.js','utf8')).join('\n');
const {tribePerformance,tribePerformances}=vm.runInThisContext('(function(){'+source+'\nreturn {tribePerformance,tribePerformances};})()');
const previous={
    loadedAt:1000,
    roster:[
        ['1','3',2,100,10,null,0,12],
        ['2','3',1,80,5,20,0,40],
        ['3','3',1,75,3,7,null,13],
        ['4','0',2,20,0,0,null,0]
    ],
    positions:{1:[0,1],2:[2],3:[3],4:[4,999999]}
};
const current={
    loadedAt:2000,
    roster:[
        ['4','3',2,20,0,0,null,0],
        ['2','3',2,55,6,29,0,44],
        ['1','3',1,130,13,0,0,15],
        ['3','9',1,75,3,7,null,13]
    ],
    positions:{1:[0],2:[1,2],3:[3],4:[4,999999]}
};

test('roster changes affect totals while matched members supply the stable sum and average',()=>{
    const copy=structuredClone([current,previous]);
    const result=tribePerformance('3',current,previous);
    assert.deepEqual(result,{
        members:3,priorMembers:3,joined:['4'],left:['3'],stayed:['2','1'],
        metrics:{
            points:{current:205,previous:255,delta:-50,stable:5,average:2.5,count:3,priorCount:3,paired:2},
            oda:{current:19,previous:18,delta:1,stable:4,average:2,count:3,priorCount:3,paired:2},
            odd:{current:29,previous:27,delta:null,stable:9,average:9,count:3,priorCount:2,paired:1},
            ods:{current:0,previous:0,delta:null,stable:0,average:0,count:2,priorCount:2,paired:2},
            odTotal:{current:59,previous:65,delta:-6,stable:7,average:3.5,count:3,priorCount:3,paired:2},
            owned:{current:5,previous:4,delta:1,stable:0,average:0,count:3,priorCount:3,paired:2}
        },
        territory:{gained:2,lost:1}
    });
    assert.deepEqual([current,previous],copy);
});

test('missing observations stay distinct from a roster with no members of the selected tribe',()=>{
    const first=tribePerformance('3',current,null);
    assert.equal(first.members,3);assert.equal(first.priorMembers,null);
    assert.deepEqual(first.metrics.points,{current:205,previous:null,delta:null,stable:null,average:null,count:3,priorCount:null,paired:null});
    for(const key of ['joined','left','stayed','territory'])assert.equal(first[key],null);
    const missing=tribePerformance('3',null,previous);
    assert.equal(missing.members,null);assert.equal(missing.metrics.owned.previous,4);
    assert.equal(missing.metrics.owned.count,null);assert.equal(missing.left,null);
    const formed=tribePerformance('9',current,previous);
    assert.equal(formed.priorMembers,0);assert.deepEqual(formed.joined,['3']);
    assert.deepEqual(formed.metrics.points,{current:75,previous:null,delta:null,stable:null,average:null,count:1,priorCount:0,paired:0});
    assert.equal(formed.metrics.ods.current,null);assert.equal(formed.metrics.ods.count,0);
    assert.deepEqual(formed.territory,{gained:1,lost:0});
});

test('coordinate sets ignore internal transfers and count real changes even at equal village totals',()=>{
    const moved={...previous,loadedAt:2000,positions:{1:[0,2],2:[1],3:[3],4:[4,999999]}};
    assert.deepEqual(tribePerformance('3',moved,previous).territory,{gained:0,lost:0});
    moved.positions[1]=[0,500501];
    assert.deepEqual(tribePerformance('3',moved,previous).territory,{gained:1,lost:1});
    for(const positions of [null,{}, {1:[0],2:[2],3:[3]}, {1:[0,2],2:[2],3:[3]}, {1:[0,1000000],2:[2],3:[3]}]){
        const result=tribePerformance('3',{...moved,positions},previous);
        assert.equal(result.territory,null);
        assert.equal(result.metrics.owned.delta,0,'map coverage does not change player export totals');
    }
    assert.equal(tribePerformance('3',moved,{...previous,positions:null}).territory,null);
});

test('zero-village members need no map entry and missing OD is not a recorded zero',()=>{
    const id='9007199254740993';
    const old={loadedAt:1000,roster:[[id,'7',0,0,null,null,null,null]],positions:{}};
    const next={loadedAt:2000,roster:[[id,'7',1,100,0,0,0,0]],positions:{[id]:[0]}};
    const result=tribePerformance('7',next,old);
    assert.deepEqual(result.stayed,[id]);
    assert.deepEqual(result.territory,{gained:1,lost:0});
    assert.equal(result.metrics.points.delta,100);
    assert.deepEqual(result.metrics.oda,{current:0,previous:null,delta:null,stable:null,average:null,count:1,priorCount:0,paired:0});
});

test('all tribes use current membership, excluding unaffiliated players and retaining partial legacy coverage',()=>{
    const roster=[...current.roster,['5','0',0,200,0,0,0,0],['6','3',null,null,0,null,null,null]];
    const latest={...current,roster};
    const table=tribePerformances(latest,previous);
    assert.deepEqual([...table.keys()],['3','9']);
    for(const [id,result] of table)assert.deepEqual(result,tribePerformance(id,latest,previous));
    const red=table.get('3');
    assert.equal(red.members,4);
    assert.equal(red.territory,null);
    assert.equal(red.metrics.owned.current,5);
    assert.equal(red.metrics.owned.delta,null);
    assert.equal(red.metrics.points.count,3);
    assert.equal(red.metrics.points.current,205);
    assert.equal(red.metrics.points.delta,null);
    assert.equal(red.metrics.points.stable,5);
    assert.equal(tribePerformances(null,previous).size,0);
});

test('overflow and malformed player identities never create a numeric comparison',()=>{
    const max=Number.MAX_SAFE_INTEGER;
    const rows=value=>['1','2'].map(id=>[id,'7',0,value,0,0,0,0]);
    const old={loadedAt:1000,roster:rows(0),positions:null};
    const next={loadedAt:2000,roster:rows(max),positions:null};
    const {points}=tribePerformance('7',next,old).metrics;
    assert.deepEqual(points,{current:null,previous:0,delta:null,stable:null,average:null,count:2,priorCount:2,paired:2});
    const before={...old,roster:[...old.roster,['3','7',0,max,0,0,0,0]]};
    const after={...next,roster:[...next.roster,['3','7',0,0,0,0,0,0]]};
    assert.equal(tribePerformance('7',after,before).metrics.points.stable,max,'safe net after large signed changes');
    const duplicate={...next,roster:[next.roster[0],next.roster[0]]};
    assert.equal(tribePerformance('7',duplicate,old).members,null);
    for(const id of ['0','07',7])assert.equal(tribePerformance(id,next,old).members,null);
});
