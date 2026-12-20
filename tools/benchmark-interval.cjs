// Offline comparison of fixed limits and legacy caller requests. No HTTP requests.
// The event clock models response-body latency, not CPU/rendering time.
const assert=require('node:assert/strict');
const {resolve}=require('node:path');
const {createHash}=require('node:crypto');
const {JSDOM}=require('jsdom');
const source=require(resolve(process.argv[2]||'scripts/combined-records.js'));
const types=['scavenge','loot_res','loot_vil'];
const base='https://en999.tribalwars.net/game.php?village=88&t=123&screen=ranking&mode=in_a_day';
const lengths={scavenge:2800,loot_res:3625,loot_vil:3625}; // 112 + 145 + 145 pages.

function rankingDocument({type,requested}) {
 const length=lengths[type],offset=Math.min(requested,Math.floor((length-1)/25)*25),size=Math.min(25,length-offset);
 const anchor=id=>({getAttribute:()=>`?screen=info_player&id=${id}`,classList:[],textContent:`P${id}`});
 const rows=Array.from({length:size},(_,i)=>({querySelector:()=>null,children:[{textContent:String(offset+i+1)},{querySelector:()=>anchor(offset+i+1)},{querySelector:()=>null},{textContent:String(length-offset-i)},{textContent:'yesterday'}].map(cell=>({tagName:'TD',...cell}))}));
 const next=offset+25<length?[{getAttribute:()=>`?screen=ranking&mode=in_a_day&type=${type}&offset=${offset+25}`}]:[];
 const header={querySelector:selector=>selector==='th'?{}:null,children:Array.from({length:5},()=>({tagName:'TH'}))};
 const table={querySelectorAll:s=>s==='tr:first-child th'?header.children:[header,...rows],nextElementSibling:{tagName:'TABLE',querySelector:()=>null,querySelectorAll:()=>next}};
 const select={value:type,querySelector:()=>({})};
 return {querySelector:s=>s==='#in_a_day_ranking_table'?table:null,querySelectorAll:s=>s==='select'?[select]:[]};
}
function personalHTML(type) {
 return `<select>${types.map(t=>`<option value="${t}" ${t===type?'selected':''}>${t}</option>`).join('')}</select><p>My score today: <b>${{scavenge:10,loot_res:20,loot_vil:5}[type]}</b></p><table id="in_a_day_ranking_table"><tr>${Array.from({length:5},()=>'<th>x</th>').join('')}</tr></table><span id="serverDate">02/12/2026</span><span id="serverTime">12:34:56</span>`;
}

async function run(workload,interval,latency,concurrency=3) {
 let now=0,done=false,value,error,active=0,maxActive=0;
 const events=[],starts=[],documents=[],controller=new AbortController();
 function delayed(ms,signal,work) {
  return new Promise((resolve,reject)=>{
   const event={time:now+ms,live:true,finish:()=>{signal?.removeEventListener('abort',abort);if(!event.live)return;event.live=false;try{resolve(work());}catch(e){reject(e);}}};
   const abort=()=>{if(!event.live)return;event.live=false;reject(Error('aborted'));};
   signal?.addEventListener('abort',abort,{once:true});events.push(event);
  });
 }
 const options={url:base,delay:interval,concurrency,includeVillages:true,signal:controller.signal,clock:()=>now,wait:(ms,signal)=>delayed(ms,signal,()=>{}),
  parseHTML:text=>{
   if(workload==='ranking')return rankingDocument(JSON.parse(text));
   const dom=new JSDOM(text);documents.push(dom);return dom.window.document;
  },
  fetch:async(url,{signal})=>{
   const u=new URL(url),type=u.searchParams.get('type'),requested=Number(u.searchParams.get('offset'));
   starts.push({time:now,type,requested});active++;maxActive=Math.max(maxActive,active);
   // Headers resolve immediately; the slot must remain occupied until the body finishes.
   return {ok:true,url,text:()=>delayed(latency,signal,()=>{active--;return workload==='ranking'?JSON.stringify({type,requested}):personalHTML(type);})};
  }
 };
 const loading=(workload==='ranking'?source.loadRankings(options):source.loadPersonalToday(options)).then(result=>{value=result;done=true;},err=>{error=err;done=true;});
 try {
  for(let rounds=0;!done;rounds++) {
   assert.ok(rounds<10000,'benchmark must settle');
   await new Promise(resolve=>setImmediate(resolve));if(done)break;
   const live=events.filter(event=>event.live).sort((a,b)=>a.time-b.time);
   assert.ok(live.length,'benchmark must have scheduled work');now=live[0].time;
   for(const event of live)if(event.time===now)event.finish();
  }
  await loading;if(error)throw error;
  const spacing=Math.max(300,interval),cap=Math.min(3,concurrency);
  assert.ok(starts.slice(1).every((entry,i)=>entry.time-starts[i].time>=spacing),'actual starts must retain the minimum interval');
  assert.ok(maxActive<=cap,'response bodies must retain the concurrency cap');assert.equal(active,0);
  if(workload==='ranking')assert.equal(maxActive,Math.min(cap,Math.ceil(latency/spacing)),'available capacity must be exercised when the simulated latency requires it');
  const keys=starts.map(entry=>entry.type+':'+entry.requested);
  assert.equal(new Set(keys).size,keys.length,'no duplicate source requests');
  assert.equal(starts.length,workload==='ranking'?405:3);
  return {seconds:now/1000,requests:starts.length,maxActive,hash:createHash('sha256').update(JSON.stringify(value)).digest('hex')};
 } finally {
  controller.abort();await loading;for(const dom of documents)dom.window.close();
 }
}

(async()=>{
 for(const workload of ['ranking','today']){
  let referenceHash;
  for(const latency of [120,600,900,1500,2400]){
   const fixed=await run(workload,300,latency);
   const legacy=await run(workload,25,latency,64);
   assert.deepEqual(legacy,fixed,'legacy fast options must not change scheduling or results');
   referenceHash??=fixed.hash;
   assert.equal(fixed.hash,referenceHash,'latency must not alter complete results');
   console.log(JSON.stringify({workload,intervalMs:300,cap:3,responseBodyMs:latency,...fixed}));
  }
 }
})().catch(error=>{console.error(error);process.exitCode=1;});
