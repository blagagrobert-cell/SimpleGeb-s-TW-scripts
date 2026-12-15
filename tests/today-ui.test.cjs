const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const source=require('../scripts/combined-records.js');
const {mount}=require('./fixtures/isolated-panel.cjs');
const base='https://en999.tribalwars.net/game.php?village=88&screen=ranking&mode=in_a_day';
const row={id:'1',name:'Historic player',href:base,tribe:{id:'5',name:'Tribe',href:base},scavenge:100,loot:50,total:150,villages:1,rank:1,scavengeDate:'yesterday',lootDate:'yesterday',villagesDate:'yesterday'};
const pair={scavenge:2,loot:3,villages:11,total:5,date:'2026-12-02',time:'12:34:56'};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const mapData={
 '/map/player.txt':'1,Player,5,1,12345,1',
 '/map/kill_att.txt':'1,1,12','/map/kill_def.txt':'1,1,4','/map/kill_sup.txt':'1,1,5','/map/kill_all.txt':'1,1,21',
 '/map/village.txt':'1,Village,500,500,1,1,0'
};
const mapPaths=Object.keys(mapData);
function mockResponse(url,personalScore=0){
 const {pathname,searchParams}=new URL(url);
 return {ok:true,status:200,url,text:async()=>pathname==='/game.php'?html(searchParams.get('type'),personalScore):mapData[pathname]};
}
function html(type,value=0,date='02/12/2026') {return `<select>${['scavenge','loot_res','loot_vil'].map(t=>`<option value="${t}" ${t===type?'selected':''}>${t}</option>`).join('')}</select><p>My score today: <b>${value}</b></p><table id="in_a_day_ranking_table"><tr><th>Rank</th><th>Name</th><th>Tribe</th><th>Score</th><th>Date</th></tr></table><table></table><span id="serverDate">${date}</span><span id="serverTime">12:34:56</span>`;}
function setup({native=false,loader=async()=>[row],todayLoader=async()=>pair,cache}={}){
 const dom=new JSDOM(`<div id="content_value">${native?html('scavenge',999):''}</div>`,{url:base});dom.window.game_data={player:{id:99,name:'Actual viewer',ally:5}};dom.window.fetch=async url=>mockResponse(url);
 let writes=0;mount(dom.window,cache||{read:async()=>({rows:[row],loadedAt:Date.now()}),write:async()=>{writes++;}},loader,todayLoader);
 return {dom,panel:dom.window.document.querySelector('section'),writes:()=>writes};
}
// These lifecycle fixtures intentionally omit the viewer's historic record.
// Exact comparisons, including available percentages, are covered in today-percent.test.cjs.
function cells(panel){return [...panel.querySelectorAll('[data-role="personal-today"] tbody td')].map((cell,index)=>index?cell.textContent.replace(/ \(—\)$/,''):cell.textContent);}

test('cached launch shows just the native score until Refresh today supplies the viewer table in either view',async()=>{
 let todayCalls=0,mainCalls=0;
 const {dom,panel,writes}=setup({native:true,loader:async()=>{mainCalls++;return [row];},todayLoader:async()=>{todayCalls++;return pair;}});
 try{
  await tick();await tick();assert.equal(todayCalls,0);assert.equal(mainCalls,0);assert.equal(writes(),0);
  assert.deepEqual(cells(panel),['Actual viewer','—','—','—','999']);
  await panel.querySelector('[data-action="refresh-today"]').onclick();
  assert.equal(todayCalls,1);assert.equal(mainCalls,0);assert.equal(writes(),0);
  assert.deepEqual(cells(panel),['Actual viewer','5','3','11','2']);
  const personal=panel.querySelector('[data-role="personal-today"]'),nav=panel.querySelector('[data-role="pagination"]'),ranking=panel.querySelector('[data-role="ranking-table"]');
  assert.ok(personal.compareDocumentPosition(nav)&dom.window.Node.DOCUMENT_POSITION_FOLLOWING);assert.ok(personal.compareDocumentPosition(ranking)&dom.window.Node.DOCUMENT_POSITION_FOLLOWING);
  const table=personal.querySelector('table'),view=panel.querySelector('[data-field="view"]');view.value='tribes';view.dispatchEvent(new dom.window.Event('change'));
  assert.equal(panel.querySelector('[data-role="personal-today"] table'),table);assert.deepEqual(cells(panel),['Actual viewer','5','3','11','2']);assert.match(personal.textContent,/2026-12-02.*12:34:56/);
 }finally{dom.window.close();}
});

