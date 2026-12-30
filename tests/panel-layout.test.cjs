const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {mount}=require('./fixtures/isolated-panel.cjs');
const base='https://en999.tribalwars.net/game.php?screen=ranking&mode=in_a_day';
const rows=Array.from({length:26},(_,i)=>({id:String(i+1),name:'Player '+(i+1),href:base,classes:[],tribe:null,scavenge:100-i,loot:10,total:110-i,villages:1,scavengeDate:'yesterday',lootDate:'yesterday',villagesDate:'yesterday',rank:i+1}));
const tick=()=>new Promise(resolve=>setImmediate(resolve));
async function setup({index=null,snapshot={rows,loadedAt:1700000000000},load=async()=>{throw Error('Export unavailable');},write=async()=>{}}={}){
 const dom=new JSDOM('<div id="content_value"></div>',{url:base});dom.window.game_data={player:{id:1,name:'Viewer'}};dom.window.fetch=()=>{throw Error('Unexpected network');};
 mount(dom.window,{read:async()=>snapshot,write:async()=>{}},async()=>rows,async()=>({date:'2026-12-03',time:'12:00:00',total:3,loot:1,scavenge:2,villages:1}),null,{cache:{read:async()=>index,write},loader:load});await tick();
 return {dom,panel:dom.window.document.querySelector('section')};
}
const role=(panel,name)=>panel.querySelector('[data-role="'+name+'"]');
const field=(panel,name)=>panel.querySelector('[data-field="'+name+'"]');
const action=(panel,name)=>panel.querySelector('[data-action="'+name+'"]');
const before=(a,b)=>Boolean(a.compareDocumentPosition(b)&4);
test('matching Full and map ages share a badge while missing or different readings stay distinct',async t=>{
 const loadedAt=Date.UTC(2026,11,15,12),minute=60000,now=loadedAt+20*minute;
 t.mock.method(Date,'now',()=>now);
 const scored={...rows[0],points:0};
 for(const [mapAt,quickAt,expected] of [
  [loadedAt,null,['Updated 20m ago']],
  [loadedAt+3000,null,['Updated 20m ago']],
  [null,null,['Records 20m','Statistics 20m','Map —']],
  [loadedAt-minute,null,['Records 20m','Statistics 20m','Map 21m']],
  [now,null,['Records 20m','Statistics 20m','Map just now']],
  [now,now,['Records 20m','Statistics just now','Map just now']]
 ]){
  const index=mapAt?{continents:['54'],players:{1:['54']},loadedAt:mapAt}:null;
  const quick=quickAt?{rows:[{id:'1',points:10}],loadedAt:quickAt}:null;
  const {dom,panel}=await setup({index,snapshot:{rows:[scored],loadedAt,quick}});
  try{
   assert.equal(panel.querySelector('[role=status]').textContent,'1 player');
   assert.deepEqual([...role(panel,'freshness').children].filter(el=>!el.hidden).map(el=>el.textContent),expected);
   const info=role(panel,'record-info');
   assert.equal(info.querySelector('summary').textContent,'Details');
   for(const time of [loadedAt,mapAt,quickAt].filter(Boolean))assert.ok(info.textContent.includes(new Date(time).toLocaleString()));
  }finally{dom.window.close();}
 }
});
test('short controls keep explicit names in both ranking views',async()=>{
 const {dom,panel}=await setup();try{
  assert.equal(action(panel,'search').textContent,'Search');
  assert.equal(field(panel,'comparison').options[0].textContent,'Last full snapshot');
  assert.equal(action(panel,'previous').getAttribute('aria-label'),'Previous page');
  assert.equal(action(panel,'next').getAttribute('aria-label'),'Next page');
  assert.equal(field(panel,'search').getAttribute('aria-label'),'Search by player or tribe');
  assert.equal(action(panel,'self').textContent,'Find me');
  const view=field(panel,'view');view.value='tribes';view.dispatchEvent(new dom.window.Event('change'));
  assert.equal(field(panel,'search').getAttribute('aria-label'),'Search by tribe tag');
  assert.equal(action(panel,'self').textContent,'Find my tribe');
 }finally{dom.window.close();}
});
test('header, collapsed settings, Today and filter rows precede pagination and isolated table scrolling',async()=>{
 const {dom,panel}=await setup();try{
 const header=role(panel,'header'),settings=role(panel,'settings'),filters=role(panel,'filters');
 assert.ok(header);assert.ok(header.contains(action(panel,'update')));for(const name of ['load','refresh','cancel','close'])assert.ok(header.contains(action(panel,name)));
 assert.equal(settings.open,false);
 assert.ok(settings.contains(field(panel,'include-villages')));
 assert.equal(role(settings,'request-limits').textContent,'300 ms between requests · 3 simultaneous requests max.');
 assert.ok(before(role(panel,'personal-today'),filters));for(const name of ['view','tribe','continent'])assert.ok(role(panel,'filter-row').contains(field(panel,name)));
 assert.ok(role(panel,'search-row').contains(role(panel,'search-form')));assert.ok(role(panel,'search-row').contains(action(panel,'self')));
 const nav=role(panel,'pagination'),wrapper=role(panel,'ranking-scroll');assert.equal(nav.nextElementSibling,wrapper);assert.ok(wrapper.contains(role(panel,'ranking-table')));assert.ok(before(role(panel,'snapshot-comparison'),nav));assert.equal(wrapper.style.overflowX,'auto');assert.notEqual(panel.style.overflowX,'auto');
 assert.equal(action(panel,'cancel').hidden,true);assert.equal(action(panel,'cancel').style.display,'none');
 }finally{dom.window.close();}
});
test('filter controls, draft focus, Today and open disclosures survive ranking renders and view switches',async()=>{
 const {dom,panel}=await setup({index:{continents:['54'],players:{'1':['54']},loadedAt:1700000000000}});try{
 const search=field(panel,'search'),today=role(panel,'personal-today'),settings=role(panel,'settings'),map=role(panel,'continent-info'),continent=field(panel,'continent');settings.open=map.open=true;
 search.value='Player';search.dispatchEvent(new dom.window.Event('input'));search.focus();search.setSelectionRange(1,4);action(panel,'next').click();
 assert.equal(field(panel,'search'),search);assert.equal(dom.window.document.activeElement,search);assert.equal(search.selectionStart,1);assert.equal(search.selectionEnd,4);assert.equal(role(panel,'personal-today'),today);assert.equal(settings.open,true);assert.equal(map.open,true);assert.equal(field(panel,'continent'),continent);
 const view=field(panel,'view');view.value='tribes';view.dispatchEvent(new dom.window.Event('change'));assert.equal(search.value,'');view.value='players';view.dispatchEvent(new dom.window.Event('change'));assert.equal(search.value,'Player');assert.equal(role(panel,'search-form').contains(search),true);
 }finally{dom.window.close();}
});
test('Map data keeps refresh and timestamp inside closed details and failure or unsaved notices outside',async()=>{
 for(const unsaved of [false,true]){const {dom,panel}=await setup({index:{continents:['54'],players:{'1':['54']},loadedAt:1700000000000},load:async()=>{if(!unsaved)throw Error('Export unavailable');return {continents:['54'],players:{'1':['54']}};},write:async()=>{throw Error('Storage full');}});try{
 const details=role(panel,'continent-info'),status=role(panel,'continent-status');assert.equal(details.open,false);assert.equal(details.querySelector('summary').textContent,'Map');assert.ok(details.contains(action(panel,'refresh-continents')));assert.ok(details.contains(role(panel,'continent-timestamp')));assert.equal(details.contains(status),false);
 action(panel,'refresh-continents').click();assert.equal(action(panel,'cancel').hidden,false);assert.notEqual(action(panel,'cancel').style.display,'none');await tick();assert.match(status.textContent,unsaved?/Not saved.*Storage full/:/Stale.*Export unavailable/);assert.equal(status.hidden,false);assert.equal(details.open,false);assert.equal(action(panel,'cancel').hidden,true);
 }finally{dom.window.close();}}
});
test('missing map data leaves its initial Load button outside the disclosure',async()=>{
 const {dom,panel}=await setup();try{assert.equal(role(panel,'continent-info').contains(action(panel,'refresh-continents')),false);assert.equal(action(panel,'refresh-continents').textContent,'Load continents');}finally{dom.window.close();}
});

