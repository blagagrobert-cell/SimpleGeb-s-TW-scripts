'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {IDBFactory}=require('fake-indexeddb');
const development=require('../scripts/combined-records.js'),library=require('../scripts/library/combined-records.js');
const url='https://world.invalid/game.php?village=7&screen=ranking&mode=in_a_day&type=scavenge';
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function fixture(t){
    const {window:w}=new JSDOM('<div id="content_value"><select><option selected value="scavenge">Scavenged</option></select>'+
        '<p>My score today: <b>10</b></p><table id="in_a_day_ranking_table"><tr>'+'<th>x</th>'.repeat(5)+
        '</tr></table><span id="serverDate">15/12/2026</span><span id="serverTime">12:00:00</span></div>',{url});
    w.indexedDB=new IDBFactory();w.game_data={player:{id:42,name:'Player'},world:'en1'};
    const calls=[];
    w.fetch=()=>{calls.push('network');throw Error('Network forbidden');};
    t.after(()=>w.close());
    const mount=(edition=development,amount=10)=>edition.mount(w,{read:async()=>null},undefined,async()=>{
        calls.push('today');
        const time='12:00:00';
        return {total:amount*3,loot:amount*2,scavenge:amount,villages:1,date:'2026-12-15',time,
            serverTimes:{loot:time,scavenge:time,villages:time}};
    });
    const find=selector=>w.document.querySelector(selector);
    const action=name=>find('[data-action="'+name+'"]');
    const role=name=>find('[data-role="'+name+'"]');
    return {w,calls,mount,find,action,role};
}
for(const [name,edition] of [['development',development],['Library',library]]){
    test(name+' keeps saved ages compact and server times in Details',async t=>{
        let now=Date.now();t.mock.method(Date,'now',()=>now);
        const {mount,action,role,find,calls}=fixture(t);mount(edition);
        const status=()=>role('today-status').textContent;
        const details=()=>role('today-comparison-info');
        assert.equal(status(),'On page 12:00:00');
        assert.equal(details().querySelector('summary').textContent,'Details');
        await action('refresh-today').onclick();
        assert.equal(status(),'Saved just now');
        assert.match(details().textContent,/Server.*2026-12-15 12:00:00/);
        assert.match(role('today-projection').textContent,/Est. by midnight.*total.*plundered.*scavenged/);
        now+=6*60000;
        action('toggle-today').click();
        assert.equal(status(),'Saved 6m ago');
        action('close').click();mount(edition);
        assert.equal(status(),'Cached 6m ago');
        action('toggle-today').click();
        const estimate=role('today-projection');
        assert.equal(estimate.closest('[hidden]'),null);
        assert.match(estimate.textContent,/Est. by midnight.*total.*plundered.*scavenged/);
        find('#serverTime').textContent='12:06:01';find('#content_value > p b').textContent='12';await tick();
        assert.equal(status(),'Cached 6m ago + page');
        assert.match(details().textContent,/2026-12-15 12:00:00–12:06:01/);
        assert.match(details().textContent,/page updates are not saved/i);
        assert.deepEqual(calls,['today']);
    });
    test(name+' collapses Today without interrupting refresh or hiding status and age',async t=>{
        const {mount,action,role,find,calls}=fixture(t);mount(edition);
        const toggle=action('toggle-today'),body=role('today-body'),header=role('today-heading');
        assert.ok(toggle&&body);
        assert.equal(toggle.textContent,'Today’s resources');
        assert.equal(toggle.firstChild.textContent,'Today');
        assert.equal(toggle.getAttribute('aria-label'),'Today’s resources');
        assert.equal(toggle.type,'button');
        assert.equal(toggle.getAttribute('aria-controls'),body.id);
        assert.equal(toggle.getAttribute('aria-expanded'),'true');
        assert.equal(body.hidden,false);
        const table=role('personal-today').querySelector('table');
        assert.ok(body.contains(table)&&body.contains(role('daily-performance')));
        const summary=role('today-total-summary'),refresh=action('refresh-today');
        toggle.click();
        assert.equal(toggle.getAttribute('aria-expanded'),'false');
        assert.equal(body.hidden,true);
        assert.equal(summary.hidden,true,'the standalone page score has no total');
        assert.deepEqual(calls,[]);
        await refresh.onclick();
        assert.equal(body.hidden,true);
        const age=header.querySelector('[data-age]');
        for(const element of [summary,refresh,age,role('today-status')]){
            assert.ok(header.contains(element));
            assert.equal(element.closest('[hidden]'),null);
        }
        assert.equal(refresh.disabled,false);
        assert.match(summary.textContent,/\b30\b/);
        find('#serverTime').textContent='12:01:00';find('#content_value > p b').textContent='15';await tick();
        assert.match(summary.textContent,/\b35\b/);
        toggle.click();
        assert.equal(body.hidden,false);assert.equal(summary.hidden,true);
        assert.equal(role('personal-today').querySelector('table'),table);
        assert.equal(table.tBodies[0].rows[0].cells[1].firstChild.textContent,'35');
        action('daily-history').click();
        assert.equal(action('daily-history').getAttribute('aria-expanded'),'true');
        assert.deepEqual(calls,['today']);
    });
}
test('only the collapse flag is stored per world and edition, and zero survives reopening',async t=>{
    const {w,mount,action,role,calls}=fixture(t);
    const storage=w.localStorage;
    mount(development,0);assert.equal(storage.length,0);
    action('toggle-today').click();
    assert.equal(storage.length,1);
    const key='sg-combined-records:settings:v1:https://world.invalid:en1:today-collapsed';
    assert.equal(storage.getItem(key),'1');
    await action('refresh-today').onclick();
    action('close').click();mount();
    assert.equal(role('today-body').hidden,true);
    assert.match(role('today-total-summary').textContent,/\b0\b/);
    action('close').click();mount(library);
    assert.equal(role('today-body').hidden,false);
    action('close').click();w.game_data.world='en2';mount();
    assert.equal(role('today-body').hidden,false);
    assert.deepEqual(calls,['today']);
});

test('a collapsed header clears the previous total on a day or account change',async t=>{
    for(const changed of ['day','player','sitter']){
        const {w,mount,role,find,action}=fixture(t);mount();
        await action('refresh-today').onclick();action('toggle-today').click();
        const summary=role('today-total-summary');
        assert.equal(summary.hidden,false);
        if(changed==='day')find('#serverDate').textContent='16/12/2026';
        if(changed==='player')w.game_data.player.id=43;
        if(changed==='sitter')w.history.replaceState({},'',url+'&t=43');
        w.dispatchEvent(new w.Event('focus'));
        for(let i=0;i<80&&!summary.hidden;i++)await tick();
        assert.equal(summary.hidden,true);assert.equal(summary.textContent,'');
        if(changed!=='day')assert.equal(action('refresh-today').disabled,true);
    }
});

test('denied preference storage leaves the disclosure usable in memory',t=>{
    const {w,mount,role,action,calls}=fixture(t);
    Object.defineProperty(w,'localStorage',{get(){throw Error('Denied');}});
    mount();
    const toggle=action('toggle-today');
    toggle.click();assert.equal(role('today-body').hidden,true);
    toggle.click();assert.equal(role('today-body').hidden,false);
    action('close').click();mount();
    assert.equal(role('today-body').hidden,false);
    assert.deepEqual(calls,[]);
});
