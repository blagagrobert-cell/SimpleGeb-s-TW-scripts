const requestClock=require('./fixtures/request-clock.cjs');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {loadRankings}=require('../scripts/combined-records.js');
const base='https://en999.tribalwars.net/game.php?screen=ranking&mode=in_a_day';
const types=['scavenge','loot_res','loot_vil'];
const parseHTML=html=>new JSDOM(html).window.document;
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function page(type,offset,length,{next,rank=offset+1,id=offset+1}={}) {
 return `<select>${types.map(t=>`<option value="${t}" ${t===type?'selected':''}>${t}</option>`).join('')}</select><table id="in_a_day_ranking_table"><tr><th>Rank</th><th>Name</th><th>Tribe</th><th>Score</th><th>Date</th></tr>${offset<length?`<tr><td>${rank}</td><td><a href="?screen=info_player&id=${id}">Player ${id}</a></td><td></td><td>${1000-offset}</td><td>yesterday</td></tr>`:''}</table><table><tr><td>${next!==null&&(next!==undefined||offset+1<length)?`<a href="?screen=ranking&mode=in_a_day&type=${type}&offset=${next??offset+1}">next</a>`:''}</td></tr></table>`;
}
function server(lengths,hold=()=>false) {
 let now=0,active=0,maximum=0;const calls=[],pending=[];
 const fetch=(url,{signal})=>new Promise((resolve,reject)=>{
  const u=new URL(url),type=u.searchParams.get('type'),offset=Number(u.searchParams.get('offset'));
  const call={type,offset,time:now};calls.push(call);active++;maximum=Math.max(maximum,active);
  const entry={...call,finish(error,html){if(!pending.includes(entry))return;pending.splice(pending.indexOf(entry),1);signal.removeEventListener('abort',abort);if(error){active--;reject(error);}else resolve({ok:true,url,text:async()=>{active--;return html??page(type,offset,lengths[type]);}});}};
  const abort=()=>entry.finish(Error('aborted'));signal.addEventListener('abort',abort,{once:true});pending.push(entry);
  if(!hold(call))entry.finish();
 });
 return {fetch,calls,pending,clock:()=>now,wait:async ms=>{now+=ms;},maximum:()=>maximum,active:()=>active};
}
async function until(predicate){for(let i=0;i<100&&!predicate();i++)await tick();assert.ok(predicate(),'expected scheduler state');}

test('spare slots prefetch one remaining source, hold bodies in the global limit and consume in native order',async()=>{
 const controller=new AbortController(),progress=[];let hold=true;
 const s=server({scavenge:17,loot_res:1,loot_vil:1},c=>hold&&c.type==='scavenge'&&[3,5,6,7].includes(c.offset));
 const loading=loadRankings({url:base,fetch:s.fetch,parseHTML,signal:controller.signal,clock:s.clock,wait:s.wait,onProgress:p=>progress.push(p)});loading.catch(()=>{});
 try{
  await until(()=>s.pending.some(p=>p.offset===3));
  await tick();
  assert.ok(s.pending.some(p=>p.offset===5),'another known page should start before page 3 completes');
  s.pending.find(p=>p.offset===3).finish();
  await until(()=>s.pending.filter(p=>[5,6,7].includes(p.offset)).length===3);
  assert.equal(s.maximum(),3);
  const before=progress.at(-1).categoryProgress.find(p=>p.type==='scavenge').pages;
  s.pending.find(p=>p.offset===7).finish();await tick();
  assert.equal(progress.at(-1).categoryProgress.find(p=>p.type==='scavenge').pages,before,'later response must not be consumed first');
  hold=false;for(const entry of [...s.pending].reverse())entry.finish();
  const rows=await loading;
  assert.equal(rows.length,17);assert.equal(s.active(),0);assert.ok(s.calls.slice(1).every((c,i)=>c.time-s.calls[i].time>=300));
  assert.equal(new Set(s.calls.map(c=>c.type+':'+c.offset)).size,s.calls.length);
  const serial=server({scavenge:17,loot_res:1,loot_vil:1});
  const expected=await loadRankings({url:base,concurrency:1,fetch:serial.fetch,parseHTML,clock:serial.clock,wait:serial.wait});
  assert.deepEqual(rows,expected);assert.deepEqual(s.calls.map(c=>c.type+':'+c.offset).sort(),serial.calls.map(c=>c.type+':'+c.offset).sort());
 }finally{controller.abort();await loading.catch(()=>{});}
});

