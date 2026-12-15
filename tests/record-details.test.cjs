const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {mount}=require('../scripts/combined-records.js');
const base='https://en999.tribalwars.net/game.php?screen=ranking&mode=in_a_day';
const row={id:'1',name:'Player',classes:[],href:base,tribe:{id:'5',name:'Tribe',href:base},scavenge:100,loot:50,total:150,villages:2204,rank:1,scavengeDate:'yesterday',lootDate:'01.12.2026',villagesDate:'27.11.2026'};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
test('village counts are plain numbers and snapshot context remains accessible without hover',async()=>{
 const dom=new JSDOM('<div id="content_value"></div>',{url:base});dom.window.fetch=()=>{throw Error('Unexpected request');};
 try{
  mount(dom.window,{read:async()=>({rows:[row],loadedAt:Date.UTC(2026,11,2,12),includeVillages:true}),write:async()=>{}},()=>{throw Error('Unexpected load');});await tick();
  const panel=dom.window.document.getElementById('sg-combined-records'),info=panel.querySelector('[data-role="record-info"]');
  assert.ok(info);assert.equal(info.firstElementChild.tagName,'SUMMARY');assert.match(info.textContent,/Relative dates/);
  assert.equal(panel.querySelector('[role="status"]').textContent,'1 player');
  assert.match(panel.querySelector('[data-role="snapshot"]').textContent,/Loaded /);
  assert.doesNotMatch(panel.querySelector('[data-role="snapshot"]').textContent,/Villages on/);
  assert.match(panel.querySelector('[data-role="actions"]').textContent,/Members only/);assert.equal(panel.querySelector('[data-field="request-interval"]').getAttribute('aria-label'),'Request interval in milliseconds');assert.equal(panel.querySelector('[data-field="view"]').options[0].textContent,'Players');assert.equal(panel.querySelector('[data-field="page-size"]').getAttribute('aria-label'),'Players per page');
  const cell=panel.querySelector('[data-role="ranking-table"] tbody tr').cells[6];assert.equal(cell.textContent,'2,204');assert.equal(cell.querySelector('details'),null);
  assert.match(info.textContent,/Only players with listed resource records/);assert.equal(cell.hasAttribute('title'),false);assert.match(cell.getAttribute('aria-label'),/27\.11\.2026/);
  assert.equal(panel.querySelector('[data-role="snapshot"]').hasAttribute('title'),false);assert.equal(panel.querySelector('[role="status"]').hasAttribute('title'),false);assert.equal(panel.querySelectorAll('tbody [data-record-date]').length,3);assert.match(panel.textContent,/dates may differ/);
 }finally{dom.window.close();}
});
test('only actionable native tooltips remain and a missing or failing API leaves safe disclosures usable',async()=>{
 for(const native of ['available','throws','missing']){
  const dom=new JSDOM('<div id="content_value"></div>',{url:base}),calls=[];
  if(native!=='missing')dom.window.UI={updateToolTip(element,text){calls.push([element,text]);if(native==='throws')throw Error('Unsupported tooltip');element.title=text;}};
  try{
   mount(dom.window,{read:async()=>({rows:[{...row,villagesDate:'<img src=x onerror=alert(1)>'}],loadedAt:Date.now(),includeVillages:true}),write:async()=>{}},()=>{throw Error('Unexpected load');});await tick();
   const panel=dom.window.document.getElementById('sg-combined-records'),cell=panel.querySelector('[data-role="ranking-table"] tbody tr').cells[6];
   assert.equal(cell.textContent,'2,204');assert.match(cell.getAttribute('aria-label'),/<img/);
   cell.querySelector('[data-record-date]').click();
   const tip=panel.querySelector('[role="tooltip"]');
   assert.match(tip.textContent,/<img/);assert.equal(tip.querySelector('img'),null);assert.equal(cell.querySelector('img,details'),null);
   if(native==='available'){assert.equal(calls.some(([element])=>element===cell),false);assert.ok(calls.some(([element])=>element.dataset.action==='self'));assert.ok(calls.every(([element])=>panel.contains(element)||element.closest('#sg-combined-records')));}
  }finally{dom.window.close();}
 }
});

