const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {mount}=require('../scripts/combined-records.js');
const base='https://en999.tribalwars.net/game.php?screen=ranking&mode=in_a_day';
const row={id:'1',name:'Player',classes:[],href:base,tribe:{id:'5',name:'Tribe',href:base},scavenge:100,loot:50,total:150,villages:2204,rank:1,scavengeDate:'yesterday',lootDate:'01.12.2026',villagesDate:'27.11.2026'};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
test('record dates and snapshot context are available through native clickable disclosures without hover',async()=>{
 const dom=new JSDOM('<div id="content_value"></div>',{url:base});dom.window.fetch=()=>{throw Error('Unexpected request');};
 try{
  mount(dom.window,{read:async()=>({rows:[row],loadedAt:Date.UTC(2026,11,2,12),includeVillages:true}),write:async()=>{}},()=>{throw Error('Unexpected load');});await tick();
  const panel=dom.window.document.getElementById('sg-combined-records'),info=panel.querySelector('[data-role="record-info"]');
  assert.ok(info);assert.equal(info.firstElementChild.tagName,'SUMMARY');assert.match(info.textContent,/Relative dates/);
  assert.match(panel.querySelector('[role="status"]').textContent,/^Cached · 1 players$/);assert.match(panel.querySelector('[data-role="snapshot"]').textContent,/Loaded .* · Villages on/);
  assert.match(panel.querySelector('[data-role="actions"]').textContent,/Members only/);assert.equal(panel.querySelector('[data-field="request-interval"]').getAttribute('aria-label'),'Request interval in milliseconds');assert.equal(panel.querySelector('[data-field="view"]').options[0].textContent,'Players');assert.equal(panel.querySelector('[data-field="page-size"]').getAttribute('aria-label'),'Players per page');
  const details=panel.querySelector('[data-role="village-details"]');assert.ok(details);assert.equal(details.firstElementChild.tagName,'SUMMARY');assert.equal(details.firstElementChild.textContent,'2,204');
  details.open=true;details.dispatchEvent(new dom.window.Event('toggle'));
  assert.match(details.textContent,/27\.11\.2026/);assert.doesNotMatch(details.textContent,/Snapshot load time/);assert.match(info.textContent,/Only players with listed resource records/);assert.equal(details.parentElement.hasAttribute('title'),false);assert.match(details.parentElement.getAttribute('aria-label'),/27\.11\.2026/);
  assert.equal(panel.querySelector('[data-role="snapshot"]').hasAttribute('title'),false);assert.equal(panel.querySelector('[role="status"]').hasAttribute('title'),false);assert.equal(panel.querySelector('tbody tr').cells[8].hasAttribute('title'),false);assert.match(panel.textContent,/dates may differ/);
  details.open=false;details.dispatchEvent(new dom.window.Event('toggle'));assert.equal(details.textContent,'2,204');
 }finally{dom.window.close();}
});
test('only actionable native tooltips remain and a missing or failing API leaves safe disclosures usable',async()=>{
 for(const native of ['available','throws','missing']){
  const dom=new JSDOM('<div id="content_value"></div>',{url:base}),calls=[];
  if(native!=='missing')dom.window.UI={updateToolTip(element,text){calls.push([element,text]);if(native==='throws')throw Error('Unsupported tooltip');element.title=text;}};
  try{
   mount(dom.window,{read:async()=>({rows:[{...row,villagesDate:'<img src=x onerror=alert(1)>'}],loadedAt:Date.now(),includeVillages:true}),write:async()=>{}},()=>{throw Error('Unexpected load');});await tick();
   const panel=dom.window.document.getElementById('sg-combined-records'),details=panel.querySelector('[data-role="village-details"]');
   details.open=true;details.dispatchEvent(new dom.window.Event('toggle'));assert.match(details.textContent,/<img/);assert.equal(details.querySelector('img'),null);
   if(native==='available'){assert.equal(calls.some(([element])=>element===details.parentElement),false);assert.ok(calls.some(([element])=>element.dataset.action==='self'));assert.ok(calls.every(([element])=>panel.contains(element)||element.closest('#sg-combined-records')));}
  }finally{dom.window.close();}
 }
});