test('a source starts collection while a different source is still discovering its count',async()=>{
 const controller=new AbortController(),progress=[];
 const s=server({scavenge:5,loot_res:5,loot_vil:1},c=>c.type==='loot_res'&&c.offset===1);
 const loading=loadRankings({url:base,fetch:s.fetch,parseHTML,signal:controller.signal,clock:s.clock,wait:s.wait,onProgress:p=>progress.push(p)});loading.catch(()=>{});
 try{
  await until(()=>s.pending.some(p=>p.type==='loot_res'&&p.offset===1));
  for(let i=0;i<10;i++)await tick();
  assert.ok(progress.some(p=>p.phase==='load'&&p.type==='scavenge'&&p.pages>0),'collection must not wait for the other discovery');
  assert.ok(s.calls.some(c=>c.type==='scavenge'&&c.offset===3));
  s.pending.find(p=>p.type==='loot_res').finish();await loading;
 }finally{controller.abort();await loading.catch(()=>{});}
});

test('global slots stay occupied until deferred response bodies finish',async()=>{
 let now=0,active=0,maximum=0;const pending=[],calls=[],controller=new AbortController();let hold=true;
 const fetch=async(url,{signal})=>{
  const u=new URL(url),type=u.searchParams.get('type'),offset=Number(u.searchParams.get('offset'));
  active++;maximum=Math.max(maximum,active);calls.push({type,offset,time:now});
  return {ok:true,url,text:()=>new Promise((resolve,reject)=>{
   const entry={type,offset,finish(error){if(!pending.includes(entry))return;pending.splice(pending.indexOf(entry),1);signal.removeEventListener('abort',abort);active--;if(error)reject(error);else resolve(page(type,offset,type==='scavenge'?17:1));}};
   const abort=()=>entry.finish(Error('aborted body'));signal.addEventListener('abort',abort,{once:true});pending.push(entry);
   if(!hold||type!=='scavenge'||![3,5,6,7].includes(offset))entry.finish();
  })};
 };
 const loading=loadRankings({url:base,fetch,parseHTML,signal:controller.signal,clock:()=>now,wait:async ms=>{now+=ms;}});loading.catch(()=>{});
 try{
  await until(()=>pending.some(p=>p.offset===3)&&pending.some(p=>p.offset===5));
  pending.find(p=>p.offset===3).finish();await until(()=>pending.length===3);
  const count=calls.length;for(let i=0;i<5;i++)await tick();assert.equal(calls.length,count,'resolved headers must not free a body slot');
  assert.equal(active,3);assert.equal(maximum,3);
  hold=false;for(const entry of [...pending].reverse())entry.finish();
  assert.equal((await loading).length,17);assert.equal(active,0);assert.ok(calls.slice(1).every((c,i)=>c.time-calls[i].time>=300));
 }finally{controller.abort();await loading.catch(()=>{});}
});

for(const action of ['failure','cancel','timeout'])test(`${action} during speculative work aborts and drains all pages without later starts`,async t=>{
 if(action==='timeout')t.mock.timers.enable({apis:['setTimeout']});
 const controller=new AbortController(),s=server({scavenge:17,loot_res:1,loot_vil:1},c=>c.type==='scavenge'&&[3,5,6,7].includes(c.offset));
 const loading=loadRankings({url:base,fetch:s.fetch,parseHTML,signal:controller.signal,clock:s.clock,wait:s.wait});
 const rejected=assert.rejects(loading,action==='failure'?/original speculative failure/:/cancel|abort/i);
 await until(()=>s.pending.some(p=>p.offset===3)&&s.pending.some(p=>p.offset===5));
 s.pending.find(p=>p.offset===3).finish();await until(()=>s.pending.length===3);
 if(action==='failure')s.pending.find(p=>p.offset===7).finish(Error('original speculative failure'));
 else if(action==='cancel')controller.abort();else for(let attempt=0;attempt<3;attempt++){t.mock.timers.tick(20000);await tick();}
 await rejected;assert.equal(s.pending.length,0);assert.equal(s.active(),0);const count=s.calls.length;await tick();assert.equal(s.calls.length,count);
});

