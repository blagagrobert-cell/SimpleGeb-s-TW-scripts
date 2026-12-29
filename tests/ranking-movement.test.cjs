'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const requestClock=require('./fixtures/request-clock.cjs');
const development=require('../scripts/combined-records.js');
const library=require('../scripts/library/combined-records.js');
const url='https://synthetic-world.invalid/game.php?screen=ranking&mode=in_a_day';

function roster(count){
    return Array.from({length:count},(_,i)=>({id:i+1,score:10000-10*(i+1)}));
}

function insert(players,id,rank){
    const changed=players.filter(row=>row.id!==id);
    changed.splice(rank-1,0,{id,score:10005-10*rank});
    return changed;
}

function page(type,offset,{rows,next}){
    const body=rows.map(({id,score,rank,date},i)=>'<tr><td>'+(rank??offset+i+1)+'</td><td><a href="?screen=info_player&id='+id+
        '">Player '+id+'</a></td><td></td><td>'+score+'</td><td>'+(date??'today')+'</td></tr>').join('');
    const link=next?'<a href="?screen=ranking&mode=in_a_day&type='+type+'&offset='+next+'">Next</a>':'';
    return '<select><option selected value="'+type+'"></option></select><table id="in_a_day_ranking_table"><tr>'+
        '<th>x</th>'.repeat(5)+'</tr>'+body+'</table><table><tr><td>'+link+'</td></tr></table>';
}

// Standings change just before reading the page starting at the boundary.
function fixture(t,edition,{before=roster(76),after=insert(before,63,40),boundary=50,loot=[],edit}={}){
    const {window}=new JSDOM(),parser=new window.DOMParser();
    t.after(()=>window.close());
    const clock=requestClock(),controller=new AbortController(),starts=[],offsets=[],first=[];
    const fetch=async target=>{
        const params=new URL(target).searchParams,type=params.get('type'),offset=Number(params.get('offset'));
        starts.push(clock.clock());
        const data={rows:loot,next:null};
        if(type==='scavenge'){
            offsets.push(offset);
            const players=offsets.includes(boundary)?after:before;
            data.rows=players.slice(offset,offset+25).map(row=>({...row}));
            if(offset+25<players.length)data.next=offset+25;
            edit?.(data,offset,offsets.filter(value=>value===offset).length,controller);
        }
        return {ok:true,status:200,url:target,text:async()=>page(type,offset,data)};
    };
    const load=(options={})=>edition.loadRankings({
        url,fetch,...clock,signal:controller.signal,includeVillages:false,allowPartial:true,
        parseHTML:text=>parser.parseFromString(text,'text/html'),
        onFirstPage:({type})=>{if(type==='scavenge')first.push(offsets.length);},...options
    });
    return {load,starts,offsets,first};
}

function mechanicalNext(page,offset){
    if(offset===50)page.next=75;
}

const incomplete=error=>error.code==='INCOMPLETE_RANKING';

// The dense tie is entirely before the disputed pair. Only the displayed
// ranks lag the native positions. The promotion and page offsets are unchanged.
function densePromotion(t,edition,edit,lag=1){
    const players=roster(100);
    for(let i=8;i<8+lag;i++)players[i].score=players[7].score;
    function numbered(rows){
        let rank=0;
        return rows.map((row,i)=>{
            if(row.score!==rows[i-1]?.score)rank++;
            return {...row,rank};
        });
    }
    const before=numbered(players),after=numbered(insert(players,63,40));
    return {...fixture(t,edition,{before,after,edit}),after};
}

