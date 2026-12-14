const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const source=require('../scripts/combined-records.js');
const {mount}=require('./fixtures/isolated-panel.cjs');
const base='https://en999.tribalwars.net/game.php?village=88&screen=ranking&mode=in_a_day';
const stamp=Date.UTC(2026,11,1,12);
function record(id,name='Player '+id){return {id:String(id),name,classes:[],href:source.gameURL(base,{screen:'info_player',id}),tribe:{id:'5',name:'Tribe',href:source.gameURL(base,{screen:'info_ally',id:5})},scavenge:100,loot:50,total:150,villages:3,scavengeDate:'yesterday',lootDate:'01.12.2026',villagesDate:'yesterday',rank:1};}
function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};}
async function until(check){const end=Date.now()+5000;while(!check()&&Date.now()<end)await new Promise(r=>setTimeout(r,5));assert.ok(check(),'expected UI state');}
function setup(cache,loader){const dom=new JSDOM('<div id="content_value"></div>',{url:base});dom.window.game_data={player:{id:1,ally:5}};dom.window.fetch=()=>{throw new Error('unexpected network request');};mount(dom.window,cache,loader);return {dom,panel:dom.window.document.getElementById('sg-combined-records')};}
function change(dom,field,value){field.value=value;field.dispatchEvent(new dom.window.Event('change'));}
test('first-load preview is visibly incomplete with pending cells, lower bounds and no ranks or percentages',async()=>{
 const pending=deferred(),writes=[];let options;
 const {dom,panel}=setup({read:async()=>null,write:async(...args)=>writes.push(args)},opts=>{options=opts;return pending.promise;});
 try {const loading=panel.querySelector('[data-action="load"]').onclick();const partial=record(1);partial.loot=0;partial.total=100;partial.villages=0;partial.pending={scavenge:false,loot:true,villages:true,total:true};options.onPreview({rows:[partial],complete:false,completedSources:{scavenge:false,loot_res:false,loot_vil:false},loadedPages:0,totalPages:null});assert.match(panel.textContent,/incomplete preview/i);const cells=panel.querySelector('tbody tr').cells;assert.equal(cells[0].textContent,'—');assert.match(cells[4].textContent,/≥.*100/);assert.match(cells[5].textContent,/…|pending/i);assert.match(cells[6].textContent,/…|pending/i);assert.doesNotMatch(panel.querySelector('table').textContent,/%/);assert.equal(writes.length,0);change(dom,panel.querySelector('[data-field="view"]'),'tribes');assert.equal(panel.querySelector('tbody tr').cells[0].textContent,'—');assert.match(panel.querySelector('tbody tr').cells[2].textContent,/≥/);assert.match(panel.textContent,/provisional|incomplete/i);pending.resolve([record(1)]);await loading;assert.match(panel.querySelector('[role="status"]').textContent,/Complete:/);assert.equal(panel.querySelector('[data-field="view"]').value,'tribes');assert.match(panel.querySelector('table').textContent,/100%/);assert.equal(writes.length,1);assert.equal(writes[0][3].complete,true);assert.equal(writes[0][1][0].pending,undefined);}
 finally{dom.window.close();}
});
test('failed preview stays incomplete and cannot mutate a later successful result',async()=>{
 const tasks=[],writes=[];
 const {dom,panel}=setup({read:async()=>null,write:async(...args)=>writes.push(args)},opts=>{const task=deferred();tasks.push({task,opts});return task.promise;});
 try {panel.querySelector('[data-action="load"]').click();tasks[0].opts.onPreview({rows:[{...record(1,'Preview player'),pending:{scavenge:false,loot:true,villages:true,total:true}}],complete:false,completedSources:{scavenge:false,loot_res:false,loot_vil:false}});tasks[0].task.reject(new Error('503'));await until(()=>!panel.querySelector('[data-action="load"]').disabled);assert.match(panel.textContent,/incomplete/i);assert.match(panel.querySelector('table').textContent,/Preview player/);assert.equal(writes.length,0);const loading=panel.querySelector('[data-action="load"]').onclick();tasks[1].task.resolve([record(2,'Complete player')]);await loading;assert.match(panel.querySelector('[role="status"]').textContent,/Complete:/);tasks[0].opts.onPreview({rows:[record(1,'Late old preview')],complete:false,completedSources:{scavenge:false,loot_res:false,loot_vil:false}});assert.match(panel.querySelector('table').textContent,/Complete player/);assert.doesNotMatch(panel.querySelector('table').textContent,/Late old preview/);assert.equal(writes.length,1);}
 finally{dom.window.close();}
});
test('closing an active preview prevents late preview and final cache publication',async()=>{
 const pending=deferred();let options,writes=0;
 const {dom,panel}=setup({read:async()=>null,write:async()=>{writes++;}},opts=>{options=opts;return pending.promise;});
 try {panel.querySelector('[data-action="load"]').click();options.onPreview({rows:[{...record(1),pending:{scavenge:false,loot:true,villages:true,total:true}}],complete:false,completedSources:{scavenge:false,loot_res:false,loot_vil:false}});panel.querySelector('[data-action="close"]').click();options.onPreview({rows:[record(2,'Late preview')],complete:false,completedSources:{scavenge:false,loot_res:false,loot_vil:false}});pending.resolve([record(3)]);await new Promise(r=>setImmediate(r));assert.equal(dom.window.document.getElementById('sg-combined-records'),null);assert.equal(writes,0);}
 finally{dom.window.close();}
});
