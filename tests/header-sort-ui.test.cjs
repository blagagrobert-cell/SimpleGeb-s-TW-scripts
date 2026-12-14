'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {mount}=require('../scripts/combined-records.js');

const url='https://world.invalid/game.php?village=7&screen=ranking&mode=in_a_day';
const ember={id:'5',name:'Ember',href:url},raven={id:'6',name:'Raven',href:url};
function player(rank,name,tribe,loot,scavenge,points,villages,oda,odd,ods,odTotal) {
    return {rank,id:String(rank),name,href:url,tribe,total:loot+scavenge,loot,scavenge,points,villages,oda,odd,ods,odTotal,
        lootDate:'today',scavengeDate:'today',villagesDate:'today'};
}
const players=[
    player(1,'Zeta',ember,150,50,null,9,100,5,3,108),
    player(2,'Alpha',raven,30,120,0,100,1,7,8,16),
    player(3,'Gamma',raven,32,8,12,0,7,3,0,10),
    player(4,'Beta',null,3,7,9,4,9,8,7,111)
];
const map={
    loadedAt:1700000000000,continents:['55'],
    players:{1:['55'],2:['55'],3:['55'],4:['55']},
    positions:{1:[507500],2:[510500],3:[500500],4:[503504]}
};

async function setup(t,records=players) {
    const {window}=new JSDOM('<div id="content_value"></div>',{url});
    window.game_data={player:{id:1,ally:5},village:{id:7,x:500,y:500}};
    let requests=0;
    const unexpected=()=>{requests++;throw Error('Unexpected request or cache write');};
    t.after(()=>{window.close();assert.equal(requests,0,'sorting and navigation must stay local');});
    window.fetch=unexpected;
    const cache={read:async()=>({rows:records,loadedAt:map.loadedAt}),write:unexpected};
    mount(window,cache,unexpected,unexpected,null,{cache:{read:async()=>map,write:unexpected},loader:unexpected});
    await new Promise(resolve=>setImmediate(resolve));
    const panel=window.document.querySelector('#sg-combined-records');
    const field=key=>panel.querySelector('[data-field="'+key+'"]');
    const table=()=>panel.querySelector('[data-role="ranking-table"]');
    const rows=()=>[...table().querySelectorAll('tbody tr')];
    const names=()=>rows().map(tr=>tr.cells[field('view').value==='tribes'?1:2].textContent);
    const ranks=()=>rows().map(tr=>Number(tr.cells[0].textContent));
    const header=key=>table().querySelector('th button[data-sort="'+key+'"]');
    const current=(key,direction)=>{
        assert.equal(table().querySelectorAll('th[aria-sort]').length,1);
        assert.equal(header(key).closest('th').getAttribute('aria-sort'),direction,key);
    };
    const sort=(key,direction)=>{
        assert.ok(header(key),'sortable header for '+key);
        header(key).click();
        current(key,direction);
    };
    const view=value=>{
        field('view').value=value;
        field('view').dispatchEvent(new window.Event('change'));
    };
    const search=value=>{
        field('search').value=value;
        panel.querySelector('[data-role="search-form"]').dispatchEvent(new window.Event('submit',{cancelable:true}));
    };
    return {panel,window,field,sort,current,names,ranks,view,search,action:key=>panel.querySelector('[data-action="'+key+'"]')};
}

test('numeric headers sort actual scores both ways, keep unknown points last and preserve player ranks',async t=>{
    const {sort,current,ranks,names}=await setup(t);
    current('rank','ascending');
    assert.deepEqual(ranks(),[1,2,3,4]);
    sort('points','descending');
    assert.deepEqual(names(),['Gamma','Beta','Alpha','Zeta']);
    assert.deepEqual(ranks(),[3,4,2,1]);
    sort('points','ascending');
    assert.deepEqual(ranks(),[2,4,3,1]);
    const descending={
        total:[1,2,3,4],loot:[1,3,2,4],villages:[2,1,4,3],scavenge:[2,1,3,4],
        oda:[1,4,3,2],odd:[4,2,1,3],ods:[2,4,1,3],odTotal:[4,1,2,3]
    };
    for(const [field,order] of Object.entries(descending)) {
        sort(field,'descending');
        assert.deepEqual(ranks(),order,field);
        sort(field,'ascending');
        assert.deepEqual(ranks(),order.toReversed(),field);
    }
    sort('rank','ascending');
    assert.deepEqual(ranks(),[1,2,3,4]);
    sort('rank','descending');
    assert.deepEqual(ranks(),[4,3,2,1]);
});

test('player and tribe views keep independent sort orders and put absent tribe names last',async t=>{
    const {sort,current,names,ranks,view}=await setup(t);
    sort('tribe','ascending');
    assert.equal(names()[0],'Zeta');
    assert.equal(names().at(-1),'Beta');
    sort('tribe','descending');
    assert.equal(names().at(-2),'Zeta');
    assert.equal(names().at(-1),'Beta');
    sort('name','ascending');
    assert.deepEqual(names(),['Alpha','Beta','Gamma','Zeta']);
    view('tribes');
    current('rank','ascending');
    assert.deepEqual(names(),['Ember','Raven']);
    sort('name','ascending');
    sort('name','descending');
    assert.deepEqual(names(),['Raven','Ember']);
    sort('members','descending');
    assert.deepEqual(ranks(),[2,1]);
    view('players');
    current('name','ascending');
    assert.deepEqual(ranks(),[2,4,3,1]);
    view('tribes');
    current('members','descending');
    assert.deepEqual(names(),['Raven','Ember']);
    sort('rank','ascending');
    assert.deepEqual(names(),['Ember','Raven']);
});

