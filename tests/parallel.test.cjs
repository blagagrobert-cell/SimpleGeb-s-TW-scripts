const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {loadRankings}=require('../scripts/combined-records.js');
const base='https://en999.tribalwars.net/game.php?screen=ranking&mode=in_a_day';
const types=['scavenge','loot_res','loot_vil'];
const parseHTML=html=>new JSDOM(html).window.document;
function page(type,offset=0,length=1) {
 const score={scavenge:100,loot_res:50,loot_vil:7}[type];
 return `<select>${types.map(t=>`<option value="${t}" ${t===type?'selected':''}>${t}</option>`).join('')}</select><table id="in_a_day_ranking_table"><tr><th>Rank</th><th>Name</th><th>Tribe</th><th>Score</th><th>Date</th></tr>${offset<length?`<tr><td>${offset+1}</td><td><a href="?screen=info_player&id=${offset+1}">Player ${offset+1}</a></td><td></td><td>${score-offset}</td><td>yesterday</td></tr>`:''}</table><table><tr><td>${offset+1<length?`<a href="?screen=ranking&mode=in_a_day&type=${type}&offset=${offset+1}">next</a>`:''}</td></tr></table>`;
}
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function heldServer({deferAbort=false}={}) {
 let now=0,active=0,maxActive=0;const calls=[],pending=[];
 const fetch=(url,{signal})=>new Promise((resolve,reject)=>{
  const u=new URL(url),type=u.searchParams.get('type'),offset=Number(u.searchParams.get('offset'));
  calls.push({type,offset,time:now});active++;maxActive=Math.max(maxActive,active);
  const entry={type,offset,signal,finish(error){signal.removeEventListener('abort',abort);if(!pending.includes(entry))return;pending.splice(pending.indexOf(entry),1);active--;if(error)reject(error);else resolve({ok:true,url,text:async()=>page(type,offset)});}};
  const abort=()=>{if(deferAbort)setImmediate(()=>entry.finish(new Error('Sibling cancelled.')));else entry.finish(new Error('Sibling cancelled.'));};signal.addEventListener('abort',abort,{once:true});pending.push(entry);
 });
 return {calls,pending,fetch,clock:()=>now,wait:async ms=>{now+=ms;},maxActive:()=>maxActive,active:()=>active};
}
test('default categories overlap with one global 300ms start gate and stable results',async()=>{
 const s=heldServer(),progress=[];
 const loading=loadRankings({url:base,fetch:s.fetch,parseHTML,clock:s.clock,wait:s.wait,onProgress:p=>progress.push(p)});
 await tick();
 assert.equal(s.pending.length,3,'all independent categories should be in flight before any response');
 assert.deepEqual(s.calls.map(c=>c.type),types);assert.deepEqual(s.calls.map(c=>c.time),[0,300,600]);assert.equal(s.maxActive(),3);
 for(const entry of [...s.pending].reverse())entry.finish();
 const result=await loading;
 assert.equal(result[0].total,150);assert.equal(result[0].villages,7);
 assert.ok(progress.every(p=>Array.isArray(p.categoryProgress)&&p.categoryProgress.length===3));
 assert.deepEqual(progress.at(-1).categoryProgress.map(p=>({type:p.type,pages:p.pages,total:p.total,done:p.done})),types.map(type=>({type,pages:1,total:1,done:true})));
 assert.equal(progress.at(-1).overallPages,3);assert.equal(progress.at(-1).overallTotalPages,3);
 const sequential=await loadRankings({url:base,concurrency:1,delay:0,parseHTML,fetch:async url=>({ok:true,url,text:async()=>page(new URL(url).searchParams.get('type'))})});
 assert.deepEqual(result,sequential);
});
test('village counts are optional without village requests or misleading preview completeness',async()=>{
 const s=heldServer(),previews=[],progress=[];
 const loading=loadRankings({url:base,includeVillages:false,fetch:s.fetch,parseHTML,clock:s.clock,wait:s.wait,onPreview:p=>previews.push(p),onProgress:p=>progress.push(p)});
 await tick();assert.equal(s.pending.length,2);assert.equal(s.maxActive(),2);assert.deepEqual(s.calls.map(c=>c.type),types.slice(0,2));
 for(const entry of [...s.pending])entry.finish();
 const rows=await loading;
 assert.equal(rows[0].total,150);assert.equal(rows[0].villages,0);assert.equal(rows[0].villagesDate,'—');
 assert.equal(previews[0].includeVillages,false);assert.equal(previews[0].rows[0].pending.villages,true);assert.equal(previews[0].completedSources.loot_vil,false);
 assert.equal(progress.at(-1).overallPages,2);assert.equal(progress.at(-1).overallTotalPages,2);assert.equal(progress.at(-1).categoryProgress.length,2);
});
test('fatal source error aborts siblings and drains before rejecting the original error',async()=>{
 const s=heldServer({deferAbort:true});const loading=loadRankings({url:base,fetch:s.fetch,parseHTML,clock:s.clock,wait:s.wait});
 const rejected=assert.rejects(loading,/Original source failure/);await tick();assert.equal(s.pending.length,3);
 s.pending[1].finish(new Error('Original source failure'));
 await rejected;assert.equal(s.pending.length,0);assert.equal(s.active(),0);assert.equal(s.calls.length,3);await tick();assert.equal(s.calls.length,3);
});
test('cancellation while category starts are queued prevents their fetches',async()=>{
 const controller=new AbortController(),s=heldServer();let waits=0;
 const loading=loadRankings({url:base,fetch:s.fetch,parseHTML,signal:controller.signal,clock:s.clock,wait:async(ms,signal)=>{waits++;controller.abort();assert.equal(signal.aborted,true);}});
 await assert.rejects(loading,/cancel|abort/i);assert.equal(waits,1);assert.equal(s.calls.length,1);assert.equal(s.pending.length,0);
});
test('a request timeout aborts and drains all sibling requests without later starts',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const s=heldServer();
 const loading=loadRankings({url:base,fetch:s.fetch,parseHTML,clock:s.clock,wait:s.wait});
 const rejected=assert.rejects(loading,/cancel|abort/i);
 await tick();assert.equal(s.pending.length,3);
 t.mock.timers.tick(20000);
 await rejected;assert.equal(s.active(),0);assert.equal(s.pending.length,0);assert.equal(s.calls.length,3);
 await tick();assert.equal(s.calls.length,3);
});
test('parallel collection stays globally paced and never overlaps pages within a category',async()=>{
 let now=0,active=0,maxActive=0;const activeTypes=new Set(),calls=[],progress=[];
 const fetch=async(url,{signal})=>{
  const u=new URL(url),type=u.searchParams.get('type'),offset=Number(u.searchParams.get('offset'));
  assert.equal(signal.aborted,false);assert.equal(activeTypes.has(type),false);activeTypes.add(type);active++;maxActive=Math.max(maxActive,active);calls.push({type,offset,time:now});
  await tick();activeTypes.delete(type);active--;return {ok:true,url,text:async()=>page(type,offset,6)};
 };
 const options={url:base,fetch,parseHTML,clock:()=>now,wait:async ms=>{now+=ms;},onProgress:p=>progress.push(p)};
 const parallel=await loadRankings(options);
 assert.equal(maxActive,3);assert.ok(calls.slice(1).every((c,i)=>c.time-calls[i].time>=300));assert.equal(new Set(calls.map(c=>`${c.type}:${c.offset}`)).size,calls.length);
 assert.ok(progress.some(p=>p.categoryProgress?.filter(c=>c.pages>0&&!c.done).length>=2));
 const serial=await loadRankings({...options,concurrency:1});assert.deepEqual(parallel,serial);
});
