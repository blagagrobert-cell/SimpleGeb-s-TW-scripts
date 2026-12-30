'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {IDBFactory,IDBDatabase}=require('fake-indexeddb');
const development=require('../scripts/combined-records.js');
const library=require('../scripts/library/combined-records.js');
const base='https://synthetic-world.invalid/game.php?village=7&screen=ranking&mode=in_a_day&t=private-token';
const key='sg-combined-records:last-refresh:v1';
const hour=3600000,stamp=Date.UTC(2026,11,14,15),old=stamp-48*hour;
const saved={id:'1',name:'PrivateName',scavenge:10,loot:10,total:20,villages:1,points:30,
    lootDate:'yesterday',scavengeDate:'yesterday',villagesDate:'yesterday'};
const privateText=/PrivateName|private-token|private-debug|https?:|game\.php|village=|synthetic-world/i;
const role=(p,name)=>p.querySelector('[data-role="'+name+'"]');
const action=(p,name)=>p.querySelector('[data-action="'+name+'"]');
async function until(check){
    for(let i=0;i<300;i++){
        if(check())return;
        await new Promise(resolve=>setTimeout(resolve,5));
    }
    assert.ok(check(),'panel reached expected local state');
}
function ranking(type){
    return `<select><option selected value="${type}"></option></select><p>My score: <b>10</b></p>
        <table id="in_a_day_ranking_table"><tr>${'<th>Heading</th>'.repeat(5)}</tr>
        <tr><td>1</td><td><a href="?screen=info_player&id=1">PrivateName</a></td><td></td>
        <td>50</td><td>yesterday</td></tr></table><table><tr><td></td></tr></table>
        <span id="serverDate">14/12/2026</span><span id="serverTime">15:00:00</span>`;
}
async function fixture(t,source,options={}){
    let now=stamp;
    t.mock.method(Date,'now',()=>now);
    const {window:w}=new JSDOM('<div id="content_value"></div><span id="serverDate">14/12/2026</span>',{url:base});
    w.indexedDB=new IDBFactory();
    w.game_data={player:{id:1,name:'PrivateName'},village:{x:500,y:500}};
    w.confirm=()=>true;
    t.after(()=>{w.document.querySelector('[data-action=close]')?.click();w.close();});
    const calls=[];
    w.fetch=async(url,{signal})=>{
        const {pathname,searchParams}=new URL(url);
        calls.push(pathname);
        const failure=options.fail?.(pathname,signal,searchParams.get('type'));
        if(typeof failure==='string')return {url,status:200,ok:true,text:async()=>failure};
        if(failure===206)return {url,status:206,ok:true,text:async()=>ranking(searchParams.get('type')).split('</tr>')[0]};
        if(failure)return {url,status:failure,ok:false,headers:new Headers(failure===429?{'Retry-After':'120'}:{})};
        const body=pathname==='/game.php'?ranking(searchParams.get('type')):
            pathname==='/map/player.txt'?'1,PrivateName,0,1,152,1':
            pathname==='/map/village.txt'?'1,Forest,503,504,1,152,1':'1,1,20';
        return {ok:true,status:200,url,text:async()=>body};
    };
    const cache=source.createRankingCache(w),gate=source.createWorldRefreshGate(w);
    await cache.write(base,[saved],options.seedAt??old,{complete:true});
    const open=async()=>{
        w.document.querySelector('[data-action=close]')?.click();
        source.mount(w,cache,undefined,options.todayLoader);
        const panel=w.document.getElementById('sg-combined-records');
        await until(()=>role(panel,'player-points')&&/Refresh (ready|in)/.test(role(panel,'world-refresh').textContent));
        return panel;
    };
    const nextHour=async panel=>{
        now+=hour;
        w.dispatchEvent(new w.Event('focus'));
        await until(()=>!action(panel,'refresh').disabled);
    };
    return {w,cache,gate,calls,open,nextHour};
}
function warning(p,operation){
    const value=role(p,'refresh-warning');
    assert.ok(value&&!value.hidden&&value.style.display!=='none','warning visible without opening Settings');
    assert.equal(value.closest('details'),null);
    assert.match(value.textContent,operation);
    assert.doesNotMatch(value.textContent,privateText);
    return value.textContent;
}
function report(p){
    const info=role(role(p,'settings'),'last-refresh');
    assert.ok(info&&!info.hidden,'Settings contains the last refresh outcome');
    assert.doesNotMatch(info.textContent,privateText);
    return info.textContent;
}

