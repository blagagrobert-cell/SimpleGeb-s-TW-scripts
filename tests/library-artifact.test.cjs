const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {JSDOM}=require('jsdom'),{buildLibrary}=require('../tools/build-library.cjs');
const {IDBFactory}=require('fake-indexeddb');
const artifactPath='scripts/library/combined-records.js',artifact=fs.readFileSync(artifactPath,'utf8'),source=require('../'+artifactPath);
const base='https://zz1.tribalwars.works/game.php?screen=ranking&mode=in_a_day';
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function html(type){return `<select>${['scavenge','loot_res','loot_vil'].map(t=>`<option value="${t}"${t===type?' selected':''}>${t}</option>`).join('')}</select><p>My score today: <b>10</b></p><table id="in_a_day_ranking_table"><tr>${'<th>x</th>'.repeat(5)}</tr></table><span id="serverDate">03/12/2026</span><span id="serverTime">12:00:00</span>`;}
test('checked Library generation is reproducible and contains no external/update code',()=>{
 assert.equal(buildLibrary(),artifact);
 assert.match(artifact,/UNAPPROVED/);assert.doesNotMatch(artifact,/api\.github|cdn\.jsdelivr|UPDATE_LAUNCH|LATEST_LAUNCH|updateLaunch|createElement\(['"]script/);
});
test('Library opening is local-only, ignores development preferences and retains explicit in-game controls',async()=>{
 const dom=new JSDOM('<div id="content_value"></div><table id="in_a_day_ranking_table"></table>',{url:base});let todayCalls=0,worldCalls=0,captured;
 try{
  dom.window.game_data={world:'zz1',player:{id:1,ally:0}};
  dom.window.indexedDB=new IDBFactory();dom.window.confirm=()=>true;
  dom.window.localStorage.setItem('sg-combined-records:settings:v1:https://zz1.tribalwars.works:zz1',JSON.stringify({version:1,pageSize:25,view:'players',tribeOnly:false,selectedTribe:'',includeVillages:true,requestDelay:25,requestMaximum:64}));
  dom.window.fetch=()=>{throw Error('Opening candidate must not read any page');};
  source.mount(dom.window,{read:async()=>null,write:async()=>{}},async options=>{worldCalls++;captured=options;return [];},async()=>{todayCalls++;return {total:20,loot:10,scavenge:10,villages:10,date:'2026-12-03',time:'12:00:00'};});
  await tick();const panel=dom.window.document.getElementById('sg-combined-records');
  assert.equal(todayCalls,0);assert.equal(worldCalls,0);assert.equal(panel.querySelector('[data-action="update"]'),null);
  assert.deepEqual([...panel.querySelector('[data-field="request-interval"]').options].map(o=>o.value),['300','100','50','25']);
  assert.deepEqual([...panel.querySelector('[data-field="maximum-requests"]').options].map(o=>o.value),['64','32','18','6','3']);
  assert.equal(panel.querySelector('[data-field="request-interval"]').value,'50');assert.equal(panel.querySelector('[data-field="maximum-requests"]').value,'32');
  panel.querySelector('[data-action="refresh-today"]').click();await tick();assert.equal(todayCalls,1);
  for(let i=0;i<30&&panel.querySelector('[data-action="load"]').disabled;i++)await tick();
  panel.querySelector('[data-action="load"]').click();for(let i=0;i<30&&!worldCalls;i++)await tick();assert.equal(worldCalls,1);assert.equal(captured.delay,50);assert.equal(captured.concurrency,32);
 }finally{dom.window.close();}
});
test('actual Library Today reader clamps direct fast callers to the fastest configured interval and reads same-origin pages',async()=>{
 let now=0;const starts=[];
 const result=await source.loadPersonalToday({url:base,delay:0,clock:()=>now,wait:async ms=>{now+=ms;},parseHTML:text=>new JSDOM(text).window.document,fetch:async(url,options)=>{
  assert.equal(new URL(url).origin,new URL(base).origin);assert.equal(options.credentials,'same-origin');starts.push(now);return {ok:true,url,text:async()=>html(new URL(url).searchParams.get('type'))};
 }});
 assert.deepEqual(starts,[0,25,50]);assert.equal(result.total,20);
});
test('Library reader rejects invalid intervals instead of bypassing the configured interval floor',async()=>{
 for(const delay of [NaN,Infinity,-1])for(const reader of [source.loadRankings,source.loadPersonalToday])await assert.rejects(reader({url:base,delay}),/Invalid request interval/);
});
test('actual Library ranking pool clamps fast direct callers and preserves complete output',async()=>{
 function rankingDocument({type,requested}){
  const offset=Math.min(requested,2475),anchor=id=>({getAttribute:()=>`?screen=info_player&id=${id}`,classList:[],textContent:`P${id}`});
  const rows=Array.from({length:25},(_,i)=>({querySelector:()=>null,children:[{textContent:String(offset+i+1)},{querySelector:()=>anchor(offset+i+1)},{querySelector:()=>null},{textContent:String(10000-offset-i)},{textContent:'yesterday'}].map(cell=>({tagName:'TD',...cell}))}));
  const next=offset<2475?[{getAttribute:()=>`?screen=ranking&mode=in_a_day&type=${type}&offset=${offset+25}`}]:[];
  const header={querySelector:selector=>selector==='th'?{}:null,children:Array.from({length:5},()=>({tagName:'TH'}))};
  const table={querySelectorAll:s=>s==='tr:first-child th'?header.children:[header,...rows],nextElementSibling:{tagName:'TABLE',querySelector:()=>null,querySelectorAll:()=>next}};
  return {querySelector:s=>s==='#in_a_day_ranking_table'?table:null,querySelectorAll:s=>s==='select'?[{value:type,querySelector:()=>({})}]:[]};
 }
 async function run(concurrency,delay){
  let now=0,active=0,peak=0,done=false,value,error;const events=[],starts=[];
  const wait=ms=>new Promise(resolve=>events.push({time:now+ms,resolve}));
  const loading=source.loadRankings({url:base,concurrency,delay,clock:()=>now,wait,parseHTML:text=>rankingDocument(JSON.parse(text)),fetch:async(url,options)=>{
   assert.equal(new URL(url).origin,new URL(base).origin);assert.equal(options.credentials,'same-origin');starts.push(now);active++;peak=Math.max(peak,active);
   return {ok:true,url,text:async()=>{await wait(10000);active--;const u=new URL(url);return JSON.stringify({type:u.searchParams.get('type'),requested:Number(u.searchParams.get('offset'))});}};
  }}).then(result=>{value=result;done=true;},err=>{error=err;done=true;});
  for(let rounds=0;!done;rounds++){
   assert.ok(rounds<1000,'ranking simulation must settle');await tick();if(done)break;
   events.sort((a,b)=>a.time-b.time);assert.ok(events.length,'reader must schedule work');now=events[0].time;
   while(events[0]?.time===now)events.shift().resolve();
  }
  await loading;if(error)throw error;
  assert.equal(peak,Math.min(concurrency,64));assert.equal(active,0);assert.ok(starts.slice(1).every((time,i)=>time-starts[i]>=Math.max(delay,25)));assert.equal(value.length,2500);
  return value;
 }
 assert.deepEqual(await run(128,0),await run(32,50));
});