test('sorting covers every filtered page, returns to page one and keeps self navigation in sorted order',async t=>{
    const records=Array.from({length:29},(_,i)=>{
        const rank=i+1;
        return player(rank,rank===28?'Outside':'Marked '+rank,rank===29?raven:ember,100-rank,0,rank*10,1);
    });
    const {field,sort,ranks,search,action}=await setup(t,records);
    search('Marked');
    field('tribe-only').click();
    action('next').click();
    assert.deepEqual(ranks(),[26,27]);
    sort('points','descending');
    assert.equal(field('page-number').value,'1');
    assert.equal(field('search').value,'Marked');
    assert.equal(field('tribe-only').checked,true);
    assert.deepEqual(ranks(),Array.from({length:25},(_,i)=>27-i));
    const currentTable=field('view').ownerDocument.querySelector('[data-role=ranking-table]');
    const header=currentTable.tHead,first=currentTable.tBodies[0].rows[0];
    action('self').click();
    assert.equal(field('page-number').value,'2');
    assert.deepEqual(ranks(),[2,1]);
    assert.ok(currentTable.isConnected);
    assert.equal(currentTable.tHead,header);
    action('previous').click();
    assert.equal(currentTable.tBodies[0].rows[0],first);
    action('next').click();
    assert.deepEqual(ranks(),[2,1]);
    sort('rank','ascending');
    assert.equal(field('page-number').value,'1');
    assert.deepEqual(ranks(),Array.from({length:25},(_,i)=>i+1));
});

test('distance mode resets sorting on entry and exit, preserving nearest-village ranks while sorted',async t=>{
    const {field,sort,current,names,ranks}=await setup(t);
    sort('name','ascending');
    field('distance-enabled').click();
    current('rank','ascending');
    const nearest=['Gamma','Beta','Zeta','Alpha'];
    assert.deepEqual(names(),nearest);
    sort('total','descending');
    assert.deepEqual(ranks(),[3,4,1,2]);
    sort('distance','ascending');
    assert.deepEqual(names(),nearest);
    sort('distance','descending');
    assert.deepEqual(names(),nearest.toReversed());
    assert.deepEqual(ranks(),[4,3,2,1]);
    sort('rank','ascending');
    assert.deepEqual(names(),nearest);
    sort('name','ascending');
    field('distance-enabled').click();
    current('rank','ascending');
    assert.deepEqual(names(),['Zeta','Alpha','Gamma','Beta']);
    assert.deepEqual(ranks(),[1,2,3,4]);
});

test('column filters combine inclusive bounds and text with reversible sorting and view changes',async t=>{
    const {panel,names,sort,view,action}=await setup(t);
    const filter=(key,values)=>{
        panel.querySelector('[data-filter="'+key+'"]').click();
        const dialog=panel.querySelector('[role="dialog"]');
        for(const [name,value] of Object.entries(values))dialog.elements[name].value=value;
        action('apply-column').click();
    };
    filter('points',{min:0,max:12});
    assert.deepEqual(names(),['Alpha','Gamma','Beta']);
    filter('oda',{min:7,max:9});
    assert.deepEqual(names(),['Gamma','Beta']);
    sort('oda','descending');
    assert.deepEqual(names(),['Beta','Gamma']);
    filter('tribe',{text:'RAV'});
    assert.deepEqual(names(),['Gamma']);
    assert.equal(panel.querySelectorAll('th[data-filtered]').length,3);
    view('tribes');
    assert.deepEqual(names(),['Ember','Raven']);
    filter('members',{min:2});
    assert.deepEqual(names(),['Raven']);
    view('players');
    assert.deepEqual(names(),['Gamma']);
    action('clear-search').click();
    assert.equal(names().length,4);
    assert.equal(panel.querySelectorAll('th[data-filtered]').length,0);
});

test('filter errors, clearing one column and Escape preserve rows and horizontal scroll',async t=>{
    const {panel,window,names,action,sort}=await setup(t);
    const scroller=()=>panel.querySelector('[data-role="ranking-scroll"]');
    scroller().scrollLeft=111;
    sort('ods','descending');
    assert.equal(scroller().scrollLeft,111);
    const open=()=>panel.querySelector('[data-filter="ods"]').click();
    open();
    const dialog=panel.querySelector('[role="dialog"]');
    dialog.elements.min.value='9';dialog.elements.max.value='0';
    action('apply-column').click();
    assert.match(dialog.querySelector('[role="alert"]').textContent,/Minimum/);
    dialog.elements.min.value='0';action('apply-column').click();
    assert.deepEqual(names(),['Gamma']);
    assert.equal(scroller().scrollLeft,111);
    open();
    window.document.dispatchEvent(new window.KeyboardEvent('keydown',{key:'Escape'}));
    assert.equal(panel.querySelector('[role="dialog"]'),null);
    assert.deepEqual(names(),['Gamma']);
    open();action('clear-column').click();
    assert.equal(names().length,4);
    assert.equal(scroller().scrollLeft,111);
});
