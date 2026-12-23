'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {mount}=require('../scripts/combined-records.js');

const url='https://world.invalid/game.php?village=7&screen=ranking&mode=in_a_day';
const village={id:7,x:500,y:400};
const map={
    loadedAt:1700000000000,continents:['44','45','55'],
    players:{1:['55'],2:['45'],3:['44'],4:['45'],99:['45']},
    positions:{1:[501501],2:[590400,503404],3:[496403],4:[506408],99:[500400]}
};
const records=['Alpha','Beta','Gamma','Delta','No map entry'].map((name,index)=>{
    const total=[200,150,100,50,25][index],tribe=index===2?'9':'5';
    return {id:String(index+1),name,href:url,rank:index+1,tribe:{id:tribe,name:'Tribe '+tribe,href:url},
        points:100,scavenge:total-10,loot:10,total,villages:1,scavengeDate:'today',lootDate:'today',villagesDate:'today'};
});
async function openPanel(t,{index=map,origin=village,player={id:99,ally:5}}={}) {
    const {window}=new JSDOM('<div id="content_value"></div>',{url});
    t.after(()=>window.close());
    window.game_data={player,village:origin};
    let requests=0;
    const unexpected=()=>{requests++;throw Error('Local filtering must not fetch');};
    window.fetch=unexpected;
    const previous={rows:records.map(row=>({...row,scavenge:row.scavenge-5,total:row.total-5})),loadedAt:map.loadedAt-1000};
    const cache={read:async()=>({rows:records,loadedAt:map.loadedAt,previous}),write:unexpected};
    mount(window,cache,unexpected,unexpected,null,{cache:{read:async()=>index,write:unexpected},loader:unexpected});
    await new Promise(resolve=>setImmediate(resolve));
    const panel=window.document.querySelector('#sg-combined-records');
    const field=name=>panel.querySelector('[data-field="'+name+'"]');
    const set=(name,value)=>{
        const element=field(name);
        if(element.type==='checkbox')element.checked=value;
        else element.value=String(value);
        element.dispatchEvent(new window.Event('change',{bubbles:true}));
    };
    const rows=()=>[...panel.querySelectorAll('[data-role="ranking-table"] tbody tr')];
    const names=()=>rows().map(tr=>tr.cells[2].textContent);
    return {panel,field,set,rows,names,requests:()=>requests};
}

test('distance ranks use the nearest village, preserve resource comparisons and restore global ranks',async t=>{
    const {panel,field,set,rows,names,requests}=await openPanel(t);
    const select=field('continent'),toggle=field('distance-enabled'),input=field('distance');
    assert.deepEqual([...select.options].map(option=>option.value),['','44','45','55']);
    assert.equal(select.value,'');
    assert.equal(toggle.type,'checkbox');
    assert.equal(toggle.labels[0].textContent,'Within');
    assert.equal(toggle.getAttribute('aria-label'),'Within distance');
    assert.equal(toggle.checked,false);
    assert.equal(toggle.disabled,false);
    assert.deepEqual([input.type,input.min,input.max,input.value],['number','0','1413','10']);
    assert.equal(input.disabled,true);
    const continentFilter=panel.querySelector('[data-role="continent-filter"]');
    const distanceFilter=panel.querySelector('[data-role="distance-filter"]');
    assert.equal(distanceFilter.parentElement,continentFilter.parentElement);
    assert.ok(distanceFilter.contains(toggle)&&distanceFilter.contains(input));
    assert.deepEqual(names(),records.map(row=>row.name));
    toggle.click();
    assert.equal(input.disabled,false);
    assert.equal(select.value,'');
    assert.deepEqual(names().slice(0,2).sort(),['Beta','Gamma']);
    assert.equal(names()[2],'Delta');
    assert.deepEqual(rows().map(tr=>tr.cells[0].textContent),['1','1','3']);
    assert.deepEqual(rows().map(tr=>{
        const cell=tr.querySelector('td[data-role="distance"]');
        assert.equal(cell.cellIndex,3);
        return cell.textContent.trim().replace(',','.');
    }),['5.00','5.00','10.00']);
    assert.equal(panel.querySelector('[data-role="rank-change"]'),null);
    const beta=rows().find(tr=>tr.cells[2].textContent==='Beta');
    assert.equal(beta.cells[4].textContent,'Tribe 5');
    assert.match(beta.cells[5].textContent,/150 \(75%\)/);
    assert.equal(beta.querySelector('[data-role="total-change"]').textContent.trim(),'+5');
    set('continent','44');
    assert.equal(toggle.checked,true);
    assert.deepEqual(names(),['Gamma']);
    assert.equal(rows()[0].cells[0].textContent,'1');
    toggle.click();
    assert.equal(select.value,'44');
    assert.equal(input.disabled,true);
    assert.deepEqual(names(),['Gamma']);
    assert.equal(rows()[0].cells[0].firstChild.textContent,'3');
    assert.ok(rows()[0].querySelector('[data-role="rank-change"]'));
    assert.equal(panel.querySelector('td[data-role="distance"]'),null);
    set('continent','55');
    toggle.click();
    assert.deepEqual(names(),[]);
    toggle.click();
    assert.equal(select.value,'55');
    assert.deepEqual(names(),['Alpha']);
    set('continent','');
    assert.deepEqual(names(),records.map(row=>row.name));
    assert.equal(panel.querySelector('td[data-role="distance"]'),null);
    assert.equal(requests(),0);
});

