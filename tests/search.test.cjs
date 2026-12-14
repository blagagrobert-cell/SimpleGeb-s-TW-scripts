const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const source=require('../scripts/combined-records.js');
const {mount}=require('./fixtures/isolated-panel.cjs');
const base='https://en999.tribalwars.net/game.php?village=88&screen=ranking&mode=in_a_day';
const stamp=Date.UTC(2026,11,1,12);
function rows(count=61){return Array.from({length:count},(_,i)=>({id:String(i+1),name:i===0?'Leader':i===1?'ALpha Scout':i===50?'My Player':'Player '+(i+1),classes:[],href:source.gameURL(base,{screen:'info_player',id:i+1}),tribe:{id:i%2?'5':'9',name:i%2?'My Tribe':'Other Tribe',href:source.gameURL(base,{screen:'info_ally',id:i%2?5:9})},scavenge:1000-i,loot:0,total:1000-i,villages:i,scavengeDate:'yesterday',lootDate:'—',villagesDate:'yesterday',rank:i+1}));}
async function until(check){const end=Date.now()+5000;while(!check()&&Date.now()<end)await new Promise(r=>setTimeout(r,5));assert.ok(check(),'expected state');}
function change(dom,field,value){field.value=value;field.dispatchEvent(new dom.window.Event('change'));}
function apply(dom,panel,value){const input=panel.querySelector('[data-field="search"]');assert.ok(input,'search input exists');input.value=value;panel.querySelector('[data-role="search-form"]').dispatchEvent(new dom.window.Event('submit',{bubbles:true,cancelable:true}));}
function check(dom,panel,value){const field=panel.querySelector('[data-field="tribe-only"]');assert.ok(field,'tribe checkbox exists');field.checked=value;field.dispatchEvent(new dom.window.Event('change'));}
async function loaded(data=rows(),player={id:51,ally:5},cached=false){
 const dom=new JSDOM('<div id="content_value"></div>',{url:base});if(player)dom.window.game_data={player};let requests=0,writes=0;const written=[];
 dom.window.fetch=()=>{throw new Error('unexpected network request');};
 mount(dom.window,{read:async()=>cached?{rows:data,loadedAt:stamp}:null,write:async(base,data)=>{writes++;written.push(data);}},async()=>{requests++;return data;});
 const panel=dom.window.document.getElementById('sg-combined-records');if(!cached)await panel.querySelector('[data-action="load"]').onclick();
 await until(()=>panel.querySelector('tbody tr'));
 return {dom,panel,requests:()=>requests,writes:()=>writes,written};
}
test('individual search matches names and tribe tags case-insensitively while retaining world rank and percentages',async()=>{
 const {dom,panel,requests,writes,written}=await loaded();
 try {
  apply(dom,panel,'aLpHa');let result=panel.querySelectorAll('tbody tr');assert.equal(result.length,1);assert.equal(result[0].cells[2].textContent,'ALpha Scout');assert.equal(result[0].cells[0].textContent,'2');assert.match(result[0].cells[4].textContent,/99\.9%/);
  apply(dom,panel,'my TRIBE');result=panel.querySelectorAll('tbody tr');assert.equal(result.length,25);assert.ok([...result].every(row=>row.cells[3].textContent==='My Tribe'));assert.match(panel.querySelector('[data-role="search-results"]').textContent,/30.*61/);
  apply(dom,panel,'nothing matches');assert.equal(panel.querySelectorAll('tbody tr').length,0);assert.match(panel.textContent,/No matching players/i);assert.equal(panel.querySelector('[data-action="self"]').disabled,true);assert.match(panel.querySelector('[data-action="self"]').title,/hidden.*filter/i);
  panel.querySelector('[data-action="clear-search"]').click();assert.equal(panel.querySelectorAll('tbody tr').length,25);assert.equal(panel.querySelector('[data-field="search"]').value,'');
  assert.equal(requests(),1);assert.equal(writes(),1);assert.equal(written[0].length,61,'filtering never mutates the full cached snapshot');
 } finally {dom.window.close();}
});
test('own tribe checkbox composes with search, resets page and preserves page size',async()=>{
 const {dom,panel,requests,writes}=await loaded(rows(),{id:2,ally:5});
 try {
  change(dom,panel.querySelector('[data-field="page-size"]'),'50');panel.querySelector('[data-action="next"]').click();assert.equal(panel.querySelector('[data-field="page-number"]').value,'2');
  check(dom,panel,true);assert.equal(panel.querySelector('[data-field="page-number"]').value,'1');assert.equal(panel.querySelector('[data-field="page-size"]').value,'50');assert.equal(panel.querySelectorAll('tbody tr').length,30);
  apply(dom,panel,'alpha');assert.equal(panel.querySelectorAll('tbody tr').length,1);assert.equal(panel.querySelector('[data-action="self"]').disabled,false);
  apply(dom,panel,'Player 4');assert.ok([...panel.querySelectorAll('tbody tr')].every(row=>row.cells[3].textContent==='My Tribe'));assert.equal(panel.querySelector('[data-action="self"]').disabled,true);assert.match(panel.querySelector('[data-action="self"]').title,/hidden.*filter/i);
  apply(dom,panel,'');assert.equal(panel.querySelectorAll('tbody tr').length,30);check(dom,panel,false);assert.equal(panel.querySelectorAll('tbody tr').length,50);
  assert.equal(requests(),1);assert.equal(writes(),1);
 } finally {dom.window.close();}
});
test('each view remembers its query and tribe matching does not change aggregate leader percentages',async()=>{
 const {dom,panel,requests,writes}=await loaded(rows(),{id:2,ally:5},true);
 try {
  apply(dom,panel,'alpha');check(dom,panel,true);change(dom,panel.querySelector('[data-field="view"]'),'tribes');assert.equal(panel.querySelector('[data-role="tribe-filter"]').style.display,'none');assert.equal(panel.querySelector('[data-field="search"]').value,'');
  const original=[...panel.querySelectorAll('tbody tr')].find(row=>row.cells[1].textContent==='My Tribe');const rank=original.cells[0].textContent,total=original.cells[2].textContent;
  apply(dom,panel,'MY tri');const match=panel.querySelector('tbody tr');assert.equal(panel.querySelectorAll('tbody tr').length,1);assert.equal(match.cells[0].textContent,rank);assert.equal(match.cells[2].textContent,total);
  change(dom,panel.querySelector('[data-field="view"]'),'players');assert.equal(panel.querySelector('[data-field="search"]').value,'alpha');assert.equal(panel.querySelector('[data-field="tribe-only"]').checked,true);assert.equal(panel.querySelectorAll('tbody tr').length,1);
  change(dom,panel.querySelector('[data-field="view"]'),'tribes');assert.equal(panel.querySelector('[data-field="search"]').value,'MY tri');assert.equal(requests(),0);assert.equal(writes(),0);
 } finally {dom.window.close();}
});
test('tribe member checkbox waits for a selected tribe when the current player has no usable tribe',async()=>{
 for(const player of [null,{id:1,ally:0},{id:1},{id:1,ally:'not-an-id'}]){
  const {dom,panel}=await loaded(rows(2),player);
  try {const field=panel.querySelector('[data-field="tribe-only"]');assert.ok(field);assert.equal(field.disabled,true);assert.match(field.title,/select a tribe/i);}
  finally {dom.window.close();}
 }
});
test('preview updates preserve applied filters and unapplied search drafts without saving partial data',async()=>{
 const dom=new JSDOM('<div id="content_value"></div>',{url:base});dom.window.game_data={player:{id:2,ally:5}};dom.window.fetch=()=>{throw new Error('unexpected network');};let opts,writes=0,resolve;
 const promise=new Promise(r=>{resolve=r;});mount(dom.window,{read:async()=>null,write:async()=>{writes++;}},options=>{opts=options;return promise;});const panel=dom.window.document.getElementById('sg-combined-records');
 try {
  const loading=panel.querySelector('[data-action="load"]').onclick();const preview=data=>opts.onPreview({rows:data.map(row=>({...row,pending:{scavenge:false,loot:true,villages:true,total:true}})),complete:false});
  preview(rows(4));apply(dom,panel,'alpha');const input=panel.querySelector('[data-field="search"]');input.value='unapplied';input.dispatchEvent(new dom.window.Event('input'));assert.equal(panel.querySelector('[data-action="clear-search"]').disabled,false);input.focus();input.setSelectionRange(3,3);
  preview(rows(8));assert.equal(panel.querySelector('[data-field="search"]').value,'unapplied');assert.equal(panel.querySelector('tbody tr').cells[2].textContent,'ALpha Scout');assert.equal(dom.window.document.activeElement,panel.querySelector('[data-field="search"]'));assert.equal(writes,0);
  resolve(rows(8));await loading;assert.match(panel.querySelector('[role="status"]').textContent,/Complete:/);assert.equal(panel.querySelector('[data-field="search"]').value,'unapplied');assert.equal(panel.querySelector('tbody tr').cells[2].textContent,'ALpha Scout');assert.equal(writes,1);
 } finally {dom.window.close();}
});
test('Go to yourself uses the filtered list position rather than the world rank',async()=>{
 const {dom,panel,requests,writes}=await loaded(rows(),{id:60,ally:5},true);
 try {
  check(dom,panel,true);panel.querySelector('[data-action="self"]').click();
  assert.equal(panel.querySelector('[data-field="page-number"]').value,'2');
  const own=panel.querySelector('tbody tr.lit');assert.equal(own.cells[0].textContent,'60');assert.equal(own.cells[2].textContent,'Player 60');
  assert.equal(requests(),0);assert.equal(writes(),0);
 } finally {dom.window.close();}
});
