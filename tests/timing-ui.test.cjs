const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {mount}=require('../scripts/combined-records.js');
const base='https://en999.tribalwars.net/game.php?screen=ranking&mode=in_a_day';
const row={id:'1',name:'Example',href:base,tribe:null,classes:[],scavenge:10,loot:20,total:30,villages:1,rank:1,scavengeDate:'yesterday',lootDate:'yesterday',villagesDate:'yesterday'};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
async function settled(panel){for(let i=0;i<20&&panel.querySelector('[data-action="cancel"]').disabled===false;i++)await tick();assert.equal(panel.querySelector('[data-action="cancel"]').disabled,true);}

test('load details report response, parsing, merge, UI and saving time without persisting diagnostics',async()=>{
 const dom=new JSDOM('<div id="content_value"></div>',{url:base}),w=dom.window;
 let now=0,written;
 Object.defineProperty(w.performance,'now',{value:()=>now});w.fetch=()=>{throw Error('unexpected network');};
 mount(w,{read:async()=>null,write:async(...args)=>{written=args;now+=200;}},async options=>{
  now+=2000;
  options.onPreview({rows:[row],complete:false});
  options.onMetrics({requests:4,responseMs:2400,parseMs:120,mergeMs:30,previews:1,maxInFlight:2,elapsedMs:2000});
  return [row];
 });
 const panel=w.document.querySelector('section');
 try{
  assert.equal(panel.querySelector('[data-role="load-details"]').hidden,true);
  panel.querySelector('[data-action="load"]').click();await settled(panel);
  const details=panel.querySelector('[data-role="load-details"]');
  assert.equal(details.hidden,false);assert.equal(details.open,false);
  assert.match(details.textContent,/4 requests/);assert.match(details.textContent,/average response 600 ms/);
  assert.match(details.textContent,/up to 2 in flight/);assert.match(details.textContent,/page parsing 0\.1s/);
  assert.match(details.textContent,/table updates/);assert.match(details.textContent,/saving 0\.2s/);
  assert.match(details.textContent,/overlap/);assert.match(details.textContent,/1 preview/);
  assert.deepEqual(Object.keys(written[3]).sort(),['complete','includeVillages','signal']);
  assert.equal(written[1][0].responseMs,undefined);
 }finally{w.close();}
});

test('failed or cancelled runs retain measured details, reset on retry and ignore late closed callbacks',async()=>{
 const dom=new JSDOM('<div id="content_value"></div>',{url:base}),w=dom.window;w.fetch=()=>{};
 let options,reject;
 mount(w,{read:async()=>null,write:async()=>{}},opts=>{options=opts;return new Promise((_,no)=>reject=no);});
 const panel=w.document.querySelector('section');
 try{
  panel.querySelector('[data-action="load"]').click();
  options.onMetrics({requests:3,responseMs:900,parseMs:0,mergeMs:0,previews:0,maxInFlight:2,elapsedMs:1000});
  reject(Error('503'));await settled(panel);
  assert.match(panel.querySelector('[data-role="load-details"]').textContent,/3 requests/);
  panel.querySelector('[data-action="load"]').click();
  assert.doesNotMatch(panel.querySelector('[data-role="load-details"]').textContent,/3 requests/);
  options.onMetrics({requests:1,responseMs:400,parseMs:0,mergeMs:0,previews:0,maxInFlight:1,elapsedMs:400});
  panel.querySelector('[data-action="cancel"]').click();reject(Error('aborted'));await settled(panel);
  assert.match(panel.querySelector('[data-role="load-details"]').textContent,/1 requests/);
  panel.querySelector('[data-action="load"]').click();const late=options;
  panel.querySelector('[data-action="close"]').click();
  const before=panel.textContent;
  late.onMetrics({requests:999,responseMs:0,parseMs:0,mergeMs:0,previews:0,maxInFlight:1,elapsedMs:0});reject(Error('aborted'));await tick();
  assert.equal(panel.textContent,before);assert.equal(w.document.querySelector('section'),null);
 }finally{w.close();}
});