for(const [name,edition] of [['Development',development],['Library',library]]){
    for(const lag of [1,2]){
        test(name+' verifies a promotion after an earlier dense tie with rank lag '+lag,async t=>{
            const s=densePromotion(t,edition,undefined,lag);
            const rows=await s.load();
            assert.deepEqual(s.offsets,[0,25,50,25,75]);
            assert.deepEqual(rows.map(row=>[row.id,row.sourceRank,row.scavenge]),
                s.after.map(row=>[String(row.id),row.rank,row.score]));
            assert.ok(s.starts.slice(1).every((time,i)=>time-s.starts[i]>=300));
        });
    }
    for(const [problem,change] of [
        ['a different old player at the boundary',(page,offset)=>{if(offset===50)page.rows[0].id=49;}],
        ['a repeated position instead of the next rank',(page,offset)=>{if(offset===50)for(const row of page.rows)row.rank--;}],
        ['a false tie in the prefix',(page,offset)=>{if(offset===0)page.rows[8].score--;}]
    ]){
        test(name+' keeps the wrong-page guard after an earlier dense tie with '+problem,async t=>{
            const s=densePromotion(t,edition,change);
            await assert.rejects(s.load(),error=>incomplete(error)&&/different page position/i.test(error.message));
            assert.deepEqual(s.offsets,[0,25,50]);
        });
    }
    test(name+' rejects a changed retained score when verifying a promotion after an earlier dense tie',async t=>{
        const s=densePromotion(t,edition,(page,offset,visit)=>{
            if(offset===25&&visit===2)page.rows[4].score++;
        });
        await assert.rejects(s.load(),error=>{
            assert.ok(incomplete(error));
            assert.equal(error.partial?.gaps[0].reason,'movement');
            assert.equal(error.partial.rows.length,25);
            assert.ok(error.partial.rows.every(row=>+row.id<=25));
            return true;
        });
        assert.deepEqual(s.offsets,[0,25,50,25]);
    });
}

for(const [name,edition] of [['Development',development],['Library',library]]){
    for(const boundary of [25,50]){
        test(name+' rechecks a score inversion at '+boundary+' without changing IDs or reading Today twice',async t=>{
            const before=roster(boundary+25),after=roster(boundary+25);
            after[boundary-1].score+=8;
            after[boundary].score+=15;
            const s=fixture(t,edition,{before,after,boundary});
            const rows=await s.load({onPreview:p=>assert.equal(p.complete,false)});
            assert.deepEqual(rows.map(row=>[row.id,row.scavenge]),after.map(row=>[String(row.id),row.score]));
            assert.deepEqual(s.offsets,boundary===25?[0,25,0]:[0,25,50,25]);
            assert.deepEqual(s.first,[1]);
            assert.ok(s.starts.slice(1).every((time,i)=>time-s.starts[i]>=300));
        });
    }
    for(const [problem,change] of [
        ['still inverted',page=>{page.rows[24].score-=8;}],
        ['changed player',page=>{page.rows[1].id=180;}],
        ['changed navigation',page=>{page.next=null;}],
        ['changed rank',page=>{page.rows[2].rank=27;}],
        ['score went backwards',page=>{page.rows[2].score--;}],
        ['new inversion above',page=>{page.rows[0].score=9999;}]
    ]){
        test(name+' rejects a disputed score boundary when the preceding page has '+problem,async t=>{
            const before=roster(75),after=roster(75);
            after[49].score+=8;
            after[50].score+=15;
            const s=fixture(t,edition,{before,after,loot:[{id:50,score:123}],edit(page,offset,visit){
                if(offset===25&&visit===2)change(page);
            }});
            await assert.rejects(s.load(),error=>{
                assert.equal(error.code,'INCOMPLETE_RANKING');
                const p=error.partial;
                assert.equal(p.completedSources.scavenge,false);
                assert.equal(p.completedSources.loot_res,true);
                assert.equal(p.rows.find(row=>row.id==='50').scavenge,null);
                assert.equal(p.rows.find(row=>row.id==='50').total,123);
                assert.equal(p.rows.filter(row=>row.scavenge!==null).length,25);
                assert.match(p.gaps[0].detail,/score/i);
                return true;
            });
            assert.deepEqual(s.offsets,[0,25,50,25]);
        });
    }
    test(name+' never rereads the same preceding page twice for a score inversion',async t=>{
        const before=roster(50),after=roster(50);
        after[24].score+=8;after[25].score+=15;
        const s=fixture(t,edition,{before,after,boundary:25,loot:[{id:25,score:200}],edit(page,offset,visit){
            if(offset===0&&visit===1)page.rows.pop();
        }});
        await assert.rejects(s.load(),error=>{
            assert.equal(error.partial?.gaps[0].reason,'budget');
            assert.equal(error.partial.rows[0].scavenge,null);
            return true;
        });
        assert.deepEqual(s.offsets,[0,0,25]);
    });

    for(const [scenario,count,id,rank,boundary,expected,edit] of [
        ['a promotion into the first page',50,43,8,25,[0,25,0]],
        ['a newcomer on an interior page',76,77,39,50,[0,25,50,25,75]],
        ['a promotion from a short last page',61,61,48,50,[0,25,50,25]],
        ['a promotion from a short last page with mechanical Next',61,61,48,50,[0,25,50,75,25],mechanicalNext]
    ]){
        test(name+' verifies '+scenario+' with one preceding page recheck',async t=>{
            const before=roster(count),after=insert(before,id,rank);
            const s=fixture(t,edition,{before,after,boundary,edit});
            const rows=await s.load(boundary===25?{onPreview:p=>assert.equal(p.complete,false)}:
                {previousRows:before.map(row=>({id:String(row.id),scavenge:row.score}))});
            assert.deepEqual(s.offsets,expected);
            assert.deepEqual(s.first,[1],'Today only sees the initial page');
            assert.equal(s.starts.length,expected.length+1,'one other category read');
            assert.ok(s.starts.slice(1).every((time,i)=>time-s.starts[i]>=300));
            assert.deepEqual(rows.map(row=>[row.id,row.rank,row.scavenge,row.total]),
                after.map(({id,score},i)=>[String(id),i+1,score,score]));
        });
    }

    for(const [problem,change,expected] of [
        ['a populated successor',(page,offset)=>{if(offset===75)page.rows=[{id:76,score:9240}];},[0,25,50,75,50]],
        ['another forward link',(page,offset)=>{if(offset===75)page.next=100;},[0,25,50,75]],
        ['a changed player on reread',(page,offset,visit)=>{if(offset===25&&visit===2)page.rows[5].id=93;},[0,25,50,75,25]]
    ]){
        test(name+' rejects a promotion with mechanical Next and '+problem,async t=>{
            const before=roster(61),after=insert(before,61,48);
            const s=fixture(t,edition,{before,after,edit(page,offset,visit){
                mechanicalNext(page,offset);
                change(page,offset,visit);
            }});
            await assert.rejects(s.load(),incomplete);
            assert.deepEqual(s.offsets,expected);
        });
    }
}

