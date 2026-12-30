'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const development=require('../scripts/combined-records.js');
const library=require('../scripts/library/combined-records.js');
const hour=3600000,day=24*hour,full=Date.UTC(2026,11,15,12),quick=full+6*hour;
const row={id:'1',name:'Player',rank:4,points:100,oda:20,odd:0,ods:null,odTotal:35,
    total:1000,loot:900,scavenge:100,villages:30};
const sample=(at,values={})=>({...row,loadedAt:at,fullLoadedAt:at,full:true,valid:true,comparableStats:true,...values});
const score=(at,values)=>sample(at,{full:false,fullLoadedAt:full-2*day,...values});
function setup(t,source,samples,meta={},current=row,selection){
    const {window:w}=new JSDOM('<div id="sg-combined-records"><div data-role="player-history-body"></div></div>');
    t.after(()=>w.close());
    w.fetch=()=>assert.fail('history controls must stay local');
    const body=w.document.querySelector('[data-role=player-history-body]');
    const model={loadedAt:full,statsLoadedAt:quick,saved:true,includeVillages:true,fullRows:[row],...meta};
    source.renderPlayerHistory(w,body,{row:current,model,samples,selection});
    const find=selector=>body.querySelector(selector);
    const role=name=>find('[data-role="'+name+'"]');
    const value=(metric,days)=>find('tr[data-metric="'+metric+'"] td[data-days="'+days+'"]')?.textContent.trim();
    const choose=(key,value)=>{
        const input=find('select[data-field="history-'+key+'"]');
        input.value=value;
        input.dispatchEvent(new w.Event('change'));
    };
    return {w,body,find,role,value,choose};
}

for(const [name,source] of [['development',development],['Library',library]]){
    test(name+' shows the change from the previous connected point while inspecting a graph',t=>{
        const samples=[
            sample(full-2*day,{points:10,rank:7}),
            sample(full-10*hour,{points:50,rank:5}),
            score(full-9*hour,{points:70}),score(full-8*hour,{points:65}),
            score(full-7*hour,{points:65}),score(full-6*hour,{points:null}),
            sample(full-5*hour,{points:80,rank:2}),sample(full,{points:90,rank:4})
        ];
        const {w,role,choose}=setup(t,source,samples);
        const chart=()=>role('history-chart');
        const press=key=>chart().dispatchEvent(new w.KeyboardEvent('keydown',{key}));
        const inspect=(index,type='pointermove')=>chart().querySelectorAll('circle[data-at]')[index]
            .dispatchEvent(new w.MouseEvent(type,{bubbles:true}));
        const check=(amount,change='')=>{
            const reading=role('history-reading');
            assert.equal(reading.querySelector('strong').textContent,amount);
            const step=reading.querySelector('[data-role=history-step]')?.textContent.trim()||'';
            if(!change){assert.equal(step,'');return;}
            for(const text of [step,chart().getAttribute('aria-valuetext')]){
                assert.ok(change==='0'?/\b0\b/.test(text):text.includes(change),'expected '+change+' in "'+text+'"');
            }
        };
        press('Home');check('50');
        inspect(1);check('70','+20');
        press('ArrowRight');check('65','-5');
        inspect(3,'click');check('65','0');
        inspect(4);check('80'); // A missing score breaks the line.
        press('End');check('100','+10');
        choose('metric','rank');
        // Quick snapshots do not interrupt two consecutive Full rank readings.
        inspect(1);check('2','↑3');
        press('ArrowRight');check('4','↓2');
        press('Home');check('5');
    });

    test(name+' uses independent dates, roster-wide baselines, signed changes and world rank',t=>{
        const prior=full-day-2*hour,stats=quick-day;
        const samples=[
            sample(full-31*day,{total:800}),
            sample(full-8*day-1,{total:90}),
            sample(prior,{rank:7,total:950,villages:18,oda:7}),
            sample(full-day,{valid:false,total:0}),
            score(stats-hour,{points:50,oda:3}),
            score(stats,{points:120,oda:null,odd:8,odTotal:0}),
            score(stats+1,{points:10}),
            sample(full,{points:75}),
            score(quick,{points:100,fullLoadedAt:full})
        ].map(Object.freeze);
        const {value,find,role}=setup(t,source,Object.freeze(samples));
        assert.equal(value('points',1),'-20');
        assert.equal(value('odd',1),'-8');
        assert.equal(value('oda',1),'—','do not borrow a missing field from a different baseline');
        assert.equal(value('ods',1),'—');
        assert.equal(value('odTotal',1),'+35');
        assert.equal(value('total',1),'+50');
        assert.equal(value('villages',1),'+12');
        assert.equal(value('rank',1),'↑3');
        assert.equal(value('total',7),'—','1 ms too old');
        assert.equal(value('total',30),'+200','inclusive day of tolerance');
        const dates=role('history-baseline');
        find('thead [data-days="1"] button').click();
        assert.ok(dates.textContent.includes(new Date(prior).toLocaleString()));
        assert.ok(dates.textContent.includes(new Date(stats).toLocaleString()));
        find('thead [data-days="7"] button').focus();
        assert.doesNotMatch(dates.textContent,/\d{4}/);
    });
}

