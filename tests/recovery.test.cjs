const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const source=require('../scripts/combined-records.js');
const types=['scavenge','loot_res','loot_vil'];
const base='https://en999.tribalwars.net/game.php?screen=ranking&mode=in_a_day';
const parseHTML=html=>new JSDOM(html).window.document;
function html(type){return `<select>${types.map(t=>`<option value="${t}" ${t===type?'selected':''}>${t}</option>`).join('')}</select><p>My score today: <b>10</b></p><table id="in_a_day_ranking_table"><tr>${'<th>x</th>'.repeat(5)}</tr><tr><td>1</td><td><a href="?screen=info_player&id=1">Player</a></td><td></td><td>100</td><td>yesterday</td></tr></table><table><tr><td></td></tr></table><span id="serverDate">02/12/2026</span><span id="serverTime">12:34:56</span>`;}
function fixture(failures=[]){
 let now=0,index=0;const calls=[],waits=[];
 const fetch=async(url,{signal})=>{const type=new URL(url).searchParams.get('type');calls.push({type,time:now,signal});const failure=failures[index++];if(failure instanceof Error)throw failure;if(failure)return {ok:false,status:failure.status,headers:new Headers(failure.after?{'Retry-After':failure.after}:{})};return {ok:true,url,text:async()=>html(type)};};
 return {calls,waits,options:{url:base,concurrency:1,delay:100,parseHTML,fetch,clock:()=>now,wait:async(ms,signal)=>{assert.equal(signal.aborted,false);waits.push(ms);now+=ms;}}};
}
test('parallel multipage recovery retains body slots, native completeness and selected pace',async()=>{
 function server(recover){let now=0,active=0,maximum=0,failed=false;const calls=[];
  return {calls,active:()=>active,maximum:()=>maximum,options:{url:base,concurrency:3,delay:100,parseHTML,clock:()=>now,wait:async ms=>{now+=ms;},fetch:async(url,{signal})=>{
   const u=new URL(url),type=u.searchParams.get('type'),offset=Number(u.searchParams.get('offset'));calls.push({type,offset,time:now});active++;maximum=Math.max(maximum,active);
   return {ok:true,url,text:async()=>{try{await new Promise(setImmediate);assert.equal(signal.aborted,false);if(recover&&!failed&&type==='scavenge'&&offset===3){failed=true;throw new TypeError('temporary body failure');}
    return `<select>${types.map(t=>`<option value="${t}" ${t===type?'selected':''}>${t}</option>`).join('')}</select><table id="in_a_day_ranking_table"><tr>${'<th>x</th>'.repeat(5)}</tr>${offset<5?`<tr><td>${offset+1}</td><td><a href="?screen=info_player&id=${offset+1}">P${offset+1}</a></td><td></td><td>${100-offset}</td><td>yesterday</td></tr>`:''}</table><table><tr><td>${offset<4?`<a href="?screen=ranking&mode=in_a_day&type=${type}&offset=${offset+1}">next</a>`:''}</td></tr></table>`;
   }finally{active--;}}};
  }}};
 }
 const baseline=server(false),expected=await source.loadRankings(baseline.options),x=server(true),observed=[];
 const rows=await source.loadRankings({...x.options,onFirstPage:({type})=>observed.push(type)});
 assert.deepEqual(rows,expected);assert.equal(rows.length,5);assert.equal(x.active(),0);assert.equal(x.maximum(),3);assert.equal(x.calls.length,baseline.calls.length+1);assert.equal(x.calls.filter(c=>c.type==='scavenge'&&c.offset===3).length,2);assert.equal(new Set(observed).size,3);assert.equal(observed.length,3);assert.ok(x.calls.slice(1).every((c,i)=>c.time-x.calls[i].time>=100));
});

