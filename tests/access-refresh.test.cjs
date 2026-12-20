'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {IDBFactory,IDBObjectStore}=require('fake-indexeddb');
const requestClock=require('./fixtures/request-clock.cjs');
const development=require('../scripts/combined-records.js');
const library=require('../scripts/library/combined-records.js');

const url='https://synthetic-world.invalid/game.php?screen=ranking&mode=in_a_day';
const old=Date.UTC(2025,0,1);
const saved={id:'1',name:'Player',loot:10,scavenge:10,villages:1,total:20,points:100,
    lootDate:'yesterday',scavengeDate:'yesterday',villagesDate:'yesterday'};
const verification='<div id="bot_check">Verification</div>';
const login='<form id="login_form"><input type="password"></form>';
function page(type){
    return '<select><option selected value="'+type+'"></option></select>'+
        '<table id="in_a_day_ranking_table"><tr>'+'<th>x</th>'.repeat(5)+'</tr>'+
        '<tr><td>1</td><td><a href="?screen=info_player&id=1">Player</a></td><td></td>'+
        '<td>50</td><td>today</td></tr></table><table><tr><td></td></tr></table>';
}

async function setup(t,source,exportResponse){
    const {window:w}=new JSDOM('<div id="content_value"></div>',{url});
    const action=name=>w.document.querySelector('[data-action="'+name+'"]');
    const role=name=>w.document.querySelector('[data-role="'+name+'"]');
    t.after(()=>{action('close')?.click();w.close();});
    w.indexedDB=new IDBFactory();
    w.game_data={player:{id:1}};
    w.confirm=()=>true;
    const cache=source.createRankingCache(w),gate=source.createWorldRefreshGate(w);
    await cache.write(url,[saved],old,{complete:true});
    const before=await cache.read(url),calls=[];
    let time=0;
    w.performance.now=()=>time;
    w.fetch=async target=>{
        const {pathname,searchParams}=new URL(target);
        calls.push(pathname);time+=350;
        const text=pathname==='/game.php'?page(searchParams.get('type')):pathname==='/map/player.txt'?'1,P,0,1,152,1':
            pathname==='/map/village.txt'?'1,Town,501,502,1,152,1':'1,1,85';
        const response={ok:true,status:200,url:target,text:async()=>text};
        if(pathname!=='/game.php')exportResponse?.(response,pathname,w.document);
        return response;
    };
    source.mount(w,cache,opts=>source.loadRankings({...opts,...requestClock()}));
    for(let i=0;i<200&&action('quick-refresh').disabled;i++)await new Promise(r=>setImmediate(r));
    assert.equal(action('quick-refresh').disabled,false);
    return {action,role,calls,cache,before,gate,document:w.document};
}

for(const [edition,source] of [['development',development],['Library',library]]){
    for(const [which,prompt] of [['refresh',verification],['quick-refresh',login],
        ['refresh-continents','<iframe src="/captcha"></iframe>']]){
        test(edition+' '+which+' checks for active verification before spending the hour',async t=>{
            const {document,action,role,calls,gate,cache,before}=await setup(t,source);
            document.body.insertAdjacentHTML('beforeend',prompt);
            assert.equal(action(which).disabled,false);
            await action(which).onclick();
            assert.deepEqual(calls,[]);
            assert.equal((await gate.read()).nextAllowedAt,0);
            assert.deepEqual(await cache.read(url),before);
            assert.match(role(which==='refresh-continents'?'continent-status':'status-copy').textContent,/verification|login/i);
        });
    }
    for(const [which,method] of [['refresh','get'],['quick-refresh','put']]){
        const offline=method==='put';
        const change=offline?'going offline during the write':'verification appearing during the read';
        test(edition+' rechecks admission after '+change,async t=>{
            const {document,action,role,calls,gate,cache,before}=await setup(t,source);
            const origin=new URL(url).origin,original=IDBObjectStore.prototype[method];
            // Change the game state after the click, while admission can still roll back.
            let changed=false;
            t.mock.method(IDBObjectStore.prototype,method,function(...args){
                const request=original.apply(this,args);
                if(!changed&&this.name==='starts'&&args.at(-1)===origin){
                    request.addEventListener('success',()=>{
                        changed=true;
                        if(offline)Object.defineProperty(document.defaultView.navigator,'onLine',{value:false,configurable:true});
                        else document.body.insertAdjacentHTML('beforeend',verification);
                    });
                }
                return request;
            });
            await action(which).onclick();
            assert.ok(changed);
            assert.equal((await gate.read()).nextAllowedAt,0);
            assert.deepEqual(calls,[]);
            assert.deepEqual(await cache.read(url),before);
            assert.match(role('status-copy').textContent,offline?/offline.*no hourly refresh used/i:/verification/i);

            if(offline)delete document.defaultView.navigator.onLine;
            else document.querySelector('#bot_check').remove();
            assert.equal(action(which).disabled,false);
            await action(which).onclick();
            assert.ok(calls.length>0);
            assert.ok((await gate.read()).nextAllowedAt>Date.now());
        });
    }
    for(const [mime,body] of [['text/html; charset=UTF-8',verification],['text/plain',login]]){
        test(edition+' stops Full when the player export returns an access page as '+mime,async t=>{
            const {action,calls,cache,gate,before,role}=await setup(t,source,(response,path)=>{
                if(path!=='/map/player.txt')return;
                response.headers=new Headers({'Content-Type':mime});
                response.text=async()=>body;
            });
            await action('refresh').onclick();
            assert.deepEqual(calls,['/game.php','/game.php','/game.php','/map/player.txt']);
            assert.deepEqual(await cache.read(url),before);
            assert.match(role('refresh-warning').textContent,/login|verification/i);
            assert.ok((await gate.read()).nextAllowedAt>Date.now());
        });
    }
}

test('a verification prompt during the last map download prevents a map-only save',async t=>{
    const {action,gate,document,role}=await setup(t,development,(_response,path,doc)=>{
        if(path==='/map/village.txt')doc.body.insertAdjacentHTML('beforeend',verification);
    });
    await action('refresh-continents').onclick();
    assert.equal(await development.createContinentCache(document.defaultView).read(url),null);
    assert.ok((await gate.read()).nextAllowedAt>Date.now());
    assert.match(role('refresh-warning').textContent,/login|verification/i);
});

test('hidden prompts do not block collection, but a newly visible prompt stops the next request',async t=>{
    const {document,action,calls,cache,before,gate}=await setup(t,library,(_response,path,doc)=>{
        if(path==='/map/player.txt')doc.querySelector('#overlay').hidden=false;
    });
    document.body.insertAdjacentHTML('beforeend','<div id="overlay" hidden>'+verification+'</div>'+
        '<style>.closed{display:none}</style><div class="closed">'+login+'</div><div class="error_box"></div>');
    await action('quick-refresh').onclick();
    assert.deepEqual(calls,['/map/player.txt']);
    assert.deepEqual(await cache.read(url),before);
    assert.ok((await gate.read()).nextAllowedAt>Date.now());
});