test('radius input coalesces a typing burst, flushes on Enter and cancels a stale edit on mode change',async t=>{
    const {panel,field,names,requests}=await openPanel(t);
    field('distance-enabled').click();
    const w=panel.ownerDocument.defaultView,input=field('distance');
    const scheduled=new Map();
    let handle=0;
    const table=()=>panel.querySelector('[data-role=ranking-table]');
    const initial=table(),first=initial.tBodies[0].rows[0];
    t.mock.method(w,'setTimeout',(fn,delay)=>{assert.equal(delay,175);scheduled.set(++handle,fn);return handle;});
    t.mock.method(w,'clearTimeout',id=>scheduled.delete(id));
    const send=value=>{input.value=value;input.dispatchEvent(new w.Event('input'));};
    for(const text of ['1','10','100','1000'])send(text);
    assert.equal(table(),initial);
    assert.equal(scheduled.size,1);
    scheduled.values().next().value();
    assert.equal(scheduled.size,0);
    assert.equal(names().length,4);
    assert.equal(table().tBodies[0].rows[0],first);
    send('5');input.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Enter'}));
    assert.equal(scheduled.size,0);assert.equal(names().length,2);
    send('10');field('distance-enabled').click();
    assert.equal(scheduled.size,0);assert.equal(names().length,5);
    assert.equal(requests(),0);
});

test('a radius commit preserves the pressed header and navigation controls',async t=>{
    const {panel,field,rows}=await openPanel(t);
    field('distance-enabled').click();
    const input=field('distance'),w=panel.ownerDocument.defaultView;
    const next=panel.querySelector('[data-action=next]');
    const header=panel.querySelector('[data-sort=oda]');
    input.value='5';
    input.dispatchEvent(new w.Event('input'));
    input.dispatchEvent(new w.Event('change'));
    assert.equal(rows().length,2);
    assert.ok(next.isConnected);assert.ok(header.isConnected);
    header.click();
    assert.equal(panel.querySelector('th[aria-sort] button').dataset.sort,'oda');
});

