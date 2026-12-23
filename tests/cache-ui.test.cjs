const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const source=require('../scripts/combined-records.js');
const {mount}=require('./fixtures/isolated-panel.cjs');
const base='https://en999.tribalwars.net/game.php?village=88&screen=ranking&mode=in_a_day';
const stamp=Date.UTC(2026,11,1,12);
function record(id,name='Player '+id){return {id:String(id),name,classes:[],href:source.gameURL(base,{screen:'info_player',id}),tribe:{id:'5',name:'Tribe',href:source.gameURL(base,{screen:'info_ally',id:5})},scavenge:100,loot:50,total:150,villages:3,scavengeDate:'yesterday',lootDate:'01.12.2026',villagesDate:'yesterday',rank:1};}
function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};}
async function until(check){const end=Date.now()+5000;while(!check()&&Date.now()<end)await new Promise(r=>setTimeout(r,5));assert.ok(check(),'expected UI state');}
function setup(cache,loader){const dom=new JSDOM('<div id="content_value"></div>',{url:base});dom.window.game_data={player:{id:1,ally:5}};dom.window.fetch=()=>{throw new Error('unexpected network request');};mount(dom.window,cache,loader);return {dom,panel:dom.window.document.getElementById('sg-combined-records')};}
function change(dom,field,value){field.value=value;field.dispatchEvent(new dom.window.Event('change'));}
test('cached world snapshot restores without requests and identifies snapshot-relative dates',async()=>{
 let calls=0;const {dom,panel}=setup({read:async()=>({rows:[record(1)],loadedAt:stamp}),write:async()=>{}},async()=>{calls++;return [];});
 try {await until(()=>panel.querySelectorAll('tbody tr').length===1);assert.equal(calls,0);assert.equal(panel.querySelector('[role=status]').textContent,'1 player');assert.match(panel.querySelector('[data-role=record-info]').textContent,/Saved in this browser/);assert.match(panel.textContent,/Loaded /i);assert.match(panel.querySelector('[data-role="record-info"]').textContent,/Relative dates.*snapshot/);assert.equal(panel.querySelector('[role="status"]').parentElement,panel.querySelector('[data-role="snapshot"]').parentElement);assert.equal(panel.querySelector('[data-action="refresh"]').hidden,false);assert.equal(panel.querySelector('[data-action="load"]').hidden,true);assert.doesNotMatch(panel.querySelector('[data-role="ranking-table"] thead').textContent,/date/i);}
 finally{dom.window.close();}
});
test('refresh keeps complete cached rows visible and preserves selected view and page size until replacement',async()=>{
 const pending=deferred(),writes=[];let options;
 const {dom,panel}=setup({read:async()=>({rows:[record(1,'Saved player')],loadedAt:stamp}),write:async(...args)=>writes.push(args)},opts=>{options=opts;return pending.promise;});
 try {await until(()=>panel.querySelector('tbody tr'));change(dom,panel.querySelector('[data-field="page-size"]'),'50');change(dom,panel.querySelector('[data-field="view"]'),'tribes');const refreshing=panel.querySelector('[data-action="refresh"]').onclick();assert.equal(options.onPreview,undefined);assert.equal(panel.querySelector('[data-field="view"]').value,'tribes');assert.equal(panel.querySelector('[data-field="page-size"]').value,'50');assert.match(panel.textContent,/150/);assert.match(panel.querySelector('[data-role="snapshot"]').textContent,/refresh|displaying/i);const fresh=record(1,'Fresh player');fresh.scavenge=200;fresh.total=250;pending.resolve([fresh]);await refreshing;assert.match(panel.querySelector('[role="status"]').textContent,/Complete:/);assert.match(panel.querySelector('table').textContent,/250/);assert.equal(panel.querySelector('[data-field="view"]').value,'tribes');assert.equal(panel.querySelector('[data-field="page-size"]').value,'50');assert.equal(writes.length,1);assert.equal(writes[0][3].complete,true);assert.equal(writes[0][1][0].name,'Fresh player');}
 finally{dom.window.close();}
});
test('failed or cancelled refresh retains cached rows and does not overwrite the snapshot',async()=>{
 const pending=[];let writes=0;
 const {dom,panel}=setup({read:async()=>({rows:[record(1,'Saved player')],loadedAt:stamp}),write:async()=>{writes++;}},opts=>{const task=deferred();pending.push(task);opts.signal.addEventListener('abort',()=>task.reject(new Error('aborted')),{once:true});return task.promise;});
 try {await until(()=>panel.querySelector('tbody tr'));panel.querySelector('[data-action="refresh"]').click();pending[0].reject(new Error('503'));await until(()=>!panel.querySelector('[data-action="refresh"]').disabled);assert.match(panel.querySelector('table').textContent,/Saved player/);assert.match(panel.textContent,/503/);panel.querySelector('[data-action="refresh"]').click();panel.querySelector('[data-action="cancel"]').click();await until(()=>!panel.querySelector('[data-action="refresh"]').disabled);assert.match(panel.querySelector('table').textContent,/Saved player/);assert.match(panel.textContent,/Cancelled/);assert.equal(writes,0);assert.match(panel.querySelector('[data-role="snapshot"]').textContent,/Loaded /i);}
 finally{dom.window.close();}
});
test('late cache hydration cannot replace a completed user-started load',async()=>{
 const read=deferred();let writes=0;
 const {dom,panel}=setup({read:()=>read.promise,write:async()=>{writes++;}},async()=>[record(2,'Fresh player')]);
 try {await new Promise(r=>setImmediate(r));await panel.querySelector('[data-action="load"]').onclick();assert.match(panel.querySelector('[role="status"]').textContent,/Complete:/);read.resolve({rows:[record(1,'Old saved player')],loadedAt:stamp});await new Promise(r=>setImmediate(r));assert.match(panel.querySelector('table').textContent,/Fresh player/);assert.doesNotMatch(panel.querySelector('table').textContent,/Old saved player/);assert.equal(writes,1);}
 finally{dom.window.close();}
});
test('unavailable storage and failed cache writes do not hide fresh complete results',async()=>{
 const {dom,panel}=setup({read:async()=>{throw new Error('storage unavailable');},write:async()=>{throw new Error('quota exceeded');}},async()=>[record(1)]);
 try {await until(()=>panel.textContent.includes('storage unavailable'));await panel.querySelector('[data-action="load"]').onclick();assert.match(panel.querySelector('[role="status"]').textContent,/Complete:/);assert.equal(panel.querySelectorAll('tbody tr').length,1);assert.match(panel.textContent,/quota exceeded/);assert.doesNotMatch(panel.textContent,/No ranking produced/);}
 finally{dom.window.close();}
});


