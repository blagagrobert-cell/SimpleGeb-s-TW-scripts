'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {IDBFactory}=require('fake-indexeddb');
const development=require('../scripts/combined-records.js');
const library=require('../scripts/library/combined-records.js');
const url='https://synthetic-world.invalid/game.php?screen=ranking&mode=in_a_day';
const tick=()=>new Promise(resolve=>setImmediate(resolve));
async function ready(condition){
    for(let i=0;i<300&&!condition();i++)await tick();
    assert.ok(condition());
}
function row(id,scavenge,loot,villages=1){
    return {id:String(id),name:'Player '+id,scavenge,loot,villages,total:(scavenge??0)+(loot??0),
        scavengeDate:'yesterday',lootDate:'today',villagesDate:'yesterday',tribe:{id:'2',name:'Allies'},
        pending:{scavenge:scavenge===null,loot:loot===null,total:scavenge===null||loot===null,villages:villages===null}};
}
function partial(loadedAt,rows){
    return {loadedAt,rows,complete:false,includeVillages:true,loadedPages:11,totalPages:null,
        completedSources:{scavenge:false,loot_res:false,loot_vil:false},
        gaps:[{type:'scavenge',offset:null,missing:null,rank:null,reason:'coverage'},
              {type:'loot_res',offset:25,missing:1,rank:50},
              {type:'loot_vil',offset:75,missing:null,rank:null,reason:'budget'}]};
}
async function open(t,edition,rows){
    const w=new JSDOM('<div id="content_value"></div>',{url}).window,now=Date.now();
    w.indexedDB=new IDBFactory();w.game_data={player:{id:3}};
    const cache=edition.createRankingCache(w),action=key=>w.document.querySelector('[data-action="'+key+'"]'),
        role=key=>w.document.querySelector('[data-role="'+key+'"]');
    const requests=[];
    let channel;
    w.BroadcastChannel=class{
        constructor(){channel=this;}
        postMessage(){}
        close(){}
    };
    const notify=data=>channel.onmessage({data});
    w.fetch=async target=>{requests.push(target);throw Error('Local views must never fetch');};
    t.after(()=>{action('close')?.click();w.close();assert.deepEqual(requests,[]);});
    const fullRows=[{...row(3,2,7),name:'Previous full',points:42}];
    const fullLoadedAt=now-10800000;
    await cache.write(url,fullRows,fullLoadedAt,{complete:true});
    await cache.writePartial(url,partial(now-7200000,rows));
    await cache.writeQuick(url,[{id:'3',points:123,oda:null,odd:0,ods:null,odTotal:0}],now-3600000,{fullLoadedAt});
    const before=await cache.read(url),beforePartial=await cache.readPartial(url);
    const mount=async()=>{
        edition.mount(w,cache);
        await ready(()=>role('ranking-table')&&!action('refresh').disabled);
    };
    await mount();
    const shown=()=>Array.from(role('ranking-table').tBodies[0].rows,r=>[0,2,4].map(i=>r.cells[i].textContent));
    return {w,cache,action,role,before,beforePartial,shown,mount,now,notify};
}
for(const [name,edition] of [['Development',development],['Library',library]]){
    test(name+' opens the latest verified totals, ignores old ranks and leaves missing totals unranked',async t=>{
        const {action,role,cache,before,beforePartial,shown,w,mount}=await open(t,edition,
            [row(1,800,null),row(2,null,95),row(3,60,40,null),row(4,100,0),row(5,50,40)]);
        assert.equal(action('show-partial').textContent,'View complete ranking');
        assert.match(role('verified-coverage').textContent,/3\s*\/\s*5.*60%/);
        assert.match(role('ranking-table').tHead.textContent,/Provisional rank/i);
        const expected=[['1','Player 3','100'],['1','Player 4','100'],['3','Player 5','90'],
            ['—','Player 1','≥ 800'],['—','Player 2','≥ 95']];
        assert.deepEqual(shown(),expected);
        assert.equal(role('player-points').textContent,'123');
        assert.equal(role('ranking-table').tBodies[0].rows[0].cells[6].textContent,'—');
        assert.equal(role('ranking-table').querySelector('[data-role$="-change"]'),null);
        assert.equal(role('history-bar').hidden,true);
        const search=w.document.querySelector('[data-field=search]');
        search.value='Player 5';search.dispatchEvent(new w.Event('input'));
        role('search-form').dispatchEvent(new w.Event('submit',{cancelable:true}));
        assert.deepEqual(shown(),[expected[2]]);
        assert.match(role('verified-coverage').textContent,/60%/);
        action('clear-search').click();
        action('show-partial').click();
        assert.equal(action('show-partial').textContent,'View partial results');
        assert.match(role('ranking-table').textContent,/Previous full/);
        assert.equal(role('verified-coverage'),null);
        assert.equal(role('history-bar').hidden,false);
        action('show-partial').click();
        assert.deepEqual(shown(),expected);
        assert.deepEqual(await cache.read(url),before);
        assert.deepEqual(await cache.readPartial(url),beforePartial);
        action('close').click();
        await mount();assert.deepEqual(shown(),expected);
    });
    test(name+' keeps a manual Full through Quick updates until another tab saves newer results',async t=>{
        const {action,role,cache,now,notify,shown,before}=await open(t,edition,[row(3,60,40)]);
        action('show-partial').click();
        await cache.writeQuick(url,[{...before.quick.rows[0],points:456}],now-30000,{fullLoadedAt:before.loadedAt});
        notify('quick');
        await ready(()=>role('player-points').firstChild.textContent==='456');
        assert.equal(action('show-partial').textContent,'View partial results');
        assert.match(role('ranking-table').textContent,/Previous full/);
        await cache.writePartial(url,partial(now-20000,[row(3,70,50),row(7,15,null)]));
        notify('partial');
        await ready(()=>role('verified-coverage')?.textContent.includes('50%'));
        assert.deepEqual(shown(),[['1','Player 3','120'],['—','Player 7','≥ 15']]);
        assert.equal(role('player-points').textContent,'—');
        await cache.writeQuick(url,[{...before.quick.rows[0],points:567}],now-10000,{fullLoadedAt:before.loadedAt});
        notify('quick');
        await ready(()=>role('player-points').textContent==='567');
        assert.equal(action('show-partial').textContent,'View complete ranking');
        assert.equal(shown()[0][2],'120');
    });
    test(name+' keeps 100% of listed totals provisional when only village scores are unavailable',async t=>{
        const {role,shown,cache,before,action,now,mount}=await open(t,edition,[row(3,0,0,null)]);
        assert.match(role('verified-coverage').textContent,/1\s*\/\s*1.*100%/);
        assert.match(role('snapshot').textContent,/partial/i);
        assert.deepEqual(shown(),[['1','Player 3','0']]);
        assert.deepEqual(await cache.read(url),before);
        action('close').click();
        await cache.write(url,[{...row(3,21,31),name:'Replacement full'}],now-1000,{complete:true});
        await mount();
        assert.match(role('ranking-table').textContent,/Replacement full/);
        assert.equal(action('show-partial').hidden,true);
        assert.equal(role('verified-coverage'),null);
    });
}