for(const [name,source] of [['development',development],['Library',library]]){
    test(name+' checks connectivity before starting any world collection',async t=>{
        const {w,gate,calls,open}=await fixture(t,source);
        const p=await open();
        let online=false;
        Object.defineProperty(w.navigator,'onLine',{get:()=>online});
        for(const mode of ['refresh','quick-refresh','refresh-continents']){
            await action(p,mode).onclick();
            assert.deepEqual(calls,[]);
            assert.equal((await gate.read()).nextAllowedAt,0);
            assert.equal(w.localStorage.getItem(key),null);
            assert.equal(action(p,mode).disabled,false);
        }
        online=true;
        await action(p,'refresh-continents').onclick();
        assert.deepEqual(calls,['/map/village.txt']);
        assert.equal((await gate.read()).nextAllowedAt,stamp+hour);
    });
    for(const mode of ['refresh','quick-refresh','refresh-continents']){
        test(name+' cancelling '+mode+' during the wait after Today keeps the hourly allowance',async t=>{
            let elapsed=0;
            const {w,gate,calls,open}=await fixture(t,source,{
                todayLoader:options=>source.loadPersonalToday({...options,wait:ms=>{elapsed+=ms;}})
            });
            w.performance.now=()=>elapsed;
            const p=await open();
            await action(p,'refresh-today').onclick();
            assert.deepEqual(calls,Array(3).fill('/game.php'));
            elapsed+=100;
            const timer=w.setTimeout.bind(w);
            let waited=false;
            w.setTimeout=(fn,ms,...args)=>{
                if(ms===200){
                    waited=true;
                    queueMicrotask(()=>action(p,'cancel').click());
                }
                return timer(fn,ms,...args);
            };
            await action(p,mode).onclick();
            assert.equal(waited,true);
            assert.equal(calls.length,3);
            assert.equal((await gate.read()).nextAllowedAt,0);
            assert.equal(w.localStorage.getItem(key),null);
            assert.equal(action(p,mode).disabled,false);
            elapsed+=200;
            await action(p,'refresh-continents').onclick();
            assert.equal(calls.at(-1),'/map/village.txt');
            assert.equal((await gate.read()).nextAllowedAt,stamp+hour);
        });
    }
    test(name+' retains a 429 warning and the saved ranking until a successful Full Refresh',async t=>{
        const options={fail:()=>429};
        const {w,cache,gate,calls,open,nextHour}=await fixture(t,source,options);
        let p=await open();
        await action(p,'refresh').onclick();
        assert.deepEqual(calls,['/game.php']);
        assert.equal((await cache.read(base)).loadedAt,old);
        assert.equal((await gate.read()).nextAllowedAt,stamp+hour);
        p=await open();
        assert.equal(role(p,'player-points').textContent,'30');
        assert.equal(action(p,'refresh').disabled,true);
        assert.deepEqual(calls,['/game.php']);
        assert.match(warning(p,/Full Refresh/i),/429/);
        assert.match(report(p),/Full Refresh/i);
        assert.ok(w.localStorage.getItem(key));
        assert.doesNotMatch(w.localStorage.getItem(key),privateText);
        options.fail=null;
        await nextHour(p);
        await action(p,'refresh').onclick();
        assert.equal((await cache.read(base)).rows[0].points,152);
        assert.equal(role(p,'refresh-warning').hidden,true);
        const count=calls.length;
        p=await open();
        assert.equal(calls.length,count);
        assert.equal(role(p,'refresh-warning').hidden,true);
        assert.match(report(p),/Full Refresh/i);
        assert.match(report(p),/saved/i);
        assert.doesNotMatch(report(p),/429/);
        assert.doesNotMatch(w.localStorage.getItem(key),privateText);
    });
}