test('distance uses the unrounded inclusive cutoff and intersects continent, tribe and search locally',async t=>{
    const {panel,field,set,names,requests}=await openPanel(t);
    field('distance-enabled').click();
    set('distance',0);
    assert.deepEqual(names(),[]);
    set('distance',5);
    assert.deepEqual(names().sort(),['Beta','Gamma']);
    // Alpha at (501,501) is sqrt(10202) away. It displays as 101.00, just outside a radius of 101.
    set('distance',101);
    assert.deepEqual(names().sort(),['Beta','Delta','Gamma']);
    set('distance',102);
    assert.deepEqual(names().sort(),['Alpha','Beta','Delta','Gamma']);
    set('distance',10);
    set('continent','45');
    assert.deepEqual(names(),['Beta','Delta']);
    set('tribe','5');
    set('tribe-only',true);
    assert.deepEqual(names(),['Beta','Delta']);
    set('search','Delta');
    panel.querySelector('[data-action="search"]').click();
    assert.deepEqual(names(),['Delta']);
    set('distance',5);
    assert.deepEqual(names(),[]);
    panel.querySelector('[data-action="clear-search"]').click();
    assert.deepEqual(names(),['Beta']);
    field('distance-enabled').click();
    assert.equal(field('continent').value,'45');
    assert.deepEqual(names(),['Beta','Delta']);
    field('distance-enabled').click();
    set('continent','44');
    assert.deepEqual(names(),[]);
    set('tribe-only',false);
    assert.deepEqual(names(),['Gamma']);
    assert.equal(requests(),0);
});

test('distance ranks agree for equivalent search and Player filters before rank filtering and sorting',async t=>{
    const {panel,field,set,rows,requests}=await openPanel(t);
    const action=name=>panel.querySelector('[data-action="'+name+'"]').click();
    const filter=(key,bound,value)=>{
        panel.querySelector('[data-filter="'+key+'"]').click();
        panel.querySelector('[data-bound="'+bound+'"]').value=value;
        action('apply-column');
    };
    const ranking=()=>rows().map(tr=>[tr.cells[2].textContent,tr.cells[0].firstChild.textContent]);
    field('distance-enabled').click();
    set('search','ta');action('search');
    const searched=ranking();
    assert.deepEqual(searched,[['Beta','1'],['Delta','2']]);
    action('clear-search');
    filter('name','text','ta');
    assert.deepEqual(ranking(),searched);
    panel.querySelector('[data-sort=distance]').click();
    panel.querySelector('[data-sort=distance]').click();
    assert.deepEqual(ranking(),[...searched].reverse());
    filter('rank','min','2');
    assert.deepEqual(ranking(),[['Delta','2']]);
    set('distance',5);assert.deepEqual(ranking(),[]);
    set('distance',10);assert.deepEqual(ranking(),[['Delta','2']]);
    assert.equal(rows()[0].querySelector('[data-role=total-change]').textContent.trim(),'+5');
    field('distance-enabled').click();
    assert.deepEqual(ranking(),[['Beta','2'],['Delta','4']]);
    assert.equal(requests(),0);
});

test('legacy map data or a missing current village disables distance without disabling continent filtering',async t=>{
    const {positions,...legacy}=map;
    for(const options of [{index:legacy},{origin:null}]) {
        const {panel,field,set,names,requests}=await openPanel(t,options);
        const select=field('continent'),toggle=field('distance-enabled'),input=field('distance');
        assert.equal(select.disabled,false);
        assert.equal(toggle.disabled,true);
        assert.equal(input.disabled,true);
        toggle.click();
        assert.equal(toggle.checked,false);
        const hints=[...panel.querySelectorAll('[data-role="distance-filter"] span')].filter(el=>!el.hidden).map(el=>el.textContent);
        const feedback=[...hints,toggle.title,input.title].join(' ');
        assert.match(feedback,options.origin===null?/active village coordinates/i:/fresh map|refresh.*map/i);
        assert.deepEqual(names(),records.map(row=>row.name));
        set('continent','45');
        assert.deepEqual(names(),['Beta','Delta']);
        assert.equal(requests(),0);
    }
});

test('committing a radius after a same-page village change uses the new location without waiting for focus',async t=>{
    const {panel,field,set,rows,names,requests}=await openPanel(t);
    const w=panel.ownerDocument.defaultView;
    field('distance-enabled').click();
    w.game_data.village={id:8,x:501,y:501};
    w.history.replaceState({},'',url.replace('village=7','village=8'));
    set('distance',1);
    assert.deepEqual(names(),['Alpha']);
    assert.equal(rows()[0].querySelector('[data-role=distance]').textContent,'0.00');
    assert.match(field('distance').parentNode.textContent,/501\|501/);
    w.game_data.village={id:9,x:506,y:408};
    w.dispatchEvent(new w.PopStateEvent('popstate'));
    assert.deepEqual(names(),['Delta']);
    w.game_data.village=null;
    w.dispatchEvent(new w.Event('focus'));
    assert.equal(field('distance-enabled').checked,false);
    assert.deepEqual(names(),records.map(row=>row.name));
    assert.equal(requests(),0);
});

