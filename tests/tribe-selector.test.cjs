const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {mount}=require('../scripts/combined-records.js');
const base='https://en999.tribalwars.net/game.php?screen=ranking&mode=in_a_day';
const rows=[['1','Alpha','5','Zebra'],['2','Beta','9','Apples']].map(([id,name,tid,tag],i)=>({id,name,href:base,classes:[],tribe:{id:tid,name:tag,href:base},scavenge:100-i,loot:10,total:110-i,villages:1,scavengeDate:'yesterday',lootDate:'yesterday',villagesDate:'yesterday',rank:i+1}));
const tick=()=>new Promise(r=>setImmediate(r));
function change(dom,field,value){if(field.type==='checkbox')field.checked=value;else field.value=value;field.dispatchEvent(new dom.window.Event('change'));}
async function setup(player={id:1,ally:5},loader,cachedRows=rows){const dom=new JSDOM('<div id="content_value"></div>',{url:base});dom.window.game_data={player};dom.window.fetch=()=>{throw Error('network');};let writes=0;mount(dom.window,{read:async()=>loader?null:{rows:cachedRows,loadedAt:Date.now()},write:async()=>{writes++;}},loader);await tick();return {dom,panel:dom.window.document.querySelector('section'),writes:()=>writes};}
test('tribe selector defaults to own tribe, filters any chosen tribe only when enabled, beside View',async()=>{
 const {dom,panel,writes}=await setup();try {
 const select=panel.querySelector('[data-field="tribe"]'),only=panel.querySelector('[data-field="tribe-only"]');assert.ok(select,'tribe selector exists');assert.equal(select.value,'5');assert.equal(only.checked,false);assert.equal(select.closest('[data-role="actions"]'),panel.querySelector('[data-role="actions"]'));assert.equal(select.closest('[data-role="pagination"]'),null);
 assert.deepEqual([...select.options].filter(o=>o.value).map(o=>o.textContent),['1. Zebra','2. Apples']);change(dom,select,'9');assert.equal(panel.querySelectorAll('tbody tr').length,2);change(dom,only,true);assert.equal(panel.querySelector('tbody tr').cells[2].textContent,'Beta');assert.equal(panel.querySelector('tbody tr').cells[0].textContent,'2');assert.match(panel.querySelector('tbody tr').cells[4].textContent,/99/);
 const input=panel.querySelector('[data-field="search"]');input.value='alpha';panel.querySelector('[data-role="search-form"]').dispatchEvent(new dom.window.Event('submit',{cancelable:true}));assert.equal(panel.querySelectorAll('tbody tr').length,0);panel.querySelector('[data-action="clear-search"]').click();
 change(dom,panel.querySelector('[data-field="view"]'),'tribes');assert.equal(panel.querySelector('[data-role="tribe-filter"]').style.display,'none');panel.querySelector('[data-action="self"]').click();assert.equal(panel.querySelector('tbody tr.lit2').cells[1].textContent,'Zebra');change(dom,panel.querySelector('[data-field="view"]'),'players');assert.equal(select.value,'9');assert.equal(only.checked,true);assert.equal(writes(),0);
 } finally {dom.window.close();}
});
test('unaffiliated viewers can select another tribe and enable its member filter',async()=>{const {dom,panel}=await setup({id:1,ally:0});try {const select=panel.querySelector('[data-field="tribe"]'),only=panel.querySelector('[data-field="tribe-only"]');assert.ok(select);assert.equal(select.value,'');assert.equal(only.disabled,true);change(dom,select,'9');assert.equal(only.disabled,false);change(dom,only,true);assert.equal(panel.querySelectorAll('tbody tr').length,1);assert.equal(panel.querySelector('tbody tr').cells[3].textContent,'Apples');}finally{dom.window.close();}});
test('tribe choice survives growing previews and final installation',async()=>{let options,resolve;const pending=new Promise(r=>resolve=r);const {dom,panel}=await setup({id:1,ally:5},opts=>{options=opts;return pending;});try {const loading=panel.querySelector('[data-action="load"]').onclick();options.onPreview({rows,complete:false});assert.deepEqual([...panel.querySelector('[data-field="tribe"]').options].filter(o=>o.value).map(o=>o.textContent),['Zebra','Apples']);change(dom,panel.querySelector('[data-field="tribe"]'),'9');change(dom,panel.querySelector('[data-field="tribe-only"]'),true);options.onPreview({rows:[...rows,{...rows[0],id:'3'}],complete:false});assert.equal(panel.querySelector('[data-field="tribe"]').value,'9');resolve(rows);await loading;assert.equal(panel.querySelector('[data-field="tribe"]').selectedOptions[0].textContent,'2. Apples');assert.equal(panel.querySelector('[data-field="tribe"]').value,'9');assert.equal(panel.querySelectorAll('tbody tr').length,1);}finally{dom.window.close();}});
test('own tribe remains the default even before any of its members have loaded',async()=>{const {dom,panel}=await setup({id:1,ally:42});try{const select=panel.querySelector('[data-field="tribe"]');assert.equal(select.value,'42');assert.equal(select.selectedOptions[0].textContent,'Your tribe');assert.equal(panel.querySelector('[data-field="tribe-only"]').checked,false);change(dom,panel.querySelector('[data-field="tribe-only"]'),true);assert.equal(panel.querySelectorAll('tbody tr').length,0);assert.ok([...select.options].some(o=>o.value==='9'),'dropdown stays based on the full dataset');}finally{dom.window.close();}});