for(const [reason,response] of [['login','<form id="login_form"></form>'],['verification','<div id="bot_check"></div>'],['denied',403]]){
    test('Full Refresh stops on '+reason+' during the personal village supplement',async t=>{
        const {cache,gate,calls,open}=await fixture(t,library,{
            fail:(_path,_signal,type)=>type==='loot_vil'?response:null
        });
        const mode={includeVillages:false};
        await cache.write(base,[saved],old,{...mode,complete:true});
        const p=await open();
        const toggle=p.querySelector('[data-field=include-villages]');
        toggle.checked=false;
        await toggle.onchange();
        await until(()=>!action(p,'refresh').disabled);
        await action(p,'refresh').onclick();
        assert.deepEqual(calls,['/game.php','/game.php','/game.php'],'no exports after the access failure');
        assert.equal((await cache.read(base,mode)).loadedAt,old);
        assert.equal((await gate.read()).nextAllowedAt,stamp+hour);
        const notice=warning(p,/Full Refresh/i);
        assert.match(notice,/Failed during Today/i);
        assert.match(notice,response===403?/denied access.*HTTP 403/i:/login, verification/i);
    });
}

test('cancelling an admitted full load records cancellation without replacing the snapshot',async t=>{
    const options={};
    const {cache,gate,calls,open}=await fixture(t,development,options);
    const p=await open();
    options.fail=(_path,signal)=>{
        action(p,'cancel').click();
        assert.equal(signal.aborted,true);
    };
    await action(p,'refresh').onclick();
    assert.equal((await gate.read()).nextAllowedAt,stamp+hour);
    assert.equal((await cache.read(base)).loadedAt,old);
    assert.match(warning(await open(),/Full Refresh/i),/cancel|interrupt/i);
    assert.deepEqual(calls,['/game.php']);
});

test('a failed Quick Refresh never persists raw error text, account details or URLs',async t=>{
    const {w,cache,calls,open}=await fixture(t,library,{fail:()=>{throw Error('private-debug '+base+' PrivateName');}});
    const p=await open();
    await until(()=>!action(p,'quick-refresh').disabled);
    await action(p,'quick-refresh').onclick();
    assert.equal((await cache.read(base)).quick,undefined);
    assert.ok(w.localStorage.getItem(key));
    assert.doesNotMatch(w.localStorage.getItem(key),privateText);
    const restored=await open();
    warning(restored,/Quick Refresh/i);
    assert.match(report(restored),/Quick Refresh/i);
    assert.deepEqual(calls,['/map/player.txt']);
});

test('a failed map download after a saved full ranking remains a partial result on reopening',async t=>{
    const {cache,calls,open}=await fixture(t,development,{fail:path=>path==='/map/village.txt'?429:null});
    await action(await open(),'refresh').onclick();
    const snapshot=await cache.read(base);
    assert.equal(snapshot.rows[0].total,100);
    assert.equal(snapshot.previous.loadedAt,old);
    assert.equal(calls.at(-1),'/map/village.txt');
    const restored=await open();
    assert.match(warning(restored,/Full Refresh/i),/map|continent/i);
    assert.match(report(restored),/saved|partial/i);
});