for(const mode of ['player','sitter'])test('a same-page '+mode+' switch removes all personal ranking markers and disables jump actions',async t=>{
    const {panel:current,requests}=await openPanel(t,{player:{id:2,ally:5}});
    const w=current.ownerDocument.defaultView;
    const go=current.querySelector('[data-action=self]');
    const markers=()=>current.querySelectorAll('[data-role=ranking-table] tr:is(.lit,.lit2)');
    const continents=()=>current.querySelector('[data-field=continent]').textContent;
    assert.ok(markers().length>0);assert.equal(go.disabled,false);
    assert.match(continents(),/\(you\)/);
    if(mode==='player')w.game_data.player={id:3,ally:9};
    else w.history.replaceState({},'',url+'&t=22');
    if(mode==='player')go.click();
    else w.dispatchEvent(new w.Event('focus'));
    assert.equal(go.disabled,true);
    assert.equal(markers().length,0);
    assert.doesNotMatch(continents(),/\(you\)/);
    assert.doesNotMatch(w.document.activeElement.getAttribute('aria-label')||'',/Your player/);
    const view=current.querySelector('[data-field=view]');
    view.value='tribes';view.dispatchEvent(new w.Event('change'));
    assert.equal(go.disabled,true);
    assert.equal(markers().length,0);
    assert.equal(requests(),0);
});

test('changing a village without navigation updates an idle distance table on the local clock',async t=>{
    const {panel,field,names,requests}=await openPanel(t);
    const w=panel.ownerDocument.defaultView;
    const schedule=w.setTimeout.bind(w);
    let check;
    t.mock.method(w,'setTimeout',(fn,delay,...args)=>{
        if(delay===1000)check=fn;
        return schedule(fn,delay,...args);
    });
    field('distance-enabled').click();
    assert.deepEqual(names(),['Beta','Gamma','Delta']);
    w.game_data.village={id:8,x:501,y:501};
    assert.equal(typeof check,'function');
    check();
    assert.deepEqual(names(),['Alpha']);
    assert.equal(requests(),0);
});

test('profile links follow the current village, then drop the old sitter context',async t=>{
    const {window:w}=new JSDOM('<div id="content_value"><table id="in_a_day_ranking_table"></table></div>',{url:url+'&t=123'});
    t.after(()=>w.close());
    w.game_data={player:{id:1,ally:5},village};
    w.indexedDB=new (require('fake-indexeddb').IDBFactory)();
    const cache=require('../scripts/combined-records.js').createRankingCache(w);
    await cache.write(w.location.href,records,map.loadedAt,{complete:true});
    mount(w,cache);
    for(let i=0;i<100&&!w.document.querySelector('[data-role=ranking-table]');i++)await new Promise(r=>setTimeout(r,5));
    const panel=w.document.querySelector('#sg-combined-records');
    const links=()=>[...panel.querySelectorAll('tbody a[href]')].map(a=>new URL(a.href));
    assert.ok(links().length>2);
    assert.ok(links().every(u=>u.searchParams.get('village')==='7'&&u.searchParams.get('t')==='123'));
    w.game_data.village={id:8,x:501,y:501};
    w.history.replaceState({},'',url.replace('village=7','village=8')+'&t=123');
    w.dispatchEvent(new w.PopStateEvent('popstate'));
    const updated=links();
    assert.ok(updated.some(u=>u.searchParams.get('screen')==='info_ally'));
    assert.ok(updated.some(u=>u.searchParams.get('screen')==='info_player'));
    assert.ok(updated.every(u=>u.searchParams.get('village')==='8'&&u.searchParams.get('t')==='123'));
    // No popstate is sent by replaceState. Check context again at activation.
    w.history.replaceState({},'',url.replace('village=7','village=8'));
    const link=panel.querySelector('[data-role=ranking-table] tbody a');
    let prevented;
    link.addEventListener('click',event=>{prevented=event.defaultPrevented;event.preventDefault();});
    link.click();
    assert.equal(prevented,true);
    assert.equal(links().length,0);
    assert.match(panel.querySelector('[data-role=ranking-table]').textContent,/Alpha/);
});

