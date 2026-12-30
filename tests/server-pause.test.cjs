'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {IDBFactory}=require('fake-indexeddb');
const development=require('../scripts/combined-records.js');
const library=require('../scripts/library/combined-records.js');
const url='https://synthetic-world.invalid/game.php?screen=ranking&mode=in_a_day';
const stamp=Date.UTC(2026,11,14,15);
const action=(panel,key)=>panel.querySelector('[data-action="'+key+'"]');
const role=(panel,key)=>panel.querySelector('[data-role="'+key+'"]');
const header=type=>'<select><option selected value="'+type+'"></option></select>'+
    '<table id="in_a_day_ranking_table"><tr>'+'<th>x</th>'.repeat(5)+'</tr>';
const occupied=type=>header(type)+'<tr><td>1</td><td><a href="?screen=info_player&id=1">P</a></td>'+
    '<td></td><td>10</td><td>yesterday</td></tr></table><table><tr><td></td></tr></table>';
const pause=value=>({status:429,ok:false,headers:new Headers({'Retry-After':value})});
async function until(check){
    for(let i=0;i<200;i++){
        if(check())return;
        await new Promise(resolve=>setTimeout(resolve,5));
    }
    assert.ok(check(),'panel reached expected local state');
}
async function fixture(t,source,fetch){
    const {window:w}=new JSDOM('<div id="content_value"></div>',{url});
    w.indexedDB=new IDBFactory();w.confirm=()=>true;
    w.game_data={player:{id:1},village:{x:500,y:500}};
    const calls=[];
    w.fetch=async target=>{calls.push(target);return fetch(new URL(target),calls.length);};
    t.after(()=>{w.document.querySelector('[data-action=close]')?.click();w.close();});
    const cache=source.createRankingCache(w),gate=source.createWorldRefreshGate(w);
    await cache.write(url,[{id:'1',name:'P',scavenge:100,loot:10,villages:1,total:110,points:100,
        lootDate:'yesterday',scavengeDate:'yesterday',villagesDate:'yesterday'}],stamp-86400000,{complete:true});
    const open=async(...readers)=>{
        w.document.querySelector('[data-action=close]')?.click();
        source.mount(w,cache,...readers);
        const panel=w.document.getElementById('sg-combined-records');
        await until(()=>role(panel,'player-points')&&/Refresh (ready|in)/.test(role(panel,'world-refresh').textContent));
        return panel;
    };
    return {w,calls,cache,gate,open};
}

test('Full Refresh rejects a 200 response cut off at the header and preserves the saved ranking',async t=>{
    t.mock.method(Date,'now',()=>stamp);
    const {cache,open}=await fixture(t,development,target=>{
        const type=target.searchParams.get('type');
        return {ok:true,status:200,url:target.href,text:async()=>type==='scavenge'?
            '<table></table>'+header(type)+'<!-- </table> -->':occupied(type)};
    });
    const panel=await open();
    await action(panel,'refresh').onclick();
    assert.equal((await cache.read(url)).rows[0].scavenge,100);
    assert.match(panel.querySelector('[role=status]').textContent,/incomplete ranking response/i);
});

test('empty rankings still accept closed header-only tables, explicit notices and mechanical navigation',async t=>{
    const {window}=new JSDOM();
    t.after(()=>window.close());
    let now=0;
    const rows=await development.loadRankings({url,clock:()=>now,wait:ms=>{now+=ms;},concurrency:1,
        parseHTML:html=>new window.DOMParser().parseFromString(html,'text/html'),
        fetch:async target=>{
            const type=new URL(target).searchParams.get('type');
            const tail={scavenge:'</TABLE >',loot_res:'<tr><td colspan="5">No records found</td></tr></table>',
                loot_vil:'</table><table><tr><td><a href="?screen=ranking&mode=in_a_day&type=loot_vil&offset=25">Next</a></td></tr></table>'};
            return {ok:true,status:200,url:target,text:async()=>header(type)+tail[type]};
        }});
    assert.deepEqual(rows,[]);
});

for(const [name,source] of [['development',development],['Library',library]]){
    test(name+' honors a Full Retry-After across Today actions and reopening without weakening the hourly guard',async t=>{
        let now=stamp;t.mock.method(Date,'now',()=>now);
        const {w,calls,open,gate}=await fixture(t,source,()=>pause('120'));
        let panel=await open();
        await action(panel,'refresh').onclick();
        assert.equal(calls.length,1);
        assert.equal(action(panel,'refresh-today').disabled,true);
        panel=await open();
        assert.equal(action(panel,'refresh-today').disabled,true);
        assert.match(role(panel,'server-pause').textContent,/Server.*00:02:00/i);
        await action(panel,'refresh-today').onclick();
        assert.equal(calls.length,1);
        now+=120000;w.dispatchEvent(new w.Event('focus'));
        await until(()=>!action(panel,'refresh-today').disabled);
        assert.equal(role(panel,'server-pause').hidden,true);
        assert.equal(action(panel,'refresh').disabled,true);
        assert.equal((await gate.read()).nextAllowedAt,stamp+3600000);
    });
}