// Player 75 enters at rank 39, moving player 50 onto the last page.
// Missing player 74 now leaves as many positions as the prior Full.
function maskedEnd(t,edition,{mechanical=false,spent=false,reread}={}){
    const before=roster(74),after=insert(before,75,39);
    const previousRows=before.map(row=>({id:String(row.id),scavenge:row.score-1}));
    const s=fixture(t,edition,{before,after,edit(page,offset,visit){
        if(spent&&offset===0&&visit===1)page.rows.pop();
        if(offset!==50)return;
        if(mechanical)page.next=75;
        if(visit===1)page.rows.pop();
        else reread?.(page.rows);
    }});
    return {...s,after,load:()=>s.load({previousRows})};
}

for(const [name,edition] of [['Development',development],['Library',library]]){
    for(const [scenario,options,expected] of [
        ['restores the missing player',{},[0,25,50,25,50]],
        ['restores the player after an empty successor',{mechanical:true},[0,25,50,75,25,50]],
        ['confirms a genuine departure',{reread:rows=>rows.pop()},[0,25,50,25,50]]
    ]){
        test(name+' rechecks a masked final record and '+scenario,async t=>{
            const s=maskedEnd(t,edition,options);
            const rows=await s.load();
            assert.deepEqual(s.offsets,expected);
            const players=options.reread?s.after.slice(0,-1):s.after;
            assert.deepEqual(rows.map(row=>[row.id,row.rank,row.scavenge,row.total]),
                players.map(({id,score},i)=>[String(id),i+1,score,score]));
            assert.ok(s.starts.slice(1).every((time,i)=>time-s.starts[i]>=300));
        });
    }

    for(const [problem,reread] of [
        ['an earlier player ID',rows=>{rows.at(-1).id=1;}],
        ['a changed score for the displaced player',rows=>{rows[0].score++;}],
        ['a false tie in the last position',rows=>{rows.at(-1).rank=74;}]
    ]){
        test(name+' rejects a masked final record reread with '+problem,async t=>{
            const s=maskedEnd(t,edition,{reread});
            await assert.rejects(s.load(),incomplete);
            assert.deepEqual(s.offsets,[0,25,50,25,50]);
        });
    }

    test(name+' leaves a masked final record unresolved when both checks are spent',async t=>{
        const s=maskedEnd(t,edition,{spent:true});
        await assert.rejects(s.load(),incomplete);
        assert.deepEqual(s.offsets,[0,0,25,50,25]);
    });
}

