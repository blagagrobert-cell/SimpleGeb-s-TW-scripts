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

function ranking(type,offset){
    // Rank 4 is missing even when offset 2 is requested a second time.
    const ids=type==='scavenge'?({0:[1,2],2:[3],4:[5]})[offset]:[1];
    const rows=ids.map(id=>`<tr><td>${id}</td><td><a href="?screen=info_player&id=${id}">New player ${id}</a></td>
        <td></td><td>${100-id}</td><td>yesterday</td></tr>`).join('');
    const next=type==='scavenge'&&offset<4?
        `<a href="?screen=ranking&mode=in_a_day&type=scavenge&offset=${offset+2}">next</a>`:'';
    return `<select><option selected value="${type}"></option></select><p>My score today: <b>10</b></p>
        <table id="in_a_day_ranking_table"><tr>${'<th>Heading</th>'.repeat(5)}</tr>${rows}</table>
        <table><tr><td>${next}</td></tr></table>
        <span id="serverDate">14/12/2026</span><span id="serverTime">15:00:00</span>`;
}

for(const [edition,source] of [['development',development],['Library',library]]){
    test(edition+' rechecks only the short page and keeps the previous snapshot when the gap persists',async t=>{
        t.mock.method(Date,'now',()=>now);
        const {window:w}=new JSDOM('<div id="content_value"></div><span id="serverDate">14/12/2026</span>',{url});
        w.indexedDB=new IDBFactory();
        w.game_data={player:{id:9,name:saved.name}};
        w.confirm=()=>true;
        const action=name=>w.document.querySelector('[data-action="'+name+'"]');
        const role=name=>w.document.querySelector('[data-role="'+name+'"]');
        t.after(()=>{action('close')?.click();w.close();});

        const calls=[];
        w.fetch=async target=>{
            const {pathname,searchParams}=new URL(target);
            const type=searchParams.get('type'),offset=Number(searchParams.get('offset'));
            calls.push(pathname==='/game.php'?type+':'+offset:pathname);
            return {ok:true,status:200,url:target,text:async()=>ranking(type,offset)};
        };
        const cache=source.createRankingCache(w);
        await cache.write(url,[saved],now-2*hour,{complete:true});
        const before=await cache.read(url);
        const write=t.mock.method(cache,'write');
        source.mount(w,cache,options=>source.loadRankings({...options,...requestClock()}));
        for(let i=0;i<200&&(action('refresh').hidden||action('refresh').disabled);i++){
            await new Promise(resolve=>setImmediate(resolve));
        }
        assert.equal(action('refresh').hidden,false);
        assert.equal(action('refresh').disabled,false);
        assert.match(role('ranking-table').textContent,/Saved player/);
        await action('refresh').onclick();

        assert.deepEqual(calls.filter(call=>call.startsWith('scavenge:')),['scavenge:0','scavenge:2','scavenge:4','scavenge:2']);
        assert.deepEqual(calls.filter(call=>!call.startsWith('scavenge:')).sort(),['loot_res:0','loot_vil:0']);
        const status=role('status-copy').querySelector('[role=status]').textContent;
        assert.match(status,/Incomplete source page.*category=scavenge; offset=2; rows=1\/2; next offset=4/);
        assert.match(status,/Previous complete snapshot remains displayed/);
        assert.equal(write.mock.callCount(),0);
        assert.deepEqual(await cache.read(url),before);
        assert.match(role('ranking-table').textContent,/Saved player/);
        assert.doesNotMatch(role('ranking-table').textContent,/New player/);

        assert.equal((await source.createWorldRefreshGate(w).read()).nextAllowedAt,now+hour);
        assert.match(role('world-refresh').textContent,/Refresh in 01:00:00/);
        for(const name of ['refresh','quick-refresh','refresh-continents'])assert.equal(action(name).disabled,true,name);
        assert.equal(action('refresh-today').disabled,false);
    });
}