for(const [reason,source] of [['failed',development],['cancelled',library]]){
    test('a successful map-only retry clears a '+reason+' Full map notice without replacing the ranking',async t=>{
        const options={};
        const {cache,gate,calls,open,nextHour}=await fixture(t,source,options);
        const p=await open(),retry=action(p,'refresh-continents');
        const status=()=>role(p,'status-copy').querySelector('[role=status]').textContent;
        options.fail=path=>{
            if(path==='/map/kill_sup.txt')return 404;
            if(path!=='/map/village.txt')return;
            if(reason==='cancelled')action(p,'cancel').click();
            else return 503;
        };
        await action(p,'refresh').onclick();
        const ranking=await cache.read(base),before=calls.length;
        assert.match(status(),new RegExp('Map update '+reason));
        assert.ok(retry.disabled);
        await nextHour(p);
        options.fail=null;
        await retry.onclick();
        assert.deepEqual(calls.slice(before),['/map/village.txt']);
        assert.deepEqual(await cache.read(base),ranking);
        assert.equal((await gate.read()).nextAllowedAt,stamp+2*hour);
        assert.match(report(p),/Map refresh.*Saved/);
        assert.equal(role(p,'refresh-warning').hidden,true);
        assert.doesNotMatch(status(),/Map update failed|Map update cancelled/i);
        if(reason==='failed')assert.match(status(),/Complete: 1 player.*Loaded in.*ODS unavailable/);
        else assert.match(status(),/Ranking saved/);
        p.querySelector('[data-field=distance-enabled]').click();
        assert.equal(role(p,'distance').textContent,'5.00');
    });
}

test('unreadable report storage still allows an admitted map refresh and an immediate failure warning',async t=>{
    const {w,calls,open}=await fixture(t,library,{fail:()=>429});
    Object.defineProperty(w,'localStorage',{get(){throw Error('storage denied');}});
    const p=await open();
    await action(p,'refresh-continents').onclick();
    assert.deepEqual(calls,['/map/village.txt']);
    warning(p,/map|continent/i);
    assert.equal(action(p,'refresh').disabled,true);
});

test('malformed reports cannot inject warnings or interfere with restoring the saved ranking',async t=>{
    const {w,calls,open}=await fixture(t,development);
    for(const value of ['{',JSON.stringify({action:'full',reason:'private-debug '+base,at:stamp})]){
        w.localStorage.setItem(key,value);
        const p=await open();
        assert.equal(role(p,'player-points').textContent,'30');
        assert.ok(role(p,'refresh-warning')?.hidden);
        assert.doesNotMatch(role(p,'settings').textContent,/private-debug|private-token/);
        assert.equal(action(p,'refresh').disabled,false);
    }
    assert.deepEqual(calls,[]);
});

test('a timed-out Full Refresh sends no requests, leaves no cooldown and explains the old data on reopen',async t=>{
    const {w,calls,open,gate,cache}=await fixture(t,development);
    const p=await open();
    const transaction=IDBDatabase.prototype.transaction;
    let expire;
    const schedule=setTimeout;
    const timer=t.mock.method(global,'setTimeout',(fn,ms,...args)=>{
        if(ms===3000)expire=fn;
        return schedule(fn,ms,...args);
    });
    const hook=t.mock.method(IDBDatabase.prototype,'transaction',function(...args){
        if(args[0]!=='starts'||args[1]!=='readwrite')return transaction.apply(this,args);
        transaction.apply(this,args).objectStore('starts').get('other');
        const pending=transaction.apply(this,args);
        queueMicrotask(expire);
        return pending;
    });
    try{await action(p,'refresh').onclick();}
    finally{hook.mock.restore();timer.mock.restore();}
    assert.match(report(p),/timed out.*no hourly refresh used/i);
    assert.equal((await gate.read()).nextAllowedAt,0);
    assert.equal((await cache.read(base)).loadedAt,old);
    w.dispatchEvent(new w.Event('focus'));
    await until(()=>!action(p,'refresh').disabled);
    const restored=await open();
    assert.match(warning(restored,/Full Refresh/i),/timed out.*no hourly refresh used/i);
    assert.equal(action(restored,'refresh').disabled,false);
    assert.deepEqual(calls,[]);
});

test('an unfinished attempt survives an abrupt exit without claiming a final result',async t=>{
    const options={}, {w,open,calls}=await fixture(t,library,options);
    const p=await open();
    let pending;
    options.fail=()=>{
        pending=w.localStorage.getItem(key);
        return 429;
    };
    await action(p,'refresh').onclick();
    const final=w.localStorage.getItem(key);
    w.localStorage.setItem(key,pending);
    const restored=await open();
    assert.match(warning(restored,/Full Refresh/i),/no recorded result/i);
    w.localStorage.setItem(key,final);
    w.dispatchEvent(new w.StorageEvent('storage',{key}));
    assert.match(warning(restored,/Full Refresh/i),/429/);
    assert.equal(action(restored,'refresh').disabled,true);
    assert.equal(calls.length,1);
});

