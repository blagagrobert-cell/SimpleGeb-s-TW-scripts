'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const development=require('../scripts/combined-records.js');
const library=require('../scripts/library/combined-records.js');

const exportsByFile={
    player:'12,Listed,8,2,3800,1\n9007199254740993,Other,8,1,160,2\n7,Independent,0,0,0,3',
    kill_att:'1,9007199254740993,9\n2,12,0',
    kill_def:'1,12,4\n2,7,0',
    kill_sup:'1,42,6\n2,9007199254740993,0',
    kill_all:'1,9007199254740993,18\n2,12,5'
};
const ranked=[{id:'12',rank:1,tribe:{id:'3'},villages:23},{id:'42',rank:2}];
async function collect(api,overrides={},strict=false){
    const calls=[];
    const result=await api.collectPlayerScores(ranked,{
        url:'https://world.invalid/game.php?village=10&t=20',signal:new AbortController().signal,strict,
        progress:()=>{},pace:async()=>{calls.push('pace');},
        fetch:async url=>{
            calls.push(url);
            const file=url.split('/').pop().split('.')[0];
            return {url,status:200,ok:true,headers:new Headers(),text:async()=>overrides[file]??exportsByFile[file]};
        }
    });
    assert.deepEqual(calls,Object.keys(exportsByFile).flatMap(file=>['pace','https://world.invalid/map/'+file+'.txt']));
    return result;
}

for(const [edition,api] of Object.entries({development,library})){
    test(edition+' collects every exported member from the same five paced reads, independent of record rankings',async()=>{
        const {rows,tribeRoster,unavailable}=await collect(api,{},true);
        assert.deepEqual(unavailable,[]);
        assert.deepEqual(tribeRoster,[
            ['12','8',2,3800,0,4,null,5],
            ['9007199254740993','8',1,160,9,null,0,18],
            ['7','0',0,0,null,0,null,null]
        ]);
        assert.deepEqual(rows,[
            {id:'12',rank:1,tribe:{id:'3'},villages:23,points:3800,oda:0,odd:4,ods:null,odTotal:5},
            {id:'42',rank:2,points:null,oda:null,odd:null,ods:6,odTotal:null}
        ]);
        assert.equal('points' in ranked[0],false);
    });
}

test('invalid player data leaves no partial roster and optional OD failures leave a gap in that category',async()=>{
    const broken={player:exportsByFile.player+'\ninvalid'};
    const missing=await collect(library,broken);
    assert.equal(missing.tribeRoster,null);
    assert.equal(missing.rows[0].points,null);
    assert.equal(missing.rows[0].odd,4);
    assert.deepEqual(missing.unavailable,['Player points unavailable.']);
    await assert.rejects(collect(library,broken,true),/Player points unavailable/);
    const partial=await collect(library,{kill_att:'bad export'});
    assert.deepEqual(partial.tribeRoster[0],['12','8',2,3800,null,4,null,5]);
    assert.deepEqual(partial.unavailable,['ODA unavailable.']);
});