test('a Today HTTP-date pause also blocks all world actions before admission, even without storage',async t=>{
    t.mock.method(Date,'now',()=>stamp);
    const {w,calls,open,gate}=await fixture(t,development,()=>pause(new Date(stamp+90000).toUTCString()));
    Object.defineProperty(w,'localStorage',{get(){throw Error('Storage disabled');}});
    let panel=await open();
    await action(panel,'refresh-today').onclick();
    panel=await open();
    for(const key of ['refresh','quick-refresh','refresh-continents','refresh-today']){
        assert.equal(action(panel,key).disabled,true);
        await action(panel,key).onclick();
    }
    assert.equal(calls.length,1);
    assert.equal((await gate.read()).nextAllowedAt,0);
});

test('a map pause stores only its deadline and a neighboring tab resumes on the timer',async t=>{
    let now=stamp;t.mock.method(Date,'now',()=>now);
    const key='sg-combined-records:retry-after:v1';
    const owner=await fixture(t,development,()=>pause('120'));
    const peer=await fixture(t,library,()=>{throw Error('No requests expected.');});
    const p=await peer.open();
    await action(await owner.open(),'refresh-continents').onclick();
    const deadline=owner.w.localStorage.getItem(key);
    assert.equal(deadline,String(stamp+120000));
    now+=119950;
    const hint=newValue=>peer.w.dispatchEvent(new peer.w.StorageEvent('storage',{key,newValue}));
    hint('invalid');
    assert.equal(action(p,'refresh').disabled,false);
    hint(deadline);
    assert.equal(action(p,'refresh-today').disabled,true);
    assert.equal(action(p,'refresh').disabled,true);
    now+=50;
    await until(()=>!action(p,'refresh-today').disabled);
    assert.equal(action(p,'refresh').disabled,false);
    assert.equal(peer.calls.length,0);
    assert.equal((await peer.gate.read()).nextAllowedAt,0);
});

test('a short Retry-After permits the original Today retry when the deadline arrives',async t=>{
    let now=stamp;t.mock.method(Date,'now',()=>now);
    const {open,calls}=await fixture(t,development,(target,attempt)=>{
        if(attempt===1)return pause('1');
        const type=target.searchParams.get('type');
        return {ok:true,status:200,url:target.href,text:async()=>occupied(type).replace('</select>','</select><p>My score: <b>10</b></p>')+
            '<span id="serverDate">14/12/2026</span><span id="serverTime">12:00:00</span>'};
    });
    const panel=await open();
    const job=action(panel,'refresh-today').onclick();
    await until(()=>!role(panel,'server-pause').hidden);
    assert.equal(calls.length,1);
    now+=1000;
    await job;
    assert.equal(calls.length,4);
    assert.equal(role(panel,'server-pause').hidden,true);
    assert.equal(action(panel,'refresh-today').disabled,false);
});

test('a 200 response cut off inside pagination cannot replace the last full ranking',async t=>{
    t.mock.method(Date,'now',()=>stamp);
    const {open,cache}=await fixture(t,development,target=>{
        const type=target.searchParams.get('type');
        const complete=occupied(type);
        const cut=complete.slice(0,complete.lastIndexOf('</td>'))+'<!-- </table> -->';
        return {ok:true,status:200,url:target.href,text:async()=>type==='scavenge'?cut:complete};
    });
    const panel=await open();
    await action(panel,'refresh').onclick();
    assert.equal((await cache.read(url)).rows[0].scavenge,100);
    assert.match(panel.querySelector('[role=status]').textContent,/incomplete ranking response/i);
});

for(const phase of ['opening','writing','committed']){
    test('a server pause while '+phase+' preserves only committed hourly starts',async t=>{
        t.mock.method(Date,'now',()=>stamp);
        const {w,calls,open,gate}=await fixture(t,library,()=>{throw Error('No requests expected.');});
        const panel=await open();
        const key='sg-combined-records:retry-after:v1',newValue=String(stamp+120000);
        const notify=()=>{
            w.localStorage.setItem(key,newValue);
            // The storage event can arrive later than the actual write.
            if(phase!=='opening')w.dispatchEvent(new w.StorageEvent('storage',{key,newValue}));
        };
        const {IDBObjectStore}=require('fake-indexeddb');
        const put=IDBObjectStore.prototype.put;
        t.mock.method(IDBObjectStore.prototype,'put',function(value,id){
            const request=put.call(this,value,id);
            if(this.name==='starts'&&id===new URL(url).origin){
                if(phase==='writing')request.addEventListener('success',notify);
                if(phase==='committed')this.transaction.addEventListener('complete',notify);
            }
            return request;
        });
        const job=action(panel,'refresh').onclick();
        if(phase==='opening')notify();
        await job;
        assert.deepEqual(calls,[]);
        assert.equal((await gate.read()).nextAllowedAt,phase==='committed'?stamp+3600000:0);
        assert.equal(role(panel,'server-pause').hidden,false);
    });
}

