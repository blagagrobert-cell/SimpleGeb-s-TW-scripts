'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {IDBFactory}=require('fake-indexeddb');
const development=require('../scripts/combined-records.js');
const library=require('../scripts/library/combined-records.js');

const url='https://synthetic-world.invalid/game.php?screen=ranking&mode=in_a_day';
const hour=3600000;
const saved={id:'9',name:'Saved player',scavenge:10,loot:10,total:20,villages:1,points:30,
    lootDate:'yesterday',scavengeDate:'yesterday',villagesDate:'yesterday'};
const files={
    '/map/player.txt':'9,Saved,0,1,152,1',
    '/map/kill_att.txt':'1,9,84','/map/kill_def.txt':'1,9,115',
    '/map/kill_sup.txt':'1,9,0','/map/kill_all.txt':'1,9,199',
    '/map/village.txt':'1,Forest,503,504,9,152,1'
};

// Exercise the loader's partial-result contract independently of page parsing.
async function open(t,source,{seed=true,failedQuick=false,stopped=false}={}){
    const {window:w}=new JSDOM('<div id="content_value"></div>',{url});
    w.indexedDB=new IDBFactory();w.confirm=()=>true;w.game_data={player:{id:9}};
    const action=name=>w.document.querySelector('[data-action="'+name+'"]');
    const role=name=>w.document.querySelector('[data-role="'+name+'"]');
    t.after(()=>{action('close')?.click();w.close();});
    const cache=source.createRankingCache(w),calls=[];
    if(seed){
        const fullLoadedAt=Date.now()-3*hour;
        await cache.write(url,[saved],fullLoadedAt,{complete:true});
        await cache.writeQuick(url,[{id:'9',points:111,oda:11,odd:0,ods:0,odTotal:11}],fullLoadedAt+hour,{fullLoadedAt});
    }
    const before=await cache.read(url);
    let elapsed=0;
    w.performance.now=()=>elapsed;
    w.fetch=async target=>{
        elapsed+=350;
        const path=new URL(target).pathname;
        calls.push(path);
        return {ok:!failedQuick,status:failedQuick?404:200,url:target,text:async()=>files[path]};
    };
    const loader=async()=>{
        const rows=[
            {id:'9',name:'Partial player',href:url,loot:70,scavenge:null,villages:null,total:70,
                pending:{scavenge:true,villages:true,total:true}},
            {id:'8',name:'Other',href:url,loot:null,scavenge:50,villages:0,total:50,
                pending:{loot:true,total:true}}
        ];
        const gaps=stopped?
            [{type:'loot_res',offset:25,missing:null,rank:null,reason:'incomplete'}]:
            [{type:'scavenge',offset:25,missing:1,rank:28},
             {type:'scavenge',offset:75,missing:1,rank:null},
             {type:'loot_res',offset:50,missing:null,rank:null,reason:'movement'}];
        const partial={rows,complete:false,includeVillages:true,loadedPages:10,totalPages:stopped?null:10,
            completedSources:{scavenge:false,loot_res:false,loot_vil:false},gaps};
        throw Object.assign(new Error('Ranking incomplete.'),{code:'INCOMPLETE_RANKING',partial});
    };
    source.mount(w,cache,loader);
    const button=action(seed?'refresh':'load');
    for(let i=0;i<300&&(button.hidden||button.disabled);i++)await new Promise(resolve=>setImmediate(resolve));
    assert.equal(button.hidden||button.disabled,false);
    await button.onclick();
    return {action,role,calls,cache,before,w};
}

for(const [edition,source] of [['development',development],['Library',library]]){
    test(edition+' groups partial gaps and movement without changing the saved Full or mixing older scores',async t=>{
        const {action,role,calls,cache,before,w}=await open(t,source);
        const summary=role('partial-ranking').textContent;
        assert.match(summary,/scavenging.*2 missing records/i);
        assert.equal(summary.match(/scavenging/gi).length,1);
        assert.match(summary,/plundered resources.*positions changed/i);
        assert.doesNotMatch(summary,/1 missing record/i);
        assert.match(role('ranking-table').textContent,/Saved player/);
        const {quick,...full}=await cache.read(url);
        assert.equal(full.loadedAt,before.loadedAt);
        assert.deepEqual(full.rows,before.rows);
        assert.equal(quick.rows[0].points,152);
        action('show-partial').click();
        const table=role('ranking-table'),[first,other]=table.tBodies[0].rows;
        assert.deepEqual([0,1,4,5,6,7].map(i=>first.cells[i].textContent),['—','152','≥ 70','70','—','—']);
        assert.deepEqual([1,4,5,6,7].map(i=>other.cells[i].textContent),['—','≥ 50','—','0','50']);
        assert.match(role('record-info').textContent,/Statistics (?!unavailable)/);
        assert.equal(w.document.querySelector('[data-field=minimum-points]').disabled,true);
        assert.equal(action('player-history'),null);
        assert.equal(table.querySelector('[data-role$="-change"]'),null);
        assert.equal(role('history-bar').hidden,true);
        action('show-partial').click();
        assert.match(role('ranking-table').textContent,/Saved player/);
        assert.equal(role('history-bar').hidden,false);
        assert.deepEqual(calls,Object.keys(files));
    });
    test(edition+' reports an early stop without guessing missing counts or starting Quick on first load',async t=>{
        const {role,calls,cache}=await open(t,source,{seed:false,stopped:true});
        const summary=role('partial-ranking').textContent;
        assert.match(summary,/stopped early/i);
        assert.match(summary,/plundered resources.*incomplete/i);
        assert.doesNotMatch(summary,/missing rank|missing record/i);
        assert.match(role('snapshot').textContent,/partial/i);
        assert.equal(role('player-points').textContent,'—');
        assert.equal(await cache.read(url),null);
        assert.deepEqual(calls,[]);
    });
    test(edition+' keeps old Quick scores out of a partial view when the new Quick fails',async t=>{
        const {action,role,cache,before,calls}=await open(t,source,{failedQuick:true});
        assert.equal(role('player-points').firstChild.textContent,'111');
        action('show-partial').click();
        assert.equal(role('player-points').textContent,'—');
        assert.equal(role('oda').textContent,'—');
        assert.match(role('record-info').textContent,/Statistics unavailable/);
        assert.deepEqual(await cache.read(url),before);
        assert.deepEqual(calls,['/map/player.txt']);
    });
}
