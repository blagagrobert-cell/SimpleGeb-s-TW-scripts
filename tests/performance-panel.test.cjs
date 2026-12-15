'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {IDBFactory}=require('fake-indexeddb');
const dev=require('../scripts/combined-records.js');
const library=require('../scripts/library/combined-records.js');
const url='https://world.invalid/game.php?village=7&screen=ranking&mode=in_a_day';
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function reading(date,time,loot,scavenge){
    return {date,time,loot,scavenge,total:loot+scavenge,villages:3,serverTimes:{loot:time,scavenge:time,villages:time}};
}
async function waitFor(test){
    for(let i=0;i<80;i++){if(test())return;await tick();}
    assert.fail('Timed out waiting for '+test);
}
function setup(t,source,lookup){
    const {window:w}=new JSDOM('<div id="content_value"></div><span id="serverDate"></span>',{url});
    t.after(()=>w.close());
    w.indexedDB=new IDBFactory();
    w.game_data={world:'en1',player:{id:1,name:'First'}};
    const rows=['First','Second'].map((name,i)=>({name,id:String(i+1),rank:i+1,href:url,points:100-i,loot:320-i,scavenge:200,
        villages:7,lootDate:'today',scavengeDate:'today',villagesDate:'today',total:520-i,oda:20+i,odd:0,ods:0,odTotal:20+i}));
    const cache={read:async()=>({rows,loadedAt:Date.now()}),readPlayerHistory:lookup};
    const find=selector=>w.document.querySelector(selector);
    const action=name=>find('[data-action="'+name+'"]');
    const role=name=>find('[data-role="'+name+'"]');
    let next,reads=0,unexpected=0;
    const forbidden=()=>{unexpected++;throw Error('Network forbidden');};
    w.fetch=forbidden;
    t.after(()=>assert.equal(unexpected,0));
    const mount=async()=>{
        source.mount(w,cache,forbidden,async()=>{reads++;return next;});
        await tick();
    };
    const refresh=async value=>{
        next=value;
        find('#serverDate').textContent=value.date.split('-').reverse().join('/');
        await action('refresh-today').onclick();
    };
    return {w,find,role,action,mount,refresh,reads:()=>reads};
}
for(const [name,source] of [['development',dev],['Library',library]]){
    test(name+' remembers graph selections across players until the panel closes',async t=>{
        const {w,find,role,action,mount}=setup(t,source,async()=>[]);
        const open=async index=>{
            w.document.querySelectorAll('[data-action=player-history]')[index].click();
            await waitFor(()=>role('history-chart'));
        };
        const field=key=>find('[data-field=history-'+key+']');
        const choose=(key,value)=>{
            const select=field(key);select.value=value;
            select.dispatchEvent(new w.Event('change',{bubbles:true}));
        };
        const graph=()=>[field('metric').value,field('range').value,role('history-reading').querySelector('strong').textContent];
        await mount();await open(0);
        choose('metric','oda');choose('range','7');
        assert.deepEqual(graph(),['oda','7','20']);
        await open(1);
        assert.deepEqual(graph(),['oda','7','21']);
        action('close-player-history').click();
        await open(0);
        assert.deepEqual(graph(),['oda','7','20']);
        action('close').click();
        await mount();await open(1);
        assert.deepEqual(graph(),['points','1','99']);
    });
    test(name+' updates Today and the projection from the native score while player history is open',async t=>{
        const {find,role,action,mount,refresh,reads}=setup(t,source,async()=>[]);
        find('#serverDate').textContent='15/12/2026';
        find('#content_value').innerHTML='<select name="type"><option value="scavenge" selected>Scavenged</option></select>'+
            '<p>My score today: <b>80</b></p><table id="in_a_day_ranking_table"><tr>'+'<th>x</th>'.repeat(5)+
            '</tr></table><span id="serverTime">12:00:00</span>';
        const score=find('p b'),clock=find('#serverTime');
        const total=()=>role('personal-today').querySelector('tbody tr').cells[1].firstChild.textContent;
        const projection=()=>role('today-projection').querySelector('strong').textContent;
        await mount();
        await refresh(reading('2026-12-15','12:00:00',200,80));
        clock.textContent='12:30:00';score.textContent='125';await tick();
        assert.equal(total(),'325');
        assert.match(projection(),/640/);

        action('player-history').click();
        await waitFor(()=>role('history-chart'));
        const chart=role('history-chart');
        clock.textContent='13:00:00';score.textContent='195';await tick();
        assert.equal(total(),'395');
        assert.match(projection(),/760/);
        assert.equal(role('history-chart'),chart);
        assert.equal(reads(),1,'passive updates do not refresh Today again');
    });
    test(name+' projects from the measured server times and keeps private comparisons across reopen and clear',async t=>{
        const {w,role,action,mount,refresh,reads,find}=setup(t,source);
        await mount();
        await refresh(reading('2026-12-13','11:53:00',90,10));
        action('daily-history').click();
        await waitFor(()=>role('daily-log')?.tBodies[0].rows.length===1);
        action('daily-history').click();
        await refresh(reading('2026-12-14','11:59:00',200,100));
        action('daily-history').click();
        await waitFor(()=>role('daily-log')?.tBodies[0].rows.length===2);
        action('daily-history').click();
        await refresh(reading('2026-12-15','12:00:00',200,80));
        action('daily-history').click();
        await waitFor(()=>role('daily-log')?.tBodies[0].rows.length===3);
        action('daily-history').click();
        assert.match(role('today-projection').textContent,/560/);
        action('close').click();
        await mount();
        assert.match(role('today-projection').textContent,/560/);
        action('daily-history').click();
        await waitFor(()=>find('[data-role=daily-comparison] [data-metric=total]'));
        const total=find('[data-role=daily-comparison] [data-metric=total]');
        assert.equal(total.cells[2].textContent,'300');
        assert.equal(total.cells[3].textContent,'200');
        assert.equal(total.cells[4].textContent,'+40%');
        assert.match(role('daily-comparison').textContent,/2\/7/);
        assert.equal(role('daily-log').tBodies[0].rows.length,3);
        w.confirm=()=>false;
        action('clear-personal-history').click();
        assert.equal(role('daily-log').tBodies[0].rows.length,3);
        w.confirm=()=>true;
        action('clear-personal-history').click();
        await waitFor(()=>!role('daily-log'));
        assert.match(role('today-projection').textContent,/560/);
        assert.ok(role('ranking-table'));
        action('close').click();await mount();
        action('daily-history').click();
        await waitFor(()=>role('daily-comparison'));
        assert.ok(!role('daily-log'),'cached Today cannot refill cleared history');
        assert.equal(reads(),3);
        w.game_data.player.id=2;
        w.dispatchEvent(new w.Event('popstate'));
        assert.equal(role('daily-performance').hidden,true);
        assert.equal(role('today-projection').textContent,'');
        assert.ok(!role('daily-comparison'));
    });
}
test('player expansion is local, one at a time, ignores late results and resets when navigating',async t=>{
    const requests=[];
    const {w,role,find,mount,action}=setup(t,dev,(_,options)=>new Promise(resolve=>requests.push({...options,resolve})));
    await mount();
    const buttons=()=>[...w.document.querySelectorAll('[data-action=player-history]')];
    assert.equal(buttons().length,2);
    assert.equal(requests.length,0);
    const [first,second]=buttons();
    assert.equal(first.parentElement.firstElementChild,first);
    assert.equal(first.nextElementSibling?.textContent,'First');
    assert.equal(first.nextElementSibling?.tagName,'A');
    first.click();await tick();
    assert.equal(requests[0].id,'1');
    assert.equal(first.getAttribute('aria-expanded'),'true');
    second.click();await tick();
    assert.ok(requests[0].signal.aborted);
    assert.equal(first.getAttribute('aria-expanded'),'false');
    requests[1].resolve([]);requests[0].resolve([]);await tick();
    assert.match(role('player-history').textContent,/Second/);
    assert.ok(role('player-history-overview'));
    assert.equal(role('player-history').cells[0].colSpan,second.closest('tr').cells.length);
    action('close-player-history').click();
    assert.equal(w.document.activeElement,second);
    second.click();await tick();
    find('button[data-sort=points]').click();
    assert.ok(requests[2].signal.aborted);
    assert.equal(role('player-history'),null);
    assert.equal(buttons()[0].getAttribute('aria-expanded'),'false');
    buttons()[0].click();await tick();
    requests[3].resolve([]);await tick();
    role('player-history').dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    assert.equal(role('player-history'),null);
    buttons()[0].click();await tick();
    action('close').click();
    assert.ok(requests[4].signal.aborted);
});