test('no-cache personal row supports explicit zero without starting the complete rankings',async()=>{
 let calls=0;const {dom,panel}=setup({cache:{read:async()=>null,write:async()=>{throw Error('unexpected save');}},todayLoader:async()=>{calls++;return {...pair,scavenge:0,loot:0,villages:0,total:0};}});
 try{
  await tick();assert.equal(calls,0,'skeletal pages do not trigger automatic personal reads');
  assert.equal(panel.querySelector('[data-role="personal-today"] table'),null);
  panel.querySelector('[data-action="refresh-today"]').click();await tick();
  assert.deepEqual(cells(panel),['Actual viewer','0','0','0','0']);assert.equal(calls,1);assert.equal(panel.querySelector('[data-role="ranking-table"]'),null);
 }finally{dom.window.close();}
});

test('full Refresh derives current values from its first-page callbacks with no personal fetch or persisted personal fields',async()=>{
 let personalCalls=0,written;
 const {dom,panel}=setup({cache:{read:async()=>({rows:[row],loadedAt:Date.now()}),write:async(...args)=>{written=args;}},todayLoader:async()=>{personalCalls++;throw Error('extra personal fetch');},loader:async options=>{
  for(const [type,value] of [['loot_res',7],['scavenge',4],['loot_vil',9]])options.onFirstPage({type,document:new JSDOM(html(type,value)).window.document});
  return [row];
 }});
 try{await tick();await panel.querySelector('[data-action="refresh"]').onclick();assert.equal(personalCalls,0);assert.deepEqual(cells(panel),['Actual viewer','11','7','9','4']);assert.equal(written[1][0].total,150);assert.equal(written[1][0].today,undefined);}
 finally{dom.window.close();}
});

test('midnight and missing personal scores do not fail a valid complete historical ranking or invent zero',async()=>{
 for(const missing of [false,true]){
  const {dom,panel}=setup({loader:async options=>{
   options.onFirstPage({type:'scavenge',document:new JSDOM(html('scavenge',10)).window.document});
   options.onFirstPage({type:'loot_res',document:new JSDOM(missing?html('loot_res').replace('<p>My score today: <b>0</b></p>',''):html('loot_res',5,'03/12/2026')).window.document});
   options.onFirstPage({type:'loot_vil',document:new JSDOM(html('loot_vil',2)).window.document});
   return [row];
  }});
  try{await tick();await panel.querySelector('[data-action="refresh"]').onclick();assert.match(panel.querySelector('[role="status"]').textContent,/Complete/);assert.deepEqual(cells(panel).slice(1),['—','—','—','—']);assert.match(panel.querySelector('[data-role="today-status"]').textContent,/Unavailable/);}
  finally{dom.window.close();}
 }
});

test('personal reads serialize with full loads; cancellation and close ignore late results',async()=>{
 let finish,opts;const {dom,panel}=setup({todayLoader:options=>{opts=options;return new Promise(resolve=>finish=resolve);}});
 try{
  await tick();panel.querySelector('[data-action="refresh-today"]').click();assert.equal(panel.querySelector('[data-action="refresh"]').disabled,true);assert.equal(panel.querySelector('[data-action="cancel"]').disabled,false);
  panel.querySelector('[data-action="cancel"]').click();assert.equal(opts.signal.aborted,true);finish(pair);await tick();assert.deepEqual(cells(panel).slice(1),['—','—','—','—']);
  panel.querySelector('[data-action="refresh-today"]').click();panel.querySelector('[data-action="close"]').click();const before=panel.textContent;finish(pair);await tick();assert.equal(panel.textContent,before);assert.equal(dom.window.document.querySelector('section'),null);
 }finally{dom.window.close();}
});

