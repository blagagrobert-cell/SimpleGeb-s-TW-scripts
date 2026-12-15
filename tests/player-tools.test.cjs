'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {IDBFactory}=require('fake-indexeddb');
const dev=require('../scripts/combined-records.js'),library=require('../scripts/library/combined-records.js');
const url='https://world.invalid/game.php?village=7&screen=ranking&mode=in_a_day';
const tick=()=>new Promise(resolve=>setImmediate(resolve));
async function waitFor(fn){
    for(let i=0;i<200;i++){if(fn())return;await tick();}
    assert.fail('Timed out waiting for '+fn);
}
function row(id,delta=0){
    const value=Number(id),loot=2000-value*10;
    return {id:String(id),name:'Example '+id,href:url,rank:value,points:10000-value*10+delta,
        total:loot+500,scavenge:500,loot,villages:20,lootDate:'today',scavengeDate:'today',villagesDate:'today',
        oda:500+value,odd:0,ods:0,odTotal:500+value};
}
async function fixture(t,source,options={}){
    const {window:w}=new JSDOM('<div id="content_value"></div>',{url});
    t.after(()=>w.close());
    w.indexedDB=new IDBFactory();w.game_data={world:'en1',player:{id:3,name:'Example 3'},village:{id:7,x:500,y:500}};
    let requests=0;
    w.fetch=()=>{requests++;throw Error('Network forbidden');};
    t.after(()=>assert.equal(requests,0));
    const find=key=>w.document.querySelector(key);
    const all=key=>Array.from(w.document.querySelectorAll(key));
    const action=name=>find('[data-action="'+name+'"]');
    const field=name=>find('[data-field="'+name+'"]');
    const choose=(key,value)=>{
        const el=field(key);assert.ok(el,key);el.value=value;el.dispatchEvent(new w.Event('change',{bubbles:true}));
    };
    const stamp=Date.now()-3500,cache=source.createRankingCache(w),hour=3600000;
    const rows=Array.from({length:28},(_,i)=>row(i+1));
    const old=rows.slice(0,-1).map(r=>({...r}));
    old[0].points+=10;old[1].points-=22;old[2].points-=22;
    old[3].points=null;old[5].oda-=50;old[7].loot-=45;old[7].total-=45;
    if(!options.first){
        await cache.write(url,rows.map(r=>({...r,oda:r.id==='7'?1:r.oda})),stamp-25*hour,{complete:true});
        await cache.write(url,old,stamp-2*hour,{complete:true});
    }
    await cache.write(url,rows,stamp,{complete:true});
    const index={continents:['55'],players:{},positions:{},loadedAt:stamp};
    rows.forEach((r,i)=>{index.players[r.id]=['55'];index.positions[r.id]=[(500+i)*1000+500];});
    const mount=async(edition=source)=>{
        edition.mount(w,cache,undefined,undefined,null,{cache:{read:async()=>index}});
        await waitFor(()=>find('[data-role=ranking-table]'));
    };
    await mount();
    const ids=()=>all('[data-role=ranking-table] > tbody > tr .sg-player a').map(a=>new URL(a.href).searchParams.get('id'));
    const star=i=>all('[data-action=favorite]')[i];
    const box=i=>all('[data-field=compare-player]')[i];
    return {w,cache,find,all,action,field,choose,mount,ids,star,box};
}
for(const [edition,source] of [['development',dev],['Library',library]]){
    test(edition+' stars follow players across views, filters, pages and relaunch without changing ranks',async t=>{
        const {action,choose,ids,field,mount,star,box,find,w}=await fixture(t,source);
        assert.ok(star(0),'star control');
        assert.equal(star(0).closest('td').cellIndex,0,'star belongs in Rank');
        assert.equal(action('player-history').nextElementSibling,find('.sg-player a'));
        action('compare-players').click();
        box(1).click();
        assert.equal(star(1).getAttribute('aria-pressed'),'false');
        star(1).click();star(4).click();
        assert.ok(box(1).checked&&!box(4).checked,'starring does not change comparison selections');
        action('next').click();star(2).click();
        choose('view','favorites');
        assert.equal(field('view').value,'favorites');
        assert.deepEqual(ids(),['2','5','28']);
        assert.equal(find('[data-role=ranking-table] tbody tr td').firstChild.textContent,'2');
        assert.equal(star(0).closest('td').cellIndex,0);
        assert.ok(box(0).checked);
        field('distance-enabled').click();assert.deepEqual(ids(),['2','5']);
        field('distance-enabled').click();assert.deepEqual(ids(),['2','5','28']);
        star(1).click();assert.deepEqual(ids(),['2','28']);
        choose('view','players');
        action('close').click();await mount(source===dev?library:dev);
        choose('view','favorites');assert.deepEqual(ids(),['2','28']);
        w.game_data.player.id=99;w.dispatchEvent(new w.Event('popstate'));
        assert.deepEqual(ids(),[]);
        action('close').click();await mount();choose('view','favorites');
        assert.deepEqual(ids(),[]);
    });
}
test('Biggest gains sorts the active deltas with ties, losses, zero and missing scores kept distinct',async t=>{
    const {action,field,choose,find,ids,star}=await fixture(t,dev);
    choose('gains','points');
    assert.deepEqual(ids().slice(0,3),['2','3','5']);
    assert.equal(find('[data-role=ranking-table] tbody tr td').firstChild.textContent,'2');
    action('next').click();assert.deepEqual(ids(),['1','4','28']);
    choose('gains','loot');assert.equal(ids()[0],'8');
    choose('gains','oda');assert.equal(ids()[0],'6');
    action('next').click();
    choose('comparison','1');
    await waitFor(()=>ids()[0]==='7');
    star(0).click();star(1).click();choose('view','favorites');
    assert.deepEqual(ids(),['7','1']);
    field('distance-enabled').click();
    assert.deepEqual(ids(),['7','1']);
    find('button[data-sort=rank]').click();
    assert.equal(field('gains').value,'');
    assert.deepEqual(ids(),['1','7']);
});
test('a first snapshot reports missing history and preserves the ranking',async t=>{
    const {choose,ids,find}=await fixture(t,dev,{first:true});
    choose('gains','oda');assert.equal(ids()[0],'1');
    assert.match(find('[data-role=gains-status]').textContent,/no comparable/i);
});
test('comparison survives paging and Favorites, caps selection at five and uses the selected IDs',async t=>{
    const {action,field,choose,find,all,star,box,cache}=await fixture(t,library);
    let lookups=0;
    const read=cache.readPlayersHistory.bind(cache);
    cache.readPlayersHistory=(base,opts)=>{lookups++;return read(base,opts);};
    action('compare-players').click();
    box(1).click();star(1).click();action('compare-self').click();
    assert.equal(box(2).checked,true);
    box(3).click();box(4).click();
    action('next').click();box(2).click();
    assert.equal(box(0).disabled,true);
    assert.equal(lookups,0);
    action('toggle-favorites').click();
    assert.equal(field('view').value,'favorites');
    assert.ok(box(0).checked);
    action('show-comparison').click();
    await waitFor(()=>find('[data-role=comparison-chart]'));
    assert.equal(lookups,1);
    assert.deepEqual(all('[data-role=comparison-legend] tr[data-player]').map(r=>r.dataset.player),['2','3','4','5','28']);
    choose('comparison-metric','oda');choose('comparison-range','7');
    assert.equal(lookups,1);
    assert.equal(all('[data-role=comparison-chart] g[data-player="2"] circle[data-at]').length,3);
    action('compare-players').click();
    assert.equal(find('[data-role=comparison-chart]'),null);
});
test('closing a comparison aborts its pending local read',async t=>{
    const {cache,action,box,find}=await fixture(t,dev);
    let signal,release;
    cache.readPlayersHistory=(_,opts)=>new Promise(resolve=>{signal=opts.signal;release=resolve;});
    action('compare-players').click();box(0).click();box(1).click();
    action('show-comparison').click();await tick();
    action('compare-players').click();
    assert.equal(signal.aborted,true);
    release(new Map());await tick();
    assert.equal(find('[data-role=comparison-chart]'),null);
});
