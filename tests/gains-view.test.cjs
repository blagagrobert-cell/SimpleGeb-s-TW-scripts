'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {IDBFactory}=require('fake-indexeddb');
const development=require('../scripts/combined-records.js');
const library=require('../scripts/library/combined-records.js');

for(const [view,edition] of [['players',development],['favorites',library]]){
    test('sorting Tribes keeps Biggest gains in '+view+' until a player heading is sorted',async t=>{
        const url='https://world.invalid/game.php?village=7&screen=ranking&mode=in_a_day';
        const {window:w}=new JSDOM('<div id="content_value"></div>',{url});
        t.after(()=>w.close());
        w.indexedDB=new IDBFactory();
        w.game_data={world:'en1',player:{id:1}};
        const row=(rank,total)=>({id:String(rank),name:'Player '+rank,href:url,rank,total,loot:total,scavenge:0,villages:1,
            tribe:{id:String(rank),name:rank===1?'Zulu':'Alpha',href:url},lootDate:'today',scavengeDate:'today',villagesDate:'today'});
        const loadedAt=Date.now();
        const previous={loadedAt:loadedAt-3600000,rows:[row(1,290),row(2,200)]};
        edition.mount(w,{read:async()=>({loadedAt,rows:[row(1,300),row(2,250)],previous})});
        await new Promise(resolve=>setImmediate(resolve));
        const find=selector=>w.document.querySelector(selector);
        const choose=(key,value)=>{
            const field=find('[data-field="'+key+'"]');
            field.value=value;field.dispatchEvent(new w.Event('change'));
        };
        const first=()=>find('[data-role=ranking-table] tbody tr a').textContent;
        if(view==='favorites'){
            for(const star of w.document.querySelectorAll('[data-action=favorite]'))star.click();
            choose('view',view);
        }
        choose('gains','total');
        assert.equal(first(),'Player 2');
        choose('view','tribes');
        find('[data-sort=name]').click();
        assert.equal(first(),'Alpha');
        choose('view',view);
        assert.equal(find('[data-field=gains]').value,'total');
        assert.equal(first(),'Player 2');
        find('[data-sort=total]').click();
        assert.equal(find('[data-field=gains]').value,'');
        assert.equal(first(),'Player 1');
    });
}
