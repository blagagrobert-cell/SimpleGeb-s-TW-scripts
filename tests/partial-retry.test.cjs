'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {IDBFactory}=require('fake-indexeddb');
const development=require('../scripts/combined-records.js');
const library=require('../scripts/library/combined-records.js');
const url='https://synthetic-world.invalid/game.php?screen=ranking&mode=in_a_day';
const hour=3600000;
const record={id:'8',name:'Full player',scavenge:31,loot:10,villages:1,total:41,
    scavengeDate:'yesterday',lootDate:'today',villagesDate:'today'};
function partial(name,includeVillages=true){
    return {complete:false,includeVillages,loadedPages:12,totalPages:null,
        completedSources:{scavenge:false,loot_res:false,loot_vil:false},
        gaps:[{type:'scavenge',offset:25,missing:1,rank:50}],
        rows:[{...record,href:url,name,scavenge:null,scavengeDate:'—',total:10,
            villages:includeVillages?null:0,villagesDate:'—',pending:{scavenge:true,loot:false,villages:true,total:true}}]};
}
async function ready(condition){
    for(let i=0;i<200&&!condition();i++)await new Promise(resolve=>setImmediate(resolve));
    assert.ok(condition());
}
async function setup(t,source,loader,{seed=true,full=false}={}){
    const w=new JSDOM('<div id="content_value"></div>',{url}).window;
    w.indexedDB=new IDBFactory();w.confirm=()=>true;w.game_data={player:{id:8}};
    const action=name=>w.document.querySelector('[data-action="'+name+'"]');
    const role=name=>w.document.querySelector('[data-role="'+name+'"]');
    const calls=[];
    w.fetch=async target=>{calls.push(target);throw new Error('Unexpected game request');};
    t.after(()=>{action('close')?.click();w.close();assert.deepEqual(calls,[]);});
    const cache=source.createRankingCache(w),before=Date.now()-3*hour;
    if(full)await cache.write(url,[record],before,{complete:true});
    if(seed)await cache.writePartial(url,{...partial('Prior partial'),loadedAt:before+hour});
    source.mount(w,cache,opts=>loader(opts,action));
    const load=action(full?'refresh':'load');
    await ready(()=>!load.hidden&&!load.disabled);
    return {action,role,cache,load,villages:w.document.querySelector('[data-field=include-villages]'),
        status:()=>role('status-copy').querySelector('[role=status]').textContent};
}
const incomplete=options=>Object.assign(new Error('Incomplete ranking.'),{code:'INCOMPLETE_RANKING',...options});

for(const [edition,source] of [['Development',development],['Library',library]]){
    for(const failure of ['network','rate limit','discarded preview','cancel','cancel during save']){
        test(edition+' retains the previous partial after a retry with '+failure,async t=>{
            const {action,role,load,cache,status}=await setup(t,source,async(opts,button)=>{
                if(failure==='network')throw new Error('Transfer failed.');
                opts.onPreview(partial('Unverified player'));
                if(failure==='rate limit')throw Object.assign(new Error('HTTP 429'),{code:'RATE_LIMITED'});
                if(failure==='discarded preview')throw incomplete({unverified:{type:'scavenge',offset:0}});
                if(failure==='cancel'){button('cancel').click();throw new Error('Cancelled.');}
                throw incomplete({partial:partial('New partial')});
            });
            if(failure==='cancel during save')cache.writePartial=async()=>{
                action('cancel').click();throw new Error('Storage cancelled.');
            };
            assert.match(role('ranking-table').textContent,/Prior partial/);
            await load.onclick();
            assert.match(role('ranking-table')?.textContent||'',/Prior partial/);
            assert.match(role('snapshot').textContent,/partial results/i);
            assert.match(role('partial-ranking').textContent,/saved.*missing rank 50/i);
            assert.match(status(),/previous partial/i);
            if(failure.startsWith('cancel'))assert.match(status(),/cancelled/i);
            if(failure==='rate limit')assert.match(status(),/429/);
            assert.doesNotMatch(status(),/loading|elapsed:/i);
            assert.equal(load.disabled,true);
            assert.equal(action('quick-refresh').hidden,true);
            assert.equal(await cache.read(url),null);
            assert.equal((await cache.readPartial(url)).rows[0].name,'Prior partial');
        });
    }
    test(edition+' cancel during the first partial save stops the preview and loading status',async t=>{
        const {action,role,load,cache,status}=await setup(t,source,async opts=>{
            opts.onPreview(partial('Unverified player'));
            throw incomplete({partial:partial('New partial')});
        },{seed:false});
        cache.writePartial=async()=>{action('cancel').click();throw new Error('Storage cancelled.');};
        await load.onclick();
        assert.match(status(),/cancelled/i);
        assert.doesNotMatch(role('ranking-table')?.textContent||'',/Unverified player/);
        assert.ok(role('snapshot').hidden||!role('snapshot').textContent.includes('loading continues'));
        assert.equal(await cache.readPartial(url),null);
    });
    test(edition+' shows the committed replacement if cancel arrives just after saving',async t=>{
        const {action,role,load,cache,status}=await setup(t,source,async opts=>{
            opts.onPreview(partial('Unverified player'));
            throw incomplete({partial:partial('New partial')});
        });
        const write=cache.writePartial;
        cache.writePartial=async(...args)=>{
            const saved=await write(...args);
            action('cancel').click();
            return saved;
        };
        await load.onclick();
        assert.match(status(),/cancelled/i);
        assert.match(role('ranking-table').textContent,/New partial/);
        assert.match(role('partial-ranking').textContent,/saved/i);
        assert.equal((await cache.readPartial(url)).rows[0].name,'New partial');
    });
    test(edition+' keeps a panel-only partial when switching Villages off, on and off',async t=>{
        const {action,role,load,cache,villages}=await setup(t,source,async()=>{
            throw incomplete({partial:partial('New partial',false)});
        },{seed:false,full:true});
        cache.writePartial=async()=>{throw new Error('Storage quota reached.');};
        villages.click();await ready(()=>!load.disabled);
        await load.onclick();
        action('show-partial').click();
        assert.match(role('ranking-table').textContent,/New partial/);
        villages.click();await ready(()=>role('ranking-table')?.textContent.includes('Full player'));
        villages.click();await ready(()=>!action('show-partial').disabled);
        assert.match(role('partial-ranking').textContent,/this panel only.*villages off/i);
        action('show-partial').click();
        assert.match(role('ranking-table').textContent,/New partial/);
        assert.equal(await cache.readPartial(url,{includeVillages:false}),null);
        assert.equal((await cache.read(url)).rows[0].name,'Full player');
    });
}