test('main, continent and personal job handoff preserves the global 300 ms start gap',async()=>{
 const dom=new JSDOM('<div id="content_value"></div>',{url:base}),w=dom.window;let now=0;const starts=[],urls=[];
 w.game_data={player:{id:99,name:'Viewer'}};Object.defineProperty(w.performance,'now',{value:()=>now});
 const timers=new Map();let id=0;w.setTimeout=(fn,ms)=>{const key=++id;timers.set(key,fn);now+=ms;queueMicrotask(()=>{if(timers.delete(key))fn();});return key;};w.clearTimeout=key=>timers.delete(key);
 w.fetch=async url=>{starts.push(now);urls.push(url);return mockResponse(url);};
 mount(w,{read:async()=>null,write:async()=>{}},async options=>{await options.fetch(base+'&type=scavenge');now+=100;return [row];},options=>source.loadPersonalToday({...options,wait:async ms=>{now+=ms;}}));
 const panel=w.document.querySelector('section');
 const interval=panel.querySelector('[data-field="request-interval"]');interval.value='300';interval.dispatchEvent(new w.Event('change'));
 try{
  await panel.querySelector('[data-action="load"]').onclick();
  assert.ok(panel.querySelector('[data-field="continent"] option[value="55"]'),'successful map load adds K55');
  await panel.querySelector('[data-action="refresh-today"]').onclick();
  assert.deepEqual(starts,Array.from({length:1+mapPaths.length+3},(_,i)=>i*300));
  assert.deepEqual(urls.slice(1,1+mapPaths.length),mapPaths.map(path=>new URL(path,base).href));
 }
 finally{w.close();}
});

test('late cache hydration keeps the explicit personal result without another read',async()=>{
 let finishRead,calls=0;
 const {dom,panel}=setup({native:true,cache:{read:()=>new Promise(resolve=>finishRead=resolve),write:async()=>{}},todayLoader:async()=>{calls++;return pair;}});
 try{
  panel.querySelector('[data-action="refresh-today"]').click();await tick();assert.equal(calls,1);
  finishRead({rows:[row],loadedAt:Date.now()});await tick();await tick();assert.equal(calls,1);assert.deepEqual(cells(panel),['Actual viewer','5','3','11','2']);
 }finally{dom.window.close();}
});

test('a valid fresh personal pair survives a later historical-source failure',async()=>{
 const {dom,panel}=setup({loader:async options=>{
  options.onFirstPage({type:'scavenge',document:new JSDOM(html('scavenge',2)).window.document});
  options.onFirstPage({type:'loot_res',document:new JSDOM(html('loot_res',3)).window.document});
  options.onFirstPage({type:'loot_vil',document:new JSDOM(html('loot_vil',11)).window.document});
  throw Error('later ranking page failed');
 }});
 try{await tick();panel.querySelector('[data-action="refresh"]').click();await tick();assert.match(panel.querySelector('[role="status"]').textContent,/later ranking page failed/);assert.deepEqual(cells(panel),['Actual viewer','5','3','11','2']);}
 finally{dom.window.close();}
});

test('a cancelled full refresh ignores late personal callbacks and cannot present a partial pair',async()=>{
 let options,finish;const {dom,panel}=setup({loader:opts=>{options=opts;return new Promise(resolve=>finish=resolve);}});
 try{
  await tick();panel.querySelector('[data-action="refresh"]').click();options.onFirstPage({type:'scavenge',document:new JSDOM(html('scavenge',2)).window.document});
  panel.querySelector('[data-action="cancel"]').click();options.onFirstPage({type:'loot_res',document:new JSDOM(html('loot_res',3)).window.document});finish([row]);await tick();
  assert.deepEqual(cells(panel).slice(1),['—','—','—','—']);assert.match(panel.querySelector('[data-role="today-status"]').textContent,/Unavailable/);
 }finally{dom.window.close();}
});

