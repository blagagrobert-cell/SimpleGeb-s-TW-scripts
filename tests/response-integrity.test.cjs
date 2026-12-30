'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const api=require('../scripts/combined-records.js');
const url='https://synthetic-world.invalid/game.php?screen=ranking&mode=in_a_day&type=scavenge';
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function page(type,score='1<span class="grey">.</span>234'){
    return `<select><option selected value="${type}"></option></select><p>My score: <b>${score}</b></p>
        <table id="in_a_day_ranking_table"><tr>${'<th>x</th>'.repeat(5)}</tr>
        <tr><td>1</td><td><a href="?screen=info_player&id=1">Player</a></td><td></td>
        <td>${score}</td><td>yesterday</td></tr></table><table><tr><td></td></tr></table>
        <span id="serverDate">14/12/2026</span><span id="serverTime">12:00:00</span>`;
}

test('integer records require consistent grouping and cannot merge separate lines',t=>{
    const {window}=new JSDOM();
    t.after(()=>window.close());
    const parse=html=>new window.DOMParser().parseFromString(html,'text/html');
    for(const separator of ['.',',',' ','\u00a0','\u2009','\u202f']){
        assert.equal(api.parseScore(['1','234','567'].join(separator)),1234567);
    }
    const native=parse(page('scavenge'));
    assert.equal(api.parsePage(native,url,'scavenge').rows[0].score,1234);
    assert.equal(api.parsePersonalToday(native,'scavenge').value,1234);
    for(const score of ['1,234.567','1.234 567','12\n345','12\t345','12<br>99']){
        const doc=parse(page('scavenge',score));
        assert.throws(()=>api.parsePage(doc,url,'scavenge'),/score|number/i);
        assert.throws(()=>api.parsePersonalToday(doc,'scavenge'),/score|number/i);
    }
});

test('a blank Content-Range also invalidates a score export',async()=>{
    const target=new URL('/map/kill_att.txt',url).href;
    await assert.rejects(api.loadDefeated({url:target,field:'oda',fetch:async()=>({
        url:target,ok:true,status:200,headers:new Headers({'Content-Range':''}),text:async()=>'1,7,999'
    })}),/invalid map export/i);
});

// Leave a single job in the Today reader to exercise the same error path
// without other requests obscuring its deadline or cancellation signal.
function options(loader){
    const initialValues=new Map(['loot_res','loot_vil'].map(type=>[type,{type,value:1,date:'2026-12-14',time:'12:00:00'}]));
    return {url,concurrency:1,delay:100,initialValues:loader==='loadPersonalToday'?initialValues:undefined};
}
for(const loader of ['loadRankings','loadPersonalToday']){
    for(const [status,cancel] of [[206,false],[429,false],[503,true],[206,true]]){
        test(loader+' bounds stalled '+status+' cleanup by '+(cancel?'caller cancellation':'the original deadline'),async t=>{
            t.mock.timers.enable({apis:['setTimeout']});
            const controller=new AbortController();
            let attempts=0,cancels=0,release,reason;
            const stalled=new Promise(resolve=>{release=resolve;});
            const job=api[loader]({...options(loader),signal:controller.signal,fetch:async()=>{
                attempts++;
                await new Promise(resolve=>setTimeout(resolve,12000));
                return new Response(new ReadableStream({cancel(){cancels++;return stalled;}}),{status});
            }}).catch(error=>{reason=error;});
            try{
                await tick();
                t.mock.timers.tick(12000);await tick();
                assert.equal(cancels,1);
                t.mock.timers.tick(7999);await tick();
                assert.equal(reason,undefined);
                if(cancel)controller.abort();
                else t.mock.timers.tick(1);
                await tick();
                assert.ok(reason,'cleanup must not leave the reader pending');
                if(status===206)assert.match(reason.message,/incomplete|partial/i);
                else if(cancel)assert.match(reason.message,/cancel/i);
                else assert.equal(reason.httpStatus,status);
                assert.equal(attempts,1);
            }finally{
                controller.abort();release();await job;
            }
        });
    }

    test(loader+' keeps the request slot until normal cleanup and respects Retry-After',async t=>{
        const {window}=new JSDOM();
        t.after(()=>window.close());
        const starts=[];
        let now=0,active=0,peak=0,release;
        const loading=api[loader]({...options(loader),clock:()=>now,wait:ms=>{now+=ms;},
            parseHTML:html=>new window.DOMParser().parseFromString(html,'text/html'),
            fetch:async target=>{
                starts.push(now);peak=Math.max(peak,++active);
                if(starts.length===1)return {ok:false,status:429,headers:new Headers({'Retry-After':'2'}),
                    body:{cancel:()=>new Promise(resolve=>{release=()=>{active--;resolve();};})}};
                return {ok:true,status:200,url:target,text:async()=>{active--;return page(new URL(target).searchParams.get('type'));}};
            }});
        await tick();
        assert.deepEqual(starts,[0]);
        release();
        await loading;
        assert.equal(peak,1);
        assert.equal(active,0);
        assert.equal(starts[1],2000);
        assert.ok(starts.slice(1).every((time,index)=>time-starts[index]>=100));
    });
}