for(const mode of ['refresh','refresh-today']){
    test(mode+' measures starts after synchronous storage work',async t=>{
        t.mock.method(Date,'now',()=>stamp);
        const starts=[];
        let now=0,stall=false;
        const {w,open}=await fixture(t,development,target=>{
            starts.push(now);
            const type=target.searchParams.get('type');
            return {ok:true,status:200,url:target.href,text:async()=>occupied(type).replace('</select>','</select><p>My score: <b>10</b></p>')+
                '<span id="serverDate">14/12/2026</span><span id="serverTime">12:00:00</span>'};
        });
        const run=reader=>options=>{
            stall=true;
            return reader({...options,clock:()=>now,wait:ms=>{now+=ms;}});
        };
        const panel=await open(run(development.loadRankings),run(development.loadPersonalToday));
        const get=w.Storage.prototype.getItem;
        t.mock.method(w.Storage.prototype,'getItem',function(key){
            if(stall&&key==='sg-combined-records:retry-after:v1'){now+=90;stall=false;}
            return get.call(this,key);
        });
        await action(panel,mode).onclick();
        assert.deepEqual(starts.slice(0,3),[90,390,690]);
    });
}

test('server Date anchors the displayed HTTP-date pause when the local clock is ahead',async t=>{
    t.mock.method(Date,'now',()=>stamp+300000);
    const {open,calls}=await fixture(t,library,()=>({status:403,ok:false,headers:new Headers({
        Date:new Date(stamp).toUTCString(),'Retry-After':new Date(stamp+120000).toUTCString()
    })}));
    const panel=await open();
    await action(panel,'refresh').onclick();
    assert.equal(calls.length,1);
    assert.match(role(panel,'server-pause').textContent,/00:02:00/);
});

test('server Date preserves short retries when the local clock is behind',async t=>{
    t.mock.method(Date,'now',()=>stamp-300000);
    const {window:w}=new JSDOM();
    t.after(()=>w.close());
    let now=0;
    const starts=[];
    await development.loadRankings({url,clock:()=>now,wait:ms=>{now+=ms;},concurrency:1,
        parseHTML:html=>new w.DOMParser().parseFromString(html,'text/html'),
        fetch:async target=>{
            starts.push(now);
            if(starts.length===1)return {ok:false,status:429,headers:new Headers({
                Date:new Date(stamp).toUTCString(),'Retry-After':new Date(stamp+5000).toUTCString()
            })};
            return {ok:true,status:200,url:target,text:async()=>occupied(new URL(target).searchParams.get('type'))};
        }});
    assert.equal(starts[1],5000);
});

// A slow category is throttled just before a different category detects a
// repeated player. The remaining requests belong to the same Full Refresh.
async function throttleDuringFull(t,source,headers={}){
    t.mock.method(Date,'now',()=>stamp);
    let release,limitedAt,exportAt;
    const pending=new Promise(resolve=>{release=resolve;});
    const {open,calls,gate}=await fixture(t,source,async target=>{
        const type=target.searchParams.get('type');
        if(type==='scavenge'){
            await pending;
            limitedAt=performance.now();
            return {status:429,ok:false,headers:new Headers(headers)};
        }
        if(!type){
            exportAt??=performance.now();
            return {status:403,ok:false};
        }
        let text=occupied(type);
        if(type==='loot_res'){
            if(!Number(target.searchParams.get('offset'))){
                text=text.replace('<td></td></tr></table>','<td><a href="?screen=ranking&mode=in_a_day&type=loot_res&offset=1">Next</a></td></tr></table>');
            }else{
                release();
                await new Promise(resolve=>setImmediate(resolve));
                text=text.replace('<td>1</td>','<td>2</td>');
            }
        }
        return {ok:true,status:200,url:target.href,text:async()=>text};
    });
    const panel=await open();
    const job=action(panel,'refresh').onclick();
    await pending;
    return {panel,job,gate,calls,delay:()=>exportAt-limitedAt};
}

for(const [name,source] of [['development',development],['Library',library]]){
    test(name+' Quick fallback honors an in-flight 429 without Retry-After',async t=>{
        const {job,gate,calls,delay}=await throttleDuringFull(t,source);
        await job;
        assert.deepEqual(calls.map(target=>new URL(target).pathname),[...Array(4).fill('/game.php'),'/map/player.txt']);
        assert.ok(delay()>=999,'Quick started '+Math.round(delay())+' ms after the 429');
        assert.equal((await gate.read()).nextAllowedAt,stamp+3600000);
    });
}

test('cancelling the 429 wait stops the Quick fallback before exports',async t=>{
    const {panel,job,calls,gate}=await throttleDuringFull(t,development);
    await until(()=>/Quick Refresh/.test(panel.querySelector('[role=status]').textContent));
    action(panel,'cancel').click();
    await job;
    assert.equal(calls.length,4);
    assert.equal((await gate.read()).nextAllowedAt,stamp+3600000);
});

test('a concurrent 429 with Retry-After leaves the server pause in control',async t=>{
    const {panel,job,calls}=await throttleDuringFull(t,library,{'Retry-After':'5'});
    await job;
    assert.equal(calls.length,4);
    assert.match(role(panel,'server-pause').textContent,/00:00:05/);
});
