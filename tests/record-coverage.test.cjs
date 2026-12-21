'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {IDBFactory}=require('fake-indexeddb');
const requestClock=require('./fixtures/request-clock.cjs');
const development=require('../scripts/combined-records.js');
const library=require('../scripts/library/combined-records.js');
const url='https://synthetic-world.invalid/game.php?screen=ranking&mode=in_a_day';
const ids=[1,2,3,4,5,6,7,8,9],hour=3600000;
const record=id=>({id:String(id),name:'Player '+id,scavenge:100-id,loot:100-id,total:200-2*id,
    villages:100-id,points:100,scavengeDate:'today',lootDate:'today',villagesDate:'today'});
function page(type,offset,players,next=null){
    const rows=players.map((id,i)=>'<tr><td>'+(offset+i+1)+'</td><td><a href="?screen=info_player&id='+id+
        '">Player '+id+'</a></td><td></td><td>'+(id===10&&offset===3?94:100-id)+'</td><td>today</td></tr>').join('');
    const link=next?'<a href="?screen=ranking&mode=in_a_day&type='+type+'&offset='+next+'">Next</a>':'';
    return '<select><option selected value="'+type+'"></option></select><table id="in_a_day_ranking_table"><tr>'+
        '<th>x</th>'.repeat(5)+'</tr>'+rows+'</table><table><tr><td>'+link+'</td></tr></table>';
}

