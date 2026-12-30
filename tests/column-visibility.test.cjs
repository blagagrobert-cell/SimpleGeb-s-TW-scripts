'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {IDBFactory}=require('fake-indexeddb');
const development=require('../scripts/combined-records.js');
const library=require('../scripts/library/combined-records.js');
const url='https://world.invalid/game.php?village=7&screen=ranking&mode=in_a_day';

async function fixture(t,api,{count=3,blocked=false}={}){
    const {window:w}=new JSDOM('<div id="content_value"></div>',{url});
    w.indexedDB=new IDBFactory();
    w.game_data={world:'en1',player:{id:1,ally:6},village:{id:7,x:500,y:500}};
    if(blocked)Object.defineProperty(w,'localStorage',{get(){throw Error('Storage disabled');}});
    let requests=0;
    w.fetch=()=>{requests++;throw Error('Network forbidden');};
    const find=key=>w.document.querySelector(key);
    const action=name=>find('[data-action="'+name+'"]');
    const field=name=>find('[data-field="'+name+'"]');
    const choose=(key,value)=>{
        const input=field(key);input.value=value;input.dispatchEvent(new w.Event('change'));
    };
    t.after(()=>{action('close')?.click();w.close();assert.equal(requests,0);});
    const rows=Array.from({length:count},(_,i)=>({
        id:String(i+1),name:'Player '+(i+1),rank:i+1,points:(i+1)*10,tribe:{id:'6',name:'PINE'},
        total:150-i,loot:100-i,scavenge:50,villages:3,lootDate:'today',scavengeDate:'today',villagesDate:'today'
    }));
    const cache=api.createRankingCache(w),stamp=Date.now()-1000;
    await cache.write(url,rows.map(row=>({...row,points:row.id==='2'?1:row.points})),stamp-3600000,{complete:true});
    await cache.write(url,rows,stamp,{complete:true,tribeRoster:rows.map(r=>[r.id,'6',1,r.points,null,null,null,null])});
    async function waitFor(selector){
        for(let i=0;i<200;i++){if(find(selector))return;await new Promise(resolve=>setImmediate(resolve));}
        assert.fail('Missing '+selector);
    }
    async function mount(edition=api,world='en1'){
        action('close')?.click();
        w.game_data.world=world;
        edition.mount(w,cache);
        await waitFor('[data-role=ranking-table]');
        assert.ok(find('details[data-role=column-picker]'),'column picker available');
    }
    await mount();
    const column=key=>find('[data-role=column-picker] input[type=checkbox][data-column="'+key+'"]');
    const body=()=>find('[data-role=ranking-table] > tbody');
    function visible(key,expected){
        const th=find('[data-sort="'+key+'"]').closest('th');
        assert.equal(column(key).checked,expected,key+' checkbox');
        assert.equal(th.hidden,!expected,key+' heading');
        assert.ok(body().rows.length);
        for(const row of body().rows)assert.equal(row.cells[th.cellIndex].hidden,!expected,key+' cell');
    }
    return {action,field,choose,find,column,body,visible,mount,waitFor};
}

test('column choices apply to newly paged rows and reused rows, keeping Rank and Player visible',async t=>{
    const {action,column,body,visible}=await fixture(t,library,{count:26});
    for(const key of ['rank','name'])assert.ok(!column(key)||column(key).disabled,key+' is locked');
    column('points').click();visible('points',false);
    action('next').click();assert.equal(body().rows.length,1);visible('points',false);
    action('previous').click();assert.equal(body().rows.length,25);visible('points',false);
    assert.ok(!body().rows[0].cells[0].hidden&&!body().rows[0].cells[2].hidden);
    action('reset-columns').click();visible('points',true);
});

