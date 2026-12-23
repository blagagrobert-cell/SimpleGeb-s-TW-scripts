'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {setTimeout:wait}=require('node:timers/promises');
const {JSDOM}=require('jsdom');
const {IDBFactory}=require('fake-indexeddb');
const development=require('../scripts/combined-records.js');
const library=require('../scripts/library/combined-records.js');

const url='https://synthetic-world.invalid/game.php?screen=ranking&mode=in_a_day';
const today='refresh-today',full='load';
const busy=/another tab|other tab|already .*progress|try again/i;
const date='<span id="serverDate">02/12/2026</span><span id="serverTime">12:34:56</span>';
function page(type){
    return '<select><option selected value="'+type+'"></option></select>'+
        '<p>My score today: <b>10</b></p><table id="in_a_day_ranking_table"><tr>'+
        '<th>x</th>'.repeat(5)+'</tr></table><table></table>'+date;
}

async function until(condition){
    for(let i=0;i<500&&!condition();i++)await wait(10);
    assert.ok(condition(),'expected panel state');
}

async function tab(t,indexedDB,source,hold=false,locks){
    const {window:w}=new JSDOM('<div id="content_value"></div>'+date,{url});
    const action=name=>w.document.querySelector('[data-action="'+name+'"]');
    const role=name=>w.document.querySelector('[data-role="'+name+'"]');
    const calls=[],starts=[];
    let active=0,job;
    w.indexedDB=indexedDB;
    if(locks)Object.defineProperty(w.navigator,'locks',{value:locks});
    w.game_data={player:{id:1}};
    w.confirm=()=>true;
    w.fetch=async (target,{signal})=>{
        const type=new URL(target).searchParams.get('type');
        calls.push(type);starts.push(performance.now());
        return {ok:true,status:200,url:target,text:async()=>{
            if(!hold)return page(type);
            // Headers arrived, but each response must still occupy a slot.
            active++;
            try{
                await new Promise((resolve,reject)=>{
                    signal.throwIfAborted();
                    signal.addEventListener('abort',()=>reject(signal.reason),{once:true});
                });
            }finally{active--;}
        }};
    };
    source.mount(w);
    const cancel=async()=>{action('cancel').click();await job;};
    t.after(async()=>{await cancel();action('close').click();w.close();});
    await until(()=>!role('world-refresh').textContent.includes('Checking')&&!action(today).disabled);
    return {calls,starts,role,gate:source.createWorldRefreshGate(w),active:()=>active,cancel,
        run(name){
            assert.equal(action(name).disabled,false);
            job=action(name).onclick();
            return job;
        }};
}

test('Full blocks another tab’s Today until cancellation, then Today can run during the world cooldown',async t=>{
    const db=new IDBFactory(),first=await tab(t,db,development,true),second=await tab(t,db,library);
    first.run(full);
    await until(()=>first.active()===3);
    const deadline=(await second.gate.read()).nextAllowedAt;
    assert.ok(deadline>Date.now());
    await second.run(today);
    assert.deepEqual(second.calls,[]);
    assert.match(second.role('today-status').textContent,busy);
    assert.equal(first.active(),3);

    await first.cancel();
    assert.equal(first.active(),0);
    await second.run(today);
    assert.deepEqual(second.calls,['scavenge','loot_res','loot_vil']);
    assert.ok(second.starts[0]-first.starts.at(-1)>=299,'the interval spans the handoff');
    assert.match(second.role('personal-today').querySelector('tbody td:nth-child(2)').textContent,/^20\b/);
    assert.equal((await second.gate.read()).nextAllowedAt,deadline);
});

test('Today blocks Full in another tab without spending the hourly allowance',async t=>{
    const db=new IDBFactory(),first=await tab(t,db,library,true),second=await tab(t,db,development);
    first.run(today);
    await until(()=>first.active()===3);
    await second.run(full);
    assert.equal((await second.gate.read()).nextAllowedAt,0);
    assert.deepEqual(second.calls,[]);
    assert.match(second.role('status-copy').textContent,busy);
    assert.equal(first.active(),3);
});

test('simultaneous Today clicks across editions admit only one set of requests',async t=>{
    const db=new IDBFactory(),a=await tab(t,db,development),b=await tab(t,db,library);
    await Promise.all([a.run(today),b.run(today)]);
    const [idle,owner]=a.calls.length?[b,a]:[a,b];
    assert.deepEqual(idle.calls,[]);
    assert.match(idle.role('today-status').textContent,busy);
    assert.deepEqual(owner.calls,['scavenge','loot_res','loot_vil']);
    assert.equal((await owner.gate.read()).nextAllowedAt,0);
});

test('Web Locks cover the response bodies and preserve spacing when another tab takes over',async t=>{
    const held=new Set();
    const locks={async request(key,options,work){
        assert.equal(options.ifAvailable,true);
        if(held.has(key))return work(null);
        held.add(key);
        try{return await work({name:key});}finally{held.delete(key);}
    }};
    const db=new IDBFactory(),a=await tab(t,db,development,true,locks),b=await tab(t,db,library,false,locks);
    a.run(today);
    await until(()=>a.active()===3);
    await b.run(today);
    assert.deepEqual(b.calls,[]);
    assert.match(b.role('today-status').textContent,busy);
    await a.cancel();
    await b.run(today);
    assert.deepEqual(b.calls,['scavenge','loot_res','loot_vil']);
    assert.ok(b.starts[0]-a.starts.at(-1)>=299);
    assert.equal(held.size,0);
});

test('a suspended owner cannot overwrite scores or release a newer collection after its lease expires',async t=>{
    let now=Date.now(),resume,renew,started=false;
    t.mock.method(Date,'now',()=>now);
    const db=new IDBFactory();
    const {window:w}=new JSDOM('<div id="content_value"></div>',{url});
    w.indexedDB=db;w.confirm=()=>true;w.game_data={player:{id:1}};
    const cache=development.createRankingCache(w),before=now-7200000;
    const row={id:'1',name:'Player',loot:10,lootDate:'today',scavenge:10,scavengeDate:'today',
        total:20,villages:1,villagesDate:'today',points:100};
    await cache.write(url,[row],before,{complete:true});
    const action=name=>w.document.querySelector('[data-action="'+name+'"]');
    let requests=0;
    w.fetch=()=>{requests++;throw Error('expired owner');};
    const interval=w.setInterval.bind(w);
    w.setInterval=(callback,delay)=>{
        if(delay===30000)renew=callback;
        return interval(callback,delay);
    };
    development.mount(w,cache,()=>new Promise(resolve=>{
        started=true;
        resume=()=>resolve([{...row,scavenge:20,total:30}]);
    }));
    t.after(()=>{action('close').click();w.close();});
    await until(()=>!action('refresh').disabled);
    const stale=action('refresh').onclick();
    await until(()=>started);
    // A long-running Full keeps ownership past the original expiry.
    for(let i=0;i<3;i++){now+=30000;await renew();}
    const third=await tab(t,db,development);
    await third.run(today);
    assert.deepEqual(third.calls,[]);
    assert.match(third.role('today-status').textContent,busy);
    // Pause renewals, let another tab take over, then resume the old Full.
    now+=91000;
    const next=await tab(t,db,library,true);
    next.run(today);
    await until(()=>next.active()===3);
    resume();await stale;
    assert.equal(requests,0);
    assert.equal((await cache.read(url)).loadedAt,before);
    assert.match(w.document.querySelector('[data-role=status-copy]').textContent,/coordinate|expired/i);
    await third.run(today);
    assert.deepEqual(third.calls,[]);
    assert.match(third.role('today-status').textContent,busy);
});