for(const loader of ['loadRankings','loadPersonalToday'])test(`${loader} honors HTTP-date Retry-After`,async t=>{
 const fixed=Date.UTC(2026,11,2,12);t.mock.method(Date,'now',()=>fixed);
 const x=fixture([{status:429,after:new Date(fixed+5000).toUTCString()}]);await source[loader](x.options);
 const first=x.calls.filter(c=>c.type===types[0]);assert.ok(first[1].time-first[0].time>=5000);
});
for(const loader of ['loadRankings','loadPersonalToday'])test(`${loader} recovers from its own body timeout without losing results`,async t=>{
 t.mock.timers.enable({apis:['setTimeout']});const x=fixture(),baseline=fixture(),expected=await source[loader](baseline.options);let first=true;
 const loading=source[loader]({...x.options,fetch:async(url,options)=>{const response=await x.options.fetch(url,options);if(!first)return response;first=false;response.text=()=>new Promise((resolve,reject)=>options.signal.addEventListener('abort',()=>reject(Error('body aborted')),{once:true}));return response;}});
 await new Promise(setImmediate);t.mock.timers.tick(20000);
 assert.deepEqual(await loading,expected);assert.equal(x.calls.length,4);assert.equal(x.calls[0].signal.aborted,true);
});
for(const loader of ['loadRankings','loadPersonalToday']){
 test(`${loader} recovers from a transient network failure without changing complete output or pace`,async()=>{
  const baseline=fixture(),expected=await source[loader](baseline.options),x=fixture([new TypeError('network')]);
  assert.deepEqual(await source[loader](x.options),expected);assert.equal(x.calls.length,4);assert.ok(x.calls.filter(c=>c.type===types[0])[1].time-x.calls[0].time>=1000);assert.ok(x.calls.slice(1).every((c,i)=>c.time-x.calls[i].time>=100));assert.equal(x.calls[0].signal.aborted,true);
 });
 test(`${loader} limits transient failures to three attempts`,async()=>{
  const x=fixture(Array.from({length:10},()=>new TypeError('network')));
  await assert.rejects(source[loader](x.options),/network/);
  const counts=Object.groupBy(x.calls,c=>c.type);assert.ok(Object.values(counts).every(c=>c.length<=3));assert.ok(x.calls.every(c=>c.signal.aborted));
 });
 test(`${loader} honors Retry-After and retries transient HTTP responses`,async()=>{
  const x=fixture([{status:429,after:'3'},{status:503,after:'2'}]);
  await source[loader](x.options);assert.ok(x.waits.some(ms=>ms>=3000));assert.ok(x.calls.slice(1).every((c,i)=>c.time-x.calls[i].time>=100));
 });
 test(`${loader} refuses long server cooldowns instead of retrying early`,async()=>{
  const x=fixture([{status:429,after:'61'}]);await assert.rejects(source[loader](x.options),/429/);assert.equal(x.calls.filter(c=>c.type===types[0]).length,1);
 });
 test(`${loader} does not retry authentication or malformed records`,async()=>{
  const x=fixture([{status:403}]);await assert.rejects(source[loader](x.options),/403/);assert.equal(x.calls.filter(c=>c.type===types[0]).length,1);
  const y=fixture();y.options.fetch=async(url,options)=>{y.calls.push({type:new URL(url).searchParams.get('type')});return {ok:true,url,text:async()=>'<html>log in</html>'};};
  await assert.rejects(source[loader](y.options));assert.equal(y.calls.filter(c=>c.type===types[0]).length,1);
 });
 test(`${loader} cancellation during backoff prevents further attempts`,async()=>{
  const x=fixture([new TypeError('network')]),controller=new AbortController();let waiting;
  x.options.signal=controller.signal;x.options.wait=(ms,signal)=>new Promise((resolve,reject)=>{waiting=()=>controller.abort();signal.addEventListener('abort',()=>reject(Error('Loading cancelled.')),{once:true});});
  const loading=source[loader](x.options);loading.catch(()=>{});for(let i=0;i<30&&!waiting;i++)await new Promise(setImmediate);assert.ok(waiting);waiting();await assert.rejects(loading,/cancelled/);const count=x.calls.length;await new Promise(setImmediate);assert.equal(x.calls.length,count);
 });
}