test('hiding Points clears its filter, sorting and gains even with storage disabled',async t=>{
    const {action,choose,field,find,column,body,visible}=await fixture(t,development,{blocked:true});
    const ranks=()=>Array.from(body().rows,row=>row.cells[0].firstChild.textContent);
    find('[data-sort=points]').click();
    find('[data-filter=points]').click();find('[data-bound=min]').value='20';action('apply-column').click();
    assert.deepEqual(ranks(),['3','2']);
    column('points').click();visible('points',false);
    assert.deepEqual(ranks(),['1','2','3']);
    choose('gains','points');visible('points',true);
    assert.equal(ranks()[0],'2');
    column('points').click();visible('points',false);
    assert.equal(field('gains').value,'');
    assert.deepEqual(ranks(),['1','2','3']);
});

test('Players, Favorites and the two tribe tables keep separate choices and reset only the active view',async t=>{
    const {action,choose,column,visible,waitFor}=await fixture(t,library);
    action('favorite').click();column('points').click();
    choose('view','favorites');visible('points',true);column('loot').click();
    choose('view','tribes');visible('loot',true);column('members').click();
    action('tribe-performance').click();await waitFor('table[data-tribes=performance]');
    visible('members',true);visible('points',true);
    column('points').click();visible('points',false);
    action('reset-columns').click();visible('points',true);
    action('tribe-records').click();visible('members',false);
    choose('view','favorites');visible('loot',false);
    choose('view','players');visible('points',false);visible('loot',true);
});

test('column preferences survive reopen and remain scoped to the current world and edition',async t=>{
    const {column,visible,mount}=await fixture(t,development);
    column('points').click();
    await mount(library);visible('points',true);
    await mount(development,'en2');visible('points',true);
    await mount();visible('points',false);
});

test('a gains column stays visible for an active filter or sort without changing saved choices',async t=>{
    const {action,choose,find,column,visible,body}=await fixture(t,development);
    column('points').click();
    choose('gains','points');visible('points',true);
    choose('gains','');visible('points',false);
    choose('gains','points');
    find('[data-filter=points]').click();find('[data-bound=min]').value='20';action('apply-column').click();
    choose('gains','');visible('points',true);
    assert.equal(body().rows.length,2);
    action('clear-search').click();visible('points',false);
    choose('gains','points');find('[data-sort=points]').click();
    visible('points',true);assert.equal(body().rows[0].cells[0].firstChild.textContent,'3');
    find('[data-sort=rank]').click();visible('points',false);
});

test('open player graphs and tribe details span only the visible columns',async t=>{
    const {action,choose,column,waitFor,find}=await fixture(t,library);
    const assertSpan=role=>{
        const table=find('[data-role=ranking-table]');
        const count=Array.from(table.tHead.rows[0].cells).filter(th=>!th.hidden).length;
        assert.equal(find('[data-role='+role+']').cells[0].colSpan,count);
    };
    column('points').click();
    action('player-history').click();await waitFor('[data-role=history-chart]');
    assertSpan('player-history');
    column('oda').click();assertSpan('player-history');
    action('reset-columns').click();assertSpan('player-history');
    choose('view','tribes');action('tribe-performance').click();
    await waitFor('table[data-tribes=performance]');
    column('members').click();action('tribe-breakdown').click();
    assertSpan('tribe-breakdown');
    column('points').click();assertSpan('tribe-breakdown');
    action('reset-columns').click();assertSpan('tribe-breakdown');
});

test('ranking header colors stay out of expanded history and distinguish active column filters',async t=>{
    const {action,find,waitFor}=await fixture(t,library);
    const style=el=>el.ownerDocument.defaultView.getComputedStyle(el);
    const points=()=>find('[data-sort=points]').closest('th');
    const filter=()=>find('[data-filter=points]');
    const header=style(points()).backgroundImage;
    assert.match(header,/linear-gradient/);
    const idle=style(filter()).backgroundColor;
    filter().click();find('[data-bound=min]').value='10';action('apply-column').click();
    assert.notEqual(style(filter()).backgroundColor,idle);
    action('player-history').click();
    await waitFor('[data-role=player-history-overview]');
    const nested=find('[data-role=player-history-overview] th');
    assert.doesNotMatch(style(nested).backgroundImage,/linear-gradient/);
    assert.notEqual(style(nested).color,style(points()).color);
    assert.equal(style(points()).backgroundImage,header);
});
