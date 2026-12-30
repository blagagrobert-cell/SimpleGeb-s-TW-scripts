'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {IDBFactory}=require('fake-indexeddb');
const requestClock=require('./fixtures/request-clock.cjs');
const development=require('../scripts/combined-records.js');
const library=require('../scripts/library/combined-records.js');

const url='https://synthetic-world.invalid/game.php?screen=ranking&mode=in_a_day';
const hour=3600000,now=Date.UTC(2026,11,14,15);
const saved={id:'9',name:'Saved player',scavenge:10,loot:10,total:20,villages:1,points:30,
    lootDate:'yesterday',scavengeDate:'yesterday',villagesDate:'yesterday'};

function ranking(type,offset,firstGap,emptyFirst){
    // The missing rank stays absent on recheck, either rank 3 on page one or rank 4 on page two.
    const pages=firstGap?{0:[1,2],3:[4,5]}:{0:[1,2],2:[3],4:[5]};
    const ids=type==='scavenge'?(emptyFirst&&!offset?[]:pages[offset]):type==='loot_res'?[1,4]:[1];
    const rows=ids.map((id,i)=>`<tr><td>${type==='scavenge'?id:i+1}</td><td><a href="?screen=info_player&id=${id}">New player ${id}</a></td>
        <td></td><td>${100-id}</td><td>yesterday</td></tr>`).join('');
    const nextOffset=offset+(firstGap?3:2);
    const next=type==='scavenge'&&pages[nextOffset]?
        `<a href="?screen=ranking&mode=in_a_day&type=scavenge&offset=${nextOffset}">next</a>`:'';
    return `<select><option selected value="${type}"></option></select><p>My score today: <b>10</b></p>
        <table id="in_a_day_ranking_table"><tr>${'<th>Heading</th>'.repeat(5)}</tr>${rows}</table>
        <table><tr><td>${next}</td></tr></table>
        <span id="serverDate">14/12/2026</span><span id="serverTime">15:00:00</span>`;
}


const files={
    '/map/player.txt':'9,Saved,0,1,152,1',
    '/map/kill_att.txt':'1,9,84','/map/kill_def.txt':'1,9,115',
    '/map/kill_sup.txt':'1,9,0','/map/kill_all.txt':'1,9,199',
    '/map/village.txt':'1,Forest,503,504,9,152,1'
};
async function setup(t,source,{seed=true,seedRows=[saved],fail,loader,firstGap=false,emptyFirst=false}={}){
    t.mock.method(Date,'now',()=>now);
    const {window:w}=new JSDOM('<div id="content_value"></div><span id="serverDate">14/12/2026</span>',{url});
    w.indexedDB=new IDBFactory();
    w.game_data={player:{id:9,name:saved.name}};
    const action=name=>w.document.querySelector('[data-action="'+name+'"]');
    const role=name=>w.document.querySelector('[data-role="'+name+'"]');
    t.after(()=>{action('close')?.click();w.close();});
    const calls=[],confirmations=[],messages=[];
    w.BroadcastChannel=class{
        postMessage(type){messages.push(type);}
        close(){}
    };
    w.confirm=message=>{confirmations.push(message);return true;};
    let time=0;
    w.performance.now=()=>time;
    w.fetch=async target=>{
        const {pathname,searchParams}=new URL(target);
        const type=searchParams.get('type'),offset=Number(searchParams.get('offset'));
        time+=350;
        calls.push(pathname==='/game.php'?type+':'+offset:pathname);
        const error=fail?.(pathname,action);
        if(error)return {ok:false,status:error,url:target,headers:new Headers({'Retry-After':'120'})};
        return {ok:true,status:200,url:target,text:async()=>files[pathname]??ranking(type,offset,firstGap,emptyFirst)};
    };
    const cache=source.createRankingCache(w),gate=source.createWorldRefreshGate(w);
    if(seed)await cache.write(url,seedRows,now-2*hour,{complete:true});
    const before=await cache.read(url),write=t.mock.method(cache,'write');
    const open=async()=>{
        source.mount(w,cache,loader??(options=>source.loadRankings({...options,...requestClock()})));
        const button=action(seed?'refresh':'load');
        for(let i=0;i<200&&(button.hidden||button.disabled);i++)await new Promise(resolve=>setImmediate(resolve));
        assert.equal(button.hidden,false);
        assert.equal(button.disabled,false);
        return button;
    };
    const button=await open();
    const status=()=>role('status-copy').querySelector('[role=status]').textContent;
    return {action,role,calls,cache,gate,write,before,button,status,confirmations,w,messages};
}

