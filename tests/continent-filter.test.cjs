const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {mount}=require('./fixtures/isolated-panel.cjs');
const base='https://en999.tribalwars.net/game.php?screen=ranking&mode=in_a_day';
const rows=[['1','Alpha','5'],['2','Beta','5'],['3','Gamma','9']].map(([id,name,tribe],i)=>({id,name,href:base,classes:[],tribe:{id:tribe,name:'Tribe '+tribe,href:base},scavenge:100-i*10,loot:10,total:110-i*10,villages:1,scavengeDate:'yesterday',lootDate:'yesterday',villagesDate:'yesterday',rank:i+1}));
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const index={continents:['00','54','99'],players:{'1':['00','54'],'2':['54'],'3':['00']}};
const snapshot={schema:1,world:new URL(base).origin,loadedAt:1700000000000,...index};
function change(dom,field,value){if(field.type==='checkbox')field.checked=value;else field.value=value;field.dispatchEvent(new dom.window.Event('change'));}
async function setup({read=async()=>snapshot,load=async()=>index,write=async()=>snapshot,rankingLoader=async()=>rows,todayLoader,viewer={id:1,ally:5}}={}){
 const dom=new JSDOM('<div id="content_value"></div>',{url:base});
 dom.window.game_data={player:viewer};dom.window.fetch=()=>{throw Error('Unexpected network');};
 mount(dom.window,{read:async()=>({rows,loadedAt:1700000000000}),write:async()=>{}},rankingLoader,todayLoader,null,{cache:{read,write},loader:load});await tick();
 return {dom,panel:dom.window.document.querySelector('section')};
}
function names(panel){return [...panel.querySelectorAll('[data-role="ranking-table"] tbody tr')].map(tr=>tr.cells[2].textContent);}
test('continent select restores local data only and intersects tribe/search without changing ranks or percentages',async()=>{
 let requests=0;const {dom,panel}=await setup({load:async()=>{requests++;return index;}});
 try{
 const select=panel.querySelector('[data-field="continent"]');assert.ok(select,'native continent dropdown exists');assert.equal(select.value,'');assert.equal(requests,0);
 assert.deepEqual([...select.options].map(option=>[option.value,option.textContent]),[['','All continents'],['00','K00 (you)'],['54','K54 (you)'],['99','K99']]);
 assert.deepEqual([...select.options].map(option=>option.style.fontWeight),['','bold','bold','']);
 change(dom,select,'54');assert.deepEqual(names(panel),['Alpha','Beta']);change(dom,panel.querySelector('[data-field="tribe"]'),'5');change(dom,panel.querySelector('[data-field="tribe-only"]'),true);
 const search=panel.querySelector('[data-field="search"]');search.value='Beta';panel.querySelector('[data-role="search-form"]').dispatchEvent(new dom.window.Event('submit',{cancelable:true}));
 assert.deepEqual(names(panel),['Beta']);const tr=panel.querySelector('[data-role="ranking-table"] tbody tr');assert.equal(tr.cells[0].textContent,'2');assert.match(tr.cells[4].textContent,/90\.91%/);assert.match(panel.querySelector('[data-action="self"]').title,/hidden by the current filters/);
 change(dom,panel.querySelector('[data-field="view"]'),'tribes');assert.equal(panel.querySelector('[data-role="continent-filter"]').hidden,true);assert.equal(names(panel).length,2);
 change(dom,panel.querySelector('[data-field="view"]'),'players');assert.equal(select.value,'54');assert.deepEqual(names(panel),['Beta']);
 panel.querySelector('[data-action="clear-search"]').click();change(dom,select,'99');assert.deepEqual(names(panel),[]);
 assert.match(panel.querySelector('[data-role="continent-info"]').textContent,/player-wide/);
 }finally{dom.window.close();}
});
test('missing viewer identity never marks continent ownership',async()=>{
 const {dom,panel}=await setup({viewer:null});
 try{assert.deepEqual([...panel.querySelector('[data-field="continent"]').options].map(option=>[option.textContent,option.style.fontWeight]),[['All continents',''],['K00',''],['K54',''],['K99','']]);}finally{dom.window.close();}
});
test('metadata failure retains cached membership and complete ranking; successful unsaved refresh remains usable',async()=>{
 let fail=true;const {dom,panel}=await setup({load:async()=>{if(fail)throw Error('Export unavailable');return {continents:['12'],players:{'2':['12']}};},write:async()=>{throw Error('Storage full');}});
 try{
  change(dom,panel.querySelector('[data-field="continent"]'),'54');panel.querySelector('[data-action="refresh-continents"]').click();await tick();
  assert.match(panel.querySelector('[data-role="continent-status"]').textContent,/Stale.*Export unavailable/);assert.deepEqual(names(panel),['Alpha','Beta']);
  fail=false;panel.querySelector('[data-action="refresh-continents"]').click();await tick();
  assert.match(panel.querySelector('[data-role="continent-status"]').textContent,/Not saved.*Storage full/);assert.deepEqual(names(panel),['Alpha','Beta','Gamma']);
  assert.deepEqual([...panel.querySelector('[data-field="continent"]').options].map(option=>option.value),['','12'],'removed continents never remain as stale options');assert.equal(panel.querySelector('[data-field="continent"]').value,'');
  assert.deepEqual([...panel.querySelector('[data-field="continent"]').options].map(option=>[option.textContent,option.style.fontWeight]),[['All continents',''],['K12','']],'refresh removes old ownership markers when the viewer has no membership');
  change(dom,panel.querySelector('[data-field="continent"]'),'12');assert.deepEqual(names(panel),['Beta']);assert.equal(panel.querySelector('[data-role="snapshot-comparison"]').textContent,'Changes: — · No matching previous snapshot');
 }finally{dom.window.close();}
});
test('absent metadata keeps All unavailable and failure never invents an empty player filter',async()=>{
 const {dom,panel}=await setup({read:async()=>null,load:async()=>{throw Error('Bad export');}});
 try{const select=panel.querySelector('[data-field="continent"]');assert.equal(select.disabled,true);assert.equal(select.options.length,1);assert.equal(panel.querySelector('[data-action="refresh-continents"]').textContent,'Load continents');panel.querySelector('[data-action="refresh-continents"]').click();await tick();assert.deepEqual(names(panel),['Alpha','Beta','Gamma']);assert.match(panel.querySelector('[data-role="continent-status"]').textContent,/Bad export/);assert.equal(select.disabled,true);}finally{dom.window.close();}
});
test('metadata job excludes ranking, Today and update jobs and cancellation aborts it',async()=>{
 let signal,resolve,rankings=0,today=0;const pending=new Promise(done=>resolve=done);
 const {dom,panel}=await setup({load:async options=>{signal=options.signal;return pending;},rankingLoader:async()=>{rankings++;return rows;},todayLoader:async()=>{today++;return {};}});
 try{
  panel.querySelector('[data-action="refresh-continents"]').click();await tick();assert.ok(signal);
  for(const field of ['request-interval','maximum-requests'])assert.equal(panel.querySelector('[data-field="'+field+'"]').disabled,true,field+' locks during metadata');
  for(const action of ['refresh','refresh-today','update']){const button=panel.querySelector('[data-action="'+action+'"]');if(button)assert.equal(button.disabled,true,action+' is disabled');}
  panel.querySelector('[data-action="refresh"]').onclick();panel.querySelector('[data-action="refresh-today"]').onclick();assert.equal(rankings,0);assert.equal(today,0);
  panel.querySelector('[data-action="cancel"]').click();assert.equal(signal.aborted,true);resolve(index);await tick();assert.match(panel.querySelector('[data-role="continent-status"]').textContent,/cancelled/);assert.equal(panel.querySelector('[data-action="refresh"]').disabled,false);
  for(const field of ['request-interval','maximum-requests'])assert.equal(panel.querySelector('[data-field="'+field+'"]').disabled,false,field+' unlocks after metadata');
 }finally{dom.window.close();}
});
test('Full Refresh keeps the new ranking visible while the map downloads and reports a map failure',async t=>{
 const started=Promise.withResolvers(),download=Promise.withResolvers();
 const {dom,panel}=await setup({rankingLoader:async()=>[{...rows[0],name:'Fresh player'}],load:()=>{
  started.resolve();return download.promise;
 }});
 t.after(()=>dom.window.close());
 const status=()=>panel.querySelector('[data-role=status-copy] [role=status]').textContent;
 const refreshing=panel.querySelector('[data-action=refresh]').onclick();
 await started.promise;
 assert.deepEqual(names(panel),['Fresh player']);
 assert.match(status(),/Ranking saved.*Updating the map/i);
 assert.doesNotMatch(status(),/Complete:/);
 assert.equal(panel.querySelector('[data-action=refresh-today]').disabled,true);
 download.reject(Error('map failed'));
 await refreshing;
 assert.deepEqual(names(panel),['Fresh player']);
 assert.match(status(),/Map update failed/i);
 assert.doesNotMatch(status(),/Updating the map/i);
 assert.match(panel.querySelector('[data-role=continent-status]').textContent,/Stale.*map failed/);
});