for(const [problem,change] of [
    ['the same duplicate on reread',page=>{page.rows=roster(50).slice(25);}],
    ['a second player change',page=>{page.rows[5].id=93;}],
    ['an ID already seen on an earlier page',page=>{page.rows[14].id=1;}],
    ['a different score for a retained player',page=>{page.rows[9].score++;}],
    ['a different record date',page=>{page.rows[9].date='yesterday';}],
    ['a score tie',page=>{page.rows[14].score=page.rows[13].score;}],
    ['an unknown position',page=>{page.rows[6].rank='?';}],
    ['a short reread',page=>{page.rows.pop();}],
    ['a missing Next link',page=>{page.next=null;}]
]){
    test('a boundary shift cannot be verified with '+problem,async t=>{
        const s=fixture(t,library,{edit(page,offset,visit){
            if(offset===25&&visit===2)change(page);
        }});
        await assert.rejects(s.load(),incomplete);
        assert.deepEqual(s.offsets,[0,25,50,25]);
    });
}

test('a change at the beginning of an interior page cannot prove where the shift began',async t=>{
    const s=fixture(t,development,{after:insert(roster(76),63,26)});
    await assert.rejects(s.load(),incomplete);
});

test('the displaced player must still have the same record on the next page',async t=>{
    const s=fixture(t,development,{edit(page,offset){
        if(offset===50)page.rows[0].score++;
    }});
    await assert.rejects(s.load(),incomplete);
});

test('a disputed pair stays out of partial totals even if the player also plundered',async t=>{
    const s=fixture(t,library,{loot:[{id:50,score:400},{id:63,score:300}],edit(page,offset,visit){
        if(offset===25&&visit===2)page.rows[9].date='yesterday';
    }});
    await assert.rejects(s.load(),error=>{
        assert.ok(incomplete(error));
        const {rows,completedSources,complete}=error.partial;
        assert.equal(complete,false);
        assert.equal(completedSources.scavenge,false);
        assert.ok(!rows.some(row=>row.id==='30'||row.id==='60'),'neither disputed page supplies a score');
        for(const [id,score] of [['50',400],['63',300]]){
            const row=rows.find(row=>row.id===id);
            assert.equal(row.scavenge,null);
            assert.equal(row.total,score);
            assert.equal(row.pending.total,true);
        }
        return true;
    });
});

for(const third of [false,true]){
    test(third?'a third shift cannot exceed two allowed rechecks':'successive shifts can use two different rechecks',async t=>{
        const before=roster(101),after=insert(before,63,40),second=insert(after,83,65),last=insert(second,101,93);
        let current=after;
        const s=fixture(t,development,{before,after,edit(page,offset){
            if(offset===75)current=second;
            if(offset===100&&third)current=last;
            if(current!==after)page.rows=current.slice(offset,offset+25);
        }});
        if(third)await assert.rejects(s.load(),incomplete);
        else assert.deepEqual((await s.load()).map(row=>row.id),second.map(row=>String(row.id)));
        assert.deepEqual(s.offsets,[0,25,50,25,75,50,100]);
    });
}

test('a shift cannot reread an offset already rechecked for a short page',async t=>{
    const s=fixture(t,library,{boundary:25,after:insert(roster(76),43,8),edit(page,offset,visit){
        if(offset===0&&visit===1)page.rows.pop();
    }});
    await assert.rejects(s.load(),incomplete);
    assert.deepEqual(s.offsets,[0,0,25]);
});

for(const cause of ['cancellation','network failure']){
    test(cause+' during the preceding page recheck stops later requests',async t=>{
        const s=fixture(t,library,{edit(page,offset,visit,controller){
            if(offset!==25||visit!==2)return;
            if(cause==='cancellation')controller.abort();
            else throw new TypeError('network failure');
        }});
        await assert.rejects(s.load(),cause==='cancellation'?/cancel/i:/network failure/);
        assert.deepEqual(s.offsets,[0,25,50,25]);
    });
}
