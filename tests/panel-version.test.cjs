const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {mount}=require('../scripts/combined-records.js');
const runningVersion=require('../package.json').version;

test('panel displays the running version beside its title across cached views',async()=>{
 const base='https://en999.tribalwars.net/game.php?screen=ranking&mode=in_a_day';
 const dom=new JSDOM('<div id="content_value"></div>',{url:base});
 const row={id:'1',name:'Player',href:base,classes:[],tribe:{id:'5',name:'Tribe',href:base},scavenge:100,loot:10,total:110,villages:0,scavengeDate:'yesterday',lootDate:'yesterday',villagesDate:'—',rank:1};
 dom.window.fetch=()=>{throw Error('Unexpected request');};
 try{
  mount(dom.window,{read:async()=>({rows:[row],loadedAt:Date.now(),includeVillages:true}),write:async()=>{}},()=>{throw Error('Unexpected ranking load');});
  const panel=dom.window.document.getElementById('sg-combined-records'),heading=panel.querySelector('h2');
  const version=heading.querySelector('[data-role="version"]');
  assert.ok(version,'the title must expose the running version');
  assert.equal(version.textContent,`v${runningVersion}`);
  assert.ok(heading.textContent.startsWith(`Combined daily records v${runningVersion}`));
  assert.equal(version.getAttribute('aria-label'),`Script version ${runningVersion}`);
  await new Promise(resolve=>setImmediate(resolve));
  assert.ok(panel.querySelector('[data-role="ranking-table"]'));
  const view=panel.querySelector('[data-role="actions"] select');
  view.value='tribes';view.dispatchEvent(new dom.window.Event('change'));
  assert.equal(heading.querySelector('[data-role="version"]'),version);
  assert.equal(version.textContent,`v${runningVersion}`);
 }finally{dom.window.close();}
});