test('an ordinary failed score export retains the HTTP status without a server pause',async t=>{
    const {open,calls}=await fixture(t,development,{fail:()=>404});
    const p=await open();
    await until(()=>!action(p,'quick-refresh').disabled);
    await action(p,'quick-refresh').onclick();
    const text=warning(await open(),/Quick Refresh/i);
    assert.match(text,/statistics.*HTTP 404/i);
    assert.doesNotMatch(text,/paused/i);
    assert.deepEqual(calls,['/map/player.txt']);
});

test('Cancel before the hourly transaction commits rolls back the start without sending a request',async t=>{
    const {w,calls,open,gate}=await fixture(t,development);
    const p=await open();
    const transaction=IDBDatabase.prototype.transaction;
    let cancelled=false;
    t.mock.method(IDBDatabase.prototype,'transaction',function(...args){
        const tx=transaction.apply(this,args);
        if(cancelled||args[0]!=='starts'||args[1]!=='readwrite')return tx;
        const store=tx.objectStore('starts'),put=store.put.bind(store);
        t.mock.method(store,'put',(value,key)=>{
            const request=put(value,key);
            if(key===new URL(base).origin)request.addEventListener('success',()=>{
                cancelled=true;
                action(p,'cancel').click();
            });
            return request;
        });
        return tx;
    });
    await action(p,'refresh').onclick();
    assert.equal(cancelled,true);
    assert.deepEqual(calls,[]);
    assert.equal((await gate.read()).nextAllowedAt,0);
    assert.equal(action(p,'refresh').disabled,false);
    assert.equal(w.localStorage.getItem(key),null);
    await action(p,'refresh-continents').onclick();
    assert.deepEqual(calls,['/map/village.txt']);
    assert.equal((await gate.read()).nextAllowedAt,stamp+hour);
});

test('Cancel while the committed start event is being delivered cannot remove the cooldown',async t=>{
    const {calls,open,gate}=await fixture(t,library);
    const p=await open();
    const transaction=IDBDatabase.prototype.transaction;
    t.mock.method(IDBDatabase.prototype,'transaction',function(...args){
        const tx=transaction.apply(this,args);
        if(args[0]==='starts'&&args[1]==='readwrite'){
            tx.addEventListener('complete',()=>action(p,'cancel').click());
        }
        return tx;
    });
    await action(p,'refresh').onclick();
    assert.deepEqual(calls,[]);
    assert.equal((await gate.read()).nextAllowedAt,stamp+hour);
    assert.equal(action(p,'refresh').disabled,true);
    assert.match(report(p),/Cancelled/);
});

for(const mode of ['refresh','quick-refresh'])test('removing the '+mode+' panel or its game container stops all remaining reads',async t=>{
    const options={}, {open,cache,calls,gate}=await fixture(t,library,options);
    const p=await open();
    let firstSignal;
    options.fail=(_path,signal)=>{
        if(firstSignal)return;
        firstSignal=signal;
        if(mode==='refresh')p.remove();
        else p.parentNode.remove();
    };
    await action(p,mode).onclick();
    assert.equal(firstSignal.aborted,true);
    assert.equal(calls.length,1);
    const stored=await cache.read(base);
    assert.equal(stored.loadedAt,old);
    assert.equal(stored.quick,undefined);
    assert.equal((await gate.read()).nextAllowedAt,stamp+hour);
    assert.match(report(await open()),/Cancelled/);
    assert.equal(calls.length,1);
});

