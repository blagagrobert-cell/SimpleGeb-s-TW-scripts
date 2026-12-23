'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {IDBFactory}=require('fake-indexeddb');
const development=require('../scripts/combined-records.js');
const library=require('../scripts/library/combined-records.js');

const url='https://synthetic-world.invalid/game.php?village=7&screen=ranking&mode=in_a_day';
const start=Date.UTC(2026,11,14,15),hour=3600000,old=start-2*hour;
const files={
    '/map/player.txt':'1,A,2,1,152,1',
    '/map/kill_att.txt':'1,1,84',
    '/map/kill_def.txt':'1,1,115',
    '/map/kill_sup.txt':'1,1,0',
    '/map/kill_all.txt':'1,1,199',
    '/map/village.txt':'1,Forest,503,504,1,152,1'
};
function row(scavenge){
    return {id:'1',name:'Player',tribe:{id:'2',name:'Test'},scavenge,loot:10,villages:1,total:scavenge+10,
        lootDate:'yesterday',villagesDate:'yesterday',scavengeDate:'yesterday',points:100};
}
const action=(p,name)=>p.querySelector('[data-action="'+name+'"]');
const role=(p,name)=>p.querySelector('[data-role="'+name+'"]');
function retries(panel){
    return [...panel.querySelectorAll('[data-action="retry-save"]')].filter(button=>
        !button.closest('[hidden]')&&button.style.display!=='none');
}

async function fixture(t,source,mode,{pauseMap=false}={}){
    let now=start;
    t.mock.method(Date,'now',()=>now);
    const {window:w}=new JSDOM('<div id="content_value"></div>',{url});
    w.indexedDB=new IDBFactory();
    w.game_data={player:{id:1,ally:2},village:{x:500,y:500}};
    w.confirm=()=>true;
    t.after(()=>{action(w.document,'close')?.click();w.close();});

    // Keep collection start, observation and retry times distinct without sleeping.
    Object.defineProperty(w.performance,'now',{value:()=>now-start});
    const calls=[];
    w.fetch=async target=>{
        const path=new URL(target).pathname;
        calls.push(path);
        now+=1000;
        if(pauseMap&&path==='/map/village.txt')return {url:target,ok:false,status:429,headers:new Headers({'Retry-After':'120'})};
        return {ok:true,status:200,url:target,text:async()=>files[path]};
    };
    const load=async()=>{calls.push('rankings');return [row(250)];};
    const cache=source.createRankingCache(w),map=source.createContinentCache(w);
    await cache.write(url,[row(100)],old,{complete:true});
    const target=mode==='map'?map:cache,method=mode==='quick'?'writeQuick':'write';
    const write=target[method],attempts=[];
    // A second failed map save must leave exactly one usable retry.
    const failures=mode==='map'?2:1;
    target[method]=async(base,data,loadedAt,options)=>{
        const {startedAt,includeVillages,fullLoadedAt,tribeRoster}=options;
        attempts.push(structuredClone({data,loadedAt,startedAt,includeVillages,fullLoadedAt,tribeRoster}));
        if(attempts.length<=failures)throw new Error('Temporary local write failure');
        return write(base,data,loadedAt,options);
    };
    source.mount(w,cache,load,undefined,null,{cache:map});
    const panel=w.document.getElementById('sg-combined-records');
    for(let i=0;i<200&&action(panel,'quick-refresh').disabled;i++)await new Promise(resolve=>setImmediate(resolve));
    assert.equal(action(panel,'quick-refresh').disabled,false);
    return {panel,cache,map,calls,attempts,failures,other:source.createRankingCache(w),gate:source.createWorldRefreshGate(w),advance(){now+=60000;}};
}

