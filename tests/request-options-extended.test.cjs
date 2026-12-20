const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {loadRankings}=require('../scripts/combined-records.js');
const types=['scavenge','loot_res','loot_vil'],base='https://en999.tribalwars.net/game.php?screen=ranking&mode=in_a_day';
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const parseHTML=html=>new JSDOM(html).window.document;
function page(type,offset){const length=97;return `<select>${types.map(t=>`<option value="${t}" ${t===type?'selected':''}>${t}</option>`).join('')}</select><table id="in_a_day_ranking_table"><tr><th>Rank</th><th>Name</th><th>Tribe</th><th>Score</th><th>Date</th></tr>${offset<length?`<tr><td>${offset+1}</td><td><a href="?screen=info_player&id=${offset+1}">Player ${offset+1}</a></td><td></td><td>${1000-offset}</td><td>yesterday</td></tr>`:''}</table><table><tr><td>${offset+1<length?`<a href="?screen=ranking&mode=in_a_day&type=${type}&offset=${offset+1}">next</a>`:''}</td></tr></table>`;}
function server(){
 let now=0,active=0,maximum=0,hold=true;const pending=[],calls=[],collecting=new Set();
 const fetch=async(url,{signal})=>{
  const u=new URL(url),type=u.searchParams.get('type'),offset=Number(u.searchParams.get('offset'));
  active++;maximum=Math.max(maximum,active);calls.push({type,offset,time:now});
  return {ok:true,url,text:()=>new Promise((resolve,reject)=>{
   const entry={type,offset,finish(error){if(!pending.includes(entry))return;pending.splice(pending.indexOf(entry),1);signal.removeEventListener('abort',abort);active--;if(error)reject(error);else resolve(page(type,offset));}};
   const abort=()=>entry.finish(Error('body cancelled'));signal.addEventListener('abort',abort,{once:true});pending.push(entry);
   // Discovery caches powers of two. Hold beyond its last occupied probe so
   // cached pages cannot make a full logical window look like spare capacity.
   if(!hold||!collecting.has(type)||offset<65||offset>=96)entry.finish();
  })};
 };
 return {fetch,pending,calls,clock:()=>now,wait:async ms=>{now+=ms;},onProgress:p=>{if(p.phase==='load')collecting.add(p.type);},active:()=>active,maximum:()=>maximum,release:()=>{hold=false;for(const entry of [...pending].reverse())entry.finish();}};
}
async function until(predicate,describe=()=>null){for(let i=0;i<200&&!predicate();i++)await tick();assert.ok(predicate(),'expected extended scheduler state '+JSON.stringify(describe()));}
let serial;
function expected(){
 if(!serial){
  const s=server();s.release();
  serial=loadRankings({url:base,concurrency:1,delay:300,...s,parseHTML});
 }
 return serial;
}

for(const [concurrency,delay] of [[32,50],[2,450],[999,0]])test(`${concurrency} requested slots at ${delay} ms retains capped held bodies and complete ordered results`,async()=>{
 const cap=Math.min(concurrency,3),s=server(),control=new AbortController();
 const loading=loadRankings({url:base,concurrency,delay,...s,parseHTML,signal:control.signal});loading.catch(()=>{});
 try{
  await until(()=>s.pending.length===cap,()=>({pending:s.pending.map(p=>p.type+':'+p.offset),calls:s.calls.length}));assert.equal(s.active(),cap);assert.equal(s.maximum(),cap);
  const count=s.calls.length;await tick();assert.equal(s.calls.length,count,'unread bodies retain every slot');
  for(const type of types){
   const held=s.pending.filter(p=>p.type===type).map(p=>p.offset);
   if(held.length)assert.ok(Math.max(...held)-Math.min(...held)<cap,'source prefetch window stays bounded');
  }
  s.release();const rows=await loading;assert.deepEqual(rows,await expected());assert.equal(rows.length,97);assert.equal(s.active(),0);assert.equal(s.pending.length,0);assert.equal(s.maximum(),cap);
  assert.ok(s.calls.slice(1).every((c,i)=>c.time-s.calls[i].time>=Math.max(300,delay)));assert.equal(new Set(s.calls.map(c=>c.type+':'+c.offset)).size,s.calls.length);
 }finally{control.abort();await loading.catch(()=>{});}
});

for(const action of ['cancel','failure'])test(`${action} drains all three held bodies and prevents subsequent starts`,async()=>{
 const s=server(),control=new AbortController();
 const loading=loadRankings({url:base,concurrency:64,delay:25,...s,parseHTML,signal:control.signal});
 const rejected=assert.rejects(loading,action==='failure'?/original failure/:/cancel/i);
 rejected.catch(()=>{});
 try{
  await until(()=>s.pending.length===3);if(action==='cancel')control.abort();else s.pending.at(-1).finish(Error('original failure'));
  await rejected;assert.equal(s.active(),0);assert.equal(s.pending.length,0);const count=s.calls.length;await tick();assert.equal(s.calls.length,count);
 }finally{control.abort();await loading.catch(()=>{});}
});
