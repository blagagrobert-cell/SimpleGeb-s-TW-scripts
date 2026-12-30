'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {IDBFactory}=require('fake-indexeddb');
const requestClock=require('./fixtures/request-clock.cjs');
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
async function open(t,source,{seed=true,failedQuick=false,stopped=false,nearby=false,openInTribes=false}={}){
    const {window:w}=new JSDOM('<div id="content_value"></div>',{url});
    w.indexedDB=new IDBFactory();w.confirm=()=>true;w.game_data={player:{id:9}};
    const action=name=>w.document.querySelector('[data-action="'+name+'"]');
    const role=name=>w.document.querySelector('[data-role="'+name+'"]');
    t.after(()=>{action('close')?.click();w.close();});
    const cache=source.createRankingCache(w),calls=[];
    const responses={...files},roster=[saved];
    if(nearby){
        w.game_data={player:{id:9,points:2000},village:{x:503,y:504}};
        roster.push({...saved,id:'8',name:'Small'},{...saved,id:'7',name:'Borderline'});
        responses['/map/player.txt']='9,Saved,0,1,2000,1\n8,Small,0,1,42,3\n7,Borderline,0,1,100,2';
        responses['/map/village.txt']='1,Forest,503,504,9,2000,1\n2,Oak,504,504,8,42,3\n3,Pine,505,504,7,100,2';
    }
    if(openInTribes){
        w.game_data.world='en1';
        const namespace=source===development?'settings':'library-settings';
        w.localStorage.setItem('sg-combined-records:'+namespace+':v1:'+new URL(url).origin+':en1',
            JSON.stringify({version:1,pageSize:25,view:'tribes',tribeOnly:false,selectedTribe:'',includeVillages:true}));
        const favorites=source.createFavorites(w,'en1');
        favorites.toggle('8');favorites.dispose();
    }
    if(seed){
        const fullLoadedAt=Date.now()-3*hour;
        await cache.write(url,roster,fullLoadedAt,{complete:true});
        if(!nearby)await cache.writeQuick(url,[{id:'9',points:111,oda:11,odd:0,ods:0,odTotal:11}],fullLoadedAt+hour,{fullLoadedAt});
    }
    const before=await cache.read(url);
    let elapsed=0;
    w.performance.now=()=>elapsed;
    w.fetch=async target=>{
        elapsed+=350;
        const path=new URL(target).pathname;
        calls.push(path);
        return {ok:!failedQuick,status:failedQuick?404:200,url:target,text:async()=>responses[path]};
    };
    const loader=async()=>{
        const rows=[
            {id:'9',name:'Partial player',href:url,loot:70,scavenge:null,villages:null,total:70,
                pending:{scavenge:true,villages:true,total:true}},
            {id:'8',name:'Other',href:url,loot:null,scavenge:50,villages:0,total:50,
                pending:{loot:true,total:true}}
        ];
        if(nearby)Object.assign(rows[1],{loot:0,pending:{total:false}});
        const gaps=stopped?
            [{type:'loot_res',offset:25,missing:null,rank:null,reason:'incomplete'}]:
            [{type:'scavenge',offset:25,missing:1,rank:28},
             {type:'scavenge',offset:75,missing:1,rank:null},
             {type:'loot_res',offset:50,missing:null,rank:null,reason:'movement'},
             {type:'loot_res',offset:125,missing:null,rank:null,reason:'budget',skipped:true}];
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
    test(edition+' clears a disputed first-load preview when no verified rows survive',async t=>{
        const {window:w}=new JSDOM('<div id="content_value"></div>',{url});
        w.indexedDB=new IDBFactory();w.confirm=()=>true;w.game_data={player:{id:6}};
        const find=selector=>w.document.querySelector(selector);
        t.after(()=>{find('[data-action=close]')?.click();w.close();});
        const cache=source.createRankingCache(w),offsets=[];
        let preview,elapsed=0;
        w.performance.now=()=>elapsed;
        w.fetch=async target=>{
            elapsed+=350;
            const params=new URL(target).searchParams,type=params.get('type'),offset=Number(params.get('offset'));
            // Scavenging is empty. Loot repeats player 25 at the boundary, then
            // the reread adds a leader AND changes a second player's score.
            const loot=type==='loot_res';
            if(loot)offsets.push(offset);
            if(offset===25)preview=find('[data-role=ranking-table] tbody tr')?.cells[5].textContent;
            const reread=loot&&!offset&&offsets.length===3;
            const ids=loot?Array.from({length:25},(_,i)=>(offset||1)+i):[];
            if(reread){ids.pop();ids.unshift(51);}
            const rows=ids.map((id,i)=>{
                const score=id===51?200:reread&&id===1?170:100-id;
                return '<tr><td>'+(offset+i+1)+'</td><td><a href="?screen=info_player&id='+id+
                    '">Player '+id+'</a></td><td></td><td>'+score+'</td><td>today</td></tr>';
            }).join('');
            const next=loot&&!offset?'<a href="?screen=ranking&mode=in_a_day&type=loot_res&offset=25">Next</a>':'';
            const body='<select><option selected value="'+type+'"></option></select><table id="in_a_day_ranking_table"><tr>'+
                '<th>x</th>'.repeat(5)+'</tr>'+rows+'</table><table><tr><td>'+next+'</td></tr></table>';
            return {ok:true,status:200,url:target,text:async()=>body};
        };
        source.mount(w,cache,options=>source.loadRankings({...options,...requestClock()}));
        const load=find('[data-action=load]');
        async function ready(){
            for(let i=0;i<300&&(load.hidden||load.disabled);i++)await new Promise(r=>setImmediate(r));
            assert.equal(load.hidden||load.disabled,false);
        }
        await ready();find('[data-field=include-villages]').click();await ready();
        await load.onclick();
        assert.deepEqual(offsets,[0,25,0]);
        assert.equal(preview,'99');
        assert.equal(Boolean(find('[data-role=ranking-table]')),false);
        assert.equal(find('[data-role=snapshot]').hidden,true);
        assert.equal(find('[data-field=view]').disabled,true);
        assert.match(find('[data-role=status-copy] [role=status]').textContent,/no verified rows/i);
        assert.equal(await cache.read(url,{includeVillages:false}),null);
    });
    test(edition+' groups partial gaps and movement without changing the saved Full or mixing older scores',async t=>{
        const {action,role,calls,cache,before,w}=await open(t,source);
        const summary=role('partial-ranking').textContent;
        assert.match(summary,/scavenging.*2 missing records/i);
        assert.equal(summary.match(/scavenging/gi).length,1);
        assert.match(summary,/offset 25.*missing rank 28.*offset 75.*missing record/i);
        assert.match(summary,/plundered resources.*offset 50.*positions changed.*offset 125.*verification limit.*omitted/i);
        assert.doesNotMatch(summary,/1 missing record/i);
        assert.match(role('ranking-table').textContent,/Partial player/);
        assert.match(role('verified-coverage').textContent,/0 \/ 2 .*\(0%\)/);
        const {quick,...full}=await cache.read(url);
        assert.equal(full.loadedAt,before.loadedAt);
        assert.deepEqual(full.rows,before.rows);
        assert.equal(quick.rows[0].points,152);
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
    test(edition+' preserves the size filter and distance ranks across partial views after Quick fallback',async t=>{
        const {action,role,calls,w}=await open(t,source,{nearby:true});
        const distance=w.document.querySelector('[data-field=distance-enabled]');
        const size=w.document.querySelector('[data-field=minimum-points]');
        const ranks=()=>Array.from(role('ranking-table').tBodies[0].rows,row=>[
            new URL(row.cells[2].querySelector('a').href).searchParams.get('id'),row.cells[0].firstChild.textContent
        ]);
        action('show-partial').click();
        distance.click();
        // The middle player is below 1/20 of 2,000. The farthest is exactly at the cutoff.
        for(const enabled of [false,true]){
            if(enabled)size.click();
            const expected=enabled?[['9','1'],['7','2']]:[['9','1'],['8','2'],['7','3']];
            assert.deepEqual(ranks(),expected);
            action('show-partial').click();
            assert.equal(size.disabled,true);
            assert.match(role('ranking-table').tHead.textContent,/Provisional distance rank/);
            assert.deepEqual(ranks(),[['9','—'],['8','1']]);
            action('show-partial').click();
            assert.equal(distance.checked,true);
            assert.equal(size.disabled,false);
            assert.equal(size.checked,enabled);
            assert.deepEqual(ranks(),expected);
            assert.deepEqual(calls,Object.keys(files));
        }
    });
    test(edition+' shows saved Favorites in partial results when the panel opened in Tribes',async t=>{
        const {action,role,calls,w}=await open(t,source,{nearby:true,openInTribes:true});
        const view=w.document.querySelector('[data-field=view]');
        assert.equal(view.value,'tribes');
        view.value='favorites';view.dispatchEvent(new w.Event('change'));
        const ids=()=>Array.from(role('ranking-table').tBodies[0].rows,row=>
            new URL(row.cells[2].querySelector('a').href).searchParams.get('id'));
        assert.deepEqual(ids(),['8']);
        assert.equal(action('favorite'),null);
        action('show-partial').click();
        assert.deepEqual(ids(),['8']);
        assert.deepEqual(calls,Object.keys(files));
    });
    test(edition+' keeps comparison selections even for players omitted from partial results',async t=>{
        const {action,role,calls}=await open(t,source,{nearby:true});
        action('show-partial').click();
        action('compare-players').click();
        for(const id of ['7','8'])role('ranking-table').querySelector('[data-field=compare-player][data-id="'+id+'"]').click();
        const selected=()=>Array.from(role('ranking-table').querySelectorAll('[data-field=compare-player]:checked'),
            input=>input.dataset.id).sort();
        assert.deepEqual(selected(),['7','8']);
        action('show-partial').click();
        assert.equal(role('player-tools').hidden,true);
        assert.doesNotMatch(role('ranking-table').textContent,/Borderline/);
        action('show-partial').click();
        assert.deepEqual(selected(),['7','8']);
        assert.equal(action('show-comparison').disabled,false);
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
        assert.equal(role('player-points').textContent,'—');
        assert.equal(role('oda').textContent,'—');
        assert.match(role('record-info').textContent,/Statistics unavailable/);
        action('show-partial').click();
        assert.equal(role('player-points').firstChild.textContent,'111');
        assert.deepEqual(await cache.read(url),before);
        assert.deepEqual(calls,['/map/player.txt']);
    });
}
