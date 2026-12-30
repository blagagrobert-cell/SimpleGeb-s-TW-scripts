'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {observePageToday,parsePersonalToday,loadPersonalToday}=require('../scripts/library/combined-records.js');
const tick=()=>new Promise(resolve=>setImmediate(resolve));

function page(t,type='scavenge',score='<p>My score today: <b>1.200</b></p>') {
    const {window}=new JSDOM(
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

test('opening on a placeholder observes only the native label and stays on its original server day',async t=>{
    for(const midnight of [false,true]){
        const {watch,find,parts,panel}=page(t,'loot_res','<p>My score today: <b>...</b></p>');
        const stop=watch();
        panel.textContent='Other score: 42';
        find('table b').textContent='999';
        if(midnight)find('#serverDate').textContent='04/12/2026';
        find('#serverTime').textContent=midnight?'00:00:02':'09:04:02';
        await tick();
        assert.deepEqual(parts,[]);
        find('select + p b').textContent='0';
        await tick();
        assert.deepEqual(parts,midnight?[]:[{type:'loot_res',value:0,date:'2026-12-03',time:'09:04:02'}]);
        stop();
    }
});

test('a replaced score paragraph can pass through a placeholder and resume validated updates',async t=>{
    const {watch,find,parts,panel}=page(t);
    const stop=watch();
    find('select + p').outerHTML='<p>My score today: <b>...</b></p>';
    await tick();
    panel.append('Updating...');
    find('#serverTime').textContent='9:01:31';
    await tick();
    assert.equal(parts.length,1);
    find('select + p b').textContent='1250';
    await tick();
    find('select + p b').textContent='1300';
    await tick();
    assert.deepEqual(parts.map(({value})=>value),[1200,1250,1300]);
    stop();
    find('select + p b').textContent='1400';
    await tick();
    assert.equal(parts.length,3);
});

test('fetched and passive readings share the same visible score validation',t=>{
    for(const markup of ['<b hidden>1</b>','<b>1<span hidden>99</span></b>','<b>1<span aria-hidden="true">99</span></b>',
        '<b>1<span style="display:none">99</span></b>','<b><a href="#">2</a></b>','<b>3<button>2</button></b>']){
        const {window,parts,watch}=page(t,'scavenge','<p>My score today: '+markup+'</p>');
        assert.throws(()=>parsePersonalToday(window.document,'scavenge'),/score/i);
        const stop=watch();
        assert.deepEqual(parts,[]);
        stop();
    }
    const formatted=page(t,'loot_res','<p>Score: <b>1<span class="grey">.</span>234</b></p>');
    assert.equal(parsePersonalToday(formatted.window.document,'loot_res').value,1234);
});

test('CSS-hidden score digits and hidden ancestors cannot publish a personal score',t=>{
    for(const target of ['span','#content_value']){
        const {window,watch,find,parts}=page(t,'scavenge','<p>My score today: <b>12<span>99</span></b></p>');
        const style=window.document.createElement('style');
        style.textContent='.unseen { display:none }';window.document.head.append(style);
        const hidden=find(target==='span'?'p b span':target);
        hidden.className='unseen';
        assert.equal(window.getComputedStyle(hidden).display,'none');
        assert.throws(()=>parsePersonalToday(window.document,'scavenge'),/score/i);
        const stop=watch();
        assert.deepEqual(parts,[]);
        stop();
        hidden.hidden=true;
        const detached=new window.DOMParser().parseFromString(window.document.documentElement.outerHTML,'text/html');
        assert.throws(()=>parsePersonalToday(detached,'scavenge'),/score/i);
    }
});

test('partial Today responses are released without parsing an otherwise valid page',async t=>{
    const {window}=page(t);
    const initialValues=new Map(['loot_res','loot_vil'].map(type=>[type,{type,value:1,date:'2026-12-03',time:'09:01:01'}]));
    for(const [status,headers] of [[206,{}],[200,{'Content-Range':'bytes 0-199/300'}]]){
        let consumed=0,cancelled=0,calls=0;
        await assert.rejects(loadPersonalToday({url:window.location.href,initialValues,
            parseHTML:text=>new window.DOMParser().parseFromString(text,'text/html'),
            fetch:async url=>{
                calls++;
                return {url,ok:true,status,headers:new Headers(headers),body:{cancel:()=>{cancelled++;}},
                    text:async()=>{consumed++;return window.document.documentElement.outerHTML;}};
            }}),/partial|incomplete/i);
        assert.deepEqual([calls,consumed,cancelled],[1,0,1]);
    }
});

test('a restored selection cannot reclassify the score from the initial ranking page',async t=>{
    for(const [explicitType,marked] of [[true,true],[false,true],[false,false]]){
        const {window,watch,find,parts}=page(t);
        if(!explicitType)window.history.replaceState({},'','?screen=ranking&mode=in_a_day');
        if(!marked)find('option[selected]').removeAttribute('selected');
        find('select').value='loot_vil';
        const stop=watch();
        find('p b').textContent='1,200';
        await tick();
        assert.deepEqual(parts,[]);
        if(explicitType){
            find('p b').textContent='1201';await tick();
            assert.deepEqual(parts,[],'the URL still identifies another category');
            window.history.replaceState({},'','?screen=ranking&mode=in_a_day&type=loot_vil');
        }
        find('p b').textContent='13';await tick();
        assert.deepEqual(parts.map(({type,value})=>[type,value]),[['loot_vil',13]]);
        stop();
    }
});

test('a native category switch requires a new score and follows subsequent updates',async t=>{
    const {window,watch,find,parts}=page(t);
    const stop=watch();
    find('select').value='loot_vil';
    window.history.replaceState({},'','?screen=ranking&mode=in_a_day&type=loot_vil');
    find('p').outerHTML='<p>My score today: <b>1,200</b></p>';
    await tick();
    assert.equal(parts.length,1);
    find('p b').textContent='17';await tick();
    find('p b').textContent='18';await tick();
    assert.deepEqual(parts.map(({type,value})=>[type,value]),[['scavenge',1200],['loot_vil',17],['loot_vil',18]]);
    stop();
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
