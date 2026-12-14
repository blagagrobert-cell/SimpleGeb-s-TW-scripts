const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {JSDOM}=require('jsdom');
const source=require('../scripts/combined-records.js');
const base='https://en999.tribalwars.net/game.php?screen=ranking&mode=in_a_day';
function page(type,offset=0,length=1) {
 const end=Math.min(offset+1,length);
 return `<select>${['scavenge','loot_res','loot_vil'].map(t=>`<option value="${t}" ${t===type?'selected':''}>${t}</option>`).join('')}</select><table id="in_a_day_ranking_table"><tr><th>Rank</th><th>Name</th><th>Tribe</th><th>Score</th><th>Date</th></tr>${offset<length?`<tr><td>${offset+1}</td><td><a href="?screen=info_player&id=${offset+1}">Example</a></td><td></td><td>10</td><td>yesterday</td></tr>`:''}</table><table><tr><td>${end<length?`<a href="?screen=ranking&mode=in_a_day&type=${type}&offset=${end}">next</a>`:''}</td></tr></table>`;
}
for(const work of [100,200,500]) test(`start pacing counts ${work}ms fetch/parse work without overlapping requests`,async()=>{
 let now=0,active=0,maxActive=0;const starts=[],waits=[];
 const result=await source.loadRankings({url:base,concurrency:1,delay:300,clock:()=>now,wait:async(ms)=>{waits.push(ms);now+=ms;},
  fetch:async(url)=>{starts.push(now);active++;maxActive=Math.max(maxActive,active);now+=work/2;return {ok:true,url,text:async()=>{active--;return page(new URL(url).searchParams.get('type'));}};},
  parseHTML:html=>{now+=work/2;return new JSDOM(html).window.document;}});
 assert.deepEqual(starts,[0,Math.max(300,work),2*Math.max(300,work)]);
 assert.deepEqual(waits,work<300?[300-work,300-work]:[]);
 assert.equal(maxActive,1);assert.equal(result[0].total,20);assert.equal(starts.length,3);
});
test('cached discovered pages incur no waits or timestamp resets before an uncached page',async()=>{
 let now=0;const starts=[],waits=[];
 await source.loadRankings({url:base,concurrency:1,delay:300,clock:()=>now,wait:async(ms)=>{waits.push(ms);now+=ms;},
 fetch:async(url)=>{starts.push(now);now+=80;const u=new URL(url),type=u.searchParams.get('type');return {ok:true,url,text:async()=>page(type,Number(u.searchParams.get('offset')),type==='scavenge'?5:1)};},
 parseHTML:html=>{now+=20;return new JSDOM(html).window.document;}});
 assert.deepEqual(starts,[0,300,600,900,1200,1500,1800]);assert.deepEqual(waits,[200,200,200,200,200,200]);
});
test('abort during a scheduled pacing wait prevents the next request',async()=>{
 const controller=new AbortController();let calls=0;
 await assert.rejects(source.loadRankings({url:base,clock:()=>0,signal:controller.signal,wait:async()=>controller.abort(),fetch:async(url)=>{calls++;return {ok:true,url,text:async()=>page(new URL(url).searchParams.get('type'))};},parseHTML:html=>new JSDOM(html).window.document}),/cancel|abort/i);
 assert.equal(calls,1);
});
function ui() {
 const dom=new JSDOM('<div id="content_value"></div>',{url:base,runScripts:'outside-only'}),w=dom.window;
 let now=0,id=0,holdNext=true,pending;const intervals=new Map(),timeouts=new Map();
 Object.defineProperty(w.performance,'now',{value:()=>now});
 w.setInterval=fn=>{const key=++id;intervals.set(key,fn);return key;};w.clearInterval=key=>intervals.delete(key);
 w.setTimeout=(fn,ms)=>{const key=++id;timeouts.set(key,fn);if(ms!==20000){now+=ms;queueMicrotask(()=>{if(timeouts.delete(key))fn();});}return key;};w.clearTimeout=key=>timeouts.delete(key);
 w.fetch=(url,options)=>{
  const response={ok:true,url,text:async()=>page(new URL(url).searchParams.get('type'))};
  if(!holdNext){now+=120;return Promise.resolve(response);}holdNext=false;
  return new Promise((resolve,reject)=>{
   const abort=()=>{pending=null;reject(new Error('Loading cancelled.'));};options.signal.addEventListener('abort',abort,{once:true});
   pending={finish:failure=>{options.signal.removeEventListener('abort',abort);pending=null;resolve(failure?{ok:false,status:400}:response);}};
  });
 };
 w.eval(fs.readFileSync('scripts/combined-records.js','utf8'));
 const panel=w.document.getElementById('sg-combined-records'),status=panel.querySelector('[role="status"]');
 return {dom,panel,status,intervals,timeouts,elapsed:()=>now,advance:ms=>{now+=ms;for(const tick of [...intervals.values()])tick();},finish:failure=>pending.finish(failure),hold:()=>{holdNext=true;}};
}
async function settled(h,loading) {await loading;assert.equal(h.panel.querySelector('[data-action="load"]').disabled,false);}
test('elapsed timer updates during a pending request, freezes after completion and starts fresh on retry',async()=>{
 const h=ui();try {
  const loading=h.panel.querySelector('[data-action="load"]').onclick();assert.equal(h.intervals.size,1);
  h.advance(1250);assert.match(h.status.textContent,/Elapsed: 1\.3s/);
  h.advance(65850);assert.match(h.status.textContent,/Elapsed: 1m 7\.1s/);
  h.finish();await settled(h,loading);assert.match(h.status.textContent,/Complete:.*Loaded in /);assert.equal(h.intervals.size,0);assert.equal(h.timeouts.size,0);
  const complete=h.status.textContent;h.advance(10000);assert.equal(h.status.textContent,complete);
  h.hold();const retry=h.panel.querySelector('[data-action="refresh"]').onclick();assert.equal(h.intervals.size,1);assert.match(h.status.textContent,/Elapsed: 0\.0s/);
  h.finish();await settled(h,retry);assert.equal(h.intervals.size,0);
 } finally {h.dom.window.close();}
});
for(const action of ['cancel','error','close']) test(`elapsed timer is stopped and cleaned up on ${action}`,async()=>{
 const h=ui();try {
  const loading=h.panel.querySelector('[data-action="load"]').onclick();h.advance(1600);
  if(action==='error')h.finish(true);else h.panel.querySelector(`[data-action="${action}"]`).click();
  if(action==='close')assert.equal(h.intervals.size,0);
  await settled(h,loading);assert.equal(h.intervals.size,0);assert.equal(h.timeouts.size,0);
  if(action!=='close'){assert.ok(h.status.textContent.includes(`after ${(h.elapsed()/1000).toFixed(1)}s`));assert.doesNotMatch(h.status.textContent,/Complete:/);}
  else assert.equal(h.dom.window.document.getElementById('sg-combined-records'),null);
  const stopped=h.status.textContent;h.advance(10000);assert.equal(h.status.textContent,stopped);
 } finally {h.dom.window.close();}
});
test('header actions and wrapping filter controls sit above pagination and the table',async()=>{
 const h=ui();try {
  const loading=h.panel.querySelector('[data-action="load"]').onclick();h.finish();await settled(h,loading);
  const header=h.panel.querySelector('[data-role="header"]'),actions=h.panel.querySelector('[data-role="filter-row"]'),nav=h.panel.querySelector('[data-role="pagination"]'),table=h.panel.querySelector('table');
  assert.ok(actions);assert.ok(nav);assert.equal(actions.style.display,'flex');assert.equal(actions.style.flexWrap,'wrap');assert.ok(actions.style.gap);
  for(const key of ['load','cancel','close'])assert.ok(header.contains(h.panel.querySelector(`[data-action="${key}"]`)));
  assert.ok(actions.contains(h.panel.querySelector('[data-field="view"]')));
  assert.ok(nav.compareDocumentPosition(table)&h.dom.window.Node.DOCUMENT_POSITION_FOLLOWING);
  assert.equal(h.panel.querySelectorAll('[data-role="pagination"]').length,1);
  assert.ok(actions.compareDocumentPosition(nav)&h.dom.window.Node.DOCUMENT_POSITION_FOLLOWING);
 } finally {h.dom.window.close();}
});
test('tribe explanatory notes precede top pagination and table without duplicate controls',async()=>{
 const h=ui();try {
  const loading=h.panel.querySelector('[data-action="load"]').onclick();h.finish();await settled(h,loading);
  const view=h.panel.querySelector('[data-field="view"]');view.value='tribes';view.dispatchEvent(new h.dom.window.Event('change'));
  const nav=h.panel.querySelector('[data-role="pagination"]'),table=h.panel.querySelector('table');
  const note=[...h.panel.querySelectorAll('p')].find(p=>/unaffiliated players? excluded/.test(p.textContent));
  assert.ok(note);assert.ok(nav);assert.ok(note.compareDocumentPosition(nav)&h.dom.window.Node.DOCUMENT_POSITION_FOLLOWING);
  assert.ok(nav.compareDocumentPosition(table)&h.dom.window.Node.DOCUMENT_POSITION_FOLLOWING);
  assert.equal(h.panel.querySelectorAll('[data-role="pagination"]').length,1);
 } finally {h.dom.window.close();}
});

test('early pacing wakeups recheck remaining time before starting a request',async()=>{
 let now=0;const starts=[],waits=[];
 await source.loadRankings({url:base,concurrency:1,delay:300,clock:()=>now,wait:async(ms)=>{waits.push(ms);now+=waits.length===1?ms/2:ms;},fetch:async(url)=>{starts.push(now);now+=100;return {ok:true,url,text:async()=>page(new URL(url).searchParams.get('type'))};},parseHTML:html=>new JSDOM(html).window.document});
 assert.deepEqual(starts,[0,300,600]);assert.deepEqual(waits,[200,100,200]);
});