test('saved choices tolerate absent metrics and missing scores without losing the selection',t=>{
    const selection={metric:'villages',range:'7'};
    const off=setup(t,development,[],{includeVillages:false},row,selection);
    assert.equal(off.find('[data-field=history-metric]').value,'points');
    assert.equal(off.role('history-baseline').querySelector('strong').textContent,'7d');
    const on=setup(t,development,[],{},row,selection);
    assert.equal(on.find('[data-field=history-metric]').value,'villages');
    on.choose('metric','ods');
    const missing=setup(t,development,[],{},row,selection);
    assert.equal(missing.find('[data-field=history-metric]').value,'ods');
    assert.equal(missing.role('history-chart'),null);
    assert.match(missing.body.textContent,/No ODS readings/);
});

test('invalid and non-comparable statistics cannot displace readable earlier scores',t=>{
    const {value,find}=setup(t,development,[
        sample(quick-day-2*hour,{points:100}),
        score(quick-day-hour,{comparableStats:false,points:10}),
        score(quick-day,{valid:false,points:0})
    ],{includeVillages:false});
    assert.equal(value('points',1),'0');
    assert.equal(find('tr[data-metric=villages]'),null);
    assert.equal(find('option[value=villages]'),null);
});

test('the chart uses real timestamps, keeps gaps, and supports pointer, keyboard and metric changes',t=>{
    const samples=[
        sample(quick-2*day,{points:5}),sample(quick-day,{points:0,rank:9}),
        score(quick-22*hour,{points:20}),score(quick-20*hour,{points:null}),
        sample(full,{points:90}),score(quick,{points:100,fullLoadedAt:full})
    ];
    const {w,find,role,choose}=setup(t,development,samples);
    assert.equal(find('select[data-field=history-metric]').value,'points');
    assert.equal(find('select[data-field=history-range]').value,'1','open on the last 24 hours');
    const svg=role('history-chart');
    const dots=[...svg.querySelectorAll('circle[data-at]')];
    assert.equal(dots.length,4,'current Quick is not duplicated and the older reading is out of range');
    const [left,second,,right]=dots.map(dot=>Number(dot.getAttribute('cx')));
    assert.ok(Math.abs((second-left)/(right-left)-2/24)<0.001);
    assert.equal((svg.querySelector('path').getAttribute('d').match(/M/g)||[]).length,2);
    const reading=role('history-reading');
    assert.ok(reading.textContent.includes(new Date(quick).toLocaleString()));
    svg.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Home'}));
    assert.ok(reading.textContent.includes(new Date(quick-day).toLocaleString()));
    assert.match(svg.getAttribute('aria-valuetext'),/\b0\b/);
    svg.dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowRight'}));
    assert.ok(reading.textContent.includes(new Date(quick-22*hour).toLocaleString()));
    dots[2].dispatchEvent(new w.MouseEvent('click',{bubbles:true}));
    assert.ok(reading.textContent.includes(new Date(full).toLocaleString()));
    choose('metric','rank');
    const ranks=[...role('history-chart').querySelectorAll('circle[data-at]')];
    assert.equal(ranks.length,2,'Quick updates must not create ranking observations');
    assert.ok(Number(ranks[1].getAttribute('cy'))<Number(ranks[0].getAttribute('cy')));
    choose('range','7');
    assert.equal(role('history-chart').querySelectorAll('circle[data-at]').length,3);
});

test('no prior samples, absent values and unsaved readings do not fabricate history',t=>{
    const {body,role,choose,value}=setup(t,development,[],{saved:false,statsLoadedAt:full});
    assert.match(role('history-reading').textContent,/not saved|unsaved/i);
    const first=role('history-chart');
    assert.equal(first.querySelectorAll('circle').length,1);
    assert.equal(first.querySelector('circle').dataset.at,String(full));
    assert.equal(first.querySelector('path, line'),null,'no trend or vertical guide before the next observation');
    assert.match(first.textContent,/starting point/i);
    assert.match(first.getAttribute('aria-label'),/100/);
    assert.ok(role('history-reading').textContent.includes(new Date(full).toLocaleString()));
    assert.match(body.textContent,/one reading/i);
    assert.equal(value('points',1),'—');
    choose('metric','ods');
    assert.match(body.textContent,/no .*readings/i);
    assert.equal(role('history-chart'),null,'a missing metric cannot manufacture a starting point');
    assert.doesNotMatch(body.textContent,/NaN|undefined|invalid date/i);
});

test('a short history starts with the first real score and keeps the original timestamps',t=>{
    const {role,choose}=setup(t,library,[
        sample(quick-2*day,{points:70}),score(quick-3*hour,{points:null}),
        score(quick-2*hour,{points:80}),score(quick-hour,{points:90})
    ]);
    const graph=role('history-chart'),dots=[...graph.querySelectorAll('circle[data-at]')];
    assert.deepEqual(dots.map(dot=>Number(dot.dataset.at)),[quick-2*hour,quick-hour,quick]);
    const [start,middle,end]=dots.map(dot=>Number(dot.getAttribute('cx')));
    assert.ok(start<100&&end>300,'plot starts at the first observed score');
    assert.equal(middle,(start+end)/2);
    choose('range','30');
    assert.equal(role('history-chart').querySelectorAll('circle[data-at]').length,4);
    choose('range','1');choose('metric','total');
    assert.equal(role('history-chart').querySelectorAll('circle').length,1);
    assert.match(role('history-chart').textContent,/only reading/i);
});
