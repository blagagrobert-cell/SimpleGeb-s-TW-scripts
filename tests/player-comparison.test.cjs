'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const dev=require('../scripts/combined-records.js');
const library=require('../scripts/library/combined-records.js');
const hour=3600000,day=24*hour,quick=Date.UTC(2026,11,15,12),full=quick-6*hour;
const rows=[
    {id:'1',name:'First',points:60,oda:0,rank:3,loot:10,villages:4},
    {id:'2',name:'Second',points:40,oda:null,rank:5,loot:12,villages:2}
];
const sample=(at,points,rank)=>({loadedAt:at,points,rank,full:rank!==undefined,valid:true});
function show(t,source,histories=new Map(),selection={},players=rows,meta={}){
    const {window:w}=new JSDOM('<div id="sg-combined-records"><div data-role="player-comparison-body"></div></div>');
    t.after(()=>w.close());
    w.fetch=()=>assert.fail('comparison must stay local');
    const body=w.document.querySelector('[data-role=player-comparison-body]');
    const model={loadedAt:full,statsLoadedAt:quick,saved:true,includeVillages:true,...meta};
    source.renderPlayerComparison(w,body,{rows:players,model,histories,selection});
    const chart=()=>body.querySelector('[data-role=comparison-chart]');
    const values=id=>[...body.querySelectorAll('tr[data-player="'+id+'"] td')].map(cell=>cell.textContent);
    const field=key=>body.querySelector('select[data-field=comparison-'+key+']');
    const choose=(key,value)=>{
        field(key).value=value;
        field(key).dispatchEvent(new w.Event('change'));
    };
    return {w,body,chart,field,choose,values};
}

for(const [name,source] of [['development',dev],['Library',library]]){
    test(name+' compares players on shared axes with real times, gaps and an interactive reading',t=>{
        const start=quick-day;
        const histories=new Map([
            ['1',[sample(start-1,99,10),sample(start,0,8),sample(start+2*hour,40),
                {...sample(start+3*hour,10),valid:false},sample(full,50,12),sample(quick,30)]],
            ['2',[sample(start,50,2),sample(start+2*hour,null),sample(start+3*hour,35),sample(full,30,1)]]
        ]);
        const selection={};
        const {chart,body,values,w,choose,field}=show(t,source,histories,selection);
        assert.equal(field('metric').value,'points');
        assert.equal(field('range').value,'1');
        const svg=chart(),dots=id=>[...chart().querySelectorAll('g[data-player="'+id+'"] circle[data-at]')];
        const [a,b]=svg.querySelectorAll('path');
        assert.notEqual(a.getAttribute('stroke'),b.getAttribute('stroke'));
        for(const path of [a,b])assert.equal(path.getAttribute('d').match(/M/g).length,2);
        assert.deepEqual(dots(1).map(dot=>+dot.dataset.at),[start,start+2*hour,full,quick]);
        const [left,next,,right]=dots(1).map(dot=>+dot.getAttribute('cx'));
        assert.ok(Math.abs((next-left)/(right-left)-2/24)<0.001);
        assert.equal(dots(1)[1].getAttribute('cy'),dots(2).at(-1).getAttribute('cy'));
        assert.deepEqual(values(1),['0','60','+60']);
        assert.deepEqual(values(2),['50','40','-10']);
        const highlight=body.querySelector('tr[data-player="1"] button');
        highlight.click();
        assert.equal(highlight.getAttribute('aria-pressed'),'true');
        assert.equal(svg.lastElementChild.dataset.player,'1');
        highlight.click();
        assert.equal(highlight.getAttribute('aria-pressed'),'false');
        svg.dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowRight'}));
        assert.deepEqual(values(2),['—','40','—']);
        assert.ok(svg.getAttribute('aria-valuetext').includes(new Date(start+2*hour).toLocaleString()));
        dots(2)[2].dispatchEvent(new w.MouseEvent('click',{bubbles:true}));
        assert.deepEqual(values(1),['50','60','+10']);
        choose('metric','rank');
        assert.deepEqual(dots(1).map(dot=>+dot.dataset.at),[start-1,start,full]);
        assert.ok(+dots(1).at(-1).getAttribute('cy')<+dots(2).at(-1).getAttribute('cy'));
        assert.deepEqual(values(1),['10','3','↑7']);
        assert.deepEqual(values(2),['—','5','—']);
        choose('range','7');
        assert.deepEqual(selection,{metric:'rank',range:'7'});
        assert.ok(body.textContent.includes(new Date(full).toLocaleString()));
    });
}

test('one snapshot, ties, long names and missing data never invent a trend or a score',t=>{
    const players=Array.from({length:5},(_,i)=>({...rows[0],id:String(i+1),name:'<b>'+i+'x'.repeat(60)}));
    const selection={metric:'villages',range:'30'};
    const {body,chart,choose,field}=show(t,dev,new Map(),selection,players,{includeVillages:false,saved:false});
    assert.equal(field('metric').value,'points');
    assert.equal(field('range').value,'30');
    assert.equal(selection.metric,'villages');
    assert.equal(body.querySelector('b,option[value=villages]'),null);
    assert.ok(body.textContent.includes(players[4].name));
    assert.match(body.textContent,/unsaved/i);
    assert.equal(chart().querySelector('path'),null);
    assert.equal(new Set([...chart().querySelectorAll('circle[data-at]')].map(dot=>dot.getAttribute('cx'))).size,5);
    choose('metric','ods');
    assert.equal(chart(),null);
    assert.match(body.textContent,/No ODS readings/);
    choose('metric','oda');
    assert.equal(body.querySelector('tr[data-player="1"] td').textContent,'0');
    assert.doesNotMatch(body.textContent,/NaN|undefined|invalid date/i);
});