for(const [edition,source] of [['development',development],['Library',library]]){
    test(edition+' partial view shows a missing prior record as unavailable and its combined value as a minimum',async t=>{
        const prior={...saved,id:'2',villages:0,villagesDate:'—'};
        const {role,cache,before,button}=await setup(t,source,{seedRows:[saved,prior]});
        await button.onclick();
        const table=role('ranking-table');
        const player=[...table.tBodies[0].rows].find(row=>row.textContent.includes('New player 2'));
        assert.equal(player.cells[5].textContent,'—');
        assert.equal(player.cells[4].textContent,'≥ 98');
        assert.equal(player.cells[7].textContent,'98');
        const {quick,...full}=await cache.read(url);
        assert.deepEqual(full,before);
        assert.equal(quick.rows.find(row=>row.id==='9').points,152);
    });
    test(edition+' repeated blank first page preserves the saved Full and falls back to Quick',async t=>{
        const {button,action,calls,cache,before,gate}=await setup(t,source,{emptyFirst:true});
        await button.onclick();
        assert.deepEqual(calls.filter(call=>call.startsWith('scavenge:')),['scavenge:0','scavenge:0']);
        const {quick,...full}=await cache.read(url);
        assert.deepEqual(full,before);
        assert.equal(quick.rows[0].points,152);
        assert.equal(action('show-partial').hidden,true);
        assert.equal((await gate.read()).nextAllowedAt,now+hour);
    });
    test(edition+' keeps the saved Full, opens the latest partial and runs Quick on the same admission',async t=>{
        const {action,role,calls,cache,gate,write,before,button,confirmations,w}=await setup(t,source);
        assert.match(role('ranking-table').textContent,/Saved player/);
        await button.onclick();
        assert.equal(confirmations.length,1);
        assert.match(confirmations[0],/Quick Refresh/);
        assert.deepEqual(calls.filter(call=>call.startsWith('scavenge:')),['scavenge:0','scavenge:2','scavenge:4','scavenge:2']);
        assert.deepEqual(calls.filter(call=>call.startsWith('/map/')),Object.keys(files));
        assert.equal(write.mock.callCount(),0);
        const {quick,...full}=await cache.read(url);
        assert.deepEqual(full,before);
        assert.equal(quick.rows[0].id,'9');
        assert.equal(quick.rows[0].points,152);
        assert.equal(quick.rows[0].odTotal,199);
        assert.equal(quick.rows[0].ods,0);
        assert.deepEqual((await source.createContinentCache(w).read(url)).positions['9'],[503504]);
        assert.match(role('ranking-table').textContent,/New player/);
        assert.doesNotMatch(role('ranking-table').textContent,/Saved player/);
        assert.match(role('refresh-warning').textContent,/incomplete.*Quick Refresh/i);
        assert.equal(role('refresh-warning').hidden,false);
        assert.match(role('status-copy').textContent,/scaveng.*2/i);
        const count=calls.length;
        assert.equal(action('show-partial').disabled,false);
        const table=role('ranking-table');
        assert.match(role('snapshot').textContent,/partial/i);
        assert.match(table.textContent,/New player 5/);
        assert.doesNotMatch(table.textContent,/Saved player|%/);
        assert.match(role('verified-coverage').textContent,/4 \/ 5 .*80%/);
        const gap=[...table.tBodies[0].rows].find(row=>row.textContent.includes('New player 4'));
        assert.equal(gap.cells[0].textContent,'—');
        assert.match(gap.cells[4].textContent,/≥ 96/);
        assert.equal(gap.cells[7].textContent,'—');
        assert.equal(action('player-history'),null);
        action('show-partial').click();
        assert.match(role('ranking-table').textContent,/Saved player/);
        assert.equal(role('player-points').firstChild.textContent,'152');
        assert.equal(calls.length,count);
        assert.equal((await gate.read()).nextAllowedAt,now+hour);
        assert.match(role('world-refresh').textContent,/Refresh in 01:00:00/);
        for(const name of ['refresh','quick-refresh','refresh-continents'])assert.equal(action(name).disabled,true,name);
        assert.equal(action('refresh-today').disabled,false);
        action('close').click();
        source.mount(w,cache);
        for(let i=0;i<200&&!role('player-points');i++)await new Promise(resolve=>setImmediate(resolve));
        assert.match(role('ranking-table').textContent,/New player/);
        assert.equal(role('player-points').firstChild.textContent,'—');
        assert.match(role('refresh-warning').textContent,/incomplete.*Quick Refresh/i);
        assert.equal(action('show-partial').hidden,false);
        assert.match(role('partial-ranking').textContent,/saved.*scavenging.*offset 2.*missing rank 4/i);
        assert.match(role('ranking-table').textContent,/New player 5/);
        const restored=[...role('ranking-table').tBodies[0].rows].find(row=>row.textContent.includes('New player 4'));
        assert.equal(restored.cells[7].textContent,'—');
        assert.equal(restored.cells[4].textContent,'≥ 96');
        assert.doesNotMatch(role('snapshot').textContent,/not saved/i);
        action('show-partial').click();
        assert.match(role('ranking-table').textContent,/Saved player/);
        assert.equal(action('refresh').disabled,true);
        assert.equal((await gate.read()).nextAllowedAt,now+hour);
        assert.equal(calls.length,count);
    });
    test(edition+' going offline before fallback exports preserves the Full cooldown and reports it accurately',async t=>{
        const {button,cache,before,gate,w,role,calls,status,action}=await setup(t,source);
        const check=cache.checkQuick;
        cache.checkQuick=async(...args)=>{
            await check(...args);
            Object.defineProperty(w.navigator,'onLine',{value:false});
        };
        await button.onclick();
        assert.equal(action('show-partial').disabled,false);
        assert.equal(calls.some(path=>path.startsWith('/map/')),false);
        assert.deepEqual(await cache.read(url),before);
        assert.equal((await gate.read()).nextAllowedAt,now+hour);
        assert.match(role('world-refresh').textContent,/Refresh in 01:00:00/);
        assert.match(status(),/offline.*hourly cooldown/i);
        assert.doesNotMatch(status(),/no hourly refresh used/i);
        assert.match(role('last-refresh').textContent,/incomplete.*Quick Refresh.*offline.*hourly/i);
        action('close').click();
        source.mount(w,cache);
        for(let i=0;i<200&&!role('player-points');i++)await new Promise(resolve=>setImmediate(resolve));
        assert.match(role('refresh-warning').textContent,/incomplete.*Quick Refresh.*offline.*hourly/i);
    });
    test(edition+' a fresh Full with Villages off supersedes the visible Villages-on partial',async t=>{
        const {action,role,cache,w}=await setup(t,source);
        action('close').click();
        await cache.writePartial(url,{complete:false,includeVillages:true,loadedAt:now-60000,
            completedSources:{scavenge:false,loot_res:true,loot_vil:true},loadedPages:4,totalPages:null,
            gaps:[{type:'scavenge',offset:25,rank:50,missing:1}],
            rows:[{...saved,name:'Old partial',pending:{loot:false,scavenge:false,villages:false,total:false}}]});
        source.mount(w,cache,async()=>[{...saved,name:'New complete',rank:1,href:url,villages:0,villagesDate:'—'}]);
        for(let i=0;i<200&&!role('verified-coverage');i++)await new Promise(resolve=>setImmediate(resolve));
        assert.match(role('ranking-table').textContent,/Old partial/);
        w.document.querySelector('[data-field=include-villages]').click();
        for(let i=0;i<200&&action('show-partial').disabled;i++)await new Promise(resolve=>setImmediate(resolve));
        await action('refresh').onclick();
        assert.equal((await cache.read(url,{includeVillages:false})).rows[0].name,'New complete');
        assert.match(role('ranking-table').textContent,/New complete/);
        assert.equal(role('verified-coverage'),null);
        assert.ok(await cache.readPartial(url,{includeVillages:true}));
    });
    test(edition+' first partial collection cannot create a saved roster or start Quick',async t=>{
        const {button,role,action,cache,calls,gate,w,messages}=await setup(t,source,{seed:false});
        await button.onclick();
        assert.equal(messages.filter(type=>type==='partial').length,1);
        assert.match(role('snapshot').textContent,/partial/i);
        assert.match(role('ranking-table').textContent,/New player 5/);
        assert.equal(action('show-partial').hidden,true);
        assert.equal(await cache.read(url),null);
        assert.equal(calls.some(path=>path.startsWith('/map/')),false);
        assert.equal((await gate.read()).nextAllowedAt,now+hour);
        const count=calls.length;
        action('close').click();
        source.mount(w,source.createRankingCache(w));
        for(let i=0;i<200&&!role('ranking-table');i++)await new Promise(resolve=>setImmediate(resolve));
        assert.match(role('snapshot').textContent,/partial/i);
        assert.match(role('ranking-table').textContent,/New player 5/);
        assert.equal(action('show-partial').hidden,true);
        assert.equal(action('quick-refresh').hidden,true);
        assert.equal(action('load').disabled,true);
        assert.equal(calls.length,count);
    });
    test(edition+' keeps a panel-only result and still runs Quick when partial storage fails',async t=>{
        const {button,role,cache,calls,before}=await setup(t,source);
        cache.writePartial=async()=>{throw new Error('Storage quota reached');};
        await button.onclick();
        assert.match(role('partial-ranking').textContent,/this panel only/i);
        assert.deepEqual(calls.filter(path=>path.startsWith('/map/')),Object.keys(files));
        const {quick,...full}=await cache.read(url);
        assert.deepEqual(full,before);
        assert.equal(quick.rows[0].points,152);
        assert.match(role('ranking-table').textContent,/New player 5/);
    });
    test(edition+' isolates a persistent short first page before preview and keeps the Quick fallback',async t=>{
        const {button,action,calls,cache,before,gate,role}=await setup(t,source,{firstGap:true});
        await button.onclick();
        assert.deepEqual(calls.filter(call=>call.startsWith('scavenge:')),['scavenge:0','scavenge:0']);
        assert.deepEqual(calls.filter(call=>call.startsWith('/map/')),Object.keys(files));
        const {quick,...full}=await cache.read(url);
        assert.deepEqual(full,before);
        assert.equal(quick.rows[0].points,152);
        assert.equal((await gate.read()).nextAllowedAt,now+hour);
        const partial=await cache.readPartial(url);
        assert.deepEqual(partial.completedSources,{scavenge:false,loot_res:true,loot_vil:true});
        assert.deepEqual(partial.rows.map(r=>[r.id,r.loot,r.scavenge,r.pending.total]),[['1',99,null,true],['4',96,null,true]]);
        assert.equal(action('show-partial').hidden,false);
        assert.match(role('ranking-table').textContent,/≥ 96/);
    });
}
test('Retry save recovers a fallback write without another download or a new hourly start',async t=>{
    const {button,cache,before,action,calls,role,gate}=await setup(t,library);
    const write=cache.writeQuick;
    cache.writeQuick=async()=>{cache.writeQuick=write;throw new Error('Storage quota reached');};
    await button.onclick();
    assert.deepEqual(await cache.read(url),before);
    const count=calls.length;
    assert.equal(action('retry-save').disabled,false);
    await action('retry-save').onclick();
    const {quick,...full}=await cache.read(url);
    assert.deepEqual(full,before);
    assert.equal(quick.rows[0].points,152);
    assert.match(role('refresh-warning').textContent,/incomplete.*Quick Refresh.*Statistics and map saved/i);
    assert.equal(calls.length,count);
    assert.equal((await gate.read()).nextAllowedAt,now+hour);
});
test('fallback stops on a server pause, keeps the Full and retains the partial view',async t=>{
    const {button,calls,cache,before,action,role}=await setup(t,library,{fail:path=>path==='/map/player.txt'?429:0});
    await button.onclick();
    assert.deepEqual(calls.filter(call=>call.startsWith('/map/')),['/map/player.txt']);
    assert.deepEqual(await cache.read(url),before);
    assert.equal(action('refresh-today').disabled,true);
    assert.match(role('refresh-warning').textContent,/incomplete.*429/i);
    assert.equal(action('show-partial').disabled,false);
});
test('fallback cannot begin after cancellation, an access failure or an unverified response',async t=>{
    for(const code of ['ACCESS_DENIED','PARTIAL_RANKING','RATE_LIMITED','UNSUPPORTED_RANKING_LAYOUT','NETWORK','cancel']){
        let cancel;
        const {button,calls,cache,before,action}=await setup(t,development,{loader:async()=>{
            if(code==='cancel')cancel();
            throw Object.assign(new Error('Incomplete response.'),{code:code==='cancel'?'INCOMPLETE_RANKING':code});
        }});
        cancel=()=>action('cancel').click();
        await button.onclick();
        assert.deepEqual(calls,[]);
        assert.deepEqual(await cache.read(url),before);
        action('close').click();
    }
});