test('resource-only world refresh fetches just the missing personal village page without caching its count',async()=>{
 let written,personalCalls=0;const requests=[];
 const {dom,panel}=setup({cache:{read:async()=>({rows:[row],loadedAt:Date.now()}),write:async(...args)=>{written=args;}},loader:async options=>{
  assert.equal(options.includeVillages,false);
  for(const [type,value] of [['scavenge',2],['loot_res',3]])options.onFirstPage({type,document:new JSDOM(html(type,value)).window.document});
  return [{...row,villages:0,villagesDate:'—'}];
 },todayLoader:options=>{personalCalls++;assert.deepEqual([...options.initialValues.keys()],['scavenge','loot_res']);return source.loadPersonalToday(options);}});
 dom.window.fetch=async url=>{requests.push(url);return mockResponse(url,99);};
 try{
  await tick();const include=panel.querySelector('[data-field="include-villages"]');include.checked=false;include.dispatchEvent(new dom.window.Event('change'));await tick();
  await panel.querySelector('[data-action="refresh"]').onclick();
  assert.equal(personalCalls,1);assert.deepEqual(requests.map(url=>new URL(url).pathname),['/game.php',...mapPaths]);assert.equal(new URL(requests[0]).searchParams.get('type'),'loot_vil');
  assert.deepEqual(cells(panel),['Actual viewer','5','3','99','2']);assert.match(panel.querySelector('[role="status"]').textContent,/Complete/);
  assert.equal(written[3].includeVillages,false);assert.equal(written[1][0].villages,0);
  const ranking=panel.querySelector('[data-role="ranking-table"]');
  const villageColumn=[...ranking.querySelectorAll('thead th')].findIndex(th=>th.textContent==='Villages plundered');
  assert.equal(ranking.querySelector('tbody tr').cells[villageColumn].textContent,'Not loaded');
 }finally{dom.window.close();}
});

test('failed personal village supplement does not discard a valid resource-only world ranking',async()=>{
 let writes=0,reads=0;
 const {dom,panel}=setup({cache:{read:async()=>({rows:[row],loadedAt:Date.now()}),write:async()=>{writes++;}},loader:async options=>{
  for(const type of ['scavenge','loot_res'])options.onFirstPage({type,document:new JSDOM(html(type,1)).window.document});return [row];
 },todayLoader:options=>{let now=0;return source.loadPersonalToday({...options,clock:()=>now,wait:async ms=>{now+=ms;}});}});
 dom.window.fetch=async url=>{if(new URL(url).pathname==="/game.php")reads++;return {ok:false,status:503};};
 try{
  await tick();const include=panel.querySelector('[data-field="include-villages"]');include.checked=false;include.dispatchEvent(new dom.window.Event('change'));await tick();await panel.querySelector('[data-action="refresh"]').onclick();
  assert.equal(reads,3);assert.equal(writes,1);assert.match(panel.querySelector('[role="status"]').textContent,/Complete/);assert.deepEqual(cells(panel).slice(1),['—','—','—','—']);assert.match(panel.querySelector('[data-role="today-status"]').textContent,/Unavailable.*503/);
 }finally{dom.window.close();}
});

test('cancellation during the single personal village supplement stops the complete-world cache commit',async()=>{
 let writes=0,started=false;
 const {dom,panel}=setup({cache:{read:async()=>({rows:[row],loadedAt:Date.now()}),write:async()=>{writes++;}},loader:async options=>{
  for(const type of ['scavenge','loot_res'])options.onFirstPage({type,document:new JSDOM(html(type,1)).window.document});return [row];
 },todayLoader:options=>source.loadPersonalToday(options)});
 dom.window.fetch=(url,{signal})=>new Promise((resolve,reject)=>{started=true;signal.addEventListener('abort',()=>reject(Error('supplement aborted')),{once:true});});
 try{
  await tick();const include=panel.querySelector('[data-field="include-villages"]');include.checked=false;include.dispatchEvent(new dom.window.Event('change'));await tick();panel.querySelector('[data-action="refresh"]').click();await tick();assert.equal(started,true);
  assert.equal(panel.querySelector('[data-action="refresh"]').disabled,true);assert.equal(panel.querySelector('[data-action="refresh-today"]').disabled,true);
  panel.querySelector('[data-action="cancel"]').click();await tick();assert.equal(writes,0);assert.match(panel.querySelector('[role="status"]').textContent,/Cancelled/);assert.deepEqual(cells(panel).slice(1),['—','—','—','—']);
 }finally{dom.window.close();}
});