test('a disappeared continent clears the filter without reporting a map save failure',async t=>{
    const {w,open}=await fixture(t,development);
    const map=development.createContinentCache(w);
    await map.write(base,development.parseContinentVillages('1,Old,505,406,1,1,1'),old);
    const p=await open(),continent=p.querySelector('[data-field=continent]');
    await until(()=>!continent.disabled);
    continent.value='45';
    continent.dispatchEvent(new w.Event('change'));
    await action(p,'quick-refresh').onclick();
    assert.deepEqual((await map.read(base)).continents,['55']);
    assert.equal(continent.value,'');
    assert.match(role(p,'continent-status').textContent,/no longer populated/);
    assert.match(p.querySelector('[role=status]').textContent,/Updated statistics and map/);
    assert.match(report(p),/Saved/);
});

test('period dates and deltas use a shared player and score, including zero and an older eligible reading',async t=>{
    const {w,cache,open,calls}=await fixture(t,library,{seedAt:stamp-32*24*hour});
    const only=(id,field,value)=>({...saved,id,points:null,oda:null,odd:null,ods:null,odTotal:null,[field]:value});
    const write=(hours,record)=>cache.write(base,[record],stamp-hours*hour,{complete:true});
    await write(30*24,only('1','points',7));
    await write(7*24+2,only('1','oda',0));
    await write(7*24,only('2','oda',8));
    await write(24,only('1','points',10));
    await write(0,only('1','oda',42));
    const p=await open();
    role(p,'record-info').open=true;
    const dates=()=>role(p,'periods').querySelectorAll('span');
    await until(()=>dates().length===12);
    const earlier=new Date(stamp-(7*24+2)*hour).toLocaleString();
    assert.deepEqual([2,5,8,11].map(i=>dates()[i].textContent),['Unavailable','Unavailable',earlier,'Unavailable']);
    const select=p.querySelector('[data-field=comparison]');
    for(const period of ['1','7','30']){
        select.value=period;select.dispatchEvent(new w.Event('change'));
        const summary=()=>role(p,'snapshot-comparison').textContent;
        await until(()=>!summary().includes('Reading'));
        if(period==='7'){
            assert.ok(summary().includes(new Date(stamp-(7*24+2)*hour).toLocaleString(undefined,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})));
            assert.equal(role(p,'oda-change').textContent.trim(),'+42');
        }else{
            assert.match(summary(),/Stats: no history/i);
            assert.equal(role(p,'oda-change'),null);
        }
        assert.ok(role(p,'total-change'));
    }
    assert.deepEqual(calls,[]);
});

test('a partial ranking response leaves a specific failure reason after reopening',async t=>{
    const {open,cache,calls}=await fixture(t,library,{fail:()=>206});
    await action(await open(),'refresh').onclick();
    const p=await open();
    assert.match(warning(p,/Full Refresh/i),/partial.*HTTP 206/i);
    assert.equal((await cache.read(base)).loadedAt,old);
    assert.deepEqual(calls,['/game.php']);
    assert.equal(action(p,'refresh').disabled,true);
});

for(const [name,source] of [['development',development],['Library',library]]){
    test(name+' waits for the saved ranking before allowing a full refresh to spend the hour',async t=>{
        const {w,cache,gate,calls}=await fixture(t,source,{fail:()=>429});
        let release,confirms=0;
        w.confirm=()=>{confirms++;return true;};
        const read=cache.read;
        cache.read=async(...args)=>{
            const snapshot=await read(...args);
            // Delay startup only. Full Refresh verifies the saved roster again.
            if(!release)await new Promise(resolve=>{release=resolve;});
            return snapshot;
        };
        source.mount(w,cache);
        const p=w.document.getElementById('sg-combined-records');
        await until(()=>release&&!role(p,'world-refresh').textContent.includes('Checking world'));
        assert.ok(action(p,'load').disabled);
        await action(p,'load').onclick();
        assert.equal(confirms,0);
        assert.equal((await gate.read()).nextAllowedAt,0);
        assert.deepEqual(calls,[]);
        release();
        await until(()=>!action(p,'refresh').disabled&&!action(p,'refresh').hidden);
        await action(p,'refresh').onclick();
        assert.equal(confirms,1);
        assert.deepEqual(calls,['/game.php']);
        assert.equal(role(p,'player-points').textContent,'30');
        assert.equal((await gate.read()).nextAllowedAt,stamp+hour);
    });
}

