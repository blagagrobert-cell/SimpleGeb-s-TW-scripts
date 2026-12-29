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
function page(type,offset,players,next=null,rank=(_,i)=>offset+i+1,score=id=>id===10&&offset===3?94:100-id){
    const rows=players.map((id,i)=>'<tr><td>'+rank(id,i)+'</td><td><a href="?screen=info_player&id='+id+
        '">Player '+id+'</a></td><td></td><td>'+score(id)+'</td><td>today</td></tr>').join('');
    const link=next?'<a href="?screen=ranking&mode=in_a_day&type='+type+'&offset='+next+'">Next</a>':'';
    return '<select><option selected value="'+type+'"></option></select><table id="in_a_day_ranking_table"><tr>'+
        '<th>x</th>'.repeat(5)+'</tr>'+rows+'</table><table><tr><td>'+link+'</td></tr></table>';
}

async function full(t,source,ranking,{
    failReads=0,includeVillages=true,seedVillages=includeVillages,missedUpdate=false,
    initialRows,newerOtherMode,quickAfterBoth=false,interruptRead,firstLoad=false,trackedType='scavenge'
}={}){
    const {window:w}=new JSDOM('<div id="content_value"></div>',{url});
    w.indexedDB=new IDBFactory();w.confirm=()=>true;w.game_data={player:{id:6}};
    const cache=source.createRankingCache(w),gate=source.createWorldRefreshGate(w);
    const seed=missedUpdate?ids.slice(0,-1):ids;
    const initial=initialRows??seed.map(record);
    const seedFull=async(rows,mode,loadedAt)=>{
        if(!mode)for(const row of rows){row.villages=0;row.villagesDate='—';}
        await cache.write(url,rows,loadedAt,{complete:true,includeVillages:mode});
    };
    const fullLoadedAt=Date.now()-5*hour;
    if(!firstLoad)await seedFull(initial,seedVillages,fullLoadedAt);
    if(newerOtherMode)await seedFull(newerOtherMode,!seedVillages,fullLoadedAt+2*hour);
    if(quickAfterBoth){
        const scores=initial.map(({id})=>({id,points:123,oda:null,odd:null,ods:null,odTotal:null}));
        await cache.writeQuick(url,scores,fullLoadedAt+3*hour,{includeVillages:seedVillages,fullLoadedAt});
    }
    const read=cache.read.bind(cache);
    let reads=0,clock=0;
    cache.read=(base,options)=>{
        if(options.includeVillages===seedVillages&&++reads<=failReads)throw Error('Ranking cache read timed out.');
        return read(base,options);
    };
    w.performance.now=()=>clock;
    const offsets=[],exports=[];
    w.fetch=async target=>{
        clock+=350;
        const u=new URL(target),type=u.searchParams.get('type'),offset=Number(u.searchParams.get('offset'));
        if(type===trackedType)offsets.push(offset);
        if(!type)exports.push(u.pathname);
        const body=type?ranking(type,offset,offsets):u.pathname==='/map/player.txt'?'6,Player,0,1,152,1':
            u.pathname==='/map/village.txt'?'1,Town,500,501,6,152,1':'1,6,22';
        return {ok:true,status:200,url:target,text:async()=>body};
    };
    const action=name=>w.document.querySelector('[data-action="'+name+'"]');
    t.after(()=>{action('close')?.click();w.close();});
    source.mount(w,cache,options=>source.loadRankings({...options,...requestClock()}));
    const button=action(firstLoad||failReads?'load':'refresh');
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
    const other=newerOtherMode&&await read(url,{includeVillages:!seedVillages});
    if(interruptRead){
        const normal=cache.read;
        cache.read=async(base,options)=>{
            if(interruptRead==='cancel')action('cancel').click();
            if(interruptRead==='failure'&&!options.includeVillages)throw Error('Local read failed');
            return normal(base,options);
        };
    }
    await button.onclick();
    if(other)assert.deepEqual(await read(url,{includeVillages:!seedVillages}),other,'the other mode stays untouched');
    const {quick,...saved}=await read(url,{includeVillages})||{};
    const originalMode=await read(url,{includeVillages:seedVillages});
    const status=w.document.querySelector('[data-role=status-copy]').textContent;
    const partial=await cache.readPartial(url,{includeVillages});
    return {before,saved,originalMode,quick,offsets,exports,reads,status,partial,deadline:(await gate.read()).nextAllowedAt};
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
    test(name+' stops before claiming the hour if the other mode cannot be checked',async t=>{
        const result=await full(t,source,type=>page(type,0,ids),{interruptRead:'failure'});
        assert.deepEqual(result.offsets,[]);
        assert.deepEqual(result.exports,[]);
        assert.equal(result.deadline,0);
        assert.deepEqual(result.saved,result.before);
        assert.match(result.status,/no hourly refresh used/i);
    });
    test(name+' ends the progress message after cancelling the local ranking check',async t=>{
        const result=await full(t,source,type=>page(type,0,ids),{interruptRead:'cancel'});
        assert.match(result.status,/cancelled/i);
        assert.doesNotMatch(result.status,/Checking saved rankings|· Refreshing/);
        assert.equal(result.deadline,0);
        assert.deepEqual(result.offsets,[]);
        assert.deepEqual(result.saved,result.before);
    });
    test(name+' keeps a player who only scavenged when a newcomer hides a missing last row',async t=>{
        const players=Array.from({length:75},(_,i)=>i+1);
        const initialRows=players.filter(id=>id!==74).map(record);
        Object.assign(initialRows.at(-1),{loot:0,villages:0,lootDate:'—',villagesDate:'—',scavenge:24,total:24});
        const result=await full(t,source,(type,offset,seen)=>{
            const restored=type==='scavenge'&&offset===50&&seen.length===4;
            const listed=players.slice(offset,Math.min(offset+25,restored?75:74));
            return page(type,offset,listed,offset<50?offset+25:null);
        },{initialRows});
        assert.equal(result.saved.rows.length,75);
        assert.equal(result.saved.rows.find(row=>row.id==='75').total,25,'use the new reading, never the older score');
        assert.equal(result.saved.previous.rows.length,74);
        assert.equal(result.saved.previous.rows.find(row=>row.id==='75').total,24);
        assert.equal(result.quick,undefined);
        assert.deepEqual(result.offsets,[0,25,50,50]);
        assert.equal(result.exports.length,6);
        assert.ok(result.deadline>Date.now());
    });
    for(const onlyScavenging of [true,false]){
        test(name+' verifies a masked last player after an earlier repair, only scavenging '+onlyScavenging,async t=>{
            const players=Array.from({length:75},(_,i)=>i+1);
            const initialRows=players.filter(id=>id!==74).map(record);
            if(onlyScavenging)Object.assign(initialRows.at(-1),{loot:0,villages:0,lootDate:'—',villagesDate:'—',scavenge:24,total:24});
            const result=await full(t,source,(type,offset,seen)=>{
                const listed=players.slice(offset,offset+25);
                if(type==='scavenge'){
                    if(offset>0&&seen.filter(n=>n===offset).length===1)listed.pop();
                }else if(onlyScavenging&&offset===50)listed.pop();
                return page(type,offset,listed,offset<50?offset+25:null);
            },{initialRows});
            assert.deepEqual(result.offsets,[0,25,50,25,50]);
            assert.equal(result.quick,undefined);
            assert.equal(result.saved.rows.length,75);
            assert.equal(result.saved.rows.find(row=>row.id==='75').scavenge,25);
            assert.equal(result.saved.previous.rows.length,74);
            assert.equal(result.exports.length,6);
            assert.ok(result.deadline>Date.now());
        });
    }
    for(const [count,persistent] of [[51,false],[75,false],[51,true]]){
        test(name+' rechecks a blank final page after a 24/25 page, '+count+' players, persistent '+persistent,async t=>{
            const now=Date.now();
            t.mock.method(Date,'now',()=>now);
            const players=Array.from({length:count},(_,i)=>i+1),initialRows=players.map(record);
            // Losing #51 would silently drop a player. Losing #75 would leave a known plunderer without scavenging.
            const other=count===51?players.slice(0,-1):players;
            if(count===51)Object.assign(initialRows.at(-1),{loot:0,villages:0,lootDate:'—',villagesDate:'—',total:49});
            for(const row of initialRows){row.scavenge--;row.total--;}
            const result=await full(t,source,(type,offset,seen)=>{
                const list=type==='scavenge'?players:other;
                const listed=list.slice(offset,offset+25);
                if(type==='scavenge'){
                    if(offset===25&&seen.length===2)listed.pop();
                    if(offset===50&&(persistent||seen.length===3))listed.length=0;
                }
                return page(type,offset,listed,offset+25<list.length?offset+25:null);
            },{initialRows});
            assert.equal(result.deadline,now+hour);
            if(persistent){
                preserved(result);
                assert.deepEqual(result.offsets,[0,25,50,50]);
                return;
            }
            assert.deepEqual(result.offsets,[0,25,50,50,25]);
            assert.equal(result.quick,undefined);
            assert.equal(result.exports.length,6);
            assert.equal(result.saved.previous.loadedAt,result.before.loadedAt);
            assert.deepEqual(result.saved.rows.map(row=>[row.id,row.scavenge,row.loot,row.villages,row.total]),players.map(id=>{
                const score=100-id,plunder=id>other.length?0:score;
                return [String(id),score,plunder,plunder,score+plunder];
            }));
        });
    }
    // A newcomer fills the count gap. Equal scores share a dense rank,
    // so the remaining entries keep their ranks when player 54 is missing.
    for(const outcome of ['intact','recovered','mechanical Next','still missing','conflicting score']){
        test(name+' verifies a missing player inside a tied final Villages group, '+outcome,async t=>{
            const now=Date.now();
            t.mock.method(Date,'now',()=>now);
            const players=Array.from({length:75},(_,i)=>i+1);
            const villages=id=>id<=50?100-id:5-Math.floor((id-51)/5);
            const rank=id=>id<=50?id:56-villages(id);
            const initialRows=players.filter(id=>id!==26).map(id=>({...record(id),villages:villages(id)}));
            const result=await full(t,source,(type,offset,seen)=>{
                const listed=players.slice(offset,offset+25);
                let next=offset<50?offset+25:null;
                if(type!=='loot_vil')return page(type,offset,listed,next);
                if(offset===50){
                    if(outcome==='mechanical Next')next=75;
                    if(outcome!=='intact'&&(seen.length===3||outcome==='still missing'))listed.splice(3,1);
                }
                const score=id=>id===54&&outcome==='conflicting score'?6:villages(id);
                return page(type,offset,listed,next,rank,score);
            },{initialRows,trackedType:'loot_vil'});
            assert.equal(result.deadline,now+hour);
            const offsets=outcome==='intact'?[0,25,50]:outcome==='mechanical Next'?[0,25,50,75,50]:[0,25,50,50];
            assert.deepEqual(result.offsets,offsets);
            if(outcome==='still missing'||outcome==='conflicting score')return preserved(result);
            assert.equal(result.quick,undefined);
            assert.equal(result.saved.previous.loadedAt,result.before.loadedAt);
            assert.deepEqual(result.saved.rows.map(row=>[row.id,row.villages]),players.map(id=>[String(id),villages(id)]));
        });
    }
    // A newcomer fills the old final page on the reread. Its previously
    // blank successor can now contain the displaced last player.
    for(const outcome of ['scavenging only','also plunders','departed','invalid rank','no checks left']){
        test(name+' verifies the blank after ranking growth and a short page, '+outcome,async t=>{
            const now=Date.now();
            t.mock.method(Date,'now',()=>now);
            const players=Array.from({length:51},(_,i)=>i+1),initialRows=players.filter(id=>id!==50).map(record);
            const plunders=outcome==='also plunders',limited=outcome==='no checks left';
            if(!plunders)Object.assign(initialRows.at(-1),{loot:0,villages:0,lootDate:'—',villagesDate:'—'});
            const last=initialRows.at(-1);
            last.scavenge=48;last.total=48+last.loot;
            const result=await full(t,source,(type,offset,seen)=>{
                const scavenge=type==='scavenge',list=scavenge||plunders?players:players.slice(0,50);
                const listed=list.slice(offset,offset+25);
                if(scavenge){
                    const first=seen.filter(n=>n===offset).length===1;
                    if(first&&(offset===25||limited&&offset===0))listed.pop();
                    if(offset===50){
                        if(first||outcome==='departed')listed.length=0;
                        if(!first&&outcome==='invalid rank')return page(type,offset,listed).replace('<td>51</td>','<td>49</td>');
                    }
                }
                return page(type,offset,listed,offset+25<list.length?offset+25:null);
            },{initialRows,includeVillages:!limited});
            assert.equal(result.deadline,now+hour);
            assert.deepEqual(result.offsets,limited?[0,0,25,50,25]:[0,25,50,25,50]);
            if(limited||outcome==='invalid rank')return preserved(result);
            assert.equal(result.quick,undefined);
            assert.equal(result.saved.previous.loadedAt,result.before.loadedAt);
            const expected=outcome==='departed'?players.slice(0,50):players;
            assert.deepEqual(result.saved.rows.map(row=>[row.id,row.scavenge,row.total]),expected.map(id=>
                [String(id),100-id,(100-id)*(id===51&&!plunders?1:2)]));
        });
    }
    test(name+' rechecks a missing final scavenger after confirming a new leader at a page boundary',async t=>{
        const players=Array.from({length:49},(_,i)=>i+1),initialRows=players.slice(1).map(record);
        Object.assign(initialRows.at(-1),{loot:0,villages:0,lootDate:'—',villagesDate:'—',scavenge:50,total:50});
        const result=await full(t,source,(type,offset,seen)=>{
            if(type!=='scavenge')return page(type,offset,players.slice(offset,offset+25).filter(id=>id!==49),offset?null:25);
            // #26 moves from the end of the old first page to the start of the second.
            // Rechecking the first page confirms #1 joined, but not whether #49 left.
            if(!offset)return page(type,0,seen.length===1?players.slice(1,26):players.slice(0,25),25);
            return page(type,25,players.slice(25,seen.length===2?48:49));
        },{initialRows});
        assert.deepEqual(result.offsets,[0,25,0,25]);
        assert.equal(result.quick,undefined);
        assert.equal(result.exports.length,6);
        assert.ok(result.deadline>Date.now());
        assert.equal(result.saved.previous.loadedAt,result.before.loadedAt);
        assert.deepEqual(result.saved.rows.map(row=>[row.id,row.scavenge,row.total]),
            players.map(id=>[String(id),100-id,id===49?51:200-2*id]));
    });
    for(const [count,firstLoad,persistent] of [[75,true,false],[91,false,false],[75,false,true]]){
        test(name+' short page followed by a linked blank, '+count+' players, first load '+firstLoad+', persistent '+persistent,async t=>{
            const players=Array.from({length:count},(_,i)=>i+1);
            const result=await full(t,source,(type,offset,seen)=>{
                const listed=players.slice(offset,offset+25);
                if(type==='scavenge'&&(persistent||seen.filter(n=>n===offset).length===1)){
                    if(offset===25)listed.pop();
                    if(offset===50)listed.length=0;
                }
                return page(type,offset,listed,offset<75?offset+25:null);
            },{initialRows:players.map(record),firstLoad});
            if(persistent){
                preserved(result);
                assert.deepEqual(result.offsets,[0,25,50,50]);
                return;
            }
            assert.deepEqual(result.offsets,[0,25,50,50,25,75]);
            assert.equal(result.quick,undefined);
            assert.ok(result.deadline>Date.now());
            assert.equal(result.saved.rows.length,count);
            assert.deepEqual(result.saved.rows.map(row=>row.scavenge),players.map(id=>100-id));
            assert.equal(result.exports.length,6);
        });
    }
    for(const persistent of [false,true]){
        test(name+' rechecks an empty linked middle page before advancing, '+(persistent?'persistent':'transient'),async t=>{
            const now=Date.now();
            t.mock.method(Date,'now',()=>now);
            const players=Array.from({length:76},(_,i)=>i+1);
            const initialRows=players.map(record);
            for(const row of initialRows){row.scavenge--;row.total--;}
            const result=await full(t,source,(type,offset,seen)=>{
                const empty=type==='scavenge'&&offset===25&&(persistent||seen.length===2);
                return page(type,offset,empty?[]:players.slice(offset,offset+25),offset<75?offset+25:null);
            },{initialRows});
            assert.equal(result.deadline,now+hour);
            if(persistent){
                preserved(result);
                assert.deepEqual(result.offsets,[0,25,25]);
                return;
            }
            assert.deepEqual(result.offsets,[0,25,25,50,75]);
            assert.equal(result.quick,undefined);
            assert.equal(result.exports.length,6);
            assert.equal(result.saved.previous.loadedAt,result.before.loadedAt);
            assert.deepEqual(result.saved.rows.map(row=>[row.id,row.scavenge,row.total]),
                players.map(id=>[String(id),100-id,200-2*id]));
        });
    }
    for(const {scenario,firstLoad=false,seedVillages=true,persistent=false,gap=25} of [
        {scenario:'first Full',firstLoad:true,gap:0},
        {scenario:'first Villages-on Full',seedVillages:false,gap:0},
        {scenario:'persistent gap on first Full',firstLoad:true,persistent:true,gap:0},
        {scenario:'first Full',firstLoad:true},
        {scenario:'growth from 50 to 51 players'},
        {scenario:'first Villages-on Full',seedVillages:false},
        {scenario:'persistent gap on first Full',firstLoad:true,persistent:true}
    ]){
        const linkedPage=gap===0?'linked empty first page':'linked empty page';
        test(name+' rechecks a '+linkedPage+' without proof from history on '+scenario,async t=>{
            const now=Date.now();
            t.mock.method(Date,'now',()=>now);
            const players=Array.from({length:51},(_,i)=>i+1);
            const initialRows=players.slice(0,seedVillages?50:51).map(record);
            for(const row of initialRows){row.scavenge--;row.total--;}
            const trackedType=seedVillages?'scavenge':'loot_vil';
            const result=await full(t,source,(type,offset,seen)=>{
                const empty=type===trackedType&&offset===gap&&(persistent||seen.filter(value=>value===gap).length===1);
                return page(type,offset,empty?[]:players.slice(offset,offset+25),offset<50?offset+25:null);
            },{firstLoad,initialRows,seedVillages,includeVillages:true,trackedType});
            assert.equal(result.deadline,now+hour);
            assert.equal(result.quick,undefined);
            if(firstLoad)assert.equal(result.before,null);
            if(!seedVillages)assert.deepEqual(result.originalMode,result.before);
            if(persistent){
                assert.deepEqual(result.saved,{});
                assert.deepEqual(result.exports,[]);
                assert.deepEqual(result.offsets.filter(offset=>offset===gap),[gap,gap]);
                return;
            }
            assert.deepEqual(result.offsets,gap===0?[0,0,25,50]:[0,25,25,50]);
            assert.equal(result.exports.length,6);
            assert.equal(result.saved.includeVillages,true);
            if(firstLoad||!seedVillages)assert.ok(!result.saved.previous);
            else assert.equal(result.saved.previous.loadedAt,result.before.loadedAt);
            assert.deepEqual(result.saved.rows.map(row=>[row.id,row.scavenge,row.total,row.villages]),
                players.map(id=>[String(id),100-id,200-2*id,100-id]));
        });
    }
    for(const outcome of ['recovered','departed','still listed elsewhere']){
        test(name+' checks an empty linked last page hidden by a newcomer: '+outcome,async t=>{
            // #75 joins above #76, so three full pages match the old count.
            const players=Array.from({length:76},(_,i)=>i+1);
            const initialRows=players.filter(id=>id!==75).map(record);
            const elsewhere=outcome==='still listed elsewhere';
            if(!elsewhere)Object.assign(initialRows.at(-1),{loot:0,villages:0,lootDate:'—',villagesDate:'—',scavenge:23,total:23});
            const result=await full(t,source,(type,offset,seen)=>{
                const scavenging=type==='scavenge';
                if(offset===75){
                    const present=scavenging?outcome==='recovered'&&seen.length===5:elsewhere;
                    return page(type,offset,present?[76]:[]);
                }
                const next=offset<50||scavenging||elsewhere?offset+25:null;
                return page(type,offset,players.slice(offset,offset+25),next);
            },{initialRows});
            if(elsewhere)preserved(result);
            else{
                assert.equal(result.saved.rows.length,outcome==='recovered'?76:75);
                const player=result.saved.rows.find(row=>row.id==='76');
                if(outcome==='recovered')assert.equal(player.total,24,'save the fresh scavenging record');
                else assert.equal(player,undefined,'never restore a departed player from the cache');
                assert.equal(result.saved.previous.rows.find(row=>row.id==='76').total,23);
                assert.equal(result.quick,undefined);
                assert.equal(result.exports.length,6);
                assert.ok(result.deadline>Date.now());
            }
            assert.deepEqual(result.offsets,[0,25,50,75,75]);
        });
    }
    test(name+' rechecks a 24/25 last page against the newer Villages-off Full even after a Villages-on Quick',async t=>{
        const players=Array.from({length:75},(_,i)=>i+1),initialRows=players.map(record);
        Object.assign(initialRows[74],{scavenge:0,scavengeDate:'—',total:25});
        const result=await full(t,source,(type,offset,seen)=>{
            const short=type==='scavenge'&&offset===50&&seen.length===3;
            return page(type,offset,players.slice(offset,offset+(short?24:25)),offset<50?offset+25:null);
        },{initialRows,newerOtherMode:players.map(record),quickAfterBoth:true});
        assert.deepEqual(result.offsets,[0,25,50,50]);
        const player=result.saved.rows.find(row=>row.id==='75');
        assert.equal(player.scavenge,25);
        assert.equal(player.total,50);
        assert.equal(result.saved.previous.loadedAt,result.before.loadedAt);
        assert.equal(result.saved.previous.includeVillages,true);
        assert.equal(result.saved.previous.rows.find(row=>row.id==='75').scavenge,0);
    });
    test(name+' catches a missing plunder ID from the newer Villages-on Full and runs Quick only for Villages off',async t=>{
        const initialRows=ids.map(record);
        Object.assign(initialRows[8],{loot:0,lootDate:'—',total:91});
        const result=await full(t,source,type=>page(type,0,type==='loot_res'?[1,2,3,4,5,6,7,8,10]:ids),
            {includeVillages:false,initialRows,newerOtherMode:ids.map(record)});
        preserved(result);
        assert.equal(result.saved.includeVillages,false);
    });
    test(name+' still checks village records from the selected Full when Villages off has newer resources',async t=>{
        const result=await full(t,source,type=>page(type,0,type==='loot_vil'?[1,2,3,4,5,6,7,8,10]:ids),
            {newerOtherMode:ids.map(record)});
        preserved(result);
        assert.equal(result.saved.rows.find(row=>row.id==='9').villages,91);
    });
    for(const category of ['loot_vil','loot_res']){
        test(name+' keeps verified rows when only a prior '+category+' record is missing',async t=>{
            const players=Array.from({length:74},(_,i)=>i+1),initialRows=players.map(record),calls=[];
            // Player 73 really had no record. Only player 74 lost a known positive score.
            const field=category==='loot_vil'?'villages':'loot';
            initialRows[72][field]=0;
            initialRows[72].total=initialRows[72].loot+initialRows[72].scavenge;
            const result=await full(t,source,(type,offset)=>{
                if(type===category)calls.push(offset);
                const roster=type===category?players.slice(0,-2):players;
                return page(type,offset,roster.slice(offset,offset+25),offset<50?offset+25:null);
            },{initialRows});
            preserved(result);
            assert.deepEqual(calls,[0,25,50,50,75]);
            const p=result.partial;
            assert.equal(p.rows.length,74);
            assert.equal(p.completedSources[category],false);
            assert.deepEqual(p.gaps,[{type:category,offset:null,missing:null,rank:null,reason:'coverage'}]);
            assert.ok(p.rows.every(row=>row.pending[field]===(row.id==='74')));
            assert.equal(p.rows.find(row=>row.id==='73')[field],0);
            const missing=p.rows.find(row=>row.id==='74');
            assert.equal(missing[field],null);
            assert.equal(missing.pending.total,field==='loot');
            assert.equal(missing.total,field==='loot'?26:52);
            assert.match(result.status,/previously listed record missing/i);
            assert.doesNotMatch(result.status,/offset null/i);
        });
    }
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