test('a positive native next link rechecks a formerly empty boundary and follows growth beyond the count hint',async()=>{
 let length=9,grown=false;const calls=[],progress=[];
 const rows=await loadRankings({url:base,...requestClock(),parseHTML,fetch:async url=>{
  const u=new URL(url),type=u.searchParams.get('type'),offset=Number(u.searchParams.get('offset'));calls.push(type+':'+offset);
  return {ok:true,url,text:async()=>type==='scavenge'?page(type,offset,length,{next:offset<length?offset+1:null}):page(type,offset,1)};
 },onProgress:p=>{progress.push(p);if(p.phase==='load'&&p.type==='scavenge'&&!grown){assert.equal(p.totalPages,9);length=11;grown=true;}}});
 assert.equal(rows.length,11);assert.equal(calls.filter(c=>c==='scavenge:9').length,2,'discovery empty page must be revalidated after a newer next link');
 assert.ok(progress.some(p=>p.type==='scavenge'&&p.totalPages===null));
 assert.equal(progress.at(-1).categoryProgress.find(p=>p.type==='scavenge').total,11);
});

for(const defect of ['clamp','duplicate','gap'])test(`a ${defect} on a prefetched page prevents a complete ranking`,async()=>{
 let damaged=false;
 await assert.rejects(loadRankings({url:base,...requestClock(),parseHTML,fetch:async url=>{
  const u=new URL(url),type=u.searchParams.get('type'),offset=Number(u.searchParams.get('offset'));
  let html=page(type,offset,type==='scavenge'?17:1);
  if(type==='scavenge'&&offset===5){damaged=true;html=defect==='clamp'?page(type,4,5):page(type,offset,17,defect==='duplicate'?{id:5}:{next:7});}
  return {ok:true,url,text:async()=>html};
 }}),defect==='clamp'?/different page position/:defect==='duplicate'?/Repeated player/:/pagination gap/);
 assert.equal(damaged,true);
});

test('an unverified count keeps its category sequential while completing every native page',async()=>{
 const active=new Set(),calls=[];let now=0;
 const rows=await loadRankings({url:base,clock:()=>now,wait:async ms=>{now+=ms;},parseHTML,fetch:async(url,{signal})=>{
  const u=new URL(url),type=u.searchParams.get('type'),offset=Number(u.searchParams.get('offset'));
  assert.equal(signal.aborted,false);assert.equal(active.has(type),false,'unknown pagination must not fetch ahead');active.add(type);calls.push(type+':'+offset);await tick();
  return {ok:true,url,text:async()=>{active.delete(type);return page(type,offset,type==='scavenge'?7:1,type==='scavenge'?{rank:'?'}:{});}};
 }});
 assert.equal(rows.length,7);assert.deepEqual(calls.filter(c=>c.startsWith('scavenge:')),Array.from({length:7},(_,i)=>'scavenge:'+i));
});

test('first-page observers reuse the parsed network document once per selected source without changing requests or rows',async()=>{
 for(const includeVillages of [true,false]){
  const lengths={scavenge:5,loot_res:3,loot_vil:1},s=server(lengths),seen=[],documents=new Set();let parses=0;
  const rows=await loadRankings({url:base,includeVillages,fetch:s.fetch,clock:s.clock,wait:s.wait,onPreview:()=>{},parseHTML:html=>{parses++;const document=parseHTML(html);documents.add(document);return document;},onFirstPage:entry=>seen.push(entry)});
  assert.deepEqual(seen.map(entry=>entry.type).sort(),types.filter(type=>includeVillages||type!=='loot_vil').sort());
  for(const entry of seen){assert.ok(documents.has(entry.document));assert.equal(entry.document.querySelector('select').value,entry.type);}
  assert.equal(parses,s.calls.length,'each response must still be parsed only once');
  const baseline=server(lengths);
  const expected=await loadRankings({url:base,includeVillages,fetch:baseline.fetch,parseHTML,clock:baseline.clock,wait:baseline.wait,onPreview:()=>{}});
  assert.deepEqual(rows,expected);assert.deepEqual(s.calls.map(c=>c.type+':'+c.offset).sort(),baseline.calls.map(c=>c.type+':'+c.offset).sort());
  assert.ok(rows.every(row=>!Object.hasOwn(row,'document')));
 }
});

test('a failing optional first-page observer cannot prevent a complete ranking',async()=>{
 const s=server({scavenge:1,loot_res:1,loot_vil:1});let observed=0;
 const rows=await loadRankings({url:base,fetch:s.fetch,parseHTML,clock:s.clock,wait:s.wait,onFirstPage:()=>{observed++;throw Error('personal stats unavailable');}});
 assert.equal(observed,3);assert.equal(s.calls.length,3);assert.equal(rows.length,1);assert.equal(rows[0].total,2000);assert.equal(rows[0].villages,1000);
});
