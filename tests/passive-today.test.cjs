'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {observePageToday,showPagePoints}=require('../scripts/library/combined-records.js');
const tick=()=>new Promise(resolve=>setImmediate(resolve));

function page(t,type='scavenge',score='<p>My score today: <b>1.200</b></p>') {
    const {window}=new JSDOM(
        '<header><span id="rank_points">2.000</span></header>'+
        '<div id="content_value"><section id="sg-combined-records"><span></span></section>'+
        '<select>'+['scavenge','loot_res','loot_vil'].map(key=>'<option value="'+key+'"'+(key===type?' selected':'')+'>'+key+'</option>').join('')+'</select>'+
        score+'<table id="in_a_day_ranking_table"><tr>'+'<th>x</th>'.repeat(5)+'</tr><tr><td><b>777</b></td></tr></table></div>'+
        '<span id="serverDate">03/12/2026</span><span id="serverTime">9:01:02</span>',
        {url:'https://world.invalid/game.php?screen=ranking&mode=in_a_day&type='+type}
    );
    let requests=0;
    window.fetch=()=>{requests++;throw Error('Unexpected request');};
    t.after(()=>{window.close();assert.equal(requests,0);});
    const find=selector=>window.document.querySelector(selector);
    const panel=find('section'),parts=[];
    const watch=()=>observePageToday(window,panel,part=>parts.push(part));
    return {window,find,panel,parts,watch};
}

test('the current native category is read once and only changed values get a new server timestamp',async t=>{
    const {watch,parts,find,panel}=page(t);
    const stop=watch();
    assert.deepEqual(parts,[{type:'scavenge',value:1200,date:'2026-12-03',time:'09:01:02'}]);
    find('#serverTime').textContent='9:01:30';
    find('table b').textContent='999';
    panel.innerHTML='<p>My score today: <b>42</b></p>';
    await tick();
    find('select + p b').textContent='1,200';
    await tick();
    assert.equal(parts.length,1);
    find('select + p b').firstChild.data='0';
    await tick();
    assert.deepEqual(parts[1],{type:'scavenge',value:0,date:'2026-12-03',time:'09:01:30'});
    stop();stop();
    find('select + p b').textContent='33';
    await tick();
    assert.equal(parts.length,2);
});

test('native label and paragraph replacements remain observable without reading past a server day',async t=>{
    const {watch,find,parts}=page(t,'loot_res');
    watch();
    find('p b').outerHTML='<b>1<span class="grey">.</span>201</b>';
    await tick();
    find('p').outerHTML='<p>My score today: <b>1202</b></p>';
    await tick();
    find('p b').textContent='1203';
    await tick();
    assert.deepEqual(parts.map(p=>[p.type,p.value]),[1200,1201,1202,1203].map(n=>['loot_res',n]));
    find('#serverDate').textContent='04/12/2026';
    find('#serverTime').textContent='00:00:01';
    find('p b').textContent='0';
    await tick();
    assert.equal(parts.length,4);
});

test('unverified markup, category changes and detached panels cannot publish a personal score',async t=>{
    for(const markup of ['','<p>My score today: <b>?</b></p>','<p>Today: <b>2</b> Other: <b>3</b></p>',
        '<p>Today: <b>2</b></p><p>Best: <b>3</b></p>','<p>Today: <b><a href="#">2</a></b></p>']) {
        const {watch,parts}=page(t,'loot_vil',markup);
        const stop=watch();
        assert.deepEqual(parts,[]);
        stop();
    }
    const {watch,find,parts,panel}=page(t,'loot_vil');
    watch();
    find('p').innerHTML='Score: <b>2</b> Other: <b>3</b>';
    await tick();
    find('p').innerHTML='Score: <b>4</b>';
    await tick();
    find('select').value='loot_res';
    find('p b').textContent='5';
    await tick();
    find('select').value='loot_vil';
    panel.remove();
    find('p b').textContent='6';
    await tick();
    assert.deepEqual(parts.map(p=>[p.type,p.value]),[['loot_vil',1200],['loot_vil',4]]);
});

test('native points follow replacement nodes and unsubscribe without reacting to the panel itself',async t=>{
    const {window,panel,find}=page(t);
    const display=panel.querySelector('span');
    const stop=showPagePoints(window,panel,display);
    assert.ok(display.textContent.endsWith((2000).toLocaleString()));
    find('#rank_points').outerHTML='<span id="rank_points">42</span>';
    await tick();
    assert.ok(display.textContent.endsWith('42'));
    const label=display.firstChild;
    panel.append(window.document.createElement('p'));
    await tick();
    assert.equal(display.firstChild,label);
    find('#rank_points').textContent='0';
    await tick();
    assert.ok(display.textContent.endsWith('0'));
    stop();
    find('#rank_points').textContent='200';
    await tick();
    assert.ok(display.textContent.endsWith('0'));
});
