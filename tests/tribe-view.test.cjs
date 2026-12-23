'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {IDBFactory}=require('fake-indexeddb');
const development=require('../scripts/combined-records.js');
const library=require('../scripts/library/combined-records.js');
const base='https://world.invalid/game.php?village=7&screen=ranking&mode=in_a_day';
const hour=3600000,day=24*hour,stamp=Date.UTC(2026,11,14,12);
function listed(id,tribe,points){
    return {id,name:'Player '+id,tribe:{id:tribe,name:tribe==='6'?'PINE':'OWL'},points,oda:50,odd:0,ods:null,odTotal:51,
        scavenge:50,loot:10,villages:900,total:60,scavengeDate:'today',lootDate:'today',villagesDate:'today'};
}
const rows=[listed('1','6',200),listed('2','6',300),listed('3','7',200)];
const prior=[['1','6',1,200,50,0,null,51],['2','6',1,300,50,0,10,60],['3','7',1,200,50,0,15,65],['4','6',1,20,50,0,1,55]];
const ownership={1:[500500],2:[501500],3:[502500],4:[503500]};
const files={
    player:'1,A,6,2,230,1\n2,B,7,1,300,2\n3,C,6,1,100,3\n4,D,6,1,1,4\n5,E,0,1,0,5',
    kill_att:'1,1,68\n2,2,60\n3,3,14\n4,4,50',
    kill_def:'1,1,0\n2,2,0\n3,3,0\n4,4,0',
    kill_sup:'1,1,11\n2,2,1\n3,3,0',
    kill_all:'1,1,89\n2,2,71\n3,3,16\n4,4,51',
    village:'1,Town,500,500,1,1,1\n2,Town,501,500,2,1,2\n3,Town,502,500,3,1,3\n4,Town,503,500,4,1,4\n5,Town,504,500,1,1,5'
};
async function waitFor(fn){
    for(let i=0;i<350;i++){if(fn())return;await new Promise(resolve=>setTimeout(resolve,5));}
    assert.fail('Timed out waiting for '+fn);
}
function fixture(t,api){
    const {window:w}=new JSDOM('<div id="content_value"></div>',{url:base});
    w.indexedDB=new IDBFactory();w.confirm=()=>true;
    w.game_data={player:{id:1,ally:6},world:'test',village:{id:7,x:500,y:500}};
    const calls=[];
    w.fetch=async url=>{
        const file=new URL(url).pathname.split('/').pop().split('.')[0];
        calls.push(file);return {ok:true,status:200,url,text:async()=>files[file]};
    };
    const cache=api.createRankingCache(w),find=key=>w.document.querySelector(key);
    const action=name=>find('[data-action="'+name+'"]');
    const change=(name,value)=>{
        const input=find('[data-field="'+name+'"]');input.value=value;input.dispatchEvent(new w.Event('change'));
    };
    const role=name=>find('[data-role="tribe-'+name+'"]');
    const table=()=>find('table[data-tribes=performance]');
    const open=async()=>{
        api.mount(w,cache,async()=>structuredClone(rows));
        await waitFor(()=>find('[data-role=ranking-table]'));
        change('view','tribes');action('tribe-performance').click();await waitFor(table);
    };
    t.after(()=>{action('close')?.click();w.close();});
    return {w,cache,find,action,change,role,table,open,calls};
}
for(const [edition,api,refresh] of [['development',development,'refresh'],['Library',library,'quick-refresh']]){
    test(edition+' uses public tribe membership, paired maps and existing requests on '+refresh+' and restore',async t=>{
        const now=stamp+hour;t.mock.method(Date,'now',()=>now);
        const {cache,find,action,change,role,table,open,calls}=fixture(t,api);
        for(const at of [now-7*day,stamp]){
            await cache.write(base,rows,at,{complete:true,tribeRoster:prior});
            await cache.writeTribeMap(base,{loadedAt:at,positions:ownership});
        }
        await open();
        assert.equal(role('points').firstChild.textContent,'520','includes an unranked member');
        await waitFor(()=>!action(refresh).disabled);
        await action(refresh).onclick();
        const ready=()=>table()&&role('points')?.firstChild?.textContent==='331';
        await waitFor(ready);
        const check=()=>{
            assert.equal(role('members').textContent,'3+1  −1');
            assert.equal(role('owned').textContent,'4+2  −1');
            assert.equal(role('points').textContent,'331-189');
            assert.equal(role('stable').textContent,'+11');
            assert.equal(role('average').textContent,'+5.5');
            assert.equal(role('oda').textContent,'132-18');
            assert.equal(role('odd').textContent,'00');
            assert.equal(role('ods').firstChild.textContent,'≥ 11');
            assert.equal(role('ods').querySelector('small').textContent,'2 / 3');
            assert.equal(role('odTotal').textContent,'156-10');
            action('tribe-breakdown').click();
            assert.match(role('joined').textContent,/Player 3/);
            assert.match(role('left').textContent,/Player 2/);
            assert.match(role('breakdown').textContent,/2 villages gained, 1 lost/);
            assert.equal(new URL(role('joined').querySelector('a').href).searchParams.get('id'),'3');
        };
        check();
        change('comparison','7');await waitFor(ready);
        assert.equal(role('stable').textContent,'+11');
        assert.equal(role('breakdown'),null);
        find('[data-sort=average]').click();
        assert.equal(role('average').textContent,'+5.5');
        find('[data-filter=average]').click();find('[data-bound=min]').value='-2.5';
        find('[data-action=apply-column]').click();
        assert.equal(table().tBodies[0].rows.length,1);
        action('tribe-records').click();
        assert.equal(find('[data-role=ranking-table]').tBodies[0].rows.length,2);
        assert.equal(find('[data-role=ranking-table]').tBodies[0].rows[0].cells[4].textContent.startsWith('1,800'),true);
        action('close').click();await open();await waitFor(ready);check();
        assert.deepEqual(calls,Object.keys(files));
        assert.equal(action('refresh').disabled,true);
    });
}
test('legacy Quick stats never imply a second roster or village count and read failures can be retried',async t=>{
    const {cache,action,role,open,table,calls}=fixture(t,development);
    await cache.write(base,rows,stamp,{complete:true});
    await cache.writeQuick(base,rows,stamp+hour,{fullLoadedAt:stamp});
    let reads=0;
    const read=cache.readTribeHistory.bind(cache);
    cache.readTribeHistory=(...args)=>{if(!reads++)throw Error('Storage unavailable');return read(...args);};
    await open();
    assert.match(role('status').textContent,/unavailable/i);
    assert.equal(role('members').textContent,'2');
    assert.equal(role('owned').textContent,'—');
    assert.equal(role('stable').textContent,'—');
    action('tribe-records').click();action('tribe-performance').click();await waitFor(table);
    assert.equal(reads,2);assert.match(role('status').textContent,/Listed players only/);
    assert.deepEqual(calls,[]);
});
test('a late local read cannot overwrite a new comparison period or the player table',async t=>{
    const {w,cache,action,role,change,table,calls}=fixture(t,library);
    await cache.write(base,rows,stamp,{complete:true,tribeRoster:prior});
    let release,signal;
    const read=cache.readTribeHistory.bind(cache);
    cache.readTribeHistory=(_,opts)=>new Promise(resolve=>{signal=opts.signal;release=resolve;});
    library.mount(w,cache);await waitFor(()=>action('favorite'));
    change('view','tribes');action('tribe-performance').click();
    await waitFor(()=>release);cache.readTribeHistory=read;
    change('comparison','30');await waitFor(table);
    assert.ok(signal.aborted);
    release({current:{roster:[],loadedAt:stamp}});
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(role('points').textContent,'520');
    change('view','players');assert.ok(action('favorite'));assert.equal(table(),null);assert.deepEqual(calls,[]);
});
