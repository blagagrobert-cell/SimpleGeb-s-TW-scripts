'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const requestClock=require('./fixtures/request-clock.cjs');
const development=require('../scripts/combined-records.js');
const library=require('../scripts/library/combined-records.js');
const url='https://synthetic-world.invalid/game.php?screen=ranking&mode=in_a_day';

function page(type,offset,{ids=[offset+1,offset+2,offset+3],next=offset<12?offset+3:null,unknown=false}={}){
 const rows=ids.map((id,i)=>'<tr><td>'+(unknown?'?':offset+i+1)+'</td><td><a href="?screen=info_player&id='+id+'">Player '+id+'</a></td><td></td><td>'+(1000-id)+'</td><td>today</td></tr>').join('');
 const link=next===null?'':'<a href="?screen=ranking&mode=in_a_day&type='+type+'&offset='+next+'">next</a>';
 return '<select><option selected value="'+type+'"></option></select><table id="in_a_day_ranking_table"><tr>'+'<th>x</th>'.repeat(5)+'</tr>'+rows+'</table><table><tr><td>'+link+'</td></tr></table>';
}

// Discovery visits 0, 3, 6 and 12. Offset 9 is only seen on the native traversal.
function fixture(t,edition,scavenge){
 const dom=new JSDOM(''),parser=new dom.window.DOMParser();
 t.after(()=>dom.window.close());
 const clock=requestClock(),starts=[],offsets=[],controller=new AbortController();
 const visits=offset=>offsets.filter(value=>value===offset).length;
 const fetch=async (target,{signal})=>{
  const params=new URL(target).searchParams,type=params.get('type'),offset=Number(params.get('offset'));
  starts.push(clock.clock());
  if(type==='scavenge')offsets.push(offset);
  return {ok:true,status:200,url:target,text:async()=>{
   const data=type==='scavenge'?await scavenge(offset,visits(offset),signal):{ids:[1],next:null};
   return page(type,offset,data);
  }};
 };
 const load=()=>edition.loadRankings({url,fetch,...clock,signal:controller.signal,includeVillages:false,
  parseHTML:text=>parser.parseFromString(text,'text/html')});
 return {load,starts,offsets,visits,controller};
}

for(const [name,edition,short] of [['Development',development,3],['Library',library,9]]){
 test(name+' rechecks a short '+(short===3?'cached probe':'native page')+' once through the same request queue',async t=>{
  const s=fixture(t,edition,(offset,visit)=>{
   if(visit===1&&offset===short)return {ids:[offset+1,offset+2]};
  });
  const result=await s.load();
  assert.deepEqual(s.offsets.slice(0,4),[0,3,6,12]);
  assert.deepEqual([0,3,6,9,12].map(s.visits),short===3?[1,2,1,1,1]:[1,1,1,2,1]);
  assert.equal(s.starts.length,7,'six scavenge reads and one loot read');
  assert.ok(s.starts.slice(1).every((time,i)=>time-s.starts[i]>=300));
  assert.deepEqual(result.map(r=>[r.id,r.rank,r.scavenge,r.total]),Array.from({length:15},(_,i)=>
   [String(i+1),i+1,999-i,999-i+(i===0?999:0)]));
 });
}

test('ambiguous ranks cannot hide a persistent short page followed by records',async t=>{
 const s=fixture(t,library,offset=>offset===9?{ids:[10,11],unknown:true}:undefined);
 await assert.rejects(s.load(),error=>{
  assert.match(error.message,/Incomplete source page/i);
  assert.match(error.message,/category=scavenge; offset=9; rows=2\/3; next offset=12/);
  return true;
 });
 assert.equal(s.visits(9),2);
});

for(const [problem,replacement] of [
 ['drops a previously listed player',{ids:[10,99,12]}],
 ['skips the next native page',{next:15}]
]){
 test('a full-length replacement fails when it '+problem,async t=>{
  const s=fixture(t,development,(offset,visit)=>{
   if(offset===9)return visit===1?{ids:[10,11]}:replacement;
  });
  await assert.rejects(s.load(),/incomplete|changed|missing|pagination gap/i);
  assert.equal(s.visits(9),2);
 });
}

test('a second short page in one category cannot spend another verification request',async t=>{
 const s=fixture(t,development,(offset,visit)=>{
  if(visit===1&&[3,9].includes(offset))return {ids:[offset+1,offset+2]};
 });
 await assert.rejects(s.load(),/Incomplete source page.*offset=9/i);
 assert.equal(s.visits(3),2);
 assert.equal(s.visits(9),1);
});

test('a transient network failure on verification does not trigger a transport retry',async t=>{
 const s=fixture(t,library,(offset,visit)=>{
  if(offset!==9)return;
  if(visit===1)return {ids:[10,11]};
  throw new TypeError('network failure');
 });
 await assert.rejects(s.load(),/network failure|incomplete source page/i);
 assert.equal(s.visits(9),2);
});

test('cancelling during verification aborts the response and stops subsequent starts',async t=>{
 let cancelledAt,verification;
 const s=fixture(t,library,(offset,visit,signal)=>{
  if(offset!==3)return;
  if(visit===1)return {ids:[4,5]};
  verification=signal;
  cancelledAt=s.starts.length;
  s.controller.abort();
  throw Error('cancelled response');
 });
 await assert.rejects(s.load(),/cancel/i);
 assert.equal(verification.aborted,true);
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(s.starts.length,cancelledAt);
 assert.equal(s.visits(3),2);
});

test('a short final page with a mechanical next link and an empty successor needs no recheck',async t=>{
 const s=fixture(t,development,offset=>{
  if(offset===9)return {ids:[10,11]};
  if(offset>=12)return {ids:[],next:null};
 });
 const result=await s.load();
 assert.equal(result.length,11);
 assert.equal(s.visits(9),1);
 assert.equal(s.visits(12),2,'the native link still verifies an empty count probe');
});
