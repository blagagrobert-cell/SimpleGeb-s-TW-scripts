'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {IDBFactory}=require('fake-indexeddb');
const development=require('../scripts/combined-records.js');
const library=require('../scripts/library/combined-records.js');
const base='https://world.invalid/game.php?village=7&screen=ranking&mode=in_a_day';
const year=new Date().getFullYear(),hour=3600000;
const compact=(time,includeYear=false)=>new Date(time).toLocaleString(undefined,{
    day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',...(includeYear?{year:'numeric'}:{})
});
async function waitFor(condition){
    for(let i=0;i<200;i++){
        if(condition())return;
        await new Promise(resolve=>setImmediate(resolve));
    }
    assert.fail('Timed out waiting for '+condition);
}

for(const [edition,source] of [['development',development],['Library',library]]){
    test(edition+' keeps local comparison dates compact and full timestamps in the details',async t=>{
        const {window:w}=new JSDOM('<div id="content_value"></div>',{url:base});
        w.indexedDB=new IDBFactory();
        w.game_data={world:'en1',player:{id:1,ally:3}};
        w.fetch=()=>assert.fail('Opening local comparisons must not request game data');
        const find=selector=>w.document.querySelector(selector);
        const close=()=>find('[data-action=close]')?.click();
        t.after(()=>{close();w.close();});
        const cache=source.createRankingCache(w);
        const scores={id:'1',points:10,oda:0,odd:0,ods:0,odTotal:0};
        const row={...scores,name:'Player',tribe:{id:'3',name:'PINE'},scavenge:50,loot:10,total:60,villages:1,
            lootDate:'today',scavengeDate:'today',villagesDate:'today'};
        const tribeRoster=[['1','3',1,10,0,0,0,0]];
        const full=time=>cache.write(base,[row],time,{complete:true,tribeRoster});
        const label=()=>find('[data-role=snapshot-comparison]').textContent;
        const dates=()=>Array.from(w.document.querySelectorAll('[data-role=periods] span'),el=>el.textContent);
        async function open(){
            source.mount(w,cache);
            await waitFor(()=>find('[data-role=ranking-table]'));
            find('[data-role=record-info]').open=true;
            await waitFor(()=>dates().length===12);
        }
        // Local times on either side of New Year. Only last year's date needs a year.
        const first=new Date(year-1,11,31,21,15,37).getTime();
        const latest=new Date(year,0,1,1,45,19).getTime();
        await full(first);await full(latest);
        await open();
        assert.equal(label(),'Since '+compact(first,true));
        assert.deepEqual(dates().slice(1,3),[new Date(first).toLocaleString(),new Date(first).toLocaleString()]);
        close();
        await cache.writeQuick(base,[scores],latest+hour,{fullLoadedAt:latest,tribeRoster});
        await open();
        assert.equal(label(),'Records: '+compact(first,true)+' · Stats: '+compact(latest));
        assert.deepEqual(dates().slice(1,3),[new Date(first).toLocaleString(),new Date(latest).toLocaleString()]);
        const view=find('[data-field=view]');
        view.value='tribes';view.dispatchEvent(new w.Event('change'));
        assert.match(find('[data-role=tribe-note]').textContent,/membership/i);
        find('[data-action=tribe-performance]').click();
        await waitFor(()=>find('table[data-tribes=performance]'));
        assert.equal(label(),'Since '+compact(latest));
        assert.equal(dates()[2],new Date(latest).toLocaleString());
    });
}