for(const [edition,source] of [['development',development],['Library',library]]){
    for(const [mode,button] of [['full','refresh'],['quick','quick-refresh'],['map','refresh-continents']]){
        test(edition+' retries a failed '+mode+' save locally with the original payload and timestamps',async t=>{
            const {panel,cache,map,calls,attempts,failures,gate,advance}=await fixture(t,source,mode);
            assert.equal(retries(panel).length,0);
            await action(panel,button).onclick();
            const collected=[...calls];
            assert.equal(attempts.length,1);
            const first=attempts[0];
            assert.equal(first.startedAt,start);
            assert.ok(first.loadedAt>start);
            assert.equal((await gate.read()).nextAllowedAt,start+hour);
            for(let attempt=1;attempt<=failures;attempt++){
                const buttons=retries(panel);
                assert.equal(buttons.length,1);
                assert.equal(buttons[0].disabled,false);
                const previous=await cache.read(url);
                assert.equal(previous.loadedAt,old);
                if(mode==='quick')assert.equal(previous.quick,undefined);
                if(mode==='map')assert.equal(await map.read(url),null);
                advance();
                await buttons[0].onclick();
                assert.equal(attempts.length,attempt+1);
                assert.deepEqual(attempts[attempt],first);
                assert.deepEqual(calls,collected,'retry must not repeat ranking or export requests');
                assert.equal((await gate.read()).nextAllowedAt,start+hour);
            }
            const result=await cache.read(url),savedMap=await map.read(url);
            if(mode==='full'){
                assert.equal(result.loadedAt,first.loadedAt);
                assert.equal(result.previous.loadedAt,old);
                assert.equal(result.rows[0].total,260);
                assert.equal(result.rows[0].points,152);
            }else if(mode==='quick'){
                assert.equal(result.loadedAt,old);
                assert.equal(result.quick.loadedAt,first.loadedAt);
                assert.equal(result.quick.rows[0].points,152);
                assert.equal(result.quick.rows[0].oda,84);
                assert.equal(role(panel,'player-points').firstChild.textContent,'152');
            }else{
                assert.equal(result.loadedAt,old);
                assert.equal(result.quick,undefined);
            }
            assert.deepEqual(savedMap.positions['1'],[503504]);
            if(mode!=='map'){
                const tribe=await cache.readTribeHistory(url,{loadedAt:first.loadedAt});
                assert.deepEqual(tribe.current.positions['1'],[503504]);
            }
            if(mode!=='full')assert.equal(savedMap.loadedAt,first.loadedAt);
            assert.equal(retries(panel).length,0);
            assert.equal(role(panel,'refresh-warning').hidden,true);
            assert.equal(action(panel,'refresh').disabled,true);
            assert.equal(action(panel,'refresh-today').disabled,false);
            assert.match(role(panel,'last-refresh').textContent,/saved/i);
            for(const name of ['last-refresh','cache-notice','continent-status','status-copy']){
                const element=role(panel,name);
                if(element&&!element.hidden)assert.doesNotMatch(element.textContent,/not saved|unsaved|could not (?:be )?save|temporary local write failure/i);
            }
        });
    }
}

test('retrying Quick after a storage failure never repeats a committed step if the map also fails',async t=>{
    const {panel,map,cache,calls,attempts}=await fixture(t,development,'quick');
    const write=map.write;
    let mapAttempts=0;
    map.write=async(...args)=>{
        if(++mapAttempts===1)throw new Error('Temporary map failure');
        return write(...args);
    };
    await action(panel,'quick-refresh').onclick();
    const collected=[...calls];
    await retries(panel)[0].onclick();
    assert.equal((await cache.read(url)).quick.rows[0].points,152);
    assert.equal(await map.read(url),null);
    assert.match(role(panel,'refresh-warning').textContent,/Statistics saved.*map locally/);
    await retries(panel)[0].onclick();
    assert.equal(attempts.length,2);
    assert.equal(mapAttempts,2);
    assert.ok(await map.read(url));
    assert.deepEqual(calls,collected);
    assert.equal(retries(panel).length,0);
    assert.equal(role(panel,'refresh-warning').hidden,true);
});

test('Retry save remains local during a server pause and preserves the map download warning',async t=>{
    const {panel,cache,calls,gate}=await fixture(t,library,'full',{pauseMap:true});
    await action(panel,'refresh').onclick();
    const collected=[...calls];
    assert.equal(action(panel,'refresh-today').disabled,true);
    assert.equal(retries(panel)[0].disabled,false);
    await retries(panel)[0].onclick();
    assert.equal((await cache.read(url)).rows[0].total,260);
    assert.match(role(panel,'refresh-warning').textContent,/Ranking saved.*429/);
    assert.equal(retries(panel).length,0);
    assert.equal(action(panel,'refresh-today').disabled,true);
    assert.equal((await gate.read()).nextAllowedAt,start+hour);
    assert.deepEqual(calls,collected);
});

test('a late Quick retry cannot replace a newer Full from another tab or publish its old map',async t=>{
    const {panel,other,cache,map,calls,advance}=await fixture(t,library,'quick');
    await action(panel,'quick-refresh').onclick();
    const collected=[...calls];
    advance();
    await other.write(url,[row(410)],Date.now(),{complete:true});
    await retries(panel)[0].onclick();
    assert.equal((await cache.read(url)).rows[0].total,420);
    assert.equal(await map.read(url),null);
    assert.equal(retries(panel).length,0);
    assert.match(role(panel,'last-refresh').textContent,/newer saved ranking/i);
    assert.deepEqual(calls,collected);
});