test('each independent record date works with hover, keyboard or tap and dismisses safely',async t=>{
 const {window:w}=new JSDOM('<div id="content_value"></div>',{url:base});
 t.after(()=>w.close());
 mount(w,{read:async()=>({rows:[row],loadedAt:Date.now(),includeVillages:true})});
 await tick();
 const panel=w.document.querySelector('section'),tip=panel.querySelector('[role="tooltip"]');
 assert.equal(tip.hidden,true);
 const [loot,villages,scavenge]=panel.querySelectorAll('[data-record-date]');
 assert.equal(loot.textContent,'50');
 assert.equal(scavenge.textContent,'100');
 assert.equal(panel.querySelector('[data-role=ranking-table] tbody tr').cells[4].textContent,'150 (100%)');
 loot.dispatchEvent(new w.MouseEvent('mouseenter'));
 assert.match(tip.textContent,/01\.12\.2026.*100% of player leader/);
 assert.match(loot.getAttribute('aria-label'),/Plundered 50.*01\.12\.2026.*100%/);
 assert.equal(loot.getAttribute('aria-describedby'),tip.id);
 loot.dispatchEvent(new w.MouseEvent('mouseleave'));
 assert.ok(tip.hidden);
 villages.focus();
 assert.match(tip.textContent,/27\.11\.2026/);
 villages.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
 assert.ok(tip.hidden);
 scavenge.click();
 assert.match(tip.textContent,/yesterday.*100% of player leader/);
 panel.dispatchEvent(new w.Event('pointerdown',{bubbles:true}));
 assert.ok(tip.hidden);
 assert.equal(scavenge.hasAttribute('aria-describedby'),false);
});

test('record percentages use the correct leaders without inventing missing or shared dates',async t=>{
 const {window:w}=new JSDOM('<div id="content_value"></div>',{url:base});
 t.after(()=>w.close());
 const rows=[
  {...row,tribe:null,loot:200,total:200,scavenge:0},
  {...row,id:'2',rank:2,loot:100,total:100,scavenge:0},
  {...row,id:'3',rank:3,tribe:{id:'6',name:'Other',href:base},lootDate:'—',total:50,scavenge:0}
 ];
 mount(w,{read:async()=>({rows,loadedAt:Date.now(),includeVillages:true})});
 await tick();
 const find=key=>w.document.querySelector(key);
 const last=()=>find('[data-role=ranking-table] > tbody > tr:last-child').cells;
 const tip=find('[data-role=record-date]');
 const loot=last()[5].querySelector('[data-record-date]');
 loot.focus();
 assert.equal(loot.textContent,'50');
 assert.match(tip.textContent,/Date unavailable.*25% of player leader/);
 last()[7].querySelector('[data-record-date]').click();
 assert.match(tip.textContent,/yesterday.*Leader percentage unavailable/);
 const view=find('[data-field=view]');view.value='tribes';view.dispatchEvent(new w.Event('change'));
 assert.ok(tip.hidden);
 assert.equal(last()[2].textContent,'50 (50%)');
 assert.equal(last()[3].textContent,'50');
 last()[3].querySelector('[data-record-date]').click();
 assert.match(tip.textContent,/Mixed dates.*50% of tribe leader/);
 assert.doesNotMatch(tip.textContent,/yesterday|01\.12\.2026/);
});

test('unchanged comparisons stay accessible without muting actual zeroes, missing scores or gains',async t=>{
 const {window:w}=new JSDOM('<div id="content_value"></div>',{url:base});
 t.after(()=>w.close());
 const current={...row,points:0,oda:null,odd:2},loadedAt=Date.now();
 const previous={rows:[{...current,odd:0}],loadedAt:loadedAt-3600000,includeVillages:true};
 mount(w,{read:async()=>({rows:[current],loadedAt,includeVillages:true,previous})});
 await tick();
 const find=key=>w.document.querySelector(key);
 const gains=find('[data-field=gains]');gains.value='points';gains.dispatchEvent(new w.Event('change'));
 for(const key of ['rank','points','total','loot','villages','scavenge']){
  const delta=find('[data-role="'+key+'-change"]');
  assert.ok(delta.hasAttribute('data-unchanged'),key);
  assert.match(delta.getAttribute('aria-label'),key==='rank'?/Rank unchanged/:/changed by 0/);
 }
 assert.equal(find('[data-role=player-points]').firstChild.textContent,'0');
 assert.equal(find('[data-role=oda]').textContent,'—');
 assert.equal(find('[data-role=oda-change]'),null);
 assert.equal(find('[data-role=odd-change]').textContent.trim(),'+2');
 assert.ok(!find('[data-role=odd-change]').hasAttribute('data-unchanged'));
});

test('the author credit replaces the native points label and preserves saved player points',async t=>{
 const {window:w}=new JSDOM('<span id="rank_points">5.000</span><div id="content_value"></div>',{url:base});
 t.after(()=>w.close());
 let reads=0;
 w.fetch=()=>{reads++;throw Error('Network access');};
 mount(w,{read:async()=>({rows:[{...row,points:100}],loadedAt:Date.now()})});
 await tick();
 const panel=w.document.querySelector('section'),native=w.document.getElementById('rank_points');
 const credit=panel.querySelector('[data-role="header"] [data-role="signature"]');
 assert.equal(credit.textContent,'Made by Simple Geb');
 assert.equal(panel.querySelector('[data-role="page-points"]'),null);
 native.textContent='0';await tick();
 assert.equal(credit.textContent,'Made by Simple Geb');
 assert.equal(panel.querySelector('[data-role="player-points"]').textContent,'100');
 assert.equal(reads,0);
});
