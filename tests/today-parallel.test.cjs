const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {loadPersonalToday}=require('../scripts/combined-records.js');
const types=['scavenge','loot_res','loot_vil'];
const base='https://en999.tribalwars.net/game.php?village=88&t=123&screen=ranking&mode=in_a_day';
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function html(type){return `<select>${types.map(t=>`<option value="${t}" ${t===type?'selected':''}>${t}</option>`).join('')}</select><p>My score today: <b>${{scavenge:10,loot_res:20,loot_vil:5}[type]}</b></p><table id="in_a_day_ranking_table"><tr>${Array.from({length:5},()=>'<th>x</th>').join('')}</tr></table><span id="serverDate">02/12/2026</span><span id="serverTime">12:34:56</span>`;}
const parseHTML=text=>new JSDOM(text).window.document;
function heldServer({deferAbort=false}={}){
 let now=0,active=0,maximum=0;const calls=[],pending=[];
 const fetch=async(url,{signal})=>{
  const type=new URL(url).searchParams.get('type');calls.push({type,time:now});active++;maximum=Math.max(maximum,active);
  return {ok:true,url,text:()=>new Promise((resolve,reject)=>{
   const entry={type,finish(error,text){if(!pending.includes(entry))return;pending.splice(pending.indexOf(entry),1);signal.removeEventListener('abort',abort);active--;if(error)reject(error);else resolve(text===undefined?html(type):text);}};
   const abort=()=>{if(deferAbort)setImmediate(()=>entry.finish(Error('sibling aborted')));else entry.finish(Error('sibling aborted'));};
   signal.addEventListener('abort',abort,{once:true});pending.push(entry);
  })};
 };
 return {fetch,calls,pending,clock:()=>now,wait:async ms=>{now+=ms;},active:()=>active,maximum:()=>maximum};
}
async function until(predicate){for(let i=0;i<20&&!predicate();i++)await tick();assert.ok(predicate(),'expected concurrent body state');}

test('personal reads overlap response bodies with paced starts and stable out-of-order results',async()=>{
 const controller=new AbortController(),s=heldServer();let settled=false;
 const loading=loadPersonalToday({url:base,...s,signal:controller.signal,parseHTML});loading.then(()=>settled=true,()=>settled=true);
 try{
  await until(()=>s.pending.length===3);
  assert.deepEqual(s.calls.map(c=>c.time),[0,300,600]);assert.equal(s.maximum(),3);
  s.pending.find(p=>p.type==='loot_vil').finish();await tick();assert.equal(settled,false);
  s.pending.find(p=>p.type==='loot_res').finish();await tick();assert.equal(settled,false);
  s.pending[0].finish();
  assert.deepEqual(await loading,{scavenge:10,loot:20,villages:5,total:30,date:'2026-12-02',time:'12:34:56'});
  assert.equal(s.active(),0);assert.equal(s.calls.length,3);
 }finally{controller.abort();await loading.catch(()=>{});}
});

test('the first personal body error aborts siblings and drains before rejecting that error',async()=>{
 const controller=new AbortController(),s=heldServer({deferAbort:true}),expected=Error('original body failure');
 const loading=loadPersonalToday({url:base,...s,signal:controller.signal,parseHTML});const rejected=assert.rejects(loading,error=>error===expected);rejected.catch(()=>{});
 try{
  await until(()=>s.pending.length===3);s.pending[1].finish(expected);await rejected;
  assert.equal(s.active(),0);assert.equal(s.pending.length,0);await tick();assert.equal(s.calls.length,3);
 }finally{controller.abort();await loading.catch(()=>{});}
});

test('invalid personal data aborts and drains other response bodies without returning a partial total',async()=>{
 const controller=new AbortController(),s=heldServer({deferAbort:true});
 const loading=loadPersonalToday({url:base,...s,signal:controller.signal,parseHTML});const rejected=assert.rejects(loading,/wrong resource category|own current-day score/i);rejected.catch(()=>{});
 try{
  await until(()=>s.pending.length===3);s.pending[0].finish(null,'<p>Unsupported response</p>');await rejected;
  assert.equal(s.active(),0);assert.equal(s.pending.length,0);assert.equal(s.calls.length,3);
 }finally{controller.abort();await loading.catch(()=>{});}
});

test('external cancellation and request timeouts drain all personal bodies',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 for(const timeout of [false,true]){
  const controller=new AbortController(),s=heldServer({deferAbort:true});
  const loading=loadPersonalToday({url:base,...s,signal:controller.signal,parseHTML});const rejected=assert.rejects(loading,/cancel|abort/i);
  try{
   await until(()=>s.pending.length===3);if(timeout)for(let attempt=0;attempt<3;attempt++){t.mock.timers.tick(20000);await tick();}else controller.abort();await rejected;
   assert.equal(s.active(),0);assert.equal(s.pending.length,0);await tick();assert.equal(s.calls.length,timeout?9:3);
  }finally{controller.abort();await loading.catch(()=>{});}
 }
});

test('an early pacing wakeup rechecks the remaining start interval',async()=>{
 let now=0;const starts=[],waits=[];
 await loadPersonalToday({url:base,clock:()=>now,wait:async ms=>{waits.push(ms);now+=waits.length===1?ms/2:ms;},parseHTML,fetch:async url=>{starts.push(now);return {ok:true,url,text:async()=>html(new URL(url).searchParams.get('type'))};}});
 assert.deepEqual(starts,[0,300,600]);assert.deepEqual(waits,[300,150,300]);
});

test('a failed HTTP response aborts its own unread body as well as sibling requests',async()=>{
 const signals=[];
 await assert.rejects(loadPersonalToday({url:base,delay:0,parseHTML,fetch:async(url,{signal})=>{signals.push(signal);return {ok:false,status:503,url};}}),/503/);
 assert.ok(signals.length>=3&&signals.length<=9);
 assert.ok(signals.every(signal=>signal.aborted),'failed responses must not leave unread bodies downloading');
});