test('own tribe is first while other tribes follow global combined ranks including ties',async()=>{
 const rankedRows=[['10','Zebra',400],['20','Banana',200],['30','Apricot',200],['5','Own',100]].map(([id,name,total],i)=>({...rows[0],id:String(i+10),tribe:{id,name,href:base},scavenge:total-10,total,rank:i+1}));
 for(const [ally,expected] of [[5,['4. Own','1. Zebra','2. Banana','2. Apricot']],[0,['1. Zebra','2. Banana','2. Apricot','4. Own']]]){
  const {dom,panel}=await setup({id:1,ally},undefined,rankedRows);
  try{const select=panel.querySelector('[data-field="tribe"]');assert.deepEqual([...select.options].filter(o=>o.value).map(o=>o.textContent),expected);change(dom,select,'30');change(dom,panel.querySelector('[data-field="tribe-only"]'),true);assert.equal(select.selectedOptions[0].textContent,'2. Apricot');assert.equal(panel.querySelectorAll('tbody tr').length,1);assert.deepEqual([...select.options].filter(o=>o.value).map(o=>o.textContent),expected);}
  finally{dom.window.close();}
 }
});

test('unchanged tribe options survive pagination, search, selection and view changes',async()=>{
 const many=Array.from({length:30},(_,i)=>({...rows[i%2],id:String(i+1),name:'Player '+(i+1),total:1000-i,scavenge:990-i,rank:i+1}));
 const {dom,panel}=await setup({id:1,ally:5},undefined,many);
 try{
  const select=panel.querySelector('[data-field="tribe"]'),options=[...select.options];
  const unchanged=()=>{assert.equal(select.options.length,options.length);for(let i=0;i<options.length;i++)assert.equal(select.options[i],options[i],'unchanged tribe options should retain their DOM nodes');};
  panel.querySelector('[data-action="next"]').click();unchanged();
  panel.querySelector('[data-action="previous"]').click();unchanged();
  change(dom,panel.querySelector('[data-field="page-size"]'),'50');unchanged();
  const search=panel.querySelector('[data-field="search"]');search.value='Player 1';panel.querySelector('[data-role="search-form"]').dispatchEvent(new dom.window.Event('submit',{cancelable:true}));unchanged();
  panel.querySelector('[data-action="clear-search"]').click();unchanged();
  change(dom,select,'9');change(dom,panel.querySelector('[data-field="tribe-only"]'),true);unchanged();assert.equal(select.value,'9');
  change(dom,panel.querySelector('[data-field="view"]'),'tribes');unchanged();assert.equal(select.closest('[data-role="tribe-filter"]').style.display,'none');
  change(dom,panel.querySelector('[data-field="view"]'),'players');unchanged();assert.equal(select.value,'9');assert.equal(panel.querySelector('[data-field="tribe-only"]').checked,true);
 }finally{dom.window.close();}
});

test('refreshed tribe names and ranks replace old options while preserving a missing selected tribe',async()=>{
 let resolve;
 const pending=new Promise(done=>resolve=done),dom=new JSDOM('<div id="content_value"></div>',{url:base});
 dom.window.game_data={player:{id:1,ally:5}};dom.window.fetch=()=>{throw Error('network');};
 mount(dom.window,{read:async()=>({rows,loadedAt:Date.now()}),write:async()=>{}},()=>pending);
 try{
  await tick();const panel=dom.window.document.querySelector('section'),select=panel.querySelector('[data-field="tribe"]');
  const old=select.querySelector('option[value="5"]');change(dom,select,'9');const refreshing=panel.querySelector('[data-action="refresh"]').onclick();
  assert.equal(select.querySelector('option[value="5"]'),old,'retained snapshot should reuse its options during Refresh');
  resolve([{...rows[0],tribe:{...rows[0].tribe,name:'New own name'}},{...rows[1],tribe:{id:'12',name:'New leader',href:base},total:1000,scavenge:990}]);await refreshing;
  assert.notEqual(select.querySelector('option[value="5"]'),old);
  assert.deepEqual([...select.options].filter(option=>option.value).map(option=>option.textContent),['2. New own name','1. New leader','Selected tribe']);
  assert.equal(select.value,'9');
  change(dom,select,'12');assert.equal(select.querySelector('option[value="9"]'),null,'obsolete selected-tribe placeholder is removed');
  const fresh=select.querySelector('option[value="12"]');change(dom,select,'5');assert.equal(select.querySelector('option[value="12"]'),fresh);
 }finally{dom.window.close();}
});
