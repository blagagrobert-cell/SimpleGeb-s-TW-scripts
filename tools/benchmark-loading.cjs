// Offline synthetic event-clock benchmark. Makes no HTTP requests.
// Output equality, request spacing and concurrency are checked for every scenario.
const {resolve}=require('node:path');
const {createHash}=require('node:crypto');
const baselinePath=process.argv[2];
if(!baselinePath)throw Error('Usage: node tools/benchmark-loading.cjs BASELINE_SOURCE [CURRENT_SOURCE]');
const currentPath=resolve(process.argv[3]||'scripts/combined-records.js');
function parseHTML(json){
 const {type,requested,lengths}=JSON.parse(json),length=lengths[type],offset=Math.min(requested,Math.floor((length-1)/25)*25),size=Math.min(25,length-offset);
 const anchor=id=>({getAttribute:()=>`?screen=info_player&id=${id}`,classList:[],textContent:`P${id}`});
 const rows=Array.from({length:size},(_,i)=>({querySelector:()=>null,children:[{textContent:String(offset+i+1)},{querySelector:()=>anchor(offset+i+1)},{querySelector:()=>null},{textContent:String(length-offset-i)},{textContent:'yesterday'}].map(cell=>({tagName:'TD',...cell}))}));
 const next=offset+25<length?[{getAttribute:()=>`?screen=ranking&mode=in_a_day&type=${type}&offset=${offset+25}`}]:[];
 const header={querySelector:selector=>selector==='th'?{}:null,children:Array.from({length:5},()=>({tagName:'TH'}))};
 const table={querySelectorAll:s=>s==='tr:first-child th'?header.children:[header,...rows],nextElementSibling:{tagName:'TABLE',querySelector:()=>null,querySelectorAll:()=>next}};
 const select={value:type,querySelector:()=>({})};
 return {querySelector:s=>s==='#in_a_day_ranking_table'?table:null,querySelectorAll:s=>s==='select'?[select]:[]};
}
async function run(source,latency,lengths){
 let now=0,done=false,value,error,active=0,maxActive=0;
 const events=[],starts=[];
 function delayed(ms,signal,work){return new Promise((resolve,reject)=>{
  const event={time:now+ms,live:true,finish:()=>{signal?.removeEventListener('abort',abort);if(!event.live)return;event.live=false;try{resolve(work());}catch(e){reject(e);}}};
  const abort=()=>{if(!event.live)return;event.live=false;reject(Error('aborted'));};
  signal?.addEventListener('abort',abort,{once:true});events.push(event);
 });}
 source.loadRankings({url:'https://en999.tribalwars.net/game.php?screen=ranking&mode=in_a_day',clock:()=>now,wait:(ms,signal)=>delayed(ms,signal,()=>{}),parseHTML,fetch:(url,{signal})=>{
  const u=new URL(url),type=u.searchParams.get('type'),requested=Number(u.searchParams.get('offset'));
  starts.push({time:now,type,requested});active++;maxActive=Math.max(maxActive,active);
  return delayed(latency,signal,()=>{active--;return {ok:true,url,text:async()=>JSON.stringify({type,requested,lengths})};});
 }}).then(result=>{value=result;done=true;},err=>{error=err;done=true;});
 for(let rounds=0;!done;rounds++){
  if(rounds>10000)throw Error('benchmark did not settle');
  await new Promise(resolve=>setImmediate(resolve));if(done)break;
  const live=events.filter(e=>e.live).sort((a,b)=>a.time-b.time);
  if(!live.length)throw Error('benchmark stalled');
  now=live[0].time;
  for(const event of live)if(event.time===now)event.finish();
 }
 if(error)throw error;
 if(starts.slice(1).some((entry,i)=>entry.time-starts[i].time<300))throw Error('pace violated');
 if(maxActive>3)throw Error('request cap violated');
 return {seconds:now/1000,requests:starts.length,maxActive,duplicates:starts.length-new Set(starts.map(s=>s.type+':'+s.requested)).size,players:value.length,hash:createHash('sha256').update(JSON.stringify(value)).digest('hex')};
}
(async()=>{
 const sources={baseline:require(resolve(baselinePath)),pooled:require(currentPath)};
 for(const [name,lengths] of Object.entries({balanced:{scavenge:2800,loot_res:3625,loot_vil:3625},uneven:{scavenge:25,loot_res:1000,loot_vil:3625}})){
  for(const latency of [120,900,1500]){
   const results={};for(const [version,source]of Object.entries(sources))results[version]=await run(source,latency,lengths);
   if(results.baseline.hash!==results.pooled.hash)throw Error('results differ');
   console.log(JSON.stringify({name,latencyMs:latency,...results}));
  }
 }
})().catch(error=>{console.error(error);process.exitCode=1;});