test('reopening with Villages off restores an available Villages-on ranking and keeps the selected preference',async t=>{
    const {open,calls}=await fixture(t,library);
    const toggle=p=>p.querySelector('[data-field=include-villages]');
    let p=await open();
    await action(p,'quick-refresh').onclick();
    toggle(p).checked=false;
    await toggle(p).onchange();
    assert.equal(role(p,'player-points').firstChild.textContent,'152');
    p=await open();
    assert.equal(toggle(p).checked,false);
    assert.match(role(p,'snapshot').textContent,/Villages on.*Next refresh: village counts not loaded/);
    assert.equal(role(p,'player-points').firstChild.textContent,'152');
    assert.equal(action(p,'quick-refresh').disabled,true);
    assert.equal(calls.length,6);
});

test('a blocked ranking read times out without losing the saved snapshot or spending the hour',async t=>{
    const {w,cache,calls,gate}=await fixture(t,library);
    const transaction=IDBDatabase.prototype.transaction;
    const schedule=w.setTimeout.bind(w);
    let reading=false;
    const hook=t.mock.method(IDBDatabase.prototype,'transaction',function(...args){
        const tx=transaction.apply(this,args);
        if(this.name==='sg-combined-ranking-cache'&&args[1]==='readonly')reading=true;
        return tx;
    });
    const timer=t.mock.method(w,'setTimeout',(fn,delay,...args)=>{
        if(reading&&delay===3000)queueMicrotask(fn);
        return schedule(fn,delay,...args);
    });
    try{await assert.rejects(cache.read(base),/read timed out/i);}
    finally{timer.mock.restore();hook.mock.restore();}
    assert.equal((await cache.read(base)).loadedAt,old);
    assert.deepEqual(calls,[]);
    assert.equal((await gate.read()).nextAllowedAt,0);
});

for(const actionName of ['refresh','quick-refresh','refresh-continents']){
    test('Cancel as '+actionName+' commits keeps the saved data, status and receipt consistent',async t=>{
        const {cache,gate,calls,open}=await fixture(t,actionName==='refresh'?development:library);
        const p=await open();
        const mapOnly=actionName==='refresh-continents';
        const transaction=IDBDatabase.prototype.transaction;
        let cancelled=false;
        t.mock.method(IDBDatabase.prototype,'transaction',function(...args){
            const tx=transaction.apply(this,args);
            if(args[1]==='readwrite'&&(mapOnly?this.name==='sg-combined-continent-cache':this.name==='sg-combined-ranking-cache')){
                tx.addEventListener('complete',()=>{
                    cancelled=true;
                    action(p,'cancel').click();
                });
            }
            return tx;
        });
        await action(p,actionName).onclick();
        assert.ok(cancelled);
        assert.equal((await gate.read()).nextAllowedAt,stamp+hour);
        assert.ok(action(p,'cancel').hidden);
        if(mapOnly){
            assert.match(report(p),/Saved/i);
            assert.doesNotMatch(report(p),/Cancelled/i);
            return;
        }
        const snapshot=await cache.read(base);
        assert.equal((snapshot.quick||snapshot).rows[0].points,152);
        assert.match(role(p,'player-points').textContent,/^152/);
        assert.match(report(p),actionName==='refresh'?/Ranking saved/i:/Statistics saved/i);
        assert.match(report(p),/cancel/i);
        assert.doesNotMatch(p.querySelector('[role=status]').textContent,/Refreshing|previous complete|no ranking/i);
        assert.equal(calls.filter(path=>path==='/map/village.txt').length,actionName==='refresh'?0:1);
        const reopened=await open();
        assert.match(role(reopened,'player-points').textContent,/^152/);
        assert.match(report(reopened),/saved/i);
    });
}