test('stable self action clears filtered help and registered native tooltip when re-enabled',async()=>{
 for(const native of [false,true]){const {dom,panel}=await setup();try{
 const registered=new Map(),calls=[];if(native)dom.window.UI={updateToolTip(element,text){registered.set(element,text);calls.push([element,text]);element.title=text;}};
 const self=action(panel,'self'),search=field(panel,'search');search.value='Player 26';role(panel,'search-form').dispatchEvent(new dom.window.Event('submit',{cancelable:true}));
 assert.equal(self.disabled,true);assert.match(self.title,/hidden by the current filters/);if(native)assert.match(registered.get(self),/hidden by the current filters/);
 action(panel,'clear-search').click();assert.equal(action(panel,'self'),self);assert.equal(self.disabled,false);assert.equal(self.hasAttribute('title'),false);if(native){assert.equal(registered.get(self),'');assert.equal(calls.filter(([element,text])=>element===self&&text==='').length,1);action(panel,'next').click();assert.equal(calls.filter(([element,text])=>element===self&&text==='').length,1);}
 }finally{dom.window.close();}}
});

test('empty map metadata and unavailable search rows reserve no space, while messages restore their display',async()=>{
 const {dom,panel}=await setup({index:{continents:['54'],players:{'1':['54']},loadedAt:1700000000000}});try{
 const status=role(panel,'continent-status'),timestamp=role(panel,'continent-timestamp');assert.equal(status.textContent,'');assert.equal(status.hidden,true);assert.equal(status.style.display,'none');assert.equal(timestamp.hidden,false);assert.equal(timestamp.style.display,'block');
 const settings=role(panel,'settings');assert.equal(settings.open,false);assert.equal(role(panel,'filter-row').contains(settings),false);
 const view=field(panel,'view');view.value='tribes';view.dispatchEvent(new dom.window.Event('change'));for(const name of ['tribe-filter','continent-filter']){assert.equal(role(panel,name).hidden,true);assert.equal(role(panel,name).style.display,'none');}
 view.value='players';view.dispatchEvent(new dom.window.Event('change'));action(panel,'refresh-continents').click();assert.equal(status.hidden,false);assert.notEqual(status.style.display,'none');await tick();assert.equal(status.hidden,false);assert.notEqual(status.style.display,'none');assert.match(status.textContent,/Export unavailable/);assert.equal(role(panel,'continent-info').open,false);
 }finally{dom.window.close();}
 const fresh=await setup();try{const timestamp=role(fresh.panel,'continent-timestamp');assert.equal(timestamp.hidden,true);assert.equal(timestamp.style.display,'none');}finally{fresh.dom.window.close();}
 const idle=new JSDOM('<div id="content_value"></div>',{url:base});try{mount(idle.window,{read:async()=>null,write:async()=>{}},async()=>rows,undefined,null,{cache:{read:async()=>null,write:async()=>{}}});await tick();const panel=idle.window.document.querySelector('section');assert.equal(role(panel,'search-row').hidden,true);assert.equal(role(panel,'search-row').style.display,'none');}finally{idle.window.close();}
});
test('open metadata and result paragraphs use controlled margins without changing compact info paragraphs',async()=>{
 const {dom,panel}=await setup();try{
 assert.equal(role(panel,'continent-info').querySelector('p').style.margin,'6px 0px');assert.equal(role(panel,'record-info').querySelector('p').style.margin,'4px 0px');assert.equal(role(panel,'today-comparison-info').querySelector('p').style.margin,'4px 0px');
 const search=field(panel,'search');search.value='No matching player';role(panel,'search-form').dispatchEvent(new dom.window.Event('submit',{cancelable:true}));assert.ok(role(panel,'search-form').contains(role(panel,'search-results')));const empty=[...panel.querySelectorAll('p')].find(p=>p.textContent.startsWith('No matching players.'));assert.ok(empty);assert.equal(empty.style.margin,'6px 0px');
 const view=field(panel,'view');view.value='tribes';view.dispatchEvent(new dom.window.Event('change'));const tribeNote=[...panel.querySelectorAll('p')].find(p=>p.textContent.startsWith('Totals sum'));assert.ok(tribeNote);assert.ok(role(panel,'record-info').contains(tribeNote));
 }finally{dom.window.close();}
});