for(const outcome of ['saved','unsaved','cancelled']){
 test('Full Refresh waits for the map write in Tribes before reporting '+outcome,async t=>{
  const started=Promise.withResolvers(),write=Promise.withResolvers();
  const {dom,panel}=await setup({write:()=>{started.resolve();return write.promise;}});
  t.after(()=>dom.window.close());
  change(dom,panel.querySelector('[data-field=view]'),'tribes');
  const status=()=>panel.querySelector('[data-role=status-copy] [role=status]').textContent;
  const cancel=panel.querySelector('[data-action=cancel]');
  const refreshing=panel.querySelector('[data-action=refresh]').onclick();
  await started.promise;
  assert.equal(panel.querySelector('[data-role=continent-filter]').hidden,true);
  assert.match(status(),/Updating the map/i);
  assert.doesNotMatch(status(),/Complete:/);
  assert.equal(cancel.hidden,false);
  if(outcome==='cancelled')cancel.click();
  if(outcome==='saved')write.resolve();
  else write.reject(Error(outcome));
  await refreshing;
  assert.equal(cancel.hidden,true);
  assert.doesNotMatch(status(),/Updating the map/i);
  if(outcome==='saved')assert.match(status(),/^Complete: 3 players.*Loaded in/);
  if(outcome==='unsaved')assert.match(status(),/Map not saved/i);
  if(outcome==='cancelled')assert.match(status(),/Ranking saved.*Map update cancelled/i);
 });
}
test('late local restore cannot overwrite freshly downloaded metadata',async()=>{
 let resolve;const pending=new Promise(done=>resolve=done);const {dom,panel}=await setup({read:()=>pending,load:async()=>({continents:['12'],players:{'2':['12']}})});
 try{panel.querySelector('[data-action="refresh-continents"]').click();await tick();resolve(snapshot);await tick();assert.deepEqual([...panel.querySelector('[data-field="continent"]').options].map(option=>option.value),['','12']);panel.querySelector('[data-action="close"]').click();assert.equal(panel.isConnected,false);}finally{dom.window.close();}
});
test('closing ignores late local hydration and late downloaded metadata',async()=>{
 let finishRead,finishLoad,signal;const {dom,panel}=await setup({read:()=>new Promise(done=>finishRead=done),load:options=>{signal=options.signal;return new Promise(done=>finishLoad=done);}});
 try{
  panel.querySelector('[data-action="refresh-continents"]').click();await tick();panel.querySelector('[data-action="close"]').click();const content=panel.textContent;
  assert.equal(signal.aborted,true);finishRead(snapshot);finishLoad(index);await tick();assert.equal(panel.isConnected,false);assert.equal(panel.textContent,content);assert.equal(dom.window.document.querySelector('section'),null);
 }finally{dom.window.close();}
});
test('continent selection is not added to saved preferences and every launch starts with All',async()=>{
 const first=await setup();try{change(first.dom,first.panel.querySelector('[data-field="continent"]'),'54');change(first.dom,first.panel.querySelector('[data-field="page-size"]'),'50');const saved=Object.values(first.dom.window.localStorage).map(text=>JSON.parse(text));assert.equal(saved.some(value=>Object.keys(value).some(key=>/continent/i.test(key))),false);}finally{first.dom.window.close();}
 const second=await setup();try{assert.equal(second.panel.querySelector('[data-field="continent"]').value,'');assert.deepEqual(names(second.panel),['Alpha','Beta','Gamma']);}finally{second.dom.window.close();}
});
