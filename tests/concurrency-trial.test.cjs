const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {loadRankings}=require('../scripts/combined-records.js');
const base='https://en999.tribalwars.net/game.php?screen=ranking&mode=in_a_day',types=['scavenge','loot_res','loot_vil'];
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const parseHTML=html=>new JSDOM(html).window.document;
function page(type,offset,length=17){return `<select>${types.map(t=>`<option value="${t}" ${t===type?'selected':''}>${t}</option>`).join('')}</select><table id="in_a_day_ranking_table"><tr><th>Rank</th><th>Name</th><th>Tribe</th><th>Score</th><th>Date</th></tr>${offset<length?`<tr><td>${offset+1}</td><td><a href="?screen=info_player&id=${offset+1}">Player ${offset+1}</a></td><td></td><td>${1000-offset}</td><td>yesterday</td></tr>`:''}</table><table><tr><td>${offset+1<length?`<a href="?screen=ranking&mode=in_a_day&type=${type}&offset=${offset+1}">next</a>`:''}</td></tr></table>`;}
function server(lengths={scavenge:17,loot_res:17,loot_vil:17}){
 let now=0,active=0,maximum=0,hold=true;const pending=[],calls=[];
 const fetch=async(url,{signal})=>{
  const u=new URL(url),type=u.searchParams.get('type'),offset=Number(u.searchParams.get('offset'));
  active++;maximum=Math.max(maximum,active);calls.push({type,offset,time:now});
  return {ok:true,url,text:()=>new Promise((resolve,reject)=>{
   const entry={type,offset,finish(error){if(!pending.includes(entry))return;pending.splice(pending.indexOf(entry),1);signal.removeEventListener('abort',abort);active--;if(error)reject(error);else resolve(page(type,offset,lengths[type]));}};
   const abort=()=>entry.finish(Error('body cancelled'));signal.addEventListener('abort',abort,{once:true});pending.push(entry);
   if(!hold||offset<9||offset>=16)entry.finish();
  })};
 };
 return {fetch,pending,calls,clock:()=>now,wait:async ms=>{now+=ms;},active:()=>active,maximum:()=>maximum,release:()=>{hold=false;for(const entry of [...pending].reverse())entry.finish();}};
}
async function until(predicate){for(let i=0;i<100&&!predicate();i++)await tick();assert.ok(predicate(),'expected scheduler state');}

for(const concurrency of [18,999])test(`${concurrency} requested concurrency holds no more than eighteen bodies and preserves native-order complete results`,async()=>{
 const s=server(),controller=new AbortController(),progress=[];
 const loading=loadRankings({url:base,concurrency,delay:100,fetch:s.fetch,parseHTML,signal:controller.signal,clock:s.clock,wait:s.wait,onProgress:p=>progress.push(p)});loading.catch(()=>{});
 try{
  await until(()=>s.pending.length===18);assert.equal(s.active(),18);assert.equal(s.maximum(),18);
  const count=s.calls.length;await tick();await tick();assert.equal(s.calls.length,count,'headers alone must not release slots');
  const before=progress.at(-1).categoryProgress.find(p=>p.type==='scavenge').pages;
  s.pending.find(p=>p.type==='scavenge'&&p.offset===14).finish();await tick();
  assert.equal(progress.at(-1).categoryProgress.find(p=>p.type==='scavenge').pages,before,'later page cannot be consumed before its native predecessor');
  s.release();const rows=await loading;assert.equal(rows.length,17);assert.equal(s.active(),0);assert.equal(s.pending.length,0);assert.equal(s.maximum(),18);
  assert.ok(s.calls.slice(1).every((c,i)=>c.time-s.calls[i].time>=100));assert.equal(new Set(s.calls.map(c=>c.type+':'+c.offset)).size,s.calls.length);
  const expected=await loadRankings({url:base,concurrency:1,delay:0,parseHTML,fetch:async url=>({ok:true,url,text:async()=>page(new URL(url).searchParams.get('type'),Number(new URL(url).searchParams.get('offset')))})});assert.deepEqual(rows,expected);
 }finally{controller.abort();await loading.catch(()=>{});}
});

test('eighteen global slots bound a lone remaining source to six pages including five ahead',async()=>{
 const s=server({scavenge:17,loot_res:1,loot_vil:1}),controller=new AbortController();
 const loading=loadRankings({url:base,concurrency:18,delay:100,fetch:s.fetch,parseHTML,signal:controller.signal,clock:s.clock,wait:s.wait});loading.catch(()=>{});
 try{
  await until(()=>s.pending.length>=6);await tick();
  assert.deepEqual(s.pending.map(p=>p.offset).sort((a,b)=>a-b),[9,10,11,12,13,14],'at most five pages ahead of the blocked native page can be requested');
  s.pending.find(p=>p.offset===9).finish();await until(()=>s.pending.some(p=>p.offset===15));await tick();
  assert.deepEqual(s.pending.map(p=>p.offset).sort((a,b)=>a-b),[10,11,12,13,14,15]);assert.equal(s.maximum(),6);
  s.release();assert.equal((await loading).length,17);assert.equal(s.active(),0);
 }finally{controller.abort();await loading.catch(()=>{});}
});

for(const action of ['cancel','failure'])test(`${action} drains all eighteen response bodies without later starts`,async()=>{
 const s=server(),controller=new AbortController();
 const loading=loadRankings({url:base,concurrency:18,delay:100,fetch:s.fetch,parseHTML,signal:controller.signal,clock:s.clock,wait:s.wait});
 const rejected=assert.rejects(loading,action==='failure'?/original failure/:/cancel/i);
 try{
  await until(()=>s.pending.length===18);if(action==='cancel')controller.abort();else s.pending[17].finish(Error('original failure'));
  await rejected;assert.equal(s.active(),0);assert.equal(s.pending.length,0);const count=s.calls.length;await tick();assert.equal(s.calls.length,count);
 }finally{controller.abort();await loading.catch(()=>{});}
});