test('same player changing tribes updates the highlight and jump even after leaving a tribe',async t=>{
    const {panel,set}=await openPanel(t,{player:{id:2,ally:5}});
    const w=panel.ownerDocument.defaultView;
    set('view','tribes');
    const jump=panel.querySelector('[data-action=self]');
    const marked=()=>panel.querySelector('tr[aria-label="Your tribe"]');
    assert.equal(marked().cells[1].textContent,'Tribe 5');
    w.game_data.player={id:2,ally:9};
    // The shortcut can be the first interaction after a membership change.
    jump.click();
    assert.equal(marked().cells[1].textContent,'Tribe 9');
    assert.equal(w.document.activeElement,marked());
    w.game_data.player.ally=0;
    w.dispatchEvent(new w.Event('focus'));
    assert.equal(marked(),null);
    assert.equal(jump.disabled,true);
});

test('changing villages with distance off preserves the page and the next click',async t=>{
    const {window:w}=new JSDOM('<div id="content_value"></div>',{url});
    t.after(()=>w.close());
    w.game_data={player:{id:1},village};
    const rows=Array.from({length:64},(_,i)=>({...records[0],id:String(i+1),rank:i+1,name:'P'+(i+1)}));
    mount(w,{read:async()=>({rows,loadedAt:map.loadedAt})});
    await new Promise(resolve=>setImmediate(resolve));
    const next=()=>w.document.querySelector('[data-action=next]').click();
    const page=()=>w.document.querySelector('[data-field=page-number]').value;
    next();assert.equal(page(),'2');
    w.game_data.village={id:8,x:501,y:501};
    w.dispatchEvent(new w.Event('focus'));
    assert.equal(page(),'2');
    w.game_data.village={id:9,x:512,y:515};
    next();assert.equal(page(),'3');
    const link=w.document.querySelector('[data-role=ranking-table] tbody a');
    assert.equal(link.textContent,'P51');
    assert.equal(new URL(link.href).searchParams.get('village'),'9');
});

test('profile village survives an unrelated hash edit and reopening with an old page URL',async t=>{
    const {window:w}=new JSDOM('<div id="content_value"><table id="in_a_day_ranking_table"></table></div>',{url});
    t.after(()=>w.close());
    w.game_data={player:{id:1,ally:5},village};
    const open=async()=>{
        mount(w,{read:async()=>({rows:records,loadedAt:map.loadedAt})});
        await new Promise(resolve=>setImmediate(resolve));
        return w.document.getElementById('sg-combined-records');
    };
    let p=await open();
    const villages=()=>new Set([...p.querySelectorAll('tbody a[href]')].map(a=>new URL(a.href).searchParams.get('village')));
    assert.ok(p.querySelector('[data-role=personal-today] a'));
    assert.deepEqual(villages(),new Set(['7']));
    w.game_data.village={id:8,x:501,y:501};
    w.dispatchEvent(new w.Event('focus'));
    assert.deepEqual(villages(),new Set(['8']));
    w.history.replaceState({},'',url+'#results');
    w.dispatchEvent(new w.HashChangeEvent('hashchange'));
    assert.deepEqual(villages(),new Set(['8']));
    p.querySelector('[data-action=close]').click();
    p=await open();
    assert.deepEqual(villages(),new Set(['8']));
    delete w.game_data.village;
    w.history.replaceState({},'',url.replace('village=7','village=9'));
    w.dispatchEvent(new w.PopStateEvent('popstate'));
    assert.deepEqual(villages(),new Set(['9']));
});
