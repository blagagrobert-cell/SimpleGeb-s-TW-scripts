const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {JSDOM}=require('jsdom');
const {IDBFactory}=require('fake-indexeddb');
const source=require('../scripts/combined-records.js');
const base='https://en999.tribalwars.net/game.php?village=88&screen=ranking&mode=in_a_day&type=scavenge';
const tribe=id=>({id:String(id),name:'Tribe '+id,href:'https://en999.tribalwars.net/game.php?screen=info_ally&id='+id});
function row(id,ally,scavenge,loot,villages=0) {return {id:String(id),tribe:ally==null?null:tribe(ally),scavenge,loot,total:scavenge+loot,villages};}
test('tribes sum listed member records, exclude unaffiliated players and use deterministic competition ranks',()=>{
 const input=[row(1,2,70,30,4),row(2,2,10,20,6),row(3,10,100,30,1),row(4,3,1,1),row(5,null,999,999)];
 const result=source.aggregateTribes(input);
 assert.deepEqual(result.map(r=>[r.id,r.total,r.rank,r.members]),[['2',130,1,2],['10',130,1,1],['3',2,3,1]]);
 assert.deepEqual([result[0].scavenge,result[0].loot,result[0].villages],[80,50,10]);
 assert.equal(result[0].href,tribe(2).href);assert.equal(result[0].name,'Tribe 2');
 assert.equal(input[0].total,100,'aggregation does not mutate player data');
});
test('tribe aggregation rejects unsafe totals and component sums',()=>{
 assert.throws(()=>source.aggregateTribes([row(1,1,Number.MAX_SAFE_INTEGER,0),row(2,1,1,0)]),/range|safe|exceed/i);
 assert.throws(()=>source.aggregateTribes([row(1,1,1,0,Number.MAX_SAFE_INTEGER),row(2,1,1,0,1)]),/range|safe|exceed/i);
});
function page(rows,type) {
 return `<select>${['scavenge','loot_res','loot_vil'].map(t=>`<option value="${t}" ${t===type?'selected':''}>${t}</option>`).join('')}</select><table id="in_a_day_ranking_table"><tr>${['Rank','Name','Tribe','Score','Date'].map(t=>'<th>'+t+'</th>').join('')}</tr>${rows.map((r,i)=>`<tr><td>${i+1}</td><td><a href="?screen=info_player&id=${r.id}">Player ${r.id}</a></td><td>${r.tribe?`<a href="?screen=info_ally&id=${r.tribe.id}">${r.tribe.name}</a>`:''}</td><td>${type==='scavenge'?r.scavenge:type==='loot_res'?r.loot:r.villages}</td><td>01.12.2026</td></tr>`).join('')}</table><table class="ranking-navigation"><tr><td></td></tr></table>`;
}
async function loaded(rows,player) {
 const dom=new JSDOM('<div id="content_value"></div>',{url:base,runScripts:'outside-only'});let requests=0;
 dom.window.indexedDB=new IDBFactory();dom.window.confirm=()=>true;
 if(player)dom.window.game_data={player};
 dom.window.fetch=async url=>{
  requests++;
  const target=new URL(url);
  if(target.pathname.startsWith('/map/'))return {ok:false,status:503,url};
  return {ok:true,url,text:async()=>page(rows,target.searchParams.get('type'))};
 };
 dom.window.eval(fs.readFileSync('scripts/combined-records.js','utf8'));
 const panel=dom.window.document.getElementById('sg-combined-records'),load=panel.querySelector('[data-action="load"]');
 const deadline=Date.now()+5000;
 while(load.disabled && Date.now()<deadline)await new Promise(resolve=>setTimeout(resolve,10));
 assert.equal(load.disabled,false,'IndexedDB confirms the first collection is available');
 await load.onclick();
 assert.match(panel.textContent,/Complete:/);
 assert.equal(panel.querySelector('[data-action="refresh"]').disabled,true,'hourly cooldown applies');
 assert.equal(requests,9,'three rankings, five player exports and a continent refresh');
 return {dom,panel,requests:()=>requests};
}
function change(dom,field,value) {field.value=value;field.dispatchEvent(new dom.window.Event('change'));}
function view(dom,panel,value) {change(dom,panel.querySelector('[data-field="view"]'),value);}
test('tribe view has global tribe percentages, listed player count and no aggregate dates',async()=>{
 const {dom,panel,requests}=await loaded([row(1,1,100,50,2),row(2,1,100,50,3),row(3,2,50,50,7),row(4,null,900,900)],{id:1,ally:1});
 try {
  assert.equal(panel.querySelector('[data-field="view"]').value,'players');
  const inline='[data-record-date],[data-sort],[data-filter],[data-action="player-history"],[data-action="daily-history"],[data-action="favorite"],[data-action="toggle-favorites"],[data-action="toggle-today"],[data-action="tribe-records"],[data-action="tribe-performance"]';
  assert.ok([...panel.querySelectorAll('button:not('+inline+')')].every(button=>button.classList.contains('btn')),'regular actions use the native brown style');
  assert.ok([...panel.querySelectorAll('button:is('+inline+')')].every(button=>!button.classList.contains('btn')),'inline controls stay compact');
  const graphs=()=>panel.querySelectorAll('tbody [data-action="player-history"]');
  assert.equal(graphs().length,4);
  assert.equal(panel.querySelectorAll('[data-action="daily-history"]').length,1);
  view(dom,panel,'tribes');
  assert.equal(graphs().length,0,'only individual players have graphs');
  assert.deepEqual([...panel.querySelectorAll('thead th')].map(e=>e.textContent),['Rank','Tribe','Combined','Plundered','Villages plundered','Scavenged','Players listed']);
  const rows=panel.querySelectorAll('tbody tr');assert.equal(rows.length,2);
  assert.equal(rows[0].cells[1].textContent,'Tribe 1');assert.equal(rows[0].cells[6].textContent,'2');
  assert.match(rows[0].cells[2].textContent,/300 \(100%\)/);
  assert.match(rows[1].cells[2].textContent,/100 \(33\.33%\)/);
  assert.equal(rows[1].cells[3].textContent,'50');assert.match(rows[1].cells[3].querySelector('button').dataset.recordDate,/50% of tribe leader/);assert.equal(rows[1].cells[4].textContent,'7');
  assert.equal(rows[1].cells[5].textContent,'50');assert.match(rows[1].cells[5].querySelector('button').dataset.recordDate,/25% of tribe leader/);
  assert.doesNotMatch(panel.querySelector('table').textContent,/01\.12\.2026/);
  assert.match(rows[0].cells[4].getAttribute('aria-label'),/members/i);assert.match(panel.textContent,/dates may differ/i);
  assert.match(panel.textContent,/1 unaffiliated player excluded/i);
  assert.ok(rows[0].classList.contains('lit2'));
  view(dom,panel,'players');assert.equal(panel.querySelectorAll('tbody tr').length,4);
  assert.equal(graphs().length,4);
  assert.equal(requests(),9,'local navigation makes no further requests');
 } finally {dom.window.close();}
});
test('view switching preserves size, resets page and jumps to actual tribe index across ties locally',async()=>{
 const data=Array.from({length:61},(_,i)=>row(i+1,i+1,100,0));
 const {dom,panel,requests}=await loaded(data,{id:51,ally:51});
 try {
  change(dom,panel.querySelector('[data-field="page-size"]'),'50');
  panel.querySelector('[data-action="next"]').click();assert.equal(panel.querySelector('[data-field="page-number"]').value,'2');
  view(dom,panel,'tribes');assert.equal(panel.querySelector('[data-field="page-number"]').value,'1');
  assert.equal(panel.querySelector('[data-field="page-size"]').value,'50');assert.equal(panel.querySelector('[data-field="page-size"]').getAttribute('aria-label'),'Tribes per page');
  const button=panel.querySelector('[data-action="self"]');assert.equal(button.textContent,'Find my tribe');assert.equal(button.disabled,false);
  button.click();assert.equal(panel.querySelector('[data-field="page-number"]').value,'2');
  const current=panel.querySelector('tbody tr.lit2');assert.equal(current.cells[1].textContent,'Tribe 51');assert.equal(current.cells[0].textContent,'1');assert.equal(dom.window.document.activeElement,current);
  view(dom,panel,'players');assert.equal(panel.querySelector('[data-field="page-number"]').value,'1');assert.equal(panel.querySelector('[data-action="self"]').textContent,'Find me');
  assert.equal(requests(),9,'local navigation makes no further requests');
 } finally {dom.window.close();}
});
test('tribe jump is disabled when tribe identity or listed tribe is unavailable',async()=>{
 for(const player of [undefined,{id:1,ally:0},{id:1,ally:99}]) {
  const {dom,panel}=await loaded([row(1,1,10,0)],player);
  try {view(dom,panel,'tribes');const button=panel.querySelector('[data-action="self"]');assert.equal(button.disabled,true);assert.match(button.title,/tribe|unavailable/i);}
  finally {dom.window.close();}
 }
});
