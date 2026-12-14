const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {mount}=require('../scripts/combined-records.js');
const base='https://en999.tribalwars.net/game.php?screen=ranking&mode=in_a_day';
const stamp=Date.UTC(2026,11,2,12);
const best={id:'99',name:'Viewer',href:base,tribe:{id:'5',name:'Own',href:base},classes:[],scavenge:100,loot:50,total:150,villages:20,rank:2,scavengeDate:'yesterday',lootDate:'yesterday',villagesDate:'yesterday'};
const leader={...best,id:'1',name:'Leader',scavenge:2000,loot:1000,total:3000,villages:999,rank:1};
const today={scavenge:35,loot:30,total:65,villages:10,date:'2026-12-02',time:'13:00:00'};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const mapData={
 '/map/player.txt':'99,Viewer,5,1,12,1',
 '/map/kill_att.txt':'1,99,4','/map/kill_def.txt':'1,99,5','/map/kill_sup.txt':'1,99,2','/map/kill_all.txt':'1,99,11',
 '/map/village.txt':'1,Village,500,500,99,1,0'
};
function display(panel){return [...panel.querySelectorAll('[data-role="personal-today"] tbody td')].slice(1).map(cell=>cell.textContent);}
function nativeDocument(type,value){return new JSDOM(`<select>${['scavenge','loot_res','loot_vil'].map(t=>`<option value="${t}" ${t===type?'selected':''}>${t}</option>`).join('')}</select><p>My score today: <b>${value}</b></p><table id="in_a_day_ranking_table"><tr>${Array(5).fill('<th>Field</th>').join('')}</tr></table><span id="serverDate">02/12/2026</span><span id="serverTime">13:00:00</span>`).window.document;}
function setup({rows=[leader,best],includeVillages=true,values=today,cache,loader=async()=>rows}={}){
 const dom=new JSDOM('<div id="content_value"></div>',{url:base}),w=dom.window;
 let reads=0,loads=0,writes=0,requests=0;const urls=[];
 w.game_data={player:{id:99,name:'Viewer',ally:5}};
 w.fetch=async url=>{
  requests++;urls.push(url);
  return {ok:true,status:200,url,text:async()=>mapData[new URL(url).pathname]};
 };
 mount(w,cache||{read:async()=>{reads++;return {rows,loadedAt:stamp,includeVillages};},write:async()=>{writes++;}},async options=>{loads++;return loader(options);},async()=>values);
 const panel=w.document.querySelector('section');
 return {dom,panel,urls,requests:()=>requests,loads:()=>loads,writes:()=>writes,reads:()=>reads};
}
async function show(h){await tick();h.panel.querySelector('[data-action="refresh-today"]').click();await tick();}

test('today percentages use the viewer records for every column and survive tribe view/search without extra requests',async()=>{
 const h=setup();try{
  await show(h);
  assert.deepEqual(display(h.panel),['65 (43.33%)','30 (60%)','10 (50%)','35 (35%)']);
  const cells=h.panel.querySelectorAll('[data-role="personal-today"] tbody td');
  assert.ok([...cells].every(cell=>!cell.hasAttribute('title')));
  const info=h.panel.querySelector('[data-role="today-comparison-info"]');assert.equal(info.hidden,false);assert.equal(info.open,false);
  info.querySelector('summary').click();assert.equal(info.open,true);assert.match(info.textContent,/your own best records/);assert.ok(info.textContent.includes(new Date(stamp).toLocaleString()));assert.match(info.textContent,/Total best: 150/);assert.match(info.textContent,/Villages plundered best: 20/);assert.match(info.textContent,/exceed 100%/);
  const search=h.panel.querySelector('[data-field="search"]');search.value='Leader';h.panel.querySelector('[data-role="search-form"]').dispatchEvent(new h.dom.window.Event('submit',{cancelable:true}));
  const view=h.panel.querySelector('[data-field="view"]');view.value='tribes';view.dispatchEvent(new h.dom.window.Event('change'));
  assert.deepEqual(display(h.panel),['65 (43.33%)','30 (60%)','10 (50%)','35 (35%)']);
  assert.equal(h.requests(),0);assert.equal(h.loads(),0);assert.equal(h.writes(),0);
 }finally{h.dom.window.close();}
});

test('today comparisons allow new records above 100 percent and exact zero against a positive record',async()=>{
 const h=setup({values:{...today,total:225,loot:75,scavenge:150,villages:30}});try{
  await show(h);assert.deepEqual(display(h.panel),['225 (150%)','75 (150%)','30 (150%)','150 (150%)']);
 }finally{h.dom.window.close();}
 const zero=setup({values:{...today,total:0,loot:0,scavenge:0,villages:0}});try{
  await show(zero);assert.deepEqual(display(zero.panel),['0 (0%)','0 (0%)','0 (0%)','0 (0%)']);
 }finally{zero.dom.window.close();}
});