async function full(t,source,ranking,{failReads=0,includeVillages=true,seedVillages=includeVillages,missedUpdate=false}={}){
    const {window:w}=new JSDOM('<div id="content_value"></div>',{url});
    w.indexedDB=new IDBFactory();w.confirm=()=>true;w.game_data={player:{id:6}};
    const cache=source.createRankingCache(w),gate=source.createWorldRefreshGate(w);
    const seed=missedUpdate?ids.slice(0,-1):ids;
    const initial=seed.map(record);
    if(!seedVillages)for(const row of initial){row.villages=0;row.villagesDate='—';}
    await cache.write(url,initial,Date.now()-3*hour,{complete:true,includeVillages:seedVillages});
    const read=cache.read.bind(cache);
    let reads=0,clock=0;
    cache.read=(...args)=>++reads<=failReads?Promise.reject(Error('Ranking cache read timed out.')):read(...args);
    w.performance.now=()=>clock;
    const offsets=[],exports=[];
    w.fetch=async target=>{
        clock+=350;
        const u=new URL(target),type=u.searchParams.get('type'),offset=Number(u.searchParams.get('offset'));
        if(type==='scavenge')offsets.push(offset);
        if(!type)exports.push(u.pathname);
        const body=type?ranking(type,offset,offsets):u.pathname==='/map/player.txt'?'6,Player,0,1,152,1':
            u.pathname==='/map/village.txt'?'1,Town,500,501,6,152,1':'1,6,22';
        return {ok:true,status:200,url:target,text:async()=>body};
    };
    const action=name=>w.document.querySelector('[data-action="'+name+'"]');
    t.after(()=>{action('close')?.click();w.close();});
    source.mount(w,cache,options=>source.loadRankings({...options,...requestClock()}));
    const button=action(failReads?'load':'refresh');
    for(let i=0;i<300&&(button.hidden||button.disabled);i++)await new Promise(r=>setImmediate(r));
    assert.equal(button.hidden||button.disabled,false);
    if(!includeVillages){
        w.document.querySelector('[data-field=include-villages]').click();
        for(let i=0;i<300&&button.disabled;i++)await new Promise(r=>setImmediate(r));
        assert.equal(button.disabled,false);
    }
    // A second tab saved a newer Full while this panel missed its notification.
    if(missedUpdate)await source.createRankingCache(w).write(url,ids.map(record),Date.now()-2*hour,{complete:true});
    const before=await read(url,{includeVillages:seedVillages});
    await button.onclick();
    const {quick,...saved}=await read(url,{includeVillages})||{};
    const originalMode=await read(url,{includeVillages:seedVillages});
    const status=w.document.querySelector('[data-role=status-copy]').textContent;
    return {before,saved,originalMode,quick,offsets,exports,reads,status,deadline:(await gate.read()).nextAllowedAt};
}
function preserved(result){
    assert.equal(result.saved.loadedAt,result.before.loadedAt,'a missing entry must not become a new Full');
    assert.deepEqual(result.saved,result.before);
    assert.equal(result.quick.rows.find(row=>row.id==='6').points,152);
    assert.equal(result.exports.length,6);
    assert.match(result.status,/incomplete.*Quick Refresh/i);
    assert.ok(result.deadline>Date.now());
}
for(const [name,source] of [['development',development],['Library',library]]){
    test(name+' protects a newer Full after a missed tab notification',async t=>{
        const result=await full(t,source,type=>page(type,0,type==='scavenge'?[1,2,3,4,5,6,7,8,10]:ids),{missedUpdate:true});
        preserved(result);
        assert.equal(result.saved.rows.find(row=>row.id==='9').scavenge,91);
    });
    for(const includeVillages of [false,true]){
        const settings={seedVillages:!includeVillages,includeVillages};
        test(name+' checks a blank shared ranking when switching Villages '+(includeVillages?'on':'off'),async t=>{
            const result=await full(t,source,(type,offset,seen)=>
                page(type,0,type==='scavenge'&&seen.length===1?[]:ids),settings);
            assert.deepEqual(result.offsets,[0,0]);
            assert.equal(result.saved.rows.find(row=>row.id==='6').total,188);
            assert.equal(result.saved.includeVillages,includeVillages);
            assert.ok(!result.saved.previous);
            assert.deepEqual(result.originalMode,result.before);
        });
        test(name+' refuses a vanished plunder entry without borrowing a Quick roster when switching Villages '+(includeVillages?'on':'off'),async t=>{
            const result=await full(t,source,type=>page(type,0,type==='loot_res'?[1,2,3,4,5,6,7,8,10]:ids),settings);
            assert.equal(result.saved.loadedAt,undefined);
            assert.equal(result.quick,undefined);
            assert.deepEqual(result.originalMode,result.before);
            assert.deepEqual(result.exports,[]);
            assert.ok(result.deadline>Date.now());
        });
    }
    test(name+' catches a new entrant replacing the exact missing rank without moving shared IDs',async t=>{
        const result=await full(t,source,(type,offset,seen)=>{
            if(type!=='scavenge')return page(type,0,ids);
            if(offset===3)return page(type,3,seen.length===2?[4,5]:[4,5,10],6);
            return page(type,offset,ids.slice(offset,offset+3),offset?null:3);
        });
        assert.deepEqual(result.offsets,[0,3,6,3]);
        preserved(result);
    });
    test(name+' detects a player shifting onto an already-read page after a deletion',async t=>{
        const result=await full(t,source,(type,offset)=>{
            if(type!=='scavenge')return page(type,0,ids);
            const current=offset>=6?ids.slice(1):ids;
            return page(type,offset,current.slice(offset,offset+3),offset<6?offset+3:null);
        });
        preserved(result);
    });
    test(name+' retries a failed local restore before a blank category can overwrite the saved roster',async t=>{
        const result=await full(t,source,type=>page(type,0,type==='scavenge'?[]:ids),{failReads:1});
        assert.equal(result.reads,2);
        assert.deepEqual(result.offsets,[0,0]);
        preserved(result);
    });
    test(name+' leaves the hour available when the local retry also fails',async t=>{
        const result=await full(t,source,type=>page(type,0,ids),{failReads:2});
        assert.equal(result.reads,2);
        assert.equal(result.deadline,0);
        assert.deepEqual(result.offsets,[]);
        assert.deepEqual(result.exports,[]);
        assert.deepEqual(result.saved,result.before);
        assert.match(result.status,/no hourly refresh used/i);
    });
}

for(const type of ['loot_vil','loot_res']){
    test('a previously listed '+type+' entry cannot vanish unnoticed even when the count is unchanged',async t=>{
        const result=await full(t,library,category=>page(category,0,category===type?[...ids.slice(0,-1),10]:ids));
        preserved(result);
    });
}
test('a player leaving all sources and an explicit zero are valid observations',async t=>{
    const result=await full(t,development,type=>page(type,0,[...ids.slice(0,-1),10]).replace('>90<','>0<').replace('>92<','>0<'));
    assert.equal(result.quick,undefined);
    assert.equal(result.saved.rows.some(row=>row.id==='9'),false);
    assert.equal(result.saved.rows.find(row=>row.id==='8').scavenge,0);
    assert.match(result.status,/Complete:/);
});
