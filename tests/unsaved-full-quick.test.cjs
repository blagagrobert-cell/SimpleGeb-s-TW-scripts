'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {BroadcastChannel}=require('node:worker_threads');
const {JSDOM}=require('jsdom');
const {IDBFactory}=require('fake-indexeddb');
const development=require('../scripts/combined-records.js');
const library=require('../scripts/library/combined-records.js');
const url='https://synthetic-world.invalid/game.php?screen=ranking&mode=in_a_day';
const hour=3600000,start=Date.UTC(2026,11,14,15),old=start-2*hour;
const role=(p,name)=>p.querySelector('[data-role="'+name+'"]');
const action=(p,name)=>p.querySelector('[data-action="'+name+'"]');
const points=p=>[...p.querySelectorAll('[data-role=player-points]')].map(cell=>cell.firstChild.textContent);
const row=(id,scavenge)=>({
    id:String(id),name:'Player '+id,tribe:{id:'2',name:'Test'},scavenge,loot:10,total:scavenge+10,
    villages:1,scavengeDate:'today',lootDate:'today',villagesDate:'today',points:90,rank:id
});
async function until(check){
    for(let i=0;i<300;i++){
        if(check())return;
        await new Promise(resolve=>setImmediate(resolve));
    }
    assert.ok(check(),'waiting for '+check);
}
async function twoTabs(t,source,channel,match=true){
    let now=start;
    t.mock.method(Date,'now',()=>now);
    const db=new IDBFactory(),calls=[];
    function tab(scores){
        const {window:w}=new JSDOM('<div id="content_value"></div>',{url});
        w.indexedDB=db;
        if(channel)w.BroadcastChannel=BroadcastChannel;
        w.game_data={player:{id:1,ally:2},village:{x:500,y:500}};
        w.confirm=()=>true;
        Object.defineProperty(w.performance,'now',{value:()=>now-start});
        w.fetch=async target=>{
            const file=new URL(target).pathname;
            calls.push(file);
            now+=1000;
            const text=scores.map((value,i)=>{
                const id=i+1;
                if(file==='/map/player.txt')return [id,'A',2,1,value,id];
                if(file==='/map/village.txt')return [id,'Town',500+i,500,id,1,id];
                return [id,id,value+1];
            }).join('\n');
            return {url:target,ok:true,status:200,text:async()=>text};
        };
        t.after(()=>{action(w.document,'close')?.click();w.close();});
        return w;
    }
    const a=tab([100,200,300]),cache=source.createRankingCache(a);
    // The older stored Full has a different order and lacks the new player.
    await cache.write(url,match?[row(2,120),row(1,100)]:[row(4,100)],old,{complete:true});
    await cache.write(url,[row(4,90)],old,{complete:true,includeVillages:false});
    const write=cache.write;
    cache.write=async(...args)=>{cache.write=write;throw Error('Storage quota reached');};
    source.mount(a,cache,async()=>[row(1,250),row(2,150),row(3,105)]);
    const panel=a.document.querySelector('section');
    await until(()=>!action(panel,'quick-refresh').disabled);
    await action(panel,'refresh').onclick();
    assert.deepEqual(points(panel),['100','200','300']);
    assert.equal(action(panel,'retry-save').hidden,false);
    const localAt=now-1000; // the map follows the Full save
    now+=hour;
    const b=tab(match?[245,270,330]:[245,270,330,480]);
    source.mount(b,source.createRankingCache(b));
    await until(()=>!action(b.document,'quick-refresh').disabled);
    await action(b.document,'quick-refresh').onclick();
    const stored=await cache.read(url);
    assert.equal(stored.loadedAt,old);
    assert.equal(stored.quick.loadedAt,now);
    const requests=[...calls];
    if(!channel)await action(panel,'retry-save').onclick();
    return {panel,cache,stored,localAt,calls,requests};
}

for(const [source,path,channel] of [[development,'tab notification',true],[library,'stale save retry',false]]){
    test(path+' keeps unsaved Full records and layers newer saved Quick scores by ID',async t=>{
        const {panel,cache,stored,localAt,calls,requests}=await twoTabs(t,source,channel);
        const check=()=>{
            assert.deepEqual(points(panel),['245','270','—']);
            assert.equal(role(panel,'oda').firstChild.textContent,'246');
            assert.equal(role(panel,'points-change').textContent.trim(),'+145');
            assert.equal(role(panel,'total-change').textContent.trim(),'+150');
            assert.ok(role(panel,'record-info').textContent.includes(new Date(localAt).toLocaleString()));
            assert.ok(role(panel,'record-info').textContent.includes(new Date(stored.quick.loadedAt).toLocaleString()));
            assert.match(role(panel,'snapshot').textContent,/Not saved/);
            assert.equal(action(panel,'retry-save').hidden,true);
            assert.equal(action(panel,'quick-refresh').disabled,true);
            assert.doesNotMatch(role(panel,'status-copy').textContent,/Reading the latest snapshot/i);
        };
        await until(()=>points(panel)[0]==='245');
        check();
        const villages=panel.querySelector('[data-field=include-villages]');
        villages.click();
        await until(()=>points(panel)[0]==='90');
        villages.click();
        await until(()=>points(panel)[0]==='245');
        check();
        const view=panel.querySelector('[data-field=view]');
        view.value='tribes';
        view.dispatchEvent(new panel.ownerDocument.defaultView.Event('change'));
        action(panel,'tribe-performance').click();
        await until(()=>role(panel,'tribe-points'));
        assert.equal(role(panel,'tribe-points').firstChild.textContent,'845');
        assert.equal(role(panel,'tribe-points').querySelector('small').textContent,'+245');
        assert.deepEqual(await cache.read(url),stored);
        assert.deepEqual(calls,requests);
    });
}

test('a stale retry with disjoint player lists retains the complete local reading and explains why',async t=>{
    const {panel,cache,stored,calls,requests}=await twoTabs(t,library,false,false);
    assert.deepEqual(points(panel),['100','200','300']);
    assert.match(role(panel,'cache-notice').textContent,/no matching scores/i);
    assert.equal(action(panel,'retry-save').hidden,true);
    assert.deepEqual(await cache.read(url),stored);
    assert.deepEqual(calls,requests);
});