test('missing own records, zero records and unloaded village records have no invented comparison',async()=>{
 for(const options of [{rows:[leader]},{rows:[{...best,total:0,loot:0,scavenge:0,villages:0}]},{rows:[best],includeVillages:false}]){
  const h=setup(options);try{
   await show(h);const cells=h.panel.querySelectorAll('[data-role="personal-today"] tbody td');
   if(options.includeVillages===false){assert.deepEqual(display(h.panel),['65 (43.33%)','30 (60%)','10 (—)','35 (35%)']);assert.equal(cells[3].hasAttribute('title'),false);}
   else{assert.deepEqual(display(h.panel),['65 (—)','30 (—)','10 (—)','35 (—)']);assert.equal(cells[1].hasAttribute('title'),false);}
   const info=h.panel.querySelector('[data-role="today-comparison-info"]');info.querySelector('summary').click();assert.equal(info.open,true);assert.match(info.textContent,options.includeVillages===false?/village.*not loaded/i:options.rows[0].id==='99'?/zero/i:/no listed|unavailable/i);if(options.rows[0].id===leader.id)assert.equal(info.textContent.split('Your player has no listed record').length-1,1);
  }finally{h.dom.window.close();}
 }
});

test('late complete cache hydration replaces unavailable comparisons without rereading today values',async()=>{
 let finish;const h=setup({cache:{read:()=>new Promise(resolve=>finish=resolve),write:async()=>{throw Error('unexpected write');}}});try{
  h.panel.querySelector('[data-action="refresh-today"]').click();await tick();assert.deepEqual(display(h.panel),['65 (—)','30 (—)','10 (—)','35 (—)']);
  finish({rows:[leader,best],loadedAt:stamp});await tick();assert.deepEqual(display(h.panel),['65 (43.33%)','30 (60%)','10 (50%)','35 (35%)']);assert.equal(h.requests(),0);
 }finally{h.dom.window.close();}
});

test('fresh complete rankings replace cached denominators while incomplete previews never supply them',async()=>{
 let options,finish;const pending=new Promise(resolve=>finish=resolve);
 const h=setup({cache:{read:async()=>null,write:async()=>{}},loader:opts=>{options=opts;return pending;}});try{
  await show(h);const loading=h.panel.querySelector('[data-action="load"]').onclick();
  // Keep the new current-day observer data ready while the leaderboard is still a preview.
  for(const [type,value]of [['scavenge',35],['loot_res',30],['loot_vil',10]])options.onFirstPage({type,document:nativeDocument(type,value)});
  options.onPreview({rows:[best],complete:false});assert.deepEqual(display(h.panel),['65 (—)','30 (—)','10 (—)','35 (—)']);
  finish([{...best,total:300,scavenge:200,loot:100,villages:40}]);await loading;
  assert.deepEqual(display(h.panel),['65 (21.67%)','30 (30%)','10 (25%)','35 (17.5%)']);
 }finally{h.dom.window.close();}
});

test('a cached comparison stays tied to the retained snapshot until fresh complete records replace it',async()=>{
 let options,finish;const pending=new Promise(resolve=>finish=resolve);
 const h=setup({loader:opts=>{options=opts;return pending;}});try{
  await show(h);const refreshing=h.panel.querySelector('[data-action="refresh"]').onclick();
  for(const [type,value]of [['scavenge',35],['loot_res',30],['loot_vil',10]])options.onFirstPage({type,document:nativeDocument(type,value)});
  assert.deepEqual(display(h.panel),['65 (43.33%)','30 (60%)','10 (50%)','35 (35%)']);
  assert.match(h.panel.querySelector('[data-role="today-comparison-info"]').textContent,/snapshot/i);
  finish([{...best,total:300,scavenge:200,loot:100,villages:40}]);await refreshing;
  assert.deepEqual(display(h.panel),['65 (21.67%)','30 (30%)','10 (25%)','35 (17.5%)']);
  assert.doesNotMatch(h.panel.querySelector('[data-role="today-comparison-info"]').textContent,/cached/i);
  assert.equal(h.requests(),6);assert.deepEqual(h.urls,Object.keys(mapData).map(path=>new URL(path,base).href));assert.equal(h.loads(),1);assert.equal(h.writes(),1);
 }finally{h.dom.window.close();}
});
