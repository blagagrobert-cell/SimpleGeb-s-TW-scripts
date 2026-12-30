#!/usr/bin/env node
'use strict';
// Offline integration against the submitted standalone bytes; never imports development output.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{spawnSync}=require('node:child_process');
const {JSDOM}=require('jsdom'),{IDBFactory}=require('fake-indexeddb');
const root=path.resolve(__dirname,'..'),version=require('../package.json').version;
const packet=path.join(root,'docs/submissions/tribal-chronicle-v'+version);
const manifestPath=path.join(packet,'candidate.json');
const args=process.argv.slice(2);assert.ok(args.length===0 || args.length===2&&args[0]==='--artifact','Usage: node tools/validate-submission.cjs [--artifact path]');
let artifactPath,expected;
const started=performance.now(),cpuStart=process.cpuUsage(),log=[],cases=[];
const report={schema:'combined-daily-records-offline-validation/v1',candidateManifest:path.relative(root,manifestPath),artifact:{},environment:{node:process.version,platform:process.platform,arch:process.arch,jsdom:require('jsdom/package.json').version,fakeIndexedDB:JSON.parse(fs.readFileSync(path.join(root,'node_modules/fake-indexeddb/package.json'),'utf8')).version},command:'node tools/validate-submission.cjs'+(args.length?' --artifact '+args[1]:''),scope:'OFFLINE synthetic integration; no real game/server/browser compatibility claim',cases,limitations:['This tool does not read or assess Beta zz1 in-game rules; see submission requirements for separately recorded review.','No authenticated game access or live requests; no live performance, language/world compatibility, permission or approval verified.','Synthetic HTML, fake-indexeddb and jsdom are controlled substitutes, not a real browser/game.','Fixed 300 ms start spacing and a maximum of three simultaneous requests are candidate safeguards pending review. Independent Refresh today also awaits guidance.','Virtual pacing excludes wall-clock network time; offline process elapsed/CPU measurements are separate.']};
function say(value){log.push(value);console.log(value);}
const tick=()=>new Promise(resolve=>setImmediate(resolve));
async function until(check){for(let i=0;i<2000;i++){if(check())return;await tick();}assert.fail('UI did not settle within 2000 event-loop turns');}
async function check(name,run){const start=performance.now();const evidence=await run();cases.push({name,status:'passed',offlineElapsedMs:Math.round(performance.now()-start),...evidence});say('PASS '+name);}
const intervalMs=300,requestCap=3;
function minimumSpacing(starts){
 assert.ok(starts.length>1);
 return Math.min(...starts.slice(1).map((time,i)=>time-starts[i]));
}
// Record the panel's own monotonic start timestamp. Sampling again inside the
// fetch stub could include variable setup time or a pause by the test runner.
function observePanelStarts(w){
 const now=w.performance.now.bind(w.performance),starts=[];
 let last;
 w.performance.now=()=>{last=now();return last;};
 const fetch=w.fetch;
 w.fetch=(...args)=>{starts.push(last);return fetch(...args);};
 return starts;
}
const base='https://synthetic-world.invalid/game.php?village=88&screen=ranking&mode=in_a_day',types=['scavenge','loot_res','loot_vil'],players=3350,pages=134;
function ownHTML(type,time='0:08:43',date='03/12/2026') {return `<select>${types.map(t=>`<option value="${t}"${t===type?' selected':''}>${t}</option>`).join('')}</select><p>My score today: <b>${{scavenge:123,loot_res:456,loot_vil:7}[type]}</b></p><table id="in_a_day_ranking_table"><tr>${'<th>x</th>'.repeat(5)}</tr></table><span id="serverDate">${date}</span><span id="serverTime">${time}</span>`;}
function rankingHTML(type,offset,count=25){
 // Beyond-end requests simulate native terminal-page clamping. Distinct category orderings test ID joins.
 const actual=Math.min(offset,(pages-1)*25),scores={scavenge:100000,loot_res:200000,loot_vil:10000};
 const rows=Array.from({length:count},(_,i)=>{const ordinal=actual+i+1,id=type==='scavenge'?ordinal:players+1-ordinal,score=type==='scavenge'?scores[type]-2*id:scores[type]+id;return `<tr><td>${ordinal}</td><td><a href="?screen=info_player&id=${id}">Synthetic Player ${id}</a></td><td><a href="?screen=info_ally&id=${id%2?5:9}">Synthetic Tribe ${id%2?5:9}</a></td><td>${score}</td><td>03.12.2026</td></tr>`;}).join('');
 const next=actual<(pages-1)*25?`<a href="?screen=ranking&mode=in_a_day&type=${type}&offset=${actual+25}">next</a>`:'';
 return `<select>${types.map(t=>`<option value="${t}"${t===type?' selected':''}>${t}</option>`).join('')}</select><table id="in_a_day_ranking_table"><tr>${'<th>x</th>'.repeat(5)}</tr>${rows}</table><table><tr><td>${next}</td></tr></table>`;
}
function scheduler(){let now=0;const events=[];return {clock:()=>now,wait:(ms,signal)=>new Promise((resolve,reject)=>{if(signal?.aborted)return reject(Error('Loading cancelled.'));const event={time:now+ms,resolve:()=>{signal?.removeEventListener('abort',cancel);resolve();}};const cancel=()=>{const index=events.indexOf(event);if(index>=0)events.splice(index,1);reject(Error('Loading cancelled.'));};signal?.addEventListener('abort',cancel,{once:true});events.push(event);}),async drive(promise){let done=false,value,error;promise.then(v=>{value=v;done=true;},e=>{error=e;done=true;});for(let i=0;!done;i++){assert.ok(i<20000,'virtual simulation must settle');await tick();if(done)break;events.sort((a,b)=>a.time-b.time);assert.ok(events.length,'reader stalled without scheduled work');now=events[0].time;while(events[0]?.time===now)events.shift().resolve();}if(error)throw error;assert.equal(events.length,0,'no leftover virtual timers');return value;}};}
function change(dom,element,value){if(element.type==='checkbox')element.checked=value;else element.value=value;element.dispatchEvent(new dom.window.Event('change'));}
function sortRanking(panel,key,direction){
 const currentTable=()=>panel.querySelector('[data-role="ranking-table"]');
 const selector=`thead button[data-sort="${key}"]`;
 const button=currentTable().querySelector(selector);
 assert.ok(button,'sortable '+key+' header');
 button.click();
 // Rendering replaces the table, so inspect the active header and rows after each click.
 const table=currentTable();
 assert.equal(table.querySelector(selector).closest('th').getAttribute('aria-sort'),direction);
 return [...table.tBodies[0].rows];
}
const recordDates={scavenge:'01.12.2026',loot_res:'02.12.2026',loot_vil:'03.12.2026'};
function smallRanking(type,offset,count,next,defect,standings){
 const records=Array.from({length:count},(_,i)=>{
  const position=offset+i+1,id=standings?.[position-1].id??position;
  const rank=defect==='tied successor'?offset+1:defect==='rank gap'&&i===1?position+1:standings?.[position-1].rank??position;
  if(defect==='missing middle row'&&i===Math.floor(count/2))return '';
  return `<tr><td>${rank}</td><td><a href="?screen=info_player&id=${id}">Player ${id}</a></td><td></td><td>${standings?.[position-1].score??100-id}</td><td>${recordDates[type]}</td></tr>`;
 }).join('');
 const rows=defect==='notice'?'<tr><td colspan="5">Temporarily unavailable</td></tr>':defect==='empty'?'':records;
 const link=next?`<a href="?screen=ranking&mode=in_a_day&type=${type}&offset=${next}${defect==='invalid offset'?'x':''}">Next</a>`:'';
 return `<select><option selected value="${type}"></option></select><table id="in_a_day_ranking_table"><tr>${'<th>x</th>'.repeat(5)}</tr>${rows}</table><table><tr><td>${link}</td></tr></table>`;
}
function singlePlayerResponse(url){
 const {pathname,searchParams}=new URL(url);
 const body=pathname==='/game.php'?smallRanking(searchParams.get('type'),0,1,null):
  pathname==='/map/village.txt'?'1,Town,503,504,1,152,1':pathname==='/map/player.txt'?'1,One,0,1,152,1':'1,1,20';
 return {ok:true,status:200,url,text:async()=>body};
}
async function checkPlayerScores(source,worldExports){
 const database=new IDBFactory(),requests=[];
 const exportsByPath={
  '/map/player.txt':'2,Two,8,1,12345,1\n1,One,8,1,0,2\n',
  '/map/kill_att.txt':'1,2,240\n2,1,120\n',
  '/map/kill_def.txt':'1,2,131\n2,1,63\n',
  '/map/kill_sup.txt':'1,1,5\n2,2,0\n',
  // Use totals different from the three components to prove that kill_all is read independently.
  '/map/kill_all.txt':'1,2,387\n2,1,211\n',
  '/map/village.txt':'1,Town,555,555,1,1,0\n2,Other,600,551,2,1,0'
 };
 assert.deepEqual(worldExports,Object.keys(exportsByPath));
 const previous=[
  {points:9,oda:110,odd:63,ods:0,odTotal:180},
  {points:12340}, // Older snapshots can contain points only.
  {points:1,oda:2,odd:3,ods:4,odTotal:9} // The new exports omit this player.
 ].map((scores,i)=>({id:String(i+1),name:'Player '+(i+1),scavenge:99-i,loot:99-i,total:198-2*i,villages:99-i,
  scavengeDate:recordDates.scavenge,lootDate:recordDates.loot_res,villagesDate:recordDates.loot_vil,...scores}));
 const scoreKeys=['points','oda','odd','ods','odTotal'];
 const expected=[[0,120,63,5,211],[12345,240,131,0,387],[null,null,null,null,null]];
 const changes=[['-9','+10','0','+5','+31'],['+5',null,null,null,null],[null,null,null,null,null]];
 for(const restoring of [false,true]){
  const dom=new JSDOM('<span id="rank_points">4321</span><div id="content_value"></div>',{url:base});
  const win=dom.window;
  win.indexedDB=database;win.confirm=()=>true;
  win.game_data={player:{id:1,ally:0},village:{x:552,y:551},world:'synthetic'};
  let mapProgress;
  win.fetch=async(url,options)=>{
   const u=new URL(url),type=u.searchParams.get('type');
   requests.push({url,credentials:options.credentials});
   if(u.pathname==='/map/village.txt'){
    mapProgress={
     status:win.document.querySelector('[data-role="status-copy"] [role="status"]').textContent,
     cancellable:!win.document.querySelector('[data-action="cancel"]').hidden
    };
   }
   const body=u.pathname==='/game.php'?smallRanking(type,0,3,null):exportsByPath[u.pathname];
   return {ok:true,status:200,url,text:async()=>body};
  };
  try{
   const starts=observePanelStarts(win);
   const cache=source.createRankingCache(win);
   if(!restoring)await cache.write(base,previous,Date.now()-3600000,{complete:true,includeVillages:true});
   source.mount(win);
   const panel=win.document.getElementById('sg-combined-records');
   await until(()=>panel.querySelector('[data-role=ranking-table] tbody tr'));
   if(!restoring){
    const refresh=panel.querySelector('[data-action="refresh"]');
    await until(()=>!refresh.disabled);
    assert.equal(requests.length,0);
    // Await the real Full action, including the map tail and the final save.
    await refresh.onclick();
    assert.ok(minimumSpacing(starts.slice(types.length-1))>=intervalMs,'Full must pace every export from the last ranking start');
    assert.ok(panel.querySelector('[data-action="cancel"]').hidden,'map export work must have settled');
    assert.equal(mapProgress?.cancellable,true);
    assert.match(mapProgress.status,/Ranking saved.*Updating the map/i);
    assert.doesNotMatch(mapProgress.status,/Complete:/);
    assert.match(panel.querySelector('[data-role="status-copy"] [role="status"]').textContent,/^Complete: 3 players/);
    assert.equal(panel.querySelector('[data-action="refresh"]').disabled,true);
   }
   assert.equal(requests.length,types.length+worldExports.length,'one request per category and export, none on reopening');
   assert.equal(panel.querySelector('[data-role="header"] [data-role="signature"]').textContent,'Made by Simple Geb');
   assert.equal(panel.querySelector('[data-role="page-points"]'),null);
   const table=panel.querySelector('[data-role="ranking-table"]');
   const headers=[...table.tHead.rows[0].cells].map(cell=>cell.querySelector('button[data-sort]').textContent.trim());
   assert.deepEqual(headers,['Rank','Points','Player','Tribe','Combined','Plundered','Villages plundered','Scavenged','ODA','ODD','ODS','OD total']);
   const cached=await cache.read(base);
   assert.deepEqual(cached.rows.map(row=>[row.id,row.rank,row.total]),[['1',1,198],['2',2,196],['3',3,194]]);
   assert.deepEqual(cached.rows.map(row=>scoreKeys.map(key=>row[key]??null)),expected);
   assert.deepEqual(cached.previous.rows.map(row=>scoreKeys.map(key=>row[key]??null)),previous.map(row=>scoreKeys.map(key=>row[key]??null)));
   const rendered=[...table.tBodies[0].rows];
   assert.equal(rendered.length,expected.length);
   rendered.forEach((row,i)=>{
    assert.equal(row.cells[2].textContent,'Player '+(i+1));
    scoreKeys.forEach((key,j)=>{
     const cell=row.cells[[1,8,9,10,11][j]];
     assert.equal(cell.firstChild.textContent.trim(),expected[i][j]?.toLocaleString()??'—',key+' score');
     assert.equal(cell.querySelector(`[data-role="${key}-change"]`)?.textContent.trim()??null,changes[i][j],key+' change');
    });
   });
   assert.equal(rendered[0].querySelector('[data-role=odd-change]').dataset.unchanged,'true');
   assert.equal(rendered[0].querySelector('[data-role=oda-change]').dataset.unchanged,undefined);
   assert.match(rendered[0].cells[4].textContent,/198 \(100%\)/);
   const first=cached.rows[0];
   assert.deepEqual([first.lootDate,first.villagesDate,first.scavengeDate],[recordDates.loot_res,recordDates.loot_vil,recordDates.scavenge]);
   for(const [column,date] of [[5,first.lootDate],[6,first.villagesDate],[7,first.scavengeDate]]){
    const button=rendered[0].cells[column].querySelector('button[data-record-date]');
    assert.ok(button,headers[column]+' has a date control');
    button.focus();
    const tooltip=panel.querySelector('[data-role="record-date"][role="tooltip"]');
    assert.ok(!tooltip.hidden&&tooltip.textContent.includes(date),headers[column]+' reveals its own date');
    if(column!==6){
     assert.doesNotMatch(button.textContent,/%/);
     assert.match(tooltip.textContent,/100% of player leader/);
    }
    button.blur();
   }
   const order=(key,direction)=>sortRanking(panel,key,direction).map(row=>[row.cells[0].firstChild.textContent,row.cells[2].textContent]);
   const rankOrder=[['1','Player 1'],['2','Player 2'],['3','Player 3']];
   // Player 2 has 12,345 points, Player 1 has zero and Player 3 is missing.
   assert.deepEqual(order('points','descending'),[rankOrder[1],rankOrder[0],rankOrder[2]]);
   assert.deepEqual(order('points','ascending'),rankOrder);
   assert.deepEqual(order('rank','ascending'),rankOrder);
   assert.ok(panel.querySelector('h2').textContent.startsWith('Tribal Chronicle v'+version));
   const picker=panel.querySelector('[data-role=column-picker]');
   const pointsHeader=panel.querySelector('[data-sort=points]').closest('th');
   picker.querySelector('[data-column=points]').click();
   assert.ok(pointsHeader.hidden);
   picker.querySelector('[data-action=reset-columns]').click();
   assert.ok(!pointsHeader.hidden);
   const toggleToday=panel.querySelector('[data-action=toggle-today]');
   const todayBody=panel.querySelector('[data-role=today-body]');
   toggleToday.click();
   assert.ok(todayBody.hidden);
   assert.equal(toggleToday.getAttribute('aria-expanded'),'false');
   toggleToday.click();
   assert.ok(!todayBody.hidden);
   assert.equal(requests.length,types.length+worldExports.length,'sorting and layout changes must stay local');
   const graphButton=panel.querySelector('[data-action=player-history]');
   assert.equal(graphButton.parentElement.firstElementChild,graphButton);
   assert.equal(graphButton.nextElementSibling.tagName,'A');
   graphButton.click();
   await until(()=>panel.querySelector('[data-role=history-chart]'));
   const details=panel.querySelector('[data-role=player-history]');
   assert.equal(details.querySelector('[data-metric=points] [data-days="0"]').textContent,'0');
   assert.equal(details.querySelector('[data-field=history-range]').value,'1');
   const points=details.querySelectorAll('circle[data-index]');
   assert.equal(points.length,2);
   const step=()=>details.querySelector('[data-role=history-step]').textContent;
   assert.equal(step(),'-9');
   points[0].dispatchEvent(new win.MouseEvent('pointermove',{bubbles:true}));
   assert.equal(step(),'');
   points[1].dispatchEvent(new win.MouseEvent('click',{bubbles:true}));
   assert.equal(step(),'-9');
   change(dom,details.querySelector('[data-field=history-metric]'),'odTotal');
   assert.equal(details.querySelector('[data-role=history-reading] strong').textContent,'211');
   change(dom,details.querySelector('[data-field=history-metric]'),'oda');
   change(dom,details.querySelector('[data-field=history-range]'),'7');
   assert.equal(details.querySelector('[data-role=history-reading] strong').textContent,'120');
   panel.querySelectorAll('[data-action=player-history]')[1].click();
   await until(()=>panel.querySelector('[data-role=history-chart]'));
   const nextGraph=panel.querySelector('[data-role=player-history]');
   assert.equal(nextGraph.querySelector('[data-field=history-metric]').value,'oda');
   assert.equal(nextGraph.querySelector('[data-field=history-range]').value,'7');
   assert.equal(nextGraph.querySelector('[data-role=history-baseline] strong').textContent,'7d');
   assert.equal(nextGraph.querySelector('[data-role=history-reading] strong').textContent,'240');
   nextGraph.querySelector('[data-action=close-player-history]').click();
   assert.equal(requests.length,types.length+worldExports.length,'player history must stay local');
   const selectField=(field,value)=>change(dom,panel.querySelector('[data-field="'+field+'"]'),value);
   const button=key=>panel.querySelector('[data-action="'+key+'"]');
   const stars=()=>panel.querySelectorAll('[data-action=favorite]');
   const names=()=>[...panel.querySelectorAll('.sg-player a')].map(a=>a.textContent);
   assert.equal(stars()[0].closest('td').cellIndex,0,'star in the first column');
   stars()[0].click();stars()[1].click();
   selectField('gains','points');
   assert.deepEqual(names(),['Player 2','Player 1','Player 3'],'gains then losses then missing');
   selectField('view','favorites');
   assert.deepEqual(names(),['Player 2','Player 1']);
   button('compare-players').click();
   panel.querySelector('[data-field=compare-player]').click();
   button('compare-self').click();
   button('show-comparison').click();
   await until(()=>panel.querySelector('[data-role=comparison-chart]'));
   assert.equal(panel.querySelector('[data-field=comparison-metric]').value,'oda');
   assert.deepEqual([...panel.querySelectorAll('[data-role=comparison-latest]')].map(n=>n.textContent),['240','120']);
   selectField('comparison-metric','points');
   assert.deepEqual([...panel.querySelectorAll('[data-role=comparison-latest]')].map(n=>n.textContent),[(12345).toLocaleString(),'0']);
   button('player-history').click();
   await until(()=>panel.querySelector('[data-role=history-chart]'));
   const graphChoice=key=>panel.querySelector('[data-field="'+key+'"]').value;
   const comparisonGraph=panel.querySelector('[data-role=comparison-chart]');
   comparisonGraph.dispatchEvent(new win.KeyboardEvent('keydown',{key:'End'}));
   assert.deepEqual([...panel.querySelectorAll('[data-role=comparison-step]')].map(n=>n.textContent),['+5','-9']);
   selectField('history-range','30');
   selectField('history-metric','oda');
   assert.equal(graphChoice('comparison-range'),'30');
   assert.equal(graphChoice('comparison-metric'),'oda');
   assert.deepEqual([...panel.querySelectorAll('[data-role=comparison-latest]')].map(n=>n.textContent),['240','120']);
   selectField('comparison-metric','points');
   selectField('comparison-range','7');
   assert.equal(graphChoice('history-metric'),'points');
   assert.equal(graphChoice('history-range'),'7');
   button('close-player-history').click();
   selectField('view','players');
   panel.querySelector('[data-field=compare-player][data-id="3"]').click();
   await until(()=>panel.querySelector('[data-role=comparison-legend] tr[data-player="3"]'));
   assert.equal(graphChoice('comparison-metric'),'points');
   assert.equal(graphChoice('comparison-range'),'7');
   button('compare-players').click();
   selectField('view','favorites');
   stars()[0].click();assert.deepEqual(names(),['Player 1']);
   stars()[0].click();assert.deepEqual(names(),[]);
   selectField('view','players');selectField('gains','');
   assert.deepEqual(names(),['Player 1','Player 2','Player 3']);
   assert.equal(requests.length,types.length+worldExports.length,'favorites, gains and comparison must stay local');
   const area=panel.querySelector('[data-field="continent"]');
   const toggle=panel.querySelector('[data-field="distance-enabled"]');
   const radius=panel.querySelector('[data-field="distance"]');
   await until(()=>!toggle.disabled);
   assert.equal(area.querySelector('[value="distance"]'),null);
   assert.equal(toggle.type,'checkbox');
   assert.equal(toggle.checked,false);
   assert.equal(radius.disabled,true);
   change(dom,area,'55');
   toggle.click();
   assert.equal(radius.disabled,false);
   assert.equal(area.value,'55');
   const distance=panel.querySelector('td[data-role="distance"]');
   assert.equal(distance.textContent,'5.00');
   assert.equal(distance.parentNode.cells[2].textContent,'Player 1');
   radius.value='4.99';radius.dispatchEvent(new win.Event('change'));
   assert.equal(panel.querySelectorAll('td[data-role="distance"]').length,0);
   toggle.click();
   assert.equal(radius.disabled,true);
   assert.equal(area.value,'55');
   assert.equal(panel.querySelector('td[data-role="distance"]'),null);
   assert.equal(panel.querySelectorAll('[data-role="ranking-table"] tbody tr').length,1);
   change(dom,area,'');
   assert.equal(panel.querySelectorAll('[data-role="ranking-table"] tbody tr').length,3);
   change(dom,radius,'50');
   toggle.click();
   const ranks=()=>[...panel.querySelectorAll('[data-role="ranking-table"] tbody tr')]
    .map(tr=>[tr.cells[2].textContent,tr.cells[0].firstChild.textContent]);
   assert.deepEqual(ranks(),[['Player 1','1'],['Player 2','2']]);
   panel.querySelector('[data-field="search"]').value='Player 2';
   panel.querySelector('[data-action="search"]').click();
   assert.deepEqual(ranks(),[['Player 2','1']]);
   panel.querySelector('[data-action="clear-search"]').click();
   panel.querySelector('[data-filter="name"]').click();
   panel.querySelector('[data-bound="text"]').value='Player 2';
   panel.querySelector('[data-action="apply-column"]').click();
   assert.deepEqual(ranks(),[['Player 2','1']]);
   assert.equal(requests.length,types.length+worldExports.length,'dates and distance filters stay local');
  }finally{win.close();}
 }
 for(const req of requests){assert.equal(new URL(req.url).origin,new URL(base).origin);assert.equal(req.credentials,'same-origin');}
 assert.deepEqual(requests.slice(types.length).map(req=>req.url),worldExports.map(path=>new URL(path,base).href));
 // A separate world database exercises Quick on the frozen Library build without
 // resetting the full collection's persistent start record.
 const quickDom=new JSDOM('<div id="content_value"></div>',{url:base});
 const w=quickDom.window,quickPaths=[],hour=3600000,day=24*hour,stamp=Date.now()-2*hour;
 try{
  w.indexedDB=new IDBFactory();w.confirm=()=>true;
  w.fetch=async(url,options)=>{
   const route=new URL(url);
   assert.equal(route.origin,new URL(base).origin);assert.equal(options.credentials,'same-origin');
   quickPaths.push(route.pathname);
   return {ok:true,status:200,url,text:async()=>exportsByPath[route.pathname]};
  };
  const starts=observePanelStarts(w);
  const cache=source.createRankingCache(w);
  for(const days of [30,7,1,0]){
   const samples=previous.map(row=>({...row,points:days+5}));
   const tribeRoster=[['1','8',1,5,110,63,0,180],['2','9',1,5,null,null,null,null],['3','8',1,5,2,3,4,9]];
   await cache.write(base,samples,stamp-days*day,{complete:true,tribeRoster});
   await cache.writeTribeMap(base,{loadedAt:stamp-days*day,positions:{1:[555555],2:[600551],3:[500500]}});
  }
  source.mount(w);
  const panel=w.document.querySelector('#sg-combined-records'),quick=panel.querySelector('[data-action="quick-refresh"]');
  await until(()=>!quick.disabled);
  let promptText='';
  w.confirm=message=>{promptText=message;return false;};
  await quick.onclick();
  assert.match(promptText,/six public files/);assert.match(promptText,/next hour/);
  assert.equal((await source.createWorldRefreshGate(w).read()).nextAllowedAt,0);
  w.confirm=()=>true;
  assert.equal(quickPaths.length,0);
  await quick.onclick();
  assert.deepEqual(quickPaths,worldExports);
  assert.ok(minimumSpacing(starts)>=intervalMs,'Quick must pace every export, including the village map');
  assert.equal((await cache.read(base)).loadedAt,stamp);
  assert.equal((await cache.read(base)).rows[0].points,5);
  assert.equal((await cache.read(base)).quick.rows[0].points,0);
  for(const action of ['quick-refresh','refresh','refresh-continents'])assert.ok(panel.querySelector('[data-action="'+action+'"]').disabled);
  assert.match(panel.querySelector('[data-role="world-refresh"]').textContent,/Refresh in \d\d:\d\d:\d\d/);
  for(const days of [1,7,30,0]){
   change(quickDom,panel.querySelector('[data-field="comparison"]'),days?String(days):'full');
   await until(()=>panel.querySelector('[data-role="points-change"]')?.textContent.trim()===String(-days-5));
  }
  const view=panel.querySelector('[data-field=view]');
  const tribe=key=>panel.querySelector('[data-role="tribe-'+key+'"]');
  change(quickDom,view,'tribes');
  panel.querySelector('[data-action=tribe-performance]').click();
  await until(()=>tribe('points'));
  assert.equal(tribe('points').textContent,(12345).toLocaleString()+'+'+(12335).toLocaleString());
  assert.equal(tribe('stable').textContent,'-5');
  assert.equal(tribe('average').textContent,'-5');
  assert.equal(tribe('odTotal').firstChild.textContent,'598');
  assert.equal(tribe('owned').textContent,'2+1  −1');
  panel.querySelector('[data-action=tribe-breakdown]').click();
  assert.match(tribe('joined').textContent,/Player 2/);
  assert.match(tribe('left').textContent,/Player 3/);
  change(quickDom,view,'players');
  panel.querySelector('[data-role="record-info"]').open=true;
  panel.querySelector('[data-role="settings"]').open=true;
  const clear=panel.querySelector('[data-action="clear-history"]');
  await until(()=>!clear.disabled);
  assert.match(panel.querySelector('[data-role="coverage"]').textContent,/ODA 2 \/ 3/);
  assert.match(panel.querySelector('[data-role="periods"]').textContent,/30 days/);
  assert.match(panel.querySelector('[data-role="local-storage"]').textContent,/5 readings/);
  const gate=source.createWorldRefreshGate(w),before=await gate.read();
  w.confirm=message=>{assert.match(message,/cannot be undone/);return true;};
  await clear.onclick();
  const saved=await cache.read(base);
  assert.equal(saved.previous,undefined);assert.equal(saved.loadedAt,stamp);
  assert.equal(saved.quick.rows[0].points,0);
  assert.deepEqual(await gate.read(),before);
  assert.deepEqual(quickPaths,worldExports,'comparisons and cleanup are local');
 }finally{w.close();}
 return {rankingPages:3,worldExports,requestsOnRestore:0,scoresByPlayerId:scoreKeys,changesComparedWithPriorSnapshot:true,
  quickRefreshExports:quickPaths.length,fullAndQuickExportSpacingVerifiedMs:intervalMs,quickPreservesFullSnapshot:true,quickBlocksAllWorldActions:true,localHistoryPeriods:['24h','7d','30d','full'],
  declinedRefreshUsesNoAdmission:true,coverageAndHistorySummary:true,cleanupPreservesQuickFullAndCooldown:true,
  panelTitleVerified:true,columnVisibility:true,collapsibleToday:true,tribePerformance:true,tribeRosterMoves:true,tribeSameMembers:true,tribeVillageOwnership:true,
  starsInRankCell:true,historyPointChange:true,comparisonPointChange:true,
  combinedPercentageVisible:true,resourcePercentagesOnFocus:true,unchangedDeltasMarked:true,
  openChartsStayInSync:true,chartChoicesRetainedWhenAddingPlayer:true,
  favorites:true,biggestGains:true,playerComparison:true,playerHistoryChart:true,chartChoicesRetainedBetweenPlayers:true,historyRequests:0,pointsSortBothDirections:true,missingPointsLast:true,rankOrderRestored:true,sortRequests:0,
  independentODTotal:true,zeroDistinctFromMissing:true,olderSnapshotWithoutOD:true,recordDatesPreserved:true,recordDatesOnFocus:3,
  completionWaitsForMap:true,headerSignatureVerified:true,cachedDistanceFilterVerified:true,independentDistanceCheckbox:true,matchingSearchAndColumnRanks:true,resourceTotalsUnchanged:true,hourlyGuardActive:true};
}
async function main(){
 const candidate=JSON.parse(fs.readFileSync(manifestPath,'utf8'));expected=candidate.artifact.sha256;assert.match(expected,/^[a-f0-9]{64}$/);assert.match(candidate.sourceCommit,/^[a-f0-9]{40}$/);report.version=candidate.version;report.sourceCommit=candidate.sourceCommit;
 report.guidelines={status:'recorded separately; not assessed by this offline tool',...candidate.guidelines};report.liveRuntimeVerification=candidate.liveRuntimeVerification;
 artifactPath=path.resolve(root,args[1]||candidate.artifact.path);report.artifact={path:path.relative(root,artifactPath),expectedSha256:expected};
 const bytes=fs.readFileSync(artifactPath);report.artifact.sha256=crypto.createHash('sha256').update(bytes).digest('hex');assert.equal(report.artifact.sha256,expected,'artifact must match frozen bytes');
 const blob=spawnSync('git',['show',candidate.sourceCommit+':'+candidate.artifact.path],{cwd:root,maxBuffer:2*1024*1024});assert.equal(blob.status,0,'source commit artifact must be readable from local Git');assert.equal(crypto.createHash('sha256').update(blob.stdout).digest('hex'),expected,'source commit blob must match the frozen artifact');report.artifact.sourceGitBlobVerified=true;
 const artifact=bytes.toString('utf8');const source=require(artifactPath);let blockedNetwork=0;
 global.fetch=async()=>{blockedNetwork++;throw Error('Real network forbidden in offline validator');};
 for(const mod of ['node:http','node:https'])for(const method of ['request','get'])require(mod)[method]=()=>{blockedNetwork++;throw Error('Real network forbidden in offline validator');};
 assert.equal(candidate.version,version);
 assert.equal(candidate.name,'Tribal Chronicle');
 const profile=candidate.requestProfile;
 assert.equal(profile.defaultStartIntervalMs,intervalMs);
 assert.equal(profile.defaultConcurrentRequests,requestCap);
 assert.deepEqual(profile.startIntervalOptionsMs,[intervalMs]);
 assert.deepEqual(profile.concurrencyOptions,[requestCap]);
 assert.equal(profile.minimumStartIntervalMs,intervalMs);
 assert.equal(profile.maximumConcurrentRequests,requestCap);
 assert.equal(profile.worldCollectionIntervalMs,3600000);
 assert.equal(profile.maximumCountProbesPerCategory,0);
 assert.equal(profile.firstPageRecheck,true);
 assert.equal(profile.maximumAdjacentEndChecksPerCategory,1);
 assert.equal(profile.maximumActiveCollectionsPerOrigin,1);
 assert.equal(profile.unexpectedEmptyFirstPageUsesSharedRecheck,true);
 assert.equal(profile.interiorReplacementRequiresStableRanks,true);
 assert.equal(profile.suspiciousFinalPageUsesSharedRecheck,true);
 assert.equal(profile.protectsExistingPositiveRecords,true);
 assert.equal(profile.retriesFailedBaselineRead,true);
 assert.equal(profile.rechecksAccessBeforeWorldCommit,true);
 assert.equal(profile.refreshesFullBaseline,true);
 assert.equal(profile.checksSharedRecordCoverage,true);
 assert.equal(profile.respectsFallbackBackoff,true);
 assert.equal(profile.marksUnverifiedPartialScores,true);
 assert.equal(profile.freshestSharedFullCoverage,true);
 assert.equal(profile.stopsOnRedirect,true);
 assert.deepEqual(profile.sharedRankingRechecks,{resources:2,withVillages:3});
 assert.equal(profile.maximumRechecksPerCategoryOffset,1);
 assert.equal(profile.verifiesBoundaryShifts,true);
 assert.equal(profile.pairsReadyNeighbours,true);
 assert.equal(profile.attemptsPerRecheck,1);
 assert.equal(profile.maximumAttemptsPerExport,2);
 assert.equal(profile.localSaveRetryRequests,0);
 assert.equal(profile.partialRankingStorage,true);
 assert.equal(profile.quickFallbackWithinCollection,true);
 assert.ok(artifact.startsWith('/* Simple Geb — Tribal Chronicle v'+version+'\n'));
 await check('frozen artifact identity and external updater exclusion',async()=>{assert.match(artifact,/UNAPPROVED/);assert.doesNotMatch(artifact,/api\.github|cdn\.jsdelivr|UPDATE_LAUNCH|LATEST_LAUNCH|updateLaunch|createElement\(['"]script/);return {sha256:expected,externalHostAndUpdaterSignaturesAbsent:true};});
 await check('actual Library hourly world admission persists and serializes tabs',async()=>{
  const indexedDB=new IDBFactory(),hour=3600000;let now=1000;const surface={location:{href:base},indexedDB};
  const gate=()=>source.createWorldRefreshGate(surface,hour,()=>now);
  assert.equal((await gate().read()).nextAllowedAt,0);const competing=await Promise.allSettled([gate().claim(),gate().claim()]);assert.equal(competing.filter(result=>result.status==='fulfilled').length,1);assert.equal(competing.find(result=>result.status==='rejected').reason.code,'WORLD_REFRESH_COOLDOWN');
  assert.equal((await gate().read()).nextAllowedAt,1000+hour);now+=hour-1;await assert.rejects(gate().claim(),{code:'WORLD_REFRESH_COOLDOWN'});now++;assert.equal((await gate().claim()).nextAllowedAt,now+hour);
  const controller=new AbortController();controller.abort();const other={location:{href:base.replace('synthetic-world','another-synthetic-world')},indexedDB};const otherGate=source.createWorldRefreshGate(other,hour,()=>now);await assert.rejects(otherGate.claim({signal:controller.signal}),{code:'ABORT_ERR'});assert.equal((await otherGate.read()).nextAllowedAt,0);await otherGate.claim();
  await assert.rejects(source.createWorldRefreshGate({location:{href:base}},hour,()=>now).claim(),{code:'WORLD_REFRESH_STORAGE'});
  return {intervalMs:hour,atomicAdmissions:1,competingTabDenied:true,persistsAcrossInstances:true,exactDeadlineAllowed:true,separateOriginAllowed:true,abortedAdmissionNotPersisted:true,unavailableStorageFailsClosed:true,networkRequests:0};
 });
 const parserDOM=new JSDOM(''),parser=new parserDOM.window.DOMParser();const parseHTML=text=>parser.parseFromString(text,'text/html');let rows;
 try {
 await check('Library blocks a competing refresh across tabs before hourly admission',async()=>{
  const db=new IDBFactory(),tabs=[];
  const open=async()=>{
   const {window:w}=new JSDOM('<div id="content_value"></div>',{url:base});
   const action=name=>w.document.querySelector('[data-action="'+name+'"]');
   const tab={w,action,requests:0};tabs.push(tab);
   w.indexedDB=db;w.confirm=()=>true;w.game_data={player:{id:1}};
   w.fetch=async (url,{signal})=>{
    tab.requests++;
    return {ok:true,status:200,url,text:()=>new Promise((resolve,reject)=>{
     signal.throwIfAborted();
     signal.addEventListener('abort',()=>reject(signal.reason),{once:true});
    })};
   };
   source.mount(w);
   await until(()=>!action('load').disabled);
   return tab;
  };
  try{
   const first=await open(),second=await open(),gate=source.createWorldRefreshGate(second.w);
   const reading=first.action('refresh-today').onclick();
   await until(()=>first.requests===1);
   // Any accidental competing request must fail the check promptly.
   second.w.fetch=async()=>{second.requests++;return {ok:false,status:403};};
   await second.action('load').onclick();
   assert.equal(second.requests,0);
   assert.match(second.w.document.querySelector('[data-role=status-copy]').textContent,/another tab/i);
   assert.equal((await gate.read()).nextAllowedAt,0);
   first.action('cancel').click();await reading;
   await second.action('refresh-today').onclick();
   assert.equal(second.requests,1);
   assert.equal((await gate.read()).nextAllowedAt,0);
   return {competingRequests:0,worldStartUsed:false,personalReadAllowedAfterCancel:true};
  }finally{for(const {w,action} of tabs){action('close')?.click();w.close();}}
 });
 await check('Library pools page verifications and isolates multiple unresolved gaps',async()=>{
  const results=[];
  for(const [villages,scenario] of [[false,'repaired'],[true,'repaired'],[false,'persistent'],[true,'exhausted']]){
   const limit=villages?3:2,sim=scheduler(),offsets=[],starts=[];
   const job=source.loadRankings({url:base,allowPartial:true,includeVillages:villages,
    clock:sim.clock,wait:sim.wait,parseHTML,fetch:async url=>{
     starts.push(sim.clock());
     const params=new URL(url).searchParams,type=params.get('type'),offset=Number(params.get('offset'));
     if(type!=='scavenge')return singlePlayerResponse(url);
     const short=offset>=3&&offset<=3*(limit+Number(scenario==='exhausted'))&&
      (scenario==='persistent'||!offsets.includes(offset));
     offsets.push(offset);
     return {ok:true,status:200,url,text:async()=>smallRanking(type,offset,3,offset<15?offset+3:null,short?'missing middle row':null)};
    }});
   if(scenario==='repaired'){
    const rows=await sim.drive(job);
    assert.deepEqual(rows.map(row=>row.scavenge),Array.from({length:18},(_,i)=>99-i));
   }else{
    await assert.rejects(sim.drive(job),error=>{
     assert.equal(error.code,'INCOMPLETE_RANKING');
     const partial=error.partial;
     assert.equal(partial.complete,false);
     assert.equal(partial.completedSources.scavenge,false);
     if(scenario==='persistent'){
      assert.deepEqual(partial.gaps.map(gap=>gap.rank),[5,8]);
      assert.equal(partial.rows.length,16);
     }else{
      assert.deepEqual(partial.gaps,[{type:'scavenge',offset:12,reason:'budget',skipped:true,missing:null,rank:null}]);
      assert.equal(partial.rows.length,15);
      assert.equal(partial.rows.at(-1).id,'18');
     }
     return true;
    });
   }
   assert.equal(offsets.length-new Set(offsets).size,limit);
   assert.ok(offsets.every(n=>offsets.filter(value=>value===n).length<=2));
   assert.ok(minimumSpacing(starts)>=intervalMs);
   results.push({villages,scenario,offsets,verificationAttempts:limit,minStartSpacingMs:minimumSpacing(starts)});
  }
  return {results};
 });
 await check('Library continues after four short pages and restores verified rows separately',async()=>{
  const sim=scheduler(),requests=[],starts=[],browser={indexedDB:new IDBFactory(),setTimeout,clearTimeout};
  const standings=Array.from({length:175},(_,i)=>({id:i+1,score:999-i}));
  const holes=new Set(['scavenge:25','loot_res:75','loot_res:125','loot_vil:50']);
  let partial;
  const job=source.loadRankings({url:base,allowPartial:true,includeVillages:true,clock:sim.clock,wait:sim.wait,parseHTML,
   fetch:async url=>{
    const params=new URL(url).searchParams,type=params.get('type'),offset=Number(params.get('offset'));
    const key=type+':'+offset;
    requests.push(key);starts.push(sim.clock());
    const body=smallRanking(type,offset,holes.has(key)?24:25,offset<150?offset+25:null,null,standings);
    return {ok:true,status:200,url,text:async()=>body};
   }});
  await assert.rejects(sim.drive(job),error=>{
   assert.equal(error.code,'INCOMPLETE_RANKING');
   partial=error.partial;
   return true;
  });
  assert.equal(partial.loadedPages,21);
  assert.equal(partial.totalPages,21);
  assert.deepEqual(partial.gaps.map(gap=>gap.type+':'+gap.offset).sort(),[...holes].sort());
  assert.deepEqual(partial.gaps.filter(gap=>gap.skipped).map(gap=>gap.offset),[125]);
  assert.equal(new Set(requests).size,21);
  assert.equal(requests.length,24);
  assert.ok(minimumSpacing(starts)>=intervalMs);
  const cache=source.createRankingCache(browser);
  assert.equal(await cache.writePartial(base,{...partial,loadedAt:Date.now()}),true);
  const restored=await source.createRankingCache(browser).readPartial(base);
  assert.deepEqual(restored.gaps,partial.gaps);
  assert.equal(restored.rows.length,175);
  assert.equal(restored.rows.filter(row=>row.pending.total).length,27);
  const byId=new Map(restored.rows.map(row=>[+row.id,row]));
  assert.equal(byId.get(75).villages,null);
  assert.equal(byId.get(75).pending.total,false);
  for(let id=126;id<=150;id++){
   assert.equal(byId.get(id).loot,null);
   assert.equal(byId.get(id).total,byId.get(id).scavenge);
  }
  assert.equal(byId.get(175).loot,825);
  assert.equal(await cache.read(base),null);
  assert.equal((await cache.describe(base)).count,0);
  return {pages:partial.totalPages,verificationAttempts:3,omittedOffset:125,restoredPlayers:restored.rows.length,
   incompleteTotals:27,historyEntries:0,minStartSpacingMs:minimumSpacing(starts)};
 });
 await check('Library detects missing ranks after dense ties and corrects inverted boundary scores',async()=>{
  const results=[];
  for(const scenario of ['dense gap','three-way tie gap','inversion','unresolved inversion']){
   const sim=scheduler(),offsets=[],starts=[];
   const job=source.loadRankings({url:base,allowPartial:true,includeVillages:false,
    clock:sim.clock,wait:sim.wait,parseHTML,fetch:async url=>{
     const params=new URL(url).searchParams,type=params.get('type'),offset=Number(params.get('offset'));
     starts.push(sim.clock());
     const standings=Array.from({length:50},(_,i)=>({id:i+1,score:9990-10*i,rank:i+1}));
     if(type==='scavenge'){
      const reread=offsets.includes(offset);
      offsets.push(offset);
      if(scenario==='dense gap'){
       standings[8].score=standings[7].score;
       for(const entry of standings.slice(8))entry.rank--;
       if(offset===25&&!reread)standings.splice(35,1);
      }else if(scenario==='three-way tie gap'){
       for(const entry of standings.slice(31,33))Object.assign(entry,{score:9690,rank:31});
       for(const entry of standings.slice(33))entry.rank-=2;
       if(offset===25&&!reread)standings.splice(33,1);
      }else{
       if(reread&&scenario==='inversion')standings[24].score=9758;
       standings[25].score=9755;
      }
     }
     const html=smallRanking(type,offset,Math.min(25,standings.length-offset),offset===0?25:null,null,standings);
     return {ok:true,status:200,url,text:async()=>html};
    }});
   if(scenario==='unresolved inversion'){
    await assert.rejects(sim.drive(job),error=>{
     assert.equal(error.code,'INCOMPLETE_RANKING');
     assert.equal(error.partial.rows.length,50);
     assert.ok(error.partial.rows.every(row=>row.scavenge===null&&row.pending.total));
     return true;
    });
   }else{
    const rows=await sim.drive(job);
    assert.equal(rows.length,50);
    const scores=new Map(rows.map(row=>[row.id,row.scavenge]));
    if(scenario==='dense gap')assert.equal(scores.get('36'),9640);
    else if(scenario==='three-way tie gap')assert.equal(scores.get('34'),9660);
    else assert.deepEqual([scores.get('25'),scores.get('26')],[9758,9755]);
   }
   assert.deepEqual(offsets,scenario.endsWith('gap')?[0,25,25]:[0,25,0]);
   assert.ok(minimumSpacing(starts)>=intervalMs);
   results.push({scenario,offsets,verificationAttempts:1,minStartSpacingMs:minimumSpacing(starts)});
  }
  return {results};
 });
 await check('Library verifies a promotion across a page boundary following a dense tie',async()=>{
  const sim=scheduler(),offsets=[],starts=[];
  const standings=Array.from({length:100},(_,i)=>({id:i+1,score:9990-10*i}));
  standings[8].score=standings[7].score;
  const rows=await sim.drive(source.loadRankings({url:base,allowPartial:true,includeVillages:false,
   clock:sim.clock,wait:sim.wait,parseHTML,fetch:async url=>{
    starts.push(sim.clock());
    const params=new URL(url).searchParams,type=params.get('type'),offset=Number(params.get('offset'));
    if(type!=='scavenge')return singlePlayerResponse(url);
    offsets.push(offset);
    if(offset===50){
     const [player]=standings.splice(62,1);
     player.score=9605;
     standings.splice(39,0,player);
    }
    standings.forEach((row,i)=>row.rank=i<8?i+1:i);
    const html=smallRanking(type,offset,25,offset<75?offset+25:null,null,standings);
    return {ok:true,status:200,url,text:async()=>html};
   }}));
  assert.deepEqual(offsets,[0,25,50,25,75]);
  assert.deepEqual(rows.map(row=>[row.id,row.scavenge]),standings.map(row=>[String(row.id),row.score]));
  assert.ok(minimumSpacing(starts)>=intervalMs);
  return {players:rows.length,promotedPlayer:63,position:40,offsets,verificationAttempts:1,minStartSpacingMs:minimumSpacing(starts)};
 });
 await check('Library isolates an uncertain village page and retains the partial after a throttled retry',async()=>{
  const sim=scheduler(),starts=[],requests=[];
  let partial;
  await assert.rejects(sim.drive(source.loadRankings({url:base,includeVillages:true,allowPartial:true,
   clock:sim.clock,wait:sim.wait,parseHTML,fetch:async url=>{
    const params=new URL(url).searchParams,type=params.get('type'),offset=Number(params.get('offset'));
    const standings=Array.from({length:100},(_,i)=>({id:i+1,rank:i+1,score:999-i}));
    const villages=type==='loot_vil';
    if(villages)Object.assign(standings[49],{score:951,rank:49});
    starts.push(sim.clock());requests.push(type+':'+offset);
    const count=villages&&offset===50?24:25;
    const html=smallRanking(type,offset,count,offset<75?offset+25:null,null,standings);
    return {ok:true,status:200,url,text:async()=>html};
   }})),error=>{
    assert.equal(error.code,'INCOMPLETE_RANKING');
    partial=error.partial;
    return true;
   });
  assert.deepEqual(partial.completedSources,{scavenge:true,loot_res:true,loot_vil:false});
  assert.equal(partial.gaps[0].offset,50);
  assert.equal(partial.rows.filter(row=>row.villages===null).length,50);
  assert.equal(partial.rows.filter(row=>!row.pending.total).length,100);
  assert.equal(requests.length,13);
  assert.ok(minimumSpacing(starts)>=intervalMs);
  const {window:w}=new JSDOM('<div id="content_value"></div>',{url:base});
  w.indexedDB=new IDBFactory();w.confirm=()=>true;w.game_data={player:{id:1}};
  const find=selector=>w.document.querySelector(selector);
  try{
   const cache=source.createRankingCache(w),gate=source.createWorldRefreshGate(w);
   const loadedAt=Date.now()-7200000;
   assert.equal(await cache.writePartial(base,{...partial,loadedAt}),true);
   let fetches=0;
   w.fetch=async url=>{
    fetches++;
    return {ok:false,status:429,headers:new Headers({'Retry-After':'120'}),url};
   };
   source.mount(w,cache);
   const load=find('[data-action=load]');
   await until(()=>!load.disabled&&find('[data-role=ranking-table]'));
   const prior=find('[data-role=ranking-table]').textContent;
   assert.equal(fetches,0);
   await load.onclick();
   assert.equal(fetches,1);
   assert.equal(find('[data-role=ranking-table]').textContent,prior);
   assert.match(find('[data-role=status-copy] [role=status]').textContent,/previous partial/i);
   assert.equal((await cache.readPartial(base)).loadedAt,loadedAt);
   assert.equal(await cache.read(base),null);
   assert.ok((await gate.read()).nextAllowedAt>Date.now());
   return {players:100,verifiedVillages:50,verificationAttempts:1,priorPartialVisible:true,
    requestsAfterThrottle:fetches-1,minStartSpacingMs:minimumSpacing(starts)};
  }finally{find('[data-action=close]')?.click();w.close();}
 });
 await check('Library verifies a missing member of a tied final Villages group',async()=>{
  const sim=scheduler(),starts=[],offsets=[];
  const standings=Array.from({length:75},(_,i)=>{
   const id=i+1,rank=id<=50?id:51+Math.floor((i-50)/5);
   return {id,rank,score:id<=50?100-id:56-rank};
  });
  const previousRows=standings.filter(row=>row.id!==26).map(row=>({id:String(row.id),villages:row.score}));
  const result=await sim.drive(source.loadRankings({url:base,allowPartial:true,previousRows,clock:sim.clock,wait:sim.wait,parseHTML,
   fetch:async url=>{
    starts.push(sim.clock());
    const params=new URL(url).searchParams,type=params.get('type'),offset=Number(params.get('offset'));
    const villages=type==='loot_vil',short=villages&&offset===50&&!offsets.includes(50);
    if(villages)offsets.push(offset);
    const list=short?standings.filter(row=>row.id!==54):standings;
    const body=smallRanking(type,offset,short?24:25,offset<50?offset+25:null,null,villages?list:undefined);
    return {ok:true,status:200,url,text:async()=>body};
   }}));
  assert.deepEqual(offsets,[0,25,50,50]);
  assert.deepEqual(result.map(row=>[row.id,row.villages]),standings.map(row=>[String(row.id),row.score]));
  assert.ok(minimumSpacing(starts)>=intervalMs);
  return {offsets,players:result.length,priorPlayers:previousRows.length,verifiedVillages:result.find(row=>row.id==='54').villages,
   minStartSpacingMs:minimumSpacing(starts)};
 });
 await check('Library covers consecutive defects with the existing two resource checks',async()=>{
  const results=[];
  for(const [scenario,count,expectedOffsets] of [
   ['maskedTail',75,[0,25,50,25,50]],['shortThenBlank',75,[0,25,50,50,25,75]],
   ['adjacentGaps',99,[0,25,50,25,75,50]],['terminalPromotion',61,[0,25,50,75,25]],
   ['unlinkedLast',51,[0,25,50,50,25]],['newcomerAndTail',75,[0,25,50,25,50]],
   ['growthAcrossBlank',51,[0,25,50,25,50]]
  ]){
   const sim=scheduler(),offsets=[],starts=[];
   const moving=scenario==='terminalPromotion'||scenario==='newcomerAndTail';
   const standings=Array.from({length:count},(_,i)=>({id:i+1,score:moving?1000-10*(i+1):99-i}));
   const newcomer={maskedTail:74,unlinkedLast:null,newcomerAndTail:75,growthAcrossBlank:50}[scenario];
   const previousRows=newcomer===undefined?undefined:standings.filter(row=>row.id!==newcomer)
    .map(row=>({id:String(row.id),scavenge:row.score-1}));
   const job=source.loadRankings({url:base,allowPartial:true,includeVillages:false,previousRows,clock:sim.clock,wait:sim.wait,parseHTML,
    fetch:async url=>{
     starts.push(sim.clock());
     const params=new URL(url).searchParams,type=params.get('type'),offset=Number(params.get('offset'));
     if(type!=='scavenge')return singlePlayerResponse(url);
     const first=!offsets.includes(offset);
     offsets.push(offset);
     let size=Math.max(0,Math.min(25,count-offset)),next=offset+25<count?offset+25:null;
     if(scenario==='terminalPromotion'){
      if(offset===50){
       standings.pop();
       standings.splice(47,0,{id:61,score:525});
       next=75;
      }
     }else if(scenario==='newcomerAndTail'){
      if(offset===50&&first){
       standings.pop();
       standings.splice(38,0,{id:75,score:615});
       size--;
      }
     }else if(scenario==='shortThenBlank'){
      if(offset===50){next=75;if(first)size=0;}
      if(offset===25&&first)size--;
     }else if([25,50].includes(offset)&&(first||scenario==='adjacentGaps'))size--;
     const body=smallRanking(type,offset,size,next,null,standings);
     return {ok:true,status:200,url,text:async()=>body};
    }});
   if(scenario==='adjacentGaps'){
    await assert.rejects(sim.drive(job),error=>{
     assert.equal(error.code,'INCOMPLETE_RANKING');
     assert.deepEqual(error.partial.gaps.map(gap=>gap.rank),[50,75]);
     assert.equal(error.partial.rows.length,97);
     assert.equal(error.partial.rows.find(row=>row.id==='99').scavenge,1);
     return true;
    });
   }else{
    const rows=await sim.drive(job);
    assert.equal(rows.length,count);
    assert.deepEqual(rows.map(row=>[row.id,row.rank,row.scavenge]),
     standings.map(({id,score},i)=>[String(id),i+1,score]));
   }
   assert.deepEqual(offsets,expectedOffsets);
   assert.ok(minimumSpacing(starts)>=intervalMs);
   results.push({scenario,offsets,verifiedScores:scenario==='adjacentGaps'?97:count,
    complete:scenario!=='adjacentGaps',verificationAttempts:offsets.length-new Set(offsets).size,minStartSpacingMs:minimumSpacing(starts)});
  }
  return {results};
 });
 await check('Library removes a fully disputed preview on first load without a saved Full',async()=>{
  const {window:w}=new JSDOM('<div id="content_value"></div>',{url:base});
  w.indexedDB=new IDBFactory();w.confirm=()=>true;w.game_data={player:{id:6}};
  const find=selector=>w.document.querySelector(selector);
  try{
   const sim=scheduler(),offsets=[],cache=source.createRankingCache(w);
   let previewRows=0;
   w.performance.now=sim.clock;
   w.fetch=async url=>{
    const params=new URL(url).searchParams,type=params.get('type'),offset=Number(params.get('offset'));
    assert.equal(new URL(url).pathname,'/game.php');
    const standings=[];
    if(type==='loot_res'){
     offsets.push(offset);
     if(offset)previewRows=w.document.querySelectorAll('[data-role=ranking-table] tbody tr').length;
     const ids=offset?[1,2,2,3]:offsets.length===1?[1,2]:[4,1];
     for(const id of ids)standings.push({id,score:id===4?120:id===1&&offsets.length===3?110:100-id});
    }
    const body=smallRanking(type,offset,standings.length?2:0,standings.length&&!offset?2:null,null,standings);
    return {ok:true,status:200,url,text:async()=>body};
   };
   source.mount(w,cache,options=>sim.drive(source.loadRankings({...options,clock:sim.clock,wait:sim.wait})));
   const button=find('[data-action=load]'),ready=()=>!button.hidden&&!button.disabled;
   await until(ready);find('[data-field=include-villages]').click();await until(ready);
   await button.onclick();
   assert.deepEqual(offsets,[0,2,0]);assert.equal(previewRows,2);
   assert.equal(find('[data-role=ranking-table]'),null);
   assert.match(find('[data-role=status-copy] [role=status]').textContent,/no verified rows/i);
   assert.equal(await cache.read(base,{includeVillages:false}),null);
   return {offsets,previewRows,remainingRows:0,saved:false};
  }finally{find('[data-action=close]')?.click();w.close();}
 });
 await check('Library verifies a single player crossing a boundary and prefers ready neighbouring pages',async()=>{
  const sim=scheduler(),starts=[],order=[],first=[],seen=new Set();
  const job=source.loadRankings({url:base,allowPartial:true,clock:sim.clock,wait:sim.wait,parseHTML,
   onFirstPage:({type})=>first.push(type),fetch:async url=>{
    const params=new URL(url).searchParams,type=params.get('type'),offset=Number(params.get('offset'));
    const key=type+':'+offset;
    starts.push(sim.clock());order.push(key);
    const shifted=type==='scavenge'&&(offset>0||seen.has(key));
    seen.add(key);
    const ids=shifted?[1,10,2,3,4,5,6,7,8,9,11,12]:Array.from({length:12},(_,i)=>i+1);
    const standings=ids.map(id=>({id,score:id===10&&shifted?985:1000-id*10}));
    const page=smallRanking(type,offset,3,offset<9?offset+3:null,null,standings);
    return {ok:true,status:200,url,text:async()=>page};
   }});
  const rows=await sim.drive(job);
  assert.equal(rows.length,12);
  assert.equal(rows.find(row=>row.id==='10').scavenge,985);
  assert.equal(rows.find(row=>row.id==='3').scavenge,970);
  assert.deepEqual(order.filter(key=>key.startsWith('scavenge:')),['scavenge:0','scavenge:3','scavenge:0','scavenge:6','scavenge:9']);
  assert.ok(order.some((key,i)=>key==='loot_res:3'&&order[i+1]==='loot_res:6'));
  assert.deepEqual(first,types);
  assert.ok(minimumSpacing(starts)>=intervalMs);
  return {order,firstPages:first,verifiedPlayers:rows.length,minStartSpacingMs:minimumSpacing(starts)};
 });
 await check('Library rejects early endings and isolates a short opening or moved replacement',async()=>{
  const observed={};
  for(const [issue,expected] of [['empty',[0,0]],['missingNext',[0,3]],['shortEnd',[0,3,6]],['shortOpening',[0,0]],['moved',[0,3,6,3]]]){
   const sim=scheduler(),offsets=[];
   const job=source.loadRankings({url:base,allowPartial:true,previousCounts:{scavenge:9},includeVillages:false,
    clock:sim.clock,wait:sim.wait,parseHTML,fetch:async url=>{
     const params=new URL(url).searchParams,type=params.get('type'),offset=Number(params.get('offset'));
     if(type!=='scavenge')return singlePlayerResponse(url);
     offsets.push(offset);
     let page=smallRanking(type,offset,3,offset<6?offset+3:null);
     if(issue==='empty')page=smallRanking(type,0,0,null);
     if(issue==='missingNext'&&offset===0)page=smallRanking(type,0,3,null);
     if(issue==='shortEnd'&&offset===3)page=smallRanking(type,3,2,null);
     if(issue==='shortOpening'&&offset===0)page=smallRanking(type,0,2,3);
     if(issue==='moved'&&offset===3){
      // Missing #6 moves onto the already-read successor when #10 enters at #5.
      page=offsets.length===2?smallRanking(type,3,2,6):page.replace('id=6','id=5').replace('Player 6','Player 5')
       .replace('id=5','id=10').replace('Player 5','Player 10');
     }
     return {ok:true,status:200,url,text:async()=>page};
    }});
   await assert.rejects(sim.drive(job),error=>{
    assert.equal(error.code,'INCOMPLETE_RANKING');
    if(issue==='moved'||issue==='shortOpening'){
     const p=error.partial;
     assert.deepEqual(p.completedSources,{scavenge:false,loot_res:true,loot_vil:false});
     assert.equal(p.gaps[0].offset,issue==='moved'?3:0);
     assert.deepEqual(p.rows.map(row=>row.scavenge),issue==='moved'?[99,98,97]:[null]);
     assert.equal(p.rows[0].loot,99);
    }else assert.equal(error.partial,undefined);
    return true;
   });
   assert.deepEqual(offsets,expected);
   observed[issue]=offsets;
  }
  return {rejectedOffsets:observed};
 });
 await check('Library verifies a linked blank first page before publishing the ranking or Today',async()=>{
  const openingPageReads={};
  for(const scenario of ['firstLoad','enableVillages','persistent','lostLink','genuineEmpty','noLink']){
   const sim=scheduler(),offsets=[],starts=[],firstPages=[];
   const villages=scenario==='enableVillages',target=villages?'loot_vil':'scavenge';
   const previousResources=villages?Array.from({length:51},(_,i)=>({id:String(i+1),scavenge:98-i})):undefined;
   const job=source.loadRankings({url:base,allowPartial:true,includeVillages:villages,previousResources,
    clock:sim.clock,wait:sim.wait,parseHTML,
    onFirstPage:({type,document})=>{
     if(type===target)firstPages.push(document.querySelectorAll('#in_a_day_ranking_table tr').length-1);
    },fetch:async url=>{
     starts.push(sim.clock());
     const params=new URL(url).searchParams,type=params.get('type'),offset=Number(params.get('offset'));
     if(type!==target&&type!=='scavenge')return singlePlayerResponse(url);
     const tracked=type===target;
     const blank=tracked&&(scenario==='genuineEmpty'||offset===0&&(!offsets.length||scenario==='persistent'));
     const noNext=tracked&&(scenario==='noLink'||scenario==='lostLink'&&offsets.length>0);
     if(tracked)offsets.push(offset);
     const next=noNext||offset===50||blank&&offset>0?null:offset+25;
     return {ok:true,status:200,url,text:async()=>smallRanking(type,offset,blank?0:Math.min(25,51-offset),next)};
    }});
   if(scenario==='persistent'||scenario==='lostLink'){
    await assert.rejects(sim.drive(job),error=>error.code==='INCOMPLETE_RANKING'&&!error.partial);
    assert.deepEqual(offsets,scenario==='persistent'?[0,0,25]:[0,0]);
    assert.deepEqual(firstPages,[]);
   }else if(scenario==='genuineEmpty'||scenario==='noLink'){
    const list=await sim.drive(job);
    assert.deepEqual(offsets,scenario==='noLink'?[0]:[0,0,25]);
    assert.equal(list.length,1);
    assert.equal(list[0].scavenge,0);
   }else{
    const list=await sim.drive(job);
    assert.deepEqual(offsets,[0,0,25,50]);
    assert.deepEqual(firstPages,[25]);
    assert.equal(list.length,51);
    assert.ok(list.every(row=>row[villages?'villages':'scavenge']===100-Number(row.id)));
   }
   assert.ok(minimumSpacing(starts)>=intervalMs);
   openingPageReads[scenario]=offsets;
  }
  return {openingPageReads};
 });
 await check('Library verifies a linked empty middle page once before advancing',async()=>{
  const previousRows=Array.from({length:76},(_,i)=>({id:String(i+1),scavenge:98-i}));
  const emptyMiddleOffsets={};
  for(const outcome of ['recovered','persistent','lostLink']){
   const sim=scheduler(),offsets=[],starts=[];
   const job=source.loadRankings({url:base,allowPartial:true,includeVillages:false,previousRows,
    clock:sim.clock,wait:sim.wait,parseHTML,fetch:async url=>{
     starts.push(sim.clock());
     const params=new URL(url).searchParams,type=params.get('type'),offset=Number(params.get('offset'));
     if(type!=='scavenge')return singlePlayerResponse(url);
     const recheck=offset===25&&offsets.includes(25);
     const blank=offset===25&&(!recheck||outcome==='persistent');
     const next=offset===75||recheck&&outcome==='lostLink'?null:offset+25;
     offsets.push(offset);
     return {ok:true,status:200,url,text:async()=>smallRanking(type,offset,blank?0:Math.min(25,76-offset),next)};
    }});
   if(outcome==='recovered'){
    const list=await sim.drive(job);
    assert.deepEqual(offsets,[0,25,25,50,75]);
    assert.deepEqual(list.map(row=>[row.id,row.scavenge]),previousRows.map(row=>[row.id,row.scavenge+1]));
   }else{
    await assert.rejects(sim.drive(job),error=>error.code==='INCOMPLETE_RANKING'&&!error.partial);
    assert.deepEqual(offsets,[0,25,25]);
   }
   assert.equal(starts.length,offsets.length+1);
   assert.ok(minimumSpacing(starts)>=intervalMs);
   emptyMiddleOffsets[outcome]=offsets;
  }
  return {emptyMiddleOffsets};
 });
 await check('Library recovers linked empty pages on first load, after growth and when enabling Villages',async()=>{
  const linkedPageReads={};
  for(const scenario of ['firstLoad','growth','enableVillages','emptyEnd','shortEnd']){
   const sim=scheduler(),offsets=[],starts=[];
   const villages=scenario==='enableVillages',target=villages?'loot_vil':'scavenge';
   const last=scenario==='emptyEnd'?25:scenario==='shortEnd'?44:51;
   const previous=Array.from({length:50},(_,i)=>({id:String(i+1),scavenge:98-i}));
   const job=source.loadRankings({url:base,allowPartial:true,includeVillages:villages,
    previousRows:scenario==='growth'?previous:undefined,previousResources:villages?previous:undefined,
    clock:sim.clock,wait:sim.wait,parseHTML,fetch:async url=>{
     starts.push(sim.clock());
     const params=new URL(url).searchParams,type=params.get('type'),offset=Number(params.get('offset'));
     if(type!==target&&type!=='scavenge')return singlePlayerResponse(url);
     const blank=type===target&&offset===25&&!offsets.includes(25);
     if(type===target)offsets.push(offset);
     const count=blank?0:Math.min(25,Math.max(0,last-offset));
     return {ok:true,status:200,url,text:async()=>smallRanking(type,offset,count,offset<50?offset+25:null)};
    }});
   const list=await sim.drive(job);
   assert.deepEqual(offsets,[0,25,25,50]);
   assert.equal(list.length,last);
   assert.ok(list.every(row=>row[villages?'villages':'scavenge']===100-Number(row.id)));
   assert.ok(minimumSpacing(starts)>=intervalMs);
   linkedPageReads[scenario]=offsets;
  }
  return {linkedPageReads};
 });
 await check('Library recovers a missing final player at all 25 final page sizes',async()=>{
  const recoveredFinalPageSizes=[];
  for(let size=1;size<=25;size++){
   const sim=scheduler(),offsets=[],starts=[],last=25+size;
   // The next-to-last player just joined, masking the missing player in the count.
   const previousRows=Array.from({length:last},(_,i)=>({id:String(i+1),scavenge:98-i})).filter(row=>row.id!==String(last-1));
   const job=source.loadRankings({url:base,allowPartial:true,includeVillages:false,previousRows,
    clock:sim.clock,wait:sim.wait,parseHTML,fetch:async url=>{
     starts.push(sim.clock());
     const params=new URL(url).searchParams,type=params.get('type'),offset=Number(params.get('offset'));
     if(type!=='scavenge')return singlePlayerResponse(url);
     const count=offset===0?25:offsets.includes(offset)?size:size-1;
     offsets.push(offset);
     return {ok:true,status:200,url,text:async()=>smallRanking(type,offset,count,offset===0?25:null)};
    }});
   const list=await sim.drive(job);
   assert.deepEqual(offsets,[0,25,25]);
   assert.equal(starts.length,4);
   assert.ok(minimumSpacing(starts)>=intervalMs);
   assert.equal(list.length,last);
   assert.equal(list.find(row=>row.id===String(last)).scavenge,100-last);
   recoveredFinalPageSizes.push(size);
  }
  return {recoveredFinalPageSizes};
 });
 await check('Library rechecks the final offset and detects a replacement at the exact missing rank',async()=>{
  const previousRows=Array.from({length:75},(_,i)=>({id:String(i+1),scavenge:99-i,loot:99-i}));
  const observed={};
  for(const issue of ['blank','short','replacement']){
   const sim=scheduler(),offsets=[];
   const job=source.loadRankings({url:base,allowPartial:true,previousRows,includeVillages:false,
    clock:sim.clock,wait:sim.wait,parseHTML,fetch:async url=>{
     const params=new URL(url).searchParams,type=params.get('type'),offset=Number(params.get('offset'));
     if(type!=='scavenge')return {url,ok:true,status:200,text:async()=>smallRanking(type,0,75,null)};
     const first=!offsets.includes(offset);
     offsets.push(offset);
     let count=offset>=75?0:25;
     if(first&&issue!=='replacement'&&offset===50)count=issue==='short'?24:0;
     if(first&&issue==='replacement'&&offset===25)count=24;
     let body=smallRanking(type,offset,count,offset<50?offset+25:null);
     if(!first&&issue==='replacement'&&offset===25)body=body.replace('id=50','id=76').replace('Player 50','Player 76');
     return {ok:true,status:200,url,text:async()=>body};
    }});
   if(issue==='replacement'){
    await assert.rejects(sim.drive(job),error=>{
     assert.equal(error.code,'INCOMPLETE_RANKING');
     assert.match(error.message,/previously listed/);
     const p=error.partial;
     assert.deepEqual(p.gaps,[{type:'scavenge',reason:'coverage',offset:null,rank:null,missing:null}]);
     assert.equal(p.rows.length,76);
     const player=p.rows.find(row=>row.id==='50');
     assert.deepEqual([player.scavenge,player.total,player.pending.total],[null,50,true]);
     assert.equal(p.rows.filter(row=>row.pending.total).length,1);
     return true;
    });
    assert.deepEqual(offsets,[0,25,50,25]);
   }else{
    const recovered=await sim.drive(job);
    assert.deepEqual(offsets,[0,25,50,50]);
    assert.equal(recovered.find(row=>row.id==='75').scavenge,25);
   }
   observed[issue]=offsets;
  }
  return {scavengingOffsets:observed,restoredFinalScore:25,missingPositiveRejected:true};
 });
 await check('Library preserves the hour on failed local recovery and a late access refusal',async()=>{
  const {window:w}=new JSDOM('<div id="content_value"></div>',{url:base});
  try{
   w.indexedDB=new IDBFactory();w.confirm=()=>true;w.game_data={player:{id:1}};
   const gate=source.createWorldRefreshGate(w),cache=source.createRankingCache(w);
   let checks=0,reads=0,requests=0;
   await assert.rejects(gate.claim({preflight(){
    if(++checks===2)throw Object.assign(Error('Verification required'),{code:'ACCESS_DENIED'});
   }}),{code:'ACCESS_DENIED'});
   assert.equal((await gate.read()).nextAllowedAt,0);
   cache.read=async()=>{reads++;throw Error('Local read timed out');};
   w.fetch=async()=>{requests++;return {ok:false,status:403};};
   source.mount(w,cache);
   const button=w.document.querySelector('[data-action=load]');
   await until(()=>!button.disabled);
   await button.onclick();
   assert.equal(reads,2);
   assert.equal(requests,0);
   assert.match(w.document.querySelector('[data-role=status-copy]').textContent,/no hourly refresh used/i);
   assert.equal((await gate.read()).nextAllowedAt,0);
   return {localReads:reads,preflightChecks:checks,requests,worldDeadline:0};
  }finally{w.document.querySelector('[data-action=close]')?.click();w.close();}
 });
 await check('Library scores, favorites, gains, player comparison, shared hourly collection and local restore',()=>checkPlayerScores(source,candidate.requestProfile.worldExports));
 await check('Map-only retry clears a failed Full map warning in the open panel',async()=>{
  const {window:w}=new JSDOM('<div id="content_value"></div>',{url:base});
  const realNow=Date.now,paths=[],mapPath='/map/village.txt';
  try{
   w.indexedDB=new IDBFactory();w.confirm=()=>true;
   w.game_data={player:{id:1},village:{x:500,y:500}};
   let failMap=true;
   w.fetch=async url=>{
    const {pathname}=new URL(url);
    paths.push(pathname);
    if(pathname===mapPath&&failMap)return {url,status:503,ok:false};
    return singlePlayerResponse(url);
   };
   const cache=source.createRankingCache(w),gate=source.createWorldRefreshGate(w);
   source.mount(w,cache);
   const panel=w.document.getElementById('sg-combined-records');
   const load=panel.querySelector('[data-action="load"]'),retry=panel.querySelector('[data-action="refresh-continents"]');
   const status=()=>panel.querySelector('[data-role="status-copy"] [role="status"]').textContent;
   await until(()=>!load.disabled);
   await load.onclick();
   assert.match(status(),/Map update failed/);
   assert.ok(retry.disabled);
   const ranking=await cache.read(base),before=paths.length,{nextAllowedAt}=await gate.read();
   assert.equal(ranking.rows[0].total,198);
   // Advance the simulated browser clock to the existing hourly deadline.
   Date.now=()=>nextAllowedAt;
   w.dispatchEvent(new w.Event('focus'));
   await until(()=>!retry.disabled);
   failMap=false;
   await retry.onclick();
   assert.deepEqual(paths.slice(before),[mapPath]);
   assert.deepEqual(await cache.read(base),ranking);
   assert.equal((await source.createContinentCache(w).read(base)).loadedAt,nextAllowedAt);
   assert.equal((await gate.read()).nextAllowedAt,nextAllowedAt+3600000);
   assert.doesNotMatch(status(),/Map update failed/);
   assert.match(status(),/Complete: 1 player.*Loaded in/);
   assert.ok(panel.querySelector('[data-role="refresh-warning"]').hidden);
   panel.querySelector('[data-field="distance-enabled"]').click();
   assert.equal(panel.querySelector('[data-role="distance"]').textContent,'5.00');
   return {retryRequests:paths.slice(before),staleWarningCleared:true,rankingUnchanged:true,hourlyLimitPreserved:true,distanceFields:5};
  }finally{Date.now=realNow;w.close();}
 });
 await check('Library Retry save persists a failed Full Refresh locally without further requests or cooldown changes',async()=>{
  const {window:w}=new JSDOM('<div id="content_value"></div>',{url:base});
  const requests=[],writes=[],oldTime=Date.now()-7200000;
  try{
   w.indexedDB=new IDBFactory();w.confirm=()=>true;w.game_data={player:{id:1}};
   w.fetch=async url=>{
    const route=new URL(url);
    assert.equal(route.origin,new URL(base).origin);
    requests.push(route.searchParams.get('type')||route.pathname);
    return singlePlayerResponse(url);
   };
   const cache=source.createRankingCache(w),gate=source.createWorldRefreshGate(w);
   await cache.write(base,[{id:'1',name:'Player 1',scavenge:10,loot:10,total:20,villages:1,points:100,
    scavengeDate:'yesterday',lootDate:'yesterday',villagesDate:'yesterday'}],oldTime,{complete:true});
   const original=await cache.read(base),write=cache.write;
   let committed=false;
   cache.write=async(url,data,loadedAt,options)=>{
    writes.push({loadedAt,startedAt:options.startedAt});
    if(writes.length===1)throw new w.DOMException('Storage quota reached','QuotaExceededError');
    const result=await write(url,data,loadedAt,options);
    committed=true;
    return result;
   };
   source.mount(w,cache);
   const find=selector=>w.document.querySelector('#sg-combined-records '+selector);
   const refresh=find('[data-action="refresh"]'),retry=()=>find('[data-action="retry-save"]');
   await until(()=>!refresh.hidden&&!refresh.disabled);
   await refresh.onclick();
   assert.equal(writes.length,1);
   assert.deepEqual(await cache.read(base),original,'a failed write must leave the saved Full intact');
   assert.deepEqual(requests.slice(0,3).sort(),[...types].sort());
   assert.deepEqual(requests.slice(3),profile.worldExports);
   const before=requests.length,deadline=await gate.read();
   assert.ok(deadline.nextAllowedAt>Date.now());
   assert.equal(writes[0].startedAt,deadline.nextAllowedAt-profile.worldCollectionIntervalMs);
   assert.ok(retry(),'an unsaved Full must offer a local retry');
   assert.equal(retry().closest('[hidden]'),null);
   assert.equal(retry().disabled,false);
   retry().click();
   await until(()=>committed&&(!retry()||retry().closest('[hidden]')));
   const saved=await cache.read(base);
   assert.equal(writes.length,2);
   assert.deepEqual(writes[1],writes[0],'retry must use the original collection and observation times');
   assert.equal(saved.loadedAt,writes[0].loadedAt);
   assert.deepEqual(saved.previous,original);
   assert.deepEqual(saved.rows.map(row=>[row.id,row.total,row.points]),[['1',198,152]]);
   assert.deepEqual(await gate.read(),deadline);
   assert.ok(refresh.disabled);
   assert.equal(requests.length,before);
   return {primaryWriteAttempts:writes.length,previousSnapshotPreserved:true,originalTimesPreserved:true,
    recoveredTotal:saved.rows[0].total,retryRequests:requests.length-before,worldDeadlineUnchanged:true};
  }finally{w.close();}
 });
 async function checkPersonalAccess(redirect){
  const dom=new JSDOM('<div id="content_value"></div>',{url:base});
  const w=dom.window,requests=[],mode={includeVillages:false},savedAt=Date.now()-7200000;
  try{
   w.indexedDB=new IDBFactory();w.confirm=()=>true;w.game_data={player:{id:1}};
   w.fetch=async (url,options)=>{
    const route=new URL(url),type=route.searchParams.get('type');
    requests.push(type||route.pathname);
    if(redirect&&type==='loot_vil'){
     assert.equal(options.redirect,'manual');
     return {ok:false,status:0,type:'opaqueredirect',url:''};
    }
    const body=type==='loot_vil'?'<div id="bot_check"></div>':
     smallRanking(type,0,1,null).replace('<table id=', '<p>My score today: <b>10</b></p><table id=')+
     '<span id="serverDate">03/12/2026</span><span id="serverTime">12:00:00</span>';
    return {ok:true,status:200,url,text:async()=>body};
   };
   const cache=source.createRankingCache(w);
   await cache.write(base,[{id:'1',name:'Player 1',scavenge:10,loot:10,total:20,villages:0,
    scavengeDate:'yesterday',lootDate:'yesterday',villagesDate:'—'}],savedAt,{...mode,complete:true});
   source.mount(w,cache);
   const panel=w.document.getElementById('sg-combined-records'),refresh=panel.querySelector('[data-action="refresh"]');
   await until(()=>!refresh.hidden&&!refresh.disabled);
   const villages=panel.querySelector('[data-field="include-villages"]');
   villages.checked=false;await villages.onchange();
   await until(()=>!refresh.disabled);
   await refresh.onclick();
   assert.deepEqual(requests.slice(0,2).sort(),['loot_res','scavenge']);
   assert.deepEqual(requests.slice(2),['loot_vil']);
   assert.match(panel.querySelector('[data-role="refresh-warning"]').textContent,/Failed during Today.*verification/i);
   assert.equal((await cache.read(base,mode)).loadedAt,savedAt);
   assert.ok((await source.createWorldRefreshGate(w).read()).nextAllowedAt>Date.now());
   return {requests,personalRedirect:redirect,requestsAfterVerification:0,previousSnapshotPreserved:true,committedCooldownRetained:true};
  }finally{w.close();}
 }
 await check('Full Refresh stops at a verification page with village counts off',()=>checkPersonalAccess(false));
 await check('Library stops at a redirect on the personal village page without retrying or reading exports',()=>checkPersonalAccess(true));
 async function checkExportAccess(redirect){
  const {window:w}=new JSDOM('<div id="content_value"></div>',{url:base});
  const requests=[];
  const prompt='<div id="bot_check">Verification required</div>';
  try{
   w.indexedDB=new IDBFactory();w.confirm=()=>true;w.game_data={player:{id:1}};
   w.fetch=async (url,options)=>{
    const route=new URL(url);
    requests.push(route.searchParams.get('type')||route.pathname);
    if(route.pathname==='/map/player.txt'){
     if(redirect){
      assert.equal(options.redirect,'manual');
      return {ok:false,status:302,url,headers:new Headers({Location:'/login'})};
     }
     return {ok:true,status:200,url,headers:new Headers({'Content-Type':'text/html'}),text:async()=>prompt};
    }
    return singlePlayerResponse(url);
   };
   const cache=source.createRankingCache(w),gate=source.createWorldRefreshGate(w);
   await cache.write(base,[{id:'1',name:'Player 1',scavenge:10,loot:10,total:20,villages:1,points:100,
    scavengeDate:'yesterday',lootDate:'yesterday',villagesDate:'yesterday'}],Date.now()-7200000,{complete:true});
   const previous=await cache.read(base);
   source.mount(w,cache);
   const panel=w.document.getElementById('sg-combined-records'),refresh=panel.querySelector('[data-action="refresh"]');
   await until(()=>!refresh.hidden&&!refresh.disabled);
   w.document.body.insertAdjacentHTML('beforeend',prompt);
   await refresh.onclick();
   assert.deepEqual(requests,[],'an active verification prompt must prevent collection');
   assert.equal((await gate.read()).nextAllowedAt,0);
   assert.deepEqual(await cache.read(base),previous);

   w.document.getElementById('bot_check').remove();
   await until(()=>!refresh.disabled);
   await refresh.onclick();
   assert.deepEqual(requests.slice(0,3).sort(),[...types].sort());
   assert.deepEqual(requests.slice(3),['/map/player.txt'],'verification during a public export must stop all remaining downloads');
   assert.deepEqual(await cache.read(base),previous);
   assert.ok((await gate.read()).nextAllowedAt>Date.now());
   assert.match(panel.querySelector('[data-role="refresh-warning"]').textContent,/verification|access/i);
   return {preflightRequests:0,preflightUsedHour:false,exportRequests:requests.slice(3),exportRedirect:redirect,
    requestsAfterVerification:0,previousSnapshotPreserved:true,committedCooldownRetained:true};
  }finally{w.close();}
 }
 await check('Library stops for verification before a world start and during a public export',()=>checkExportAccess(false));
 await check('Library rejects an HTTP 302 on the first export without retrying or saving',()=>checkExportAccess(true));
 await check('Library rejects interrupted rankings before publishing totals',async()=>{
  const defects={notice:/Unsupported ranking row/i,empty:{code:'INCOMPLETE_RANKING'},'tied successor':{code:'INCOMPLETE_RANKING'},'invalid offset':/Invalid ranking navigation offset/i,'rank gap':/ranking.*(gap|position)/i};
  for(const [defect,message] of Object.entries(defects)){
   const sim=scheduler(),offsets=[];
   const job=source.loadRankings({url:base,includeVillages:false,clock:sim.clock,wait:sim.wait,parseHTML,fetch:async url=>{
    const params=new URL(url).searchParams,type=params.get('type'),offset=Number(params.get('offset'));
    if(type==='scavenge')offsets.push(offset);
    let issue=null;
    if(type==='scavenge'){
     if(offset===6)issue=defect==='tied successor'?'empty':defect;
     if(offset===8&&defect==='tied successor')issue=defect;
    }
    const html=smallRanking(type,offset,2,offset<8?offset+2:null,issue);
    return {ok:true,url,text:async()=>html};
   }});
   await assert.rejects(sim.drive(job),message);
   if(defect==='empty'||defect==='tied successor'){
    assert.deepEqual(offsets,[0,2,4,6,6,8],'recheck the empty page before verifying the populated successor');
   }
  }
  for(const partial of [{status:206},{status:200,headers:new Headers({'Content-Range':'bytes 0-127/1024'})}]){
   const sim=scheduler();
   const job=source.loadRankings({url:base,includeVillages:false,clock:sim.clock,wait:sim.wait,parseHTML,
    fetch:async url=>({url,ok:true,...partial,text:async()=>smallRanking(new URL(url).searchParams.get('type'),0,0,null)})});
   await assert.rejects(sim.drive(job),{code:'PARTIAL_RANKING'});
  }
  for(const cut of ['header','pagination']){
   const interrupted=scheduler();
   const truncated=source.loadRankings({url:base,includeVillages:false,clock:interrupted.clock,wait:interrupted.wait,parseHTML,
    fetch:async url=>({url,ok:true,status:200,text:async()=>{
     const type=new URL(url).searchParams.get('type');
     if(type!=='scavenge')return smallRanking(type,0,1,null);
     const page=smallRanking(type,0,1,1);
     return page.slice(0,cut==='header'?page.indexOf('</tr>')+5:page.indexOf('<a href="?screen=ranking'));
    }})});
   await assert.rejects(interrupted.drive(truncated),{code:'PARTIAL_RANKING'});
  }
  const hidden=smallRanking('scavenge',0,1,null).replace('>99<','>9<span hidden>9</span><');
  assert.throws(()=>source.parsePage(parseHTML(hidden),base,'scavenge'),/hidden/i);
  for(const score of ['12<br>99','1,234.567']){
   const ambiguous=smallRanking('scavenge',0,1,null).replace('>99<','>'+score+'<');
   assert.throws(()=>source.parsePage(parseHTML(ambiguous),base,'scavenge'),/score|number/i);
  }
  assert.equal(source.parseScore('1,234,567'),1234567);
  return {rejected:Object.keys(defects),linkedEmptySuccessorChecked:true,partial206Rejected:true,truncated200Rejected:true,truncatedPaginationRejected:true,contentRangeRejected:true,hiddenDigitsRejected:true,ambiguousScoresRejected:true};
 });
 await check('Library follows native ranking order with ID joins, ranks and fixed limits despite faster caller options',async()=>{
  const sim=scheduler(),starts=[],requested=new Map(types.map(type=>[type,[]])),progress=[];let active=0,peak=0,firstPages=0;
  // Deliberately request the former fastest profile via the direct reader API.
  const delay=25,concurrency=64;
  rows=await sim.drive(source.loadRankings({url:base,concurrency,delay,clock:sim.clock,wait:sim.wait,parseHTML,onProgress:p=>progress.push(p),onFirstPage:()=>firstPages++,fetch:async(url,options)=>{
   const u=new URL(url);assert.equal(u.origin,new URL(base).origin);assert.equal(options.credentials,'same-origin');const type=u.searchParams.get('type'),offset=Number(u.searchParams.get('offset'));assert.ok(types.includes(type));starts.push(sim.clock());requested.get(type).push(offset);active++;peak=Math.max(peak,active);
   return {ok:true,url,text:async()=>{await sim.wait(1200,options.signal);active--;return rankingHTML(type,offset);}};
  }}));
  assert.equal(active,0);
  assert.equal(peak,requestCap,'three slots must cover the entire response body');
  const minStartSpacingMs=minimumSpacing(starts);
  assert.equal(minStartSpacingMs,intervalMs,'all categories share the same 300 ms start gate');
  assert.equal(rows.length,players);assert.equal(new Set(rows.map(r=>r.id)).size,players);
  rows.forEach((row,i)=>{const id=i+1;assert.equal(row.id,String(id));assert.equal(row.scavenge,100000-2*id);assert.equal(row.loot,200000+id);assert.equal(row.villages,10000+id);assert.equal(row.total,300000-id);assert.equal(row.rank,id);assert.equal(row.tribe.id,id%2?'5':'9');});
  const nativeOffsets=Array.from({length:pages},(_,i)=>i*25);
  for(const type of types)assert.deepEqual(requested.get(type),nativeOffsets,type+' must follow the native page order exactly once');
  const offsets=[...requested.values()];
  const distinctRequestedOffsets=offsets.reduce((sum,list)=>sum+new Set(list).size,0);
  const beyondEndProbeRequests=offsets.flat().filter(offset=>offset>=players).length;
  const last=progress.at(-1);assert.equal(last.overallPages,402);assert.equal(last.overallTotalPages,402);for(const category of last.categoryProgress){assert.equal(category.pages,134);assert.equal(category.total,134);assert.equal(category.done,true);}assert.equal(firstPages,3);
  return {syntheticWorld:'synthetic-world.invalid',htmlParser:'one jsdom DOMParser for all responses',players:rows.length,recordPages:402,pagesPerCategory:134,rowsPerPage:25,actualRequestAttempts:starts.length,distinctRequestedOffsets,nativeOrderPerCategory:true,beyondEndProbeRequests,minStartSpacingMs,peakBodyInclusiveRequests:peak,virtualElapsedMs:sim.clock(),bodyLatencyMs:1200,requestedDelayMs:delay,requestedConcurrency:concurrency,fasterOptionsClamped:true,sourceCounts:last.categoryProgress};
 });
 // Check the interactions on the frozen script with normal panel storage.
 await check('Library filters players by one twentieth of own points before ranking by distance without requests',async()=>{
  const {window:w}=new JSDOM('<div id="content_value"></div>',{url:base});
  let requests=0;
  try{
   w.indexedDB=new IDBFactory();w.game_data={player:{id:99,points:20000},village:{x:500,y:500}};
   w.fetch=()=>{requests++;throw Error('Unexpected game request');};
   const cache=source.createRankingCache(w),loadedAt=Date.now()-3600000;
   const sample=rows.slice(0,4).map((row,i)=>({...row,points:[999,1000,1200,null][i]}));
   await cache.write(base,sample,loadedAt,{complete:true});
   const map={loadedAt,continents:['55'],players:{1:['55'],2:['55'],3:['55'],4:['55']},
    positions:{1:[501500],2:[502500],3:[520500],4:[503500]}};
   source.mount(w,cache,undefined,undefined,null,{cache:{read:async()=>map}});
   const field=name=>w.document.querySelector('[data-field="'+name+'"]');
   const listed=()=>Array.from(w.document.querySelectorAll('[data-role=ranking-table] tbody .sg-player a'),a=>a.textContent);
   const size=field('minimum-points'),distance=field('distance-enabled');
   await until(()=>!size.disabled&&!distance.disabled);
   assert.equal(size.checked,false);assert.equal(listed().length,4);
   distance.click();assert.deepEqual(listed(),[sample[0].name,sample[1].name,sample[3].name]);
   size.click();assert.deepEqual(listed(),[sample[1].name]);
   assert.equal(w.document.querySelector('[data-role=ranking-table] tbody tr').cells[0].firstChild.textContent,'1');
   distance.click();assert.deepEqual(listed(),[sample[1].name,sample[2].name]);
   size.click();assert.equal(listed().length,4);assert.equal(requests,0);
   return {minimumPoints:1000,viewerPoints:20000,matchingNearbyPlayers:1,unknownScoresHidden:true,filterRequests:requests};
  }finally{w.close();}
 });
 await check('Library recovers a growing final page and unlocks world actions on a filter change at expiry',async()=>{
  const {window:w}=new JSDOM('<div id="content_value"></div>',{url:base});
  const realNow=Date.now,action=name=>w.document.querySelector('[data-action="'+name+'"]');
  try{
   w.indexedDB=new IDBFactory();w.confirm=()=>true;w.game_data={player:{id:1,points:152}};
   const cache=source.createRankingCache(w),gate=source.createWorldRefreshGate(w);
   const sim=scheduler(),offsets=[],previousAt=Date.now()-7200000;
   let requests=0;
   await cache.write(base,rows.slice(0,74),previousAt,{complete:true});
   w.fetch=async url=>{
    requests++;
    const params=new URL(url).searchParams,type=params.get('type'),offset=Number(params.get('offset'));
    if(!type)return singlePlayerResponse(url);
    const missing=type==='scavenge'&&offset===50&&!offsets.includes(50);
    if(type==='scavenge')offsets.push(offset);
    return {ok:true,status:200,url,text:async()=>smallRanking(type,offset,25,offset<50?offset+25:null,missing?'missing middle row':undefined)};
   };
   source.mount(w,cache,options=>sim.drive(source.loadRankings({...options,clock:sim.clock,wait:sim.wait,parseHTML})));
   await until(()=>!action('refresh').hidden&&!action('refresh').disabled);
   await action('refresh').onclick();
   assert.deepEqual(offsets,[0,25,50,50]);
   const saved=await cache.read(base),player=saved.rows.find(row=>row.id==='63');
   assert.equal(saved.previous.loadedAt,previousAt);assert.equal(saved.rows.length,75);
   assert.equal(player.scavenge,37);assert.equal(player.total,74);
   const {nextAllowedAt}=await gate.read(),before=requests;
   const controls=['refresh','quick-refresh','refresh-continents'].map(action);
   assert.ok(nextAllowedAt>Date.now()&&controls.every(button=>button.disabled));
   // Reach the deadline without firing the old timer or refocusing the panel.
   Date.now=()=>nextAllowedAt;
   const filter=w.document.querySelector('[data-field=minimum-points]');
   filter.click();assert.ok(filter.checked);
   assert.match(w.document.querySelector('[data-role=world-refresh]').textContent,/Refresh ready/);
   assert.ok(controls.every(button=>!button.disabled));
   assert.equal((await gate.read()).nextAllowedAt,nextAllowedAt);assert.equal(requests,before);
   return {growingRankingOffsets:offsets,previousPlayers:74,players:saved.rows.length,restoredRank:63,
    restoredTotal:player.total,controlsUnlocked:controls.length,expiryRequests:requests-before,deadlineUnchanged:true};
  }finally{Date.now=realNow;action('close')?.click();w.close();}
 });
 for(const returns of [true,false]){
  const scenario=returns?'restores a missing last player masked by a newcomer':'accepts a confirmed departure when a newcomer replaces the last player';
  await check('Library '+scenario,async()=>{
   const {window:w}=new JSDOM('<div id="content_value"></div>',{url:base});
   const action=name=>w.document.querySelector('[data-action="'+name+'"]');
   try{
    w.indexedDB=new IDBFactory();w.confirm=()=>true;w.game_data={player:{id:1}};
    const cache=source.createRankingCache(w),sim=scheduler(),previousAt=Date.now()-7200000;
    const offsets={scavenge:[],loot_res:[],loot_vil:[]},files=[];
    // Only scavenging listed player 75. Player 74 joins just above them.
    const previous=Array.from({length:73},(_,i)=>({
     id:String(i+1),name:'Player '+(i+1),scavenge:99-i,loot:99-i,total:198-2*i,
     villages:99-i,scavengeDate:'yesterday',lootDate:'yesterday',villagesDate:'yesterday'
    }));
    previous.push({id:'75',name:'Player 75',scavenge:24,loot:0,total:24,villages:0,
     scavengeDate:'yesterday',lootDate:'—',villagesDate:'—'});
    await cache.write(base,previous,previousAt,{complete:true});
    w.fetch=async url=>{
     const {pathname,searchParams}=new URL(url);
     const type=searchParams.get('type'),offset=Number(searchParams.get('offset'));
     if(!type){files.push(pathname);return singlePlayerResponse(url);}
     const restored=returns&&type==='scavenge'&&offsets[type].includes(50);
     offsets[type].push(offset);
     const count=offset===50&&!restored?24:25;
     return {ok:true,status:200,url,text:async()=>smallRanking(type,offset,count,offset<50?offset+25:null)};
    };
    source.mount(w,cache,options=>sim.drive(source.loadRankings({...options,clock:sim.clock,wait:sim.wait,parseHTML})));
    await until(()=>!action('refresh').hidden&&!action('refresh').disabled);
    await action('refresh').onclick();
    assert.deepEqual(offsets,{scavenge:[0,25,50,50],loot_res:[0,25,50],loot_vil:[0,25,50]});
    const saved=await cache.read(base),last=saved.rows.find(row=>row.id==='75');
    assert.equal(saved.previous.loadedAt,previousAt);assert.equal(saved.previous.rows.length,74);
    assert.equal(saved.previous.rows.find(row=>row.id==='75').total,24);
    assert.equal(saved.rows.length,returns?75:74);assert.ok(saved.rows.some(row=>row.id==='74'));
    if(returns)assert.equal(last.total,25);else assert.equal(last,undefined);
    assert.equal(saved.quick,undefined);assert.equal(files.length,6);
    assert.ok((await source.createWorldRefreshGate(w).read()).nextAllowedAt>Date.now());
    return {lastPlayerRecheck:offsets.scavenge,previousPlayers:74,players:saved.rows.length,
     returned:returns,newTotal:last?.total??null,previousTotal:24,worldExports:files.length,cooldownRetained:true};
   }finally{action('close')?.click();w.close();}
  });
 }
 await check('Library rechecks shared scores against the newest Full despite a later Quick in the selected mode',async()=>{
  const {window:w}=new JSDOM('<div id="content_value"></div>',{url:base});
  const action=name=>w.document.querySelector('[data-action="'+name+'"]');
  try{
   w.indexedDB=new IDBFactory();w.confirm=()=>true;w.game_data={player:{id:1}};
   const cache=source.createRankingCache(w),sim=scheduler(),offsets=[];
   const hour=3600000,selectedAt=Date.now()-5*hour,otherMode={includeVillages:false};
   const records=Array.from({length:75},(_,i)=>({
    id:String(i+1),name:'Player '+(i+1),scavenge:99-i,loot:99-i,total:198-2*i,
    villages:0,scavengeDate:'yesterday',lootDate:'yesterday',villagesDate:'—'
   }));
   const selected=records.map(row=>({...row,villages:1,villagesDate:'yesterday'}));
   Object.assign(selected[74],{scavenge:0,total:25,scavengeDate:'—'});
   await cache.write(base,selected,selectedAt,{complete:true});
   await cache.write(base,records,selectedAt+2*hour,{...otherMode,complete:true});
   const scores=selected.map(({id})=>({id,points:100,oda:null,odd:null,ods:null,odTotal:null}));
   await cache.writeQuick(base,scores,selectedAt+3*hour,{includeVillages:true,fullLoadedAt:selectedAt});
   const other=await cache.read(base,otherMode);
   w.fetch=async url=>{
    const params=new URL(url).searchParams,type=params.get('type'),offset=Number(params.get('offset'));
    if(!type)return singlePlayerResponse(url);
    const short=type==='scavenge'&&offset===50&&!offsets.includes(50);
    if(type==='scavenge')offsets.push(offset);
    return {ok:true,status:200,url,text:async()=>smallRanking(type,offset,short?24:25,offset<50?offset+25:null)};
   };
   source.mount(w,cache,options=>sim.drive(source.loadRankings({...options,clock:sim.clock,wait:sim.wait,parseHTML})));
   await until(()=>!action('refresh').hidden&&!action('refresh').disabled);
   await action('refresh').onclick();
   assert.deepEqual(offsets,[0,25,50,50]);
   const saved=await cache.read(base),player=saved.rows.find(row=>row.id==='75');
   assert.equal(player.scavenge,25);
   assert.equal(player.total,50);
   assert.equal(saved.previous.loadedAt,selectedAt);
   assert.equal(saved.previous.rows.find(row=>row.id==='75').scavenge,0);
   assert.deepEqual(await cache.read(base,otherMode),other);
   return {sharedFullOffsets:offsets,recoveredTotal:player.total,selectedHistoryPreserved:true,otherModeUnchanged:true};
  }finally{action('close')?.click();w.close();}
 });
 await check('Library ranks only verified resource totals in a newer partial and preserves the complete history',async()=>{
  const {window:w}=new JSDOM('<div id="content_value"></div>',{url:base});
  const find=selector=>w.document.querySelector('#sg-combined-records '+selector);
  const toggle=()=>find('[data-action=show-partial]');
  const table=()=>find('[data-role=ranking-table]');
  let requests=0;
  try{
   w.indexedDB=new IDBFactory();w.game_data={player:{id:1}};
   w.fetch=async()=>{requests++;throw Error('Restoring or switching views must stay local');};
   const cache=source.createRankingCache(w),hour=3600000,loadedAt=Date.now()-hour;
   await cache.write(base,rows.slice(0,4),loadedAt-2*hour,{complete:true});
   const full=await cache.read(base),before=await cache.describe(base);
   // The highest observed amount is a lower bound. It must not consume
   // a rank. The other players tie at 100 or have a complete total of 80.
   const scores=[[null,150],[60,40],[70,30],[80,0]];
   const partial={loadedAt,complete:false,includeVillages:true,loadedPages:4,totalPages:null,
    completedSources:{scavenge:false,loot_res:true,loot_vil:false},
    gaps:[{type:'scavenge',offset:25,missing:1,rank:50},
     {type:'loot_vil',offset:25,reason:'budget',missing:null,rank:null}],
    rows:scores.map(([scavenge,loot],i)=>({...rows[i],name:'Current '+(i+1),scavenge,loot,
     villages:null,total:(scavenge??0)+loot,scavengeDate:i?'today':'—',villagesDate:'—',
     pending:{scavenge:!i,loot:false,villages:true,total:!i}}))};
   assert.equal(await cache.writePartial(base,partial),true);
   source.mount(w,source.createRankingCache(w));
   await until(()=>!toggle().hidden&&!toggle().disabled&&table());
   const verify=()=>{
    assert.equal(toggle().textContent,'View complete ranking');
    const coverage=find('[data-role=verified-coverage]');
    assert.equal(coverage.closest('[hidden]'),null);
    assert.match(coverage.textContent,/3\s*(?:of|\/)\s*4/i);
    assert.match(coverage.textContent,/75(?:[.,]0+)?%/);
    assert.match(table().tHead.rows[0].cells[0].textContent,/Provisional\s*rank/i);
    const byName=new Map([...table().tBodies[0].rows].map(row=>[row.cells[2].textContent,row.cells]));
    assert.deepEqual(scores.map((_,i)=>byName.get('Current '+(i+1))[0].textContent),['—','1','1','3']);
    const uncertain=byName.get('Current 1');
    assert.equal(uncertain[4].textContent,'≥ 150');
    assert.equal(uncertain[7].textContent,'—');
    assert.equal(byName.get('Current 2')[6].textContent,'—');
    assert.equal(byName.get('Current 4')[5].textContent,'0');
    assert.equal(table().querySelector('[data-action=player-history], [data-role=total-change]'),null);
   };
   verify();
   toggle().click();
   assert.equal(toggle().textContent,'View partial results');
   assert.match(table().textContent,/Synthetic Player/);
   assert.ok(table().querySelector('[data-action=player-history]'));
   toggle().click();
   verify();
   assert.deepEqual(await cache.read(base),full);
   assert.equal((await cache.describe(base)).count,before.count);
   assert.equal(requests,0);
   return {listedPlayers:4,verifiedTotals:3,coveragePercent:75,provisionalRanks:[1,1,3],
    lowerBoundUnranked:true,completeHistoryPreserved:true,viewRequests:requests};
  }finally{find('[data-action=close]')?.click();w.close();}
 });
 await check('Library checks newer shared records across Villages settings before displaying partial results',async()=>{
  const {window:w}=new JSDOM('<div id="content_value"></div>',{url:base});
  const action=name=>w.document.querySelector('[data-action="'+name+'"]');
  try{
   w.indexedDB=new IDBFactory();w.confirm=()=>true;w.game_data={world:'synthetic',player:{id:1}};
   w.localStorage.setItem('sg-combined-records:library-settings:v1:'+w.location.origin+':synthetic',
    JSON.stringify({version:1,pageSize:25,view:'tribes',tribeOnly:false,selectedTribe:'',includeVillages:true}));
   const favorites=source.createFavorites(w,'synthetic');
   favorites.toggle('2');favorites.dispose();
   const cache=source.createRankingCache(w),sim=scheduler(),offsets=[],unexpected=[];
   await cache.write(base,[rows[0]],Date.now()-10800000,{complete:true});
   w.fetch=async url=>{
    const params=new URL(url).searchParams,type=params.get('type'),offset=Number(params.get('offset'));
    if(!['scavenge','loot_res'].includes(type))unexpected.push(new URL(url).pathname);
    if(type==='scavenge')offsets.push(offset);
    const html=type==='scavenge'?smallRanking(type,offset,offset===2?1:2,offset<4?offset+2:null)
     :smallRanking(type,offset,offset?0:1,null);
    return {ok:true,status:200,url,text:async()=>html};
   };
   source.mount(w,cache,options=>sim.drive(source.loadRankings({...options,clock:sim.clock,wait:sim.wait,parseHTML})));
   await until(()=>!action('refresh').hidden&&!action('refresh').disabled);
   w.document.querySelector('[data-field=include-villages]').click();
   await until(()=>!action('refresh').disabled);
   // No update event for this write. Player 2 now has a positive plunder record.
   const newer=rows.filter(row=>['1','2'].includes(row.id));
   assert.equal(newer.length,2);
   await source.createRankingCache(w).write(base,newer,Date.now()-7200000,{complete:true});
   const before=await cache.read(base);
   await action('refresh').onclick();
   assert.deepEqual(offsets,[0,2,4,2]);
   assert.deepEqual(unexpected,[],'no village ranking or cross-mode Quick');
   assert.equal(action('show-partial').disabled,false);
   const view=w.document.querySelector('[data-field=view]');
   assert.equal(view.value,'tribes');
   assert.equal(action('show-partial').textContent,'View complete ranking');
   view.value='favorites';view.dispatchEvent(new w.Event('change'));
   const table=w.document.querySelector('[data-role=ranking-table]');
   assert.equal(table.tBodies[0].rows.length,1);
   const player=[...table.tBodies[0].rows].find(row=>row.textContent.includes('Player 2'));
   assert.equal(player.cells[0].textContent,'—');
   assert.equal(player.cells[5].textContent,'—');
   assert.equal(player.cells[4].textContent,'≥ 98');
   action('show-partial').click();
   view.value='players';view.dispatchEvent(new w.Event('change'));
   action('compare-players').click();
   const selected=()=>w.document.querySelector('[data-field=compare-player]');
   const id=selected().dataset.id;
   selected().click();
   action('show-partial').click();
   action('show-partial').click();
   assert.equal(selected().dataset.id,id);
   assert.equal(selected().checked,true);
   assert.deepEqual(offsets,[0,2,4,2]);
   assert.deepEqual(unexpected,[]);
   assert.deepEqual(await cache.read(base),before);
   assert.ok(!await cache.read(base,{includeVillages:false}));
   return {readNewerSharedRecords:true,partialFavorites:true,comparisonRestored:true,scavengeOffsets:offsets,missingPlunder:player.cells[5].textContent,
    minimumTotal:player.cells[4].textContent,originalFullPreserved:true,crossModeQuickRequests:unexpected.length};
  }finally{action('close')?.click();w.close();}
 });
 await check('Library Quick fallback waits for an overlapping HTTP 429 retry delay',async()=>{
  const {window:w}=new JSDOM('<div id="content_value"></div>',{url:base});
  try{
   w.indexedDB=new IDBFactory();w.confirm=()=>true;w.game_data={player:{id:1}};
   const cache=source.createRankingCache(w),gate=source.createWorldRefreshGate(w);
   const one=rows.find(row=>row.id==='1');
   await cache.write(base,[one],Date.now()-7200000,{complete:true});
   const before=await cache.read(base),exports=[];
   let release,limitedAt,firstExport;
   const pending=new Promise(resolve=>{release=resolve;});
   w.fetch=async url=>{
    const u=new URL(url),type=u.searchParams.get('type'),offset=Number(u.searchParams.get('offset'));
    if(!type){
     firstExport??=performance.now();
     exports.push(u.pathname);
     return singlePlayerResponse(url);
    }
    if(type==='scavenge'){
     await pending;limitedAt=performance.now();
     return {ok:false,status:429,headers:new Headers()};
    }
    if(offset){release();await tick();}
    // Return the previous player on the second page as throttling starts.
    const html=smallRanking(type,0,1,!offset&&type==='loot_res'?1:null);
    return {ok:true,status:200,url,text:async()=>html};
   };
   source.mount(w,cache);
   const button=w.document.querySelector('[data-action=refresh]');
   await until(()=>!button.hidden&&!button.disabled);
   await button.onclick();
   assert.deepEqual(exports,profile.worldExports);
   const delay=firstExport-limitedAt;
   assert.ok(delay>=999);
   const {quick,...full}=await cache.read(base);
   assert.deepEqual(full,before);
   assert.equal(quick.rows[0].points,152);
   assert.ok((await gate.read()).nextAllowedAt>Date.now());
   return {fallbackWaitMs:Math.round(delay),quickExportCount:exports.length,throttledFullPreserved:true};
  }finally{w.document.querySelector('[data-action=close]')?.click();w.close();}
 });
 await check('Library recovers a transient 24/25 first page with one paced recheck',async()=>{
  const sim=scheduler(),starts=[],offsets=[];
  const recovered=await sim.drive(source.loadRankings({url:base,includeVillages:false,allowPartial:true,
   clock:sim.clock,wait:sim.wait,parseHTML,fetch:async url=>{
    const params=new URL(url).searchParams,type=params.get('type'),offset=Number(params.get('offset'));
    starts.push(sim.clock());
    if(type!=='scavenge')return singlePlayerResponse(url);
    offsets.push(offset);
    const count=offset===0?(offsets.length===1?24:25):1;
    return {ok:true,status:200,url,text:async()=>smallRanking(type,offset,count,offset===0?25:null)};
   }}));
  assert.deepEqual(offsets,[0,0,25]);
  assert.equal(recovered.length,26);
  assert.equal(recovered.find(row=>row.id==='25').scavenge,75);
  assert.equal(recovered.find(row=>row.id==='26').scavenge,74);
  const minStartSpacingMs=minimumSpacing(starts);
  assert.ok(minStartSpacingMs>=intervalMs);
  return {firstPageRequests:offsets,players:recovered.length,recoveredPlayer:'25',minStartSpacingMs};
 });
 async function checkShortPage(persistent){
  const {window:w}=new JSDOM('<div id="content_value"></div>',{url:base});
  const sim=scheduler(),starts=[],offsets=[],exportPaths=[];
  w.indexedDB=new IDBFactory();w.confirm=()=>true;w.game_data={player:{id:1}};
  const cache=source.createRankingCache(w),gate=source.createWorldRefreshGate(w);
  let admission,loads=0;
  try{
   // Use one existing saved player so this follows the normal refresh path.
   await cache.write(base,[{...rows[0],name:'Saved player',points:100}],Date.now()-7200000,{complete:true});
   const original=await cache.read(base);
   w.fetch=async(url,options)=>{
    const u=new URL(url);
    assert.equal(u.origin,new URL(base).origin);assert.equal(options.credentials,'same-origin');
    if(u.pathname!=='/game.php'){
     exportPaths.push(u.pathname);
     assert.ok(profile.worldExports.includes(u.pathname));
     const data=u.pathname==='/map/village.txt'?'1,Town,503,504,1,152,1':u.pathname==='/map/player.txt'?'1,One,5,1,152,1':'1,1,20';
     return {ok:true,status:200,url,text:async()=>data};
    }
    starts.push(sim.clock());
    const type=u.searchParams.get('type'),offset=Number(u.searchParams.get('offset'));
    assert.ok(types.includes(type));
    const short=type==='scavenge'&&offset===2275&&(persistent||!offsets.includes(offset));
    if(type==='scavenge')offsets.push(offset);
    return {ok:true,status:200,url,text:async()=>{
     await sim.wait(1200,options.signal);
     return type==='scavenge'?rankingHTML(type,offset,short?24:25):smallRanking(type,0,1,null);
    }};
   };
   const panelStarts=observePanelStarts(w);
   source.mount(w,cache,async options=>{
    loads++;admission=await gate.read();
    return sim.drive(source.loadRankings({...options,clock:sim.clock,wait:sim.wait,parseHTML}));
   });
   const refresh=w.document.querySelector('[data-action="refresh"]');
   await until(()=>!refresh.hidden&&!refresh.disabled);
   await refresh.onclick();
   assert.equal(loads,1);
   assert.ok(admission.nextAllowedAt>Date.now());
   assert.deepEqual(await gate.read(),admission);
   const sequence=offsets.filter(offset=>offset===2275||offset===2300);
   assert.deepEqual(sequence,[2275,2300,2275]);
   assert.equal(offsets.length,new Set(offsets).size+1,'only the short scavenging page needs a second read');
   const minStartSpacingMs=minimumSpacing(starts);
   assert.ok(minStartSpacingMs>=intervalMs);
   const saved=await cache.read(base);
   if(persistent){
    assert.deepEqual(exportPaths,profile.worldExports);
    assert.ok(minimumSpacing(panelStarts.slice(starts.length-1))>=intervalMs,'Quick fallback must share the panel start gate');
    const {quick,...full}=saved;
    assert.deepEqual(full,original,'partial records must never replace a complete Full');
    assert.ok(quick.loadedAt>full.loadedAt);
    assert.deepEqual(quick.rows.map(row=>[row.id,row.points,row.oda,row.odd,row.ods,row.odTotal]),[['1',152,20,20,20,20]]);
    const map=await source.createContinentCache(w).read(base);
    assert.deepEqual(map.positions['1'],[503504]);
    const find=selector=>w.document.querySelector('#sg-combined-records '+selector);
    const tableRows=()=>find('[data-role="ranking-table"]').tBodies[0].rows;
    const toggle=()=>find('[data-action="show-partial"]');
    const checkPartial=()=>{
     assert.equal(toggle().textContent,'View complete ranking');
     assert.equal(tableRows().length,25);
     assert.match(tableRows()[0].textContent,/Synthetic Player 1/);
     assert.equal(tableRows()[0].cells[0].textContent,'1');
     assert.equal(find('[data-role="player-points"]').firstChild.textContent,'152');
     assert.equal(find('[data-field=minimum-points]').disabled,true);
    };
    const checkSaved=()=>{
     assert.equal(toggle().textContent,'View partial results');
     assert.equal(tableRows().length,1);
     assert.match(tableRows()[0].textContent,/Saved player/);
     assert.equal(find('[data-role="player-points"]').firstChild.textContent,'152');
     assert.equal(find('[data-action=refresh]').disabled,true);
    };
    checkPartial();
    const requests=panelStarts.length;
    toggle().click();
    checkSaved();
    const messages=[...find('[data-role="status-copy"]').children]
     .filter(node=>!node.closest('[hidden]')&&node.style.display!=='none'&&!node.matches('button'));
    assert.ok(messages.some(node=>/partial|incomplete/i.test(node.textContent)),'the saved view must warn about incomplete rankings');
    assert.equal(toggle().closest('[hidden]'),null);
    assert.equal(toggle().disabled,false);
    const size=find('[data-field=minimum-points]');
    size.click();
    assert.equal(size.checked,true);
    toggle().click();
    await until(()=>tableRows().length>1);
    checkPartial();
    toggle().click();
    await until(()=>tableRows().length===1);
    checkSaved();
    assert.equal(size.disabled,false);
    assert.equal(size.checked,true);
    find('[data-action="close"]').click();
    source.mount(w,source.createRankingCache(w));
    await until(()=>!toggle().hidden&&!toggle().disabled);
    assert.match(find('[data-role=partial-ranking]').textContent,/saved.*scavenging.*offset 2275/i);
    checkPartial();
    toggle().click();
    checkSaved();
    toggle().click();
    checkPartial();
    assert.equal(panelStarts.length,requests,'reopening and switching views must stay local');
    assert.deepEqual(await cache.read(base),saved);
    assert.deepEqual(await gate.read(),admission);
    return {scavengeBoundaryRequests:sequence,initialRowCount:24,recheckedRowCount:24,minStartSpacingMs,
     rankingLoads:loads,fullUnchanged:true,quickExports:exportPaths.length,updatedPoints:quick.rows[0].points,
     mapUpdated:true,partialWarningVisible:true,newerPartialDefault:true,partialViewRoundTrip:true,reopenedPartial:true,sizeFilterRestored:true,viewRequests:0,worldDeadlineUnchanged:true};
   }
   assert.match(w.document.querySelector('[data-role="status-copy"] [role="status"]').textContent,/^Complete:/);
   assert.equal(saved.rows.length,players);
   assert.equal(saved.previous.rows.length,1);
   saved.rows.forEach((row,i)=>{
    const id=i+1;
    assert.equal(row.id,String(id));assert.equal(row.rank,id);
    assert.equal(row.scavenge,100000-2*id);
    assert.equal(row.total,row.scavenge+(id===1?99:0));
   });
   return {scavengeBoundaryRequests:sequence,initialRowCount:24,recoveredRowCount:25,players:saved.rows.length,
    recoveredScavenge:saved.rows[2299].scavenge,rankingRequests:starts.length,minStartSpacingMs,rankingLoads:loads,worldDeadlineUnchanged:true};
  }finally{w.close();}
 }
 await check('Library Full Refresh recovers a transient short scavenging page at offset 2275 within one hourly collection',()=>checkShortPage(false));
 await check('Library keeps a persistent 24/25 gap separate from saved rankings and falls back to Quick in the same collection',()=>checkShortPage(true));
 async function checkStaleToday(split){
  const {window:w}=new JSDOM('<div id="content_value">'+ownHTML('scavenge','23:59:37')+'</div>',{url:base});
  w.indexedDB=new IDBFactory();w.confirm=()=>true;w.game_data={world:'synthetic',player:{id:42}};
  const find=selector=>w.document.querySelector(selector);
  const refresh=()=>find('[data-action=refresh-today]').onclick();
  const total=()=>find('[data-role=personal-today] tbody td:nth-child(2)').firstChild.textContent;
  const estimate=()=>find('[data-role=today-projection] strong');
  let nextDay=false,requests=0;
  try{
   w.fetch=async url=>{
    requests++;
    const type=new URL(url).searchParams.get('type');
    const afterMidnight=nextDay&&!(split&&requests===4);
    const body=afterMidnight?ownHTML(type,'00:00:02','04/12/2026').replace(/<b>\d+<\/b>/,'<b>0</b>'):ownHTML(type,'23:59:37');
    return {ok:true,status:200,url,text:async()=>body};
   };
   source.mount(w);
   await refresh();
   assert.equal(total(),'579');
   assert.ok(estimate());
   nextDay=true;
   await refresh();
   assert.equal(total(),'—');
   assert.equal(estimate(),null);
   find('[data-action=close]').click();
   source.mount(w);
   await tick();
   assert.equal(total(),'—');
   assert.equal(estimate(),null);
   assert.equal(requests,6);
   find('#serverDate').textContent='04/12/2026';
   find('#serverTime').textContent='00:00:02';
   await refresh();
   assert.equal(total(),'0');
   assert.equal(estimate(),null);
   assert.equal(requests,9);
   return {manualReads:3,mixedDays:split,staleValuesHidden:true,relaunchRequests:0,confirmedNewTotal:0};
  }finally{w.close();}
 }
 await check('Library hides stale Today values and projection across a server day change and panel relaunch',()=>checkStaleToday(false));
 await check('Library rejects mixed-day readings and hides stale Today values across relaunch',()=>checkStaleToday(true));
 await check('Today midnight estimate, private daily comparisons and independent cleanup',async()=>{
  const dom=new JSDOM('<div id="content_value">'+ownHTML('scavenge','16:00:00')+'</div>',{url:base});
  const w=dom.window;
  w.indexedDB=new IDBFactory();w.confirm=()=>true;w.game_data={world:'synthetic',player:{id:42}};
  const find=selector=>w.document.querySelector(selector);
  let requests=0;
  try{
   w.fetch=async url=>{
    requests++;
    const type=new URL(url).searchParams.get('type');
    return {ok:true,status:200,url,text:async()=>ownHTML(type,'16:00:00',find('#serverDate').textContent)};
   };
   source.mount(w);
   const refresh=find('[data-action=refresh-today]'),history=find('[data-action=daily-history]');
   await refresh.onclick();history.click();
   await until(()=>find('[data-role=daily-log]'));
   history.click();find('#serverDate').textContent='04/12/2026';
   await refresh.onclick();history.click();
   await until(()=>find('[data-role=daily-log] tbody')?.rows.length===2);
   const total=find('[data-role=daily-comparison] [data-metric=total]');
   assert.deepEqual([...total.cells].slice(1,5).map(cell=>cell.textContent),['579','579','579','0%']);
   assert.match(find('[data-role=today-projection] strong').textContent,/869/);
   find('[data-action=clear-personal-history]').click();
   await until(()=>!find('[data-role=daily-log]'));
   assert.match(find('[data-role=today-projection] strong').textContent,/869/);
   assert.equal(await source.createRankingCache(w).read(base),null);
   assert.equal(requests,6);
   return {completeDays:2,manualReads:2,additionalRequests:0,clearPreservedToday:true};
  }finally{w.close();}
 });
 await check('Native Today score and midnight estimate update while player history stays open',async()=>{
  const dom=new JSDOM('<div id="content_value">'+ownHTML('scavenge','16:00:00')+'</div>',{url:base});
  const w=dom.window,find=selector=>w.document.querySelector(selector);
  w.indexedDB=new IDBFactory();w.game_data={world:'synthetic',player:{id:42}};
  let requests=0;
  try{
   w.fetch=async url=>{
    requests++;
    return {ok:true,status:200,url,text:async()=>ownHTML(new URL(url).searchParams.get('type'),'16:00:00')};
   };
   await source.createRankingCache(w).write(base,[{id:'42',name:'Example',points:100,loot:600,scavenge:300,total:900,villages:12,
    lootDate:'yesterday',scavengeDate:'yesterday',villagesDate:'yesterday'}],Date.now()-60000,{complete:true});
   source.mount(w);
   await until(()=>find('[data-action=player-history]'));
   await find('[data-action=refresh-today]').onclick();
   assert.equal(requests,3);
   const saved=w.localStorage.getItem('sg-combined-records:today:v1:synthetic:42');
   assert.ok(saved);
   find('[data-action=player-history]').click();
   await until(()=>find('[data-role=history-chart]'));
   const graph=find('[data-role=history-chart]');
   assert.equal(find('[data-field=history-range]').value,'1');
   assert.match(graph.textContent,/Starting point/);
   assert.equal(graph.querySelectorAll('circle').length,1);
   assert.equal(graph.querySelector('path, line'),null);
   find('#serverTime').textContent='16:00:01';
   find('#content_value > p b').textContent='168';
   await tick();
   const cells=find('[data-role=personal-today] tbody tr').cells;
   assert.equal(cells[4].firstChild.textContent,'168');
   assert.equal(cells[1].firstChild.textContent,'624');
   const projection=find('[data-role=today-projection]');
   assert.equal(projection.closest('[hidden]'),null);
   assert.match(projection.textContent,/Est. by midnight.*total.*plundered.*scavenged/);
   assert.match(projection.querySelector('strong').textContent,/936/);
   assert.equal(find('[data-role=history-chart]'),graph);
   assert.equal(w.localStorage.getItem('sg-combined-records:today:v1:synthetic:42'),saved);
   assert.equal(requests,3);
   return {total:624,projectedTotal:936,fullProjectionVisible:true,defaultRangeHours:24,singleStartingPoint:true,chartPreserved:true,completeCacheUnchanged:true,additionalRequests:0};
  }finally{w.close();}
 });
 await check('A failed Today refresh preserves a newer standalone score when another tab saved a complete reading',async()=>{
  const open=()=>new JSDOM('<div id="content_value">'+ownHTML('scavenge','15:59:00')+'</div>',{url:base}).window;
  const first=open(),second=open(),store=first.localStorage;
  try{
   Object.defineProperty(second,'localStorage',{value:store});
   first.indexedDB=second.indexedDB=new IDBFactory();
   first.game_data=second.game_data={world:'synthetic',player:{id:42}};
   first.fetch=async url=>({ok:true,status:200,url,text:async()=>ownHTML(new URL(url).searchParams.get('type'),'16:00:00')});
   second.fetch=async url=>({ok:false,status:400,url});
   source.mount(first);source.mount(second);
   const find=selector=>second.document.querySelector(selector);
   await first.document.querySelector('[data-action=refresh-today]').onclick();
   const key='sg-combined-records:today:v1:synthetic:42',saved=store.getItem(key);
   assert.equal(JSON.parse(saved).scavenge,123);
   find('#serverTime').textContent='16:00:01';
   find('#content_value > p b').textContent='168';await tick();
   const cells=find('[data-role=personal-today] tbody tr').cells;
   assert.equal(cells[4].firstChild.textContent,'168');
   await find('[data-action=refresh-today]').onclick();
   assert.match(find('[data-role=today-status]').textContent,/Cached.*page.*400/);
   assert.equal(cells[4].firstChild.textContent,'168');
   assert.equal(cells[1].firstChild.textContent,'624');
   const projection=find('[data-role=today-projection]');
   assert.equal(projection.closest('[hidden]'),null);
   assert.match(projection.textContent,/Est. by midnight.*total.*plundered.*scavenged/);
   assert.match(projection.querySelector('strong').textContent,/936/);
   assert.equal(store.getItem(key),saved);
   return {updatedTotal:624,projectedTotal:936,completeCacheUnchanged:true};
  }finally{first.close();second.close();}
 });
 await check('actual Library Today fixed spacing, independent refresh during world cooldown and H:mm:ss normalization',async()=>{
  let now=0;const starts=[];const result=await source.loadPersonalToday({url:base,delay:25,clock:()=>now,wait:async ms=>{now+=ms;},parseHTML,fetch:async(url,options)=>{assert.equal(new URL(url).origin,new URL(base).origin);assert.equal(options.credentials,'same-origin');starts.push(now);return {ok:true,url,text:async()=>ownHTML(new URL(url).searchParams.get('type'))};}});
  assert.equal(result.time,'00:08:43');assert.equal(result.date,'2026-12-03');assert.equal(result.scavenge,123);assert.equal(result.loot,456);assert.equal(result.villages,7);assert.equal(result.total,579);assert.deepEqual(starts,[0,intervalMs,2*intervalMs]);
  await assert.rejects(source.loadPersonalToday({url:base,parseHTML,clock:()=>now,wait:async ms=>{now+=ms;},fetch:async url=>({ok:true,url,text:async()=>ownHTML(new URL(url).searchParams.get('type'),'0:08:43',new URL(url).searchParams.get('type')==='loot_vil'?'04/12/2026':'03/12/2026')})}),/server day changed/);
  const historical=ownHTML('scavenge').replace('My score today:','Your personal best:');
  assert.throws(()=>source.parsePersonalToday(parseHTML(historical),'scavenge'),/score|today|personal/i);
  const personal=new JSDOM('<div id="content_value">'+ownHTML('scavenge')+'</div>',{url:base});
  const w=personal.window;w.indexedDB=new IDBFactory();w.confirm=()=>true;w.game_data={world:'synthetic',player:{id:42}};
  let personalRequests=0;
  try{
   w.fetch=async url=>{
    personalRequests++;
    const type=new URL(url).searchParams.get('type');
    return {ok:true,status:200,url,text:async()=>ownHTML(type)};
   };
   const open=()=>{source.mount(w);return w.document.getElementById('sg-combined-records');};
   const close=p=>p.querySelector('[data-action="close"]').click();
   const row=p=>Array.from(p.querySelectorAll('[data-role="personal-today"] tbody td')).slice(1).map(cell=>cell.firstChild.textContent);
   const gate=source.createWorldRefreshGate(w);
   const cooldown=await gate.claim();
   const first=open();
   await until(()=>first.querySelector('[data-role="world-refresh"]').textContent.includes('Refresh in'));
   assert.equal(personalRequests,0);
   const todayButton=first.querySelector('[data-action="refresh-today"]');
   assert.equal(todayButton.disabled,false);
   await todayButton.onclick();
   assert.equal(personalRequests,3);
   assert.deepEqual(await gate.read(),cooldown);
   assert.equal(first.querySelector('[data-role=today-projection] strong'),null,'no early projection');
   close(first);
   const restored=open();await tick();
   assert.deepEqual(row(restored),['579','456','7','123']);
   assert.match(restored.querySelector('[data-role="today-status"]').textContent,/Cached/);
   assert.match(restored.querySelector('[data-role="today-comparison-info"]').textContent,/00:08:43/);
   assert.equal(await source.createRankingCache(w).read(base),null);
   const key='sg-combined-records:today:v1:synthetic:42';
   const saved=w.localStorage.getItem(key);
   assert.ok(saved);
   w.document.getElementById('serverTime').textContent='00:08:50';
   w.document.querySelector('#content_value > p b').textContent='150';await tick();
   assert.deepEqual(row(restored),['606','456','7','150']);
   w.fetch=async url=>{personalRequests++;return {ok:false,status:400,url};};
   await restored.querySelector('[data-action="refresh-today"]').onclick();
   assert.match(restored.querySelector('[data-role="today-status"]').textContent,/400/);
   assert.deepEqual(row(restored),['606','456','7','150']);
   assert.equal(w.localStorage.getItem(key),saved);
   close(restored);
   w.game_data.player.id=43;
   const other=open();assert.equal(row(other)[0],'—');close(other);
   w.game_data.player.id=42;
   w.document.getElementById('serverDate').textContent='04/12/2026';
   const tomorrow=open();assert.equal(row(tomorrow)[0],'—');close(tomorrow);
   assert.equal(personalRequests,4);
  }finally{w.close();}
  return {date:result.date,time:result.time,total:579,ownValues:{scavenge:123,loot:456,villages:7},sameDayRequired:true,startTimesMs:starts,independentDuringWorldCooldown:true,worldDeadlineUnchanged:true,
   historicalLabelRejected:true,restoredTodayWithoutRequests:true,newerPageScoreSurvivesFailure:true,completeTodayCacheUnchanged:true,playerIsolated:true,serverDayRollover:true,publicCacheUnchanged:true};
 });
 const dom=new JSDOM('<div id="content_value"></div>',{url:base});dom.window.indexedDB=new IDBFactory();dom.window.confirm=()=>true;dom.window.game_data={world:'synthetic',player:{id:1,ally:5}};dom.window.fetch=()=>{blockedNetwork++;throw Error('Panel opening must be local-only');};
 try {
  const cache=source.createRankingCache(dom.window),stamp=Date.UTC(2026,11,3,12);
  await check('actual IndexedDB complete snapshot roundtrip and cancellation protection',async()=>{
   await cache.write(base,rows,stamp,{complete:true,includeVillages:true});const restored=await cache.read(base);assert.equal(restored.rows.length,rows.length);restored.rows.forEach((row,i)=>{for(const key of ['id','name','href','scavenge','loot','total','villages','rank','scavengeDate','lootDate','villagesDate'])assert.equal(row[key],rows[i][key]);assert.equal(row.tribe.id,rows[i].tribe.id);});assert.equal(restored.loadedAt,stamp);
   const controller=new AbortController();controller.abort();await assert.rejects(cache.write(base,rows,stamp+1000,{complete:true,signal:controller.signal}),/cancelled/);await assert.rejects(cache.write(base,rows,stamp+1000,{complete:false}),/complete/);assert.equal((await cache.read(base)).loadedAt,stamp);
   return {cacheSchema:1,rows:restored.rows.length,cancelledWritePreservedSnapshot:true,incompleteWriteRejected:true};
  });
  await check('actual Library mount local restore, player/tribe views, filters, own marks and cancelled refresh',async()=>{
   let rankCalls=0,todayCalls=0,mapCalls=0,writes=0,cancelledRankingRequests=0,cancelledBodies=0;const cancelledSim=scheduler();const backing={read:(...args)=>cache.read(...args),write:(...args)=>{writes++;return cache.write(...args);}};
   const index={continents:['00','54','99'],players:{'1':['00','54'],'2':['54'],'3':['00']}};
   const settingsKey='sg-combined-records:library-settings:v1:'+new URL(base).origin+':synthetic';
   const store=dom.window.localStorage;
   store.setItem(settingsKey,JSON.stringify({version:1,pageSize:50,view:'players',tribeOnly:false,selectedTribe:'',includeVillages:true,requestDelay:25,requestMaximum:64}));
   let rankingOptions;
   source.mount(dom.window,backing,options=>{rankCalls++;rankingOptions=options;return source.loadRankings({...options,url:base,parseHTML,clock:cancelledSim.clock,wait:cancelledSim.wait,fetch:async(url,request)=>{cancelledRankingRequests++;return {ok:true,url,text:async()=>{try{await cancelledSim.wait(1200,request.signal);return rankingHTML(new URL(url).searchParams.get('type'),Number(new URL(url).searchParams.get('offset')));}catch(error){cancelledBodies++;throw error;}}};}});},()=>{todayCalls++;throw Error('Unexpected Today read');},null,{cache:{read:async()=>({schema:1,world:new URL(base).origin,loadedAt:stamp,...index}),write:async()=>{}},loader:async()=>{mapCalls++;return index;}});
   const panel=dom.window.document.getElementById('sg-combined-records');await until(()=>panel.querySelector('tbody tr'));await tick();assert.equal(rankCalls,0);assert.equal(todayCalls,0);assert.equal(mapCalls,0);assert.equal(blockedNetwork,0);assert.equal(panel.querySelector('[data-action="update"]'),null);assert.match(panel.querySelector('[data-role=record-info]').textContent,/Saved in this browser/);
   assert.equal(panel.querySelector('[data-field="request-interval"],[data-field="maximum-requests"]'),null);
   assert.equal(panel.querySelector('[data-role="settings"] [data-role="request-limits"]').textContent,'300 ms between requests · 3 simultaneous requests max.');
   const pageSize=panel.querySelector('[data-field="page-size"]');
   assert.equal(pageSize.value,'50','a legacy speed preference must not invalidate unrelated settings');
   change(dom,pageSize,'25');
   const saved=JSON.parse(store.getItem(settingsKey));
   assert.equal(saved.pageSize,25);
   assert.ok(!Object.hasOwn(saved,'requestDelay')&&!Object.hasOwn(saved,'requestMaximum'));
   assert.equal(panel.querySelector('tbody tr').getAttribute('aria-label'),'Your player');const continent=panel.querySelector('[data-field="continent"]');assert.equal(continent.querySelector('option[value="54"]').textContent,'K54 (you)');assert.equal(continent.querySelector('option[value="54"]').style.fontWeight,'bold');
   // The final player starts well beyond the first visible page in this 3,350-player fixture.
   assert.equal(sortRanking(panel,'rank','descending')[0].cells[2].textContent,'Synthetic Player '+players);
   assert.equal(sortRanking(panel,'rank','ascending')[0].cells[2].textContent,'Synthetic Player 1');
   assert.equal(rankCalls+todayCalls+mapCalls+blockedNetwork,0,'sorting across pages must stay local');
   change(dom,continent,'54');assert.equal(panel.querySelectorAll('tbody tr').length,2);change(dom,panel.querySelector('[data-field="tribe"]'),'5');change(dom,panel.querySelector('[data-field="tribe-only"]'),true);assert.equal(panel.querySelectorAll('tbody tr').length,1);
   change(dom,panel.querySelector('[data-field="tribe-only"]'),false);const search=panel.querySelector('[data-field="search"]');search.value='Synthetic Player 2';panel.querySelector('[data-role="search-form"]').dispatchEvent(new dom.window.Event('submit',{cancelable:true}));assert.equal(panel.querySelectorAll('tbody tr').length,1);assert.equal(panel.querySelector('tbody tr').cells[0].textContent,'2');assert.match(panel.querySelector('[data-action="self"]').title,/hidden by the current filters/);
   panel.querySelector('[data-action="clear-search"]').click();
   const gains=panel.querySelector('[data-field="gains"]');
   change(dom,gains,'total');
   change(dom,panel.querySelector('[data-field="view"]'),'tribes');assert.equal(panel.querySelector('[data-role="continent-filter"]').hidden,true);assert.equal(panel.querySelectorAll('tbody tr').length,2);const own=panel.querySelector('tr[aria-label="Your tribe"]');assert.ok(own);assert.match(own.textContent,/Synthetic Tribe 5/);assert.match(own.cells[2].textContent,/499,694,375/); // sum over odd player IDs
   sortRanking(panel,'name','ascending');
   change(dom,panel.querySelector('[data-field="view"]'),'players');
   assert.equal(gains.value,'total','tribe headings preserve the player gains order');
   sortRanking(panel,'total','descending');
   assert.equal(gains.value,'','a player heading turns off gains');
   assert.equal(continent.value,'54');assert.equal(panel.querySelectorAll('tbody tr').length,2);
   await until(()=>!panel.querySelector('[data-action="refresh"]').disabled);panel.querySelector('[data-action="refresh"]').click();await until(()=>rankCalls===1);await until(()=>cancelledRankingRequests>0);panel.querySelector('[data-action="cancel"]').click();await until(()=>panel.querySelector('[data-action="cancel"]').hidden);assert.match(panel.textContent,/Cancelled/);assert.equal(writes,0);assert.ok(cancelledBodies>0);assert.equal((await cache.read(base)).loadedAt,stamp);assert.equal(panel.querySelectorAll('tbody tr').length,2);assert.equal(panel.querySelector('[data-action="refresh"]').disabled,true);assert.equal(panel.querySelector('[data-action="refresh-continents"]').disabled,true);
   assert.equal(rankingOptions.delay,intervalMs);
   assert.equal(rankingOptions.concurrency,requestCap);
   panel.querySelector('[data-action="close"]').click();
   source.mount(dom.window,backing);
   const reopened=dom.window.document.getElementById('sg-combined-records');
   await until(()=>reopened.querySelector('tbody tr')&&reopened.querySelector('[data-role="world-refresh"]').textContent.includes('Refresh in'));
   const warning=reopened.querySelector('[data-role="refresh-warning"]');
   assert.equal(warning.hidden,false);
   assert.match(warning.textContent,/Full Refresh.*Cancelled/);
   assert.match(reopened.querySelector('[data-role="last-refresh"]').textContent,/Full Refresh.*Cancelled/);
   assert.equal(reopened.querySelector('[data-action="refresh"]').disabled,true);
   assert.equal(blockedNetwork,0);
   reopened.querySelector('[data-action="close"]').click();
   return {restoredCancellationReason:true,restoredRows:players,sortedAcrossPages:true,tribeSortPreservesGains:true,openingNetworkCalls:0,openingRankingCalls:0,openingTodayCalls:0,openingMapCalls:0,fixedRequestIntervalMs:rankingOptions.delay,fixedMaximumRequests:rankingOptions.concurrency,paceControlsAbsent:true,legacySpeedPreferencesDiscarded:true,unrelatedPreferencesPreserved:true,cancelledRefreshWrites:writes,cancelledRankingRequests,cancelledBodies,cancellationKeepsHourlyRankingAndMapGate:true,playerView:true,tribeAggregateAndOwnMarks:true,continentAndTribeAndSearchIntersection:true,globalRankPreserved:true,continentOwnershipMarks:true};
  });
 } finally {dom.window.close();}
 } finally {parserDOM.window.close();}
 await check('existing actual Library artifact tests',async()=>{assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'scripts/library/combined-records.js'))).digest('hex'),expected,'existing tests must import the same frozen artifact');const result=spawnSync(process.execPath,['--test','--test-reporter=tap','tests/library-artifact.test.cjs'],{cwd:root,encoding:'utf8',timeout:60000});log.push(result.stdout,result.stderr);assert.equal(result.status,0,result.stdout+result.stderr);const passed=Number(result.stdout.match(/# pass (\d+)/)?.[1]);assert.ok(passed>=5);return {command:'node --test --test-reporter=tap tests/library-artifact.test.cjs',passed,failed:0,note:'Existing tests import checked source artifact whose SHA is verified separately; new integrations above import --artifact directly.'};});
 assert.equal(blockedNetwork,0);report.realNetworkAttempts=blockedNetwork;report.status='passed';
}
main().catch(error=>{report.status='failed';report.error={name:error.name,message:error.message.slice(0,4000),stack:error.stack.slice(0,6000)};say('FAIL '+error.stack.slice(0,6000));process.exitCode=1;}).finally(()=>{const cpu=process.cpuUsage(cpuStart);report.measurements={offlineProcessElapsedMs:Math.round(performance.now()-started),offlineCpuUserMs:Math.round(cpu.user/1000),offlineCpuSystemMs:Math.round(cpu.system/1000),childCpuIncluded:false,note:'Process elapsed includes jsdom parsing, IndexedDB/UI and existing test child; CPU covers this process only. Virtual pacing is recorded separately in ranking case.'};fs.mkdirSync(packet,{recursive:true});fs.writeFileSync(path.join(packet,'validation.json'),JSON.stringify(report,null,2)+'\n');fs.writeFileSync(path.join(packet,'validation-log.txt'),log.join('\n')+'\n');say('Report: '+path.relative(root,path.join(packet,'validation.json')));});