test('compact toolbar keeps the same actions, one editable page number and a full-width Today table',async()=>{
 const {dom,panel}=await setup({index:{continents:['54'],players:{1:['54']},loadedAt:1700000000000}});
 try{
  const header=role(panel,'header-actions'),summary=role(panel,'status-line');
  for(const name of ['update','refresh','close'])assert.ok(header.contains(action(panel,name)));
  for(const name of ['settings','record-info','continent-info'])assert.ok(summary.contains(role(panel,name)));
  const tools=role(panel,'tools'),jump=role(panel,'page-jump');
  assert.ok(tools.contains(field(panel,'search'))&&tools.contains(jump));
  assert.ok(jump.contains(field(panel,'page-number')));
  assert.equal(panel.querySelectorAll('[data-field="page-number"]').length,1);
  assert.equal(jump.querySelector('span').textContent,'/ 2');
  await action(panel,'refresh-today').onclick();
  const today=role(panel,'personal-today');
  assert.equal(today.querySelector('table').style.width,'100%');
  assert.deepEqual([...today.querySelectorAll('th')].map(th=>th.textContent),['Player','Total','Plundered','Villages plundered','Scavenged']);
  assert.ok(role(panel,'today-heading').contains(action(panel,'refresh-today')));
  assert.equal(role(panel,'ranking-scroll').style.overflowX,'auto');
 }finally{dom.window.close();}
});

test('switching views keeps the same status actions and puts tribe counts in the filter slots',async()=>{
 const {dom,panel}=await setup({index:{continents:['54'],players:{1:['54']},loadedAt:1700000000000}});
 try{
  const line=role(panel,'status-line'),view=field(panel,'view');
  const controls=[...line.querySelectorAll('details')];
  const comparison=role(panel,'snapshot-comparison').textContent;
  assert.equal(controls.length,3);
  assert.match(role(panel,'od-note').textContent,/main Refresh/);
  assert.match(panel.querySelector('button[data-sort="oda"]').title,/two recorded values/);
  for(const name of ['tribes','players']){
   view.value=name;view.dispatchEvent(new dom.window.Event('change'));
   assert.equal(role(panel,'snapshot-comparison').textContent,comparison);
   for(const action of controls){assert.ok(line.contains(action));assert.equal(action.hidden,false);}
   assert.ok(role(panel,'filter-row').contains(role(panel,'tribe-stats')));
   assert.equal(role(panel,'tribe-stats').hidden,name==='players');
   assert.ok(role(panel,'record-info').contains(role(panel,'tribe-note')));
  }
 }finally{dom.window.close();}
});