test('Cancel before a map write commits leaves the old map visible beside committed Quick scores',async t=>{
    const {w,open,cache,nextHour}=await fixture(t,library);
    const maps=library.createContinentCache(w);
    await maps.write(base,library.parseContinentVillages('1,Old,500,500,1,1,1'),old);
    const p=await open();
    const distance=p.querySelector('[data-field=distance-enabled]');
    await until(()=>!distance.disabled&&!action(p,'quick-refresh').disabled);
    distance.click();
    assert.equal(role(p,'distance').textContent,'0.00');
    const transaction=IDBDatabase.prototype.transaction;
    const mocked=t.mock.method(IDBDatabase.prototype,'transaction',function(...args){
        const tx=transaction.apply(this,args);
        if(this.name==='sg-combined-continent-cache'&&args[1]==='readwrite'){
            const store=tx.objectStore('snapshots'),put=store.put.bind(store);
            t.mock.method(store,'put',(...args)=>{
                const pending=put(...args);
                pending.addEventListener('success',()=>action(p,'cancel').click());
                return pending;
            });
        }
        return tx;
    });
    await action(p,'quick-refresh').onclick();
    assert.equal((await maps.read(base)).loadedAt,old);
    assert.equal((await cache.read(base)).quick.rows[0].points,152);
    assert.match(report(p),/Statistics saved.*cancel/i);
    assert.equal(role(p,'distance').textContent,'0.00');
    mocked.mock.restore();
    await nextHour(p);
    await action(p,'refresh-continents').onclick();
    assert.equal(role(p,'distance').textContent,'5.00');
    const status=p.querySelector('[role=status]').textContent;
    assert.match(status,/Statistics saved/);
    assert.doesNotMatch(status,/Map save interrupted|Map update cancelled/i);
});

test('a failed map refresh during a village switch recalculates the rows from the cached map',async t=>{
    const options={}, {w,cache,open,calls}=await fixture(t,development,options);
    const maps=development.createContinentCache(w);
    await maps.write(base,development.parseContinentVillages('1,Old,500,500,1,1,1\n2,New,700,600,2,1,1'),old);
    await cache.write(base,[saved,{...saved,id:'2',name:'New neighbor'}],old+hour,{complete:true});
    const p=await open(),toggle=p.querySelector('[data-field=distance-enabled]');
    await until(()=>!toggle.disabled);
    toggle.click();
    const nearest=()=>role(p,'ranking-table').tBodies[0].rows[0].cells[2].textContent;
    assert.equal(nearest(),saved.name);
    options.fail=()=>{
        w.game_data.village={id:8,x:700,y:600};
        return 404;
    };
    await action(p,'refresh-continents').onclick();
    assert.match(role(p,'continent-status').textContent,/failed/i);
    assert.match(p.querySelector('[data-field=distance]').parentNode.textContent,/700\|600/);
    assert.equal(nearest(),'New neighbor');
    assert.equal(role(p,'distance').textContent,'0.00');
    assert.deepEqual(calls,['/map/village.txt']);
});

test('a replacement panel receives a Quick receipt that settles after the old panel closes',async t=>{
    const {open,w,cache,calls}=await fixture(t,library);
    const p=await open();
    const transaction=IDBDatabase.prototype.transaction;
    let replacement;
    t.mock.method(IDBDatabase.prototype,'transaction',function(...args){
        const tx=transaction.apply(this,args);
        if(this.name==='sg-combined-ranking-cache'&&args[1]==='readwrite'){
            tx.addEventListener('complete',()=>{
                action(p,'close').click();
                development.mount(w,cache);
                replacement=w.document.getElementById('sg-combined-records');
            });
        }
        return tx;
    });
    await action(p,'quick-refresh').onclick();
    await until(()=>replacement&&role(replacement,'player-points'));
    assert.match(role(replacement,'player-points').textContent,/^152/);
    assert.match(report(replacement),/Statistics saved.*cancel/i);
    assert.match(warning(replacement,/Quick Refresh/i),/Statistics saved/i);
    assert.equal(calls.length,6);
});
