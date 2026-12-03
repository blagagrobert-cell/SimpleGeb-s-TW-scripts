const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {mount}=require('../scripts/combined-records.js');
const base='https://en999.tribalwars.net/game.php?screen=ranking&mode=in_a_day';
function rows(values){return values.map(([id,tribe,total])=>({id:String(id),name:'Player '+id,href:base,classes:[],tribe:{id:String(tribe),name:'Tribe '+tribe,href:base},scavenge:total-10,loot:10,total,villages:1,scavengeDate:'yesterday',lootDate:'yesterday',villagesDate:'yesterday'})).sort((a,b)=>b.total-a.total).map((row,i)=>({...row,rank:i+1}));}
const initial=()=>rows([[1,5,100],[2,9,60],[3,9,20]]);
const first=()=>rows([[1,5,100],[2,9,160],[3,9,20]]);
const second=()=>rows([[1,9,100],[2,9,160],[3,5,500]]);
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function setView(dom,panel){const select=panel.querySelector('[data-field="view"]');select.value='tribes';select.dispatchEvent(new dom.window.Event('change'));}
function table(panel){return [...panel.querySelectorAll('[data-role="ranking-table"] tbody tr')].map(tr=>({name:tr.cells[1].firstChild.textContent,rank:tr.cells[0].firstChild.textContent,total:tr.cells[2].firstChild.textContent,rankChange:tr.querySelector('[data-role="rank-change"]')?.textContent.trim(),totalChange:tr.querySelector('[data-role="total-change"]')?.textContent.trim(),members:tr.cells[6].textContent}));}
function options(panel){return [...panel.querySelector('[data-field="tribe"]').options].filter(option=>option.value).map(option=>option.textContent);}

test('tribe ranks, selector, membership and changes update across two Refreshes and cached reopening',async()=>{
 let saved={rows:initial(),loadedAt:Date.UTC(2026,11,1),includeVillages:true},loads=0;
 const cache={read:async()=>saved,write:async(url,records,loadedAt,meta)=>{const previous={rows:saved.rows,loadedAt:saved.loadedAt,includeVillages:saved.includeVillages};saved={rows:records,loadedAt,includeVillages:meta.includeVillages,previous};return {previous};}};
 const loader=async()=>{loads++;return loads===1?first():second();};
 const continentServices={cache:{read:async()=>null,write:async()=>{}},loader:async()=>({continents:['55'],players:{}})};
 const dom=new JSDOM('<div id="content_value"></div>',{url:base});dom.window.game_data={player:{id:1,ally:5}};dom.window.fetch=()=>{throw Error('unexpected network');};
 try{
  mount(dom.window,cache,loader,undefined,null,continentServices);await tick();let panel=dom.window.document.getElementById('sg-combined-records');setView(dom,panel);
  assert.deepEqual(options(panel),['1. Tribe 5','2. Tribe 9']);assert.deepEqual(table(panel).map(row=>[row.name,row.rank]),[['Tribe 5','1'],['Tribe 9','2']]);
  panel.querySelector('[data-action="refresh"]').click();await tick();
  assert.deepEqual(options(panel),['2. Tribe 5','1. Tribe 9']);
  assert.deepEqual(table(panel).map(row=>[row.name,row.rank,row.rankChange,row.totalChange,row.members]),[['Tribe 9','1','↑1','+100','2'],['Tribe 5','2','↓1','0','1']]);
  panel.querySelector('[data-action="refresh"]').click();await tick();
  assert.deepEqual(options(panel),['1. Tribe 5','2. Tribe 9']);
  const expected=[['Tribe 5','1','↑1','+400','1'],['Tribe 9','2','↓1','+80','2']];
  assert.deepEqual(table(panel).map(row=>[row.name,row.rank,row.rankChange,row.totalChange,row.members]),expected);
  assert.match(table(panel)[0].total,/500/);assert.match(table(panel)[1].total,/260/);
  panel.querySelector('[data-action="close"]').click();mount(dom.window,cache,loader,undefined,null,continentServices);await tick();panel=dom.window.document.getElementById('sg-combined-records');setView(dom,panel);
  assert.equal(loads,2,'reopening uses the complete cached snapshot without loading again');
  assert.deepEqual(options(panel),['1. Tribe 5','2. Tribe 9']);
  assert.deepEqual(table(panel).map(row=>[row.name,row.rank,row.rankChange,row.totalChange,row.members]),expected);
 }finally{dom.window.close();}
});
