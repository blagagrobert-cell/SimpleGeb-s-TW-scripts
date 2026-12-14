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
  assert.match(panel.querySelector('[role="status"]').textContent,/^Cached · 1 players$/);assert.match(panel.querySelector('[data-role="snapshot"]').textContent,/Loaded .* · Villages on/);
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
 loot.dispatchEvent(new w.MouseEvent('mouseenter'));
 assert.match(tip.textContent,/01\.12\.2026/);
 assert.equal(loot.getAttribute('aria-describedby'),tip.id);
 loot.dispatchEvent(new w.MouseEvent('mouseleave'));
 assert.ok(tip.hidden);
 villages.focus();
 assert.match(tip.textContent,/27\.11\.2026/);
 villages.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
 assert.ok(tip.hidden);
 scavenge.click();
 assert.match(tip.textContent,/yesterday/);
 panel.dispatchEvent(new w.Event('pointerdown',{bubbles:true}));
 assert.ok(tip.hidden);
 assert.equal(scavenge.hasAttribute('aria-describedby'),false);
});

test('native page points follow changes without fetching or rewriting saved player data',async t=>{
 const {window:w}=new JSDOM('<span id="rank_points">5.000</span><div id="content_value"></div>',{url:base});
 t.after(()=>w.close());
 let reads=0;
 w.fetch=()=>{reads++;throw Error('Network access');};
 mount(w,{read:async()=>({rows:[{...row,points:100}],loadedAt:Date.now()})});
 await tick();
 const panel=w.document.querySelector('section'),native=w.document.getElementById('rank_points');
 const display=panel.querySelector('[data-role="page-points"]');
 assert.ok(display.textContent.includes((5000).toLocaleString()));
 native.textContent='0';await tick();
 assert.match(display.textContent,/· 0$/);
 assert.equal(panel.querySelector('[data-role="player-points"]').textContent,'100');
 native.textContent='?';await tick();assert.ok(display.hidden);
 panel.querySelector('[data-action="close"]').click();
 native.textContent='7000';await tick();
 assert.ok(display.hidden);assert.equal(reads,0);
});