test('real IndexedDB UI round trip restores a complete snapshot without invoking the loader',async()=>{
 const {IDBFactory}=require('fake-indexeddb'),factory=new IDBFactory();
 const first=new JSDOM('<div id="content_value"></div>',{url:base});first.window.indexedDB=factory;first.window.confirm=()=>true;first.window.fetch=()=>{throw new Error('unexpected network');};
 source.mount(first.window,undefined,async()=>[record(1)]);const panel=first.window.document.getElementById('sg-combined-records');
 let second;
 try {
  const load=panel.querySelector('[data-action="load"]');
  await until(()=>!load.disabled);
  await load.onclick();assert.match(panel.querySelector('[role="status"]').textContent,/Complete:/);assert.doesNotMatch(panel.textContent,/Cache could not be saved/);
  assert.equal(panel.querySelector('[data-action="refresh"]').disabled,true);
  panel.querySelector('[data-action="close"]').click();
  second=new JSDOM('<div id="content_value"></div>',{url:base.replace('village=88','village=77')});second.window.indexedDB=factory;let calls=0;
  source.mount(second.window,undefined,async()=>{calls++;throw new Error('unexpected loading');});const restored=second.window.document.getElementById('sg-combined-records');
  await until(()=>restored.querySelector('tbody tr'));assert.equal(calls,0);assert.equal(restored.querySelector('[role=status]').textContent,'1 player');assert.match(restored.querySelector('[data-role=record-info]').textContent,/Saved in this browser/);assert.equal(new URL(restored.querySelector('tbody tr').cells[2].querySelector('a').href).searchParams.get('village'),'77');
 } finally {first.window.close();second?.window.close();}
});
test('a late cached read cannot repopulate a closed panel',async()=>{
 const read=deferred();let calls=0;
 const {dom,panel}=setup({read:()=>read.promise,write:async()=>{}},async()=>{calls++;return [];});
 try {await new Promise(r=>setImmediate(r));panel.querySelector('[data-action="close"]').click();read.resolve({rows:[record(1)],loadedAt:stamp});await new Promise(r=>setImmediate(r));assert.equal(dom.window.document.getElementById('sg-combined-records'),null);assert.equal(panel.querySelectorAll('tbody tr').length,0);assert.equal(calls,0);}
 finally{dom.window.close();}
});

test('native button CSS cannot reveal the inactive Load or Refresh action',async()=>{
 const {dom,panel}=setup({read:async()=>({rows:[record(1)],loadedAt:stamp}),write:async()=>{}},async()=>[]);
 try {const css=dom.window.document.createElement('style');css.textContent='.btn {display:inline-block}';dom.window.document.head.append(css);assert.equal(dom.window.getComputedStyle(panel.querySelector('[data-action="refresh"]')).display,'none');await until(()=>panel.querySelector('tbody tr'));assert.equal(dom.window.getComputedStyle(panel.querySelector('[data-action="load"]')).display,'none');assert.equal(dom.window.getComputedStyle(panel.querySelector('[data-action="refresh"]')).display,'inline-block');}
 finally{dom.window.close();}
});
