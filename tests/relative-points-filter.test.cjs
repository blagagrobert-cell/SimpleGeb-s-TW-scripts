'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const development=require('../scripts/combined-records.js');
const library=require('../scripts/library/combined-records.js');

const url='https://world.invalid/game.php?village=7&screen=ranking&mode=in_a_day';
const scores=[100,101,null,135,1800,89,90];
async function open(t,source,live,points=scores,withMap=true){
    const {window:w}=new JSDOM('<div id="content_value"></div>',{url});
    w.game_data={world:'en1',player:{id:5,points:live},village:{id:7,x:500,y:500}};
    let requests=0;
    w.fetch=()=>{requests++;throw Error('Unexpected game request');};
    t.after(()=>{w.close();assert.equal(requests,0);});
    const loadedAt=Date.now()-3600000;
    const map={loadedAt,continents:['55'],players:{},positions:{}};
    const rows=points.map((points,i)=>{
        const id=String(i+1),total=70-i*10,distance=[1,3,2,4,0,5,11][i];
        map.players[id]=['55'];map.positions[id]=[500500+distance];
        return {id,name:'Player '+id,href:url,rank:i+1,points,tribe:{id:'8',name:'Team',href:url},
            total,scavenge:total-5,loot:5,villages:1,scavengeDate:'today',lootDate:'today',villagesDate:'today'};
    });
    source.mount(w,{read:async()=>({rows,loadedAt})},undefined,undefined,null,{cache:{read:async()=>withMap?map:null}});
    await new Promise(resolve=>setImmediate(resolve));
    const find=selector=>w.document.querySelector('#sg-combined-records '+selector);
    const field=name=>find('[data-field="'+name+'"]');
    const tableRows=()=>[...find('[data-role=ranking-table]').tBodies[0].rows];
    const names=()=>tableRows().map(tr=>tr.querySelector('.sg-player a').textContent);
    const ranks=()=>tableRows().map(tr=>tr.cells[0].firstChild.textContent);
    const view=value=>{
        field('view').value=value;
        field('view').dispatchEvent(new w.Event('change',{bubbles:true}));
    };
    const toggle=field('minimum-points');
    assert.ok(toggle,'points threshold checkbox');
    assert.equal(toggle.type,'checkbox');
    return {w,toggle,field,find,tableRows,names,ranks,view};
}
for(const [edition,source] of [['development',development],['Library',library]]){
    test(edition+' uses current points ahead of saved points and includes exactly one twentieth',async t=>{
        const {toggle,field,names,ranks}=await open(t,source,2000,scores,false);
        assert.equal(field('distance-enabled').disabled,true);
        assert.equal(toggle.checked,false);
        assert.equal(toggle.disabled,false);
        assert.equal(names().length,7);
        toggle.click();
        assert.deepEqual(names(),['Player 1','Player 2','Player 4','Player 5']);
        assert.deepEqual(ranks(),['1','2','4','5']);
        toggle.click();
        assert.equal(names().length,7);
    });
    test(edition+' rounds the points floor up and recalculates distance ranks before sorting',async t=>{
        const {toggle,field,find,names,ranks}=await open(t,source,'2001');
        field('distance-enabled').click();
        assert.deepEqual(names(),['Player 5','Player 1','Player 3','Player 2','Player 4','Player 6']);
        toggle.click();
        assert.deepEqual(names(),['Player 5','Player 2','Player 4']);
        assert.deepEqual(ranks(),['1','2','3']);
        find('[data-sort=points]').click();
        assert.deepEqual(names(),['Player 5','Player 4','Player 2']);
        assert.deepEqual(ranks(),['1','3','2']);
        toggle.click();
        assert.deepEqual(ranks(),['1','5','4','2','6','3']);
    });
    test(edition+' updates the active cutoff on focus without a request or a stale distance order',async t=>{
        const {w,toggle,field,names,ranks}=await open(t,source,2000);
        field('distance-enabled').click();
        toggle.click();
        assert.match(toggle.labels[0].textContent,/100 pts/);
        assert.deepEqual(names(),['Player 5','Player 1','Player 2','Player 4']);
        w.game_data.player.points=2001;
        w.dispatchEvent(new w.Event('focus'));
        assert.match(toggle.labels[0].textContent,/101 pts/);
        assert.deepEqual(names(),['Player 5','Player 2','Player 4']);
        assert.deepEqual(ranks(),['1','2','3']);
    });
    test(edition+' uses saved viewer points for Favorites and leaves tribe totals intact',async t=>{
        const {toggle,view,names,tableRows}=await open(t,source,undefined);
        for(const i of [2,5,6])tableRows()[i].querySelector('[data-action=favorite]').click();
        view('favorites');
        assert.deepEqual(names(),['Player 3','Player 6','Player 7']);
        toggle.click();
        assert.deepEqual(names(),['Player 7']);
        view('tribes');
        assert.equal(toggle.closest('[data-role=minimum-points-filter]').hidden,true);
        assert.equal(tableRows().length,1);
        assert.match(tableRows()[0].cells[2].textContent,/^280\b/);
    });
    test(edition+' disables the threshold without usable own points or without any listed scores',async t=>{
        const missingViewer=scores.slice();missingViewer[4]=null;
        for(const [live,points] of [[0,missingViewer],[2000,scores.map(()=>null)]]){
            const {toggle,names}=await open(t,source,live,points);
            assert.equal(toggle.disabled,true);
            assert.equal(names().length,7);
        }
    });
}
