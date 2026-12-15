const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const source=require('../scripts/combined-records.js');
const {mount}=require('./fixtures/isolated-panel.cjs');
const base='https://en999.tribalwars.net/game.php?screen=ranking&mode=in_a_day',stamp=Date.UTC(2026,11,1,12);
function row(id,total,tribe='1'){return {id:String(id),name:'P'+id,classes:[],href:source.gameURL(base,{screen:'info_player',id}),tribe:tribe?{id:tribe,name:'T'+tribe,href:source.gameURL(base,{screen:'info_ally',id:tribe})}:null,scavenge:total,loot:0,total,villages:1,scavengeDate:'yesterday',lootDate:'yesterday',villagesDate:'yesterday',rank:999};}
function rank(rows){const sorted=[...rows].sort((a,b)=>b.total-a.total);sorted.forEach((r,i)=>r.rank=i&&r.total===sorted[i-1].total?sorted[i-1].rank:i+1);return sorted;}
const old=()=>rank([row(1,100),row(2,200,'2'),row(3,200)]),fresh=()=>rank([row(1,250),row(2,200),row(4,50,'2')]);
const until=async check=>{for(let i=0;i<500&&!check();i++)await new Promise(r=>setTimeout(r,5));assert.ok(check(),'expected UI state');};
function setup(cache,loader){const dom=new JSDOM('<div id="content_value"></div>',{url:base});dom.window.fetch=()=>{throw Error('unexpected network');};mount(dom.window,cache,loader);return {dom,panel:dom.window.document.getElementById('sg-combined-records')};}
const changes=panel=>[...panel.querySelectorAll('[data-role="ranking-table"] tbody tr')].map(tr=>({name:tr.cells[panel.querySelector('[data-field="view"]').value==='tribes'?1:2].textContent,rank:tr.querySelector('[data-role="rank-change"]')?.textContent.trim(),total:tr.querySelector('[data-role="total-change"]')?.textContent.trim()}));
const split=(id,loot,scavenge,tribe='1')=>({...row(id,loot+scavenge,tribe),loot,scavenge});
test('village gains render beneath plain counts for players and independently aggregated historical tribes',async()=>{
 const before=rank([{...row(1,100),villages:100},{...row(2,50,'2'),villages:20}]);
 const after=rank([{...row(1,100),villages:130},{...row(2,50),villages:15},{...row(3,10,'3'),villages:3}]);
 const x=setup({read:async()=>({rows:after,loadedAt:stamp+10000,includeVillages:true,previous:{rows:before,loadedAt:stamp,includeVillages:true}}),write:async()=>{}});
 try{
  await until(()=>changes(x.panel).length===3);
  const cells=()=>[...x.panel.querySelectorAll('[data-role="ranking-table"] tbody tr')].map(tr=>tr.cells[x.panel.querySelector('[data-field="view"]').value==='tribes'?4:6]);
  assert.deepEqual(cells().map(cell=>cell.firstChild.textContent),['130','15','3']);
  assert.deepEqual(cells().map(cell=>cell.querySelector('[data-role="villages-change"]').textContent.trim()),['+30','-5','New']);
  assert.match(cells()[0].querySelector('small').getAttribute('aria-label'),/Villages plundered changed by \+30/);assert.equal(cells()[0].querySelector('details'),null);
  const view=x.panel.querySelector('[data-field="view"]');view.value='tribes';view.dispatchEvent(new x.dom.window.Event('change'));
  assert.deepEqual(cells().map(cell=>cell.firstChild.textContent),['145','3']);assert.deepEqual(cells().map(cell=>cell.querySelector('small').textContent.trim()),['+45','New']);
 }finally{x.dom.window.close();}
});
test('resource-only and incomplete snapshots withhold village changes',async()=>{
 const x=setup({read:async()=>({rows:old(),loadedAt:stamp+10000,includeVillages:false,previous:{rows:old(),loadedAt:stamp,includeVillages:false}}),write:async()=>{}});
 try{await until(()=>changes(x.panel).length===3);assert.equal(x.panel.querySelector('[data-role="villages-change"]'),null);assert.equal(x.panel.querySelector('[data-role="ranking-table"] tbody tr').cells[6].textContent,'Not loaded');}finally{x.dom.window.close();}
 let options;const y=setup({read:async()=>null,write:async()=>{}},value=>{options=value;return new Promise(()=>{});});
 try{await new Promise(setImmediate);y.panel.querySelector('[data-action="load"]').click();options.onPreview({rows:old(),complete:false});assert.equal(y.panel.querySelector('[data-role="villages-change"]'),null);}finally{y.dom.window.close();}
});
test('component changes preserve offsetting personal records and historical tribe membership',()=>{
 const result=source.compareSnapshots([split(1,70,30),split(2,30,10)],[split(1,20,80),split(2,10,30,'2')]);
 assert.deepEqual(result.players.get('1'),{isNew:false,totalDelta:0,lootDelta:50,scavengeDelta:-50,villagesDelta:0,rankDelta:0});
 assert.deepEqual(result.tribes.get('1'),{isNew:false,totalDelta:40,lootDelta:80,scavengeDelta:-40,villagesDelta:1,rankDelta:0});
});
test('component figures render beneath player and tribe resource records with global filtered comparisons',async()=>{
 const x=setup({read:async()=>({rows:rank([split(1,70,30),split(2,30,10),split(3,0,20,'3')]),loadedAt:stamp+10000,includeVillages:true,previous:{rows:rank([split(1,20,80),split(2,30,10,'2')]),loadedAt:stamp,includeVillages:true}}),write:async()=>{}});
 try{
  await until(()=>changes(x.panel).length===3);
  const first=x.panel.querySelector('[data-role="ranking-table"] tbody tr');assert.equal(first.cells.length,12);
  assert.equal(first.cells[5].firstChild.textContent,'70');
  assert.match(first.cells[5].firstChild.dataset.recordDate,/100% of player leader/);
  assert.equal(first.querySelector('[data-role="loot-change"]').textContent.trim(),'+50');assert.equal(first.querySelector('[data-role="scavenge-change"]').textContent.trim(),'-50');
  assert.equal(first.querySelector('[data-role="loot-change"]').style.color,'');assert.match(first.querySelector('[data-role="loot-change"]').getAttribute('aria-label'),/Plundered resources changed by \+50/);
  const second=first.nextElementSibling;assert.equal(second.querySelector('[data-role="loot-change"]').textContent.trim(),'0');assert.equal(second.nextElementSibling.querySelector('[data-role="scavenge-change"]').textContent.trim(),'New');
  const search=x.panel.querySelector('[data-field="search"]');search.value='P1';search.dispatchEvent(new x.dom.window.Event('input'));x.panel.querySelector('[data-role="search-form"]').dispatchEvent(new x.dom.window.Event('submit',{cancelable:true}));assert.equal(x.panel.querySelector('[data-role="loot-change"]').textContent.trim(),'+50');
  const view=x.panel.querySelector('[data-field="view"]');view.value='tribes';view.dispatchEvent(new x.dom.window.Event('change'));
  const tribe=x.panel.querySelector('[data-role="ranking-table"] tbody tr');assert.equal(tribe.cells.length,7);assert.equal(tribe.querySelector('[data-role="loot-change"]').textContent.trim(),'+80');assert.equal(tribe.querySelector('[data-role="scavenge-change"]').textContent.trim(),'-40');
 }finally{x.dom.window.close();}
});
test('snapshot changes recompute full competition ranks and aggregate each historical tribe roster independently',()=>{
 const before=old(),after=fresh();for(const r of before)r.rank=99;const untouched=JSON.stringify(before),result=source.compareSnapshots(after,before);
 assert.deepEqual(result.players.get('1'),{isNew:false,totalDelta:150,lootDelta:0,scavengeDelta:150,villagesDelta:0,rankDelta:2});
 assert.deepEqual(result.players.get('2'),{isNew:false,totalDelta:0,lootDelta:0,scavengeDelta:0,villagesDelta:0,rankDelta:-1});assert.deepEqual(result.players.get('4'),{isNew:true});
 assert.deepEqual(result.tribes.get('1'),{isNew:false,totalDelta:150,lootDelta:0,scavengeDelta:150,villagesDelta:0,rankDelta:0});assert.deepEqual(result.tribes.get('2'),{isNew:false,totalDelta:-150,lootDelta:0,scavengeDelta:-150,villagesDelta:0,rankDelta:0});
 assert.equal(JSON.stringify(before),untouched);
});
test('restored comparisons retain global deltas through filtering and tribe view',async()=>{
 const x=setup({read:async()=>({rows:fresh(),loadedAt:stamp+10000,includeVillages:true,previous:{rows:old(),loadedAt:stamp,includeVillages:true}}),write:async()=>{}});
 try{await until(()=>changes(x.panel).length===3);assert.deepEqual(changes(x.panel)[0],{name:'P1',rank:'↑2',total:'+150'});assert.equal(changes(x.panel)[2].rank,'New');
 const movements=[...x.panel.querySelectorAll('[data-role="rank-change"]')];assert.equal(movements[0].style.color,'rgb(0, 100, 0)');assert.equal(movements[1].style.color,'rgb(176, 0, 32)');assert.equal(movements[2].style.color,'');assert.equal(movements[0].parentElement.style.color,'');assert.equal(x.panel.querySelector('[data-role="total-change"]').style.color,'');
 const comparison=x.panel.querySelector('[data-role="snapshot-comparison"]').textContent;
 assert.match(comparison,/^Records: .+ · Stats: no history$/);
 const search=x.panel.querySelector('[data-field="search"]');search.value='P2';search.dispatchEvent(new x.dom.window.Event('input'));x.panel.querySelector('[data-role="search-form"]').dispatchEvent(new x.dom.window.Event('submit',{cancelable:true}));
 assert.deepEqual(changes(x.panel),[{name:'P2',rank:'↓1',total:'0'}]);
 const view=x.panel.querySelector('[data-field="view"]');view.value='tribes';view.dispatchEvent(new x.dom.window.Event('change'));assert.equal(changes(x.panel)[1].total,'-150');assert.match(x.panel.querySelector('[data-role="tribe-note"]').textContent,/membership/);assert.ok([...x.panel.querySelectorAll('[data-role="rank-change"]')].every(element=>element.style.color===''));
 }finally{x.dom.window.close();}
});
test('tribe changes include rank movement and new tribes based on independent complete rosters',()=>{
 const result=source.compareSnapshots([row(1,100),row(2,400,'2'),row(3,50,'3')],[row(1,300),row(2,200,'2')]);
 assert.deepEqual(result.tribes.get('1'),{isNew:false,totalDelta:-200,lootDelta:0,scavengeDelta:-200,villagesDelta:0,rankDelta:-1});assert.deepEqual(result.tribes.get('2'),{isNew:false,totalDelta:200,lootDelta:0,scavengeDelta:200,villagesDelta:0,rankDelta:1});assert.deepEqual(result.tribes.get('3'),{isNew:true});
});
test('no prior snapshot and mode-mismatched history never invent zero changes or New',async()=>{
 for(const previous of [undefined,{rows:old(),loadedAt:stamp,includeVillages:false}]){const x=setup({read:async()=>({rows:fresh(),loadedAt:stamp+10000,includeVillages:true,previous}),write:async()=>{}});try{await until(()=>changes(x.panel).length===3);assert.equal(x.panel.querySelector('[data-role="rank-change"]'),null);assert.equal(x.panel.querySelectorAll('[data-role="loot-change"],[data-role="scavenge-change"]').length,0);assert.match(x.panel.querySelector('[data-role="snapshot-comparison"]').textContent,/—.*No matching previous/);}finally{x.dom.window.close();}}
});
test('successful writes use the cache-returned prior snapshot, not an outdated displayed snapshot',async()=>{
 const authoritative={rows:rank([row(1,240)]),loadedAt:stamp+1000,includeVillages:true};const x=setup({read:async()=>({rows:old(),loadedAt:stamp,includeVillages:true}),write:async()=>({previous:authoritative})},async()=>fresh());
 try{await until(()=>changes(x.panel).length===3);await x.panel.querySelector('[data-action="refresh"]').onclick();assert.match(x.panel.querySelector('[role="status"]').textContent,/Complete:/);assert.equal(changes(x.panel)[0].total,'+10');assert.equal(changes(x.panel)[1].rank,'New');}finally{x.dom.window.close();}
});
test('failed cache writes can compare known complete in-memory snapshots and label an unsaved baseline',async()=>{
 let total=250;const x=setup({read:async()=>({rows:old(),loadedAt:stamp,includeVillages:true}),write:async()=>{throw Error('quota');}},async()=>rank([row(1,total)]));
 try{await until(()=>changes(x.panel).length===3);await x.panel.querySelector('[data-action="refresh"]').onclick();assert.match(x.panel.querySelector('[role="status"]').textContent,/Complete:/);assert.equal(changes(x.panel)[0].total,'+150');
 assert.equal(x.panel.querySelector('[data-action="refresh"]').disabled,false);
 total=300;await x.panel.querySelector('[data-action="refresh"]').onclick();assert.equal(changes(x.panel)[0].total,'+50');assert.match(x.panel.querySelector('[data-role="snapshot-comparison"]').textContent,/not saved/);
 }finally{x.dom.window.close();}
});
test('cancelled loads keep the previous comparison and never write a replacement snapshot',async()=>{
 let finish,writes=0;const waiting=new Promise(r=>finish=r),x=setup({read:async()=>({rows:fresh(),loadedAt:stamp+10000,includeVillages:true,previous:{rows:old(),loadedAt:stamp,includeVillages:true}}),write:async()=>{writes++;}},()=>waiting);
 try{await until(()=>changes(x.panel).length===3);x.panel.querySelector('[data-action="refresh"]').click();x.panel.querySelector('[data-action="cancel"]').click();finish(rank([row(1,999)]));await until(()=>x.panel.textContent.includes('Cancelled'));assert.equal(writes,0);assert.equal(changes(x.panel)[0].total,'+150');}finally{x.dom.window.close();}
});
test('previews never show changes and snapshot order does not depend on wall-clock ordering',async()=>{
 let options;const pending=new Promise(()=>{}),x=setup({read:async()=>null,write:async()=>{}},value=>{options=value;return pending;});
 try{await new Promise(setImmediate);x.panel.querySelector('[data-action="load"]').click();options.onPreview({rows:fresh(),complete:false,previous:{rows:old(),loadedAt:stamp,includeVillages:true}});assert.equal(x.panel.querySelector('[data-role="rank-change"]'),null);assert.equal(x.panel.querySelectorAll('[data-role="loot-change"],[data-role="scavenge-change"]').length,0);assert.match(x.panel.querySelector('[data-role="snapshot-comparison"]').textContent,/Incomplete preview/);}finally{x.dom.window.close();}
 const y=setup({read:async()=>({rows:fresh(),loadedAt:stamp,includeVillages:true,previous:{rows:old(),loadedAt:stamp+10000,includeVillages:true}}),write:async()=>{}});
 try{await until(()=>changes(y.panel).length===3);assert.equal(changes(y.panel)[0].total,'+150');}finally{y.dom.window.close();}
});
