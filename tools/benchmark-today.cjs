// Offline synthetic event-clock benchmark. Makes no HTTP requests.
// Compares actual personal readers; concurrency/error behavior is covered in tests.
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {resolve}=require('node:path');
if(!process.argv[2])throw Error('Usage: node tools/benchmark-today.cjs BASELINE_SOURCE [CURRENT_SOURCE]');
const source=require(resolve(process.argv[3]||'scripts/combined-records.js'));
const baseline=require(resolve(process.argv[2]));
const types=['scavenge','loot_res','loot_vil'];
const base='https://en999.tribalwars.net/game.php?village=88&t=123&screen=ranking&mode=in_a_day';
function html(type){return `<select>${types.map(t=>`<option value="${t}" ${t===type?'selected':''}>${t}</option>`).join('')}</select><p>My score today: <b>${{scavenge:10,loot_res:20,loot_vil:5}[type]}</b></p><table id="in_a_day_ranking_table"><tr>${Array.from({length:5},()=>'<th>x</th>').join('')}</tr></table><span id="serverDate">02/12/2026</span><span id="serverTime">12:34:56</span>`;}
async function run(loader,latency){
 let now=0,done=false,value,error,active=0,maxActive=0;const starts=[],events=[];
 const later=(ms,work)=>new Promise(resolve=>events.push({time:now+ms,run:()=>resolve(work())}));
 const loading=loader({url:base,clock:()=>now,wait:ms=>later(ms,()=>{}),parseHTML:text=>new JSDOM(text).window.document,fetch:async(url)=>{
  starts.push(now);active++;maxActive=Math.max(maxActive,active);
  return later(latency,()=>({ok:true,url,text:async()=>{active--;return html(new URL(url).searchParams.get('type'));}}));
 }}).then(result=>{value=result;done=true;},err=>{error=err;done=true;});
 for(let rounds=0;!done;rounds++){
  assert.ok(rounds<100);await new Promise(resolve=>setImmediate(resolve));if(done)break;
  events.sort((a,b)=>a.time-b.time);assert.ok(events.length);now=events[0].time;
  while(events.length&&events[0].time===now)events.shift().run();
 }
 await loading;if(error)throw error;
 assert.ok(starts.slice(1).every((time,i)=>time-starts[i]>=300));assert.ok(maxActive<=3);
 return {elapsedMs:now,starts,maxActive,requests:starts.length,value};
}
(async()=>{for(const latency of [120,900,1500]){const before=await run(baseline.loadPersonalToday,latency),after=await run(source.loadPersonalToday,latency);assert.deepEqual(before.value,after.value);console.log(JSON.stringify({latencyMs:latency,before,after}));}})().catch(error=>{console.error(error);process.exitCode=1;});
